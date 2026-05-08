import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { AIPreview, AIActionType, AIProvider, AppSettings } from "@/types";
import type { BuildAIPreviewInput } from "@/types/api";

interface AIActionPanelProps {
  projectId: string | null;
  projectName: string | null;
  cardId: string | null;
  cardTitle: string | null;
  preview: AIPreview | null;
  settings: AppSettings | null;
  suggestedContextRefs: string[];
  onBuildPreview: (input: BuildAIPreviewInput) => void | Promise<void>;
  onExecutePreview: () => void | Promise<void>;
}

const actionOptions: AIActionType[] = [
  "task_breakdown",
  "implementation_plan",
  "summarize_status",
  "draft_prompt",
  "review_files",
  "release_checklist",
];

function defaultPrompt(projectName: string | null, cardTitle: string | null) {
  if (cardTitle) {
    return `Review the selected task "${cardTitle}" in ${projectName ?? "the current project"} and suggest the next concrete step.`;
  }

  return `Summarize the current status of ${projectName ?? "the active project"} and identify the next highest-value action.`;
}

export function AIActionPanel({
  cardId,
  cardTitle,
  preview,
  projectId,
  projectName,
  settings,
  suggestedContextRefs,
  onBuildPreview,
  onExecutePreview,
}: AIActionPanelProps) {
  const providerOptions = useMemo(
    () => settings?.aiProviders.filter((provider) => provider.enabled) ?? [],
    [settings],
  );
  const [provider, setProvider] = useState<AIProvider>(providerOptions[0]?.provider ?? "codex");
  const [actionType, setActionType] = useState<AIActionType>("implementation_plan");
  const [prompt, setPrompt] = useState(defaultPrompt(projectName, cardTitle));
  const [contextRefText, setContextRefText] = useState(suggestedContextRefs.join("\n"));

  useEffect(() => {
    setProvider(providerOptions[0]?.provider ?? "codex");
  }, [providerOptions]);

  useEffect(() => {
    setPrompt(defaultPrompt(projectName, cardTitle));
  }, [cardTitle, projectName]);

  useEffect(() => {
    setContextRefText(suggestedContextRefs.join("\n"));
  }, [suggestedContextRefs]);

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>AI actions</h2>
          <p>Preview the exact local command and prompt before execution is recorded.</p>
        </div>
      </div>
      <div className="panel-body stack">
        <div className="field">
          <label htmlFor="provider">Provider</label>
          <select
            id="provider"
            onChange={(event) => setProvider(event.target.value as AIProvider)}
            value={provider}
          >
            {providerOptions.map((option) => (
              <option key={option.provider} value={option.provider}>
                {option.provider}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="actionType">Action</label>
          <select
            id="actionType"
            onChange={(event) => setActionType(event.target.value as AIActionType)}
            value={actionType}
          >
            {actionOptions.map((option) => (
              <option key={option} value={option}>
                {option.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="ai-prompt">Prompt</label>
          <textarea
            id="ai-prompt"
            onChange={(event) => setPrompt(event.target.value)}
            value={prompt}
          />
        </div>

        <div className="field">
          <label htmlFor="context-refs">Context references</label>
          <textarea
            id="context-refs"
            onChange={(event) => setContextRefText(event.target.value)}
            value={contextRefText}
          />
        </div>

        <div className="meta-row">
          <Button
            disabled={!projectId || providerOptions.length === 0}
            onClick={() =>
              onBuildPreview({
                provider,
                actionType,
                projectId: projectId ?? "",
                cardId,
                contextRefs: contextRefText
                  .split("\n")
                  .map((item) => item.trim())
                  .filter(Boolean),
                prompt,
              })
            }
          >
            <Sparkles size={14} />
            Build preview
          </Button>
          <Button
            disabled={!preview}
            onClick={() => onExecutePreview()}
            variant="secondary"
          >
            Execute
          </Button>
          <Button
            disabled={suggestedContextRefs.length === 0}
            onClick={() => setContextRefText(suggestedContextRefs.join("\n"))}
            variant="ghost"
          >
            <RotateCcw size={14} />
            Reset context
          </Button>
        </div>

        {preview ? (
          <article className="preview-card">
            <strong>
              {preview.provider} · {preview.actionType}
            </strong>
            <p>{preview.prompt}</p>
            <p>Context: {preview.contextRefs.join(", ") || "none"}</p>
            <code>{preview.command.join(" ")}</code>
          </article>
        ) : (
          <div className="empty-state">Build a preview to inspect the exact invocation.</div>
        )}
      </div>
    </section>
  );
}
