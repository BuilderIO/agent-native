import { transcriptFailureMessage } from "./transcript-failure.js";

export const STALE_PENDING_TRANSCRIPT_MS = 5 * 60 * 1000;

export const PENDING_TRANSCRIPT_HEARTBEAT_MS = 60 * 1000;

export const STALE_PENDING_TRANSCRIPT_REASON =
  "Transcription stopped before it finished. Retry transcription to start a fresh attempt.";

export function isTranscriptReady(status: string | null | undefined): boolean {
  return status === "ready";
}

export function canAttemptTranscriptCleanup(
  status: string | null | undefined,
): boolean {
  return status !== "pending";
}

export function resolveTranscriptPresentation(
  transcript:
    | {
        status?: string | null;
        updatedAt?: string | null;
        failureReason?: string | null;
      }
    | null
    | undefined,
  nowMs = Date.now(),
): {
  status: string | null;
  failureReason: string | null;
  stalePending: boolean;
} {
  const status = transcript?.status ?? null;
  // Older attempts stored the server diagnostic in the display message.
  const reason = transcript?.failureReason ?? null;
  const failureReason =
    reason && /ffmpeg/i.test(reason)
      ? transcriptFailureMessage("FFMPEG_UNAVAILABLE")
      : reason;
  if (status !== "pending") {
    return { status, failureReason, stalePending: false };
  }

  const updatedAtMs = Date.parse(transcript?.updatedAt ?? "");
  const stalePending =
    !Number.isFinite(updatedAtMs) ||
    nowMs - updatedAtMs >= STALE_PENDING_TRANSCRIPT_MS;
  if (!stalePending) {
    return { status, failureReason, stalePending: false };
  }

  return {
    status: "failed",
    failureReason: failureReason || STALE_PENDING_TRANSCRIPT_REASON,
    stalePending: true,
  };
}
