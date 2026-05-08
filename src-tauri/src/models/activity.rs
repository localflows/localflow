use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityEvent {
    pub id: String,
    pub project_id: String,
    pub card_id: Option<String>,
    pub entity_type: String,
    pub entity_id: String,
    pub action: String,
    pub details: Option<serde_json::Value>,
    pub created_at: String,
}
