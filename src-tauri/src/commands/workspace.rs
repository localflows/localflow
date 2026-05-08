use tauri::State;

use crate::models::{CreateWorkspaceRequest, WorkspaceMeta, WorkspaceSummary};
use crate::services::state::AppState;
use crate::services::workspace;
use crate::Result;

#[tauri::command]
pub async fn create_workspace(
    state: State<'_, AppState>,
    name: String,
    path: String,
) -> Result<WorkspaceSummary> {
    workspace::create_workspace(&state, CreateWorkspaceRequest { name, path })
}

#[tauri::command]
pub async fn open_workspace(
    state: State<'_, AppState>,
    path: Option<String>,
) -> Result<WorkspaceSummary> {
    workspace::open_workspace(&state, path)
}

#[tauri::command]
pub async fn get_workspace_meta(state: State<'_, AppState>) -> Result<WorkspaceMeta> {
    workspace::get_workspace_meta(&state)
}
