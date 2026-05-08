import { useDraggable } from "@dnd-kit/core";
import { Calendar, CheckCircle2, GripVertical } from "lucide-react";
import type { Card } from "@/types";

interface KanbanCardProps {
  card: Card;
  isSelected: boolean;
  onSelect: (cardId: string) => void;
}

function formatShortDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function KanbanCard({ card, isSelected, onSelect }: KanbanCardProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: card.id,
  });

  const hasLabels = card.labels.length > 0;
  const hasChecklist = card.checklistItems.length > 0;
  const completedItems = card.checklistItems.filter((item) => item.isCompleted).length;
  const totalItems = card.checklistItems.length;
  const progress = totalItems > 0 ? (completedItems / totalItems) * 100 : 0;

  return (
    <article
      ref={setNodeRef}
      className={`kanban-card ${isSelected ? "is-selected" : ""} ${isDragging ? "is-dragging" : ""}`}
      onClick={() => onSelect(card.id)}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(card.id); } }}
      {...listeners}
      {...attributes}
      role="button"
      tabIndex={0}
    >
      <GripVertical size={14} className="kanban-card-grip" />

      {hasLabels && (
        <div className="kanban-card-labels">
          {card.labels.map((label) => (
            <span
              className="kanban-card-label"
              key={label.id}
              style={{ background: label.color || "var(--surface-strong)" }}
            />
          ))}
        </div>
      )}

      <h3 className="kanban-card-title">{card.title}</h3>

      {card.description && (
        <p className="kanban-card-desc">{card.description}</p>
      )}

      {(card.priority || card.dueDate || hasChecklist) && (
        <div className="kanban-card-meta">
          <span className={`badge is-priority-${card.priority}`}>{card.priority}</span>
          {card.dueDate && (
            <span className="kanban-card-date">
              <Calendar size={11} />
              {formatShortDate(card.dueDate)}
            </span>
          )}
          {hasChecklist && (
            <span className={`kanban-card-checklist ${progress === 100 ? "is-complete" : ""}`}>
              <CheckCircle2 size={11} />
              {completedItems}/{totalItems}
            </span>
          )}
        </div>
      )}

      {hasChecklist && progress > 0 && progress < 100 && (
        <div className="kanban-card-progress">
          <div className="kanban-card-progress-bar" style={{ width: `${progress}%` }} />
        </div>
      )}
    </article>
  );
}
