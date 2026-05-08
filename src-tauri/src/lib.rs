pub mod commands;
pub mod database;
pub mod error;
pub mod models;
pub mod services;
pub mod ai;
pub mod utils;
pub mod mcp;

pub use error::{LocalFlowError, Result};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(services::state::AppState::new())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            commands::profile::list_recent_workspaces,
            commands::workspace::create_workspace,
            commands::workspace::open_workspace,
            commands::workspace::get_workspace_meta,
            commands::project::list_templates,
            commands::project::create_project,
            commands::project::list_projects,
            commands::project::get_project_snapshot,
            commands::project::get_page_tree,
            commands::project::rename_page,
            commands::project::move_page,
            commands::project::delete_page,
            commands::project::duplicate_page,
            commands::project::toggle_page_collapse,
            commands::kanban::create_card,
            commands::kanban::update_card,
            commands::kanban::move_card,
            commands::kanban::delete_card,
            commands::kanban::add_checklist_item,
            commands::kanban::toggle_checklist_item,
            commands::kanban::delete_checklist_item,
            commands::kanban::add_column,
            commands::kanban::rename_column,
            commands::kanban::delete_column,
            commands::note::create_note,
            commands::note::update_note,
            commands::note::delete_note,
            commands::attachment::create_attachment,
            commands::settings::get_app_settings,
            commands::settings::update_app_settings,
            commands::bridge::get_agent_bridge_status,
            commands::bridge::get_mcp_setup_info,
            commands::bridge::install_mcp_integration,
            commands::bridge::sync_agent_bridge,
            commands::ai::build_ai_preview,
            commands::ai::execute_ai_action,
        ])
        .run(tauri::generate_context!())
        .expect("error while running LocalFlow");
}
