import type { Project } from "@/types";

interface ProjectListProps {
  currentProjectId: string | null;
  projects: Project[];
  onSelectProject: (projectId: string) => void;
}

export function ProjectList({
  currentProjectId,
  projects,
  onSelectProject,
}: ProjectListProps) {
  return (
    <div className="sidebar-section">
      <p className="sidebar-title">Projects</p>
      {projects.map((project) => (
        <button
          key={project.id}
          className={`sidebar-item ${currentProjectId === project.id ? "is-active" : ""}`}
          onClick={() => onSelectProject(project.id)}
          type="button"
        >
          <span>
            <strong>{project.name}</strong>
            <span className="sidebar-item-meta">{project.description}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
