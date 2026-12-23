import type { GrantedAppActionResult } from "./mcp-gateway.js";

export function appActionResultText(result: GrantedAppActionResult): string {
  return result.content
    .map((part) =>
      part !== null &&
      typeof part === "object" &&
      "text" in part &&
      typeof part.text === "string"
        ? part.text
        : "",
    )
    .join(" ")
    .trim();
}

export function appActionErrorCode(text: string): string | undefined {
  return /errorCode: ([a-z0-9_]+)/i.exec(text)?.[1];
}

/**
 * The app turned the call away at its input check, before any handler ran, so
 * nothing was written and the same turn can still use its other actions.
 */
export function appActionRefusedBeforeRun(text: string): boolean {
  return /^(?:Error:\s*)?Invalid action parameters\b/i.test(text);
}

/**
 * An app's image blocks (Clips' frames) as the `_agentImages` the MCP layer
 * turns back into real image blocks. Left in `content`, they would reach the
 * client as base64 text inside one text block, which no model can see.
 */
export function liftImageBlocks(content: unknown[]): {
  content: unknown[];
  images: Array<{ data: string; mediaType: string }>;
} {
  const rest: unknown[] = [];
  const images: Array<{ data: string; mediaType: string }> = [];
  for (const block of content) {
    const part = block as Record<string, unknown> | null;
    if (
      part !== null &&
      typeof part === "object" &&
      part.type === "image" &&
      typeof part.data === "string" &&
      typeof part.mimeType === "string"
    ) {
      images.push({ data: part.data, mediaType: part.mimeType });
    } else {
      rest.push(block);
    }
  }
  return { content: rest, images };
}
