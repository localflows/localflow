/**
 * Encode/decode linked text annotations in note content.
 *
 * Linked text is stored as the first line:
 *   > 📌 the selected text
 *
 *   actual note body here...
 */

const LINK_PREFIX = "> 📌 ";

export function encodeLinkedContent(linkedText: string, body: string): string {
  if (!linkedText) return body;
  return `${LINK_PREFIX}${linkedText}\n\n${body}`;
}

export function decodeLinkedContent(content: string): { linkedText: string; body: string } {
  if (!content.startsWith(LINK_PREFIX)) {
    return { linkedText: "", body: content };
  }
  const firstNewline = content.indexOf("\n");
  if (firstNewline === -1) {
    return { linkedText: content.slice(LINK_PREFIX.length), body: "" };
  }
  return {
    linkedText: content.slice(LINK_PREFIX.length, firstNewline),
    body: content.slice(firstNewline + 1).replace(/^\n/, ""),
  };
}
