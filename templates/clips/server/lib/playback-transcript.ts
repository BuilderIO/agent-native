import {
  getExcludedRanges,
  parseEdits,
} from "../../app/lib/timestamp-mapping.js";
import {
  normalizeTranscriptSegments,
  parseTranscriptSegments,
} from "../../shared/transcript-segments.js";

export function playbackTranscript(
  transcript:
    | { segmentsJson?: string | null; fullText?: string | null }
    | null
    | undefined,
  durationMs: number | null,
  viewerEdits: string | null | undefined,
) {
  const cuts = getExcludedRanges(parseEdits(viewerEdits));
  const trimmed = cuts.length > 0;
  const stored = parseTranscriptSegments(transcript?.segmentsJson);
  // Synthetic caption times cannot tell us which words survived a cut.
  // Drop entire overlapping cues before splitting long captions for display.
  const segments = trimmed
    ? stored.filter(
        ({ startMs, endMs }) =>
          !cuts.some((cut) => startMs < cut.endMs && endMs > cut.startMs),
      )
    : stored;
  const fullText = trimmed
    ? segments.map((segment) => segment.text).join(" ")
    : (transcript?.fullText ?? null);
  return {
    trimmed,
    fullText,
    segments: normalizeTranscriptSegments({ segments, fullText, durationMs }),
    visibleAt: (ms: number) =>
      !cuts.some((cut) => ms >= cut.startMs && ms < cut.endMs),
  };
}
