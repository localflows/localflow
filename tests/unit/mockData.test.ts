import { describe, expect, it } from "vitest";
import { buildMockPreview, mockProjectSnapshot } from "@/constants/mockData";

describe("mock scaffold data", () => {
  it("keeps the board and cards aligned", () => {
    expect(mockProjectSnapshot.columns.length).toBeGreaterThan(0);
    expect(mockProjectSnapshot.cards.every((card) =>
      mockProjectSnapshot.columns.some((column) => column.id === card.columnId),
    )).toBe(true);
  });

  it("builds an AI preview with a concrete command", () => {
    const preview = buildMockPreview({
      provider: "codex",
      actionType: "implementation_plan",
      projectId: mockProjectSnapshot.project.id,
      contextRefs: ["docs/02-Architecture.md"],
    });

    expect(preview.command[0]).toContain("codex");
    expect(preview.dryRun).toBe(true);
  });
});
