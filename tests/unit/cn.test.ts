import { describe, it, expect } from "vitest";
import { cn } from "../../src/utils/cn";

describe("cn utility", () => {
  it("merges class names", () => {
    expect(cn("foo", "bar")).toBe("foo bar");
  });

  it("filters out falsy values", () => {
    expect(cn("foo", false, null, undefined, "bar")).toBe("foo bar");
  });

  it("deduplicates tailwind classes", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
  });

  it("returns empty string for no args", () => {
    expect(cn()).toBe("");
  });

  it("handles conditional classes", () => {
    const isActive = true;
    const isDisabled = false;
    expect(cn("btn", isActive && "is-active", isDisabled && "is-disabled")).toBe("btn is-active");
  });
});
