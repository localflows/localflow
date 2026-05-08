import { create } from "zustand";
import { api } from "@/services/api";
import type { ProjectSnapshot } from "@/types";

interface KanbanState {
  snapshot: ProjectSnapshot | null;
  loading: boolean;
  error: string | null;
  loadSnapshot: (projectId: string) => Promise<void>;
}

export const useKanbanStore = create<KanbanState>((set) => ({
  snapshot: null,
  loading: false,
  error: null,
  loadSnapshot: async (projectId) => {
    set({ loading: true, error: null });

    try {
      const snapshot = await api.getProjectSnapshot(projectId);
      set({ snapshot, loading: false });
    } catch (error) {
      set({
        loading: false,
        error: error instanceof Error ? error.message : "Failed to load project snapshot",
      });
    }
  },
}));
