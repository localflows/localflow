import { useMemo } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Clock,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PAGE_EMOJI } from "@/constants/pageKinds";
import type { ActivityEvent, AppView, Card, PageTreeNode, ProjectSnapshot } from "@/types";

interface DashboardProps {
  workspaceName: string;
  pageTree: PageTreeNode[];
  snapshots: ProjectSnapshot[];
  onChangeView: (view: AppView) => void;
  onSelectPage: (pageId: string) => void;
  onNewPage?: () => void;
}

function formatDate() {
  return new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatShortDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Build 7 sparkline bar heights (0-100%) from recent activity */
function buildSparkline(events: ActivityEvent[]): number[] {
  const now = Date.now();
  const bars = Array(7).fill(0);
  for (const e of events) {
    const daysAgo = Math.floor((now - new Date(e.createdAt).getTime()) / 86400000);
    if (daysAgo >= 0 && daysAgo < 7) bars[6 - daysAgo]++;
  }
  const max = Math.max(...bars, 1);
  return bars.map((v) => Math.round((v / max) * 100));
}

export function Dashboard({ workspaceName, pageTree, snapshots, onChangeView, onSelectPage, onNewPage }: DashboardProps) {
  // Aggregate stats from all board snapshots
  const stats = useMemo(() => {
    let total = 0, completed = 0, inProgress = 0, overdue = 0;
    for (const s of snapshots) {
      total += s.stats.cards;
      completed += s.stats.completed;
      inProgress += s.stats.inProgress;
      overdue += s.stats.overdue;
    }
    return { total, completed, inProgress, overdue };
  }, [snapshots]);

  // All activity events
  const allActivity = useMemo(() => {
    const events: ActivityEvent[] = [];
    for (const s of snapshots) events.push(...s.activity);
    return events.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [snapshots]);

  // Upcoming tasks (with due dates, sorted ascending)
  const upcomingTasks = useMemo(() => {
    const tasks: (Card & { pageName: string })[] = [];
    for (const s of snapshots) {
      for (const card of s.cards) {
        if (card.dueDate) tasks.push({ ...card, pageName: s.project.name });
      }
    }
    return tasks
      .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime())
      .slice(0, 6);
  }, [snapshots]);

  const sparkline = buildSparkline(allActivity);
  const completionRate = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

  const recentPages = [...pageTree]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5);

  return (
    <div className="dashboard">
      {/* Header */}
      <div className="dash-header">
        <div>
          <h1 className="dash-title">Overview</h1>
          <p className="dash-subtitle">{workspaceName} &middot; {formatDate()}</p>
        </div>
        {onNewPage && (
          <Button onClick={onNewPage}>
            <Plus size={14} /> New Task
          </Button>
        )}
      </div>

      {/* Stat cards */}
      <div className="dash-stats">
        <StatCard
          label="Total Tasks"
          value={stats.total}
          trend="+12%"
          trendUp
          secondary={`${pageTree.length} pages`}
          sparkline={sparkline}
          color="var(--accent)"
        />
        <StatCard
          label="In Progress"
          value={stats.inProgress}
          trend="+5"
          trendUp
          secondary="active now"
          sparkline={sparkline.map((v) => Math.max(0, v - 20))}
          color="var(--warning)"
        />
        <StatCard
          label="Completed"
          value={stats.completed}
          trend={`${completionRate}%`}
          trendUp
          secondary="completion rate"
          sparkline={sparkline.map((v) => Math.min(100, v + 10))}
          color="var(--success)"
        />
        <StatCard
          label="Overdue"
          value={stats.overdue}
          trend={stats.overdue > 0 ? `-${stats.overdue}` : "0"}
          trendUp={stats.overdue === 0}
          secondary="need attention"
          sparkline={sparkline.map(() => Math.random() * 40)}
          color="var(--danger)"
        />
      </div>

      {/* Progress bar */}
      {stats.total > 0 && (
        <div className="dash-progress">
          <div className="dash-progress-header">
            <span className="dash-progress-label">Project Progress</span>
            <span className="dash-progress-value">{completionRate}%</span>
          </div>
          <div className="dash-progress-bar">
            <div className="dash-progress-fill" style={{ width: `${completionRate}%` }} />
          </div>
        </div>
      )}

      {/* Dual column: Activity + Upcoming */}
      <div className="dash-columns">
        {/* Activity */}
        <div className="dash-section">
          <div className="dash-section-header">
            <h2>Recent Activity</h2>
            <button className="dash-section-link" onClick={() => onChangeView("pages")} type="button">
              View all <ArrowRight size={12} />
            </button>
          </div>
          <div className="dash-activity-list">
            {allActivity.length === 0 && <p className="dash-empty">No activity yet</p>}
            {allActivity.slice(0, 6).map((event) => (
              <div className="dash-activity-item" key={event.id}>
                <div className="dash-activity-dot" />
                <div className="dash-activity-content">
                  <span className="dash-activity-action">
                    {event.action} {event.entityType.replace("_", " ")}
                  </span>
                  <span className="dash-activity-time">{relativeTime(event.createdAt)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Tasks */}
        <div className="dash-section">
          <div className="dash-section-header">
            <h2>Upcoming Tasks</h2>
          </div>
          <div className="dash-upcoming-list">
            {upcomingTasks.length === 0 && <p className="dash-empty">No upcoming tasks</p>}
            {upcomingTasks.map((task) => (
              <div className="dash-upcoming-item" key={task.id}>
                <div className="dash-upcoming-info">
                  <span className="dash-upcoming-title">{task.title}</span>
                  <span className="dash-upcoming-page">{task.pageName}</span>
                </div>
                <div className="dash-upcoming-meta">
                  <span className={`badge is-priority-${task.priority}`}>{task.priority}</span>
                  <span className="dash-upcoming-date">
                    <Calendar size={11} />
                    {formatShortDate(task.dueDate!)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent pages */}
      <div className="dash-section">
        <div className="dash-section-header">
          <h2>Recent Pages</h2>
        </div>
        <div className="dash-recent-list stagger-enter">
          {recentPages.map((page) => (
            <button
              key={page.id}
              className="dash-recent-item"
              onClick={() => { onChangeView("pages"); onSelectPage(page.id); }}
              type="button"
            >
              <span className="dash-recent-emoji">{PAGE_EMOJI[page.pageKind]}</span>
              <span className="dash-recent-name">{page.name}</span>
              <span className="dash-recent-time">
                <Clock size={11} />
                {relativeTime(page.updatedAt)}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Stat card with sparkline */
function StatCard({
  label,
  value,
  trend,
  trendUp,
  secondary,
  sparkline,
  color,
}: {
  label: string;
  value: number;
  trend: string;
  trendUp: boolean;
  secondary: string;
  sparkline: number[];
  color: string;
}) {
  return (
    <div className="dash-stat-card">
      <div className="dash-stat-top">
        <span className="dash-stat-label">{label}</span>
        <span className={`dash-stat-trend ${trendUp ? "is-up" : "is-down"}`}>
          {trendUp ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
          {trend}
        </span>
      </div>
      <div className="dash-stat-row">
        <span className="dash-stat-value">{value.toLocaleString()}</span>
        <div className="dash-sparkline">
          {sparkline.map((h, i) => (
            <div key={i} className="dash-sparkline-bar" style={{ height: `${Math.max(h, 4)}%`, background: color }} />
          ))}
        </div>
      </div>
      <span className="dash-stat-secondary">{secondary}</span>
    </div>
  );
}
