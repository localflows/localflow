import type { AIExecution } from "@/types";

interface AIExecutionHistoryProps {
  executions: AIExecution[];
  isLoading: boolean;
}

export function AIExecutionHistory({
  executions,
  isLoading,
}: AIExecutionHistoryProps) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>AI history</h2>
          <p>Audit entries store provider, context, command preview, result, and timing.</p>
        </div>
      </div>
      <div className="panel-body">
        {isLoading ? (
          <div className="empty-state">Loading AI history</div>
        ) : executions.length === 0 ? (
          <div className="empty-state">No AI actions recorded yet.</div>
        ) : (
          <div className="item-list">
            {executions.map((execution) => (
              <article className="history-item" key={execution.id}>
                <h3>
                  {execution.provider} · {execution.actionType}
                </h3>
                <p>
                  {execution.approvalMode === "trusted_mode"
                    ? "Executed in trusted mode."
                    : "Executed after explicit approval."}
                </p>
                <p>
                  Status:{" "}
                  {execution.exitStatus === 0
                    ? "success"
                    : execution.errorMessage
                      ? "failed"
                      : "unknown"}
                  {execution.executionTimeMs ? ` · ${execution.executionTimeMs} ms` : ""}
                </p>
                <code>{execution.resolvedCommand.join(" ")}</code>
                {execution.output ? <pre className="output-block">{execution.output}</pre> : null}
                {execution.errorMessage ? (
                  <pre className="output-block is-error">{execution.errorMessage}</pre>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
