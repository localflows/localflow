import { useCallback, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import { Filter, LayoutGrid, List, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { KanbanColumn } from "@/components/kanban/KanbanColumn";
import { KanbanCard } from "@/components/kanban/KanbanCard";
import type { Card, Column, CreateCardInput, MoveCardInput } from "@/types";

interface KanbanBoardProps {
  columns: Column[];
  cards: Card[];
  isLoading: boolean;
  projectId: string | null;
  selectedCardId: string | null;
  onSelectCard: (cardId: string) => void;
  onCreateCard: (input: CreateCardInput) => void | Promise<void>;
  onMoveCard: (input: MoveCardInput) => void | Promise<void>;
  onAddColumn?: (name: string) => void | Promise<void>;
  onRenameColumn?: (columnId: string, name: string) => void | Promise<void>;
  onDeleteColumn?: (columnId: string) => void | Promise<void>;
}

function BoardSkeleton() {
  return (
    <div className="kanban" aria-busy="true" aria-label="Loading board">
      {[1, 2, 3].map((i) => (
        <div className="kanban-column" key={i}>
          <div className="kanban-column-header">
            <div className="skeleton" style={{ width: 80, height: 12, borderRadius: 4 }} />
            <div className="skeleton" style={{ width: 20, height: 16, borderRadius: 10 }} />
          </div>
          <div className="kanban-column-body">
            {Array.from({ length: i === 1 ? 3 : 2 }, (_, j) => (
              <div className="skeleton skeleton-card" key={j} style={{ height: i === 2 && j === 0 ? 100 : 72 }} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function KanbanBoard({
  cards,
  columns,
  isLoading,
  onCreateCard,
  onMoveCard,
  onSelectCard,
  projectId,
  selectedCardId,
  onAddColumn,
  onRenameColumn,
  onDeleteColumn,
}: KanbanBoardProps) {
  const [activeCard, setActiveCard] = useState<Card | null>(null);
  const [overColumnId, setOverColumnId] = useState<string | null>(null);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickAddTitle, setQuickAddTitle] = useState("");
  const [showAddColumn, setShowAddColumn] = useState(false);
  const [newColumnName, setNewColumnName] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const card = cards.find((c) => c.id === event.active.id);
    if (card) setActiveCard(card);
  }, [cards]);

  const handleDragOver = useCallback((event: DragOverEvent) => {
    const overId = event.over?.id;
    if (!overId) { setOverColumnId(null); return; }

    // Check if hovering over a column directly
    const column = columns.find((c) => c.id === overId);
    if (column) { setOverColumnId(column.id); return; }

    // Check if hovering over a card — find its column
    const overCard = cards.find((c) => c.id === overId);
    if (overCard) { setOverColumnId(overCard.columnId); return; }

    setOverColumnId(null);
  }, [columns, cards]);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    setActiveCard(null);
    setOverColumnId(null);

    if (!over || !projectId) return;

    const cardId = active.id as string;
    const card = cards.find((c) => c.id === cardId);
    if (!card) return;

    // Determine target column
    let targetColumnId: string | null = null;

    // Dropped on a column
    const column = columns.find((c) => c.id === over.id);
    if (column) { targetColumnId = column.id; }

    // Dropped on a card — move to that card's column
    if (!targetColumnId) {
      const overCard = cards.find((c) => c.id === over.id);
      if (overCard) { targetColumnId = overCard.columnId; }
    }

    if (targetColumnId && targetColumnId !== card.columnId) {
      void onMoveCard({ projectId, cardId, columnId: targetColumnId });
    }
  }, [cards, columns, projectId, onMoveCard]);

  if (isLoading) {
    return <BoardSkeleton />;
  }

  const totalCards = cards.length;

  return (
    <div className="kanban-wrapper">
      <div className="kanban-toolbar">
        <span className="kanban-toolbar-stat">
          {totalCards} {totalCards === 1 ? "task" : "tasks"}
        </span>
        <div className="kanban-toolbar-right">
          <button className="kanban-toolbar-btn" type="button" title="Filter">
            <Filter size={14} /> Filter
          </button>
          <div className="kanban-view-toggle">
            <button className="kanban-view-btn is-active" type="button" title="Board view">
              <LayoutGrid size={14} />
            </button>
            <button className="kanban-view-btn" type="button" title="List view (coming soon)" disabled>
              <List size={14} />
            </button>
          </div>
          <Button size="sm" onClick={() => setShowQuickAdd(!showQuickAdd)}>
            <Plus size={14} /> New Task
          </Button>
        </div>
      </div>

      {/* Quick add bar */}
      {showQuickAdd && (
        <div className="kanban-quick-add">
          <input
            className="kanban-quick-add-input"
            placeholder="Task title... (Enter to add)"
            value={quickAddTitle}
            onChange={(e) => setQuickAddTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && quickAddTitle.trim() && projectId) {
                const firstCol = columns.slice().sort((a, b) => a.position - b.position)[0];
                if (firstCol) {
                  void onCreateCard({ projectId, columnId: firstCol.id, title: quickAddTitle.trim(), description: "", priority: "medium", dueDate: null });
                  setQuickAddTitle("");
                }
              }
              if (e.key === "Escape") { setShowQuickAdd(false); setQuickAddTitle(""); }
            }}
            autoFocus
          />
          <span className="kanban-quick-add-hint">Added to {columns.slice().sort((a, b) => a.position - b.position)[0]?.name ?? "first column"}</span>
        </div>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="kanban">
          {columns
            .slice()
            .sort((left, right) => left.position - right.position)
            .map((column) => {
              const columnCards = cards
                .filter((card) => card.columnId === column.id)
                .sort((left, right) => left.position - right.position);

              return (
                <KanbanColumn
                  cards={columnCards}
                  column={column}
                  key={column.id}
                  onCreateCard={onCreateCard}
                  onSelectCard={onSelectCard}
                  projectId={projectId}
                  selectedCardId={selectedCardId}
                  isDragOver={overColumnId === column.id}
                  onRename={onRenameColumn ? (name) => onRenameColumn(column.id, name) : undefined}
                  onDelete={onDeleteColumn && columns.length > 1 ? () => onDeleteColumn(column.id) : undefined}
                />
              );
            })}

          {/* Add column */}
          {onAddColumn && (
            showAddColumn ? (
              <div className="kanban-add-column">
                <input
                  className="kanban-add-column-input"
                  placeholder="Column name..."
                  value={newColumnName}
                  onChange={(e) => setNewColumnName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newColumnName.trim()) {
                      void onAddColumn(newColumnName.trim());
                      setNewColumnName("");
                      setShowAddColumn(false);
                    }
                    if (e.key === "Escape") { setShowAddColumn(false); setNewColumnName(""); }
                  }}
                  autoFocus
                />
                <Button size="sm" onClick={() => { if (newColumnName.trim()) { void onAddColumn(newColumnName.trim()); setNewColumnName(""); setShowAddColumn(false); } }}>Add</Button>
                <Button size="sm" variant="ghost" onClick={() => { setShowAddColumn(false); setNewColumnName(""); }}>Cancel</Button>
              </div>
            ) : (
              <button className="kanban-add-column-btn" onClick={() => setShowAddColumn(true)} type="button">
                <Plus size={14} /> Add column
              </button>
            )
          )}
        </div>

        {/* Drag preview overlay */}
        <DragOverlay dropAnimation={null}>
          {activeCard && (
            <div className="kanban-card-drag-preview">
              <KanbanCard card={activeCard} isSelected={false} onSelect={() => {}} />
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
