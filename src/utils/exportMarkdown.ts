import type { ProjectSnapshot } from "@/types";

/** Export a single page (board or document) as markdown */
export function pageToMarkdown(snapshot: ProjectSnapshot): string {
  const lines: string[] = [];
  const project = snapshot.project;

  lines.push(`# ${project.name}`);
  lines.push("");

  if (project.description) {
    lines.push(project.description);
    lines.push("");
  }

  if (project.pageKind === "board") {
    // Board: export columns and cards
    for (const column of snapshot.columns.sort((a, b) => a.position - b.position)) {
      lines.push(`## ${column.name}`);
      lines.push("");

      const cards = snapshot.cards
        .filter((c) => c.columnId === column.id)
        .sort((a, b) => a.position - b.position);

      if (cards.length === 0) {
        lines.push("*No tasks*");
        lines.push("");
        continue;
      }

      for (const card of cards) {
        const priority = card.priority !== "medium" ? ` [${card.priority}]` : "";
        const due = card.dueDate ? ` (due: ${card.dueDate.slice(0, 10)})` : "";
        lines.push(`### ${card.title}${priority}${due}`);
        lines.push("");

        if (card.description) {
          lines.push(card.description);
          lines.push("");
        }

        if (card.checklistItems.length > 0) {
          for (const item of card.checklistItems) {
            lines.push(`- [${item.isCompleted ? "x" : " "}] ${item.content}`);
          }
          lines.push("");
        }

        if (card.labels.length > 0) {
          lines.push(`Labels: ${card.labels.map((l) => l.name).join(", ")}`);
          lines.push("");
        }
      }
    }
  }

  // Notes
  const pageNotes = snapshot.notes.filter((n) => n.cardId === null);
  if (pageNotes.length > 0) {
    lines.push("---");
    lines.push("");
    lines.push("## Notes");
    lines.push("");
    for (const note of pageNotes) {
      if (note.content.trim()) {
        lines.push(note.content);
        lines.push("");
      }
    }
  }

  return lines.join("\n");
}

/** Trigger a file download in the browser */
export function downloadFile(content: string, filename: string, mimeType = "text/markdown") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Export a page as .md download */
export function exportPageAsMarkdown(snapshot: ProjectSnapshot) {
  const md = pageToMarkdown(snapshot);
  const filename = `${snapshot.project.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.md`;
  downloadFile(md, filename);
}
