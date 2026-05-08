import { useState } from "react";
import type { ActivityEvent } from "@/types";

interface ActivityTimelineProps {
  activity: ActivityEvent[];
}

type ActivityFilter = "all" | "created" | "updated" | "deleted" | "moved";

const FILTERS: { id: ActivityFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "created", label: "Created" },
  { id: "updated", label: "Updated" },
  { id: "deleted", label: "Deleted" },
  { id: "moved", label: "Moved" },
];

function formatDayGroup(date: Date): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = today.getTime() - target.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
}

function prettyTime(value: string) {
  return new Date(value).toLocaleString(undefined, { timeStyle: "short" });
}

export function ActivityTimeline({ activity }: ActivityTimelineProps) {
  const [filter, setFilter] = useState<ActivityFilter>("all");

  const filtered = filter === "all"
    ? activity
    : activity.filter((e) => e.action === filter);

  const grouped = filtered.reduce<Record<string, ActivityEvent[]>>((acc, event) => {
    const key = formatDayGroup(new Date(event.createdAt));
    if (!acc[key]) acc[key] = [];
    acc[key].push(event);
    return acc;
  }, {});

  const sortedGroups = Object.entries(grouped);

  return (
    <div className="activity-timeline">
      <div className="activity-timeline-header">
        <h1>Activity</h1>
        <p className="activity-timeline-subtitle">Workspace-wide activity log</p>
      </div>

      <div className="activity-timeline-filters">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            className={`activity-timeline-pill ${filter === f.id ? "is-active" : ""}`}
            onClick={() => setFilter(f.id)}
            type="button"
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="activity-timeline-body">
        {sortedGroups.length === 0 ? (
          <div className="empty-state compact">No activity recorded yet.</div>
        ) : (
          sortedGroups.map(([group, events]) => (
            <div key={group} className="activity-timeline-group">
              <h3 className="activity-timeline-group-label">{group}</h3>
              <div className="activity-timeline-events">
                {events.map((event) => (
                  <div key={event.id} className="activity-timeline-event">
                    <div className="activity-timeline-event-dot" />
                    <div className="activity-timeline-event-content">
                      <span className="activity-timeline-event-action">
                        {event.action} {event.entityType.replace("_", " ")}
                      </span>
                      <span className="activity-timeline-event-time">
                        {prettyTime(event.createdAt)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
