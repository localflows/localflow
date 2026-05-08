use tauri::State;

use crate::models::{AIProviderConfig, AppSettings, UpdateAppSettingsRequest};
use crate::services::settings;
use crate::services::state::AppState;
use crate::Result;

#[tauri::command]
pub async fn get_app_settings(state: State<'_, AppState>) -> Result<AppSettings> {
    settings::get_app_settings(&state)
}

#[tauri::command]
pub async fn update_app_settings(
    state: State<'_, AppState>,
    ai_providers: Vec<AIProviderConfig>,
    trusted_mode: bool,
    theme: String,
) -> Result<AppSettings> {
    settings::update_app_settings(
        &state,
        UpdateAppSettingsRequest {
            ai_providers,
            trusted_mode,
            theme,
        },
    )
}
