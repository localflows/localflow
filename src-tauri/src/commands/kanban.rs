use tauri::State;

use crate::models::{
    Card, ChecklistItem, Column, CreateCardRequest, DeleteCardRequest, MoveCardRequest, UpdateCardRequest,
    AddChecklistItemRequest, ToggleChecklistItemRequest, DeleteChecklistItemRequest,
    AddColumnRequest, RenameColumnRequest, DeleteColumnRequest,
};
use crate::services::kanban;
use crate::services::state::AppState;
use crate::Result;

#[tauri::command]
pub async fn create_card(
    state: State<'_, AppState>,
    project_id: String,
    column_id: String,
    title: String,
    description: String,
    priority: String,
    due_date: Option<String>,
) -> Result<Card> {
    kanban::create_card(
        &state,
        CreateCardRequest {
            project_id,
            column_id,
            title,
            description,
            priority,
            due_date,
        },
    )
}

#[tauri::command]
pub async fn update_card(
    state: State<'_, AppState>,
    project_id: String,
    card_id: String,
    title: Option<String>,
    description: Option<String>,
    priority: Option<String>,
    due_date: Option<String>,
) -> Result<Card> {
    kanban::update_card(
        &state,
        UpdateCardRequest {
            project_id,
            card_id,
            title,
            description,
            priority,
            due_date,
        },
    )
}

#[tauri::command]
pub async fn move_card(
    state: State<'_, AppState>,
    project_id: String,
    card_id: String,
    column_id: String,
) -> Result<Card> {
    kanban::move_card(
        &state,
        MoveCardRequest {
            project_id,
            card_id,
            column_id,
        },
    )
}

#[tauri::command]
pub async fn delete_card(
    state: State<'_, AppState>,
    project_id: String,
    card_id: String,
) -> Result<bool> {
    kanban::delete_card(
        &state,
        DeleteCardRequest {
            project_id,
            card_id,
        },
    )
}

#[tauri::command]
pub async fn add_checklist_item(
    state: State<'_, AppState>,
    project_id: String,
    card_id: String,
    content: String,
) -> Result<ChecklistItem> {
    kanban::add_checklist_item(
        &state,
        AddChecklistItemRequest {
            project_id,
            card_id,
            content,
        },
    )
}

#[tauri::command]
pub async fn toggle_checklist_item(
    state: State<'_, AppState>,
    project_id: String,
    card_id: String,
    item_id: String,
    is_completed: bool,
) -> Result<ChecklistItem> {
    kanban::toggle_checklist_item(
        &state,
        ToggleChecklistItemRequest {
            project_id,
            card_id,
            item_id,
            is_completed,
        },
    )
}

#[tauri::command]
pub async fn delete_checklist_item(
    state: State<'_, AppState>,
    project_id: String,
    card_id: String,
    item_id: String,
) -> Result<bool> {
    kanban::delete_checklist_item(
        &state,
        DeleteChecklistItemRequest {
            project_id,
            card_id,
            item_id,
        },
    )
}

#[tauri::command]
pub async fn add_column(
    state: State<'_, AppState>,
    project_id: String,
    name: String,
) -> Result<Column> {
    kanban::add_column(&state, AddColumnRequest { project_id, name })
}

#[tauri::command]
pub async fn rename_column(
    state: State<'_, AppState>,
    project_id: String,
    column_id: String,
    name: String,
) -> Result<Column> {
    kanban::rename_column(&state, RenameColumnRequest { project_id, column_id, name })
}

#[tauri::command]
pub async fn delete_column(
    state: State<'_, AppState>,
    project_id: String,
    column_id: String,
) -> Result<bool> {
    kanban::delete_column(&state, DeleteColumnRequest { project_id, column_id })
}
