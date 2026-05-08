use std::fs;
use std::path::PathBuf;

use crate::models::{CreateWorkspaceRequest, WorkspaceMeta, WorkspaceSummary};
use crate::services::state::AppState;
use crate::services::storage;
use crate::{LocalFlowError, Result};

fn summarize(path: &PathBuf, meta: &WorkspaceMeta) -> WorkspaceSummary {
    WorkspaceSummary {
        id: meta.id.clone(),
        name: meta.name.clone(),
        path: path.display().to_string(),
        last_opened_at: chrono::Utc::now().to_rfc3339(),
    }
}

fn normalize_workspace_path(path: &str) -> PathBuf {
    crate::utils::path::normalize(path)
}

fn validate_workspace_path(state: &AppState, path: &PathBuf) -> Result<()> {
    if path.as_os_str().is_empty() {
        return Err(LocalFlowError::InvalidInput(
            "Workspace path cannot be empty".to_string(),
        ));
    }

    if *path == state.workspaces_dir() {
        return Err(LocalFlowError::InvalidInput(
            "Choose a folder inside `~/.localflow/workspaces`, not the workspaces container itself."
                .to_string(),
        ));
    }

    Ok(())
}

pub fn create_workspace(state: &AppState, request: CreateWorkspaceRequest) -> Result<WorkspaceSummary> {
    let path = normalize_workspace_path(&request.path);
    validate_workspace_path(state, &path)?;
    fs::create_dir_all(&path)?;

    let mut store = storage::ensure_workspace_store(&path, &request.name)?;
    store.meta.name = request.name.clone();
    store.meta.updated_at = chrono::Utc::now().to_rfc3339();
    storage::save_workspace_store(&path, &store)?;

    let summary = summarize(&path, &store.meta);
    let mut profile = storage::ensure_profile_store(state)?;
    storage::touch_recent_workspace(&mut profile, &summary);
    storage::save_profile_store(state, &profile)?;
    state.set_current_workspace(path)?;
    Ok(summary)
}

pub fn open_workspace(state: &AppState, path: Option<String>) -> Result<WorkspaceSummary> {
    let requested = if let Some(path) = path {
        normalize_workspace_path(&path)
    } else {
        let profile = storage::ensure_profile_store(state)?;
        let recent = profile
            .recent_workspaces
            .first()
            .ok_or_else(|| LocalFlowError::WorkspaceNotFound("No recent workspace found".to_string()))?;
        normalize_workspace_path(&recent.path)
    };
    validate_workspace_path(state, &requested)?;

    let store = storage::load_workspace_store(&requested)?;
    let summary = summarize(&requested, &store.meta);
    let mut profile = storage::ensure_profile_store(state)?;
    storage::touch_recent_workspace(&mut profile, &summary);
    storage::save_profile_store(state, &profile)?;
    state.set_current_workspace(requested)?;
    Ok(summary)
}

pub fn get_workspace_meta(state: &AppState) -> Result<WorkspaceMeta> {
    let (_, store) = storage::current_workspace_store(state)?;
    Ok(store.meta)
}
