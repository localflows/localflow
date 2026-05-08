import { useEffect, useSyncExternalStore, useState } from "react";
import { Activity, CheckCircle2, Download, XCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { api } from "@/services/api";
import {
  getMcpActivity,
  subscribeMcpActivity,
  clearMcpActivity,
  type McpActivityEntry,
} from "@/services/mcpActivityLog";
import type {
  AppSettings,
  McpSetupInfo,
  ThemeMode,
} from "@/types";

interface SettingsPageProps {
  appSettings: AppSettings | null;
  isSaving: boolean;
  workspaceName?: string;
  onChangeTheme: (theme: ThemeMode) => void | Promise<void>;
  onExport?: () => void;
}

type SettingsTab = "general" | "appearance" | "keyboard" | "mcp" | "activity" | "export" | "about";

interface NavSection {
  label: string;
  items: { id: SettingsTab; label: string }[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    label: "General",
    items: [
      { id: "general", label: "General" },
      { id: "appearance", label: "Appearance" },
      { id: "keyboard", label: "Keyboard Shortcuts" },
    ],
  },
  {
    label: "Integrations",
    items: [
      { id: "mcp", label: "MCP Servers" },
      { id: "activity", label: "API Activity" },
    ],
  },
  {
    label: "Data",
    items: [
      { id: "export", label: "Export & Backup" },
      { id: "about", label: "About" },
    ],
  },
];

export function SettingsPage({
  appSettings,
  workspaceName,
  onChangeTheme,
  onExport,
}: SettingsPageProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
  const activityLog = useSyncExternalStore(subscribeMcpActivity, getMcpActivity);
  const [mcpSetup, setMcpSetup] = useState<McpSetupInfo | null>(null);
  const [mcpError, setMcpError] = useState<string | null>(null);
  const [mcpLoading, setMcpLoading] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);

  async function loadMcpSetup(options?: { install?: boolean }) {
    setMcpLoading(true);
    setMcpError(null);
    try {
      const setup = options?.install
        ? await api.installMcpIntegration()
        : await api.getMcpSetupInfo();
      setMcpSetup(setup);
    } catch (error: unknown) {
      setMcpError(error instanceof Error ? error.message : "Failed to load MCP setup info.");
    } finally {
      setMcpLoading(false);
    }
  }

  useEffect(() => {
    if (activeTab !== "mcp") return;

    let cancelled = false;
    void (async () => {
      try {
        const setup = await api.getMcpSetupInfo();
        if (!cancelled) {
          setMcpSetup(setup);
          setMcpError(null);
        }
      } catch (error: unknown) {
        if (cancelled) return;
        setMcpError(error instanceof Error ? error.message : "Failed to load MCP setup info.");
      } finally {
        if (!cancelled) setMcpLoading(false);
      }
    })();
    setMcpLoading(true);

    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  async function copySnippet(label: string, value: string) {
    if (!navigator?.clipboard) return;
    await navigator.clipboard.writeText(value);
    setCopiedSnippet(label);
    window.setTimeout(() => setCopiedSnippet((current) => (current === label ? null : current)), 1500);
  }

  return (
    <div className="settings-page">
      <div className="settings-page-header">
        <h1>Settings</h1>
      </div>

      <div className="settings-page-layout">
        <nav className="settings-page-nav">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label} className="settings-nav-group">
              <span className="settings-nav-group-label">{section.label}</span>
              {section.items.map((item) => (
                <button
                  key={item.id}
                  className={`settings-page-nav-item ${activeTab === item.id ? "is-active" : ""}`}
                  onClick={() => setActiveTab(item.id)}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="settings-page-content">
          {activeTab === "general" && (
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>General Settings</h2>
                  <p>Manage your workspace preferences and configuration.</p>
                </div>
              </div>
              <div className="panel-body stack">
                <div className="field">
                  <label>Workspace Name</label>
                  <input type="text" value={workspaceName ?? "LocalFlow"} readOnly />
                </div>
                <div className="field">
                  <label>Data Directory</label>
                  <input type="text" value="~/.localflow" readOnly />
                </div>
                <div className="settings-toggle-row">
                  <div>
                    <strong>Auto-save</strong>
                    <p className="helper-text">Automatically save changes as you type</p>
                  </div>
                  <span className="settings-badge-active">Active</span>
                </div>
              </div>
            </section>
          )}

          {activeTab === "appearance" && (
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>Appearance</h2>
                  <p>Customize the look and feel of LocalFlow.</p>
                </div>
              </div>
              <div className="panel-body">
                <div className="stack">
                  <div className="settings-theme-section">
                    <h3>Theme</h3>
                    <div className="settings-theme-options">
                      {(["light", "dark", "system"] as const).map((theme) => (
                        <button
                          key={theme}
                          className={`settings-theme-btn ${appSettings?.theme === theme || (!appSettings?.theme && theme === "system") ? "is-active" : ""}`}
                          onClick={() => onChangeTheme(theme)}
                          type="button"
                        >
                          {theme.charAt(0).toUpperCase() + theme.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeTab === "mcp" && (
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>MCP Integration</h2>
                  <p>LocalFlow can register itself with Codex and Claude Code automatically.</p>
                </div>
                <Button
                  variant="secondary"
                  type="button"
                  disabled={mcpLoading}
                  onClick={() => void loadMcpSetup({ install: true })}
                >
                  {mcpLoading ? "Installing..." : "Install / Repair"}
                </Button>
              </div>
              <div className="panel-body">
                <div className="stack" style={{ gap: 20 }}>
                  <div className="mcp-info-section">
                    <h3>What is MCP?</h3>
                    <p style={{ color: "var(--text-secondary)", fontSize: 13, lineHeight: 1.6, margin: 0 }}>
                      The Model Context Protocol (MCP) lets AI tools like Codex and Claude Code read and write
                      to your LocalFlow workspace, creating pages, managing tasks, updating notes,
                      and more. All operations are local and never leave your machine.
                    </p>
                  </div>

                  <div className="mcp-info-section">
                    <h3>Connection State</h3>
                    {mcpLoading ? (
                      <p style={{ color: "var(--text-muted)", fontSize: 12, margin: 0 }}>
                        Resolving LocalFlow MCP install state...
                      </p>
                    ) : mcpError ? (
                      <p style={{ color: "var(--danger)", fontSize: 12, margin: 0 }}>{mcpError}</p>
                    ) : mcpSetup ? (
                      <div className="mcp-meta-grid">
                        <div className="mcp-meta-row">
                          <span>Mode</span>
                          <code>{mcpSetup.usesRecentWorkspace ? "Most recent workspace" : "Pinned workspace"}</code>
                        </div>
                        {mcpSetup.workspacePath && (
                          <div className="mcp-meta-row">
                            <span>Default workspace</span>
                            <code>{mcpSetup.workspacePath}</code>
                          </div>
                        )}
                        <div className="mcp-meta-row">
                          <span>Codex config</span>
                          <code>{mcpSetup.codexConfigPath}</code>
                        </div>
                        <div className="mcp-meta-row">
                          <span>Claude config</span>
                          <code>{mcpSetup.claudeConfigPath}</code>
                        </div>
                        <div className="mcp-meta-row">
                          <span>Claude permissions</span>
                          <code>{mcpSetup.claudePermissionsPath}</code>
                        </div>
                        <div className="mcp-meta-row">
                          <span>Command</span>
                          <code>{mcpSetup.command}</code>
                        </div>
                        <div className="mcp-meta-row">
                          <span>Args</span>
                          <code>{mcpSetup.args.join(" ") || "(none)"}</code>
                        </div>
                        <div className="mcp-meta-row">
                          <span>Source</span>
                          <code>{mcpSetup.commandSource}</code>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {mcpSetup && (
                    <>
                      <div className="mcp-info-section">
                        <div className="mcp-snippet-header">
                          <div>
                            <h3>Setup with Codex</h3>
                            <p style={{ color: "var(--text-secondary)", fontSize: 13, margin: "4px 0 0" }}>
                              LocalFlow writes this automatically, but the exact snippet for <code style={{ fontSize: 12, color: "var(--accent)", background: "var(--surface-strong)", padding: "2px 6px", borderRadius: 4 }}>{mcpSetup.codexConfigPath}</code> is shown here for visibility.
                            </p>
                          </div>
                          <Button
                            variant="secondary"
                            type="button"
                            onClick={() => void copySnippet("codex", mcpSetup.codexToml)}
                          >
                            {copiedSnippet === "codex" ? "Copied" : "Copy"}
                          </Button>
                        </div>
                        <pre className="mcp-code-block">{mcpSetup.codexToml}</pre>
                      </div>

                      <div className="mcp-info-section">
                        <div className="mcp-snippet-header">
                          <div>
                            <h3>Setup with Claude Code</h3>
                            <p style={{ color: "var(--text-secondary)", fontSize: 13, margin: "4px 0 0" }}>
                              LocalFlow writes this automatically into <code style={{ fontSize: 12, color: "var(--accent)", background: "var(--surface-strong)", padding: "2px 6px", borderRadius: 4 }}>{mcpSetup.claudeConfigPath}</code>.
                            </p>
                          </div>
                          <Button
                            variant="secondary"
                            type="button"
                            onClick={() => void copySnippet("claude", mcpSetup.claudeJson)}
                          >
                            {copiedSnippet === "claude" ? "Copied" : "Copy"}
                          </Button>
                        </div>
                        <pre className="mcp-code-block">{mcpSetup.claudeJson}</pre>
                      </div>
                    </>
                  )}

                  {mcpSetup && (
                    <div className="mcp-info-section">
                      <h3>Connection Notes</h3>
                      <ul>
                        {mcpSetup.notes.map((note) => (
                          <li key={note}>{note}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="mcp-info-section">
                    <h3>Why This Matters</h3>
                    <p style={{ color: "var(--text-secondary)", fontSize: 13, margin: 0, lineHeight: 1.6 }}>
                      LocalFlow installs a stable <code style={{ fontSize: 12, color: "var(--accent)", background: "var(--surface-strong)", padding: "2px 6px", borderRadius: 4 }}>~/.localflow/bin/localflow-mcp</code> command and keeps client config pointed there. That removes the guesswork around repo-relative paths and temporary AppImage mount paths.
                    </p>
                  </div>

                  <div className="mcp-info-section">
                    <h3>Available Tools</h3>
                    <p style={{ color: "var(--text-secondary)", fontSize: 13, margin: "0 0 8px" }}>
                      Once connected, your MCP client can use these tools:
                    </p>
                    <div className="mcp-tools-grid">
                      <div className="mcp-tool-group">
                        <h4>Pages</h4>
                        <ul>
                          <li>list_pages</li>
                          <li>get_page</li>
                          <li>create_page</li>
                          <li>create_child_page</li>
                          <li>rename_page</li>
                          <li>move_page</li>
                        </ul>
                      </div>
                      <div className="mcp-tool-group">
                        <h4>Tasks</h4>
                        <ul>
                          <li>list_tasks</li>
                          <li>create_task</li>
                          <li>update_task</li>
                          <li>move_task</li>
                        </ul>
                      </div>
                      <div className="mcp-tool-group">
                        <h4>Notes & Docs</h4>
                        <ul>
                          <li>list_notes</li>
                          <li>update_note</li>
                          <li>write_doc_file</li>
                          <li>sync_docs</li>
                        </ul>
                      </div>
                      <div className="mcp-tool-group">
                        <h4>Workspace</h4>
                        <ul>
                          <li>list_workspaces</li>
                          <li>get_workspace_context</li>
                          <li>get_activity</li>
                          <li>get_bridge_status</li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  <div className="mcp-info-section">
                    <h3>Protocol</h3>
                    <p style={{ color: "var(--text-secondary)", fontSize: 13, lineHeight: 1.6, margin: 0 }}>
                      LocalFlow uses JSON-RPC 2.0 over stdio. The MCP server binary
                      (<code style={{ fontSize: 12, color: "var(--accent)", background: "var(--surface-strong)", padding: "2px 6px", borderRadius: 4 }}>localflow-mcp</code>)
                      is bundled as a sidecar for packaged builds. All communication stays local; no data is sent to remote services.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeTab === "activity" && (
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>API Activity</h2>
                  <p>All API calls made by the application, including MCP tool invocations.</p>
                </div>
                {activityLog.length > 0 && (
                  <Button size="sm" variant="ghost" onClick={clearMcpActivity}>
                    Clear
                  </Button>
                )}
              </div>
              <div className="panel-body">
                {activityLog.length === 0 ? (
                  <div className="empty-state compact">
                    <Activity size={16} />
                    <span>No activity recorded yet. Use the app to see API calls here.</span>
                  </div>
                ) : (
                  <div className="mcp-activity-list">
                    {activityLog.slice(0, 50).map((entry: McpActivityEntry) => (
                      <div className="mcp-activity-item" key={entry.id}>
                        <div className="mcp-activity-status">
                          {entry.result === "success" ? (
                            <CheckCircle2 size={13} style={{ color: "var(--accent)" }} />
                          ) : (
                            <XCircle size={13} style={{ color: "var(--danger)" }} />
                          )}
                        </div>
                        <div className="mcp-activity-info">
                          <span className="mcp-activity-tool">{entry.tool}</span>
                          <span className="mcp-activity-duration">{entry.durationMs}ms</span>
                        </div>
                        <span className="mcp-activity-time">
                          {new Date(entry.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {activeTab === "keyboard" && (
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>Keyboard Shortcuts</h2>
                  <p>Available keyboard shortcuts in LocalFlow.</p>
                </div>
              </div>
              <div className="panel-body">
                <div className="settings-shortcuts">
                  <div className="settings-shortcut-row">
                    <span>Search</span>
                    <kbd>Ctrl+K</kbd>
                  </div>
                  <div className="settings-shortcut-row">
                    <span>Go back / Close</span>
                    <kbd>Escape</kbd>
                  </div>
                  <div className="settings-shortcut-row">
                    <span>Bold text</span>
                    <kbd>Ctrl+B</kbd>
                  </div>
                  <div className="settings-shortcut-row">
                    <span>Italic text</span>
                    <kbd>Ctrl+I</kbd>
                  </div>
                  <div className="settings-shortcut-row">
                    <span>Slash commands</span>
                    <kbd>/</kbd>
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeTab === "export" && (
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>Export & Backup</h2>
                  <p>Export your workspace data for backup or migration.</p>
                </div>
              </div>
              <div className="panel-body stack">
                <p className="helper-text">
                  Export your current page as a markdown file. Board pages include all cards, checklists, and notes.
                  Document pages include the full content and annotations.
                </p>
                <div>
                  <Button variant="secondary" onClick={onExport} disabled={!onExport}>
                    <Download size={14} /> Export current page as Markdown
                  </Button>
                </div>
              </div>
            </section>
          )}

          {activeTab === "about" && (
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>About LocalFlow</h2>
                </div>
              </div>
              <div className="panel-body">
                <div className="stack">
                  <p style={{ color: "var(--text-secondary)" }}>
                    LocalFlow is a local-first project management tool with kanban boards,
                    documents, and AI integration via MCP.
                  </p>
                  <div className="field">
                    <label>Version</label>
                    <span style={{ color: "var(--text-secondary)" }}>0.1.0</span>
                  </div>
                  <div className="field">
                    <label>Storage</label>
                    <span style={{ color: "var(--text-secondary)" }}>~/.localflow</span>
                  </div>
                  <div className="field">
                    <label>Runtime</label>
                    <span style={{ color: "var(--text-secondary)" }}>Tauri v2 + React</span>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
