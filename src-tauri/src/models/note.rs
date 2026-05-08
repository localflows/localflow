use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Note {
    pub id: String,
    pub project_id: String,
    pub card_id: Option<String>,
    pub title: String,
    pub content: String,
    pub position: i32,
    pub created_at: String,
    pub updated_at: String,
}
