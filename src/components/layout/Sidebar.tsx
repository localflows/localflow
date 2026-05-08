import { useCallback, useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Columns3,
  Moon,
  Sun,
  FileText,
  FolderOpen,
  History,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  Zap,
} from "lucide-react";
import { FocusTrap } from "@/components/ui/FocusTrap";
import { TemplatePicker } from "@/components/workspace/TemplatePicker";
import type {
  AppSettings,
  AppView,
  CreateProjectInput,
  PageTreeNode,
  Template,
  ThemeMode,
  WorkspaceSummary,
} from "@/types";

interface SidebarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  currentWorkspaceId: string | null;
  workspaces: WorkspaceSummary[];
  pageTree: PageTreeNode[];
  templates: Template[];
  currentPageId: string | null;
  appSettings: AppSettings | null;
  onSelectWorkspace: (path?: string) => void;
  onSelectPage: (pageId: string) => void;
  onCreatePage: (input: CreateProjectInput) => void | Promise<void>;
  onDeletePage: (pageId: string) => void | Promise<void>;
  onDuplicatePage: (pageId: string) => void | Promise<void>;
  onToggleCollapse: (pageId: string, collapsed: boolean) => void | Promise<void>;
  onChangeTheme: (theme: ThemeMode) => void | Promise<void>;
  onNewWorkspace?: () => void;
}



const NAV_ITEMS: { view: AppView; icon: typeof FileText; label: string }[] = [
  { view: "home", icon: LayoutDashboard, label: "Overview" },
  { view: "links", icon: Search, label: "Search" },
];

export function Sidebar({
  activeView,
  onChangeView,
  currentWorkspaceId,
  workspaces,
  pageTree,
  templates,
  currentPageId,
  appSettings,
  onSelectWorkspace,
  onSelectPage,
  onCreatePage,
  onDeletePage,
  onChangeTheme,
  onNewWorkspace,
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [showWorkspacePicker, setShowWorkspacePicker] = useState(false);
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [createParentId, setCreateParentId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const pageKind = pageTree.find((p) => p.id === currentPageId)?.pageKind ?? null;
  const [searchQuery, setSearchQuery] = useState("");

  const currentWorkspace = workspaces.find((w) => w.id === currentWorkspaceId);

  const handleCreatePage = useCallback(
    (input: CreateProjectInput) => {
      void onCreatePage(input);
      setShowTemplatePicker(false);
      setCreateParentId(null);
    },
    [onCreatePage],
  );

  useEffect(() => {
    if (!showWorkspacePicker) return;
    const clickHandler = () => setShowWorkspacePicker(false);
    const keyHandler = (e: KeyboardEvent) => { if (e.key === "Escape") setShowWorkspacePicker(false); };
    document.addEventListener("click", clickHandler);
    document.addEventListener("keydown", keyHandler);
    return () => {
      document.removeEventListener("click", clickHandler);
      document.removeEventListener("keydown", keyHandler);
    };
  }, [showWorkspacePicker]);

  return (
    <aside className={`sidebar ${collapsed ? "is-collapsed" : ""}`} role="navigation" aria-label="Sidebar">
      {/* Logo — just brand, not clickable for workspace */}
      <div className="sb-header">
        <div className="sb-brand">
          <span className="sb-logo" aria-hidden="true"><Zap size={16} /></span>
          <span className="sb-brand-name">LocalFlow</span>
        </div>
      </div>

      {/* Workspace switcher — separate from logo */}
      <div className="sb-workspace" onClick={(e) => e.stopPropagation()}>
        <button
          className="sb-workspace-btn"
          onClick={() => setShowWorkspacePicker(!showWorkspacePicker)}
          type="button"
          aria-expanded={showWorkspacePicker}
        >
          <FolderOpen size={14} />
          <span className="sb-workspace-name">{currentWorkspace?.name ?? "Select workspace"}</span>
          <ChevronDown size={12} className="sb-chevron" />
        </button>

        {showWorkspacePicker && (
          <div className="workspace-dropdown" role="listbox">
            <div className="workspace-dropdown-label">Workspaces</div>
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                className={`workspace-dropdown-item ${ws.id === currentWorkspaceId ? "is-active" : ""}`}
                onClick={() => {
                  void onSelectWorkspace(ws.path);
                  setShowWorkspacePicker(false);
                }}
                type="button"
                role="option"
                aria-selected={ws.id === currentWorkspaceId}
              >
                <FolderOpen size={14} />
                <span className="workspace-dropdown-name">{ws.name}</span>
              </button>
            ))}
            <div className="workspace-dropdown-divider" />
            <button
              className="workspace-dropdown-item workspace-dropdown-new"
              onClick={() => {
                setShowWorkspacePicker(false);
                onNewWorkspace?.();
              }}
              type="button"
            >
              <Plus size={14} />
              <span>New Workspace</span>
            </button>
          </div>
        )}
      </div>

      {/* Search */}
      <div className="sb-search-wrap">
        <div className="sidebar-search">
          <Search size={14} className="sidebar-search-icon" />
          <input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search"
          />
        </div>
      </div>

      {/* Navigation */}
      <nav className="sb-nav" aria-label="Main navigation">
        <span className="sb-nav-label">WORKSPACE</span>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.view}
              className={`sidebar-nav-item ${activeView === item.view ? "is-active" : ""}`}
              onClick={() => onChangeView(item.view)}
              type="button"
              aria-current={activeView === item.view ? "page" : undefined}
            >
              <Icon size={18} strokeWidth={1.5} />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          className={`sidebar-nav-item ${activeView === "pages" && pageKind === "board" ? "is-active" : ""}`}
          onClick={() => { if (pageTree[0]) { onSelectPage(pageTree.find(p => p.pageKind === "board")?.id ?? pageTree[0].id); onChangeView("pages"); } }}
          type="button"
        >
          <Columns3 size={18} strokeWidth={1.5} />
          <span>Board</span>
        </button>
        <button
          className={`sidebar-nav-item ${activeView === "pages" && pageKind === "document" ? "is-active" : ""}`}
          onClick={() => { if (pageTree[0]) { onSelectPage(pageTree.find(p => p.pageKind === "document")?.id ?? pageTree[0].id); onChangeView("pages"); } }}
          type="button"
        >
          <FileText size={18} strokeWidth={1.5} />
          <span>Documents</span>
        </button>
        <button
          className={`sidebar-nav-item ${activeView === "activity" ? "is-active" : ""}`}
          onClick={() => onChangeView("activity" as AppView)}
          type="button"
        >
          <History size={18} strokeWidth={1.5} />
          <span>History</span>
        </button>
      </nav>

      {/* Spacer */}
      <div style={{ flex: 1 }} />
      {/* Bottom: Settings + User */}
      <div className="sb-bottom">
        <button
          className={`sidebar-nav-item ${activeView === "settings" ? "is-active" : ""}`}
          onClick={() => onChangeView("settings")}
          type="button"
        >
          <Settings size={18} strokeWidth={1.5} />
          <span>Settings</span>
        </button>
        <div className="sb-user">
          <div className="sb-avatar">
            <span>{(currentWorkspace?.name ?? "U")[0].toUpperCase()}</span>
          </div>
          <span className="sb-user-name">
            {currentWorkspace?.name ?? "User"}
          </span>
          <button
            className="sidebar-icon-btn"
            onClick={() => onChangeTheme(appSettings?.theme === "dark" ? "light" : "dark")}
            type="button"
            aria-label="Toggle theme"
          >
            {appSettings?.theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <button
            className="sidebar-collapse-btn"
            onClick={() => setCollapsed(!collapsed)}
            type="button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronsRight size={14} /> : <ChevronsLeft size={14} />}
          </button>
        </div>
      </div>

      {/* Delete confirmation */}
      {deleteConfirmId && (
        <div className="delete-overlay" onClick={() => setDeleteConfirmId(null)} role="dialog" aria-modal="true">
          <FocusTrap onEscape={() => setDeleteConfirmId(null)}>
          <div className="delete-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="delete-dialog-header">
              <h3>Delete page?</h3>
            </div>
            <div className="delete-dialog-body">
              <p>
                <strong>{pageTree.find((n) => n.id === deleteConfirmId)?.name}</strong> and all of
                its contents will be permanently deleted.
              </p>
            </div>
            <div className="delete-dialog-actions">
              <button className="button is-secondary" onClick={() => setDeleteConfirmId(null)} type="button">
                Cancel
              </button>
              <button
                className="button is-danger"
                onClick={() => {
                  void onDeletePage(deleteConfirmId);
                  setDeleteConfirmId(null);
                }}
                type="button"
              >
                Delete
              </button>
            </div>
          </div>
          </FocusTrap>
        </div>
      )}

      {/* Template picker */}
      {showTemplatePicker && (
        <TemplatePicker
          onClose={() => { setShowTemplatePicker(false); setCreateParentId(null); }}
          onCreate={handleCreatePage}
          parentId={createParentId}
          templates={templates}
        />
      )}
    </aside>
  );
}
