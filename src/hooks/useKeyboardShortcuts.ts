import { useEffect } from "react";

interface ShortcutHandlers {
  onNewPage?: () => void;
  onSearch?: () => void;
  onBack?: () => void;
}

/**
 * Global keyboard shortcuts:
 * - Ctrl/Cmd+N  → New page
 * - Ctrl/Cmd+K  → Focus search
 * - Escape      → Go back / close
 */
export function useKeyboardShortcuts({ onNewPage, onSearch, onBack }: ShortcutHandlers) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey;

      // Don't fire shortcuts when typing in inputs (except Escape)
      const target = e.target as HTMLElement;
      const isInput = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;

      if (mod && e.key === "n" && !isInput) {
        e.preventDefault();
        onNewPage?.();
        return;
      }

      if (mod && e.key === "k") {
        e.preventDefault();
        onSearch?.();
        return;
      }

      if (e.key === "Escape") {
        // Don't intercept Escape in modals/dialogs — they handle it themselves
        if (target.closest("[role='dialog']") || target.closest(".modal-overlay")) return;
        onBack?.();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onNewPage, onSearch, onBack]);
}
