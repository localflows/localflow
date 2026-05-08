use serde_json::{json, Value};

use crate::mcp::protocol::{McpContent, McpTool, McpToolCallResult};
use crate::models::*;
use crate::services::{storage, state::AppState};

pub fn tool_definitions() -> Vec<McpTool> {
    vec![
        McpTool {
            name: "list_workspaces".to_string(),
            description: "List recent workspaces".to_string(),
            input_schema: json!({"type": "object", "properties": {}}),
        },
        McpTool {
            name: "get_workspace_context".to_string(),
            description: "Get current workspace metadata and summary".to_string(),
            input_schema: json!({"type": "object", "properties": {}}),
        },
        McpTool {
            name: "list_pages".to_string(),
            description: "List all pages in the current workspace as a tree".to_string(),
            input_schema: json!({"type": "object", "properties": {}}),
        },
        McpTool {
            name: "get_page".to_string(),
            description: "Get full page snapshot including tasks, notes, and columns".to_string(),
            input_schema: json!({
                "type": "object",
                "properties": {
                    "page_id": {"type": "string", "description": "The page ID"}
                },
                "required": ["page_id"]
            }),
        },
        McpTool {
            name: "create_page".to_string(),
            description: "Create a new page from a template".to_string(),
            input_schema: json!({
                "type": "object",
                "properties": {
                    "name": {"type": "string", "description": "Page name"},
                    "description": {"type": "string", "description": "Page description"},
                    "template_id": {"type": "string", "description": "Template ID (use list_templates to see available)"},
                    "parent_id": {"type": "string", "description": "Parent page ID for nesting (optional)"}
                },
                "required": ["name"]
            }),
        },
        McpTool {
            name: "create_child_page".to_string(),
            description: "Create a child page under an existing page".to_string(),
            input_schema: json!({
                "type": "object",
                "properties": {
                    "parent_id": {"type": "string", "description": "Parent page ID"},
                    "name": {"type": "string", "description": "Page name"},
                    "description": {"type": "string", "description": "Page description"},
                    "template_id": {"type": "string", "description": "Template ID"}
                },
                "required": ["parent_id", "name"]
            }),
        },
        McpTool {
            name: "rename_page".to_string(),
            description: "Rename an existing page".to_string(),
            input_schema: json!({
                "type": "object",
                "properties": {
                    "page_id": {"type": "string"},
                    "name": {"type": "string"}
                },
                "required": ["page_id", "name"]
            }),
        },
        McpTool {
            name: "move_page".to_string(),
            description: "Move a page to a different parent or position".to_string(),
            input_schema: json!({
                "type": "object",
                "properties": {
                    "page_id": {"type": "string"},
                    "parent_id": {"type": ["string", "null"], "description": "New parent ID, or null for root"},
                    "position": {"type": "integer", "description": "Position among siblings"}
                },
                "required": ["page_id"]
            }),
        },
        McpTool {
            name: "apply_template".to_string(),
            description: "List available templates for creating pages".to_string(),
            input_schema: json!({"type": "object", "properties": {}}),
        },
        McpTool {
            name: "list_tasks".to_string(),
            description: "List all tasks (cards) in a page".to_string(),
            input_schema: json!({
                "type": "object",
                "properties": {
                    "page_id": {"type": "string"}
                },
                "required": ["page_id"]
            }),
        },
        McpTool {
            name: "create_task".to_string(),
            description: "Create a task in a board page".to_string(),
            input_schema: json!({
                "type": "object",
                "properties": {
                    "page_id": {"type": "string"},
                    "title": {"type": "string"},
                    "description": {"type": "string"},
                    "column_name": {"type": "string", "description": "Column name (e.g. 'Todo', 'In Progress')"},
                    "priority": {"type": "string", "enum": ["low", "medium", "high", "critical"]}
                },
                "required": ["page_id", "title"]
            }),
        },
        McpTool {
            name: "update_task".to_string(),
            description: "Update a task's properties".to_string(),
            input_schema: json!({
                "type": "object",
                "properties": {
                    "page_id": {"type": "string"},
                    "task_id": {"type": "string"},
                    "title": {"type": "string"},
                    "description": {"type": "string"},
                    "priority": {"type": "string"}
                },
                "required": ["page_id", "task_id"]
            }),
        },
        McpTool {
            name: "move_task".to_string(),
            description: "Move a task to a different column".to_string(),
            input_schema: json!({
                "type": "object",
                "properties": {
                    "page_id": {"type": "string"},
                    "task_id": {"type": "string"},
                    "column_name": {"type": "string"}
                },
                "required": ["page_id", "task_id", "column_name"]
            }),
        },
        McpTool {
            name: "list_notes".to_string(),
            description: "List notes in a page".to_string(),
            input_schema: json!({
                "type": "object",
                "properties": {
                    "page_id": {"type": "string"}
                },
                "required": ["page_id"]
            }),
        },
        McpTool {
            name: "update_note".to_string(),
            description: "Update a note's title or content".to_string(),
            input_schema: json!({
                "type": "object",
                "properties": {
                    "page_id": {"type": "string"},
                    "note_id": {"type": "string"},
                    "title": {"type": "string"},
                    "content": {"type": "string"}
                },
                "required": ["page_id", "note_id"]
            }),
        },
        McpTool {
            name: "write_doc_file".to_string(),
            description: "Write or update a markdown document file in the workspace docs directory".to_string(),
            input_schema: json!({
                "type": "object",
                "properties": {
                    "page_id": {"type": "string"},
                    "relative_path": {"type": "string", "description": "Relative path within docs/page-name/"},
                    "content": {"type": "string"},
                    "title": {"type": "string"}
                },
                "required": ["page_id", "relative_path", "content"]
            }),
        },
        McpTool {
            name: "sync_docs".to_string(),
            description: "Sync workspace docs and process pending agent bridge operations".to_string(),
            input_schema: json!({"type": "object", "properties": {}}),
        },
        McpTool {
            name: "get_activity".to_string(),
            description: "Get recent activity events for a page".to_string(),
            input_schema: json!({
                "type": "object",
                "properties": {
                    "page_id": {"type": "string"},
                    "limit": {"type": "integer", "description": "Max events to return (default 20)"}
                },
                "required": ["page_id"]
            }),
        },
        McpTool {
            name: "get_bridge_status".to_string(),
            description: "Get the MCP bridge status including pending operations".to_string(),
            input_schema: json!({"type": "object", "properties": {}}),
        },
    ]
}

fn text_result(text: String) -> McpToolCallResult {
    McpToolCallResult {
        content: vec![McpContent {
            content_type: "text".to_string(),
            text,
        }],
        is_error: None,
    }
}

fn json_result(value: Value) -> McpToolCallResult {
    text_result(serde_json::to_string_pretty(&value).unwrap_or_default())
}

fn error_result(msg: String) -> McpToolCallResult {
    McpToolCallResult {
        content: vec![McpContent {
            content_type: "text".to_string(),
            text: msg,
        }],
        is_error: Some(true),
    }
}

pub fn call_tool(state: &AppState, name: &str, args: Value) -> McpToolCallResult {
    match call_tool_inner(state, name, args) {
        Ok(result) => result,
        Err(e) => error_result(format!("Error: {e}")),
    }
}

fn call_tool_inner(
    state: &AppState,
    name: &str,
    args: Value,
) -> crate::Result<McpToolCallResult> {
    match name {
        "list_workspaces" => {
            let profile = storage::ensure_profile_store(state)?;
            Ok(json_result(serde_json::to_value(&profile.recent_workspaces)?))
        }
        "get_workspace_context" => {
            let (path, store) = storage::current_workspace_store(state)?;
            let context = json!({
                "workspace": {
                    "name": store.meta.name,
                    "id": store.meta.id,
                    "path": path.display().to_string(),
                    "pageCount": store.projects.len(),
                },
                "templates": store.templates.iter().map(|t| json!({
                    "id": t.id,
                    "name": t.name,
                    "pageKind": t.page_kind,
                })).collect::<Vec<_>>(),
            });
            Ok(json_result(context))
        }
        "list_pages" => {
            let tree = crate::services::project::get_page_tree(state)?;
            Ok(json_result(serde_json::to_value(&tree)?))
        }
        "get_page" => {
            let page_id = args["page_id"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("page_id required".into()))?;
            let snapshot = crate::services::project::get_project_snapshot(state, page_id)?;
            Ok(json_result(serde_json::to_value(&snapshot)?))
        }
        "create_page" | "create_child_page" => {
            let parent_id = args["parent_id"].as_str().map(|s| s.to_string());
            let name = args["name"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("name required".into()))?;
            let description = args["description"].as_str().unwrap_or("").to_string();
            let template_id = args["template_id"].as_str().map(|s| s.to_string());

            let request = CreateProjectRequest {
                name: name.to_string(),
                description,
                template_id,
                parent_id,
            };
            let project = crate::services::project::create_project(state, request)?;
            Ok(json_result(serde_json::to_value(&project)?))
        }
        "rename_page" => {
            let request = RenamePageRequest {
                page_id: args["page_id"]
                    .as_str()
                    .ok_or_else(|| crate::LocalFlowError::InvalidInput("page_id required".into()))?
                    .to_string(),
                name: args["name"]
                    .as_str()
                    .ok_or_else(|| crate::LocalFlowError::InvalidInput("name required".into()))?
                    .to_string(),
            };
            let project = crate::services::project::rename_page(state, request)?;
            Ok(json_result(serde_json::to_value(&project)?))
        }
        "move_page" => {
            let request = MovePageRequest {
                page_id: args["page_id"]
                    .as_str()
                    .ok_or_else(|| crate::LocalFlowError::InvalidInput("page_id required".into()))?
                    .to_string(),
                parent_id: args["parent_id"].as_str().map(|s| s.to_string()),
                position: args["position"].as_i64().map(|n| n as i32),
            };
            let project = crate::services::project::move_page(state, request)?;
            Ok(json_result(serde_json::to_value(&project)?))
        }
        "apply_template" => {
            let templates = crate::services::project::list_templates(state)?;
            Ok(json_result(serde_json::to_value(&templates)?))
        }
        "list_tasks" => {
            let page_id = args["page_id"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("page_id required".into()))?;
            let snapshot = crate::services::project::get_project_snapshot(state, page_id)?;
            let tasks: Vec<Value> = snapshot
                .cards
                .iter()
                .map(|card| {
                    let col_name = snapshot
                        .columns
                        .iter()
                        .find(|c| c.id == card.column_id)
                        .map(|c| c.name.as_str())
                        .unwrap_or("Unknown");
                    json!({
                        "id": card.id,
                        "title": card.title,
                        "description": card.description,
                        "priority": card.priority,
                        "column": col_name,
                        "dueDate": card.due_date,
                    })
                })
                .collect();
            Ok(json_result(json!({"tasks": tasks, "columns": snapshot.columns.iter().map(|c| &c.name).collect::<Vec<_>>()})))
        }
        "create_task" => {
            let page_id = args["page_id"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("page_id required".into()))?;
            let title = args["title"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("title required".into()))?;

            let (path, mut store) = storage::current_workspace_store(state)?;
            let record = store
                .projects
                .iter_mut()
                .find(|r| r.snapshot.project.id == page_id)
                .ok_or_else(|| crate::LocalFlowError::ProjectNotFound(page_id.to_string()))?;

            let column_name = args["column_name"].as_str();
            let column_id = if let Some(name) = column_name {
                record
                    .snapshot
                    .columns
                    .iter()
                    .find(|c| c.name.eq_ignore_ascii_case(name))
                    .map(|c| c.id.clone())
                    .unwrap_or_else(|| {
                        record
                            .snapshot
                            .columns
                            .first()
                            .map(|c| c.id.clone())
                            .unwrap_or_default()
                    })
            } else {
                record
                    .snapshot
                    .columns
                    .first()
                    .map(|c| c.id.clone())
                    .unwrap_or_default()
            };

            let position = record
                .snapshot
                .cards
                .iter()
                .filter(|c| c.column_id == column_id)
                .count() as i32;

            let card = crate::models::Card {
                id: crate::utils::id::new_id(),
                column_id,
                project_id: page_id.to_string(),
                title: title.to_string(),
                description: args["description"].as_str().unwrap_or("").to_string(),
                priority: args["priority"]
                    .as_str()
                    .unwrap_or("medium")
                    .to_string(),
                due_date: args["due_date"].as_str().map(|s| s.to_string()),
                position,
                is_archived: false,
                labels: vec![],
                checklist_items: vec![],
                created_at: chrono::Utc::now().to_rfc3339(),
                updated_at: chrono::Utc::now().to_rfc3339(),
            };
            let card_id = card.id.clone();
            record.snapshot.cards.push(card);
            storage::append_activity(&mut record.snapshot, "card", &card_id, "created");
            storage::recompute_snapshot(&mut record.snapshot);
            storage::save_workspace_store(&path, &store)?;

            Ok(json_result(json!({"id": card_id, "status": "created"})))
        }
        "update_task" => {
            let page_id = args["page_id"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("page_id required".into()))?;
            let task_id = args["task_id"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("task_id required".into()))?;

            let (path, mut store) = storage::current_workspace_store(state)?;
            let record = store
                .projects
                .iter_mut()
                .find(|r| r.snapshot.project.id == page_id)
                .ok_or_else(|| crate::LocalFlowError::ProjectNotFound(page_id.to_string()))?;

            let card = record
                .snapshot
                .cards
                .iter_mut()
                .find(|c| c.id == task_id)
                .ok_or_else(|| crate::LocalFlowError::CardNotFound(task_id.to_string()))?;

            if let Some(title) = args["title"].as_str() {
                card.title = title.to_string();
            }
            if let Some(desc) = args["description"].as_str() {
                card.description = desc.to_string();
            }
            if let Some(priority) = args["priority"].as_str() {
                card.priority = priority.to_string();
            }
            card.updated_at = chrono::Utc::now().to_rfc3339();
            storage::append_activity(&mut record.snapshot, "card", task_id, "updated");
            storage::recompute_snapshot(&mut record.snapshot);
            storage::save_workspace_store(&path, &store)?;

            Ok(json_result(json!({"id": task_id, "status": "updated"})))
        }
        "move_task" => {
            let page_id = args["page_id"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("page_id required".into()))?;
            let task_id = args["task_id"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("task_id required".into()))?;
            let column_name = args["column_name"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("column_name required".into()))?;

            let (path, mut store) = storage::current_workspace_store(state)?;
            let record = store
                .projects
                .iter_mut()
                .find(|r| r.snapshot.project.id == page_id)
                .ok_or_else(|| crate::LocalFlowError::ProjectNotFound(page_id.to_string()))?;

            let column_id = record
                .snapshot
                .columns
                .iter()
                .find(|c| c.name.eq_ignore_ascii_case(column_name))
                .map(|c| c.id.clone())
                .ok_or_else(|| {
                    crate::LocalFlowError::InvalidInput(format!("Column not found: {column_name}"))
                })?;

            let card = record
                .snapshot
                .cards
                .iter_mut()
                .find(|c| c.id == task_id)
                .ok_or_else(|| crate::LocalFlowError::CardNotFound(task_id.to_string()))?;

            card.column_id = column_id;
            card.updated_at = chrono::Utc::now().to_rfc3339();
            storage::append_activity(&mut record.snapshot, "card", task_id, "moved");
            storage::recompute_snapshot(&mut record.snapshot);
            storage::save_workspace_store(&path, &store)?;

            Ok(json_result(json!({"id": task_id, "status": "moved"})))
        }
        "list_notes" => {
            let page_id = args["page_id"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("page_id required".into()))?;
            let snapshot = crate::services::project::get_project_snapshot(state, page_id)?;
            let notes: Vec<Value> = snapshot
                .notes
                .iter()
                .filter(|n| n.card_id.is_none())
                .map(|n| {
                    json!({
                        "id": n.id,
                        "title": n.title,
                        "content": n.content,
                        "position": n.position,
                    })
                })
                .collect();
            Ok(json_result(json!({"notes": notes})))
        }
        "update_note" => {
            let page_id = args["page_id"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("page_id required".into()))?;
            let note_id = args["note_id"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("note_id required".into()))?;

            let (path, mut store) = storage::current_workspace_store(state)?;
            let record = store
                .projects
                .iter_mut()
                .find(|r| r.snapshot.project.id == page_id)
                .ok_or_else(|| crate::LocalFlowError::ProjectNotFound(page_id.to_string()))?;

            let note = record
                .snapshot
                .notes
                .iter_mut()
                .find(|n| n.id == note_id)
                .ok_or_else(|| {
                    crate::LocalFlowError::InvalidInput(format!("Note not found: {note_id}"))
                })?;

            if let Some(title) = args["title"].as_str() {
                note.title = title.to_string();
            }
            if let Some(content) = args["content"].as_str() {
                note.content = content.to_string();
            }
            note.updated_at = chrono::Utc::now().to_rfc3339();
            storage::append_activity(&mut record.snapshot, "note", note_id, "updated");
            storage::save_workspace_store(&path, &store)?;

            Ok(json_result(json!({"id": note_id, "status": "updated"})))
        }
        "write_doc_file" => {
            let page_id = args["page_id"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("page_id required".into()))?;
            let relative_path = args["relative_path"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("relative_path required".into()))?;
            let content = args["content"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("content required".into()))?;
            let title = args["title"].as_str().map(|s| s.to_string());

            let batch = AgentOperationBatch {
                operations: vec![AgentOperation::WriteDocFile {
                    page_id: page_id.to_string(),
                    relative_path: relative_path.to_string(),
                    content: content.to_string(),
                    title,
                }],
            };

            let (workspace_path, mut store) = storage::current_workspace_store(state)?;
            for op in batch.operations {
                crate::services::bridge::apply_operation_public(&workspace_path, &mut store, op)?;
            }
            storage::save_workspace_store(&workspace_path, &store)?;

            Ok(json_result(json!({"status": "written", "path": relative_path})))
        }
        "sync_docs" => {
            let result = crate::services::bridge::sync_agent_bridge(state)?;
            Ok(json_result(serde_json::to_value(&result)?))
        }
        "get_activity" => {
            let page_id = args["page_id"]
                .as_str()
                .ok_or_else(|| crate::LocalFlowError::InvalidInput("page_id required".into()))?;
            let limit = args["limit"].as_i64().unwrap_or(20) as usize;
            let snapshot = crate::services::project::get_project_snapshot(state, page_id)?;
            let events: Vec<Value> = snapshot
                .activity
                .iter()
                .take(limit)
                .map(|e| {
                    json!({
                        "id": e.id,
                        "entityType": e.entity_type,
                        "action": e.action,
                        "createdAt": e.created_at,
                    })
                })
                .collect();
            Ok(json_result(json!({"activity": events})))
        }
        "get_bridge_status" => {
            let status = crate::services::bridge::get_agent_bridge_status(state)?;
            Ok(json_result(serde_json::to_value(&status)?))
        }
        _ => Ok(error_result(format!("Unknown tool: {name}"))),
    }
}
