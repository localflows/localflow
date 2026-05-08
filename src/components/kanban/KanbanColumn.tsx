import { useRef, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { KanbanCard } from "@/components/kanban/KanbanCard";
import type { Card, Column, CreateCardInput } from "@/types";

interface KanbanColumnProps {
  column: Column;
  cards: Card[];
  projectId: string | null;
  selectedCardId: string | null;
  isDragOver?: boolean;
  onSelectCard: (cardId: string) => void;
  onCreateCard: (input: CreateCardInput) => void | Promise<void>;
  onRename?: (name: string) => void | Promise<void>;
  onDelete?: () => void | Promise<void>;
}

export function KanbanColumn({
  cards,
  column,
  onCreateCard,
  onSelectCard,
  projectId,
  selectedCardId,
  isDragOver = false,
  onRename,
  onDelete,
}: KanbanColumnProps) {
  const [title, setTitle] = useState("");
  const [showComposer, setShowComposer] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(column.name);
  const [showMenu, setShowMenu] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const { setNodeRef } = useDroppable({ id: column.id });

  function handleSubmit() {
    if (!projectId || !title.trim()) return;
    void onCreateCard({
      projectId,
      columnId: column.id,
      title: title.trim(),
      description: "",
      priority: "medium",
      dueDate: null,
    });
    setTitle("");
    inputRef.current?.focus();
  }

  return (
    <section
      ref={setNodeRef}
      className={`kanban-column ${isDragOver ? "is-drag-over" : ""}`}
    >
      <div className="kanban-column-header">
        <div className="kanban-column-title-row">
          <span className="kanban-column-dot" />
          {isRenaming ? (
            <input
              className="kanban-column-rename-input"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && renameValue.trim() && onRename) {
                  void onRename(renameValue.trim());
                  setIsRenaming(false);
                }
                if (e.key === "Escape") { setIsRenaming(false); setRenameValue(column.name); }
              }}
              onBlur={() => { if (renameValue.trim() && onRename && renameValue !== column.name) void onRename(renameValue.trim()); setIsRenaming(false); }}
              autoFocus
            />
          ) : (
            <h3
              className="kanban-column-title"
              onDoubleClick={() => { if (onRename) { setRenameValue(column.name); setIsRenaming(true); } }}
              title={onRename ? "Double-click to rename" : undefined}
            >
              {column.name}
            </h3>
          )}
          <span className="kanban-column-count">{cards.length}</span>
        </div>
        <div className="kanban-column-actions">
          <button
            className="kanban-column-add-btn"
            onClick={() => { setShowComposer(true); setTimeout(() => inputRef.current?.focus(), 50); }}
            type="button"
            aria-label={`Add card to ${column.name}`}
          >
            <Plus size={14} />
          </button>
          {(onRename || onDelete) && (
            <button
              className="kanban-column-add-btn"
              onClick={() => setShowMenu(!showMenu)}
              type="button"
              aria-label="Column options"
            >
              <MoreHorizontal size={14} />
            </button>
          )}
        </div>
        {showMenu && (
          <div className="kanban-column-menu">
            {onRename && (
              <button onClick={() => { setRenameValue(column.name); setIsRenaming(true); setShowMenu(false); }} type="button">
                Rename
              </button>
            )}
            {onDelete && (
              <button className="kanban-column-menu-danger" onClick={() => { void onDelete(); setShowMenu(false); }} type="button">
                <Trash2 size={12} /> Delete column
              </button>
            )}
          </div>
        )}
      </div>

      <div className="kanban-column-body">
        {cards.map((card) => (
          <KanbanCard
            card={card}
            isSelected={selectedCardId === card.id}
            key={card.id}
            onSelect={onSelectCard}
          />
        ))}

        {cards.length === 0 && !showComposer && (
          <div className="kanban-column-empty">
            <span>No tasks</span>
            <button
              className="kanban-column-empty-btn"
              onClick={() => {
                setShowComposer(true);
                setTimeout(() => inputRef.current?.focus(), 50);
              }}
              type="button"
            >
              <Plus size={12} />
              Add a task
            </button>
          </div>
        )}

        {showComposer && (
          <div className="kanban-composer">
            <input
              ref={inputRef}
              className="kanban-composer-input"
              onChange={(event) => setTitle(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") handleSubmit();
                if (event.key === "Escape") { setShowComposer(false); setTitle(""); }
              }}
              placeholder="Task title..."
              type="text"
              value={title}
            />
            <div className="kanban-composer-actions">
              <Button size="sm" disabled={!projectId || !title.trim()} onClick={handleSubmit}>
                Add
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setShowComposer(false); setTitle(""); }}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
