import { create } from "zustand";
import { api } from "@/services/api";
import type { Project } from "@/types";

interface ProjectState {
  projects: Project[];
  currentProject: Project | null;
  loading: boolean;
  error: string | null;
  loadProjects: () => Promise<void>;
  selectProject: (projectId: string) => void;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  currentProject: null,
  loading: false,
  error: null,
  loadProjects: async () => {
    set({ loading: true, error: null });

    try {
      const projects = await api.listProjects();
      const current = get().currentProject;
      const nextProject =
        projects.find((project) => project.id === current?.id) ?? projects[0] ?? null;

      set({
        projects,
        currentProject: nextProject,
        loading: false,
      });
    } catch (error) {
      set({
        loading: false,
        error: error instanceof Error ? error.message : "Failed to load projects",
      });
    }
  },
  selectProject: (projectId) => {
    const project = get().projects.find((item) => item.id === projectId) ?? null;
    set({ currentProject: project });
  },
}));
