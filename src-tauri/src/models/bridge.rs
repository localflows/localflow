use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentBridgeStatus {
    pub workspace_path: String,
    pub bridge_dir: String,
    pub inbox_dir: String,
    pub archive_dir: String,
    pub context_file: String,
    pub docs_dir: String,
    pub pending_files: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentBridgeSyncResult {
    pub status: AgentBridgeStatus,
    pub applied_operations: i32,
    pub updated_docs: i32,
    pub archived_files: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct McpSetupInfo {
    pub workspace_path: Option<String>,
    pub uses_recent_workspace: bool,
    pub command: String,
    pub args: Vec<String>,
    pub command_source: String,
    pub command_exists: bool,
    pub codex_config_path: String,
    pub claude_config_path: String,
    pub claude_permissions_path: String,
    pub codex_toml: String,
    pub claude_json: String,
    pub notes: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentOperationBatch {
    pub operations: Vec<AgentOperation>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum AgentOperation {
    CreatePage {
        name: String,
        description: Option<String>,
        template_id: Option<String>,
    },
    CreateTask {
        page_id: String,
        column_name: Option<String>,
        title: String,
        description: Option<String>,
        priority: Option<String>,
        due_date: Option<String>,
    },
    UpdateTask {
        page_id: String,
        task_id: String,
        title: Option<String>,
        description: Option<String>,
        priority: Option<String>,
        due_date: Option<String>,
    },
    MoveTask {
        page_id: String,
        task_id: String,
        column_name: String,
    },
    WriteNote {
        page_id: String,
        title: String,
        content: String,
        card_id: Option<String>,
    },
    UpdateNote {
        page_id: String,
        note_id: String,
        title: Option<String>,
        content: Option<String>,
    },
    WriteDocFile {
        page_id: String,
        relative_path: String,
        content: String,
        title: Option<String>,
    },
}
