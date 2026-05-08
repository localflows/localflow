use crate::models::{
    Card, ChecklistItem, Column, CreateCardRequest, DeleteCardRequest, MoveCardRequest, UpdateCardRequest,
    AddChecklistItemRequest, ToggleChecklistItemRequest, DeleteChecklistItemRequest,
    AddColumnRequest, RenameColumnRequest, DeleteColumnRequest,
};
use crate::services::state::AppState;
use crate::services::storage;
use crate::{LocalFlowError, Result};

fn find_project_mut<'a>(
    store: &'a mut crate::models::WorkspaceStore,
    project_id: &str,
) -> Result<&'a mut crate::models::ProjectRecord> {
    store.projects
        .iter_mut()
        .find(|record| record.snapshot.project.id == project_id)
        .ok_or_else(|| LocalFlowError::ProjectNotFound(project_id.to_string()))
}

pub fn create_card(state: &AppState, request: CreateCardRequest) -> Result<Card> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let record = find_project_mut(&mut store, &request.project_id)?;
    let position = record
        .snapshot
        .cards
        .iter()
        .filter(|card| card.column_id == request.column_id)
        .count() as i32;
    let card = Card {
        id: crate::utils::id::new_id(),
        column_id: request.column_id,
        project_id: request.project_id.clone(),
        title: request.title,
        description: request.description,
        priority: request.priority,
        due_date: request.due_date,
        position,
        is_archived: false,
        labels: vec![],
        checklist_items: vec![],
        created_at: chrono::Utc::now().to_rfc3339(),
        updated_at: chrono::Utc::now().to_rfc3339(),
    };
    record.snapshot.cards.push(card.clone());
    storage::append_activity(&mut record.snapshot, "card", &card.id, "created");
    storage::recompute_snapshot(&mut record.snapshot);
    storage::save_workspace_store(&path, &store)?;
    Ok(card)
}

pub fn update_card(state: &AppState, request: UpdateCardRequest) -> Result<Card> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let record = find_project_mut(&mut store, &request.project_id)?;
    let card = record
        .snapshot
        .cards
        .iter_mut()
        .find(|card| card.id == request.card_id)
        .ok_or_else(|| LocalFlowError::CardNotFound(request.card_id.clone()))?;

    if let Some(title) = request.title {
        card.title = title;
    }
    if let Some(description) = request.description {
        card.description = description;
    }
    if let Some(priority) = request.priority {
        card.priority = priority;
    }
    card.due_date = request.due_date;
    card.updated_at = chrono::Utc::now().to_rfc3339();
    let updated = card.clone();
    storage::append_activity(&mut record.snapshot, "card", &updated.id, "updated");
    storage::recompute_snapshot(&mut record.snapshot);
    storage::save_workspace_store(&path, &store)?;
    Ok(updated)
}

pub fn move_card(state: &AppState, request: MoveCardRequest) -> Result<Card> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let record = find_project_mut(&mut store, &request.project_id)?;
    let next_position = record
        .snapshot
        .cards
        .iter()
        .filter(|card| card.column_id == request.column_id && card.id != request.card_id)
        .count() as i32;
    let card = record
        .snapshot
        .cards
        .iter_mut()
        .find(|card| card.id == request.card_id)
        .ok_or_else(|| LocalFlowError::CardNotFound(request.card_id.clone()))?;
    card.column_id = request.column_id;
    card.position = next_position;
    card.updated_at = chrono::Utc::now().to_rfc3339();
    let updated = card.clone();
    storage::append_activity(&mut record.snapshot, "card", &updated.id, "moved");
    storage::recompute_snapshot(&mut record.snapshot);
    storage::save_workspace_store(&path, &store)?;
    Ok(updated)
}

pub fn delete_card(state: &AppState, request: DeleteCardRequest) -> Result<bool> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let record = find_project_mut(&mut store, &request.project_id)?;
    record.snapshot.cards.retain(|card| card.id != request.card_id);
    record.snapshot.notes.retain(|note| note.card_id.as_deref() != Some(request.card_id.as_str()));
    record
        .snapshot
        .attachments
        .retain(|attachment| attachment.card_id.as_deref() != Some(request.card_id.as_str()));
    storage::append_activity(&mut record.snapshot, "card", &request.card_id, "deleted");
    storage::recompute_snapshot(&mut record.snapshot);
    storage::save_workspace_store(&path, &store)?;
    Ok(true)
}

pub fn add_checklist_item(state: &AppState, request: AddChecklistItemRequest) -> Result<ChecklistItem> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let record = find_project_mut(&mut store, &request.project_id)?;
    let card = record
        .snapshot
        .cards
        .iter_mut()
        .find(|card| card.id == request.card_id)
        .ok_or_else(|| LocalFlowError::CardNotFound(request.card_id.clone()))?;

    let item = ChecklistItem {
        id: crate::utils::id::new_id(),
        card_id: card.id.clone(),
        content: request.content,
        is_completed: false,
        position: card.checklist_items.len() as i32,
        created_at: chrono::Utc::now().to_rfc3339(),
        updated_at: chrono::Utc::now().to_rfc3339(),
    };
    card.checklist_items.push(item.clone());
    card.updated_at = chrono::Utc::now().to_rfc3339();
    storage::recompute_snapshot(&mut record.snapshot);
    storage::save_workspace_store(&path, &store)?;
    Ok(item)
}

pub fn toggle_checklist_item(state: &AppState, request: ToggleChecklistItemRequest) -> Result<ChecklistItem> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let record = find_project_mut(&mut store, &request.project_id)?;
    let card = record
        .snapshot
        .cards
        .iter_mut()
        .find(|card| card.id == request.card_id)
        .ok_or_else(|| LocalFlowError::CardNotFound(request.card_id.clone()))?;

    let item = card
        .checklist_items
        .iter_mut()
        .find(|item| item.id == request.item_id)
        .ok_or_else(|| LocalFlowError::InvalidInput(format!("Checklist item not found: {}", request.item_id)))?;

    item.is_completed = request.is_completed;
    item.updated_at = chrono::Utc::now().to_rfc3339();
    card.updated_at = chrono::Utc::now().to_rfc3339();
    let updated = item.clone();
    storage::append_activity(&mut record.snapshot, "card", &request.card_id, "updated");
    storage::recompute_snapshot(&mut record.snapshot);
    storage::save_workspace_store(&path, &store)?;
    Ok(updated)
}

pub fn delete_checklist_item(state: &AppState, request: DeleteChecklistItemRequest) -> Result<bool> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let record = find_project_mut(&mut store, &request.project_id)?;
    let card = record
        .snapshot
        .cards
        .iter_mut()
        .find(|card| card.id == request.card_id)
        .ok_or_else(|| LocalFlowError::CardNotFound(request.card_id.clone()))?;

    card.checklist_items.retain(|item| item.id != request.item_id);
    card.updated_at = chrono::Utc::now().to_rfc3339();
    storage::recompute_snapshot(&mut record.snapshot);
    storage::save_workspace_store(&path, &store)?;
    Ok(true)
}

pub fn add_column(state: &AppState, request: AddColumnRequest) -> Result<Column> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let record = find_project_mut(&mut store, &request.project_id)?;
    let pos = record.snapshot.columns.len() as i32;
    let col = Column {
        id: crate::utils::id::new_id(),
        board_id: record.snapshot.board.id.clone(),
        project_id: request.project_id,
        name: request.name,
        position: pos,
        is_archived: false,
        created_at: chrono::Utc::now().to_rfc3339(),
        updated_at: chrono::Utc::now().to_rfc3339(),
    };
    record.snapshot.columns.push(col.clone());
    storage::recompute_snapshot(&mut record.snapshot);
    storage::save_workspace_store(&path, &store)?;
    Ok(col)
}

pub fn rename_column(state: &AppState, request: RenameColumnRequest) -> Result<Column> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let record = find_project_mut(&mut store, &request.project_id)?;
    let col = record.snapshot.columns.iter_mut()
        .find(|c| c.id == request.column_id)
        .ok_or_else(|| LocalFlowError::InvalidInput(format!("Column not found: {}", request.column_id)))?;
    col.name = request.name;
    col.updated_at = chrono::Utc::now().to_rfc3339();
    let updated = col.clone();
    storage::save_workspace_store(&path, &store)?;
    Ok(updated)
}

pub fn delete_column(state: &AppState, request: DeleteColumnRequest) -> Result<bool> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let record = find_project_mut(&mut store, &request.project_id)?;
    if record.snapshot.columns.len() <= 1 {
        return Err(LocalFlowError::InvalidInput("Cannot delete the last column".into()));
    }
    let target_id = record.snapshot.columns.iter()
        .find(|c| c.id != request.column_id)
        .map(|c| c.id.clone())
        .unwrap();
    for card in &mut record.snapshot.cards {
        if card.column_id == request.column_id {
            card.column_id = target_id.clone();
        }
    }
    record.snapshot.columns.retain(|c| c.id != request.column_id);
    storage::recompute_snapshot(&mut record.snapshot);
    storage::save_workspace_store(&path, &store)?;
    Ok(true)
}
