import type { DesignGenerationOutputStatus } from "./generation-output-receipt.js";
import { isDesignGenerationAttemptId } from "./generation-provenance.js";

/** Design data key `generate-design` stamps with the attempt that saved screens. */
export const GENERATION_ATTEMPT_MARKER_KEY = "lastGenerationAttemptId";

export type GenerationAttemptMarker =
  | { status: "readable"; attemptId: string | null }
  | { status: "unreadable" };

/**
 * `null` data and a missing marker are "no attempt yet"; unparseable data, a
 * malformed marker, or data that was never loaded (`undefined`) are unreadable.
 */
export function readGenerationAttemptMarker(
  rawData: unknown,
): GenerationAttemptMarker {
  if (rawData === null) return { status: "readable", attemptId: null };
  let data = rawData;
  if (typeof data === "string") {
    if (!data.trim()) return { status: "readable", attemptId: null };
    try {
      data = JSON.parse(data);
    } catch {
      return { status: "unreadable" };
    }
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { status: "unreadable" };
  }
  const marker = (data as Record<string, unknown>)[
    GENERATION_ATTEMPT_MARKER_KEY
  ];
  if (marker === undefined) return { status: "readable", attemptId: null };
  return typeof marker === "string" && isDesignGenerationAttemptId(marker)
    ? { status: "readable", attemptId: marker }
    : { status: "unreadable" };
}

/**
 * Only the submission's own token proves its output; any other marker may
 * belong to another tab or collaborator, so it stays unknown.
 */
export function classifyGenerationAttemptMarker(
  pendingAttemptId: string,
  current: GenerationAttemptMarker,
): DesignGenerationOutputStatus {
  return current.status === "readable" && current.attemptId === pendingAttemptId
    ? "has_output"
    : "unknown";
}
