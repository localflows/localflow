import { create } from "zustand";
import { api } from "@/services/api";
import type { AppSettings } from "@/types";

interface SettingsState {
  appSettings: AppSettings | null;
  loading: boolean;
  error: string | null;
  loadSettings: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  appSettings: null,
  loading: false,
  error: null,
  loadSettings: async () => {
    set({ loading: true, error: null });

    try {
      const appSettings = await api.getAppSettings();
      set({ appSettings, loading: false });
    } catch (error) {
      set({
        loading: false,
        error: error instanceof Error ? error.message : "Failed to load settings",
      });
    }
  },
}));
