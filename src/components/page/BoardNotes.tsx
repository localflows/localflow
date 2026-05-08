import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Edit3, FileText, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { CreateNoteInput, Note, UpdateNoteInput } from "@/types";

interface BoardNotesProps {
  notes: Note[];
  isSaving: boolean;
  onCreateNote: (input: Omit<CreateNoteInput, "projectId" | "cardId">) => Promise<Note | null>;
  onUpdateNote: (input: Omit<UpdateNoteInput, "projectId">) => Promise<Note | null>;
  onDeleteNote: (noteId: string) => void | Promise<void>;
}

export function BoardNotes({
  notes,
  isSaving,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
}: BoardNotesProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");

  async function handleAdd() {
    if (!newTitle.trim()) return;
    await onCreateNote({ title: newTitle.trim(), content: newContent });
    setNewTitle("");
    setNewContent("");
    setShowAdd(false);
  }

  function startEdit(note: Note) {
    setEditingId(note.id);
    setEditTitle(note.title);
    setEditContent(note.content);
  }

  async function saveEdit() {
    if (!editingId || !editTitle.trim()) return;
    await onUpdateNote({ noteId: editingId, title: editTitle.trim(), content: editContent });
    setEditingId(null);
  }

  return (
    <div className="board-notes">
      <div className="board-notes-header">
        <h2>Notes</h2>
        <span className="board-notes-count">{notes.length}</span>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setShowAdd(true)}
          disabled={showAdd}
        >
          <Plus size={12} /> New note
        </Button>
      </div>

      {/* Add form */}
      {showAdd && (
        <div className="board-note-card board-note-editing">
          <input
            className="board-note-title-input"
            placeholder="Note title..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            type="text"
            autoFocus
            onKeyDown={(e) => { if (e.key === "Enter" && newTitle.trim()) handleAdd(); }}
          />
          <textarea
            className="board-note-content-input"
            placeholder="Write your note... (supports markdown)"
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
          />
          <div className="board-note-actions">
            <Button size="sm" disabled={isSaving || !newTitle.trim()} onClick={handleAdd}>Save</Button>
            <Button size="sm" variant="ghost" onClick={() => { setShowAdd(false); setNewTitle(""); setNewContent(""); }}>Cancel</Button>
          </div>
        </div>
      )}

      {/* Notes list */}
      {notes.length === 0 && !showAdd && (
        <div className="board-notes-empty">
          <FileText size={24} strokeWidth={1.5} />
          <p>No notes yet</p>
          <span>Add notes to keep track of ideas, decisions, or context for this board.</span>
        </div>
      )}

      <div className="board-notes-list">
        {notes.map((note) => {
          if (editingId === note.id) {
            return (
              <div className="board-note-card board-note-editing" key={note.id}>
                <input
                  className="board-note-title-input"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  type="text"
                  autoFocus
                />
                <textarea
                  className="board-note-content-input"
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                />
                <div className="board-note-actions">
                  <Button size="sm" disabled={isSaving || !editTitle.trim()} onClick={saveEdit}>Save</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
                </div>
              </div>
            );
          }

          return (
            <div className="board-note-card" key={note.id}>
              <div className="board-note-header">
                <h3>{note.title || "Untitled"}</h3>
                <div className="board-note-btns">
                  <button className="sidebar-icon-btn" onClick={() => startEdit(note)} aria-label="Edit" type="button">
                    <Edit3 size={13} />
                  </button>
                  <button className="sidebar-icon-btn doc-note-delete-btn" onClick={() => onDeleteNote(note.id)} aria-label="Delete" type="button">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
              {note.content.trim() ? (
                <div className="board-note-body markdown-preview">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{note.content}</ReactMarkdown>
                </div>
              ) : (
                <div className="board-note-body-empty">No content</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
