import { useKanbanStore } from "@/stores/kanbanStore";

export function useNotes() {
  return {
    notes: useKanbanStore((state) => state.snapshot?.notes ?? []),
  };
}
