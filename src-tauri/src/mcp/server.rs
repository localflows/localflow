use std::io::{self, BufRead, Write};
use std::path::PathBuf;

use serde_json::json;

use crate::mcp::protocol::*;
use crate::mcp::tools;
use crate::services::state::AppState;

/// Run the MCP stdio server. Reads JSON-RPC messages from stdin, writes to stdout.
/// This is designed to be invoked as a subprocess by Claude Code or Codex.
pub fn run_stdio_server(workspace_path: Option<PathBuf>) {
    let state = AppState::new();

    if let Some(path) = workspace_path {
        if let Err(e) = state.set_current_workspace(path.clone()) {
            eprintln!("Warning: failed to set workspace: {e}");
        }
        let name = path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("workspace");
        if let Err(e) = crate::services::storage::ensure_workspace_store(&path, name) {
            eprintln!("Warning: failed to ensure workspace store: {e}");
        }
    } else if let Err(e) = crate::services::workspace::open_workspace(&state, None) {
        eprintln!("Warning: failed to open recent workspace: {e}");
    }

    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut stdout = stdout.lock();

    // Log to stderr so it doesn't interfere with JSON-RPC on stdout
    eprintln!("LocalFlow MCP server started (stdio mode)");

    for line in stdin.lock().lines() {
        let line = match line {
            Ok(l) => l,
            Err(e) => {
                eprintln!("Error reading stdin: {e}");
                break;
            }
        };

        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }

        let request: JsonRpcRequest = match serde_json::from_str(trimmed) {
            Ok(r) => r,
            Err(e) => {
                let response =
                    JsonRpcResponse::error(None, -32700, format!("Parse error: {e}"));
                write_response(&mut stdout, &response);
                continue;
            }
        };

        let response = handle_request(&state, &request);
        write_response(&mut stdout, &response);

        // Log the call for auditability
        eprintln!(
            "[MCP] method={} id={:?}",
            request.method,
            request.id
        );
    }

    eprintln!("LocalFlow MCP server shutting down");
}

fn write_response(writer: &mut impl Write, response: &JsonRpcResponse) {
    if let Ok(json) = serde_json::to_string(response) {
        let _ = writeln!(writer, "{json}");
        let _ = writer.flush();
    }
}

fn handle_request(state: &AppState, request: &JsonRpcRequest) -> JsonRpcResponse {
    match request.method.as_str() {
        "initialize" => {
            let result = McpInitializeResult {
                protocol_version: "2024-11-05".to_string(),
                capabilities: McpCapabilities {
                    tools: McpToolsCapability {},
                },
                server_info: McpServerInfo {
                    name: "localflow".to_string(),
                    version: env!("CARGO_PKG_VERSION").to_string(),
                },
            };
            JsonRpcResponse::success(
                request.id.clone(),
                serde_json::to_value(result).unwrap_or(json!({})),
            )
        }
        "notifications/initialized" => {
            // Client acknowledgment, no response needed for notifications
            // But since we got an id, respond with empty success
            JsonRpcResponse::success(request.id.clone(), json!({}))
        }
        "tools/list" => {
            let result = McpToolsListResult {
                tools: tools::tool_definitions(),
            };
            JsonRpcResponse::success(
                request.id.clone(),
                serde_json::to_value(result).unwrap_or(json!({})),
            )
        }
        "tools/call" => {
            let params = request.params.clone().unwrap_or(json!({}));
            let tool_name = params["name"]
                .as_str()
                .unwrap_or("");
            let arguments = params["arguments"].clone();
            let arguments = if arguments.is_null() {
                json!({})
            } else {
                arguments
            };

            let result = tools::call_tool(state, tool_name, arguments);
            JsonRpcResponse::success(
                request.id.clone(),
                serde_json::to_value(result).unwrap_or(json!({})),
            )
        }
        "ping" => JsonRpcResponse::success(request.id.clone(), json!({})),
        _ => JsonRpcResponse::error(
            request.id.clone(),
            -32601,
            format!("Method not found: {}", request.method),
        ),
    }
}
