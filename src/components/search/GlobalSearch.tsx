import { useDeferredValue, useMemo, useState } from "react";
import { CheckSquare2, FileText, KanbanSquare, Search, StickyNote } from "lucide-react";
import type { ProjectSnapshot } from "@/types";

type SearchFilter = "all" | "pages" | "tasks" | "notes";

type SearchNavigationTarget = {
  pageId: string;
  cardId?: string | null;
  noteId?: string | null;
  section?: "board" | "docs" | "document";
};

interface SearchResult extends SearchNavigationTarget {
  id: string;
  kind: "page" | "task" | "note";
  title: string;
  subtitle: string;
  excerpt: string;
  pageKind: "board" | "document";
  updatedAt: string;
}

interface GlobalSearchProps {
  snapshots: ProjectSnapshot[];
  onOpenResult: (target: SearchNavigationTarget) => void;
}

const FILTERS: { id: SearchFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "pages", label: "Pages" },
  { id: "tasks", label: "Tasks" },
  { id: "notes", label: "Notes" },
];

function includesQuery(values: Array<string | null | undefined>, query: string) {
  return values.some((value) => value?.toLowerCase().includes(query));
}

function buildExcerpt(source: string, query: string) {
  const plain = source.replace(/\s+/g, " ").trim();
  if (!plain) return "No preview available.";
  if (!query) return plain.slice(0, 120);

  const index = plain.toLowerCase().indexOf(query);
  if (index === -1) return plain.slice(0, 120);

  const start = Math.max(0, index - 40);
  const end = Math.min(plain.length, index + query.length + 80);
  const prefix = start > 0 ? "..." : "";
  const suffix = end < plain.length ? "..." : "";
  return `${prefix}${plain.slice(start, end)}${suffix}`;
}

export function GlobalSearch({ snapshots, onOpenResult }: GlobalSearchProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SearchFilter>("all");
  const deferredQuery = useDeferredValue(query);

  const results = useMemo(() => {
    const normalizedQuery = deferredQuery.trim().toLowerCase();
    if (!normalizedQuery) return [] as SearchResult[];

    const matches: SearchResult[] = [];

    for (const snapshot of snapshots) {
      const page = snapshot.project;

      if (
        (filter === "all" || filter === "pages") &&
        includesQuery([page.name, page.description, snapshot.template?.name], normalizedQuery)
      ) {
        matches.push({
          id: `page-${page.id}`,
          kind: "page",
          pageId: page.id,
          title: page.name,
          subtitle: page.pageKind === "board" ? "Board page" : "Document page",
          excerpt: buildExcerpt(page.description || snapshot.template?.description || "", normalizedQuery),
          pageKind: page.pageKind,
          updatedAt: page.updatedAt,
          section: page.pageKind === "document" ? "document" : "board",
        });
      }

      if (filter === "all" || filter === "tasks") {
        for (const card of snapshot.cards) {
          const labels = card.labels.map((label) => label.name).join(" ");
          const checklist = card.checklistItems.map((item) => item.content).join(" ");

          if (!includesQuery([card.title, card.description, labels, checklist], normalizedQuery)) {
            continue;
          }

          matches.push({
            id: `task-${card.id}`,
            kind: "task",
            pageId: page.id,
            cardId: card.id,
            title: card.title,
            subtitle: `Task in ${page.name}`,
            excerpt: buildExcerpt(`${card.description} ${labels} ${checklist}`, normalizedQuery),
            pageKind: page.pageKind,
            updatedAt: card.updatedAt,
            section: "board",
          });
        }
      }

      if (filter === "all" || filter === "notes") {
        for (const note of snapshot.notes) {
          if (!includesQuery([note.title, note.content], normalizedQuery)) {
            continue;
          }

          const targetCard = note.cardId
            ? snapshot.cards.find((card) => card.id === note.cardId)
            : null;
          const section =
            note.cardId !== null
              ? "board"
              : page.pageKind === "document"
                ? "document"
                : "docs";

          matches.push({
            id: `note-${note.id}`,
            kind: "note",
            pageId: page.id,
            cardId: note.cardId,
            noteId: note.id,
            title: note.title || "Untitled note",
            subtitle: targetCard
              ? `Note on ${targetCard.title}`
              : page.pageKind === "document"
                ? `Document note in ${page.name}`
                : `Page note in ${page.name}`,
            excerpt: buildExcerpt(note.content, normalizedQuery),
            pageKind: page.pageKind,
            updatedAt: note.updatedAt,
            section,
          });
        }
      }
    }

    return matches.sort(
      (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
    );
  }, [deferredQuery, filter, snapshots]);

  return (
    <div className="global-search">
      <div className="global-search-header">
        <h1>Search</h1>
        <p className="helper-text">
          Search across page titles, board tasks, and notes in the current workspace.
        </p>
      </div>

      <div className="global-search-input-wrapper">
        <Search size={20} className="global-search-icon" />
        <input
          autoFocus
          className="global-search-input"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search pages, tasks, and notes"
          type="text"
          value={query}
        />
      </div>

      <div className="global-search-filters">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            className={`activity-timeline-pill ${filter === item.id ? "is-active" : ""}`}
            onClick={() => setFilter(item.id)}
            type="button"
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="global-search-results">
        {deferredQuery.trim() && results.length === 0 ? (
          <div className="empty-state compact">No matching pages, tasks, or notes.</div>
        ) : (
          results.map((result) => (
            <button
              key={result.id}
              className="global-search-result"
              onClick={() =>
                onOpenResult({
                  pageId: result.pageId,
                  cardId: result.cardId,
                  noteId: result.noteId,
                  section: result.section,
                })
              }
              type="button"
            >
              <div className="global-search-result-icon-wrap">
                {result.kind === "task" ? (
                  <CheckSquare2 size={16} className="global-search-result-icon" />
                ) : result.kind === "note" ? (
                  <StickyNote size={16} className="global-search-result-icon" />
                ) : result.pageKind === "board" ? (
                  <KanbanSquare size={16} className="global-search-result-icon" />
                ) : (
                  <FileText size={16} className="global-search-result-icon" />
                )}
              </div>

              <div className="global-search-result-info">
                <div className="global-search-result-heading">
                  <span className="global-search-result-name">{result.title}</span>
                  <span className="global-search-result-kind">{result.kind}</span>
                </div>
                <span className="global-search-result-subtitle">{result.subtitle}</span>
                <p className="global-search-result-excerpt">{result.excerpt}</p>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
