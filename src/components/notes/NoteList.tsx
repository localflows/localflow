import type { Note } from "@/types";

interface NoteListProps {
  notes: Note[];
  isLoading: boolean;
}

export function NoteList({ isLoading, notes }: NoteListProps) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Notes</h2>
          <p>Project and card-linked notes from the workspace database.</p>
        </div>
      </div>
      <div className="panel-body">
        {isLoading ? (
          <div className="empty-state">Loading notes</div>
        ) : (
          <div className="item-list">
            {notes.map((note) => (
              <article className="note-item" key={note.id}>
                <h3>{note.title}</h3>
                <p>{note.content}</p>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
