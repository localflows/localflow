use tauri::State;

use crate::models::{Attachment, CreateAttachmentRequest};
use crate::services::attachment;
use crate::services::state::AppState;
use crate::Result;

#[tauri::command]
pub async fn create_attachment(
    state: State<'_, AppState>,
    project_id: String,
    card_id: Option<String>,
    filename: String,
    file_path: String,
    file_size: i64,
    mime_type: Option<String>,
) -> Result<Attachment> {
    attachment::create_attachment(
        &state,
        CreateAttachmentRequest {
            project_id,
            card_id,
            filename,
            file_path,
            file_size,
            mime_type,
        },
    )
}
