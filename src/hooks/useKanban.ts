import { useKanbanStore } from "@/stores/kanbanStore";

export function useKanban() {
  return useKanbanStore();
}
