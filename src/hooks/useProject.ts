import { useProjectStore } from "@/stores/projectStore";

export function useProject() {
  return useProjectStore();
}
