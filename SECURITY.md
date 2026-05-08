# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in LocalFlow, please report it responsibly.

**Do not open a public issue.** Instead, email the maintainers directly or use GitHub's private vulnerability reporting feature.

### What to include

- Description of the vulnerability
- Steps to reproduce
- Potential impact
- Suggested fix (if any)

### Response timeline

- We will acknowledge receipt within 48 hours
- We will provide an initial assessment within 7 days
- We will work with you on a fix and coordinated disclosure

## Scope

This policy applies to the LocalFlow desktop application and its MCP server component. It covers:

- Local data storage and access
- IPC between frontend and Tauri backend
- MCP server communication
- AI provider command execution

## Security Considerations

LocalFlow is a local-first application. All data is stored on your machine. The application:

- Does not send data to external servers (unless you configure AI providers)
- Uses SQLite for local storage
- Sandboxes AI command execution with configurable trust modes
- Stores workspace data in user-specified directories
