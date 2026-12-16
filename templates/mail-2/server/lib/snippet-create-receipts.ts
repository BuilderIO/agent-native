import { createHash } from "node:crypto";

/**
 * Snippet create receipts live beside the snippet list inside the existing
 * per-user mail-snippets setting. A receipt records the immutable identity and
 * intent fingerprint of a committed create so a retry after a lost response can
 * be recognised read-only instead of minting a second item or overwriting later
 * edits.
 */
export const SNIPPET_CREATE_RECEIPTS_KEY = "snippetCreateReceipts";

export interface SnippetCreateReceipt {
  id: string;
  /** Immutable fingerprint of the first create's name and body. */
  fingerprint?: string;
  /** Set when the created snippet was deleted; a replay must never resurrect it. */
  deletedAt?: string;
  /** Unknown future metadata is preserved verbatim. */
  [key: string]: unknown;
}

export type SnippetCreateReceipts = Record<string, SnippetCreateReceipt>;

/** Stable, non-reversible fingerprint of one create intent. */
export function snippetCreateFingerprint(name: string, body: string): string {
  return createHash("sha256")
    .update(JSON.stringify([name, body]))
    .digest("hex");
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

/**
 * Parse stored receipt metadata. Critical fields are validated and genuinely
 * malformed data throws; unknown future fields are preserved rather than
 * strict-rejected, and nothing is coerced to an empty setting.
 */
export function parseSnippetCreateReceipts(
  value: unknown,
): SnippetCreateReceipts {
  const receipts: SnippetCreateReceipts = Object.create(null);
  if (value === undefined) return receipts;
  if (!isPlainRecord(value)) {
    throw new Error("Stored mail snippet create receipts are invalid.");
  }

  for (const [requestId, raw] of Object.entries(value)) {
    if (
      !isNonEmptyString(requestId) ||
      !isPlainRecord(raw) ||
      !isNonEmptyString(raw.id) ||
      raw.id !== requestId ||
      (raw.fingerprint !== undefined &&
        (typeof raw.fingerprint !== "string" ||
          !/^[0-9a-f]{64}$/.test(raw.fingerprint))) ||
      (raw.deletedAt !== undefined && !isNonEmptyString(raw.deletedAt))
    ) {
      throw new Error("Stored mail snippet create receipts are invalid.");
    }
    receipts[requestId] = { ...raw, id: raw.id };
  }
  return receipts;
}
