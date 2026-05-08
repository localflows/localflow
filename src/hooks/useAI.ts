import { buildAIPreview } from "@/services/ai";

export function useAI() {
  return {
    buildPreview: buildAIPreview,
  };
}
