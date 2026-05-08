use crate::{LocalFlowError, Result};

pub fn sanitize_prompt(prompt: &str) -> Result<String> {
    let trimmed = prompt.trim();

    if trimmed.is_empty() {
        return Err(LocalFlowError::InvalidInput(
            "Prompt cannot be empty".to_string(),
        ));
    }

    Ok(trimmed.replace(['\0', '\r'], ""))
}

pub fn sanitize_path(path: &str) -> Result<String> {
    let trimmed = path.trim();

    if trimmed.is_empty() {
        return Err(LocalFlowError::InvalidInput(
            "Command path cannot be empty".to_string(),
        ));
    }

    Ok(trimmed.replace(['\0', '\n', '\r'], ""))
}

pub fn sanitize_context_refs(context_refs: &[String]) -> Result<Vec<String>> {
    let sanitized = context_refs
        .iter()
        .map(|item| item.trim().replace(['\0', '\r'], ""))
        .filter(|item| !item.is_empty())
        .take(32)
        .collect::<Vec<_>>();

    if sanitized.iter().any(|item| item.contains('\n')) {
        return Err(LocalFlowError::InvalidInput(
            "Context references must be one entry per line".to_string(),
        ));
    }

    Ok(sanitized)
}
