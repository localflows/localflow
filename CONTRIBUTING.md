# Contributing to LocalFlow

Thank you for your interest in contributing to LocalFlow! This guide will help you get started.

## Development Setup

### Prerequisites

- **Node.js** 18+ and **pnpm** 10+
- **Rust** toolchain (stable) for the Tauri backend
- **Platform dependencies** for Tauri: see [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)

### Getting Started

```bash
# Clone the repo
git clone https://github.com/user/localflow.git
cd localflow

# Install dependencies
pnpm install

# Run the web dev server (frontend only)
pnpm dev

# Run the full desktop app (requires Rust)
pnpm tauri dev
```

### Running Tests

```bash
pnpm test        # Run unit tests
pnpm lint        # Run ESLint
pnpm build       # Type-check + production build
```

## How to Contribute

### Reporting Bugs

- Open an issue with a clear title and description
- Include steps to reproduce, expected vs actual behavior
- Include your OS, Node.js version, and Rust version

### Suggesting Features

- Open an issue tagged as `enhancement`
- Describe the problem you're trying to solve, not just the solution
- Include mockups or examples if helpful

### Submitting Code

1. Fork the repo and create a branch from `main`
2. Make your changes with clear, focused commits
3. Ensure `pnpm build` and `pnpm test` pass
4. Open a pull request with a clear description of what changed and why

### Code Style

- TypeScript with strict mode
- Functional React components with hooks
- CSS custom properties for theming (no hardcoded colors)
- Keep components focused and reasonably sized

## Project Structure

```
src/                    # React frontend
  components/           # UI components by feature
  hooks/                # Custom React hooks
  services/             # API and service layer
  stores/               # Zustand state stores
  types/                # TypeScript type definitions
src-tauri/              # Rust/Tauri backend
  src/commands/         # IPC command handlers
  src/services/         # Business logic
  src/database/         # SQLite layer
  src/mcp/              # MCP server
templates/              # Built-in project templates
```

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
