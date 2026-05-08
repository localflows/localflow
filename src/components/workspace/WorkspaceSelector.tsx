import { useState } from "react";
import { FolderOpen, Plus, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { LOCALFLOW_WORKSPACES_DIR } from "@/constants/mockData";
import { pickDirectory } from "@/services/desktop";
import type { CreateWorkspaceInput, WorkspaceSummary } from "@/types";

interface WorkspaceSelectorProps {
  error: string | null;
  isLoading: boolean;
  workspaces: WorkspaceSummary[];
  onOpenWorkspace: (path?: string) => void | Promise<void>;
  onCreateWorkspace: (input: CreateWorkspaceInput) => void | Promise<void>;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function normalizePath(path: string): string {
  return path.replace(/[\\/]+$/, "");
}

function workspaceNameFromPath(path: string): string {
  const normalized = normalizePath(path);
  const parts = normalized.split(/[/\\]/);
  return parts[parts.length - 1] || "workspace";
}

export function WorkspaceSelector({
  error,
  isLoading,
  onCreateWorkspace,
  onOpenWorkspace,
  workspaces,
}: WorkspaceSelectorProps) {
  const [name, setName] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const derivedPath = name.trim()
    ? `${LOCALFLOW_WORKSPACES_DIR}/${slugify(name)}`
    : "";

  async function submitWorkspace(path: string) {
    const normalizedPath = normalizePath(path);
    if (normalizedPath === LOCALFLOW_WORKSPACES_DIR) {
      setLocalError("Choose a specific folder under the workspaces directory, not the container itself.");
      return;
    }

    setLocalError(null);
    void onCreateWorkspace({
      name: workspaceNameFromPath(normalizedPath),
      path: normalizedPath,
    });
  }

  async function handleOpenFolder() {
    const path = await pickDirectory();
    if (path) {
      await submitWorkspace(path);
      return;
    }

    const manualPath = window.prompt(
      "enter workspace path (tauri dialog not available in browser mode):",
      `${LOCALFLOW_WORKSPACES_DIR}/my-workspace`,
    );
    if (manualPath) {
      await submitWorkspace(manualPath);
    }
  }

  const displayError = localError || error;

  return (
    <div className="ws-selector">
      <div className="ws-selector-card">
        {/* Brand */}
        <div className="ws-selector-brand">
          <span className="ws-selector-logo" aria-hidden="true">~</span>
          <h1>LocalFlow</h1>
          <p>Local-first project management</p>
        </div>

        {/* Recent workspaces */}
        {workspaces.length > 0 && (
          <div className="ws-selector-section">
            <span className="ws-selector-label">Recent workspaces</span>
            <div className="ws-selector-list">
              {workspaces.map((workspace) => (
                <button
                  key={workspace.id}
                  className="ws-selector-workspace"
                  onClick={() => onOpenWorkspace(workspace.path)}
                  type="button"
                >
                  <FolderOpen size={16} />
                  <div className="ws-selector-workspace-info">
                    <strong>{workspace.name}</strong>
                    <span>{workspace.path}</span>
                  </div>
                  <ArrowRight size={14} className="ws-selector-workspace-arrow" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Divider */}
        {workspaces.length > 0 && <div className="ws-selector-divider" />}

        {/* Create new */}
        <div className="ws-selector-section">
          <span className="ws-selector-label">Create new workspace</span>
          <div className="ws-selector-create">
            <input
              autoFocus
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && name.trim()) {
                  setLocalError(null);
                  void onCreateWorkspace({ name: name.trim(), path: derivedPath });
                }
              }}
              placeholder="Workspace name..."
              type="text"
              value={name}
            />
            {derivedPath && (
              <span className="ws-selector-path">{derivedPath}</span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="ws-selector-actions">
          <Button
            disabled={isLoading}
            onClick={() => void handleOpenFolder()}
            variant="secondary"
          >
            <FolderOpen size={14} />
            Open folder
          </Button>
          <Button
            disabled={isLoading || !name.trim()}
            onClick={() => {
              setLocalError(null);
              void onCreateWorkspace({ name: name.trim(), path: derivedPath });
            }}
            loading={isLoading}
          >
            <Plus size={14} />
            Create
          </Button>
        </div>

        {displayError && (
          <div className="notice error">{displayError}</div>
        )}
      </div>
    </div>
  );
}
