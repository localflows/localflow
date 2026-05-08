import { ArrowLeft, ChevronRight, Download, FileText, KanbanSquare, Search } from "lucide-react";
import type { AppView, PageKind } from "@/types";

const VIEW_LABELS: Record<AppView, string> = {
  home: "Home",
  pages: "Pages",
  boards: "Boards",
  links: "Search",
  notes: "Notes",
  settings: "Settings",
  activity: "Activity",
  bridge: "Bridge",
};

interface HeaderProps {
  activeView: AppView;
  currentProjectName: string | null;
  pageKind: PageKind | null;
  search: string;
  isLoading?: boolean;
  workspaceName?: string;
  onSearchChange: (value: string) => void;
  onExport?: () => void;
  selectedCardName?: string | null;
  onDeselectCard?: () => void;
}

export function Header({
  activeView,
  currentProjectName,
  onSearchChange,
  onExport,
  pageKind,
  search,
  isLoading,
  selectedCardName,
  onDeselectCard,
}: HeaderProps) {
  const viewLabel = VIEW_LABELS[activeView];
  const showPageTitle = activeView === "pages" && currentProjectName;
  const showSearch = activeView === "pages" && !selectedCardName;
  const isBoard = pageKind === "board";

  const PageIcon = isBoard ? KanbanSquare : FileText;

  return (
    <header className="topbar" role="banner">
      <nav className="topbar-breadcrumb" aria-label="Breadcrumb">
        {selectedCardName && (
          <button className="topbar-back-btn" onClick={onDeselectCard} type="button" aria-label="Back to board">
            <ArrowLeft size={14} />
            Back
          </button>
        )}
        <span className="topbar-breadcrumb-item">{viewLabel}</span>

        {showPageTitle && (
          <>
            <ChevronRight size={12} className="topbar-breadcrumb-sep" aria-hidden="true" />
            {selectedCardName ? (
              // Card selected: make page name clickable to go back to board
              <button className="topbar-breadcrumb-link" onClick={onDeselectCard} type="button">
                <PageIcon size={14} className="topbar-breadcrumb-icon" />
                {currentProjectName}
              </button>
            ) : (
              <span className="topbar-breadcrumb-current">
                <PageIcon size={14} className="topbar-breadcrumb-icon" />
                {currentProjectName}
              </span>
            )}
          </>
        )}

        {selectedCardName && (
          <>
            <ChevronRight size={12} className="topbar-breadcrumb-sep" aria-hidden="true" />
            <span className="topbar-breadcrumb-current">{selectedCardName}</span>
          </>
        )}

        {isLoading && <span className="saving-dot" aria-label="Loading" />}
      </nav>

      <div className="topbar-actions">
        {showSearch && (
          <label className="topbar-search-field" htmlFor="page-filter">
            <Search size={14} aria-hidden="true" />
            <input
              id="page-filter"
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Filter..."
              type="search"
              value={search}
            />
          </label>
        )}
        {onExport && showPageTitle && (
          <button
            className="sidebar-icon-btn"
            onClick={onExport}
            type="button"
            aria-label="Export as markdown"
            title="Export as markdown"
          >
            <Download size={15} />
          </button>
        )}
      </div>
    </header>
  );
}
