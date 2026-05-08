use std::collections::HashMap;

use serde::{Deserialize, Serialize};

use crate::models::{AppSettings, PageKind, ProjectSnapshot, Template, WorkspaceMeta, WorkspaceSettings, WorkspaceSummary};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileStore {
    pub app_settings: AppSettings,
    pub recent_workspaces: Vec<WorkspaceSummary>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectRecord {
    pub snapshot: ProjectSnapshot,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceStore {
    pub meta: WorkspaceMeta,
    pub templates: Vec<Template>,
    pub projects: Vec<ProjectRecord>,
    pub settings: WorkspaceSettings,
    #[serde(default)]
    pub collapsed_pages: HashMap<String, bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PageTreeNode {
    pub id: String,
    pub name: String,
    pub page_kind: PageKind,
    pub icon: Option<String>,
    pub parent_id: Option<String>,
    pub position: i32,
    pub has_children: bool,
    pub is_collapsed: bool,
    pub template_name: Option<String>,
    pub updated_at: String,
}
