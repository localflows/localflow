use tauri::State;

use crate::models::WorkspaceSummary;
use crate::services::profile;
use crate::services::state::AppState;
use crate::Result;

#[tauri::command]
pub async fn list_recent_workspaces(state: State<'_, AppState>) -> Result<Vec<WorkspaceSummary>> {
    profile::list_recent_workspaces(&state)
}
