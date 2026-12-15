import {
  defineAction,
  fail,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import type { ActionRunContext } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import {
  assertAccess,
  ForbiddenError,
  resolveAccess,
} from "@agent-native/core/sharing";
import { track } from "@agent-native/core/tracking";
import { transcribeWithBuilder } from "@agent-native/core/transcription/builder";
import { and, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { writeBrainExportState } from "../server/lib/brain-export-state.js";
import {
  attributeOwnerSpeech,
  hasMeetingAudioLayout,
  ownerSpeakerName,
} from "../server/lib/meeting-audio-channels.js";
import { dispatchPostFinalizeJob } from "../server/lib/post-finalize-dispatch.js";
import {
  assertRecordingNotExpired,
  assertRecordingNotExpiredForEmail,
} from "../server/lib/recording-read-access.js";
import {
  getCurrentOwnerEmail,
  ownerEmailMatches,
} from "../server/lib/recordings.js";
import {
  hasImportedTranscript,
  hasTranscriptContent,
  saveTranscriptVersion,
} from "../server/lib/transcript-versions.js";
import { isBuilderCreditsExhaustedMessage } from "../shared/builder-credits.js";
import { speakerLabeledText } from "../shared/earlier-audio.js";
import { normalizeLoomShareUrl } from "../shared/loom.js";
import { isAutoTitleReplaceable } from "../shared/title-source.js";
import {
  isRetryableTranscriptFailure,
  transcriptFailureMessage,
  type TranscriptFailureCode,
} from "../shared/transcript-failure.js";
import { IMPORTED_TRANSCRIPT_SOURCE } from "../shared/transcript-import.js";
import {
  buildCaptionSegmentsFromText,
  normalizeTranscriptSegments,
  parseTranscriptSegments,
  readSegmentEntries,
  type TranscriptSegment,
} from "../shared/transcript-segments.js";
import { PENDING_TRANSCRIPT_HEARTBEAT_MS } from "../shared/transcript-status.js";
import {
  AudioOnlyExtractionError,
  assertAudioHasAudibleSignal,
  audioExtractionTimeoutMs,
  isNoExtractableAudioError,
  extractAudioOnlyWithFfmpeg,
  isTransientExtractionError,
  type AudioOnlyTranscriptionMedia,
} from "./lib/audio-only-transcription.js";
import {
  clearBuilderCreditsExhausted,
  noteBuilderCreditsExhausted,
} from "./lib/builder-credits-state.js";
import {
  ChunkTranscriptionError,
  joinChunkTranscripts,
  transcribeAudioChunks,
} from "./lib/chunked-transcription.js";
import { resolveCloudTranscriptionAccess } from "./lib/cloud-transcription-access.js";
import { finalizeEndedMeetingsForRecording } from "./lib/finalize-ended-meetings.js";
import { notImportedTranscript } from "./lib/imported-transcript.js";
import {
  fetchLoomTranscript,
  loomTranscriptUnavailableMessage,
} from "./lib/loom-transcript.js";
import {
  assertTranscribableRecordingMedia,
  isLoomRecording,
} from "./lib/native-media.js";
import { isLikelyMismatchedTranscriptLanguage } from "./lib/provider-transcript.js";
import { prepareRecordingTranscriptionAudio } from "./lib/recording-audio-source.js";
import { withStereoChannelLevels } from "./lib/stereo-channel-levels.js";
import regenerateSummary from "./regenerate-summary.js";
import regenerateTitle from "./regenerate-title.js";

type RecordingMediaRow = {
  mediaUpdatedAt?: string;
  videoUrl: string | null;
  storageMode?: "own" | "hosted" | null;
  videoFormat?: "webm" | "mp4" | null;
  videoSizeBytes?: number | null;
  hasAudio?: boolean | null;
  sourceAppName?: string | null;
  sourceWindowTitle?: string | null;
  durationMs?: number | null;
};

type StartedFromTranscript = {
  importId: string | null;
  updatedAt: string | null;
};

function recordingTrackingSource(
  ownerEmail: string,
  context?: ActionRunContext,
) {
  return context
    ? { ...context, userEmail: context.userEmail ?? ownerEmail }
    : { userId: ownerEmail };
}

const BUILDER_GEMINI_TRANSCRIPTION_MODEL = "gemini-3-1-flash-lite";
const SPEECH_ONLY_TRANSCRIPTION_INSTRUCTIONS =
  "The audio is often a screen recording where the person types or taps without talking. Keyboard keystrokes, clicks and taps are not speech. Examples that must return segments: [] : steady typing, tapping a glass, mouse clicks, fan noise. A single short word like 'Hello' or 'Okay' heard only amid typing or noise is a false detection: return segments: []. Do not describe screen activity, UI changes, silence, music, or non-speech sounds, and do not write labels such as [keyboard typing]. Return an empty transcript when there are no spoken words. Auto-detect the spoken language from the audio. Transcribe only words spoken in the audio, in the same language they were spoken. Do not translate. Do not infer language from screen text, filenames, account settings, browser locale, or these instructions.";
const RECENT_PENDING_TRANSCRIPT_MS = 2 * 60 * 1000;
const BUILDER_TRANSCRIPTION_MIN_TIMEOUT_MS = 45_000;
const BUILDER_TRANSCRIPTION_MAX_TIMEOUT_MS = 65_000;
const BUILDER_TRANSCRIPTION_BASE_TIMEOUT_MS = 30_000;
const BUILDER_TRANSCRIPTION_PER_MINUTE_MS = 3_000;
const MEDIA_FETCH_MIN_TIMEOUT_MS = 45_000;
const MEDIA_FETCH_MAX_TIMEOUT_MS = 120_000;
const MEDIA_FETCH_BASE_TIMEOUT_MS = 30_000;
const MEDIA_FETCH_PER_50MB_MS = 10_000;
const ESTIMATED_VIDEO_BYTES_PER_MINUTE = 5 * 1024 * 1024;

function builderErrorText(error: unknown): string {
  if (error instanceof Error) {
    const cause = (error as Error & { cause?: unknown }).cause;
    return `${error.message} ${cause ? builderErrorText(cause) : ""}`.trim();
  }
  return String(error);
}

function isRecordingMediaChanged(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "errorCode" in error &&
    error.errorCode === "recording_media_changed"
  );
}

export function isBuilderModelAvailabilityError(error: unknown): boolean {
  const message = builderErrorText(error).toLowerCase();
  const identifiesModel =
    message.includes("model") || message.includes("gemini");
  const identifiesAvailability =
    message.includes("not available") ||
    message.includes("unavailable") ||
    message.includes("unsupported") ||
    message.includes("not supported") ||
    message.includes("not found") ||
    message.includes("region") ||
    message.includes("location");
  return identifiesModel && identifiesAvailability;
}

export async function transcribeWithBuilderModelFallback(
  options: Omit<Parameters<typeof transcribeWithBuilder>[0], "model">,
) {
  try {
    return await transcribeWithBuilder({
      ...options,
      model: BUILDER_GEMINI_TRANSCRIPTION_MODEL,
    });
  } catch (error) {
    if (!isBuilderModelAvailabilityError(error)) throw error;
    console.warn(
      `[clips] Builder transcription model ${BUILDER_GEMINI_TRANSCRIPTION_MODEL} is unavailable; retrying the gateway default model.`,
    );
    return transcribeWithBuilder(options);
  }
}

function clampTimeoutMs(value: number): number {
  return Math.max(
    BUILDER_TRANSCRIPTION_MIN_TIMEOUT_MS,
    Math.min(BUILDER_TRANSCRIPTION_MAX_TIMEOUT_MS, Math.floor(value)),
  );
}

export function builderTranscriptionTimeoutMs(
  durationMs: number | null | undefined,
): number {
  const override = Number(process.env.CLIPS_BUILDER_TRANSCRIPTION_TIMEOUT_MS);
  if (Number.isFinite(override) && override > 0) {
    return clampTimeoutMs(override);
  }

  if (!durationMs || !Number.isFinite(durationMs) || durationMs <= 0) {
    return BUILDER_TRANSCRIPTION_MIN_TIMEOUT_MS;
  }

  const durationMinutes = Math.ceil(durationMs / 60_000);
  return clampTimeoutMs(
    BUILDER_TRANSCRIPTION_BASE_TIMEOUT_MS +
      durationMinutes * BUILDER_TRANSCRIPTION_PER_MINUTE_MS,
  );
}

// The stored size may describe the original upload or its compressed copy,
// depending on whether compression finished, so budget for the larger of it
// and a duration-based estimate.
export function estimatedRecordingMediaBytes(
  videoSizeBytes: number | null | undefined,
  durationMs: number | null | undefined,
): number {
  const sizeBytes =
    videoSizeBytes && Number.isFinite(videoSizeBytes) && videoSizeBytes > 0
      ? videoSizeBytes
      : 0;
  const durationBytes =
    durationMs && Number.isFinite(durationMs) && durationMs > 0
      ? Math.ceil(durationMs / 60_000) * ESTIMATED_VIDEO_BYTES_PER_MINUTE
      : 0;
  return Math.max(sizeBytes, durationBytes);
}

export function recordingMediaFetchTimeoutMs(
  videoSizeBytes: number | null | undefined,
  durationMs: number | null | undefined,
): number {
  const override = Number(
    process.env.CLIPS_TRANSCRIPTION_MEDIA_FETCH_TIMEOUT_MS,
  );
  if (Number.isFinite(override) && override > 0) {
    return Math.max(
      MEDIA_FETCH_MIN_TIMEOUT_MS,
      Math.min(MEDIA_FETCH_MAX_TIMEOUT_MS, Math.floor(override)),
    );
  }

  const estimatedBytes = estimatedRecordingMediaBytes(
    videoSizeBytes,
    durationMs,
  );
  if (!estimatedBytes) return MEDIA_FETCH_MIN_TIMEOUT_MS;

  const fiftyMbUnits = Math.ceil(estimatedBytes / (50 * 1024 * 1024));
  return Math.max(
    MEDIA_FETCH_MIN_TIMEOUT_MS,
    Math.min(
      MEDIA_FETCH_MAX_TIMEOUT_MS,
      MEDIA_FETCH_BASE_TIMEOUT_MS + fiftyMbUnits * MEDIA_FETCH_PER_50MB_MS,
    ),
  );
}

const MAX_AUTO_TRANSCRIPT_RETRIES = 2;
const AUTO_TRANSCRIPT_RETRY_BACKOFF_MS = [5_000, 20_000];

function transcriptFailureCodeFor(err: unknown): TranscriptFailureCode | null {
  return err instanceof AudioOnlyExtractionError
    ? (err.code as TranscriptFailureCode)
    : null;
}

function isTransientTranscriptionError(err: unknown): boolean {
  if (isTransientExtractionError(err)) return true;
  if (err instanceof Error) {
    if (err.name === "AbortError") return true;
    const message = err.message.toLowerCase();
    if (
      message.includes("timed out") ||
      message.includes("timeout") ||
      message.includes("econnreset") ||
      message.includes("etimedout") ||
      message.includes("econnrefused") ||
      message.includes("enotfound") ||
      message.includes("fetch failed") ||
      message.includes("network")
    ) {
      return true;
    }
    if (/\b5\d\d\b/.test(message) && message.includes("error")) return true;
  }
  return false;
}

function scheduleAutoTranscriptRetry({
  recordingId,
  nextRetryCount,
}: {
  recordingId: string;
  nextRetryCount: number;
}): void {
  if (nextRetryCount > MAX_AUTO_TRANSCRIPT_RETRIES) return;
  const backoffMs =
    AUTO_TRANSCRIPT_RETRY_BACKOFF_MS[nextRetryCount - 1] ??
    AUTO_TRANSCRIPT_RETRY_BACKOFF_MS[
      AUTO_TRANSCRIPT_RETRY_BACKOFF_MS.length - 1
    ];
  void dispatchPostFinalizeJob({
    recordingId,
    kind: "transcript",
    delayMs: backoffMs,
    retryAttempt: nextRetryCount,
  }).catch((err: unknown) => {
    console.warn(
      `[clips] auto-retry transcription dispatch failed for ${recordingId} (attempt ${nextRetryCount}):`,
      (err as Error)?.message ?? String(err),
    );
  });
}

async function queueBrainExport(recordingId: string): Promise<void> {
  await writeBrainExportState({
    recordingId,
    status: "pending",
    attempts: 0,
    updatedAt: new Date().toISOString(),
    nextAttemptAt: new Date(Date.now() + 60_000).toISOString(),
  });
  try {
    await dispatchPostFinalizeJob({
      recordingId,
      kind: "brain-export",
      requireAccepted: true,
    });
  } catch (error) {
    console.warn(
      `[clips] Brain export dispatch failed for ${recordingId}:`,
      error instanceof Error ? error.message : String(error),
    );
  }
}

function verboseTranscriptErrors(): boolean {
  const debug = process.env.CLIPS_TRANSCRIPTION_DEBUG ?? "";
  return debug === "1" || debug.toLowerCase() === "true";
}

function serializeError(
  err: unknown,
  opts: { includeStack?: boolean } = {},
): Record<string, unknown> {
  if (!(err instanceof Error)) {
    return { message: String(err) };
  }
  const cause = (err as Error & { cause?: unknown }).cause;
  return {
    name: err.name,
    message: err.message,
    ...(opts.includeStack && err.stack ? { stack: err.stack } : {}),
    ...(cause ? { cause: serializeError(cause, opts) } : {}),
  };
}

function summarizeError(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const root = rootCause(err);
  return `${root.name}: ${root.message}`;
}

function rootCause(err: Error): Error {
  const cause = (err as Error & { cause?: unknown }).cause;
  return cause instanceof Error ? rootCause(cause) : err;
}

function isRecentlyPendingTranscript(transcript: {
  status: string | null;
  updatedAt: string | null;
}): boolean {
  if (transcript.status !== "pending") return false;
  const updatedAtMs = Date.parse(transcript.updatedAt ?? "");
  return (
    Number.isFinite(updatedAtMs) &&
    Date.now() - updatedAtMs < RECENT_PENDING_TRANSCRIPT_MS
  );
}

async function withPendingTranscriptHeartbeat<T>(
  db: ReturnType<typeof getDb>,
  recordingId: string,
  work: () => Promise<T>,
): Promise<T> {
  const timer = setInterval(() => {
    void (async () => {
      try {
        await db
          .update(schema.recordingTranscripts)
          .set({ updatedAt: new Date().toISOString() })
          .where(
            and(
              eq(schema.recordingTranscripts.recordingId, recordingId),
              eq(schema.recordingTranscripts.status, "pending"),
            ),
          );
      } catch (err) {
        console.warn(
          `[clips] transcript heartbeat failed for ${recordingId}:`,
          (err as Error)?.message ?? String(err),
        );
      }
    })();
  }, PENDING_TRANSCRIPT_HEARTBEAT_MS);
  (timer as { unref?: () => void }).unref?.();
  try {
    return await work();
  } finally {
    clearInterval(timer);
  }
}

async function writeTranscriptCleanupState(
  recordingId: string,
  value: Record<string, unknown>,
): Promise<void> {
  await writeAppState(`transcript-cleanup-${recordingId}`, {
    ...value,
    updatedAt: new Date().toISOString(),
  });
  await writeAppState("refresh-signal", { ts: Date.now() });
}

function fullTextSegmentJson(
  text: string,
  durationMs: number | null | undefined,
): string {
  return JSON.stringify(buildCaptionSegmentsFromText(text, durationMs));
}

type WordSegmenterConstructor = new (
  locale?: string | string[],
  options?: { granularity: "word" },
) => {
  segment: (input: string) => Iterable<{ segment: string }>;
};

function splitMeasuredText(text: string): {
  units: string[];
  separator: "" | " ";
} {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return { units: [], separator: " " };
  if (/\s/.test(text)) {
    return {
      units: normalized.split(" ").filter(Boolean),
      separator: " ",
    };
  }

  const Segmenter = (
    Intl as typeof Intl & { Segmenter?: WordSegmenterConstructor }
  ).Segmenter;
  if (Segmenter) {
    const segmented = Array.from(
      new Segmenter(undefined, { granularity: "word" }).segment(normalized),
      ({ segment }) => segment,
    );
    if (segmented.length > 1) {
      return { units: segmented, separator: "" };
    }
  }

  return { units: Array.from(normalized), separator: "" };
}

function normalizeAlignmentText(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

function hasMeasuredAttribution(segments: TranscriptSegment[]): boolean {
  return segments.some(
    (segment) => segment.source !== undefined || segment.speaker !== undefined,
  );
}

function rewriteAttributedSegmentText(
  segments: TranscriptSegment[],
  cleanedText: string,
): TranscriptSegment[] | null {
  const originalAlignment = normalizeAlignmentText(
    segments.map((segment) => segment.text).join(" "),
  );
  const cleanedAlignment = normalizeAlignmentText(cleanedText);
  if (!originalAlignment || originalAlignment !== cleanedAlignment) return null;

  const cleanedChars = Array.from(cleanedText);
  let charIndex = 0;
  const rewritten: TranscriptSegment[] = [];

  for (const segment of segments) {
    const target = normalizeAlignmentText(segment.text);
    if (!target) return null;
    const startIndex = charIndex;
    let normalized = "";

    while (
      charIndex < cleanedChars.length &&
      normalized.length < target.length
    ) {
      normalized += normalizeAlignmentText(cleanedChars[charIndex]);
      if (!target.startsWith(normalized)) return null;
      charIndex += 1;
    }
    if (normalized !== target) return null;

    while (
      charIndex < cleanedChars.length &&
      !normalizeAlignmentText(cleanedChars[charIndex])
    ) {
      charIndex += 1;
    }

    const text = cleanedChars.slice(startIndex, charIndex).join("").trim();
    if (!text) return null;
    rewritten.push({ ...segment, text });
  }

  if (normalizeAlignmentText(cleanedChars.slice(charIndex).join(""))) {
    return null;
  }
  return rewritten;
}

function rewriteMeasuredSegmentText(
  segments: TranscriptSegment[],
  cleanedText: string,
): TranscriptSegment[] | null {
  const cleaned = splitMeasuredText(cleanedText);
  if (segments.length === 0 || cleaned.units.length === 0) return [];

  if (hasMeasuredAttribution(segments)) {
    return rewriteAttributedSegmentText(segments, cleanedText);
  }

  const weights = segments.map((segment) =>
    Math.max(1, splitMeasuredText(segment.text).units.length),
  );
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  let unitIndex = 0;
  let weightIndex = 0;

  return segments.flatMap((segment, index) => {
    const isLast = index === segments.length - 1;
    const remainingSegments = segments.length - index - 1;
    const targetEnd = isLast
      ? cleaned.units.length
      : Math.round(
          (cleaned.units.length * (weightIndex + weights[index])) / totalWeight,
        );
    const minimumEnd =
      cleaned.units.length >= segments.length ? unitIndex + 1 : unitIndex;
    const maximumEnd = Math.max(
      unitIndex,
      cleaned.units.length - remainingSegments,
    );
    const end = isLast
      ? cleaned.units.length
      : Math.min(maximumEnd, Math.max(minimumEnd, targetEnd));
    const text = cleaned.units.slice(unitIndex, end).join(cleaned.separator);
    unitIndex = end;
    weightIndex += weights[index];
    return text ? [{ ...segment, text }] : [];
  });
}

export function resolveCleanupSegmentsJson(
  priorSegmentsJson: string | null | undefined,
  cleanedText: string,
  durationMs: number | null | undefined,
): string | null {
  const priorSegments = parseTranscriptSegments(priorSegmentsJson);
  if (priorSegments.length > 0) {
    const rewrittenSegments = rewriteMeasuredSegmentText(
      priorSegments,
      cleanedText,
    );
    if (rewrittenSegments === null) return null;
    if (rewrittenSegments.length > 0) {
      return JSON.stringify(rewrittenSegments);
    }
  }
  return fullTextSegmentJson(cleanedText, durationMs);
}

export function isSafeTranscriptCleanupReplacement(
  sourceText: string,
  cleanedText: string,
): boolean {
  const sourceLength = sourceText.trim().length;
  const cleanedLength = cleanedText.trim().length;
  if (!sourceLength || !cleanedLength) return false;
  if (sourceLength < 200) return true;
  const retention = cleanedLength / sourceLength;
  return retention >= 0.6 && retention <= 1.25;
}

function resolveLoomTranscriptShareUrl(
  recording: RecordingMediaRow,
): string | null {
  return (
    normalizeLoomShareUrl(recording.sourceWindowTitle ?? "") ??
    normalizeLoomShareUrl(recording.videoUrl ?? "")
  );
}

export async function importLoomTranscriptForRecording({
  db,
  recordingId,
  ownerEmail,
  recording,
  now,
  context,
  replaceTranscript,
}: {
  db: ReturnType<typeof getDb>;
  recordingId: string;
  ownerEmail: string;
  recording: RecordingMediaRow;
  now: string;
  context?: ActionRunContext;
  /** See upsertTranscriptRow: set only by an explicit regenerate. */
  replaceTranscript?: StartedFromTranscript;
}) {
  const shareUrl = resolveLoomTranscriptShareUrl(recording);
  let reason = shareUrl
    ? loomTranscriptUnavailableMessage()
    : "Loom transcript unavailable because this recording is missing its original Loom share URL. Re-import the Loom URL, or upload the original video file to use Clips transcription.";

  if (shareUrl) {
    try {
      const transcript = await fetchLoomTranscript({
        shareUrl,
        durationMs: recording.durationMs,
      });
      if (transcript) {
        const kept = await writeTranscriptOrKeepImport(db, {
          recordingId,
          ownerEmail,
          status: "ready",
          failureReason: null,
          language: transcript.language,
          segmentsJson: JSON.stringify(transcript.segments),
          fullText: transcript.fullText,
          now,
          mediaUpdatedAt: recording.mediaUpdatedAt,
          replaceTranscript,
        });
        if (kept) return kept;
        await writeAppState("refresh-signal", { ts: Date.now() });
        await finalizeEndedMeetingsForRecording(db, recordingId);
        await queueBrainExport(recordingId);
        track(
          "recording_completed",
          {
            app_name: "clips",
            template_name: "clips",
            recording_attempt_id: recordingId,
            output_id: recordingId,
            output_type: "clip",
            duration_s: Math.round((recording.durationMs ?? 0) / 1000),
            has_transcript: true,
            transcription_source: "loom",
          },
          recordingTrackingSource(ownerEmail, context),
        );
        return {
          recordingId,
          status: "ready" as const,
          segments: transcript.segments.length,
          provider: "loom" as const,
        };
      }
    } catch (err) {
      if (err instanceof ForbiddenError || isRecordingMediaChanged(err))
        throw err;
      console.warn(
        `[clips] Loom transcript import failed for ${recordingId}:`,
        (err as Error)?.message ?? String(err),
      );
      reason = loomTranscriptUnavailableMessage();
    }
  }

  const preserved = await preserveReadyTranscriptIfAvailable({
    db,
    recordingId,
    ownerEmail,
    mediaUpdatedAt: recording.mediaUpdatedAt,
  });
  if (preserved) return preserved;

  const kept = await writeTranscriptOrKeepImport(db, {
    recordingId,
    ownerEmail,
    status: "failed",
    failureReason: reason,
    segmentsJson: "[]",
    fullText: "",
    now,
    mediaUpdatedAt: recording.mediaUpdatedAt,
  });
  if (kept) return kept;
  await writeAppState("refresh-signal", { ts: Date.now() });
  return {
    recordingId,
    status: "failed" as const,
    failureReason: reason,
    provider: "loom" as const,
  };
}

async function failAudioOnlyPreparation({
  db,
  recordingId,
  ownerEmail,
  err,
  now,
  currentRetryCount,
  mediaUpdatedAt,
}: {
  db: ReturnType<typeof getDb>;
  recordingId: string;
  ownerEmail: string;
  err: unknown;
  now: string;
  currentRetryCount: number;
  mediaUpdatedAt?: string;
}): Promise<
  | {
      recordingId: string;
      status: "failed";
      failureReason: string;
    }
  | NonNullable<Awaited<ReturnType<typeof preserveReadyTranscriptIfAvailable>>>
> {
  const reason =
    err instanceof AudioOnlyExtractionError
      ? err.message
      : `Failed to prepare audio-only media for transcription: ${
          (err as Error)?.message ?? String(err)
        }`;

  const preserved = await preserveReadyTranscriptIfAvailable({
    db,
    recordingId,
    ownerEmail,
    mediaUpdatedAt,
  });
  if (preserved) return preserved;

  const failureCode = transcriptFailureCodeFor(err);
  const transient = failureCode
    ? isRetryableTranscriptFailure(failureCode)
    : isTransientTranscriptionError(err);
  const nextRetryCount = currentRetryCount + 1;

  const kept = await writeTranscriptOrKeepImport(db, {
    recordingId,
    ownerEmail,
    status: "failed",
    failureReason: reason,
    failureCode: failureCode ?? "UNKNOWN",
    segmentsJson: "[]",
    fullText: "",
    now,
    mediaUpdatedAt,
    ...(transient ? { retryCount: nextRetryCount } : {}),
  });
  if (kept) return kept;
  await writeAppState("refresh-signal", { ts: Date.now() });

  if (transient) {
    scheduleAutoTranscriptRetry({ recordingId, nextRetryCount });
  }

  if (isNoExtractableAudioError(err)) {
    return {
      recordingId,
      status: "failed" as const,
      failureReason: reason,
    };
  }

  throw new Error(reason);
}

async function resolveStoredLanguage(
  db: ReturnType<typeof getDb>,
  recordingId: string,
): Promise<string> {
  const [row] = await db
    .select({ language: schema.recordingTranscripts.language })
    .from(schema.recordingTranscripts)
    .where(eq(schema.recordingTranscripts.recordingId, recordingId))
    .limit(1);
  return row?.language?.trim() || "en";
}

async function generateRecordingMetadata({
  recordingId,
  title,
  titleSource,
  description,
  transcriptText,
}: {
  recordingId: string;
  title: string | null | undefined;
  titleSource: string | null | undefined;
  description: string | null | undefined;
  transcriptText: string;
}): Promise<{ titleQueued: boolean; summaryQueued: boolean }> {
  if (isAutoTitleReplaceable(title, titleSource)) {
    await regenerateTitle.run({
      recordingId,
      transcriptText,
      includeSummary: !description?.trim(),
      automatic: true,
    });
    return {
      titleQueued: true,
      summaryQueued: !description?.trim(),
    };
  }

  if (!description?.trim()) {
    await regenerateSummary.run({ recordingId });
    return { titleQueued: false, summaryQueued: true };
  }

  return { titleQueued: false, summaryQueued: false };
}

async function completeReadyTranscript({
  db,
  recordingId,
  ownerEmail,
  fullText,
  segmentsJson,
  mediaUpdatedAt,
  imported,
  preserved = false,
}: {
  db: ReturnType<typeof getDb>;
  recordingId: string;
  ownerEmail: string;
  fullText: string;
  segmentsJson?: string | null;
  mediaUpdatedAt?: string;
  /** An imported file's cues are the transcript of record, never rewritten. */
  imported: boolean;
  preserved?: boolean;
}): Promise<{
  recordingId: string;
  status: "ready";
  cleaned: boolean;
  provider: "existing" | "native";
  cleanupQueued: boolean;
  titleQueued: boolean;
  summaryQueued: boolean;
  preserved?: true;
}> {
  const [recForTitle] = await db
    .select({
      mediaUpdatedAt: schema.recordings.mediaUpdatedAt,
      title: schema.recordings.title,
      titleSource: schema.recordings.titleSource,
      description: schema.recordings.description,
      durationMs: schema.recordings.durationMs,
    })
    .from(schema.recordings)
    .where(
      and(
        eq(schema.recordings.id, recordingId),
        ownerEmailMatches(schema.recordings.ownerEmail, ownerEmail),
      ),
    )
    .limit(1);

  const normalizedSegments = imported
    ? []
    : normalizeTranscriptSegments({
        segments: parseTranscriptSegments(segmentsJson),
        fullText,
        durationMs: recForTitle?.durationMs,
      });
  if (normalizedSegments.length) {
    const normalizedSegmentsJson = JSON.stringify(normalizedSegments);
    if (normalizedSegmentsJson !== (segmentsJson ?? "[]")) {
      const language = await resolveStoredLanguage(db, recordingId);
      // An import that landed since the caller read this transcript wins, and
      // its text is the one the title and summary must come from.
      const kept = await writeTranscriptOrKeepImport(db, {
        recordingId,
        ownerEmail,
        status: "ready",
        failureReason: null,
        language,
        segmentsJson: normalizedSegmentsJson,
        fullText,
        now: new Date().toISOString(),
        mediaUpdatedAt: mediaUpdatedAt ?? recForTitle?.mediaUpdatedAt,
        rewritesSegmentsJson: segmentsJson ?? "[]",
      });
      if (kept) return kept;
      segmentsJson = normalizedSegmentsJson;
    }
  }

  const metadataPromise = recForTitle
    ? generateRecordingMetadata({
        recordingId,
        title: recForTitle.title,
        titleSource: recForTitle.titleSource,
        description: recForTitle.description,
        transcriptText: fullText,
      }).catch((err: unknown) => {
        console.warn(
          `[clips] native-transcript metadata generation failed for ${recordingId}:`,
          (err as Error)?.message ?? String(err),
        );
        return { titleQueued: false, summaryQueued: false };
      })
    : Promise.resolve({ titleQueued: false, summaryQueued: false });

  const metadataResult = await metadataPromise;

  if (!recForTitle) {
    console.warn(
      `[clips] recording metadata generation skipped because ${recordingId} was not found`,
    );
  }

  if (metadataResult.titleQueued) {
    console.log(
      `[clips] transcript-backed title generation completed or queued for ${recordingId}`,
    );
  }
  if (metadataResult.summaryQueued) {
    console.log(
      `[clips] transcript-backed summary generation queued for ${recordingId}`,
    );
  }

  await writeAppState("refresh-signal", { ts: Date.now() });
  await finalizeEndedMeetingsForRecording(db, recordingId);
  await queueBrainExport(recordingId);

  return {
    recordingId,
    status: "ready",
    cleaned: false,
    provider: segmentsJson && segmentsJson !== "[]" ? "existing" : "native",
    cleanupQueued: false,
    titleQueued: metadataResult.titleQueued,
    summaryQueued: metadataResult.summaryQueued,
    ...(preserved ? { preserved: true as const } : {}),
  };
}

async function preserveReadyTranscriptIfAvailable({
  db,
  recordingId,
  ownerEmail,
  mediaUpdatedAt,
  allowLikelyLanguageMismatch = true,
}: {
  db: ReturnType<typeof getDb>;
  recordingId: string;
  ownerEmail: string;
  mediaUpdatedAt?: string;
  allowLikelyLanguageMismatch?: boolean;
}): Promise<{
  recordingId: string;
  status: "ready";
  cleaned: boolean;
  provider: "existing" | "native";
  cleanupQueued: boolean;
  titleQueued: boolean;
  summaryQueued: boolean;
  preserved?: true;
} | null> {
  const [current] = await db
    .select({
      status: schema.recordingTranscripts.status,
      fullText: schema.recordingTranscripts.fullText,
      segmentsJson: schema.recordingTranscripts.segmentsJson,
      language: schema.recordingTranscripts.language,
      source: schema.recordingTranscripts.source,
    })
    .from(schema.recordingTranscripts)
    .where(eq(schema.recordingTranscripts.recordingId, recordingId))
    .limit(1);

  if (current?.status === "ready" && current.fullText?.trim()) {
    if (
      !allowLikelyLanguageMismatch &&
      current.source !== IMPORTED_TRANSCRIPT_SOURCE &&
      isLikelyMismatchedTranscriptLanguage(current.language, current.fullText)
    ) {
      console.warn(
        `[clips] Ready transcript for ${recordingId} looks language-mismatched (${current.language}); retrying cloud transcription instead of preserving it.`,
      );
      return null;
    }
    console.log(
      `[clips] Keeping ready native transcript for ${recordingId}; cloud fallback result ignored`,
    );
    return completeReadyTranscript({
      db,
      recordingId,
      ownerEmail,
      fullText: current.fullText,
      segmentsJson: current.segmentsJson,
      mediaUpdatedAt,
      imported: current.source === IMPORTED_TRANSCRIPT_SOURCE,
      preserved: true,
    });
  }

  return null;
}

const requestTranscriptAction = defineAction({
  description:
    "Ensure a recording has a transcript, or explicitly regenerate it from the recording media. Preserves native Web Speech/macOS Speech transcripts unless regenerate is true, then uses Builder.io managed transcription as the cloud fallback.",
  schema: z.object({
    recordingId: z.string().describe("Recording ID"),
    force: z
      .boolean()
      .optional()
      .describe(
        "Bypass the recent pending guard for explicit retries or the finalize-recording background worker.",
      ),
    regenerate: z
      .boolean()
      .optional()
      .describe(
        'Generate a fresh transcript from the recording media even when a ready transcript already exists. The existing ready transcript is kept if regeneration fails. Regenerating replaces an imported transcript, so ask the user first when get-recording-player-data shows transcript.source "imported".',
      ),
    replaceImportId: z
      .string()
      .min(1)
      .max(128)
      .nullable()
      .optional()
      .describe(
        "With regenerate: transcript.importId from get-recording-player-data for the transcript the user agreed to replace (null when it was not imported). A newer import is then kept. Omit to use the transcript current when the request is accepted.",
      ),
    retryAttempt: z
      .number()
      .int()
      .positive()
      .optional()
      .describe(
        "Internal — set only by the bounded automatic retry scheduler after a transient failure (ffmpeg timeout, transient provider error). Do not set this when calling request-transcript manually or from the agent; omitting it means the retry budget never applies to this call.",
      ),
  }),
  needsApproval: async (args, ctx) =>
    isOutsideAgentCall(ctx) &&
    args.regenerate === true &&
    (await resolveAccess("recording", args.recordingId)) !== null &&
    (await hasImportedTranscript(args.recordingId)),
  mcpTool: "search",
  run: async (args, context?: ActionRunContext) => {
    const access = assertRecordingNotExpired(
      await assertAccess("recording", args.recordingId, "editor"),
    );

    const db = getDb();

    if (context?.caller === "tool" || context?.caller === "frontend") {
      assertTranscribableRecordingMedia(access.resource);
      const existingRows = await db
        .select({
          status: schema.recordingTranscripts.status,
          updatedAt: schema.recordingTranscripts.updatedAt,
          importId: schema.recordingTranscripts.importId,
        })
        .from(schema.recordingTranscripts)
        .where(eq(schema.recordingTranscripts.recordingId, args.recordingId))
        .limit(1);
      const [existingTranscript] = existingRows;
      if (
        existingTranscript &&
        isRecentlyPendingTranscript(existingTranscript)
      ) {
        console.log(
          `[clips] Transcript already pending for ${args.recordingId}; skipping duplicate agent request.`,
        );
        return {
          recordingId: args.recordingId,
          status: "pending" as const,
          skipped: true,
          reason: "already-pending",
        };
      }

      // Only a regeneration or a clip without a ready transcript needs the
      // cloud; a ready one still queues for its title and summary work.
      if (
        args.regenerate ||
        !existingRows.some((row) => row.status === "ready")
      ) {
        const cloudAccess = await resolveCloudTranscriptionAccess();
        if (cloudAccess === "unavailable") {
          fail(transcriptFailureMessage("CLOUD_UNCONFIGURED"), {
            errorCode: "ai_model_unavailable",
            statusCode: 409,
          });
        }
        if (cloudAccess === "unknown") {
          fail(
            "Couldn't check the Builder connection. Try again in a moment.",
            {
              errorCode: "ai_model_lookup_unavailable",
              statusCode: 503,
            },
          );
        }
      }

      await dispatchPostFinalizeJob({
        recordingId: args.recordingId,
        kind: "transcript",
        // Pinned now, not when the worker starts, so an import that lands
        // while the job waits is not replaced.
        ...(args.regenerate
          ? {
              regenerate: true,
              replaceImportId:
                args.replaceImportId !== undefined
                  ? args.replaceImportId
                  : (existingTranscript?.importId ?? null),
            }
          : {}),
      });
      return {
        recordingId: args.recordingId,
        status: "pending" as const,
        queued: true,
        regenerate: Boolean(args.regenerate),
        provider: "background" as const,
      };
    }

    const ownerEmail = access.resource.ownerEmail;
    const now = new Date().toISOString();

    let builderError: string | null = null;
    let builderFailureCode: TranscriptFailureCode = "CLOUD_FAILED";
    let audioMediaPromise: Promise<AudioOnlyTranscriptionMedia> | null = null;

    const getAudioMedia = (
      rec: RecordingMediaRow,
    ): Promise<AudioOnlyTranscriptionMedia> => {
      const videoUrl = rec.videoUrl;
      if (!videoUrl) throw new Error("Recording has no videoUrl");
      if (rec.hasAudio === false) {
        throw new AudioOnlyExtractionError(
          "NO_AUDIO_SAVED",
          transcriptFailureMessage("NO_AUDIO_SAVED"),
        );
      }
      audioMediaPromise ??= prepareRecordingTranscriptionAudio({
        recordingId: args.recordingId,
        videoUrl,
        storageMode: rec.storageMode ?? null,
        ...(meetingAudio
          ? {
              extractor: withStereoChannelLevels(extractAudioOnlyWithFfmpeg),
            }
          : {}),
        timeouts: {
          downloadMs: recordingMediaFetchTimeoutMs(
            rec.videoSizeBytes,
            rec.durationMs,
          ),
          extractionMs: audioExtractionTimeoutMs(
            estimatedRecordingMediaBytes(rec.videoSizeBytes, rec.durationMs),
          ),
        },
      });
      return audioMediaPromise;
    };

    const [recordingState] = await db
      .select({
        mediaUpdatedAt: schema.recordings.mediaUpdatedAt,
        status: schema.recordingTranscripts.status,
        fullText: schema.recordingTranscripts.fullText,
        segmentsJson: schema.recordingTranscripts.segmentsJson,
        updatedAt: schema.recordingTranscripts.updatedAt,
        language: schema.recordingTranscripts.language,
        retryCount: schema.recordingTranscripts.retryCount,
        source: schema.recordingTranscripts.source,
        importId: schema.recordingTranscripts.importId,
      })
      .from(schema.recordings)
      .leftJoin(
        schema.recordingTranscripts,
        eq(schema.recordingTranscripts.recordingId, schema.recordings.id),
      )
      .where(eq(schema.recordings.id, args.recordingId))
      .limit(1);
    if (!recordingState) {
      fail(`Recording not found: ${args.recordingId}`, {
        errorCode: "recording_not_found",
        statusCode: 404,
      });
    }
    const mediaUpdatedAt = recordingState.mediaUpdatedAt;
    const existingNativeTranscript = recordingState.status
      ? recordingState
      : undefined;

    const meetingAudio = await hasMeetingAudioLayout(
      args.recordingId,
      ownerEmail,
    );
    const currentRetryCount = existingNativeTranscript?.retryCount ?? 0;
    const hasReadyTranscriptText = Boolean(
      existingNativeTranscript?.status === "ready" &&
      existingNativeTranscript.fullText?.trim(),
    );
    const regeneratingReadyTranscript = Boolean(
      args.regenerate && hasReadyTranscriptText,
    );
    const regeneratingFrom: StartedFromTranscript | undefined =
      regeneratingReadyTranscript
        ? {
            importId:
              args.replaceImportId !== undefined
                ? args.replaceImportId
                : (existingNativeTranscript?.importId ?? null),
            updatedAt: existingNativeTranscript?.updatedAt ?? null,
          }
        : undefined;
    if (args.retryAttempt !== undefined) {
      console.log(
        `[clips] auto-retry transcription attempt ${args.retryAttempt} for ${args.recordingId}`,
      );
    }

    if (
      !args.regenerate &&
      existingNativeTranscript?.status === "ready" &&
      existingNativeTranscript.fullText?.trim()
    ) {
      if (
        existingNativeTranscript.source !== IMPORTED_TRANSCRIPT_SOURCE &&
        isLikelyMismatchedTranscriptLanguage(
          existingNativeTranscript.language,
          existingNativeTranscript.fullText,
        )
      ) {
        console.warn(
          `[clips] Ready transcript for ${args.recordingId} looks language-mismatched (${existingNativeTranscript.language}); retrying transcription instead of preserving it.`,
        );
      } else {
        return completeReadyTranscript({
          db,
          recordingId: args.recordingId,
          ownerEmail,
          fullText: existingNativeTranscript.fullText,
          segmentsJson: existingNativeTranscript.segmentsJson,
          mediaUpdatedAt,
          imported:
            existingNativeTranscript.source === IMPORTED_TRANSCRIPT_SOURCE,
        });
      }
    }

    // A no-speech result is settled for callers that did not ask to redo it, so
    // they don't pay for another provider run. A forced request is the user's
    // Retry on the "No speech detected" panel and still runs.
    if (
      !args.force &&
      !args.regenerate &&
      existingNativeTranscript?.status === "ready" &&
      !existingNativeTranscript.fullText?.trim() &&
      (existingNativeTranscript.segmentsJson ?? "[]").trim() === "[]"
    ) {
      return {
        recordingId: args.recordingId,
        status: "ready" as const,
        skipped: true,
        reason: "no-speech",
      };
    }

    // Past here the transcript comes from the recording's audio. A ready
    // transcript, such as an imported one on a YouTube clip, was kept above,
    // so the follow-up job import-transcript queues still fills its summary.
    assertTranscribableRecordingMedia(access.resource);

    if (
      !args.force &&
      existingNativeTranscript &&
      isRecentlyPendingTranscript(existingNativeTranscript)
    ) {
      console.log(
        `[clips] Transcript already pending for ${args.recordingId}; skipping duplicate request.`,
      );
      return {
        recordingId: args.recordingId,
        status: "pending" as const,
        skipped: true,
        reason: "already-pending",
      };
    }

    const cloudAccess = await resolveCloudTranscriptionAccess();
    if (cloudAccess === "unknown") {
      builderError = "Builder credential lookup is temporarily unavailable.";
    }
    if (cloudAccess === "available") {
      if (!regeneratingReadyTranscript && !(meetingAudio && args.regenerate)) {
        const kept = await writeTranscriptOrKeepImport(db, {
          recordingId: args.recordingId,
          ownerEmail,
          status: "pending",
          failureReason: null,
          now,
          mediaUpdatedAt,
        });
        if (kept) return kept;
        await writeAppState("refresh-signal", { ts: Date.now() });
      }

      const [rec] = await db
        .select({
          mediaUpdatedAt: schema.recordings.mediaUpdatedAt,
          videoUrl: schema.recordings.videoUrl,
          storageMode: schema.recordings.storageMode,
          videoFormat: schema.recordings.videoFormat,
          videoSizeBytes: schema.recordings.videoSizeBytes,
          hasAudio: schema.recordings.hasAudio,
          sourceAppName: schema.recordings.sourceAppName,
          sourceWindowTitle: schema.recordings.sourceWindowTitle,
          durationMs: schema.recordings.durationMs,
          title: schema.recordings.title,
        })
        .from(schema.recordings)
        .where(eq(schema.recordings.id, args.recordingId))
        .limit(1);
      if (!rec || !rec.videoUrl) {
        const reason = "Recording has no videoUrl";
        const preserved = await preserveReadyTranscriptIfAvailable({
          db,
          recordingId: args.recordingId,
          ownerEmail,
          mediaUpdatedAt,
        });
        if (preserved) return preserved;
        const kept = await writeTranscriptOrKeepImport(db, {
          recordingId: args.recordingId,
          ownerEmail,
          status: "failed",
          failureReason: reason,
          now,
          mediaUpdatedAt,
        });
        if (kept) return kept;
        await writeAppState("refresh-signal", { ts: Date.now() });
        throw new Error(reason);
      }
      if (isLoomRecording(rec)) {
        return importLoomTranscriptForRecording({
          db,
          recordingId: args.recordingId,
          ownerEmail,
          recording: rec,
          now,
          context,
          replaceTranscript: regeneratingFrom,
        });
      }

      let audioMedia: AudioOnlyTranscriptionMedia;
      const extractionStartedAt = Date.now();
      try {
        audioMedia = await withPendingTranscriptHeartbeat(
          db,
          args.recordingId,
          async () => {
            const media = await getAudioMedia(rec);
            assertAudioHasAudibleSignal(media);
            return media;
          },
        );
      } catch (err) {
        return failAudioOnlyPreparation({
          db,
          recordingId: args.recordingId,
          ownerEmail,
          err,
          now,
          currentRetryCount,
          mediaUpdatedAt,
        });
      }

      console.log("[clips] transcription audio prepared", {
        recordingId: args.recordingId,
        chunks: audioMedia.chunks.length,
        audioBytes: audioMedia.chunks.reduce(
          (total, chunk) => total + chunk.audioBytes.byteLength,
          0,
        ),
        elapsedMs: Date.now() - extractionStartedAt,
      });

      try {
        const startedAt = Date.now();
        const chunkResults = await withPendingTranscriptHeartbeat(
          db,
          args.recordingId,
          () =>
            transcribeAudioChunks({
              chunks: audioMedia.chunks,
              isRetryable: isTransientTranscriptionError,
              transcribe: (chunk) =>
                transcribeWithBuilderModelFallback({
                  audioBytes: chunk.audioBytes,
                  mimeType: audioMedia.mimeType,
                  diarize: true,
                  instructions: SPEECH_ONLY_TRANSCRIPTION_INSTRUCTIONS,
                  timeoutMs: builderTranscriptionTimeoutMs(chunk.durationMs),
                }),
            }),
        );

        const levels = audioMedia.channelLevels;
        const owner = levels
          ? await ownerSpeakerName(args.recordingId, ownerEmail)
          : null;
        const normalizedTranscript = joinChunkTranscripts(
          audioMedia.chunks,
          chunkResults,
          meetingAudio
            ? (segments) =>
                levels && owner
                  ? attributeOwnerSpeech(segments, levels, owner)
                  : segments
            : undefined,
        );
        const fullText = normalizedTranscript.fullText;

        if (!regeneratingReadyTranscript && !(meetingAudio && fullText)) {
          const preserved = await preserveReadyTranscriptIfAvailable({
            db,
            recordingId: args.recordingId,
            ownerEmail,
            mediaUpdatedAt,
            allowLikelyLanguageMismatch: false,
          });
          if (preserved) return preserved;
        }

        if (!fullText) {
          await writeTranscriptCleanupState(args.recordingId, {
            status: "builder-transcription-empty",
            provider: BUILDER_GEMINI_TRANSCRIPTION_MODEL,
            failureReason: "Builder transcription returned no speech.",
          });
          // The provider answered; there was nothing to say. A transcript that
          // already has text, whether regenerated or retried as language
          // mismatched, is never replaced with an empty one: it falls through
          // to keep the existing transcript.
          if (!hasReadyTranscriptText) {
            const kept = await writeTranscriptOrKeepImport(db, {
              recordingId: args.recordingId,
              ownerEmail,
              status: "ready",
              failureReason: null,
              language: normalizedTranscript.language ?? "en",
              segmentsJson: "[]",
              fullText: "",
              now,
              mediaUpdatedAt,
            });
            if (kept) return kept;
            await writeAppState("refresh-signal", { ts: Date.now() });
            await clearBuilderCreditsExhausted();
            track(
              "recording_completed",
              {
                app_name: "clips",
                template_name: "clips",
                recording_attempt_id: args.recordingId,
                output_id: args.recordingId,
                output_type: "clip",
                duration_s: Math.round(rec.durationMs / 1000),
                has_transcript: false,
                transcription_source: "builder",
              },
              recordingTrackingSource(ownerEmail, context),
            );
            return {
              recordingId: args.recordingId,
              status: "ready" as const,
              segments: 0,
              provider: "builder",
            };
          }
          builderError = "Builder transcription returned no speech.";
        }

        if (fullText) {
          const kept = await writeTranscriptOrKeepImport(db, {
            recordingId: args.recordingId,
            ownerEmail,
            status: "ready",
            failureReason: null,
            language: normalizedTranscript.language ?? "en",
            meetingAudio,
            segmentsJson: JSON.stringify(normalizedTranscript.segments),
            fullText,
            now,
            mediaUpdatedAt,
            replaceTranscript: regeneratingFrom,
          });
          if (kept) return kept;
          await writeAppState("refresh-signal", { ts: Date.now() });
          await finalizeEndedMeetingsForRecording(db, args.recordingId);
          await queueBrainExport(args.recordingId);
          await clearBuilderCreditsExhausted();
          if (!regeneratingReadyTranscript) {
            track(
              "recording_completed",
              {
                app_name: "clips",
                template_name: "clips",
                recording_attempt_id: args.recordingId,
                output_id: args.recordingId,
                output_type: "clip",
                duration_s: Math.round((rec.durationMs ?? 0) / 1000),
                has_transcript: true,
                transcription_source: "builder",
              },
              recordingTrackingSource(ownerEmail, context),
            );
          }

          const [freshRec] = await db
            .select({
              title: schema.recordings.title,
              titleSource: schema.recordings.titleSource,
              description: schema.recordings.description,
            })
            .from(schema.recordings)
            .where(eq(schema.recordings.id, args.recordingId))
            .limit(1);
          if (freshRec) {
            try {
              await generateRecordingMetadata({
                recordingId: args.recordingId,
                title: freshRec.title,
                titleSource: freshRec.titleSource,
                description: freshRec.description,
                transcriptText: fullText,
              });
            } catch (delegateErr) {
              console.warn(
                `[clips] automatic metadata generation failed for ${args.recordingId}:`,
                (delegateErr as Error).message,
              );
            }
          }

          const elapsedMs = Date.now() - startedAt;
          console.log(
            `Transcribed recording ${args.recordingId} via builder in ${elapsedMs}ms (${audioMedia.chunks.length} parts, ${normalizedTranscript.segments.length} segments)`,
          );
          return {
            recordingId: args.recordingId,
            status: "ready" as const,
            segments: normalizedTranscript.segments.length,
            provider: "builder",
          };
        }
      } catch (err) {
        if (err instanceof ForbiddenError) throw err;
        if (isRecordingMediaChanged(err)) {
          if (!regeneratingReadyTranscript) {
            const kept = await writeTranscriptOrKeepImport(db, {
              recordingId: args.recordingId,
              ownerEmail,
              status: "failed",
              failureReason: transcriptFailureMessage("CLOUD_FAILED"),
              failureCode: "CLOUD_FAILED",
              now,
              mediaUpdatedAt,
              retryCount: currentRetryCount + 1,
            });
            if (kept) return kept;
            await writeAppState("refresh-signal", { ts: Date.now() });
          }
          throw err;
        }
        const reason = (err as Error).message;
        const details = serializeError(err);
        const chunkErr = err instanceof ChunkTranscriptionError ? err : null;
        if (chunkErr) builderFailureCode = "CHUNK_FAILED";
        if (isBuilderCreditsExhaustedMessage(reason)) {
          await noteBuilderCreditsExhausted({
            source: "transcription",
            message: reason,
          });
          builderError = reason;
          console.warn(
            `[clips] Builder credits exhausted for ${args.recordingId}; preserving native transcript if present.`,
          );
        } else {
          builderError = reason;
          console.warn(
            `[clips] Builder transcription failed for ${args.recordingId}: ${summarizeError(err)}. Preserving native transcript if present.`,
          );
          if (verboseTranscriptErrors()) {
            console.warn(
              "[clips] Builder transcription error details",
              serializeError(err, { includeStack: true }),
            );
          }
        }
        await writeTranscriptCleanupState(args.recordingId, {
          status: "builder-transcription-failed",
          provider: BUILDER_GEMINI_TRANSCRIPTION_MODEL,
          failureReason: reason,
          details,
          ...(chunkErr
            ? {
                chunkIndex: chunkErr.chunkIndex,
                chunkCount: chunkErr.chunkCount,
              }
            : {}),
        });
      }
    }

    const preserved = await preserveReadyTranscriptIfAvailable({
      db,
      recordingId: args.recordingId,
      ownerEmail,
      mediaUpdatedAt,
    });
    if (preserved) return preserved;

    const reason = builderError
      ? "No native transcript was captured, and Builder transcription could not finish. Retry transcription or check Builder connection and recording audio."
      : "No transcript was captured by native speech recognition, and Builder transcription is not configured.";
    const cloudTransient =
      cloudAccess === "unknown" ||
      (builderError
        ? isTransientTranscriptionError(new Error(builderError))
        : false);
    const cloudNextRetryCount = currentRetryCount + 1;
    const kept = await writeTranscriptOrKeepImport(db, {
      recordingId: args.recordingId,
      ownerEmail,
      status: "failed",
      failureReason: reason,
      failureCode: builderError ? builderFailureCode : "CLOUD_UNCONFIGURED",
      now,
      mediaUpdatedAt,
      ...(cloudTransient ? { retryCount: cloudNextRetryCount } : {}),
    });
    if (kept) return kept;
    track(
      "recording_transcription_failed",
      {
        failure_code: builderError ? builderFailureCode : "CLOUD_UNCONFIGURED",
        stage: "transcription",
        retryable: cloudTransient,
        output_id: args.recordingId,
        output_type: "clip",
      },
      recordingTrackingSource(ownerEmail, context),
    );
    await writeAppState("refresh-signal", { ts: Date.now() });
    if (cloudTransient) {
      scheduleAutoTranscriptRetry({
        recordingId: args.recordingId,
        nextRetryCount: cloudNextRetryCount,
      });
    }
    console.warn(`[clips] ${reason}`);
    return {
      recordingId: args.recordingId,
      status: "failed" as const,
      failureReason: reason,
    };
  },
});

/**
 * Writes an automatic transcript or failure. When the write is refused
 * because an imported transcript landed after the caller's last check,
 * returns that transcript's result so the caller reports it instead.
 */
async function writeTranscriptOrKeepImport(
  db: ReturnType<typeof getDb>,
  row: Parameters<typeof upsertTranscriptRow>[1],
) {
  if (await upsertTranscriptRow(db, row)) return null;
  const kept = await preserveReadyTranscriptIfAvailable({
    db,
    recordingId: row.recordingId,
    ownerEmail: row.ownerEmail,
    mediaUpdatedAt: row.mediaUpdatedAt,
  });
  // A refused write means an import landed, the rewrite's source changed, or
  // the row was deleted. Only a ready transcript with text can be kept; without
  // one, carrying on would report work that wasn't saved.
  if (!kept) {
    fail(
      `Transcript row for ${row.recordingId} changed or was removed while saving`,
      { errorCode: "transcript_removed", statusCode: 409 },
    );
  }
  return kept;
}

async function upsertTranscriptRow(
  db: ReturnType<typeof getDb>,
  row: {
    recordingId: string;
    ownerEmail: string;
    status: "pending" | "ready" | "failed";
    failureReason: string | null;
    failureCode?: TranscriptFailureCode | null;
    language?: string;
    segmentsJson?: string;
    fullText?: string;
    now: string;
    mediaUpdatedAt?: string;
    retryCount?: number;
    /**
     * Set only by an explicit regenerate: the transcript it started from. It
     * may replace that transcript even if imported, but not an import that
     * lands while it runs.
     */
    replaceTranscript?: StartedFromTranscript;
    /**
     * The stored segments a reshaping of the same words was built from. Writing
     * it over anything else would restore what changed since, such as audio the
     * user just removed.
     */
    rewritesSegmentsJson?: string;
    meetingAudio?: boolean;
  },
): Promise<boolean> {
  let expectedMediaUpdatedAt = row.mediaUpdatedAt;
  if (!expectedMediaUpdatedAt) {
    const [recording] = await db
      .select({ mediaUpdatedAt: schema.recordings.mediaUpdatedAt })
      .from(schema.recordings)
      .where(eq(schema.recordings.id, row.recordingId))
      .limit(1);
    if (!recording) {
      fail(`Recording not found: ${row.recordingId}`, {
        errorCode: "recording_not_found",
        statusCode: 404,
      });
    }
    expectedMediaUpdatedAt = recording.mediaUpdatedAt;
  }

  const retryCount = row.status === "ready" ? 0 : (row.retryCount ?? undefined);
  const updatedAt = new Date().toISOString();
  const t = schema.recordingTranscripts;
  const set = {
    ownerEmail: row.ownerEmail,
    status: row.status,
    failureReason: row.failureReason,
    failureCode: row.status === "failed" ? (row.failureCode ?? null) : null,
    ...(row.language ? { language: row.language } : {}),
    ...(row.segmentsJson ? { segmentsJson: row.segmentsJson } : {}),
    ...(row.fullText !== undefined ? { fullText: row.fullText } : {}),
    ...(retryCount !== undefined ? { retryCount } : {}),
    ...(row.replaceTranscript ? { source: null, importId: null } : {}),
    ...(row.meetingAudio ? { source: "meeting-audio" as const } : {}),
    updatedAt,
  };
  const replaceImportId = row.replaceTranscript?.importId;
  const replaceable = replaceImportId
    ? or(notImportedTranscript(), eq(t.importId, replaceImportId))
    : notImportedTranscript();

  return db.transaction(async (tx) => {
    const [locked] = await tx
      .select({
        id: schema.recordings.id,
        ownerEmail: schema.recordings.ownerEmail,
        expiresAt: schema.recordings.expiresAt,
      })
      .from(schema.recordings)
      .where(
        and(
          eq(schema.recordings.id, row.recordingId),
          eq(schema.recordings.mediaUpdatedAt, expectedMediaUpdatedAt),
        ),
      )
      .for("update");
    if (!locked) {
      fail(
        "The Clip media changed while transcription was running. Retry transcription.",
        {
          errorCode: "recording_media_changed",
          statusCode: 409,
        },
      );
    }

    assertRecordingNotExpiredForEmail(locked, getCurrentOwnerEmail());

    const lockCurrent = () =>
      tx
        .select()
        .from(t)
        .where(eq(t.recordingId, row.recordingId))
        .for("update")
        .then((rows) => rows[0]);
    let current = await lockCurrent();
    if (!current) {
      const inserted = await tx
        .insert(t)
        .values({
          recordingId: row.recordingId,
          ownerEmail: row.ownerEmail,
          language: row.language ?? "en",
          segmentsJson: row.segmentsJson ?? "[]",
          fullText: row.fullText ?? "",
          status: row.status,
          failureReason: row.failureReason,
          failureCode:
            row.status === "failed" ? (row.failureCode ?? null) : null,
          retryCount: retryCount ?? 0,
          ...(row.meetingAudio ? { source: "meeting-audio" as const } : {}),
          createdAt: row.now,
          updatedAt,
        })
        .onConflictDoNothing({ target: t.recordingId })
        .returning({ recordingId: t.recordingId });
      if (inserted.length > 0) return true;
      // An import or another pass created the row since the read; it takes
      // the same guarded update as any existing row.
      current = await lockCurrent();
      if (!current) return false;
    }
    if (
      row.rewritesSegmentsJson !== undefined &&
      current.segmentsJson !== row.rewritesSegmentsJson
    ) {
      return false;
    }
    if (row.meetingAudio && row.segmentsJson && current.segmentsJson) {
      const prior = readSegmentEntries(current.segmentsJson);
      if (!prior) {
        fail("Could not read the previous meeting transcript.", {
          errorCode: "unreadable_transcript",
          statusCode: 409,
        });
      }
      const earlier = prior.filter((entry) => entry.recovered === true);
      if (earlier.length) {
        const offset = earlier.reduce(
          (end, entry) => Math.max(end, entry.endMs),
          0,
        );
        const speech = readSegmentEntries(row.segmentsJson);
        if (!speech)
          fail("Could not read the new meeting transcript.", {
            errorCode: "unreadable_transcript",
            statusCode: 409,
          });
        set.segmentsJson = JSON.stringify([
          ...earlier,
          ...speech.map((entry) => ({
            ...entry,
            startMs: entry.startMs + offset,
            endMs: entry.endMs + offset,
          })),
        ]);
        set.fullText = [speakerLabeledText(earlier), row.fullText].join("\n\n");
      }
    }
    const updated = await tx
      .update(t)
      .set(set)
      .where(
        and(
          eq(t.recordingId, row.recordingId),
          replaceable,
          row.replaceTranscript &&
            !(row.meetingAudio && !current.source && !replaceImportId)
            ? row.replaceTranscript.updatedAt === null
              ? isNull(t.updatedAt)
              : eq(t.updatedAt, row.replaceTranscript.updatedAt)
            : undefined,
        ),
      )
      .returning({ recordingId: t.recordingId });
    if (updated.length === 0) return false;
    // An explicit regenerate replaces the whole transcript, like an import,
    // so it always keeps the one it replaces: the same words can still carry
    // an imported transcript's timings, speakers, language and source. Other
    // writes keep one only when they take its words away, by replacing them
    // or hiding them behind another status; rewriting only the cue shapes of
    // the same words replaces nothing.
    if (
      hasTranscriptContent(current) &&
      (row.replaceTranscript ||
        set.status !== "ready" ||
        (set.fullText !== undefined &&
          set.fullText.trim() !== current.fullText.trim()))
    ) {
      await saveTranscriptVersion(tx, current, {
        reason: row.replaceTranscript ? "regenerate" : "automatic",
        replacedBy: null,
      });
    }
    return true;
  });
}

export default requestTranscriptAction;
