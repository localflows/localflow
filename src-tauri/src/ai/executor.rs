use crate::models::{AIExecution, AIInvocation, AIPreview};
use crate::utils::id::new_id;

pub fn preview(invocation: AIInvocation) -> AIPreview {
    AIPreview {
        id: new_id(),
        provider: invocation.provider,
        action_type: invocation.action_type,
        prompt: invocation.prompt,
        context_refs: invocation.context_refs,
        command: invocation.command,
        dry_run: true,
    }
}

pub fn execute(invocation: AIInvocation, trusted_mode: bool) -> AIExecution {
    let command = invocation.command.clone();

    AIExecution {
        id: new_id(),
        project_id: "project-localflow-shell".to_string(),
        card_id: None,
        provider: invocation.provider,
        action_type: invocation.action_type,
        input_prompt: invocation.prompt,
        context_refs: invocation.context_refs,
        resolved_command: command,
        dry_run: false,
        approval_mode: if trusted_mode {
            "trusted_mode".to_string()
        } else {
            "user_prompt".to_string()
        },
        approved_by_user: trusted_mode,
        output: Some("Preview execution completed.".to_string()),
        exit_status: Some(0),
        error_message: None,
        execution_time_ms: Some(42),
        executed_at: Some("2026-03-16T16:15:00.000Z".to_string()),
        created_at: "2026-03-16T16:15:00.000Z".to_string(),
    }
}
