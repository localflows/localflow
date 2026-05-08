# LocalFlow

**Local-first project management for developers and teams who value ownership of their data.**

LocalFlow is a desktop application that combines kanban boards, a rich block editor, and MCP (Model Context Protocol) support — all running locally on your machine. No accounts, no cloud, no subscriptions. Your projects live in plain directories you control.

### Why LocalFlow?

Most project management tools lock your data in someone else's cloud. LocalFlow takes a different approach:

- **Your data stays on your machine.** Workspaces are directories on your filesystem. Back them up, sync them, version them however you want.
- **Works offline.** Everything runs locally — no internet connection needed.
- **MCP-native.** Built-in MCP server exposes your workspace to any MCP-compatible tool. Read tasks, update boards, and write documents through a standard protocol.
- **Open source.** MIT licensed. Read every line, modify anything, self-host forever.

---

## Features

### Kanban Boards
Drag-and-drop task management with customizable columns, priorities, labels, due dates, and checklists. Click a card to open a full detail page with a block editor for rich descriptions.

### Block Editor
Rich document editing with slash commands — type `/` to insert headings, lists, code blocks, tables, and more. Select text for inline formatting (bold, italic, underline, links). Write documents, PRDs, architecture notes, or meeting minutes.

### Linked Annotations
Select text in a document and annotate it. The annotation links back to the source — click it to jump to and highlight the original text. Great for code reviews, document feedback, and collaborative notes.

### Workspaces and Templates
Organize work into workspaces. Start from built-in templates (software project, bug tracker, PRD, architecture doc) or create your own structure. Nest pages into hierarchies, search across everything.

### MCP Server
LocalFlow ships a built-in MCP (Model Context Protocol) server that exposes your workspace data through standard tools. Any MCP-compatible client can list pages, create tasks, read notes, and query workspace context.

### Theming
Clean dark mode (default) and warm light mode. Respects system preference or set manually. The design system uses CSS custom properties — every color, spacing, and shadow is tokenized.

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- [pnpm](https://pnpm.io/) 10+
- [Rust](https://www.rust-lang.org/tools/install) stable toolchain (for the desktop app)
- Platform dependencies for [Tauri v2](https://v2.tauri.app/start/prerequisites/)

### Install and Run

```bash
git clone https://github.com/user/localflow.git
cd localflow
pnpm install

# Frontend only (opens in browser)
pnpm dev

# Full desktop app (requires Rust + Tauri prerequisites)
pnpm tauri dev
```

### Build for Production

```bash
pnpm build          # Web build
pnpm tauri build     # Desktop app bundle (.deb, .dmg, .msi)
```

---

## Project Structure

```
src/                        React frontend
  components/
    ui/                     Reusable primitives (Button, BlockEditor)
    layout/                 App shell (Sidebar, Header, MainLayout)
    kanban/                 Board, columns, cards, task detail page
    page/                   Document editor with linked annotations
    dashboard/              Home view with stats and recent pages
    workspace/              Workspace selector and template picker
    search/                 Global search across pages, tasks, notes
    settings/               App settings and MCP configuration
  hooks/                    Custom React hooks
  services/                 API layer and Tauri desktop bridge
  stores/                   Zustand state management
  types/                    TypeScript type definitions

src-tauri/                  Rust/Tauri backend
  src/commands/             IPC command handlers
  src/services/             Business logic
  src/database/             SQLite storage layer
  src/mcp/                  MCP server implementation

templates/                  Built-in project templates
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Vite |
| Styling | Tailwind CSS 3, CSS custom properties |
| Editor | BlockNote (ProseMirror-based) |
| State | Zustand |
| Desktop | Tauri 2 (Rust) |
| Database | SQLite (rusqlite) |
| Icons | Lucide React |
| Drag & Drop | @dnd-kit |

---

## MCP Server

LocalFlow includes a built-in MCP server with the following tools:

| Tool | Description |
|------|-------------|
| `list_pages` | List all pages in the workspace |
| `create_page` | Create a new board or document page |
| `list_tasks` | List tasks on a board |
| `create_task` | Add a task to a board column |
| `update_task` | Update task title, priority, status |
| `list_notes` | Read document notes |
| `update_note` | Write or edit a note |
| `get_workspace_context` | Get workspace metadata and activity |

The MCP server auto-installs when you open a workspace. See **Settings > MCP Integration** in the app for configuration details.

---

## Development

```bash
pnpm dev          # Start frontend dev server
pnpm build        # Type-check and production build
pnpm test         # Run unit tests
pnpm test:watch   # Tests in watch mode
pnpm lint         # ESLint
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and guidelines.

## License

[MIT](LICENSE)
