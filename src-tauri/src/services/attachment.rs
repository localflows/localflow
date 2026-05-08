use std::fs;
use std::path::PathBuf;

use crate::models::{Attachment, CreateAttachmentRequest};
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

pub fn create_attachment(state: &AppState, request: CreateAttachmentRequest) -> Result<Attachment> {
    let (path, mut store) = storage::current_workspace_store(state)?;
    let record = find_project_mut(&mut store, &request.project_id)?;
    let source = PathBuf::from(&request.file_path);
    fs::create_dir_all(storage::attachments_dir(&path))?;
    let source_size = source
        .metadata()
        .ok()
        .map(|metadata| metadata.len() as i64)
        .unwrap_or(request.file_size);
    let stored_path = if source.exists() {
        let file_name = format!("{}-{}", crate::utils::id::new_id(), request.filename);
        let destination = storage::attachments_dir(&path).join(file_name);
        fs::copy(&source, &destination)?;
        destination.display().to_string()
    } else {
        request.file_path.clone()
    };

    let attachment = Attachment {
        id: crate::utils::id::new_id(),
        project_id: request.project_id.clone(),
        card_id: request.card_id,
        filename: request.filename,
        file_path: stored_path,
        file_size: source_size,
        mime_type: request.mime_type,
        created_at: chrono::Utc::now().to_rfc3339(),
    };
    record.snapshot.attachments.insert(0, attachment.clone());
    storage::append_activity(&mut record.snapshot, "attachment", &attachment.id, "created");
    storage::save_workspace_store(&path, &store)?;
    Ok(attachment)
}
