use serde::{Deserialize, Serialize};

use crate::models::AIProviderConfig;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub ai_providers: Vec<AIProviderConfig>,
    pub trusted_mode: bool,
    pub theme: String,
}
