import { create } from "zustand";
import { listRecentWorkspaces, openWorkspace } from "@/services/workspaceRegistry";
import type { WorkspaceSummary } from "@/types";

interface WorkspaceState {
  recentWorkspaces: WorkspaceSummary[];
  currentWorkspace: WorkspaceSummary | null;
  loading: boolean;
  error: string | null;
  bootstrap: () => Promise<void>;
  selectWorkspace: (path?: string) => Promise<void>;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  recentWorkspaces: [],
  currentWorkspace: null,
  loading: false,
  error: null,
  bootstrap: async () => {
    set({ loading: true, error: null });

    try {
      const workspaces = await listRecentWorkspaces();

      set({
        recentWorkspaces: workspaces,
        currentWorkspace: workspaces[0] ?? null,
        loading: false,
      });
    } catch (error) {
      set({
        loading: false,
        error: error instanceof Error ? error.message : "Failed to load workspaces",
      });
    }
  },
  selectWorkspace: async (path) => {
    set({ loading: true, error: null });

    try {
      const workspace = await openWorkspace(path);
      set({ currentWorkspace: workspace, loading: false });
    } catch (error) {
      set({
        loading: false,
        error: error instanceof Error ? error.message : "Failed to open workspace",
      });
    }
  },
}));
