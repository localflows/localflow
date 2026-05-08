use crate::models::WorkspaceSummary;
use crate::services::state::AppState;
use crate::services::storage;
use crate::Result;

pub fn list_recent_workspaces(state: &AppState) -> Result<Vec<WorkspaceSummary>> {
    Ok(storage::ensure_profile_store(state)?.recent_workspaces)
}
