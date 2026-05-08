import { api } from "@/services/api";
import type { BuildAIPreviewInput } from "@/types/api";

export function buildAIPreview(input: BuildAIPreviewInput) {
  return api.buildAIPreview(input);
}
