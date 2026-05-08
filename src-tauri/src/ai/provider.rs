use crate::models::{AIInvocation, AIProviderConfig, AIPreviewRequest};
use crate::Result;

pub trait AIProviderAdapter {
    fn build_invocation(
        &self,
        request: &AIPreviewRequest,
        config: &AIProviderConfig,
    ) -> Result<AIInvocation>;
}
