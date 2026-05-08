use std::path::PathBuf;

#[derive(Debug, Clone)]
pub struct ProfileDatabase {
    pub path: PathBuf,
}

impl ProfileDatabase {
    pub fn new(path: PathBuf) -> Self {
        Self { path }
    }
}
