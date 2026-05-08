import { GitBranch } from "lucide-react";

export function GraphView() {
  return (
    <div className="graph-view">
      <div className="graph-view-placeholder">
        <GitBranch size={48} style={{ color: "var(--text-muted)" }} />
        <h2>Knowledge Graph</h2>
        <p style={{ color: "var(--text-secondary)" }}>
          Visualize connections between your pages, boards, and notes.
        </p>
        <span className="graph-view-badge">Coming Soon</span>
      </div>
    </div>
  );
}
