use crate::ai::provider::AIProviderAdapter;
use crate::ai::sanitizer::{sanitize_context_refs, sanitize_path, sanitize_prompt};
use crate::models::{AIInvocation, AIProvider, AIProviderConfig, AIPreviewRequest};
use crate::Result;

pub struct CodexProvider;

impl AIProviderAdapter for CodexProvider {
    fn build_invocation(
        &self,
        request: &AIPreviewRequest,
        config: &AIProviderConfig,
    ) -> Result<AIInvocation> {
        let base_prompt = sanitize_prompt(
            request
                .prompt
                .as_deref()
                .unwrap_or("Create a plan for the selected LocalFlow context."),
        )?;
        let context_refs = sanitize_context_refs(&request.context_refs)?;
        let command_path = sanitize_path(&config.command_path)?;
        let prompt = if context_refs.is_empty() {
            base_prompt
        } else {
            format!(
                "{base_prompt}\n\nContext references:\n{}",
                context_refs
                    .iter()
                    .map(|item| format!("- {item}"))
                    .collect::<Vec<_>>()
                    .join("\n")
            )
        };

        Ok(AIInvocation {
            provider: AIProvider::Codex,
            action_type: request.action_type.clone(),
            prompt: prompt.clone(),
            context_refs,
            command: vec![
                command_path,
                "exec".to_string(),
                "--json".to_string(),
                "--skip-git-repo-check".to_string(),
                "--sandbox".to_string(),
                "read-only".to_string(),
                prompt,
            ],
            dry_run: true,
        })
    }
}
