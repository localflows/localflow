use std::fs;
use std::path::Path;
use std::time::Instant;

use tokio::process::Command;
use tokio::time::{timeout, Duration};

use crate::ai::claude::ClaudeCodeProvider;
use crate::ai::codex::CodexProvider;
use crate::ai::provider::AIProviderAdapter;
use crate::models::{
    AIExecution, AIInvocation, AIProvider, AIProviderConfig, AIPreview, AIPreviewRequest,
};
use crate::services::state::AppState;
use crate::services::storage;
use crate::{LocalFlowError, Result};

fn provider_config(
    settings: &crate::models::AppSettings,
    provider: &AIProvider,
) -> Result<AIProviderConfig> {
    let config = settings
        .ai_providers
        .iter()
        .find(|item| &item.provider == provider)
        .cloned()
        .ok_or_else(|| LocalFlowError::AIProvider("Provider configuration not found".to_string()))?;

    if !config.enabled {
        return Err(LocalFlowError::AIProvider(format!(
            "{} is disabled in settings",
            provider.as_str()
        )));
    }

    Ok(config)
}

fn adapter(provider: &AIProvider) -> Box<dyn AIProviderAdapter> {
    match provider {
        AIProvider::Codex => Box::new(CodexProvider),
        AIProvider::ClaudeCode => Box::new(ClaudeCodeProvider),
    }
}

fn preview_from_invocation(invocation: &AIInvocation) -> AIPreview {
    AIPreview {
        id: crate::utils::id::new_id(),
        provider: invocation.provider.clone(),
        action_type: invocation.action_type.clone(),
        prompt: invocation.prompt.clone(),
        context_refs: invocation.context_refs.clone(),
        command: invocation.command.clone(),
        dry_run: true,
    }
}

fn write_execution_log(workspace_path: &Path, execution: &AIExecution) -> Result<()> {
    let log_dir = storage::logs_dir(workspace_path);
    fs::create_dir_all(&log_dir)?;
    let log_path = log_dir.join(format!("ai-execution-{}.json", execution.id));
    let payload = serde_json::json!({
        "workspacePath": workspace_path.display().to_string(),
        "execution": execution,
    });
    fs::write(log_path, serde_json::to_string_pretty(&payload)?)?;
    Ok(())
}

fn build_execution(
    request: AIPreviewRequest,
    invocation: AIInvocation,
    approval_mode: String,
    approved_by_user: bool,
    started_at: &Instant,
    output: Option<std::process::Output>,
    error_message: Option<String>,
) -> AIExecution {
    match output {
        Some(output) => AIExecution {
            id: crate::utils::id::new_id(),
            project_id: request.project_id,
            card_id: request.card_id,
            provider: request.provider,
            action_type: request.action_type,
            input_prompt: invocation.prompt,
            context_refs: invocation.context_refs,
            resolved_command: invocation.command,
            dry_run: false,
            approval_mode,
            approved_by_user,
            output: if output.stdout.is_empty() {
                None
            } else {
                Some(String::from_utf8_lossy(&output.stdout).trim().to_string())
            },
            exit_status: output.status.code(),
            error_message: if let Some(message) = error_message {
                Some(message)
            } else if output.stderr.is_empty() {
                None
            } else {
                Some(String::from_utf8_lossy(&output.stderr).trim().to_string())
            },
            execution_time_ms: Some(started_at.elapsed().as_millis() as i32),
            executed_at: Some(chrono::Utc::now().to_rfc3339()),
            created_at: chrono::Utc::now().to_rfc3339(),
        },
        None => AIExecution {
            id: crate::utils::id::new_id(),
            project_id: request.project_id,
            card_id: request.card_id,
            provider: request.provider,
            action_type: request.action_type,
            input_prompt: invocation.prompt,
            context_refs: invocation.context_refs,
            resolved_command: invocation.command,
            dry_run: false,
            approval_mode,
            approved_by_user,
            output: None,
            exit_status: None,
            error_message,
            execution_time_ms: Some(started_at.elapsed().as_millis() as i32),
            executed_at: Some(chrono::Utc::now().to_rfc3339()),
            created_at: chrono::Utc::now().to_rfc3339(),
        },
    }
}

pub fn build_preview(state: &AppState, request: AIPreviewRequest) -> Result<AIPreview> {
    let settings = storage::ensure_profile_store(state)?.app_settings;
    let config = provider_config(&settings, &request.provider)?;
    let (_, store) = storage::current_workspace_store(state)?;

    if !store
        .projects
        .iter()
        .any(|record| record.snapshot.project.id == request.project_id)
    {
        return Err(LocalFlowError::ProjectNotFound(request.project_id));
    }

    let invocation = adapter(&request.provider).build_invocation(&request, &config)?;
    Ok(preview_from_invocation(&invocation))
}

pub async fn execute_action(state: &AppState, request: AIPreviewRequest) -> Result<AIExecution> {
    let profile = storage::ensure_profile_store(state)?;
    let approved_by_user = request.approved_by_user.unwrap_or(false);
    if !profile.app_settings.trusted_mode && !approved_by_user {
        return Err(LocalFlowError::AIProvider(
            "Explicit approval is required before execution".to_string(),
        ));
    }

    let config = provider_config(&profile.app_settings, &request.provider)?;
    let invocation = adapter(&request.provider).build_invocation(&request, &config)?;
    let start = Instant::now();
    let approval_mode = if profile.app_settings.trusted_mode {
        "trusted_mode".to_string()
    } else {
        "user_prompt".to_string()
    };

    let (workspace_path, mut store) = storage::current_workspace_store(state)?;
    let record = store
        .projects
        .iter_mut()
        .find(|item| item.snapshot.project.id == request.project_id)
        .ok_or_else(|| LocalFlowError::ProjectNotFound(request.project_id.clone()))?;

    let timeout_seconds = config.timeout_seconds.max(5) as u64;
    let command_output = if invocation.command.is_empty() {
        Err(LocalFlowError::AIProvider("Empty command invocation".to_string()))
    } else {
        let mut command = Command::new(&invocation.command[0]);
        command.args(&invocation.command[1..]);
        command.current_dir(&workspace_path);
        command.kill_on_drop(true);

        match timeout(Duration::from_secs(timeout_seconds), command.output()).await {
            Ok(Ok(output)) => Ok(output),
            Ok(Err(error)) => Err(LocalFlowError::Io(error)),
            Err(_) => Err(LocalFlowError::AIProvider(format!(
                "Command timed out after {timeout_seconds} seconds"
            ))),
        }
    };

    let execution = match command_output {
        Ok(output) => build_execution(
            request,
            invocation,
            approval_mode,
            approved_by_user,
            &start,
            Some(output),
            None,
        ),
        Err(error) => build_execution(
            request,
            invocation,
            approval_mode,
            approved_by_user,
            &start,
            None,
            Some(error.to_string()),
        ),
    };

    record.snapshot.ai_executions.insert(0, execution.clone());
    storage::append_activity(&mut record.snapshot, "ai_execution", &execution.id, "created");
    storage::save_workspace_store(&workspace_path, &store)?;
    write_execution_log(&workspace_path, &execution)?;

    Ok(execution)
}
