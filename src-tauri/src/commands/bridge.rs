use tauri::State;

use crate::models::{AgentBridgeStatus, AgentBridgeSyncResult, McpSetupInfo};
use crate::services::bridge;
use crate::services::state::AppState;
use crate::Result;

#[tauri::command]
pub async fn get_agent_bridge_status(state: State<'_, AppState>) -> Result<AgentBridgeStatus> {
    bridge::get_agent_bridge_status(&state)
}

#[tauri::command]
pub async fn sync_agent_bridge(state: State<'_, AppState>) -> Result<AgentBridgeSyncResult> {
    bridge::sync_agent_bridge(&state)
}

#[tauri::command]
pub async fn get_mcp_setup_info(state: State<'_, AppState>) -> Result<McpSetupInfo> {
    bridge::get_mcp_setup_info(&state)
}

#[tauri::command]
pub async fn install_mcp_integration(state: State<'_, AppState>) -> Result<McpSetupInfo> {
    bridge::install_mcp_integration(&state)
}
