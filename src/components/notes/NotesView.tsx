import { FileText } from "lucide-react";
import type { PageTreeNode } from "@/types";

interface NotesViewProps {
  pageTree: PageTreeNode[];
  onSelectPage: (pageId: string) => void;
  onNavigateToPages: () => void;
}

export function NotesView({ pageTree, onSelectPage, onNavigateToPages }: NotesViewProps) {
  const docPages = pageTree.filter((p) => p.pageKind === "document");

  return (
    <div className="notes-view">
      <div className="notes-view-header">
        <h1>Notes</h1>
        <p className="notes-view-subtitle">{docPages.length} document{docPages.length !== 1 ? "s" : ""}</p>
      </div>

      <div className="notes-view-list">
        {docPages.length === 0 ? (
          <div className="empty-state compact">No document pages yet.</div>
        ) : (
          docPages.map((page) => (
            <button
              key={page.id}
              className="notes-view-item"
              onClick={() => {
                onNavigateToPages();
                onSelectPage(page.id);
              }}
              type="button"
            >
              <FileText size={16} className="notes-view-item-icon" />
              <div className="notes-view-item-info">
                <span className="notes-view-item-name">{page.name}</span>
                <span className="notes-view-item-date">
                  {new Date(page.updatedAt).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
