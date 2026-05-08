import { describe, it, expect } from "vitest";
import { encodeLinkedContent, decodeLinkedContent } from "../../src/utils/linkedContent";

describe("encodeLinkedContent", () => {
  it("encodes linked text with body", () => {
    const result = encodeLinkedContent("selected text", "my note");
    expect(result).toBe("> 📌 selected text\n\nmy note");
  });

  it("returns body only when no linked text", () => {
    expect(encodeLinkedContent("", "just a note")).toBe("just a note");
  });

  it("handles empty body with linked text", () => {
    expect(encodeLinkedContent("selected", "")).toBe("> 📌 selected\n\n");
  });

  it("handles both empty", () => {
    expect(encodeLinkedContent("", "")).toBe("");
  });
});

describe("decodeLinkedContent", () => {
  it("decodes linked text and body", () => {
    const result = decodeLinkedContent("> 📌 selected text\n\nmy note body");
    expect(result.linkedText).toBe("selected text");
    expect(result.body).toBe("my note body");
  });

  it("returns empty linkedText for plain content", () => {
    const result = decodeLinkedContent("just a regular note");
    expect(result.linkedText).toBe("");
    expect(result.body).toBe("just a regular note");
  });

  it("handles linked text with no body", () => {
    const result = decodeLinkedContent("> 📌 only a reference");
    expect(result.linkedText).toBe("only a reference");
    expect(result.body).toBe("");
  });

  it("handles empty string", () => {
    const result = decodeLinkedContent("");
    expect(result.linkedText).toBe("");
    expect(result.body).toBe("");
  });

  it("roundtrips correctly", () => {
    const encoded = encodeLinkedContent("hello world", "this is my note");
    const decoded = decodeLinkedContent(encoded);
    expect(decoded.linkedText).toBe("hello world");
    expect(decoded.body).toBe("this is my note");
  });

  it("does not confuse regular blockquotes", () => {
    const result = decodeLinkedContent("> just a quote\n\nsome text");
    expect(result.linkedText).toBe("");
    expect(result.body).toBe("> just a quote\n\nsome text");
  });
});
