use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

use rusqlite::{params, Connection, OptionalExtension};
use serde::de::DeserializeOwned;
use serde::Serialize;

use crate::database::migrations::{PROFILE_SCHEMA_VERSION, WORKSPACE_SCHEMA_VERSION};
use crate::models::{
    AIProvider, AIProviderConfig, AppSettings, Column, Note, PageKind, ProfileStore, Project,
    ProjectSnapshot, ProjectStats, Template, TemplateConfig, TemplateLabel,
    WorkspaceMeta, WorkspaceSettings, WorkspaceStore, WorkspaceSummary,
};
use crate::services::state::AppState;
use crate::utils::id::new_id;
use crate::{LocalFlowError, Result};

const PROFILE_DB: &str = "profile.db";
const WORKSPACE_DB: &str = "workspace.db";
const PROFILE_FILE: &str = "profile.json";
const WORKSPACE_FILE: &str = "workspace.json";
const STATE_TABLE_SQL: &str = "
    CREATE TABLE IF NOT EXISTS state_store (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        schema_version INTEGER NOT NULL,
        payload TEXT NOT NULL,
        updated_at TEXT NOT NULL
    )
";

fn now() -> String {
    chrono::Utc::now().to_rfc3339()
}

fn default_command_path(candidates: &[&str]) -> String {
    candidates
        .iter()
        .find(|candidate| command_exists(candidate))
        .copied()
        .unwrap_or(candidates[0])
        .to_string()
}

fn command_exists(command: &str) -> bool {
    let command_path = Path::new(command);
    if command_path.is_absolute() {
        return command_path.exists();
    }

    std::env::var_os("PATH")
        .map(|path| {
            std::env::split_paths(&path).any(|dir| {
                let candidate = dir.join(command);
                candidate.exists() && candidate.is_file()
            })
        })
        .unwrap_or(false)
}

fn open_database(path: &Path) -> Result<Connection> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }

    let connection = Connection::open(path)?;
    connection.execute(STATE_TABLE_SQL, [])?;
    Ok(connection)
}

fn read_state<T: DeserializeOwned>(connection: &Connection) -> Result<Option<T>> {
    let payload = connection
        .query_row("SELECT payload FROM state_store WHERE id = 1", [], |row| {
            row.get::<_, String>(0)
        })
        .optional()?;

    payload
        .map(|json| serde_json::from_str(&json).map_err(LocalFlowError::from))
        .transpose()
}

fn write_state<T: Serialize>(
    connection: &Connection,
    schema_version: i32,
    value: &T,
) -> Result<()> {
    let payload = serde_json::to_string_pretty(value)?;
    connection.execute(
        "
        INSERT INTO state_store (id, schema_version, payload, updated_at)
        VALUES (1, ?1, ?2, ?3)
        ON CONFLICT(id) DO UPDATE SET
            schema_version = excluded.schema_version,
            payload = excluded.payload,
            updated_at = excluded.updated_at
        ",
        params![schema_version, payload, now()],
    )?;
    Ok(())
}

fn read_legacy_json<T: DeserializeOwned>(path: &Path) -> Result<Option<T>> {
    if !path.exists() {
        return Ok(None);
    }

    let contents = fs::read_to_string(path)?;
    Ok(Some(serde_json::from_str(&contents)?))
}

fn profile_db_path(root: &Path) -> PathBuf {
    root.join(PROFILE_DB)
}

fn profile_json_path(root: &Path) -> PathBuf {
    root.join(PROFILE_FILE)
}

fn workspace_db_path(path: &Path) -> PathBuf {
    workspace_bundle_root(path).join(WORKSPACE_DB)
}

fn workspace_json_path(path: &Path) -> PathBuf {
    workspace_bundle_root(path).join(WORKSPACE_FILE)
}

pub fn workspace_bundle_root(path: &Path) -> PathBuf {
    path.join(".localflow")
}

pub fn workspace_store_path(path: &Path) -> PathBuf {
    workspace_db_path(path)
}

pub fn attachments_dir(path: &Path) -> PathBuf {
    workspace_bundle_root(path).join("attachments")
}

pub fn logs_dir(path: &Path) -> PathBuf {
    workspace_bundle_root(path).join("logs")
}

pub fn docs_dir(path: &Path) -> PathBuf {
    path.join("docs")
}

pub fn agent_bridge_dir(path: &Path) -> PathBuf {
    workspace_bundle_root(path).join("agent-bridge")
}

pub fn agent_bridge_inbox_dir(path: &Path) -> PathBuf {
    agent_bridge_dir(path).join("inbox")
}

pub fn agent_bridge_archive_dir(path: &Path) -> PathBuf {
    agent_bridge_dir(path).join("archive")
}

pub fn agent_bridge_context_path(path: &Path) -> PathBuf {
    agent_bridge_dir(path).join("context.json")
}

pub fn agent_bridge_schema_path(path: &Path) -> PathBuf {
    agent_bridge_dir(path).join("schema.json")
}

pub fn agent_bridge_readme_path(path: &Path) -> PathBuf {
    agent_bridge_dir(path).join("README.md")
}

fn builtin_templates() -> Vec<Template> {
    vec![
        Template {
            id: "template-software-project".to_string(),
            name: "Software Project".to_string(),
            description: "Starter board for shipping a local-first product.".to_string(),
            r#type: "builtin".to_string(),
            page_kind: PageKind::Board,
            config: TemplateConfig {
                columns: vec![
                    "Backlog".to_string(),
                    "Todo".to_string(),
                    "In Progress".to_string(),
                    "Review".to_string(),
                    "Done".to_string(),
                ],
                labels: vec![
                    TemplateLabel {
                        name: "backend".to_string(),
                        color: "#785c37".to_string(),
                    },
                    TemplateLabel {
                        name: "frontend".to_string(),
                        color: "#4f6d5d".to_string(),
                    },
                    TemplateLabel {
                        name: "docs".to_string(),
                        color: "#8b4a41".to_string(),
                    },
                ],
                task_types: Some(vec![
                    "feature".to_string(),
                    "bug".to_string(),
                    "documentation".to_string(),
                ]),
                checklist_presets: None,
                document_sections: Some(vec![
                    "Requirements".to_string(),
                    "Implementation Notes".to_string(),
                    "Release Checklist".to_string(),
                ]),
                starter_tasks: Some(vec![crate::models::StarterTaskConfig {
                    title: "Define storage boundary".to_string(),
                    description: Some(
                        "Separate workspace bundle data from machine-local profile data.".to_string(),
                    ),
                    priority: Some("high".to_string()),
                    checklist: None,
                }]),
            },
            created_at: now(),
            updated_at: now(),
        },
        Template {
            id: "template-bug-tracker".to_string(),
            name: "Bug Tracker".to_string(),
            description: "Track defects with clear triage stages.".to_string(),
            r#type: "builtin".to_string(),
            page_kind: PageKind::Board,
            config: TemplateConfig {
                columns: vec![
                    "Inbox".to_string(),
                    "Triaged".to_string(),
                    "Fixing".to_string(),
                    "Verifying".to_string(),
                    "Closed".to_string(),
                ],
                labels: vec![],
                task_types: None,
                checklist_presets: None,
                document_sections: None,
                starter_tasks: None,
            },
            created_at: now(),
            updated_at: now(),
        },
        Template {
            id: "template-product-roadmap".to_string(),
            name: "Product Roadmap".to_string(),
            description: "Plan initiatives and delivery stages.".to_string(),
            r#type: "builtin".to_string(),
            page_kind: PageKind::Board,
            config: TemplateConfig {
                columns: vec![
                    "Ideas".to_string(),
                    "Planned".to_string(),
                    "In Delivery".to_string(),
                    "Validation".to_string(),
                    "Released".to_string(),
                ],
                labels: vec![],
                task_types: None,
                checklist_presets: None,
                document_sections: None,
                starter_tasks: None,
            },
            created_at: now(),
            updated_at: now(),
        },
        Template {
            id: "template-research-project".to_string(),
            name: "Research Project".to_string(),
            description: "Capture questions, references, and findings.".to_string(),
            r#type: "builtin".to_string(),
            page_kind: PageKind::Board,
            config: TemplateConfig {
                columns: vec![
                    "Questions".to_string(),
                    "Reading".to_string(),
                    "Experimenting".to_string(),
                    "Synthesizing".to_string(),
                    "Complete".to_string(),
                ],
                labels: vec![],
                task_types: None,
                checklist_presets: None,
                document_sections: None,
                starter_tasks: None,
            },
            created_at: now(),
            updated_at: now(),
        },
        Template {
            id: "template-content-pipeline".to_string(),
            name: "Content Pipeline".to_string(),
            description: "Track editorial work from draft to publish.".to_string(),
            r#type: "builtin".to_string(),
            page_kind: PageKind::Board,
            config: TemplateConfig {
                columns: vec![
                    "Ideas".to_string(),
                    "Drafting".to_string(),
                    "Editing".to_string(),
                    "Scheduled".to_string(),
                    "Published".to_string(),
                ],
                labels: vec![],
                task_types: None,
                checklist_presets: None,
                document_sections: None,
                starter_tasks: None,
            },
            created_at: now(),
            updated_at: now(),
        },
        Template {
            id: "template-prd-document".to_string(),
            name: "PRD".to_string(),
            description: "Product requirements document page.".to_string(),
            r#type: "builtin".to_string(),
            page_kind: PageKind::Document,
            config: TemplateConfig {
                columns: vec![],
                labels: vec![],
                task_types: None,
                checklist_presets: None,
                document_sections: Some(vec![
                    "Overview".to_string(),
                    "Goals".to_string(),
                    "User Stories".to_string(),
                    "Requirements".to_string(),
                    "Open Questions".to_string(),
                ]),
                starter_tasks: None,
            },
            created_at: now(),
            updated_at: now(),
        },
        Template {
            id: "template-meeting-notes".to_string(),
            name: "Meeting Notes".to_string(),
            description: "Structured notes page for standups and reviews.".to_string(),
            r#type: "builtin".to_string(),
            page_kind: PageKind::Document,
            config: TemplateConfig {
                columns: vec![],
                labels: vec![],
                task_types: None,
                checklist_presets: None,
                document_sections: Some(vec![
                    "Context".to_string(),
                    "Discussion".to_string(),
                    "Decisions".to_string(),
                    "Action Items".to_string(),
                ]),
                starter_tasks: None,
            },
            created_at: now(),
            updated_at: now(),
        },
        Template {
            id: "template-architecture-doc".to_string(),
            name: "Architecture Doc".to_string(),
            description: "Design and implementation record for a system or feature.".to_string(),
            r#type: "builtin".to_string(),
            page_kind: PageKind::Document,
            config: TemplateConfig {
                columns: vec![],
                labels: vec![],
                task_types: None,
                checklist_presets: None,
                document_sections: Some(vec![
                    "Problem".to_string(),
                    "Constraints".to_string(),
                    "Proposed Design".to_string(),
                    "Tradeoffs".to_string(),
                    "Rollout".to_string(),
                ]),
                starter_tasks: None,
            },
            created_at: now(),
            updated_at: now(),
        },
        Template {
            id: "template-release-notes".to_string(),
            name: "Release Notes".to_string(),
            description: "Customer-facing release summary page.".to_string(),
            r#type: "builtin".to_string(),
            page_kind: PageKind::Document,
            config: TemplateConfig {
                columns: vec![],
                labels: vec![],
                task_types: None,
                checklist_presets: None,
                document_sections: Some(vec![
                    "Summary".to_string(),
                    "New".to_string(),
                    "Improved".to_string(),
                    "Fixed".to_string(),
                ]),
                starter_tasks: None,
            },
            created_at: now(),
            updated_at: now(),
        },
    ]
}

fn reconcile_templates(existing: Vec<Template>) -> Vec<Template> {
    let mut merged = existing;
    for builtin in builtin_templates() {
        if let Some(slot) = merged.iter_mut().find(|item| item.id == builtin.id) {
            slot.page_kind = builtin.page_kind.clone();
            if slot.description.is_empty() {
                slot.description = builtin.description.clone();
            }
        } else {
            merged.push(builtin);
        }
    }
    merged
}

pub fn default_profile_store() -> ProfileStore {
    ProfileStore {
        app_settings: AppSettings {
            ai_providers: vec![
                AIProviderConfig {
                    provider: AIProvider::Codex,
                    command_path: default_command_path(&["codex"]),
                    enabled: true,
                    timeout_seconds: 120,
                },
                AIProviderConfig {
                    provider: AIProvider::ClaudeCode,
                    command_path: default_command_path(&["claude", "claude-code"]),
                    enabled: true,
                    timeout_seconds: 120,
                },
            ],
            trusted_mode: false,
            theme: "system".to_string(),
        },
        recent_workspaces: vec![],
    }
}

pub fn default_workspace_store(name: &str) -> WorkspaceStore {
    WorkspaceStore {
        meta: WorkspaceMeta {
            id: new_id(),
            name: name.to_string(),
            schema_version: WORKSPACE_SCHEMA_VERSION,
            created_at: now(),
            updated_at: now(),
        },
        templates: builtin_templates(),
        projects: vec![],
        settings: WorkspaceSettings {
            default_template_id: Some("template-software-project".to_string()),
        },
        collapsed_pages: std::collections::HashMap::new(),
    }
}

fn sanitize_recent_workspaces(state: &AppState, profile: &mut ProfileStore) -> bool {
    let mut changed = false;
    let mut seen = HashSet::new();
    let workspaces_root = state.workspaces_dir();
    let mut sanitized = Vec::with_capacity(profile.recent_workspaces.len());

    for workspace in &profile.recent_workspaces {
        let normalized_path = crate::utils::path::normalize(&workspace.path);
        if normalized_path == workspaces_root {
            changed = true;
            continue;
        }

        let normalized_path_str = normalized_path.display().to_string();
        if workspace.path != normalized_path_str {
            changed = true;
        }

        if !seen.insert(normalized_path_str.clone()) {
            changed = true;
            continue;
        }

        let mut normalized_workspace = workspace.clone();
        normalized_workspace.path = normalized_path_str;
        sanitized.push(normalized_workspace);
    }

    if changed {
        profile.recent_workspaces = sanitized;
    }

    changed
}

pub fn ensure_profile_store(state: &AppState) -> Result<ProfileStore> {
    let root = state.profile_root();
    fs::create_dir_all(&root)?;

    let connection = open_database(&profile_db_path(&root))?;
    if let Some(mut store) = read_state(&connection)? {
        if sanitize_recent_workspaces(state, &mut store) {
            write_state(&connection, PROFILE_SCHEMA_VERSION, &store)?;
        }
        return Ok(store);
    }

    if let Some(mut store) = read_legacy_json(&profile_json_path(&root))? {
        sanitize_recent_workspaces(state, &mut store);
        write_state(&connection, PROFILE_SCHEMA_VERSION, &store)?;
        return Ok(store);
    }

    let store = default_profile_store();
    write_state(&connection, PROFILE_SCHEMA_VERSION, &store)?;
    Ok(store)
}

pub fn save_profile_store(state: &AppState, store: &ProfileStore) -> Result<()> {
    let root = state.profile_root();
    fs::create_dir_all(&root)?;
    let connection = open_database(&profile_db_path(&root))?;
    write_state(&connection, PROFILE_SCHEMA_VERSION, store)
}

pub fn ensure_workspace_store(path: &Path, name: &str) -> Result<WorkspaceStore> {
    fs::create_dir_all(workspace_bundle_root(path))?;
    fs::create_dir_all(attachments_dir(path))?;
    fs::create_dir_all(logs_dir(path))?;
    fs::create_dir_all(docs_dir(path))?;
    fs::create_dir_all(agent_bridge_inbox_dir(path))?;
    fs::create_dir_all(agent_bridge_archive_dir(path))?;

    let connection = open_database(&workspace_db_path(path))?;
    if let Some(mut store) = read_state::<WorkspaceStore>(&connection)? {
        store.templates = reconcile_templates(store.templates);
        return Ok(store);
    }

    if let Some(mut store) = read_legacy_json::<WorkspaceStore>(&workspace_json_path(path))? {
        store.templates = reconcile_templates(store.templates);
        write_state(&connection, WORKSPACE_SCHEMA_VERSION, &store)?;
        return Ok(store);
    }

    let store = default_workspace_store(name);
    write_state(&connection, WORKSPACE_SCHEMA_VERSION, &store)?;
    Ok(store)
}

pub fn load_workspace_store(path: &Path) -> Result<WorkspaceStore> {
    fs::create_dir_all(workspace_bundle_root(path))?;
    fs::create_dir_all(attachments_dir(path))?;
    fs::create_dir_all(logs_dir(path))?;
    fs::create_dir_all(docs_dir(path))?;
    fs::create_dir_all(agent_bridge_inbox_dir(path))?;
    fs::create_dir_all(agent_bridge_archive_dir(path))?;

    let db_path = workspace_db_path(path);
    let json_path = workspace_json_path(path);
    if !db_path.exists() && !json_path.exists() {
        return Err(LocalFlowError::WorkspaceNotFound(path.display().to_string()));
    }

    let connection = open_database(&db_path)?;
    if let Some(mut store) = read_state::<WorkspaceStore>(&connection)? {
        store.templates = reconcile_templates(store.templates);
        return Ok(store);
    }

    if let Some(mut store) = read_legacy_json::<WorkspaceStore>(&json_path)? {
        store.templates = reconcile_templates(store.templates);
        write_state(&connection, WORKSPACE_SCHEMA_VERSION, &store)?;
        return Ok(store);
    }

    Err(LocalFlowError::WorkspaceNotFound(path.display().to_string()))
}

pub fn save_workspace_store(path: &Path, store: &WorkspaceStore) -> Result<()> {
    fs::create_dir_all(workspace_bundle_root(path))?;
    fs::create_dir_all(attachments_dir(path))?;
    fs::create_dir_all(logs_dir(path))?;
    fs::create_dir_all(docs_dir(path))?;
    fs::create_dir_all(agent_bridge_inbox_dir(path))?;
    fs::create_dir_all(agent_bridge_archive_dir(path))?;

    let mut next_store = store.clone();
    next_store.meta.updated_at = now();
    next_store.templates = reconcile_templates(next_store.templates);

    let connection = open_database(&workspace_db_path(path))?;
    write_state(&connection, WORKSPACE_SCHEMA_VERSION, &next_store)
}

pub fn current_workspace_store(state: &AppState) -> Result<(PathBuf, WorkspaceStore)> {
    let path = state.current_workspace()?;
    let store = load_workspace_store(&path)?;
    Ok((path, store))
}

pub fn touch_recent_workspace(profile: &mut ProfileStore, workspace: &WorkspaceSummary) {
    let mut recents = profile
        .recent_workspaces
        .iter()
        .filter(|item| item.path != workspace.path)
        .cloned()
        .collect::<Vec<_>>();
    recents.insert(0, workspace.clone());
    recents.truncate(10);
    profile.recent_workspaces = recents;
}

pub fn create_columns(project_id: &str, board_id: &str, names: &[String]) -> Vec<Column> {
    names.iter()
        .enumerate()
        .map(|(index, name)| Column {
            id: new_id(),
            board_id: board_id.to_string(),
            project_id: project_id.to_string(),
            name: name.to_string(),
            position: index as i32,
            is_archived: false,
            created_at: now(),
            updated_at: now(),
        })
        .collect()
}

pub fn recompute_snapshot(snapshot: &mut ProjectSnapshot) {
    snapshot.cards.sort_by_key(|card| (card.column_id.clone(), card.position));
    snapshot.notes.sort_by_key(|note| note.position);

    let completed = snapshot
        .cards
        .iter()
        .filter(|card| {
            snapshot
                .columns
                .iter()
                .find(|column| column.id == card.column_id)
                .map(|column| column.name == "Done")
                .unwrap_or(false)
        })
        .count() as i32;
    let in_progress = snapshot
        .cards
        .iter()
        .filter(|card| {
            snapshot
                .columns
                .iter()
                .find(|column| column.id == card.column_id)
                .map(|column| column.name == "In Progress")
                .unwrap_or(false)
        })
        .count() as i32;
    let overdue = snapshot
        .cards
        .iter()
        .filter(|card| card.priority == "critical")
        .count() as i32;

    snapshot.stats = ProjectStats {
        cards: snapshot.cards.len() as i32,
        completed,
        in_progress,
        overdue,
    };
    snapshot.project.updated_at = now();
}

pub fn create_starter_notes(project_id: &str, sections: &[String]) -> Vec<Note> {
    sections
        .iter()
        .enumerate()
        .map(|(index, section)| Note {
            id: new_id(),
            project_id: project_id.to_string(),
            card_id: None,
            title: section.clone(),
            content: format!("# {section}\n"),
            position: index as i32,
            created_at: now(),
            updated_at: now(),
        })
        .collect()
}

fn create_document_outline_note(project_id: &str, template: &Template) -> Vec<Note> {
    let sections = template
        .config
        .document_sections
        .clone()
        .unwrap_or_else(|| vec!["Document".to_string()]);
    let body = sections
        .iter()
        .map(|section| format!("## {section}\n"))
        .collect::<Vec<_>>()
        .join("\n");

    vec![Note {
        id: new_id(),
        project_id: project_id.to_string(),
        card_id: None,
        title: template.name.clone(),
        content: format!("# {}\n\n{}", template.name, body),
        position: 0,
        created_at: now(),
        updated_at: now(),
    }]
}

pub fn blank_project_snapshot(project: Project, template: Option<Template>) -> ProjectSnapshot {
    let board_id = new_id();
    let columns = create_columns(
        &project.id,
        &board_id,
        &template
            .as_ref()
            .map(|item| item.config.columns.clone())
            .unwrap_or_else(|| {
                vec![
                    "Backlog".to_string(),
                    "Todo".to_string(),
                    "In Progress".to_string(),
                    "Review".to_string(),
                    "Done".to_string(),
                ]
            }),
    );

    ProjectSnapshot {
        project: project.clone(),
        template: template.clone(),
        board: crate::models::Board {
            id: board_id.clone(),
            project_id: project.id.clone(),
            name: "Main Board".to_string(),
            created_at: now(),
            updated_at: now(),
        },
        columns,
        cards: vec![],
        notes: template
            .as_ref()
            .map(|item| {
                if item.page_kind == PageKind::Document {
                    create_document_outline_note(&project.id, item)
                } else {
                    item.config
                        .document_sections
                        .clone()
                        .map(|sections| create_starter_notes(&project.id, &sections))
                        .unwrap_or_default()
                }
            })
            .unwrap_or_default(),
        attachments: vec![],
        ai_executions: vec![],
        activity: vec![],
        stats: ProjectStats {
            cards: 0,
            completed: 0,
            in_progress: 0,
            overdue: 0,
        },
    }
}

pub fn append_activity(snapshot: &mut ProjectSnapshot, entity_type: &str, entity_id: &str, action: &str) {
    snapshot.activity.insert(
        0,
        crate::models::ActivityEvent {
            id: new_id(),
            project_id: snapshot.project.id.clone(),
            card_id: if entity_type == "card" {
                Some(entity_id.to_string())
            } else {
                None
            },
            entity_type: entity_type.to_string(),
            entity_id: entity_id.to_string(),
            action: action.to_string(),
            details: None,
            created_at: now(),
        },
    );
}
