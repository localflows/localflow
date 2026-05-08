use std::path::{Path, PathBuf};

pub fn normalize(path: &str) -> PathBuf {
    Path::new(path).components().collect()
}
