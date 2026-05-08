use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum PageKind {
    Board,
    Document,
}

impl Default for PageKind {
    fn default() -> Self {
        Self::Board
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TemplateConfig {
    pub columns: Vec<String>,
    pub labels: Vec<TemplateLabel>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub task_types: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub checklist_presets: Option<std::collections::HashMap<String, Vec<String>>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub document_sections: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub starter_tasks: Option<Vec<StarterTaskConfig>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TemplateLabel {
    pub name: String,
    pub color: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StarterTaskConfig {
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub priority: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub checklist: Option<Vec<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Template {
    pub id: String,
    pub name: String,
    pub description: String,
    pub r#type: String,
    #[serde(default)]
    pub page_kind: PageKind,
    pub config: TemplateConfig,
    pub created_at: String,
    pub updated_at: String,
}
