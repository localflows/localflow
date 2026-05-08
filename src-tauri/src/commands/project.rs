use tauri::State;

use crate::models::{
    CreateProjectRequest, DeletePageRequest, DuplicatePageRequest, MovePageRequest,
    PageTreeNode, Project, ProjectSnapshot, RenamePageRequest, Template,
    TogglePageCollapseRequest,
};
use crate::services::project;
use crate::services::state::AppState;
use crate::Result;

#[tauri::command]
pub async fn list_templates(state: State<'_, AppState>) -> Result<Vec<Template>> {
    project::list_templates(&state)
}

#[tauri::command]
pub async fn create_project(
    state: State<'_, AppState>,
    name: String,
    description: String,
    template_id: Option<String>,
    parent_id: Option<String>,
) -> Result<Project> {
    project::create_project(
        &state,
        CreateProjectRequest {
            name,
            description,
            template_id,
            parent_id,
        },
    )
}

#[tauri::command]
pub async fn list_projects(state: State<'_, AppState>) -> Result<Vec<Project>> {
    project::list_projects(&state)
}

#[tauri::command]
pub async fn get_project_snapshot(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<ProjectSnapshot> {
    project::get_project_snapshot(&state, &project_id)
}

#[tauri::command]
pub async fn get_page_tree(state: State<'_, AppState>) -> Result<Vec<PageTreeNode>> {
    project::get_page_tree(&state)
}

#[tauri::command]
pub async fn rename_page(
    state: State<'_, AppState>,
    page_id: String,
    name: String,
) -> Result<Project> {
    project::rename_page(&state, RenamePageRequest { page_id, name })
}

#[tauri::command]
pub async fn move_page(
    state: State<'_, AppState>,
    page_id: String,
    parent_id: Option<String>,
    position: Option<i32>,
) -> Result<Project> {
    project::move_page(
        &state,
        MovePageRequest {
            page_id,
            parent_id,
            position,
        },
    )
}

#[tauri::command]
pub async fn delete_page(
    state: State<'_, AppState>,
    page_id: String,
) -> Result<bool> {
    project::delete_page(&state, DeletePageRequest { page_id })
}

#[tauri::command]
pub async fn duplicate_page(
    state: State<'_, AppState>,
    page_id: String,
) -> Result<Project> {
    project::duplicate_page(&state, DuplicatePageRequest { page_id })
}

#[tauri::command]
pub async fn toggle_page_collapse(
    state: State<'_, AppState>,
    page_id: String,
    collapsed: bool,
) -> Result<bool> {
    project::toggle_page_collapse(&state, TogglePageCollapseRequest { page_id, collapsed })
}
