import { Terminal } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { AgentBridgeStatus, AgentBridgeSyncResult, AppSettings } from "@/types";

interface BridgeStatusPanelProps {
  status: AgentBridgeStatus | null;
  syncResult: AgentBridgeSyncResult | null;
  settings: AppSettings | null;
  isSaving: boolean;
  onSync: () => void | Promise<void>;
}

export function BridgeStatusPanel({
  status,
  syncResult,
  settings,
  isSaving,
  onSync,
}: BridgeStatusPanelProps) {
  const claudeConfig = settings?.aiProviders.find((p) => p.provider === "claude_code");
  const codexConfig = settings?.aiProviders.find((p) => p.provider === "codex");
  const hasAnyProvider = claudeConfig || codexConfig;

  return (
    <div className="bridge-panel">
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
            Bridge
          </h2>
          <p className="helper-text">Connect external tools through the local MCP bridge</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 16px", background: "var(--surface)", borderRadius: "var(--radius)", border: "1px solid var(--border)" }}>
          <span className={`sidebar-bridge-dot ${status ? "is-active" : ""}`} />
          <span style={{ fontSize: 11, color: status ? "var(--accent)" : "var(--text-muted)" }}>
            Bridge: {status ? "Active" : "Inactive"}
          </span>
        </div>
      </div>

      {/* Server status */}
      <div className="bridge-card">
        <div className="bridge-card-header">
          <div className="bridge-card-title">
            <Terminal size={14} />
            <h3>Server Status</h3>
          </div>
        </div>
        {status ? (
          <div className="bridge-card-toggles">
            <div className="bridge-card-toggle">
              <span>Workspace</span>
              <span className="bridge-card-toggle-value">{status.workspacePath}</span>
            </div>
            <div className="bridge-card-toggle">
              <span>Bridge Directory</span>
              <span className="bridge-card-toggle-value">{status.bridgeDir}</span>
            </div>
            <div className="bridge-card-toggle">
              <span>Pending Files</span>
              <span className="bridge-card-toggle-value">{status.pendingFiles.length}</span>
            </div>
          </div>
        ) : (
          <div className="bridge-card-toggles">
            <div className="bridge-card-toggle">
              <span style={{ color: "var(--text-muted)", fontSize: 12 }}>
                Not configured. Set a workspace path to activate the bridge.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Configured tools */}
      <div className="bridge-card">
        <div className="bridge-card-header">
          <div className="bridge-card-title">
            <Terminal size={14} />
            <h3>Configured Tools</h3>
          </div>
        </div>
        {hasAnyProvider ? (
          <div className="bridge-card-toggles">
            {claudeConfig && (
              <>
                <div className="bridge-card-toggle">
                  <span>Claude Code</span>
                  <span className="bridge-card-toggle-value" style={{ color: claudeConfig.enabled ? "var(--accent)" : "var(--text-muted)" }}>
                    {claudeConfig.enabled ? "enabled" : "disabled"}
                  </span>
                </div>
                <div className="bridge-card-toggle">
                  <span>Path</span>
                  <span className="bridge-card-toggle-value">{claudeConfig.commandPath || "Not set"}</span>
                </div>
                <div className="bridge-card-toggle">
                  <span>Timeout</span>
                  <span className="bridge-card-toggle-value">{claudeConfig.timeoutSeconds}s</span>
                </div>
              </>
            )}
            {codexConfig && (
              <>
                <div className="bridge-card-toggle">
                  <span>Codex</span>
                  <span className="bridge-card-toggle-value" style={{ color: codexConfig.enabled ? "var(--accent)" : "var(--text-muted)" }}>
                    {codexConfig.enabled ? "enabled" : "disabled"}
                  </span>
                </div>
                <div className="bridge-card-toggle">
                  <span>Path</span>
                  <span className="bridge-card-toggle-value">{codexConfig.commandPath || "Not set"}</span>
                </div>
                <div className="bridge-card-toggle">
                  <span>Timeout</span>
                  <span className="bridge-card-toggle-value">{codexConfig.timeoutSeconds}s</span>
                </div>
              </>
            )}
            {settings?.trustedMode !== undefined && (
              <div className="bridge-card-toggle">
                <span>Trusted Mode</span>
                <span className="bridge-card-toggle-value" style={{ color: settings.trustedMode ? "var(--accent)" : "var(--text-muted)" }}>
                  {settings.trustedMode ? "enabled" : "disabled"}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="bridge-card-toggles">
            <div className="bridge-card-toggle">
              <span style={{ color: "var(--text-muted)", fontSize: 12 }}>
                No tools configured. Add a provider in settings.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Recent activity */}
      <div className="bridge-log">
        <div className="bridge-log-header">
          <h3>Recent Activity</h3>
          {status && <span>{status.pendingFiles.length} pending files</span>}
        </div>
        <div className="bridge-log-lines">
          {status?.pendingFiles && status.pendingFiles.length > 0 ? (
            status.pendingFiles.map((file, i) => (
              <div key={i} className="bridge-log-line">
                <span className="bridge-log-msg">&gt; pending: {file}</span>
              </div>
            ))
          ) : (
            <div className="bridge-log-line">
              <span className="bridge-log-msg" style={{ color: "var(--text-muted)" }}>
                No recent activity
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Sync result */}
      {syncResult && (
        <div className="bridge-sync-result">
          <span>Applied: {syncResult.appliedOperations} operations</span>
          <span>Updated: {syncResult.updatedDocs} docs</span>
          {syncResult.archivedFiles.length > 0 && (
            <span>Archived: {syncResult.archivedFiles.length} files</span>
          )}
        </div>
      )}

      {/* Sync action */}
      {status && (
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
          <Button variant="secondary" onClick={() => void onSync()} disabled={isSaving} style={{ fontSize: 11 }}>
            Sync Now
          </Button>
        </div>
      )}
    </div>
  );
}
