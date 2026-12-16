import type { SnippetDraft } from "./SnippetLibrary";

/**
 * Safe default request-identity factory. A create draft always carries an
 * identity so a retry after an ambiguous save resolves the same item instead of
 * minting a second one. Callers may inject a deterministic factory in tests.
 */
export function defaultSnippetCreateRequestId(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }
  return `snippet-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2)}`;
}

/** Start a fresh create draft carrying a stable create identity. */
export function startSnippetCreateDraft(
  createRequestId: () => string,
): SnippetDraft {
  return { name: "", body: "", requestId: createRequestId() };
}
