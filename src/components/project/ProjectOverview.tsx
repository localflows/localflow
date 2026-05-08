import type { Priority, Project, ProjectStats } from "@/types";

interface ProjectOverviewProps {
  filters: {
    query: string;
    priority: Priority | "all";
  };
  project: Project | null;
  stats: ProjectStats | null;
  isLoading: boolean;
  onSearchChange: (value: string) => void;
  onPriorityFilterChange: (value: Priority | "all") => void;
}

export function ProjectOverview({
  filters,
  isLoading,
  project,
  stats,
  onPriorityFilterChange,
  onSearchChange,
}: ProjectOverviewProps) {
  if (!project || !stats) {
    return (
      <section className="panel">
        <div className="panel-header">
          <h2>Overview</h2>
        </div>
        <div className="panel-body empty-state">
          {isLoading ? "Loading project overview" : "Create or select a project to begin."}
        </div>
      </section>
    );
  }

  return (
    <section className="stack">
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Overview</h2>
            <p>{project.description}</p>
          </div>
        </div>
        <div className="panel-body">
          <div className="form-grid">
            <div className="field">
              <label htmlFor="board-search">Search project</label>
              <input
                id="board-search"
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder="Cards, notes, and attachment names"
                type="text"
                value={filters.query}
              />
            </div>
            <div className="field">
              <label htmlFor="priority-filter">Priority filter</label>
              <select
                id="priority-filter"
                onChange={(event) =>
                  onPriorityFilterChange(event.target.value as Priority | "all")
                }
                value={filters.priority}
              >
                <option value="all">all</option>
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
                <option value="critical">critical</option>
              </select>
            </div>
          </div>
        </div>
      </div>
      <div className="overview-grid">
        <div className="stat-card">
          <span>Visible cards</span>
          <strong>{stats.cards}</strong>
        </div>
        <div className="stat-card">
          <span>In progress</span>
          <strong>{stats.inProgress}</strong>
        </div>
        <div className="stat-card">
          <span>Done</span>
          <strong>{stats.completed}</strong>
        </div>
        <div className="stat-card">
          <span>Critical</span>
          <strong>{stats.overdue}</strong>
        </div>
      </div>
    </section>
  );
}
