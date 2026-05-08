use tauri::State;

use crate::models::{AIActionType, AIExecution, AIPreview, AIPreviewRequest, AIProvider};
use crate::services::ai;
use crate::services::state::AppState;
use crate::Result;

#[tauri::command]
pub async fn build_ai_preview(
    state: State<'_, AppState>,
    provider: AIProvider,
    action_type: AIActionType,
    project_id: String,
    card_id: Option<String>,
    context_refs: Vec<String>,
    prompt: Option<String>,
    approved_by_user: Option<bool>,
) -> Result<AIPreview> {
    ai::build_preview(
        &state,
        AIPreviewRequest {
            provider,
            action_type,
            project_id,
            card_id,
            context_refs,
            prompt,
            approved_by_user,
        },
    )
}

#[tauri::command]
pub async fn execute_ai_action(
    state: State<'_, AppState>,
    provider: AIProvider,
    action_type: AIActionType,
    project_id: String,
    card_id: Option<String>,
    context_refs: Vec<String>,
    prompt: Option<String>,
    approved_by_user: Option<bool>,
) -> Result<AIExecution> {
    ai::execute_action(
        &state,
        AIPreviewRequest {
            provider,
            action_type,
            project_id,
            card_id,
            context_refs,
            prompt,
            approved_by_user,
        },
    )
    .await
}
