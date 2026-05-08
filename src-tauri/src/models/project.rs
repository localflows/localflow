use serde::{Deserialize, Serialize};

use crate::models::{AIExecution, ActivityEvent, Attachment, Board, Card, Column, Note, PageKind, Template};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: String,
    pub name: String,
    pub description: String,
    pub template_id: Option<String>,
    #[serde(default)]
    pub parent_id: Option<String>,
    #[serde(default)]
    pub position: i32,
    #[serde(default)]
    pub page_kind: PageKind,
    #[serde(default)]
    pub icon: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectStats {
    pub cards: i32,
    pub completed: i32,
    pub in_progress: i32,
    pub overdue: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectSnapshot {
    pub project: Project,
    pub template: Option<Template>,
    pub board: Board,
    pub columns: Vec<Column>,
    pub cards: Vec<Card>,
    pub notes: Vec<Note>,
    pub attachments: Vec<Attachment>,
    pub ai_executions: Vec<AIExecution>,
    pub activity: Vec<ActivityEvent>,
    pub stats: ProjectStats,
}
