use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AIProvider {
    Codex,
    ClaudeCode,
}

impl AIProvider {
    pub fn as_str(&self) -> &'static str {
        match self {
            AIProvider::Codex => "codex",
            AIProvider::ClaudeCode => "claude_code",
        }
    }
}

impl From<String> for AIProvider {
    fn from(s: String) -> Self {
        match s.as_str() {
            "claude_code" => AIProvider::ClaudeCode,
            _ => AIProvider::Codex,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AIActionType {
    TaskBreakdown,
    ImplementationPlan,
    SummarizeStatus,
    DraftPrompt,
    ReviewFiles,
    ReleaseChecklist,
}

impl AIActionType {
    pub fn as_str(&self) -> &'static str {
        match self {
            AIActionType::TaskBreakdown => "task_breakdown",
            AIActionType::ImplementationPlan => "implementation_plan",
            AIActionType::SummarizeStatus => "summarize_status",
            AIActionType::DraftPrompt => "draft_prompt",
            AIActionType::ReviewFiles => "review_files",
            AIActionType::ReleaseChecklist => "release_checklist",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AIInvocation {
    pub provider: AIProvider,
    pub action_type: AIActionType,
    pub prompt: String,
    pub context_refs: Vec<String>,
    pub command: Vec<String>,
    pub dry_run: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AIPreview {
    pub id: String,
    pub provider: AIProvider,
    pub action_type: AIActionType,
    pub prompt: String,
    pub context_refs: Vec<String>,
    pub command: Vec<String>,
    pub dry_run: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AIExecution {
    pub id: String,
    pub project_id: String,
    pub card_id: Option<String>,
    pub provider: AIProvider,
    pub action_type: AIActionType,
    pub input_prompt: String,
    pub context_refs: Vec<String>,
    pub resolved_command: Vec<String>,
    pub dry_run: bool,
    pub approval_mode: String,
    pub approved_by_user: bool,
    pub output: Option<String>,
    pub exit_status: Option<i32>,
    pub error_message: Option<String>,
    pub execution_time_ms: Option<i32>,
    pub executed_at: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AIProviderConfig {
    pub provider: AIProvider,
    pub command_path: String,
    pub enabled: bool,
    pub timeout_seconds: i32,
}
