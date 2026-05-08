import { useCallback, useEffect, useRef, useState } from "react";
import {
  Calendar,
  CheckSquare,
  FilePlus2,
  Flag,
  Paperclip,
  Plus,
  Square,
  Trash2,
  X,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/Button";
import { BlockEditor } from "@/components/ui/BlockEditor";
import { pickFile } from "@/services/desktop";
import type {
  Attachment,
  Card,
  CreateAttachmentInput,
  CreateNoteInput,
  Note,
  UpdateCardInput,
  UpdateNoteInput,
} from "@/types";

interface CardEditorProps {
  card: Card | null;
  notes: Note[];
  attachments: Attachment[];
  isSaving: boolean;
  onUpdateCard: (input: Omit<UpdateCardInput, "projectId" | "cardId">) => void | Promise<void>;
  onDeleteCard: () => void | Promise<void>;
  onCreateNote: (input: Omit<CreateNoteInput, "projectId" | "cardId">) => void | Promise<void>;
  onUpdateNote: (input: Omit<UpdateNoteInput, "projectId">) => void | Promise<void>;
  onDeleteNote: (noteId: string) => void | Promise<void>;
  onAddAttachment: (input: Omit<CreateAttachmentInput, "projectId" | "cardId">) => void | Promise<void>;
  onAddChecklistItem: (content: string) => void | Promise<void>;
  onToggleChecklistItem: (itemId: string, isCompleted: boolean) => void | Promise<void>;
  onDeleteChecklistItem: (itemId: string) => void | Promise<void>;
}

const PRIORITY_COLORS: Record<string, string> = {
  low: "var(--text-muted)",
  medium: "var(--info)",
  high: "var(--warning)",
  critical: "var(--danger)",
};

export function CardEditor({
  attachments,
  card,
  isSaving,
  notes,
  onAddAttachment,
  onAddChecklistItem,
  onToggleChecklistItem,
  onDeleteChecklistItem,
  onCreateNote,
  onDeleteCard,
  onDeleteNote,
  onUpdateCard,
}: CardEditorProps) {
  const [title, setTitle] = useState(card?.title ?? "");
  const [priority, setPriority] = useState<Card["priority"]>(card?.priority ?? "medium");
  const [dueDate, setDueDate] = useState(card?.dueDate ? card.dueDate.slice(0, 10) : "");

  const titleRef = useRef(title);
  const priorityRef = useRef(priority);
  const dueDateRef = useRef(dueDate);
  const descriptionRef = useRef(card?.description ?? "");
  const onUpdateCardRef = useRef(onUpdateCard);
  onUpdateCardRef.current = onUpdateCard;
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [newChecklistItem, setNewChecklistItem] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [showAddNote, setShowAddNote] = useState(false);
  const [attachmentDraft, setAttachmentDraft] = useState({
    filename: "", filePath: "", fileSize: 0, mimeType: "text/plain" as string | null,
  });

  const scheduleSave = useCallback(() => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void onUpdateCardRef.current({
        title: titleRef.current,
        description: descriptionRef.current,
        priority: priorityRef.current,
        dueDate: dueDateRef.current ? `${dueDateRef.current}T00:00:00.000Z` : null,
      });
    }, 600);
  }, []);

  useEffect(() => {
    if (!card) return;
    setTitle(card.title);
    setPriority(card.priority);
    setDueDate(card.dueDate ? card.dueDate.slice(0, 10) : "");
    titleRef.current = card.title;
    priorityRef.current = card.priority;
    dueDateRef.current = card.dueDate ? card.dueDate.slice(0, 10) : "";
    descriptionRef.current = card.description;
  }, [card?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return () => { if (saveTimerRef.current) clearTimeout(saveTimerRef.current); };
  }, []);

  function handleTitleChange(value: string) {
    setTitle(value); titleRef.current = value; scheduleSave();
  }
  function handlePriorityChange(value: Card["priority"]) {
    setPriority(value); priorityRef.current = value; scheduleSave();
  }
  function handleDueDateChange(value: string) {
    setDueDate(value); dueDateRef.current = value; scheduleSave();
  }
  const handleDescriptionChange = useCallback((markdown: string) => {
    descriptionRef.current = markdown; scheduleSave();
  }, [scheduleSave]);

  if (!card) {
    return <div className="task-view-empty"><p>Select a task to view details</p></div>;
  }

  const completedCount = card.checklistItems.filter((i) => i.isCompleted).length;
  const totalCount = card.checklistItems.length;
  const progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="task-view">
      {/* Header */}
      <div className="task-view-header">
        <input
          className="task-view-title"
          value={title}
          onChange={(e) => handleTitleChange(e.target.value)}
          placeholder="Task title..."
          type="text"
        />
        {isSaving ? (
          <span className="saving-indicator"><span className="saving-dot" /> Saving</span>
        ) : (
          <span className="task-view-saved">Saved</span>
        )}
      </div>

      {/* Two-column: main + sidebar */}
      <div className="task-view-columns">
        {/* Left: main content */}
        <div className="task-view-main">
          {/* Description */}
          <div className="task-view-section">
            <h3 className="task-view-section-title">Description</h3>
            <div className="task-view-editor">
              <BlockEditor
                key={card.id}
                initialContent={card.description}
                onChange={handleDescriptionChange}
              />
            </div>
          </div>

          {/* Checklist */}
          <div className="task-view-section">
            <div className="task-view-section-row">
              <h3 className="task-view-section-title">
                Checklist
                {totalCount > 0 && <span className="task-view-badge">{completedCount}/{totalCount}</span>}
              </h3>
            </div>

            {totalCount > 0 && (
              <div className="checklist-progress">
                <div className="checklist-progress-bar" style={{ width: `${progress}%` }} />
              </div>
            )}

            <div className="checklist">
              {card.checklistItems.map((item) => (
                <div className={`checklist-item ${item.isCompleted ? "is-done" : ""}`} key={item.id}>
                  <button className="checklist-toggle" onClick={() => onToggleChecklistItem(item.id, !item.isCompleted)} type="button">
                    {item.isCompleted ? <CheckSquare size={16} /> : <Square size={16} />}
                  </button>
                  <span className="checklist-text">{item.content}</span>
                  <button className="checklist-delete" onClick={() => onDeleteChecklistItem(item.id)} type="button" aria-label="Remove">
                    <X size={12} />
                  </button>
                </div>
              ))}
              <div className="checklist-add">
                <Plus size={14} className="meta-icon" />
                <input
                  className="checklist-add-input"
                  placeholder="Add an item..."
                  value={newChecklistItem}
                  onChange={(e) => setNewChecklistItem(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newChecklistItem.trim()) {
                      void onAddChecklistItem(newChecklistItem.trim());
                      setNewChecklistItem("");
                    }
                  }}
                  type="text"
                />
              </div>
            </div>
          </div>

          {/* Notes */}
          <div className="task-view-section">
            <div className="task-view-section-row">
              <h3 className="task-view-section-title">
                Notes
                {notes.length > 0 && <span className="task-view-badge">{notes.length}</span>}
              </h3>
              {!showAddNote && (
                <button className="task-view-add-btn" onClick={() => setShowAddNote(true)} type="button">
                  <Plus size={12} /> Add
                </button>
              )}
            </div>

            {showAddNote && (
              <div className="task-view-note-form">
                <textarea placeholder="Write your note..." value={noteBody} onChange={(e) => setNoteBody(e.target.value)} autoFocus />
                <div className="task-view-note-actions">
                  <Button size="sm" disabled={isSaving || !noteBody.trim()} onClick={async () => {
                    await onCreateNote({ title: noteBody.trim().slice(0, 40), content: noteBody });
                    setNoteBody(""); setShowAddNote(false);
                  }}>Save</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setShowAddNote(false); setNoteBody(""); }}>Cancel</Button>
                </div>
              </div>
            )}

            {notes.length === 0 && !showAddNote && <p className="task-view-muted">No notes yet</p>}

            <div className="task-view-notes">
              {notes.map((note) => (
                <div className="task-view-note" key={note.id}>
                  {note.content.trim() ? (
                    <div className="markdown-preview task-view-note-body">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{note.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <span className="task-view-muted">Empty note</span>
                  )}
                  <button className="sidebar-icon-btn doc-note-delete-btn" onClick={() => onDeleteNote(note.id)} type="button" aria-label="Delete">
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: properties sidebar */}
        <div className="task-view-sidebar">
          <div className="task-view-sidebar-section">
            <h4>Properties</h4>
            <div className="task-view-prop-list">
              <div className="task-view-prop-row">
                <span className="task-view-prop-label">
                  <Flag size={13} style={{ color: PRIORITY_COLORS[priority] }} />
                  Priority
                </span>
                <select className="task-view-prop-value" value={priority} onChange={(e) => handlePriorityChange(e.target.value as Card["priority"])}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div className="task-view-prop-row">
                <span className="task-view-prop-label">
                  <Calendar size={13} />
                  Due date
                </span>
                <input className="task-view-prop-value" type="date" value={dueDate} onChange={(e) => { handleDueDateChange(e.target.value); e.target.blur(); }} />
              </div>
              {card.labels.length > 0 && (
                <div className="task-view-prop-row">
                  <span className="task-view-prop-label">Labels</span>
                  <div className="task-view-labels">
                    {card.labels.map((l) => (
                      <span key={l.id} className="task-view-label" style={{ background: l.color || "var(--surface-strong)" }}>{l.name}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="task-view-sidebar-section">
            <h4>Files</h4>
            <Button size="sm" variant="secondary" disabled={isSaving} onClick={async () => {
              const file = await pickFile();
              if (!file) return;
              setAttachmentDraft({ filename: file.filename, filePath: file.filePath, fileSize: 0, mimeType: file.mimeType });
            }}>
              <FilePlus2 size={14} /> Choose file
            </Button>
            {attachmentDraft.filename && (
              <div className="task-view-pending-file">
                <span>{attachmentDraft.filename}</span>
                <Button size="sm" disabled={isSaving} onClick={async () => {
                  await onAddAttachment(attachmentDraft);
                  setAttachmentDraft({ filename: "", filePath: "", fileSize: 0, mimeType: "text/plain" });
                }}>Attach</Button>
              </div>
            )}
            {attachments.map((a) => (
              <div className="task-view-file" key={a.id}>
                <Paperclip size={13} className="meta-icon" />
                <span className="task-view-file-name">{a.filename}</span>
              </div>
            ))}
            {attachments.length === 0 && !attachmentDraft.filename && <p className="task-view-muted">No files</p>}
          </div>

          <div className="task-view-sidebar-danger">
            <button className="task-view-delete" disabled={isSaving} onClick={() => onDeleteCard()} type="button">
              <Trash2 size={12} /> Delete task
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
