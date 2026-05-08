use crate::models::{AppSettings, UpdateAppSettingsRequest};
use crate::services::state::AppState;
use crate::services::storage;
use crate::Result;

pub fn get_app_settings(state: &AppState) -> Result<AppSettings> {
    Ok(storage::ensure_profile_store(state)?.app_settings)
}

pub fn update_app_settings(state: &AppState, request: UpdateAppSettingsRequest) -> Result<AppSettings> {
    let mut profile = storage::ensure_profile_store(state)?;
    profile.app_settings = AppSettings {
        ai_providers: request.ai_providers,
        trusted_mode: request.trusted_mode,
        theme: request.theme,
    };
    storage::save_profile_store(state, &profile)?;
    Ok(profile.app_settings)
}
