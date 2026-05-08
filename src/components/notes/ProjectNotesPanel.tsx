import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/Button";
import type { CreateNoteInput, Note, UpdateNoteInput } from "@/types";

interface ProjectNotesPanelProps {
  notes: Note[];
  isSaving: boolean;
  onCreateNote: (input: Omit<CreateNoteInput, "projectId" | "cardId">) => void | Promise<void>;
  onUpdateNote: (input: Omit<UpdateNoteInput, "projectId">) => void | Promise<void>;
}

export function ProjectNotesPanel({
  isSaving,
  notes,
  onCreateNote,
  onUpdateNote,
}: ProjectNotesPanelProps) {
  const [draft, setDraft] = useState({
    title: "Project note",
    content: "# Project note\n",
  });

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Project notes</h2>
          <p>Markdown notes linked to the project instead of a specific card.</p>
        </div>
      </div>
      <div className="panel-body stack">
        <div className="form-grid">
          <div className="field">
            <label htmlFor="project-note-title">Title</label>
            <input
              id="project-note-title"
              onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
              type="text"
              value={draft.title}
            />
          </div>
          <div className="field">
            <label htmlFor="project-note-content">Content</label>
            <textarea
              id="project-note-content"
              onChange={(event) =>
                setDraft((current) => ({ ...current, content: event.target.value }))
              }
              value={draft.content}
            />
          </div>
        </div>
        <Button
          disabled={isSaving || draft.title.trim().length === 0}
          onClick={async () => {
            await onCreateNote(draft);
            setDraft({
              title: "Project note",
              content: "# Project note\n",
            });
          }}
          variant="secondary"
        >
          Add project note
        </Button>
        <div className="item-list">
          {notes.length === 0 ? <div className="empty-state compact">No notes match the current filter.</div> : null}
          {notes.map((note) => (
            <article className="note-item" key={note.id}>
              <h3>{note.title}</h3>
              <textarea
                onChange={(event) =>
                  onUpdateNote({
                    noteId: note.id,
                    content: event.target.value,
                  })
                }
                value={note.content}
              />
              <div className="markdown-preview">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{note.content}</ReactMarkdown>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
