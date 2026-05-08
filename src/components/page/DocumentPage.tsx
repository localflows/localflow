import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { FileText, Plus, Edit3, Trash2, MessageSquareQuote, Link2 } from "lucide-react";
import { BlockEditor, type BlockEditorHandle } from "@/components/ui/BlockEditor";
import { encodeLinkedContent, decodeLinkedContent } from "@/utils/linkedContent";
import type { CreateNoteInput, Note, UpdateNoteInput } from "@/types";

interface DocumentPageProps {
  notes: Note[];
  isSaving: boolean;
  emptyMessage?: string;
  onCreateNote: (input: Omit<CreateNoteInput, "projectId" | "cardId">) => Promise<Note | null>;
  onUpdateNote: (input: Omit<UpdateNoteInput, "projectId">) => Promise<Note | null>;
  onDeleteNote: (noteId: string) => void | Promise<void>;
}

export function DocumentPage({
  emptyMessage = "This page does not have any notes yet.",
  isSaving,
  notes,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
}: DocumentPageProps) {
  const pageContent = notes[0] ?? null;
  const sideNotes = notes.slice(1);

  const [title, setTitle] = useState("");
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<{ title: string; content: string } | null>(null);
  const contentRef = useRef("");
  const editorHandleRef = useRef<BlockEditorHandle | null>(null);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

  // Note creation state
  const [showAddNote, setShowAddNote] = useState(false);
  const [newNoteBody, setNewNoteBody] = useState("");
  const [pendingLinkedText, setPendingLinkedText] = useState("");
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);

  useEffect(() => {
    if (!pageContent) return;
    setTitle(pageContent.title);
    contentRef.current = pageContent.content;
    lastSavedRef.current = { title: pageContent.title, content: pageContent.content };
  }, [pageContent?.id, pageContent?.title, pageContent?.content]); // eslint-disable-line react-hooks/exhaustive-deps

  const scheduleSave = useCallback(() => {
    if (!pageContent) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      const current = { title, content: contentRef.current };
      const last = lastSavedRef.current;
      if (last && current.title === last.title && current.content === last.content) return;
      if (current.title.trim().length === 0) return;
      lastSavedRef.current = current;
      void onUpdateNote({ noteId: pageContent.id, title: current.title, content: current.content });
    }, 800);
  }, [title, pageContent, onUpdateNote]);

  useEffect(() => {
    scheduleSave();
    return () => { if (saveTimerRef.current) clearTimeout(saveTimerRef.current); };
  }, [title, scheduleSave]);

  useEffect(() => {
    return () => { if (saveTimerRef.current) clearTimeout(saveTimerRef.current); };
  }, []);

  const handleContentChange = useCallback((markdown: string) => {
    contentRef.current = markdown;
    scheduleSave();
  }, [scheduleSave]);

  const handleEditorReady = useCallback((handle: BlockEditorHandle) => {
    editorHandleRef.current = handle;
  }, []);

  // ── Floating "Annotate" button clicked in editor ──
  const handleAnnotateSelection = useCallback((text: string) => {
    setPendingLinkedText(text);
    setNewNoteBody("");
    setShowAddNote(true);
  }, []);

  // ── "Add note" button in sidebar → general note (no linked text) ──
  function handleStartGeneralNote() {
    setPendingLinkedText("");
    setNewNoteBody("");
    setShowAddNote(true);
  }

  async function handleSaveNote() {
    const body = newNoteBody.trim();
    if (!body && !pendingLinkedText) return;
    const content = encodeLinkedContent(pendingLinkedText, body);
    const autoTitle = pendingLinkedText
      ? `Note: ${pendingLinkedText.slice(0, 40)}`
      : body.slice(0, 40);
    await onCreateNote({ title: autoTitle, content });
    setNewNoteBody("");
    setPendingLinkedText("");
    setShowAddNote(false);
  }

  function handleClickLinked(linkedText: string, noteId: string) {
    setActiveNoteId(noteId);
    editorHandleRef.current?.focusTextInEditor(linkedText);
    setTimeout(() => setActiveNoteId(null), 3000);
  }

  function startEdit(note: Note) {
    const { body } = decodeLinkedContent(note.content);
    setEditingNoteId(note.id);
    setEditDraft(body);
  }

  function saveEdit() {
    if (!editingNoteId) return;
    const original = sideNotes.find((n) => n.id === editingNoteId);
    const { linkedText } = decodeLinkedContent(original?.content || "");
    const content = encodeLinkedContent(linkedText, editDraft);
    const autoTitle = linkedText
      ? `Note: ${linkedText.slice(0, 40)}`
      : editDraft.slice(0, 40);
    void onUpdateNote({ noteId: editingNoteId, title: autoTitle, content });
    setEditingNoteId(null);
  }

  const handleCreatePageContent = async () => {
    await onCreateNote({ title: "Untitled", content: "" });
  };

  // Table of Contents — extract headings from markdown
  const headings = useMemo(() => {
    const md = contentRef.current;
    const matches = md.matchAll(/^(#{1,3})\s+(.+)$/gm);
    return Array.from(matches, (m) => ({
      level: m[1].length as 1 | 2 | 3,
      text: m[2],
    }));
  }, [contentRef.current]); // eslint-disable-line react-hooks/exhaustive-deps

  // Word count
  const wordCount = useMemo(() => {
    const md = contentRef.current.trim();
    return md ? md.split(/\s+/).length : 0;
  }, [contentRef.current]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!pageContent) {
    return (
      <section className="document-page-root">
        <div className="empty-state-enhanced">
          <div className="empty-state-icon">
            <FileText size={24} strokeWidth={1.5} />
          </div>
          <h3>Start writing</h3>
          <p>{emptyMessage}</p>
          <button className="button empty-state-action" disabled={isSaving} onClick={handleCreatePageContent} type="button">
            <Plus size={14} />
            New document
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="document-page-root">
      {/* Editor */}
      <div className="doc-editor-main">
        <div className="doc-editor-canvas">
          <input
            className="document-title-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Untitled"
            type="text"
          />
          <div className="doc-block-editor">
            <BlockEditor
              key={pageContent.id}
              initialContent={pageContent.content}
              onChange={handleContentChange}
              onEditorReady={handleEditorReady}
              onAnnotateSelection={handleAnnotateSelection}
            />
          </div>
          <div className="doc-status">
            <span className="doc-wordcount">{wordCount} words</span>
            {isSaving ? (
              <span className="saving-indicator"><span className="saving-dot" /> Saving</span>
            ) : (
              <span className="doc-saved">Saved</span>
            )}
          </div>
        </div>
      </div>

      {/* Right panel: ToC + Annotations */}
      <aside className="note-panel">
        {/* Table of Contents */}
        {headings.length > 0 && (
          <div className="doc-toc">
            <h4 className="doc-toc-title">Contents</h4>
            <nav className="doc-toc-list">
              {headings.map((h, i) => (
                <span key={i} className={`doc-toc-item doc-toc-h${h.level}`}>{h.text}</span>
              ))}
            </nav>
          </div>
        )}

        <div className="note-panel-header">
          <div className="note-panel-title">
            <MessageSquareQuote size={14} />
            <h3>Annotations</h3>
            {sideNotes.length > 0 && (
              <span className="note-panel-count">{sideNotes.length}</span>
            )}
          </div>
          <button className="note-panel-add-btn" onClick={handleStartGeneralNote} type="button">
            <Plus size={14} />
            <span>Add note</span>
          </button>
        </div>

        {/* New note form */}
        {showAddNote && (
          <div className="note-card note-card-editing">
            {pendingLinkedText && (
              <div className="note-card-linked">
                <Link2 size={11} />
                <span className="note-card-linked-text">"{pendingLinkedText}"</span>
              </div>
            )}
            <textarea
              className="note-card-body-input"
              placeholder={pendingLinkedText ? "Add your annotation..." : "Write a note..."}
              value={newNoteBody}
              onChange={(e) => setNewNoteBody(e.target.value)}
              autoFocus
            />
            <div className="note-card-actions">
              <button className="button button-sm" disabled={isSaving || (!newNoteBody.trim() && !pendingLinkedText)} onClick={handleSaveNote} type="button">
                Save
              </button>
              <button className="button is-ghost button-sm" onClick={() => { setShowAddNote(false); setPendingLinkedText(""); }} type="button">
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Notes list */}
        <div className="note-panel-list">
          {sideNotes.length === 0 && !showAddNote && (
            <div className="note-panel-empty">
              <MessageSquareQuote size={20} strokeWidth={1.5} />
              <p>No annotations yet</p>
              <span>Select text in the document to annotate it, or click "Add note" for a general note.</span>
            </div>
          )}

          {sideNotes.map((note) => {
            const { linkedText, body } = decodeLinkedContent(note.content);
            const isActive = activeNoteId === note.id;

            if (editingNoteId === note.id) {
              return (
                <div className="note-card note-card-editing" key={note.id}>
                  {linkedText && (
                    <div className="note-card-linked">
                      <Link2 size={11} />
                      <span className="note-card-linked-text">"{linkedText}"</span>
                    </div>
                  )}
                  <textarea
                    className="note-card-body-input"
                    value={editDraft}
                    onChange={(e) => setEditDraft(e.target.value)}
                    autoFocus
                  />
                  <div className="note-card-actions">
                    <button className="button button-sm" onClick={saveEdit} type="button">Save</button>
                    <button className="button is-ghost button-sm" onClick={() => setEditingNoteId(null)} type="button">Cancel</button>
                  </div>
                </div>
              );
            }

            return (
              <div className={`note-card ${isActive ? "is-active" : ""}`} key={note.id}>
                {linkedText && (
                  <button
                    className="note-card-linked note-card-linked-clickable"
                    onClick={() => handleClickLinked(linkedText, note.id)}
                    type="button"
                  >
                    <Link2 size={11} />
                    <span className="note-card-linked-text">"{linkedText}"</span>
                  </button>
                )}
                <div className="note-card-content">
                  {body.trim() ? (
                    <div className="note-card-body markdown-preview">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{body}</ReactMarkdown>
                    </div>
                  ) : !linkedText ? (
                    <div className="note-card-body-empty">Empty note</div>
                  ) : null}
                  <div className="note-card-btns">
                    <button className="sidebar-icon-btn" onClick={() => startEdit(note)} aria-label="Edit" type="button"><Edit3 size={12} /></button>
                    <button className="sidebar-icon-btn doc-note-delete-btn" onClick={() => onDeleteNote(note.id)} aria-label="Delete" type="button"><Trash2 size={12} /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    </section>
  );
}
