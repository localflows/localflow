use std::path::PathBuf;
use std::sync::Mutex;

use crate::{LocalFlowError, Result};

pub struct AppState {
    profile_root: PathBuf,
    current_workspace: Mutex<Option<PathBuf>>,
}

impl AppState {
    pub fn new() -> Self {
        let profile_root = dirs::home_dir()
            .unwrap_or_else(std::env::temp_dir)
            .join(".localflow");
        Self {
            profile_root,
            current_workspace: Mutex::new(None),
        }
    }

    pub fn profile_root(&self) -> PathBuf {
        self.profile_root.clone()
    }

    pub fn workspaces_dir(&self) -> PathBuf {
        self.profile_root.join("workspaces")
    }

    pub fn set_current_workspace(&self, path: PathBuf) -> Result<()> {
        let mut guard = self
            .current_workspace
            .lock()
            .map_err(|_| LocalFlowError::Unknown("Workspace state lock poisoned".to_string()))?;
        *guard = Some(path);
        Ok(())
    }

    pub fn current_workspace(&self) -> Result<PathBuf> {
        let guard = self
            .current_workspace
            .lock()
            .map_err(|_| LocalFlowError::Unknown("Workspace state lock poisoned".to_string()))?;

        guard
            .clone()
            .ok_or_else(|| LocalFlowError::WorkspaceNotFound("No workspace is currently open".to_string()))
    }
}
