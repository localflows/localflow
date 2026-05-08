import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, ChevronsLeft, ChevronsRight, Copy, MoreHorizontal, Plus, Search, Trash2 } from "lucide-react";
import { PAGE_EMOJI } from "@/constants/pageKinds";
import type { PageTreeNode } from "@/types";

interface PageListPanelProps {
  pages: PageTreeNode[];
  currentPageId: string | null;
  filterKind?: "board" | "document" | null;
  onSelectPage: (pageId: string) => void;
  onNewPage: (kind?: "board" | "document") => void;
  onNewChildPage?: (parentId: string, kind?: "board" | "document") => void;
  onDuplicatePage?: (pageId: string) => void;
  onDeletePage?: (pageId: string) => void;
}

interface FlatItem {
  node: PageTreeNode;
  depth: number;
}

function buildFlatList(
  pages: PageTreeNode[],
  parentId: string | null,
  depth: number,
  collapsedSet: Set<string>,
): FlatItem[] {
  const children = pages
    .filter((p) => (p.parentId ?? null) === parentId)
    .sort((a, b) => a.position - b.position);
  const result: FlatItem[] = [];
  for (const child of children) {
    result.push({ node: child, depth });
    if (!collapsedSet.has(child.id)) {
      result.push(...buildFlatList(pages, child.id, depth + 1, collapsedSet));
    }
  }
  return result;
}

export function PageListPanel({
  pages,
  currentPageId,
  filterKind,
  onSelectPage,
  onNewPage,
  onNewChildPage,
  onDuplicatePage,
  onDeletePage,
}: PageListPanelProps) {
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [menuId, setMenuId] = useState<string | null>(null);
  const [panelCollapsed, setPanelCollapsed] = useState(false);

  // Close menu on click outside or Escape
  useEffect(() => {
    if (!menuId) return;
    const handleClick = () => setMenuId(null);
    const handleKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuId(null); };
    document.addEventListener("click", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("click", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [menuId]);

  // Filter by kind first
  const kindFiltered = useMemo(() => {
    if (!filterKind) return pages;
    return pages.filter((p) => p.pageKind === filterKind);
  }, [pages, filterKind]);

  // Build flat tree with depth
  const flatList = useMemo(() => {
    if (search.trim()) {
      // When searching, show flat results (no nesting)
      const q = search.toLowerCase();
      return kindFiltered
        .filter((p) => p.name.toLowerCase().includes(q))
        .map((node) => ({ node, depth: 0 }));
    }
    return buildFlatList(kindFiltered, null, 0, collapsed);
  }, [kindFiltered, search, collapsed]);

  function toggleCollapse(pageId: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(pageId)) next.delete(pageId);
      else next.add(pageId);
      return next;
    });
  }

  const title = filterKind === "board" ? "Boards" : filterKind === "document" ? "Documents" : "Pages";

  if (panelCollapsed) {
    return (
      <div className="page-list-panel is-collapsed">
        <button className="page-list-panel-expand" onClick={() => setPanelCollapsed(false)} type="button" aria-label="Expand panel">
          <ChevronsRight size={14} />
        </button>
      </div>
    );
  }

  return (
    <div className="page-list-panel">
      <div className="page-list-panel-header">
        <h3>{title}</h3>
        <div className="page-list-panel-header-actions">
          <button className="sidebar-icon-btn" onClick={() => onNewPage(filterKind ?? undefined)} type="button" aria-label={`New ${filterKind ?? "page"}`}>
            <Plus size={14} />
          </button>
          <button className="sidebar-icon-btn" onClick={() => setPanelCollapsed(true)} type="button" aria-label="Collapse panel">
            <ChevronsLeft size={14} />
          </button>
        </div>
      </div>

      <div className="page-list-panel-search">
        <Search size={14} />
        <input
          type="text"
          placeholder={`Search ${title.toLowerCase()}...`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="page-list-panel-items">
        {flatList.length === 0 && (
          <div className="page-list-panel-empty">
            {search.trim() ? "No matches" : `No ${title.toLowerCase()} yet`}
          </div>
        )}
        {flatList.map(({ node, depth }) => {
          const hasChildren = kindFiltered.some((p) => p.parentId === node.id);
          const isCollapsed = collapsed.has(node.id);

          return (
            <div
              key={node.id}
              className={`page-list-panel-item ${currentPageId === node.id ? "is-active" : ""}`}
              style={{ paddingLeft: `${12 + depth * 16}px` }}
            >
              {hasChildren ? (
                <button
                  className="page-list-panel-toggle"
                  onClick={(e) => { e.stopPropagation(); toggleCollapse(node.id); }}
                  type="button"
                >
                  {isCollapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                </button>
              ) : (
                <span className="page-list-panel-toggle-spacer" />
              )}
              <button
                className="page-list-panel-btn"
                onClick={() => onSelectPage(node.id)}
                type="button"
              >
                <span className="page-list-panel-emoji">{PAGE_EMOJI[node.pageKind]}</span>
                <span className="page-list-panel-name">{node.name}</span>
              </button>
              <button
                className="page-list-panel-more"
                onClick={(e) => { e.stopPropagation(); setMenuId(menuId === node.id ? null : node.id); }}
                type="button"
                aria-label="Page actions"
              >
                <MoreHorizontal size={14} />
              </button>
              {menuId === node.id && (
                <div className="page-list-panel-menu" onClick={(e) => e.stopPropagation()}>
                  {onNewChildPage && (
                    <button onClick={() => { onNewChildPage(node.id, filterKind ?? undefined); setMenuId(null); }} type="button">
                      <Plus size={13} /> Add sub-{filterKind === "board" ? "board" : filterKind === "document" ? "document" : "page"}
                    </button>
                  )}
                  {onDuplicatePage && (
                    <button onClick={() => { onDuplicatePage(node.id); setMenuId(null); }} type="button">
                      <Copy size={13} /> Duplicate
                    </button>
                  )}
                  {onDeletePage && (
                    <>
                      <div className="page-list-panel-menu-divider" />
                      <button className="page-list-panel-menu-danger" onClick={() => { onDeletePage(node.id); setMenuId(null); }} type="button">
                        <Trash2 size={13} /> Delete
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
