import { useMemo, useState } from "react";
import { FileText, KanbanSquare, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FocusTrap } from "@/components/ui/FocusTrap";
import { PAGE_EMOJI } from "@/constants/pageKinds";
import type { CreateProjectInput, Template } from "@/types";

interface TemplatePickerProps {
  templates: Template[];
  parentId: string | null;
  initialTab?: "documents" | "boards";
  onClose: () => void;
  onCreate: (input: CreateProjectInput) => void;
}

export function TemplatePicker({ templates, parentId, initialTab, onClose, onCreate }: TemplatePickerProps) {
  const [name, setName] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState(templates[0]?.id ?? "");
  const [activeTab, setActiveTab] = useState<"documents" | "boards">(initialTab ?? "documents");

  const boardTemplates = useMemo(() => templates.filter((t) => t.pageKind === "board"), [templates]);
  const documentTemplates = useMemo(() => templates.filter((t) => t.pageKind === "document"), [templates]);
  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId);
  const visibleTemplates = activeTab === "documents" ? documentTemplates : boardTemplates;

  const createLabel = selectedTemplate?.pageKind === "document" ? "Create document" : "Create board";

  const handleCreate = () => {
    if (!name.trim() || !selectedTemplateId) return;
    onCreate({ name: name.trim(), description: "", templateId: selectedTemplateId, parentId });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <FocusTrap onEscape={onClose}>
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tp-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="tp-title">{initialTab === "boards" ? "New board" : initialTab === "documents" ? "New document" : "New page"}</h2>
          <button className="modal-close" onClick={onClose} type="button" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {/* Tabs — hidden when locked to a specific kind */}
        {!initialTab && (
        <div className="modal-tabs">
          <button
            className={`modal-tab ${activeTab === "documents" ? "is-active" : ""}`}
            onClick={() => setActiveTab("documents")}
            type="button"
          >
            <FileText size={14} />
            Documents
          </button>
          <button
            className={`modal-tab ${activeTab === "boards" ? "is-active" : ""}`}
            onClick={() => setActiveTab("boards")}
            type="button"
          >
            <KanbanSquare size={14} />
            Boards
          </button>
        </div>
        )}

        <div className="modal-body">
          {/* Name input */}
          <div className="tp-name-input">
            <span className="tp-name-emoji" aria-hidden="true">
              {activeTab === "documents" ? "📄" : "📋"}
            </span>
            <input
              autoFocus
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); }}
              placeholder="Untitled"
              type="text"
              value={name}
            />
          </div>

          {/* Templates */}
          <div className="template-group">
            <h3 className="template-group-title">Choose a template</h3>
            <div className="template-grid">
              {visibleTemplates.map((template) => (
                <button
                  className={`template-card ${selectedTemplateId === template.id ? "is-selected" : ""}`}
                  key={template.id}
                  onClick={() => setSelectedTemplateId(template.id)}
                  type="button"
                >
                  <span className="template-card-emoji" aria-hidden="true">
                    {PAGE_EMOJI[template.pageKind]}
                  </span>
                  <div className="template-card-info">
                    <strong>{template.name}</strong>
                    <span>{template.description}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <Button onClick={onClose} variant="ghost">Cancel</Button>
          <Button disabled={!name.trim() || !selectedTemplateId} onClick={handleCreate}>
            {createLabel}
          </Button>
        </div>
      </div>
      </FocusTrap>
    </div>
  );
}
