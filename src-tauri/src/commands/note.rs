use tauri::State;

use crate::models::{CreateNoteRequest, DeleteNoteRequest, Note, UpdateNoteRequest};
use crate::services::note;
use crate::services::state::AppState;
use crate::Result;

#[tauri::command]
pub async fn create_note(
    state: State<'_, AppState>,
    project_id: String,
    card_id: Option<String>,
    title: String,
    content: String,
) -> Result<Note> {
    note::create_note(
        &state,
        CreateNoteRequest {
            project_id,
            card_id,
            title,
            content,
        },
    )
}

#[tauri::command]
pub async fn update_note(
    state: State<'_, AppState>,
    project_id: String,
    note_id: String,
    title: Option<String>,
    content: Option<String>,
) -> Result<Note> {
    note::update_note(
        &state,
        UpdateNoteRequest {
            project_id,
            note_id,
            title,
            content,
        },
    )
}

#[tauri::command]
pub async fn delete_note(
    state: State<'_, AppState>,
    project_id: String,
    note_id: String,
) -> Result<bool> {
    note::delete_note(
        &state,
        DeleteNoteRequest {
            project_id,
            note_id,
        },
    )
}
