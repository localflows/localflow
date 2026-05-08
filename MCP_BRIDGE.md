# LocalFlow MCP Bridge

LocalFlow exposes a local MCP (Model Context Protocol) server that Claude Code and Codex can connect to as a tool provider. All communication happens locally via stdio — no data is sent to remote services.

## Quick Start

### 1. Build the MCP server

```bash
cd src-tauri
cargo build --release --bin localflow-mcp
```

The binary will be at `target/release/localflow-mcp`.

### 2. Configure Claude Code

LocalFlow now writes the Claude MCP entry into `~/.claude.json` automatically. The effective config looks like:

```json
{
  "mcpServers": {
    "localflow": {
      "command": "/path/to/localflow-mcp",
      "args": [],
      "env": {},
      "type": "stdio"
    }
  }
}
```

It also adds `mcp__localflow` to `~/.claude/settings.json` so Claude Code can call the server without another manual permission prompt.

### 3. Configure Codex

LocalFlow also updates `~/.codex/config.toml` automatically. The resulting entry is:

```toml
[mcp_servers.localflow]
command = "/path/to/localflow-mcp"
args = []
```

The MCP server launches without a workspace argument and attaches to the most recently opened LocalFlow workspace.

## Available Tools

| Tool | Description |
|------|-------------|
| `list_workspaces` | List recent workspaces |
| `get_workspace_context` | Get workspace metadata and summary |
| `list_pages` | List all pages as a tree |
| `get_page` | Get full page snapshot (tasks, notes, columns) |
| `create_page` | Create a new page from a template |
| `create_child_page` | Create a child page under an existing page |
| `rename_page` | Rename a page |
| `move_page` | Move a page to a different parent |
| `apply_template` | List available templates |
| `list_tasks` | List tasks in a board page |
| `create_task` | Create a task in a column |
| `update_task` | Update task properties |
| `move_task` | Move a task to a different column |
| `list_notes` | List page-level notes |
| `update_note` | Update a note's content |
| `write_doc_file` | Write a markdown file to docs/ |
| `sync_docs` | Sync docs and process bridge inbox |
| `get_activity` | Get recent activity events |
| `get_bridge_status` | Check bridge status and pending files |

## Protocol

The server implements MCP over JSON-RPC 2.0 via stdio:

- Reads one JSON-RPC message per line from stdin
- Writes one JSON-RPC response per line to stdout
- Logs to stderr (does not interfere with protocol)

### Example session

```
→ {"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}
← {"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2024-11-05","capabilities":{"tools":{}},"serverInfo":{"name":"localflow","version":"0.1.0"}}}

→ {"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
← {"jsonrpc":"2.0","id":2,"result":{"tools":[...]}}

→ {"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_pages","arguments":{}}}
← {"jsonrpc":"2.0","id":3,"result":{"content":[{"type":"text","text":"[...]"}]}}
```

## Safety

- All operations are local-only. No data leaves your machine.
- Every tool call is logged to stderr with method and ID.
- The MCP server defaults to the most recently opened workspace unless a workspace path is passed explicitly at startup.
- File paths are sanitized — no directory traversal attacks.
- The bridge also maintains a file-based audit trail in `<workspace>/.localflow/agent-bridge/`.

## Legacy File Bridge

The file-based bridge (`agent-bridge/inbox/` JSON files) still works. The MCP server is an additional, more direct integration path. Both can be used simultaneously.
