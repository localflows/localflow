import { useKanbanStore } from "@/stores/kanbanStore";

export function useCards() {
  return {
    cards: useKanbanStore((state) => state.snapshot?.cards ?? []),
  };
}
