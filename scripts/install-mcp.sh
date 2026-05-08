#!/usr/bin/env bash
set -euo pipefail

# Install the LocalFlow MCP server binary
# This builds and installs localflow-mcp to ~/.localflow/bin/

LOCALFLOW_HOME="${HOME}/.localflow"
BIN_DIR="${LOCALFLOW_HOME}/bin"
SCRIPT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
TAURI_DIR="${SCRIPT_DIR}/src-tauri"

echo ">> building localflow-mcp..."
cd "${TAURI_DIR}"
cargo build --release --bin localflow-mcp

echo ">> installing to ${BIN_DIR}/localflow-mcp"
mkdir -p "${BIN_DIR}"
cp "${TAURI_DIR}/target/release/localflow-mcp" "${BIN_DIR}/localflow-mcp"
chmod +x "${BIN_DIR}/localflow-mcp"

# Create workspaces directory
mkdir -p "${LOCALFLOW_HOME}/workspaces"

echo ""
echo ">> installed successfully"
echo ""
echo "   binary:  ${BIN_DIR}/localflow-mcp"
echo "   home:    ${LOCALFLOW_HOME}"
echo ""
echo ">> add to your shell profile:"
echo ""
echo "   export PATH=\"\${HOME}/.localflow/bin:\${PATH}\""
echo ""
echo ">> configure claude code mcp:"
echo ""
echo "   {\"mcpServers\":{\"localflow\":{\"command\":\"${BIN_DIR}/localflow-mcp\",\"args\":[\"${LOCALFLOW_HOME}/workspaces/my-workspace\"]}}}"
echo ""
