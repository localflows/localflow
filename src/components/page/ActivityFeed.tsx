import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FileText,
  KanbanSquare,
  Plus,
  Trash2,
  Zap,
} from "lucide-react";
import type { AIExecution, ActivityEvent, Card, Note } from "@/types";

const PAGE_SIZE = 15;

interface ActivityFeedProps {
  activity: ActivityEvent[];
  executions: AIExecution[];
  cards: Card[];
  notes: Note[];
}

function relativeTime(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diff = now - then;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

const ACTION_STYLE: Record<string, { icon: typeof Edit3; color: string }> = {
  created: { icon: Plus, color: "var(--accent)" },
  updated: { icon: Edit3, color: "var(--info)" },
  moved: { icon: ArrowRight, color: "var(--warning)" },
  completed: { icon: CheckCircle2, color: "var(--accent)" },
  deleted: { icon: Trash2, color: "var(--danger)" },
};

/** Build a human-readable description of what happened */
function describeEvent(
  event: ActivityEvent,
  cards: Card[],
  notes: Note[],
): { subject: string; description: string } {
  const d = event.details as Record<string, unknown> | null;

  // Resolve the entity name
  let entityName = "";
  if (event.entityType === "card") {
    entityName = cards.find((c) => c.id === event.entityId)?.title ?? event.entityId;
  } else if (event.entityType === "note") {
    entityName = notes.find((n) => n.id === event.entityId)?.title ?? event.entityId;
  } else {
    entityName = event.entityType.replace("_", " ");
  }

  // Build description from action + details
  switch (event.action) {
    case "created":
      return {
        subject: entityName,
        description: `Created new ${event.entityType.replace("_", " ")}`,
      };

    case "deleted":
      return {
        subject: entityName,
        description: `Deleted ${event.entityType.replace("_", " ")}`,
      };

    case "moved":
      if (d?.from && d?.to) {
        return {
          subject: entityName,
          description: `Moved from ${formatColumnName(String(d.from))} to ${formatColumnName(String(d.to))}`,
        };
      }
      return { subject: entityName, description: "Moved" };

    case "completed":
      if (d?.column) {
        return {
          subject: entityName,
          description: `Marked as done in ${formatColumnName(String(d.column))}`,
        };
      }
      return { subject: entityName, description: "Completed" };

    case "updated": {
      if (d?.field === "checklist" && d?.item) {
        const status = d.completed ? "completed" : "unchecked";
        return {
          subject: entityName,
          description: `Checklist item ${status}: "${d.item}"`,
        };
      }
      if (d?.field === "priority" && d?.from && d?.to) {
        return {
          subject: entityName,
          description: `Priority changed from ${d.from} to ${d.to}`,
        };
      }
      if (d?.field === "title" && d?.to) {
        return {
          subject: entityName,
          description: `Renamed to "${d.to}"`,
        };
      }
      if (d?.field) {
        return {
          subject: entityName,
          description: `Updated ${String(d.field).replace("_", " ")}`,
        };
      }
      return { subject: entityName, description: "Updated" };
    }

    default:
      return {
        subject: entityName,
        description: `${event.action} ${event.entityType.replace("_", " ")}`,
      };
  }
}

function formatColumnName(name: string): string {
  return name
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function ActivityFeed({ activity, executions, cards, notes }: ActivityFeedProps) {
  const [page, setPage] = useState(0);

  const allItems = useMemo(() => [
    ...activity.map((event) => {
      const { subject, description } = describeEvent(event, cards, notes);
      return {
        id: `activity-${event.id}`,
        time: event.createdAt,
        action: event.action,
        entityType: event.entityType,
        subject,
        description,
        kind: "activity" as const,
      };
    }),
    ...executions.map((execution) => ({
      id: `execution-${execution.id}`,
      time: execution.executedAt ?? execution.createdAt,
      action: execution.exitStatus === 0 ? "completed" : "created",
      entityType: "ai_execution" as const,
      subject: execution.actionType.replace(/_/g, " "),
      description: `${execution.provider.replace("_", " ")} — ${execution.dryRun ? "dry run" : "executed"}`,
      kind: "execution" as const,
    })),
  ].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()), [activity, executions, cards, notes]);

  const totalPages = Math.max(1, Math.ceil(allItems.length / PAGE_SIZE));
  const pageItems = allItems.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  // Group current page items by date
  const grouped = new Map<string, typeof pageItems>();
  for (const item of pageItems) {
    const dateKey = new Date(item.time).toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
    if (!grouped.has(dateKey)) grouped.set(dateKey, []);
    grouped.get(dateKey)!.push(item);
  }

  return (
    <div className="activity-feed">
      <div className="activity-feed-header">
        <h2>Activity</h2>
        <span className="activity-feed-count">{allItems.length}</span>
      </div>

      {allItems.length === 0 && (
        <div className="activity-feed-empty">
          <FileText size={20} strokeWidth={1.5} />
          <p>No activity yet</p>
          <span>Changes to tasks, notes, and documents will appear here.</span>
        </div>
      )}

      <div className="activity-feed-body">
        {[...grouped.entries()].map(([dateLabel, dateItems]) => (
          <div className="activity-feed-group" key={dateLabel}>
            <div className="activity-feed-date">{dateLabel}</div>
            <div className="activity-feed-timeline">
              {dateItems.map((item) => {
                const style = ACTION_STYLE[item.action] ?? ACTION_STYLE.updated;
                const Icon = item.kind === "execution" ? Zap : style.icon;
                const EntityIcon = item.entityType === "card" ? KanbanSquare
                  : item.entityType === "note" ? FileText
                  : item.kind === "execution" ? Zap
                  : Edit3;

                return (
                  <div className="activity-feed-item" key={item.id}>
                    <div className="activity-feed-dot" style={{ background: style.color }} />
                    <div className="activity-feed-item-content">
                      <div className="activity-feed-item-row">
                        <span className="activity-feed-icon" style={{ color: style.color }}>
                          <Icon size={13} />
                        </span>
                        <span className="activity-feed-subject">
                          <EntityIcon size={12} className="meta-icon" />
                          {item.subject}
                        </span>
                      </div>
                      <p className="activity-feed-desc">{item.description}</p>
                    </div>
                    <span className="activity-feed-time">{relativeTime(item.time)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="activity-feed-pagination">
          <button
            className="activity-feed-page-btn"
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
            type="button"
            aria-label="Previous page"
          >
            <ChevronLeft size={14} />
          </button>
          <span className="activity-feed-page-info">
            {page + 1} of {totalPages}
          </span>
          <button
            className="activity-feed-page-btn"
            disabled={page >= totalPages - 1}
            onClick={() => setPage((p) => p + 1)}
            type="button"
            aria-label="Next page"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
