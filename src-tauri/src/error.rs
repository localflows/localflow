use thiserror::Error;

#[derive(Error, Debug)]
pub enum LocalFlowError {
    #[error("SQLite error: {0}")]
    Sqlite(#[from] rusqlite::Error),
    
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    
    #[error("Serialization error: {0}")]
    Serialization(#[from] serde_json::Error),
    
    #[error("Workspace not found: {0}")]
    WorkspaceNotFound(String),
    
    #[error("Project not found: {0}")]
    ProjectNotFound(String),
    
    #[error("Card not found: {0}")]
    CardNotFound(String),
    
    #[error("Invalid input: {0}")]
    InvalidInput(String),
    
    #[error("AI provider error: {0}")]
    AIProvider(String),
    
    #[error("Template error: {0}")]
    Template(String),
    
    #[error("Unknown error: {0}")]
    Unknown(String),
}

pub type Result<T> = std::result::Result<T, LocalFlowError>;

impl serde::Serialize for LocalFlowError {
    fn serialize<S>(&self, serializer: S) -> std::result::Result<S::Ok, S::Error>
    where
        S: serde::ser::Serializer,
    {
        serializer.serialize_str(self.to_string().as_ref())
    }
}
