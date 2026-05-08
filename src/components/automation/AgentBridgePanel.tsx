import { RefreshCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { AgentBridgeStatus, AgentBridgeSyncResult, AppSettings } from "@/types";

interface AgentBridgePanelProps {
  status: AgentBridgeStatus | null;
  settings: AppSettings | null;
  syncResult: AgentBridgeSyncResult | null;
  isSaving: boolean;
  examplePageId: string | null;
  onSync: () => void | Promise<void>;
}

export function AgentBridgePanel({
  examplePageId,
  isSaving,
  onSync,
  settings,
  status,
  syncResult,
}: AgentBridgePanelProps) {
  const examplePayload = JSON.stringify(
    {
      operations: [
        {
          type: "create_task",
          page_id: examplePageId ?? "page-id",
          column_name: "Todo",
          title: "Update task from agent",
          description: "Codex or Claude can write this JSON into the inbox directory.",
        },
        {
          type: "write_doc_file",
          page_id: examplePageId ?? "page-id",
          relative_path: "implementation/notes.md",
          content: "# Notes\n\nUpdate the documentation file from the agent bridge.\n",
        },
      ],
    },
    null,
    2,
  );

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Agent Bridge</h2>
          <p>Codex and Claude update this app by editing docs and dropping JSON operation files locally.</p>
        </div>
        <Button disabled={isSaving} onClick={() => onSync()} variant="secondary">
          <RefreshCcw size={14} />
          Sync
        </Button>
      </div>

      <div className="panel-body stack">
        {!status ? <div className="empty-state compact">Bridge status is not available.</div> : null}

        {status ? (
          <div className="stack">
            <div className="meta-list">
              <div>
                <span>Docs directory</span>
                <strong>{status.docsDir}</strong>
              </div>
              <div>
                <span>Inbox directory</span>
                <strong>{status.inboxDir}</strong>
              </div>
              <div>
                <span>Context file</span>
                <strong>{status.contextFile}</strong>
              </div>
            </div>

            <div className="config-grid">
              {settings?.aiProviders.map((provider) => (
                <article className="config-item" key={provider.provider}>
                  <h3>{provider.provider}</h3>
                  <p>{provider.commandPath}</p>
                  <p>
                    {provider.enabled ? "Enabled" : "Disabled"} · timeout {provider.timeoutSeconds}s
                  </p>
                </article>
              ))}
            </div>

            <div className="inline-info">
              <span>Pending operation files</span>
              <strong>{status.pendingFiles.length}</strong>
            </div>
            {status.pendingFiles.length > 0 ? (
              <div className="item-list">
                {status.pendingFiles.map((file) => (
                  <div className="config-item" key={file}>
                    <h3>{file}</h3>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {syncResult ? (
          <div className="inline-info">
            <span>Last sync</span>
            <strong>
              {syncResult.appliedOperations} operations · {syncResult.updatedDocs} docs updated
            </strong>
          </div>
        ) : null}

        <div className="stack">
          <h3 className="subsection-title">How agents should use it</h3>
          <ol className="instruction-list">
            <li>Read `context.json` to get the current workspace and page ids.</li>
            <li>Edit markdown files under `docs/` for documentation changes.</li>
            <li>Write JSON files into `agent-bridge/inbox/` for task and page updates.</li>
            <li>Run sync from the app to import those changes.</li>
          </ol>
          <pre className="code-block">
            <code>{examplePayload}</code>
          </pre>
        </div>
      </div>
    </section>
  );
}
