#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
SRC_TAURI_DIR="${PROJECT_ROOT}/src-tauri"
CARGO_MANIFEST_PATH="${SRC_TAURI_DIR}/Cargo.toml"

TARGET_TRIPLE="$(rustc -vV | sed -n 's/^host: //p')"

if [[ -z "${TARGET_TRIPLE}" ]]; then
  echo "Failed to determine Rust host target from rustc -vV" >&2
  exit 1
fi

if [[ "${TARGET_TRIPLE}" == *windows* ]]; then
  EXECUTABLE_NAME="localflow-mcp.exe"
  STAGED_NAME="localflow-mcp-${TARGET_TRIPLE}.exe"
else
  EXECUTABLE_NAME="localflow-mcp"
  STAGED_NAME="localflow-mcp-${TARGET_TRIPLE}"
fi

BUILT_BINARY_PATH="${SRC_TAURI_DIR}/target/release/${EXECUTABLE_NAME}"
STAGED_BINARY_PATH="${SRC_TAURI_DIR}/binaries/${STAGED_NAME}"

cargo build --manifest-path "${CARGO_MANIFEST_PATH}" --bin localflow-mcp --release

mkdir -p "$(dirname "${STAGED_BINARY_PATH}")"
cp "${BUILT_BINARY_PATH}" "${STAGED_BINARY_PATH}"
chmod +x "${STAGED_BINARY_PATH}"

echo "Prepared MCP sidecar: ${STAGED_BINARY_PATH}"
