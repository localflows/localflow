use std::fs;
use std::path::{Component, Path, PathBuf};
#[cfg(unix)]
use std::os::unix::fs::PermissionsExt;

use serde_json::{json, Value};
use toml_edit::{value, Array, DocumentMut, Item, Table};

use crate::models::{
    AgentBridgeStatus, AgentBridgeSyncResult, AgentOperation, AgentOperationBatch, ChecklistItem,
    McpSetupInfo, Note, PageKind, Project, ProjectRecord, WorkspaceStore,
};
use crate::services::state::AppState;
use crate::services::storage;
use crate::{LocalFlowError, Result};

fn now() -> String {
    chrono::Utc::now().to_rfc3339()
}

fn slugify(input: &str) -> String {
    let mut slug = String::new();
    let mut previous_dash = false;

    for ch in input.chars() {
        if ch.is_ascii_alphanumeric() {
            slug.push(ch.to_ascii_lowercase());
            previous_dash = false;
        } else if !previous_dash {
            slug.push('-');
            previous_dash = true;
        }
    }

    let trimmed = slug.trim_matches('-').to_string();
    if trimmed.is_empty() {
        "page".to_string()
    } else {
        trimmed
    }
}

fn sanitize_relative_path(path: &str) -> Result<PathBuf> {
    let relative = PathBuf::from(path);
    if relative.is_absolute() {
        return Err(LocalFlowError::InvalidInput(
            "Document path must be relative".to_string(),
        ));
    }

    for component in relative.components() {
        if matches!(component, Component::ParentDir | Component::RootDir | Component::Prefix(_)) {
            return Err(LocalFlowError::InvalidInput(
                "Document path may not escape the docs directory".to_string(),
            ));
        }
    }

    Ok(relative)
}

fn ensure_bridge_paths(workspace_path: &Path) -> Result<()> {
    fs::create_dir_all(storage::docs_dir(workspace_path))?;
    fs::create_dir_all(storage::agent_bridge_dir(workspace_path))?;
    fs::create_dir_all(storage::agent_bridge_inbox_dir(workspace_path))?;
    fs::create_dir_all(storage::agent_bridge_archive_dir(workspace_path))?;
    Ok(())
}

fn bridge_status(workspace_path: &Path) -> Result<AgentBridgeStatus> {
    ensure_bridge_paths(workspace_path)?;
    let pending_files = fs::read_dir(storage::agent_bridge_inbox_dir(workspace_path))?
        .filter_map(|entry| entry.ok())
        .filter_map(|entry| entry.file_name().into_string().ok())
        .collect::<Vec<_>>();

    Ok(AgentBridgeStatus {
        workspace_path: workspace_path.display().to_string(),
        bridge_dir: storage::agent_bridge_dir(workspace_path).display().to_string(),
        inbox_dir: storage::agent_bridge_inbox_dir(workspace_path).display().to_string(),
        archive_dir: storage::agent_bridge_archive_dir(workspace_path).display().to_string(),
        context_file: storage::agent_bridge_context_path(workspace_path)
            .display()
            .to_string(),
        docs_dir: storage::docs_dir(workspace_path).display().to_string(),
        pending_files,
    })
}

struct ResolvedMcpCommand {
    command: String,
    args: Vec<String>,
    command_source: String,
    command_exists: bool,
}

fn cli_executable_name(name: &str) -> String {
    if cfg!(windows) {
        format!("{name}.exe")
    } else {
        name.to_string()
    }
}

fn sidecar_file_name(name: &str) -> String {
    if cfg!(windows) {
        format!("{name}-{}.exe", env!("LOCALFLOW_TARGET"))
    } else {
        format!("{name}-{}", env!("LOCALFLOW_TARGET"))
    }
}

fn toml_string(value: &str) -> String {
    serde_json::to_string(value).unwrap_or_else(|_| "\"\"".to_string())
}

fn toml_array(values: &[String]) -> String {
    let quoted = values.iter().map(|value| toml_string(value)).collect::<Vec<_>>();
    format!("[{}]", quoted.join(", "))
}

fn codex_config_path(home: &Path) -> PathBuf {
    home.join(".codex").join("config.toml")
}

fn claude_config_path(home: &Path) -> PathBuf {
    home.join(".claude.json")
}

fn claude_permissions_path(home: &Path) -> PathBuf {
    home.join(".claude").join("settings.json")
}

fn installed_mcp_path(state: &AppState) -> PathBuf {
    state.profile_root().join("bin").join(cli_executable_name("localflow-mcp"))
}

fn preferred_workspace_path(state: &AppState) -> Option<PathBuf> {
    state.current_workspace().ok().or_else(|| {
        storage::ensure_profile_store(state)
            .ok()
            .and_then(|profile| profile.recent_workspaces.first().map(|item| PathBuf::from(&item.path)))
    })
}

fn resolve_source_mcp_command(state: &AppState) -> ResolvedMcpCommand {
    let mut candidates: Vec<(PathBuf, &'static str)> = Vec::new();
    let installed_path = installed_mcp_path(state);

    if let Ok(path) = std::env::var("LOCALFLOW_MCP_PATH") {
        let path = PathBuf::from(path);
        if path != installed_path {
            candidates.push((path, "env"));
        }
    }

    if let Ok(current_exe) = std::env::current_exe() {
        if let Some(dir) = current_exe.parent() {
            candidates.push((dir.join(cli_executable_name("localflow-mcp")), "current-exe-sibling"));
            candidates.push((dir.join(sidecar_file_name("localflow-mcp")), "current-exe-sidecar"));
        }
    }

    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    candidates.push((
        manifest_dir.join("target").join("release").join(cli_executable_name("localflow-mcp")),
        "cargo-target-release",
    ));
    candidates.push((
        manifest_dir.join("target").join("debug").join(cli_executable_name("localflow-mcp")),
        "cargo-target-debug",
    ));
    candidates.push((
        manifest_dir.join("binaries").join(sidecar_file_name("localflow-mcp")),
        "tauri-sidecar-staging",
    ));

    if let Some((path, source)) = candidates.into_iter().find(|(path, _)| path.is_file()) {
        return ResolvedMcpCommand {
            command: path.display().to_string(),
            args: Vec::new(),
            command_source: source.to_string(),
            command_exists: true,
        };
    }

    let manifest_path = manifest_dir.join("Cargo.toml");
    ResolvedMcpCommand {
        command: "cargo".to_string(),
        args: vec![
            "run".to_string(),
            "--manifest-path".to_string(),
            manifest_path.display().to_string(),
            "--bin".to_string(),
            "localflow-mcp".to_string(),
        ],
        command_source: "cargo-run-fallback".to_string(),
        command_exists: false,
    }
}

fn resolve_mcp_command(state: &AppState) -> ResolvedMcpCommand {
    let installed_path = installed_mcp_path(state);
    if installed_path.is_file() {
        return ResolvedMcpCommand {
            command: installed_path.display().to_string(),
            args: Vec::new(),
            command_source: "user-profile-bin".to_string(),
            command_exists: true,
        };
    }

    resolve_source_mcp_command(state)
}

#[cfg(unix)]
fn shell_quote(value: &str) -> String {
    format!("'{}'", value.replace('\'', "'\"'\"'"))
}

#[cfg(unix)]
fn install_wrapper_script(path: &Path, command: &ResolvedMcpCommand) -> Result<()> {
    let mut script = format!("#!/bin/sh\nexec {}", shell_quote(&command.command));
    for arg in &command.args {
        script.push(' ');
        script.push_str(&shell_quote(arg));
    }
    script.push_str(" \"$@\"\n");
    fs::write(path, script)?;
    let mut permissions = fs::metadata(path)?.permissions();
    permissions.set_mode(0o755);
    fs::set_permissions(path, permissions)?;
    Ok(())
}

#[cfg(not(unix))]
fn install_wrapper_script(_path: &Path, _command: &ResolvedMcpCommand) -> Result<()> {
    Err(LocalFlowError::Unknown(
        "LocalFlow could not install an MCP wrapper on this platform".to_string(),
    ))
}

fn ensure_stable_mcp_install(state: &AppState) -> Result<ResolvedMcpCommand> {
    let installed_path = installed_mcp_path(state);
    if let Some(parent) = installed_path.parent() {
        fs::create_dir_all(parent)?;
    }

    let source = resolve_source_mcp_command(state);
    if source.command_exists {
        let source_path = PathBuf::from(&source.command);
        if source_path != installed_path {
            fs::copy(&source_path, &installed_path)?;
        }
        #[cfg(unix)]
        {
            let mut permissions = fs::metadata(&installed_path)?.permissions();
            permissions.set_mode(0o755);
            fs::set_permissions(&installed_path, permissions)?;
        }
    } else {
        install_wrapper_script(&installed_path, &source)?;
    }

    Ok(ResolvedMcpCommand {
        command: installed_path.display().to_string(),
        args: Vec::new(),
        command_source: "user-profile-bin".to_string(),
        command_exists: true,
    })
}

fn codex_toml_snippet(command: &ResolvedMcpCommand) -> String {
    format!(
        "[mcp_servers.localflow]\ncommand = {}\nargs = {}\n",
        toml_string(&command.command),
        toml_array(&command.args),
    )
}

fn claude_json_snippet(command: &ResolvedMcpCommand) -> String {
    serde_json::to_string_pretty(&json!({
        "mcpServers": {
            "localflow": {
                "command": &command.command,
                "args": &command.args,
                "env": {},
                "type": "stdio",
            }
        }
    }))
    .unwrap_or_else(|_| "{}".to_string())
}

fn read_json_root(path: &Path) -> Result<Value> {
    if !path.exists() {
        return Ok(json!({}));
    }

    let contents = fs::read_to_string(path)?;
    if contents.trim().is_empty() {
        return Ok(json!({}));
    }

    let value = serde_json::from_str::<Value>(&contents)?;
    if value.is_object() {
        Ok(value)
    } else {
        Ok(json!({}))
    }
}

fn write_json_root(path: &Path, value: &Value) -> Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    fs::write(path, serde_json::to_string_pretty(value)?)?;
    Ok(())
}

fn upsert_codex_config(path: &Path, command: &ResolvedMcpCommand) -> Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }

    let contents = fs::read_to_string(path).unwrap_or_default();
    let mut document = contents
        .parse::<DocumentMut>()
        .unwrap_or_else(|_| DocumentMut::new());

    if !matches!(document.get("mcp_servers"), Some(Item::Table(_))) {
        document["mcp_servers"] = Item::Table(Table::new());
    }

    let mut args = Array::default();
    for arg in &command.args {
        args.push(arg.as_str());
    }

    document["mcp_servers"]["localflow"]["command"] = value(command.command.clone());
    document["mcp_servers"]["localflow"]["args"] = value(args);
    fs::write(path, document.to_string())?;
    Ok(())
}

fn upsert_claude_config(path: &Path, command: &ResolvedMcpCommand) -> Result<()> {
    let mut root = read_json_root(path)?;
    let Some(root_object) = root.as_object_mut() else {
        return Err(LocalFlowError::Unknown(
            "Claude config must be a JSON object".to_string(),
        ));
    };

    let mcp_servers = root_object
        .entry("mcpServers".to_string())
        .or_insert_with(|| json!({}));

    if !mcp_servers.is_object() {
        *mcp_servers = json!({});
    }

    let Some(mcp_servers_object) = mcp_servers.as_object_mut() else {
        return Err(LocalFlowError::Unknown(
            "Claude mcpServers config must be a JSON object".to_string(),
        ));
    };

    mcp_servers_object.insert(
        "localflow".to_string(),
        json!({
            "command": &command.command,
            "args": &command.args,
            "env": {},
            "type": "stdio",
        }),
    );

    write_json_root(path, &root)
}

fn upsert_claude_permissions(path: &Path) -> Result<()> {
    let mut root = read_json_root(path)?;
    let Some(root_object) = root.as_object_mut() else {
        return Err(LocalFlowError::Unknown(
            "Claude settings must be a JSON object".to_string(),
        ));
    };

    let permissions = root_object
        .entry("permissions".to_string())
        .or_insert_with(|| json!({}));
    if !permissions.is_object() {
        *permissions = json!({});
    }

    let Some(permissions_object) = permissions.as_object_mut() else {
        return Err(LocalFlowError::Unknown(
            "Claude permissions must be a JSON object".to_string(),
        ));
    };

    let allow = permissions_object
        .entry("allow".to_string())
        .or_insert_with(|| json!([]));
    if !allow.is_array() {
        *allow = json!([]);
    }

    let Some(allow_list) = allow.as_array_mut() else {
        return Err(LocalFlowError::Unknown(
            "Claude permissions.allow must be a JSON array".to_string(),
        ));
    };

    if !allow_list.iter().any(|value| value.as_str() == Some("mcp__localflow")) {
        allow_list.push(Value::String("mcp__localflow".to_string()));
    }

    write_json_root(path, &root)
}

fn build_mcp_setup_info(state: &AppState, command: ResolvedMcpCommand) -> McpSetupInfo {
    let workspace_path = preferred_workspace_path(state).map(|path| path.display().to_string());
    let home = dirs::home_dir().unwrap_or_else(std::env::temp_dir);
    let codex_path = codex_config_path(&home);
    let claude_path = claude_config_path(&home);
    let claude_permissions = claude_permissions_path(&home);

    let mut notes = vec![
        "Restart Codex or Claude Code after LocalFlow updates their MCP configuration.".to_string(),
        "LocalFlow launches the MCP server without a workspace argument, so it follows the most recently opened workspace automatically.".to_string(),
        "Claude Code also needs `mcp__localflow` in its permission allowlist, and LocalFlow now writes that entry for you.".to_string(),
    ];

    if command.command_exists {
        notes.push(format!(
            "Resolved MCP command from `{}`.",
            command.command_source
        ));
    } else {
        notes.push(
            "No standalone `localflow-mcp` binary was found, so the snippets fall back to `cargo run` from the source tree. That works for development but is slower than a packaged sidecar.".to_string(),
        );
    }

    if let Some(path) = &workspace_path {
        notes.push(format!("Current default workspace: `{path}`."));
    } else {
        notes.push(
            "Open a LocalFlow workspace once so new MCP sessions have a default workspace to attach to."
                .to_string(),
        );
    }

    McpSetupInfo {
        workspace_path,
        uses_recent_workspace: true,
        command: command.command.clone(),
        args: command.args.clone(),
        command_source: command.command_source.clone(),
        command_exists: command.command_exists,
        codex_config_path: codex_path.display().to_string(),
        claude_config_path: claude_path.display().to_string(),
        claude_permissions_path: claude_permissions.display().to_string(),
        codex_toml: codex_toml_snippet(&command),
        claude_json: claude_json_snippet(&command),
        notes,
    }
}

pub fn get_mcp_setup_info(state: &AppState) -> Result<McpSetupInfo> {
    Ok(build_mcp_setup_info(state, resolve_mcp_command(state)))
}

pub fn install_mcp_integration(state: &AppState) -> Result<McpSetupInfo> {
    let command = ensure_stable_mcp_install(state)?;
    let home = dirs::home_dir().unwrap_or_else(std::env::temp_dir);
    upsert_codex_config(&codex_config_path(&home), &command)?;
    upsert_claude_config(&claude_config_path(&home), &command)?;
    upsert_claude_permissions(&claude_permissions_path(&home))?;
    Ok(build_mcp_setup_info(state, command))
}

fn note_file_name(page_kind: &PageKind, note: &Note, index: usize) -> String {
    if *page_kind == PageKind::Document && index == 0 {
        "index.md".to_string()
    } else {
        format!("{}.md", slugify(&note.title))
    }
}

fn sync_docs_from_workspace(workspace_path: &Path, store: &mut WorkspaceStore) -> Result<i32> {
    let mut updated = 0;

    for record in &mut store.projects {
        let template = record.snapshot.template.as_ref();
        let page_kind = template.map(|item| item.page_kind.clone()).unwrap_or(PageKind::Board);
        let page_dir = storage::docs_dir(workspace_path).join(slugify(&record.snapshot.project.name));
        if !page_dir.exists() {
            continue;
        }

        for entry in fs::read_dir(&page_dir)?
            .filter_map(|item| item.ok())
            .filter(|item| item.path().extension().and_then(|ext| ext.to_str()) == Some("md"))
        {
            let path = entry.path();
            let content = fs::read_to_string(&path)?;
            let file_name = path.file_name().and_then(|item| item.to_str()).unwrap_or("index.md");
            let mut page_note_indices = record
                .snapshot
                .notes
                .iter()
                .enumerate()
                .filter(|(_, note)| note.card_id.is_none())
                .map(|(note_index, note)| (note_index, note.position))
                .collect::<Vec<_>>();
            page_note_indices.sort_by_key(|(_, position)| *position);

            let matching_note_index = page_note_indices.iter().enumerate().find_map(
                |(sorted_index, (note_index, _))| {
                    let note = &record.snapshot.notes[*note_index];
                    let is_named_match =
                        note_file_name(&page_kind, note, sorted_index) == file_name;
                    let is_slug_match =
                        slugify(&note.title) == file_name.trim_end_matches(".md");

                    if is_named_match || is_slug_match {
                        Some(*note_index)
                    } else {
                        None
                    }
                },
            );

            if let Some(note_index) = matching_note_index {
                let existing = &mut record.snapshot.notes[note_index];
                if existing.content != content {
                    existing.content = content;
                    existing.updated_at = now();
                    updated += 1;
                }
                continue;
            }

            let title = if file_name == "index.md" {
                record.snapshot.project.name.clone()
            } else {
                path.file_stem()
                    .and_then(|item| item.to_str())
                    .unwrap_or("Document")
                    .replace('-', " ")
            };

            let next_position = record
                .snapshot
                .notes
                .iter()
                .filter(|note| note.card_id.is_none())
                .count() as i32;
            record.snapshot.notes.push(Note {
                id: crate::utils::id::new_id(),
                project_id: record.snapshot.project.id.clone(),
                card_id: None,
                title,
                content,
                position: next_position,
                created_at: now(),
                updated_at: now(),
            });
            updated += 1;
        }
    }

    Ok(updated)
}

fn export_docs_to_workspace(workspace_path: &Path, store: &WorkspaceStore) -> Result<i32> {
    let docs_root = storage::docs_dir(workspace_path);
    fs::create_dir_all(&docs_root)?;
    let mut exported = 0;

    for record in &store.projects {
        let page_kind = record
            .snapshot
            .template
            .as_ref()
            .map(|item| item.page_kind.clone())
            .unwrap_or(PageKind::Board);
        let page_dir = docs_root.join(slugify(&record.snapshot.project.name));
        fs::create_dir_all(&page_dir)?;

        let mut notes = record
            .snapshot
            .notes
            .iter()
            .filter(|note| note.card_id.is_none())
            .collect::<Vec<_>>();
        notes.sort_by_key(|note| note.position);

        for (index, note) in notes.iter().enumerate() {
            let path = page_dir.join(note_file_name(&page_kind, note, index));
            fs::write(path, &note.content)?;
            exported += 1;
        }
    }

    Ok(exported)
}

fn write_bridge_files(workspace_path: &Path, store: &WorkspaceStore) -> Result<i32> {
    ensure_bridge_paths(workspace_path)?;

    let context = json!({
        "workspace": {
            "name": store.meta.name,
            "path": workspace_path.display().to_string(),
            "schemaVersion": store.meta.schema_version,
        },
        "pages": store.projects.iter().map(|record| {
            let template = record.snapshot.template.as_ref();
            json!({
                "id": record.snapshot.project.id,
                "name": record.snapshot.project.name,
                "description": record.snapshot.project.description,
                "templateId": record.snapshot.project.template_id,
                "pageKind": template.map(|item| serde_json::to_value(&item.page_kind).unwrap_or(json!("board"))).unwrap_or(json!("board")),
                "columns": record.snapshot.columns.iter().map(|column| &column.name).collect::<Vec<_>>(),
                "tasks": record.snapshot.cards.iter().map(|card| {
                    let column_name = record.snapshot.columns.iter().find(|column| column.id == card.column_id).map(|column| column.name.clone());
                    json!({
                        "id": card.id,
                        "title": card.title,
                        "priority": card.priority,
                        "column": column_name,
                    })
                }).collect::<Vec<_>>(),
                "docsPath": storage::docs_dir(workspace_path).join(slugify(&record.snapshot.project.name)).display().to_string(),
            })
        }).collect::<Vec<_>>(),
        "instructions": {
            "dropJsonOperationsInto": storage::agent_bridge_inbox_dir(workspace_path).display().to_string(),
            "editMarkdownDocsUnder": storage::docs_dir(workspace_path).display().to_string(),
        }
    });

    fs::write(
        storage::agent_bridge_context_path(workspace_path),
        serde_json::to_string_pretty(&context)?,
    )?;
    fs::write(
        storage::agent_bridge_schema_path(workspace_path),
        serde_json::to_string_pretty(&json!({
            "operations": [
                "create_page",
                "create_task",
                "update_task",
                "move_task",
                "write_note",
                "update_note",
                "write_doc_file"
            ]
        }))?,
    )?;
    fs::write(
        storage::agent_bridge_readme_path(workspace_path),
        [
            "# LocalFlow Agent Bridge",
            "",
            "1. Read `context.json` for the current workspace and page state.",
            "2. Write JSON operation files into `inbox/` to create pages, update tasks, or write notes.",
            "3. Edit markdown files in the workspace `docs/` directory to update exported documentation.",
            "4. Trigger a sync from the app to import docs and apply queued operations.",
            "",
            "Operation file example:",
            "```json",
            "{",
            "  \"operations\": [",
            "    {",
            "      \"type\": \"create_task\",",
            "      \"page_id\": \"project-id\",",
            "      \"column_name\": \"Todo\",",
            "      \"title\": \"Implement parser\"",
            "    }",
            "  ]",
            "}",
            "```",
            "",
        ]
        .join("\n"),
    )?;

    export_docs_to_workspace(workspace_path, store)
}

fn find_project_mut<'a>(store: &'a mut WorkspaceStore, page_id: &str) -> Result<&'a mut ProjectRecord> {
    store.projects
        .iter_mut()
        .find(|record| record.snapshot.project.id == page_id)
        .ok_or_else(|| LocalFlowError::ProjectNotFound(page_id.to_string()))
}

fn find_column_id(record: &ProjectRecord, name: Option<&str>) -> Result<String> {
    if let Some(name) = name {
        if let Some(column) = record
            .snapshot
            .columns
            .iter()
            .find(|column| column.name.eq_ignore_ascii_case(name))
        {
            return Ok(column.id.clone());
        }
    }

    record
        .snapshot
        .columns
        .first()
        .map(|column| column.id.clone())
        .ok_or_else(|| LocalFlowError::InvalidInput("No column available for this page".to_string()))
}

fn create_page_from_template(
    store: &mut WorkspaceStore,
    name: String,
    description: String,
    template_id: Option<String>,
) -> String {
    let template = template_id
        .as_ref()
        .and_then(|id| store.templates.iter().find(|item| &item.id == id))
        .cloned()
        .or_else(|| store.templates.first().cloned());

    let page_kind = template
        .as_ref()
        .map(|t| t.page_kind.clone())
        .unwrap_or(PageKind::Board);
    let project = Project {
        id: crate::utils::id::new_id(),
        name,
        description,
        template_id: template.as_ref().map(|item| item.id.clone()),
        parent_id: None,
        position: store.projects.len() as i32,
        page_kind,
        icon: None,
        created_at: now(),
        updated_at: now(),
    };
    let mut snapshot = storage::blank_project_snapshot(project.clone(), template.clone());

    if let Some(starter_tasks) = template
        .as_ref()
        .and_then(|item| item.config.starter_tasks.clone())
    {
        let first_column_id = snapshot
            .columns
            .first()
            .map(|column| column.id.clone())
            .unwrap_or_default();

        for (index, task) in starter_tasks.iter().enumerate() {
            let card_id = crate::utils::id::new_id();
            snapshot.cards.push(crate::models::Card {
                id: card_id.clone(),
                column_id: first_column_id.clone(),
                project_id: snapshot.project.id.clone(),
                title: task.title.clone(),
                description: task.description.clone().unwrap_or_default(),
                priority: task.priority.clone().unwrap_or_else(|| "medium".to_string()),
                due_date: None,
                position: index as i32,
                is_archived: false,
                labels: vec![],
                checklist_items: task
                    .checklist
                    .clone()
                    .unwrap_or_default()
                    .into_iter()
                    .enumerate()
                    .map(|(check_index, content)| ChecklistItem {
                        id: crate::utils::id::new_id(),
                        card_id: card_id.clone(),
                        content,
                        is_completed: false,
                        position: check_index as i32,
                        created_at: now(),
                        updated_at: now(),
                    })
                    .collect(),
                created_at: now(),
                updated_at: now(),
            });
        }
    }

    let page_id = snapshot.project.id.clone();
    storage::append_activity(&mut snapshot, "project", &page_id, "created");
    storage::recompute_snapshot(&mut snapshot);
    store.projects.insert(0, ProjectRecord { snapshot });
    page_id
}

pub fn apply_operation_public(
    workspace_path: &Path,
    store: &mut WorkspaceStore,
    operation: AgentOperation,
) -> Result<()> {
    apply_operation(workspace_path, store, operation)
}

fn apply_operation(
    workspace_path: &Path,
    store: &mut WorkspaceStore,
    operation: AgentOperation,
) -> Result<()> {
    match operation {
        AgentOperation::CreatePage {
            name,
            description,
            template_id,
        } => {
            create_page_from_template(store, name, description.unwrap_or_default(), template_id);
        }
        AgentOperation::CreateTask {
            page_id,
            column_name,
            title,
            description,
            priority,
            due_date,
        } => {
            let record = find_project_mut(store, &page_id)?;
            let column_id = find_column_id(record, column_name.as_deref())?;
            let position = record
                .snapshot
                .cards
                .iter()
                .filter(|card| card.column_id == column_id)
                .count() as i32;
            let card = crate::models::Card {
                id: crate::utils::id::new_id(),
                column_id,
                project_id: page_id.clone(),
                title,
                description: description.unwrap_or_default(),
                priority: priority.unwrap_or_else(|| "medium".to_string()),
                due_date,
                position,
                is_archived: false,
                labels: vec![],
                checklist_items: vec![],
                created_at: now(),
                updated_at: now(),
            };
            let card_id = card.id.clone();
            record.snapshot.cards.push(card);
            storage::append_activity(&mut record.snapshot, "card", &card_id, "created");
            storage::recompute_snapshot(&mut record.snapshot);
        }
        AgentOperation::UpdateTask {
            page_id,
            task_id,
            title,
            description,
            priority,
            due_date,
        } => {
            let record = find_project_mut(store, &page_id)?;
            let card = record
                .snapshot
                .cards
                .iter_mut()
                .find(|card| card.id == task_id)
                .ok_or_else(|| LocalFlowError::CardNotFound(task_id.clone()))?;
            if let Some(title) = title {
                card.title = title;
            }
            if let Some(description) = description {
                card.description = description;
            }
            if let Some(priority) = priority {
                card.priority = priority;
            }
            card.due_date = due_date;
            card.updated_at = now();
            storage::append_activity(&mut record.snapshot, "card", &task_id, "updated");
            storage::recompute_snapshot(&mut record.snapshot);
        }
        AgentOperation::MoveTask {
            page_id,
            task_id,
            column_name,
        } => {
            let record = find_project_mut(store, &page_id)?;
            let column_id = find_column_id(record, Some(&column_name))?;
            let next_position = record
                .snapshot
                .cards
                .iter()
                .filter(|card| card.column_id == column_id && card.id != task_id)
                .count() as i32;
            let card = record
                .snapshot
                .cards
                .iter_mut()
                .find(|card| card.id == task_id)
                .ok_or_else(|| LocalFlowError::CardNotFound(task_id.clone()))?;
            card.column_id = column_id;
            card.position = next_position;
            card.updated_at = now();
            storage::append_activity(&mut record.snapshot, "card", &task_id, "moved");
            storage::recompute_snapshot(&mut record.snapshot);
        }
        AgentOperation::WriteNote {
            page_id,
            title,
            content,
            card_id,
        } => {
            let record = find_project_mut(store, &page_id)?;
            if let Some(existing) = record.snapshot.notes.iter_mut().find(|note| {
                note.card_id == card_id && note.title.eq_ignore_ascii_case(&title)
            }) {
                existing.content = content;
                existing.updated_at = now();
                let note_id = existing.id.clone();
                storage::append_activity(&mut record.snapshot, "note", &note_id, "updated");
            } else {
                let note = Note {
                    id: crate::utils::id::new_id(),
                    project_id: page_id.clone(),
                    card_id,
                    title,
                    content,
                    position: record.snapshot.notes.len() as i32,
                    created_at: now(),
                    updated_at: now(),
                };
                let note_id = note.id.clone();
                record.snapshot.notes.push(note);
                storage::append_activity(&mut record.snapshot, "note", &note_id, "created");
            }
        }
        AgentOperation::UpdateNote {
            page_id,
            note_id,
            title,
            content,
        } => {
            let record = find_project_mut(store, &page_id)?;
            let note = record
                .snapshot
                .notes
                .iter_mut()
                .find(|note| note.id == note_id)
                .ok_or_else(|| LocalFlowError::InvalidInput(format!("Note not found: {note_id}")))?;
            if let Some(title) = title {
                note.title = title;
            }
            if let Some(content) = content {
                note.content = content;
            }
            note.updated_at = now();
            storage::append_activity(&mut record.snapshot, "note", &note_id, "updated");
        }
        AgentOperation::WriteDocFile {
            page_id,
            relative_path,
            content,
            title,
        } => {
            let record = find_project_mut(store, &page_id)?;
            let safe_relative = sanitize_relative_path(&relative_path)?;
            let page_dir = storage::docs_dir(workspace_path).join(slugify(&record.snapshot.project.name));
            fs::create_dir_all(&page_dir)?;
            let full_path = page_dir.join(&safe_relative);
            if let Some(parent) = full_path.parent() {
                fs::create_dir_all(parent)?;
            }
            fs::write(&full_path, &content)?;

            let note_title = title.unwrap_or_else(|| {
                full_path
                    .file_stem()
                    .and_then(|item| item.to_str())
                    .unwrap_or("Document")
                    .replace('-', " ")
            });

            if let Some(existing) = record
                .snapshot
                .notes
                .iter_mut()
                .find(|note| note.card_id.is_none() && note.title.eq_ignore_ascii_case(&note_title))
            {
                existing.content = content;
                existing.updated_at = now();
                let note_id = existing.id.clone();
                storage::append_activity(&mut record.snapshot, "note", &note_id, "updated");
            } else {
                let note = Note {
                    id: crate::utils::id::new_id(),
                    project_id: page_id.clone(),
                    card_id: None,
                    title: note_title,
                    content,
                    position: record.snapshot.notes.len() as i32,
                    created_at: now(),
                    updated_at: now(),
                };
                let note_id = note.id.clone();
                record.snapshot.notes.push(note);
                storage::append_activity(&mut record.snapshot, "note", &note_id, "created");
            }
        }
    }

    Ok(())
}

pub fn get_agent_bridge_status(state: &AppState) -> Result<AgentBridgeStatus> {
    let workspace_path = state.current_workspace()?;
    bridge_status(&workspace_path)
}

pub fn sync_agent_bridge(state: &AppState) -> Result<AgentBridgeSyncResult> {
    let (workspace_path, mut store) = storage::current_workspace_store(state)?;
    ensure_bridge_paths(&workspace_path)?;

    let mut updated_docs = sync_docs_from_workspace(&workspace_path, &mut store)?;
    let mut applied_operations = 0;
    let mut archived_files = vec![];

    let mut inbox_entries = fs::read_dir(storage::agent_bridge_inbox_dir(&workspace_path))?
        .filter_map(|entry| entry.ok())
        .collect::<Vec<_>>();
    inbox_entries.sort_by_key(|entry| entry.path());

    for entry in inbox_entries {
        let path = entry.path();
        if path.extension().and_then(|ext| ext.to_str()) != Some("json") {
            continue;
        }

        let payload = fs::read_to_string(&path)?;
        let batch: AgentOperationBatch = serde_json::from_str(&payload)?;
        for operation in batch.operations {
            apply_operation(&workspace_path, &mut store, operation)?;
            applied_operations += 1;
        }

        let archived_path = storage::agent_bridge_archive_dir(&workspace_path).join(format!(
            "{}-{}",
            chrono::Utc::now().format("%Y%m%d%H%M%S"),
            path.file_name().and_then(|item| item.to_str()).unwrap_or("operations.json")
        ));
        fs::rename(&path, &archived_path)?;
        archived_files.push(archived_path.display().to_string());
    }

    if applied_operations > 0 || updated_docs > 0 {
        storage::save_workspace_store(&workspace_path, &store)?;
    }

    updated_docs += write_bridge_files(&workspace_path, &store)?;

    Ok(AgentBridgeSyncResult {
        status: bridge_status(&workspace_path)?,
        applied_operations,
        updated_docs,
        archived_files,
    })
}
