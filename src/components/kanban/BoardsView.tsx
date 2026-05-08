import { useMemo, useState } from "react";
import { KanbanSquare } from "lucide-react";
import type { PageTreeNode } from "@/types";

interface BoardsViewProps {
  pageTree: PageTreeNode[];
  currentPageId: string | null;
  onSelectPage: (pageId: string) => void;
  children: React.ReactNode;
}

export function BoardsView({ pageTree, currentPageId, onSelectPage, children }: BoardsViewProps) {
  const boardPages = useMemo(
    () => pageTree.filter((p) => p.pageKind === "board"),
    [pageTree],
  );

  const [selectedBoardId, setSelectedBoardId] = useState<string | null>(
    currentPageId && boardPages.some((p) => p.id === currentPageId) ? currentPageId : boardPages[0]?.id ?? null,
  );

  const handleSelectBoard = (id: string) => {
    setSelectedBoardId(id);
    onSelectPage(id);
  };

  return (
    <div className="boards-view">
      <div className="boards-view-header">
        <h1>Boards</h1>
        <p className="boards-view-subtitle">{boardPages.length} board{boardPages.length !== 1 ? "s" : ""}</p>
      </div>

      {boardPages.length === 0 ? (
        <div className="empty-state">No board pages yet. Create a board-type page to get started.</div>
      ) : (
        <>
          <div className="boards-view-selector">
            {boardPages.map((page) => (
              <button
                key={page.id}
                className={`boards-view-tab ${selectedBoardId === page.id ? "is-active" : ""}`}
                onClick={() => handleSelectBoard(page.id)}
                type="button"
              >
                <KanbanSquare size={14} />
                <span>{page.name}</span>
              </button>
            ))}
          </div>

          <div className="boards-view-content">
            {children}
          </div>
        </>
      )}
    </div>
  );
}
