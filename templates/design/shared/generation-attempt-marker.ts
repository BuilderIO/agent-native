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
 * Compares the marker captured when a generation was submitted with the
 * design's marker now. Only a changed valid marker proves output.
 */
export function classifyGenerationAttemptMarker(
  baselineAttemptId: string | null,
  current: GenerationAttemptMarker,
): DesignGenerationOutputStatus {
  if (current.status !== "readable") return "unknown";
  if (current.attemptId === null) {
    return baselineAttemptId === null ? "no_output" : "unknown";
  }
  return current.attemptId === baselineAttemptId ? "no_output" : "has_output";
}
