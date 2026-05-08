use crate::models::{CreateNoteRequest, DeleteNoteRequest, Note, UpdateNoteRequest};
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

pub fn create_note(state: &AppState, request: CreateNoteRequest) -> Result<Note> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let record = find_project_mut(&mut store, &request.project_id)?;
    let note = Note {
        id: crate::utils::id::new_id(),
        project_id: request.project_id.clone(),
        card_id: request.card_id,
        title: request.title,
        content: request.content,
        position: record.snapshot.notes.len() as i32,
        created_at: chrono::Utc::now().to_rfc3339(),
        updated_at: chrono::Utc::now().to_rfc3339(),
    };
    record.snapshot.notes.push(note.clone());
    storage::append_activity(&mut record.snapshot, "note", &note.id, "created");
    storage::save_workspace_store(&path, &store)?;
    Ok(note)
}

pub fn update_note(state: &AppState, request: UpdateNoteRequest) -> Result<Note> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let record = find_project_mut(&mut store, &request.project_id)?;
    let note = record
        .snapshot
        .notes
        .iter_mut()
        .find(|note| note.id == request.note_id)
        .ok_or_else(|| LocalFlowError::InvalidInput(format!("Note not found: {}", request.note_id)))?;
    if let Some(title) = request.title {
        note.title = title;
    }
    if let Some(content) = request.content {
        note.content = content;
    }
    note.updated_at = chrono::Utc::now().to_rfc3339();
    let updated = note.clone();
    storage::append_activity(&mut record.snapshot, "note", &updated.id, "updated");
    storage::save_workspace_store(&path, &store)?;
    Ok(updated)
}

pub fn delete_note(state: &AppState, request: DeleteNoteRequest) -> Result<bool> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let record = find_project_mut(&mut store, &request.project_id)?;
    let len_before = record.snapshot.notes.len();
    record.snapshot.notes.retain(|n| n.id != request.note_id);
    if record.snapshot.notes.len() == len_before {
        return Err(LocalFlowError::InvalidInput(format!("Note not found: {}", request.note_id)));
    }
    storage::append_activity(&mut record.snapshot, "note", &request.note_id, "deleted");
    storage::save_workspace_store(&path, &store)?;
    Ok(true)
}
