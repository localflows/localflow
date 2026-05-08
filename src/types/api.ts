import type { AIActionType, AIProvider } from "@/types";

export interface BuildAIPreviewInput {
  provider: AIProvider;
  actionType: AIActionType;
  projectId: string;
  cardId?: string | null;
  contextRefs: string[];
  prompt?: string;
}

export interface ExecuteAIPreviewInput extends BuildAIPreviewInput {
  approvedByUser: boolean;
}
