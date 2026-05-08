use std::path::PathBuf;

#[derive(Debug, Clone)]
pub struct WorkspaceDatabase {
    pub path: PathBuf,
}

impl WorkspaceDatabase {
    pub fn new(path: PathBuf) -> Self {
        Self { path }
    }
}
