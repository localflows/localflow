import { api } from "@/services/api";

export function listRecentWorkspaces() {
  return api.listRecentWorkspaces();
}

export function openWorkspace(path?: string) {
  return api.openWorkspace(path);
}
