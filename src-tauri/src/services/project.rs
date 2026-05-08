use crate::models::{
    CreateProjectRequest, DeletePageRequest, DuplicatePageRequest, MovePageRequest,
    PageKind, PageTreeNode, Project, ProjectSnapshot, RenamePageRequest, Template,
    TogglePageCollapseRequest,
};
use crate::services::state::AppState;
use crate::services::storage;
use crate::{LocalFlowError, Result};

fn find_project<'a>(
    projects: &'a [crate::models::ProjectRecord],
    project_id: &str,
) -> Result<&'a crate::models::ProjectRecord> {
    projects
        .iter()
        .find(|record| record.snapshot.project.id == project_id)
        .ok_or_else(|| LocalFlowError::ProjectNotFound(project_id.to_string()))
}

pub fn list_templates(state: &AppState) -> Result<Vec<Template>> {
    let (_, store) = storage::current_workspace_store(state)?;
    Ok(store.templates)
}

pub fn create_project(state: &AppState, request: CreateProjectRequest) -> Result<Project> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let template = request
        .template_id
        .as_ref()
        .and_then(|template_id| store.templates.iter().find(|item| &item.id == template_id))
        .cloned()
        .or_else(|| store.templates.first().cloned());

    let page_kind = template
        .as_ref()
        .map(|t| t.page_kind.clone())
        .unwrap_or(PageKind::Board);

    // Calculate position among siblings with same parent
    let sibling_count = store
        .projects
        .iter()
        .filter(|r| r.snapshot.project.parent_id == request.parent_id)
        .count() as i32;

    let project = Project {
        id: crate::utils::id::new_id(),
        name: request.name,
        description: request.description,
        template_id: template.as_ref().map(|item| item.id.clone()),
        parent_id: request.parent_id,
        position: sibling_count,
        page_kind,
        icon: None,
        created_at: chrono::Utc::now().to_rfc3339(),
        updated_at: chrono::Utc::now().to_rfc3339(),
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
                    .map(|(check_index, content)| crate::models::ChecklistItem {
                        id: crate::utils::id::new_id(),
                        card_id: card_id.clone(),
                        content,
                        is_completed: false,
                        position: check_index as i32,
                        created_at: chrono::Utc::now().to_rfc3339(),
                        updated_at: chrono::Utc::now().to_rfc3339(),
                    })
                    .collect(),
                created_at: chrono::Utc::now().to_rfc3339(),
                updated_at: chrono::Utc::now().to_rfc3339(),
            });
        }
    }

    let project_id = snapshot.project.id.clone();
    storage::append_activity(&mut snapshot, "project", &project_id, "created");
    storage::recompute_snapshot(&mut snapshot);
    store
        .projects
        .insert(0, crate::models::ProjectRecord { snapshot });
    storage::save_workspace_store(&path, &store)?;

    Ok(project)
}

pub fn list_projects(state: &AppState) -> Result<Vec<Project>> {
    let (_, store) = storage::current_workspace_store(state)?;
    Ok(store
        .projects
        .into_iter()
        .map(|record| record.snapshot.project)
        .collect())
}

pub fn get_project_snapshot(state: &AppState, project_id: &str) -> Result<ProjectSnapshot> {
    let (_, store) = storage::current_workspace_store(state)?;
    Ok(find_project(&store.projects, project_id)?.snapshot.clone())
}

pub fn get_page_tree(state: &AppState) -> Result<Vec<PageTreeNode>> {
    let (_, store) = storage::current_workspace_store(state)?;

    // Build a set of IDs that have children
    let parent_ids: std::collections::HashSet<String> = store
        .projects
        .iter()
        .filter_map(|r| r.snapshot.project.parent_id.clone())
        .collect();

    let mut nodes: Vec<PageTreeNode> = store
        .projects
        .iter()
        .map(|record| {
            let project = &record.snapshot.project;
            let template_name = record.snapshot.template.as_ref().map(|t| t.name.clone());
            let is_collapsed = store
                .collapsed_pages
                .get(&project.id)
                .copied()
                .unwrap_or(false);

            PageTreeNode {
                id: project.id.clone(),
                name: project.name.clone(),
                page_kind: project.page_kind.clone(),
                icon: project.icon.clone(),
                parent_id: project.parent_id.clone(),
                position: project.position,
                has_children: parent_ids.contains(&project.id),
                is_collapsed,
                template_name,
                updated_at: project.updated_at.clone(),
            }
        })
        .collect();

    // Sort by position within each parent group
    nodes.sort_by(|a, b| {
        a.parent_id
            .cmp(&b.parent_id)
            .then(a.position.cmp(&b.position))
    });

    Ok(nodes)
}

pub fn rename_page(state: &AppState, request: RenamePageRequest) -> Result<Project> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let record = store
        .projects
        .iter_mut()
        .find(|r| r.snapshot.project.id == request.page_id)
        .ok_or_else(|| LocalFlowError::ProjectNotFound(request.page_id.clone()))?;

    record.snapshot.project.name = request.name;
    record.snapshot.project.updated_at = chrono::Utc::now().to_rfc3339();
    let project = record.snapshot.project.clone();

    storage::save_workspace_store(&path, &store)?;
    Ok(project)
}

pub fn move_page(state: &AppState, request: MovePageRequest) -> Result<Project> {
    let (path, mut store) = storage::current_workspace_store(state)?;

    // Prevent moving a page under itself or its descendants
    if let Some(ref new_parent) = request.parent_id {
        let mut check_id = Some(new_parent.clone());
        while let Some(cid) = check_id {
            if cid == request.page_id {
                return Err(LocalFlowError::InvalidInput(
                    "Cannot move a page under itself or its descendants".to_string(),
                ));
            }
            check_id = store
                .projects
                .iter()
                .find(|r| r.snapshot.project.id == cid)
                .and_then(|r| r.snapshot.project.parent_id.clone());
        }
    }

    let record = store
        .projects
        .iter_mut()
        .find(|r| r.snapshot.project.id == request.page_id)
        .ok_or_else(|| LocalFlowError::ProjectNotFound(request.page_id.clone()))?;

    record.snapshot.project.parent_id = request.parent_id.clone();
    if let Some(pos) = request.position {
        record.snapshot.project.position = pos;
    }
    record.snapshot.project.updated_at = chrono::Utc::now().to_rfc3339();
    let project = record.snapshot.project.clone();

    // Re-sequence siblings
    let parent_id = request.parent_id;
    let mut siblings: Vec<usize> = store
        .projects
        .iter()
        .enumerate()
        .filter(|(_, r)| r.snapshot.project.parent_id == parent_id)
        .map(|(i, _)| i)
        .collect();
    siblings.sort_by_key(|i| store.projects[*i].snapshot.project.position);
    for (seq, idx) in siblings.iter().enumerate() {
        store.projects[*idx].snapshot.project.position = seq as i32;
    }

    storage::save_workspace_store(&path, &store)?;
    Ok(project)
}

pub fn delete_page(state: &AppState, request: DeletePageRequest) -> Result<bool> {
    let (path, mut store) = storage::current_workspace_store(state)?;

    // Collect all descendant IDs recursively
    let mut to_remove = vec![request.page_id.clone()];
    let mut i = 0;
    while i < to_remove.len() {
        let parent = &to_remove[i];
        let children: Vec<String> = store
            .projects
            .iter()
            .filter(|r| r.snapshot.project.parent_id.as_deref() == Some(parent))
            .map(|r| r.snapshot.project.id.clone())
            .collect();
        to_remove.extend(children);
        i += 1;
    }

    let remove_set: std::collections::HashSet<&str> =
        to_remove.iter().map(|s| s.as_str()).collect();
    store
        .projects
        .retain(|r| !remove_set.contains(r.snapshot.project.id.as_str()));

    storage::save_workspace_store(&path, &store)?;
    Ok(true)
}

pub fn duplicate_page(state: &AppState, request: DuplicatePageRequest) -> Result<Project> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let source = find_project(&store.projects, &request.page_id)?.snapshot.clone();

    let new_id = crate::utils::id::new_id();
    let now = chrono::Utc::now().to_rfc3339();

    let sibling_count = store
        .projects
        .iter()
        .filter(|r| r.snapshot.project.parent_id == source.project.parent_id)
        .count() as i32;

    let mut new_snapshot = source;
    new_snapshot.project.id = new_id.clone();
    new_snapshot.project.name = format!("{} (copy)", new_snapshot.project.name);
    new_snapshot.project.position = sibling_count;
    new_snapshot.project.created_at = now.clone();
    new_snapshot.project.updated_at = now;

    // Re-ID all sub-entities
    let board_id = crate::utils::id::new_id();
    new_snapshot.board.id = board_id.clone();
    new_snapshot.board.project_id = new_id.clone();
    for col in &mut new_snapshot.columns {
        col.id = crate::utils::id::new_id();
        col.board_id = board_id.clone();
        col.project_id = new_id.clone();
    }
    for card in &mut new_snapshot.cards {
        card.id = crate::utils::id::new_id();
        card.project_id = new_id.clone();
    }
    for note in &mut new_snapshot.notes {
        note.id = crate::utils::id::new_id();
        note.project_id = new_id.clone();
    }
    new_snapshot.activity.clear();
    new_snapshot.ai_executions.clear();
    new_snapshot.attachments.clear();

    let project = new_snapshot.project.clone();
    store
        .projects
        .push(crate::models::ProjectRecord { snapshot: new_snapshot });
    storage::save_workspace_store(&path, &store)?;
    Ok(project)
}

pub fn toggle_page_collapse(state: &AppState, request: TogglePageCollapseRequest) -> Result<bool> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    if request.collapsed {
        store
            .collapsed_pages
            .insert(request.page_id, true);
    } else {
        store.collapsed_pages.remove(&request.page_id);
    }
    storage::save_workspace_store(&path, &store)?;
    Ok(true)
}
