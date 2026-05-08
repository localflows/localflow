/** Simple in-memory log of MCP tool calls for visibility */

export interface McpActivityEntry {
  id: string;
  timestamp: string;
  tool: string;
  args: Record<string, unknown>;
  result: "success" | "error";
  durationMs: number;
}

const MAX_ENTRIES = 100;
const entries: McpActivityEntry[] = [];
const listeners = new Set<() => void>();

let counter = 0;

export function logMcpCall(
  tool: string,
  args: Record<string, unknown>,
  result: "success" | "error",
  durationMs: number,
) {
  entries.unshift({
    id: `mcp-${++counter}`,
    timestamp: new Date().toISOString(),
    tool,
    args,
    result,
    durationMs,
  });

  if (entries.length > MAX_ENTRIES) entries.length = MAX_ENTRIES;

  for (const listener of listeners) listener();
}

export function getMcpActivity(): McpActivityEntry[] {
  return entries;
}

export function subscribeMcpActivity(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function clearMcpActivity() {
  entries.length = 0;
  for (const listener of listeners) listener();
}
