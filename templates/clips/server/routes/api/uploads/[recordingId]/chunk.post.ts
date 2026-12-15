import {
  compareAndSetAppState,
  deleteAppState,
  readAppState,
  writeAppState,
} from "@agent-native/core/application-state";
import {
  captureError,
  readBrowserSessionIdHeader,
  getAppConfig,
  runWithRequestContext,
} from "@agent-native/core/server";
import { classifyTrackingFailure, track } from "@agent-native/core/tracking";
import { normalizeChunkUploadNumber } from "@shared/recording-core.js";
import { MAX_UPLOAD_BYTES as MAX_RECORDING_UPLOAD_BYTES } from "@shared/upload-limits.js";
import { and, eq, inArray, isNull } from "drizzle-orm";
import {
  createError,
  defineEventHandler,
  getHeader,
  getRouterParam,
  getQuery,
  readRawBody,
  setResponseStatus,
  type H3Event,
} from "h3";

import finalizeRecording from "../../../../../actions/finalize-recording.js";
import { recordingCaptureMetadataSchema } from "../../../../../actions/lib/capture-metadata-schema.js";
import { getDb, schema } from "../../../../db/index.js";
import { refuseContentUploadChunk } from "../../../../lib/content-uploads.js";
import { debugLog } from "../../../../lib/debug.js";
import { mediaVerificationStateKey } from "../../../../lib/media-verification-state.js";
import { reconcileMeetingOnRecordingFailedBestEffort } from "../../../../lib/reconcile-meeting-on-finalize.js";
import {
  finalizeFailureTracking,
  hostedStorageAuthFailure,
  recordingTrackingSource,
  trackRecordingFailure,
} from "../../../../lib/recording-failures.js";
import {
  deleteRecordingChunks,
  recordingUploadBrowserSessionId,
  recordingUploadStateMatchesAttempt,
  recordingUploadStateForAttempt,
  recordingUploadStateForAttemptIfCurrent,
  sumRecordingChunkBytes,
} from "../../../../lib/recording-upload-state.js";
import {
  getEventOwnerContext,
  ownerEmailMatches,
} from "../../../../lib/recordings.js";
import {
  compareAndSetResumableSession,
  deleteResumableSession,
  getResumableSession,
  type StoredResumableSession,
} from "../../../../lib/resumable-session.js";
import { abortResumableUploadSession } from "../../../../lib/resumable-upload-cleanup.js";
import { resolveResumableUploadProvider } from "../../../../lib/resumable-upload-provider.js";
import { recordSourceHeadFromFirstChunk } from "../../../../lib/source-fingerprint.js";
import { isStreamingUploadDisabled } from "../../../../lib/streaming-upload-mode.js";
import {
  markHostedCleanupConfirmed,
  renewUploadLease,
  type UploadLeaseResult,
} from "../../../../lib/upload-lease.js";
import {
  allowsSqlRecordingChunkScratch,
  HOSTED_STORAGE_UNAVAILABLE_REASON,
  releaseHostedClipRecording,
  shouldRejectVideoUploadWithoutStorage,
  STORAGE_SETUP_REQUIRED_REASON,
  VideoStorageStatusUnavailableError,
} from "../../../../lib/video-storage.js";

function recordingTooLargeReason(maxBytes: number): string {
  return `Recording exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB size limit. Please record a shorter clip.`;
}

const MAX_CHUNK_BYTES = 4 * 1024 * 1024;
const RETRY_OWNERSHIP_HEARTBEAT_MS = 10 * 1000;

async function persistRecordingUploadSession(params: {
  key: string;
  attempt: {
    recordingId: string;
    uploadAttemptId: string | null;
    uploadGenerationId: string | null;
  };
  browserSessionId: string;
}): Promise<
  | { outcome: "persisted" }
  | { outcome: "stale_attempt" }
  | { outcome: "contention" }
  | { outcome: "unavailable" }
> {
  const readCurrentState = async (): Promise<
    { readable: true; state: unknown } | { readable: false }
  > => {
    try {
      return { readable: true, state: await readAppState(params.key) };
    } catch (error) {
      console.warn(
        "[chunk] failed to read upload state while persisting browser session attribution; continuing with request session:",
        {
          recordingId: params.attempt.recordingId,
          err: error instanceof Error ? error.message : String(error),
        },
      );
      return { readable: false };
    }
  };
  const initialState = await readCurrentState();
  if (!initialState.readable) return { outcome: "unavailable" };
  let currentState = initialState.state;
  for (let retry = 0; retry < 3; retry += 1) {
    if (recordingUploadBrowserSessionId(currentState, params.attempt)) {
      return { outcome: "persisted" };
    }
    const nextState = recordingUploadStateForAttemptIfCurrent({
      state: currentState,
      attempt: params.attempt,
      browserSessionId: params.browserSessionId,
    });
    if (!nextState) return { outcome: "stale_attempt" };
    const expectedState =
      currentState && typeof currentState === "object"
        ? (currentState as Record<string, unknown>)
        : null;
    try {
      if (await compareAndSetAppState(params.key, expectedState, nextState)) {
        return { outcome: "persisted" };
      }
    } catch (error) {
      console.warn(
        "[chunk] failed to persist browser session attribution; continuing with request session:",
        {
          recordingId: params.attempt.recordingId,
          err: error instanceof Error ? error.message : String(error),
        },
      );
      return { outcome: "unavailable" };
    }
    const retryState = await readCurrentState();
    if (!retryState.readable) return { outcome: "unavailable" };
    currentState = retryState.state;
  }
  const sameAttempt = recordingUploadStateForAttemptIfCurrent({
    state: currentState,
    attempt: params.attempt,
    browserSessionId: params.browserSessionId,
  });
  if (!sameAttempt) return { outcome: "stale_attempt" };
  return recordingUploadBrowserSessionId(currentState, params.attempt)
    ? { outcome: "persisted" }
    : { outcome: "contention" };
}

async function relayWithRetryOwnershipHeartbeat<T>(
  recordingId: string,
  attemptId: string | null,
  generationId: string | null,
  relay: () => Promise<T>,
): Promise<{ result: T; ownershipFailure: UploadLeaseResult | Error | null }> {
  if (attemptId === null)
    return { result: await relay(), ownershipFailure: null };
  let ownershipFailure: UploadLeaseResult | Error | null = null;
  let pending: Promise<void> | null = null;
  const heartbeat = () => {
    if (pending || ownershipFailure) return;
    pending = renewUploadLease(recordingId, { attemptId, generationId })
      .then((lease) => {
        if (!lease.held) ownershipFailure = lease;
      })
      .catch((error) => {
        ownershipFailure =
          error instanceof Error ? error : new Error(String(error));
      })
      .finally(() => {
        pending = null;
      });
  };
  const timer = setInterval(heartbeat, RETRY_OWNERSHIP_HEARTBEAT_MS);
  let result: T;
  try {
    result = await relay();
  } finally {
    clearInterval(timer);
    if (pending) await Promise.resolve(pending);
  }
  return { result: result!, ownershipFailure };
}

const ALLOWED_RECORDING_MIME_TYPES = new Set([
  "video/webm",
  "video/mp4",
  "video/quicktime",
]);

function normalizeRecordingMimeType(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const mimeType = value.trim();
  if (!mimeType || mimeType.length > 120 || /[\r\n]/.test(mimeType)) {
    return null;
  }
  const baseType = mimeType.split(";")[0]?.trim().toLowerCase();
  if (!baseType || !ALLOWED_RECORDING_MIME_TYPES.has(baseType)) return null;
  return mimeType;
}

function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let bin = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function stateNumber(
  value: Record<string, unknown> | null | undefined,
  key: string,
): number | undefined {
  const raw = value?.[key];
  return typeof raw === "number" && Number.isFinite(raw) ? raw : undefined;
}

type UploadStateSnapshot =
  | { readable: true; raw: unknown; state: Record<string, unknown> }
  | { readable: false };

type UploadStateRepairResult =
  | { outcome: "repaired" }
  | {
      outcome:
        | "unreadable"
        | "stale_attempt"
        | "cancelled"
        | "contention"
        | "write_failed";
    };

async function readUploadStateForRepair(params: {
  recordingId: string;
  mode: "buffered" | "resumable";
}): Promise<UploadStateSnapshot> {
  try {
    const raw = await readAppState(`recording-upload-${params.recordingId}`);
    return {
      readable: true,
      raw,
      state:
        raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {},
    };
  } catch (error) {
    const prefix =
      params.mode === "buffered"
        ? "[clips]"
        : `[resumable-chunk-${params.recordingId}]`;
    console.warn(
      `${prefix} failed to read upload state during recovery; skipping state repair:`,
      {
        recordingId: params.recordingId,
        err: error instanceof Error ? error.message : String(error),
      },
    );
    return { readable: false };
  }
}

async function repairUploadState(params: {
  recordingId: string;
  mode: "buffered" | "resumable";
  attempt: {
    recordingId: string;
    uploadAttemptId: string | null;
    uploadGenerationId: string | null;
  };
  snapshot: UploadStateSnapshot;
  updates: Record<string, unknown>;
  preserveCancellation?: boolean;
}): Promise<UploadStateRepairResult> {
  let snapshot = params.snapshot;
  const prefix =
    params.mode === "buffered"
      ? "[clips]"
      : `[resumable-chunk-${params.recordingId}]`;
  for (let retry = 0; retry < 3; retry += 1) {
    if (!snapshot.readable) return { outcome: "unreadable" };
    const { raw, state } = snapshot;
    if (
      raw !== null &&
      raw !== undefined &&
      !recordingUploadStateMatchesAttempt(raw, params.attempt)
    ) {
      console.warn(
        `${prefix} upload state belongs to a different attempt; skipping state repair:`,
        {
          recordingId: params.recordingId,
          uploadAttemptId: params.attempt.uploadAttemptId,
          uploadGenerationId: params.attempt.uploadGenerationId,
        },
      );
      return { outcome: "stale_attempt" };
    }
    if (
      params.preserveCancellation &&
      (state.aborted === true || state.failureCode === "user_cancelled")
    ) {
      return { outcome: "cancelled" };
    }
    const expectedState =
      raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
    try {
      if (
        await compareAndSetAppState(
          `recording-upload-${params.recordingId}`,
          expectedState,
          {
            ...state,
            ...params.updates,
          },
        )
      ) {
        return { outcome: "repaired" };
      }
    } catch (error) {
      console.warn(`${prefix} upload state repair write failed:`, {
        recordingId: params.recordingId,
        err: error instanceof Error ? error.message : String(error),
      });
      return { outcome: "write_failed" };
    }
    snapshot = await readUploadStateForRepair({
      recordingId: params.recordingId,
      mode: params.mode,
    });
    if (!snapshot.readable) return { outcome: "unreadable" };
  }
  if (!snapshot.readable) return { outcome: "unreadable" };
  const { raw, state } = snapshot;
  if (
    raw !== null &&
    raw !== undefined &&
    !recordingUploadStateMatchesAttempt(raw, params.attempt)
  ) {
    return { outcome: "stale_attempt" };
  }
  if (
    params.preserveCancellation &&
    (state.aborted === true || state.failureCode === "user_cancelled")
  ) {
    return { outcome: "cancelled" };
  }
  if (
    Object.entries(params.updates).every(([key, value]) =>
      Object.is(state[key], value),
    )
  ) {
    return { outcome: "repaired" };
  }
  console.warn(
    `${prefix} upload state kept changing during finalize state repair; skipped repair after three attempts:`,
    {
      recordingId: params.recordingId,
      uploadAttemptId: params.attempt.uploadAttemptId,
      uploadGenerationId: params.attempt.uploadGenerationId,
    },
  );
  return { outcome: "contention" };
}

function uploadStateRepairFailureResponse(
  event: H3Event,
  result: UploadStateRepairResult,
): Record<string, unknown> | undefined | null {
  switch (result.outcome) {
    case "repaired":
      return null;
    case "stale_attempt":
      setResponseStatus(event, 409);
      return {
        ok: false,
        error: "A newer upload retry is already active.",
        staleAttempt: true,
      };
    case "cancelled":
      setResponseStatus(event, 409);
      return {
        ok: false,
        finalized: false,
        aborted: true,
        status: "failed",
        error: "Recording was cancelled before it finished saving.",
      };
    case "unreadable":
    case "contention":
    case "write_failed":
      setResponseStatus(event, 503);
      return;
  }
}

function terminalFinalizeFailureResponse(
  event: H3Event,
  error: string,
  details: Record<string, unknown> = {},
) {
  const hostedStorageUnavailable =
    details.errorCode === "hosted_storage_unavailable";
  setResponseStatus(event, hostedStorageUnavailable ? 503 : 500);
  return {
    ok: false,
    finalized: false,
    status: "failed" as const,
    error,
    ...(hostedStorageUnavailable ? { retryable: true } : {}),
    ...details,
  };
}

function pendingMediaVerificationState(
  value: unknown,
): Record<string, unknown> | null {
  if (!value || typeof value !== "object") return null;
  const state = value as Record<string, unknown>;
  return state.status === "processing" &&
    state.pendingMediaVerification === true
    ? state
    : null;
}

function acceptedProcessingResponse(
  event: H3Event,
  recordingId: string,
  state: Record<string, unknown>,
) {
  setResponseStatus(event, 202);
  return {
    ok: true,
    finalized: false,
    verificationPending: true,
    status: "processing" as const,
    retryAfterMs: 3_000,
    id: recordingId,
    videoUrl: typeof state.videoUrl === "string" ? state.videoUrl : undefined,
    videoSizeBytes: stateNumber(state, "videoSizeBytes"),
    sourceSizeBytes: stateNumber(state, "sourceSizeBytes"),
    durationMs: stateNumber(state, "durationMs"),
  };
}

function expectedDataChunksForFinalPost(
  index: number,
  bodySize: number,
): number {
  return index + (bodySize > 0 ? 1 : 0);
}

function trackUploadBlockingFailure(
  ownerEmail: string,
  recordingId: string,
  attemptId: string | null,
  recordingPlatform: string | null,
  properties: Record<string, unknown>,
  browserSessionId?: string,
): void {
  try {
    track(
      "clips_upload_blocking_failure",
      {
        app: "clips",
        template: "clips",
        surface: "server_upload",
        output_id: recordingId,
        output_type: "clip",
        recording_id: recordingId,
        recording_attempt_id: recordingId,
        ...(attemptId ? { upload_attempt_id: attemptId } : {}),
        recording_platform: recordingPlatform ?? "unknown",
        failure_code: properties.failure_code ?? properties.failure_type,
        ...properties,
      },
      recordingTrackingSource(ownerEmail, browserSessionId),
    );
  } catch {
    // Best-effort analytics must never change upload behavior.
  }
}

function finalizeResultFailure(result: unknown): {
  outcome: "cancelled" | "failed";
  failure_type: "cancelled" | "storage_error" | "finalize_error";
} {
  const record =
    result && typeof result === "object"
      ? (result as Record<string, unknown>)
      : {};
  if (record.aborted === true || record.cancelled === true) {
    return { outcome: "cancelled", failure_type: "cancelled" };
  }
  if (record.storageSetupRequired === true) {
    return { outcome: "failed", failure_type: "storage_error" };
  }
  return { outcome: "failed", failure_type: "finalize_error" };
}

export async function handleRecordingChunk(
  event: H3Event,
  override?: {
    recordingId?: string;
    ownerEmail?: string;
    orgId?: string;
    authUserId?: string;
    /** Content's own chunk route, which checked the upload's page binding. */
    fromContentPage?: boolean;
  },
) {
  const recordingId =
    override?.recordingId ?? getRouterParam(event, "recordingId");
  if (!recordingId) {
    throw createError({ statusCode: 400, message: "Missing recordingId" });
  }

  const query = getQuery(event);
  const attemptIdValue = Array.isArray(query.attemptId)
    ? query.attemptId[0]
    : query.attemptId;
  const attemptId =
    typeof attemptIdValue === "string" &&
    attemptIdValue.length > 0 &&
    attemptIdValue.length <= 128 &&
    !/[\r\n]/.test(attemptIdValue)
      ? attemptIdValue
      : null;
  const uploadGenerationIdValue = Array.isArray(query.uploadGenerationId)
    ? query.uploadGenerationId[0]
    : query.uploadGenerationId;
  const uploadGenerationId =
    typeof uploadGenerationIdValue === "string" &&
    uploadGenerationIdValue.length > 0 &&
    uploadGenerationIdValue.length <= 128 &&
    !/[\r\n]/.test(uploadGenerationIdValue)
      ? uploadGenerationIdValue
      : null;
  const index = Number(query.index ?? 0);
  const total = Number(query.total ?? 0);
  const isFinal = query.isFinal === "1" || query.isFinal === "true";
  const mimeType = normalizeRecordingMimeType(query.mimeType);
  if (!mimeType) {
    throw createError({
      statusCode: 400,
      message: "Unsupported or missing mimeType query param",
    });
  }

  debugLog("[chunk] received", {
    recordingId,
    index,
    total,
    isFinal,
    mimeType,
  });

  if (
    !Number.isFinite(index) ||
    !Number.isInteger(index) ||
    index < 0 ||
    index > 999_999
  ) {
    throw createError({ statusCode: 400, message: "Invalid chunk index" });
  }

  const contentLength = Number(getHeader(event, "content-length") || 0);
  if (contentLength > MAX_CHUNK_BYTES) {
    setResponseStatus(event, 413);
    return { error: "Chunk too large" };
  }

  let ownerEmail: string;
  let orgId: string | undefined;
  let authUserId: string | undefined;
  if (override?.ownerEmail) {
    ownerEmail = override.ownerEmail;
    orgId = override.orgId;
    authUserId = override.authUserId;
  } else {
    try {
      const context = await getEventOwnerContext(event);
      ownerEmail = context.userEmail;
      orgId = context.orgId;
      authUserId = context.authUserId;
    } catch (err) {
      console.error("[chunk] getEventOwnerContext threw:", err);
      throw createError({ statusCode: 401, message: "Unauthorized" });
    }
  }
  debugLog("[chunk] resolved owner:", ownerEmail);

  const browserSessionId = readBrowserSessionIdHeader(event);
  const requestContext = {
    userEmail: ownerEmail,
    orgId,
    authUserId,
    ...(browserSessionId ? { browserSessionId } : {}),
  };
  return runWithRequestContext(requestContext, async () => {
    const db = getDb();

    const [existing] = await db
      .select({
        id: schema.recordings.id,
        status: schema.recordings.status,
        storageMode: schema.recordings.storageMode,
        videoUrl: schema.recordings.videoUrl,
        uploadGenerationId: schema.recordings.uploadGenerationId,
        recordingPlatform: schema.recordings.recordingPlatform,
      })
      .from(schema.recordings)
      .where(
        and(
          eq(schema.recordings.id, recordingId),
          ownerEmailMatches(schema.recordings.ownerEmail, ownerEmail),
        ),
      );

    if (!existing) {
      console.warn("[chunk] recording not found for owner", {
        recordingId,
        ownerEmail,
      });
      throw createError({ statusCode: 404, message: "Recording not found" });
    }
    if (!override?.fromContentPage) {
      await refuseContentUploadChunk(recordingId);
    }

    const meetingId = getHeader(event, "x-clips-meeting-id");
    if (meetingId && index === 0 && !override?.fromContentPage) {
      if (
        mimeType !== "video/mp4" ||
        !contentLength ||
        attemptId ||
        uploadGenerationId
      ) {
        throw createError({
          statusCode: 400,
          message: "Invalid meeting upload",
        });
      }
      const { startMeetingAudioUpload } =
        await import("../../../../lib/meeting-audio-upload.js");
      await startMeetingAudioUpload({ meetingId, recordingId });
      existing.status = "processing";
    }

    const maxUploadBytes =
      existing.storageMode === "hosted"
        ? getAppConfig().clips.hostedStorage.maxClipBytes
        : MAX_RECORDING_UPLOAD_BYTES;
    const tooLargeReason = recordingTooLargeReason(maxUploadBytes);

    const failedUploadResponse = (reason: string, bytes?: number) => {
      setResponseStatus(event, reason === tooLargeReason ? 413 : 409);
      return {
        ok: false,
        error: reason,
        bytesReceived: bytes,
        maxBytes: maxUploadBytes,
      };
    };

    if ((existing.uploadGenerationId ?? null) !== uploadGenerationId) {
      setResponseStatus(event, 409);
      return {
        ok: false,
        error: "A newer upload generation is already active.",
        staleAttempt: true,
      };
    }

    const activeUpload =
      existing.status === "uploading" || existing.status === "processing";
    const pendingProcessingState =
      isFinal && existing.status === "processing"
        ? pendingMediaVerificationState(
            await readAppState(`recording-upload-${recordingId}`).catch(
              () => null,
            ),
          )
        : null;
    const uploadStateKey = `recording-upload-${recordingId}`;
    const uploadAttempt = {
      recordingId,
      uploadAttemptId: attemptId,
      uploadGenerationId,
    };
    const resumableSession =
      activeUpload && !pendingProcessingState
        ? await getResumableSession(recordingId, uploadGenerationId)
        : null;

    let rejectWithoutStorage: boolean | null = null;
    let storageStatusUnavailable = false;
    if (activeUpload && !pendingProcessingState && !resumableSession) {
      try {
        rejectWithoutStorage = await shouldRejectVideoUploadWithoutStorage({
          storageMode: existing.storageMode,
        });
      } catch (error) {
        if (!(error instanceof VideoStorageStatusUnavailableError)) throw error;
        storageStatusUnavailable = true;
      }
    }

    const lease = await renewUploadLease(recordingId, {
      attemptId,
      generationId: uploadGenerationId,
      uploadProgress:
        !storageStatusUnavailable && total > 0
          ? Math.min(100, Math.round(((index + 1) / total) * 100))
          : undefined,
      ...(storageStatusUnavailable ? { preserveParked: true } : {}),
    });
    if (!lease.held) {
      if (lease.staleAttempt) {
        setResponseStatus(event, 409);
        return {
          ok: false,
          error: "A newer upload retry is already active.",
          staleAttempt: true,
        };
      }
      if (lease.status === "ready") {
        const readyState = await readAppState(
          `recording-upload-${recordingId}`,
        ).catch(() => null);
        return {
          ok: true,
          finalized: true,
          status: "ready" as const,
          videoUrl: lease.videoUrl,
          videoSizeBytes: lease.videoSizeBytes,
          durationMs: lease.durationMs,
          sourceSizeBytes: stateNumber(readyState, "sourceSizeBytes"),
        };
      }
      if (
        storageStatusUnavailable &&
        (lease.status === "uploading" || lease.status === "processing")
      ) {
        setResponseStatus(event, 503);
        return {
          ok: false,
          errorCode: "video_storage_status_unavailable",
          retryable: true,
          storageSetupRequired: false,
        };
      }
      await deleteRecordingChunks(
        ownerEmail,
        recordingId,
        uploadGenerationId,
      ).catch((err) => {
        console.warn("[chunk] failed upload chunk cleanup failed:", {
          recordingId,
          err: err instanceof Error ? err.message : String(err),
        });
      });
      return failedUploadResponse(
        lease.failureReason ?? "Recording upload has already failed.",
      );
    }

    if (storageStatusUnavailable) {
      setResponseStatus(event, 503);
      return {
        ok: false,
        errorCode: "video_storage_status_unavailable",
        retryable: true,
        storageSetupRequired: false,
      };
    }

    const rejectIfLeaseLost = async () => {
      const current = await renewUploadLease(recordingId, {
        attemptId,
        generationId: uploadGenerationId,
      });
      if (current.held) return null;
      await deleteRecordingChunks(
        ownerEmail,
        recordingId,
        uploadGenerationId,
      ).catch((err) => {
        console.warn("[chunk] failed upload chunk cleanup failed:", {
          recordingId,
          err: err instanceof Error ? err.message : String(err),
        });
      });
      return failedUploadResponse(
        current.failureReason ?? "Recording upload has already failed.",
      );
    };

    const failCurrentUpload = async (
      failureCode: "storage_setup_required" | "recording_too_large",
      failureReason: string,
    ) => {
      const failedAt = new Date().toISOString();
      const failed = await db
        .update(schema.recordings)
        .set({
          status: "failed",
          failureCode,
          failureReason,
          updatedAt: failedAt,
        })
        .where(
          and(
            eq(schema.recordings.id, recordingId),
            ownerEmailMatches(schema.recordings.ownerEmail, ownerEmail),
            eq(schema.recordings.status, "uploading"),
            attemptId === null
              ? isNull(schema.recordings.uploadAttemptId)
              : eq(schema.recordings.uploadAttemptId, attemptId),
            uploadGenerationId === null
              ? isNull(schema.recordings.uploadGenerationId)
              : eq(schema.recordings.uploadGenerationId, uploadGenerationId),
          ),
        )
        .returning({ id: schema.recordings.id });
      return failed.length === 1;
    };

    if (pendingProcessingState) {
      return acceptedProcessingResponse(
        event,
        recordingId,
        pendingProcessingState,
      );
    }

    if (resumableSession && isStreamingUploadDisabled()) {
      console.warn(
        `[chunk] streaming uploads are disabled, but preserving existing resumable session for in-flight recording: ${recordingId}`,
      );
    }
    if (resumableSession) {
      if (browserSessionId) {
        const persistence = await persistRecordingUploadSession({
          key: uploadStateKey,
          attempt: uploadAttempt,
          browserSessionId,
        });
        if (persistence.outcome === "stale_attempt") {
          setResponseStatus(event, 409);
          return {
            ok: false,
            error: "A newer upload retry is already active.",
            staleAttempt: true,
          };
        }
        if (persistence.outcome === "contention") {
          setResponseStatus(event, 503);
          return;
        }
        if (persistence.outcome === "unavailable") {
          debugLog(
            "[chunk] continuing resumable upload without persisted browser session attribution",
            { recordingId },
          );
        }
      }
      return handleResumableChunk(
        event,
        resumableSession,
        recordingId,
        index,
        isFinal,
        mimeType,
        query,
        ownerEmail,
        attemptId,
        uploadGenerationId,
        existing.recordingPlatform,
        browserSessionId,
        maxUploadBytes,
        existing.storageMode ?? null,
        authUserId,
        failCurrentUpload,
      );
    }

    if (rejectWithoutStorage === true) {
      const leaseFailure = await rejectIfLeaseLost();
      if (leaseFailure) return leaseFailure;
      if (
        !(await failCurrentUpload(
          "storage_setup_required",
          STORAGE_SETUP_REQUIRED_REASON,
        ))
      ) {
        setResponseStatus(event, 409);
        return {
          ok: false,
          error: "A newer upload retry is already active.",
          staleAttempt: true,
        };
      }
      const now = new Date().toISOString();
      const uploadStateSnapshot = await readUploadStateForRepair({
        recordingId,
        mode: "buffered",
      });
      const failureSessionId = uploadStateSnapshot.readable
        ? (recordingUploadBrowserSessionId(
            uploadStateSnapshot.raw,
            uploadAttempt,
          ) ?? browserSessionId)
        : browserSessionId;
      trackRecordingFailure({
        recordingId,
        userId: ownerEmail,
        uploadAttemptId: attemptId,
        platform: existing.recordingPlatform,
        failureCode: "storage_setup_required",
        browserSessionId: failureSessionId,
      });
      const stateRepair = await repairUploadState({
        recordingId,
        mode: "buffered",
        attempt: uploadAttempt,
        snapshot: uploadStateSnapshot,
        updates: {
          recordingId,
          status: "failed",
          failureCode: "storage_setup_required",
          failureReason: STORAGE_SETUP_REQUIRED_REASON,
          storageSetupRequired: true,
          uploadAttemptId: attemptId,
          uploadGenerationId,
          browserSessionId: failureSessionId ?? null,
          updatedAt: now,
        },
      });
      if (
        stateRepair.outcome === "stale_attempt" ||
        stateRepair.outcome === "cancelled"
      ) {
        return uploadStateRepairFailureResponse(event, stateRepair);
      }
      if (stateRepair.outcome !== "repaired") {
        return terminalFinalizeFailureResponse(
          event,
          STORAGE_SETUP_REQUIRED_REASON,
          {
            storageSetupRequired: true,
            uploadStateRepairFailed: true,
          },
        );
      }
      if (existing.storageMode === "hosted" && !existing.videoUrl) {
        await markHostedCleanupConfirmed(recordingId, ownerEmail);
        await releaseHostedClipRecording({
          recordingId,
          userId: authUserId,
          ownerEmail,
          reason: "upload_failed",
        });
      }
      await reconcileMeetingOnRecordingFailedBestEffort({
        recordingId,
        ownerEmail,
      });
      setResponseStatus(event, 409);
      return {
        ok: false,
        error: STORAGE_SETUP_REQUIRED_REASON,
        storageSetupRequired: true,
      };
    }
    if (!allowsSqlRecordingChunkScratch()) {
      setResponseStatus(event, 409);
      return {
        ok: false,
        error:
          "Recording upload storage is configured, but this upload did not start a resumable storage session. Refresh and start the recording again.",
        storageSetupRequired: false,
      };
    }

    const raw = await readRawBody(event, false);
    const bodySize = raw ? raw.byteLength : 0;
    debugLog("[chunk] body size:", bodySize, "isFinal:", isFinal);
    if (bodySize > MAX_CHUNK_BYTES) {
      setResponseStatus(event, 413);
      return { error: "Chunk too large" };
    }

    if (!isFinal && bodySize === 0) {
      throw createError({ statusCode: 400, message: "Empty chunk body" });
    }

    const bytes: Uint8Array = raw ?? new Uint8Array(0);
    const expectedDataChunks = isFinal
      ? expectedDataChunksForFinalPost(index, bytes.byteLength)
      : undefined;

    const uploadStateRaw = await readAppState(
      `recording-upload-${recordingId}`,
    );
    const uploadState =
      uploadStateRaw && typeof uploadStateRaw === "object"
        ? uploadStateRaw
        : null;
    const uploadSessionId =
      recordingUploadBrowserSessionId(uploadState, uploadAttempt) ??
      browserSessionId;
    const uploadStateAttribution = uploadSessionId
      ? recordingUploadStateForAttempt({
          state: uploadState,
          attempt: uploadAttempt,
          browserSessionId: uploadSessionId,
        })
      : null;
    let bytesReceived = stateNumber(uploadState, "bytesReceived") ?? 0;

    const failRecordingTooLarge = async (nextBytes: number) => {
      const leaseFailure = await rejectIfLeaseLost();
      if (leaseFailure) return leaseFailure;
      if (!(await failCurrentUpload("recording_too_large", tooLargeReason))) {
        setResponseStatus(event, 409);
        return {
          ok: false,
          error: "A newer upload retry is already active.",
          staleAttempt: true,
        };
      }
      const now = new Date().toISOString();
      trackRecordingFailure({
        recordingId,
        userId: ownerEmail,
        uploadAttemptId: attemptId,
        platform: existing.recordingPlatform,
        failureCode: "recording_too_large",
        browserSessionId: uploadSessionId,
      });
      await writeAppState(`recording-upload-${recordingId}`, {
        ...(uploadStateAttribution ?? {}),
        recordingId,
        uploadAttemptId: attemptId,
        uploadGenerationId,
        status: "failed",
        failureReason: tooLargeReason,
        bytesReceived: nextBytes,
        maxBytes: maxUploadBytes,
        updatedAt: now,
      });
      if (existing.storageMode === "hosted") {
        if (!authUserId) {
          throw new Error(
            "Hosted Clips reservation is missing its authenticated user id.",
          );
        }
        await markHostedCleanupConfirmed(recordingId, ownerEmail);
        await releaseHostedClipRecording({
          recordingId,
          userId: authUserId,
          reason: "upload_failed",
        });
      }
      await deleteRecordingChunks(
        ownerEmail,
        recordingId,
        uploadGenerationId,
      ).catch((err) => {
        console.warn("[chunk] oversized upload chunk cleanup failed:", {
          recordingId,
          err: err instanceof Error ? err.message : String(err),
        });
      });
      await reconcileMeetingOnRecordingFailedBestEffort({
        recordingId,
        ownerEmail,
      });
      setResponseStatus(event, 413);
      return {
        ok: false,
        error: tooLargeReason,
        bytesReceived: nextBytes,
        maxBytes: maxUploadBytes,
      };
    };

    if (bytes.byteLength > 0) {
      const paddedIndex = String(index).padStart(6, "0");
      const chunkKey = `recording-chunks-${recordingId}${uploadGenerationId ? `-${uploadGenerationId}` : ""}-${paddedIndex}`;
      const previousChunk = await readAppState(chunkKey);
      const previousBytes = stateNumber(previousChunk, "bytes") ?? 0;
      const persistedBytesBefore = await sumRecordingChunkBytes(
        ownerEmail,
        recordingId,
        uploadGenerationId,
      );
      const nextBytes =
        Math.max(0, persistedBytesBefore - previousBytes) + bytes.byteLength;

      if (nextBytes > maxUploadBytes) {
        return failRecordingTooLarge(nextBytes);
      }

      const leaseFailure = await rejectIfLeaseLost();
      if (leaseFailure) return leaseFailure;
      await writeAppState(chunkKey, {
        recordingId,
        index,
        bytes: bytes.byteLength,
        mimeType,
        data: toBase64(bytes),
        createdAt: new Date().toISOString(),
      });
      bytesReceived = await sumRecordingChunkBytes(
        ownerEmail,
        recordingId,
        uploadGenerationId,
      );
      if (bytesReceived > maxUploadBytes) {
        return failRecordingTooLarge(bytesReceived);
      }
      await recordSourceHeadFromFirstChunk({
        recordingId,
        ownerEmail,
        index,
        bytes,
        isFinal,
      });
    }

    if (total > 0) {
      const chunksReceived = Math.max(
        stateNumber(uploadState, "chunksReceived") ?? 0,
        index + 1,
      );
      const progress = Math.max(
        stateNumber(uploadState, "progress") ?? 0,
        Math.min(100, Math.round((chunksReceived / total) * 100)),
      );
      const leaseFailure = await rejectIfLeaseLost();
      if (leaseFailure) return leaseFailure;
      await writeAppState(`recording-upload-${recordingId}`, {
        ...(uploadStateAttribution ?? {}),
        recordingId,
        uploadAttemptId: attemptId,
        uploadGenerationId,
        status: isFinal ? "processing" : "uploading",
        progress,
        chunksReceived,
        totalChunks: total,
        ...(expectedDataChunks !== undefined
          ? {
              expectedDataChunks,
              finalChunkIndex: index,
              finalChunkBytes: bytes.byteLength,
            }
          : {}),
        bytesReceived,
        maxBytes: maxUploadBytes,
        mimeType,
        updatedAt: new Date().toISOString(),
      });
    } else if (bytes.byteLength > 0 || isFinal) {
      const leaseFailure = await rejectIfLeaseLost();
      if (leaseFailure) return leaseFailure;
      await writeAppState(`recording-upload-${recordingId}`, {
        ...(uploadStateAttribution ?? {}),
        recordingId,
        uploadAttemptId: attemptId,
        uploadGenerationId,
        status: isFinal ? "processing" : "uploading",
        chunksReceived: Math.max(
          stateNumber(uploadState, "chunksReceived") ?? 0,
          index + 1,
        ),
        ...(expectedDataChunks !== undefined
          ? {
              expectedDataChunks,
              finalChunkIndex: index,
              finalChunkBytes: bytes.byteLength,
            }
          : {}),
        bytesReceived,
        maxBytes: maxUploadBytes,
        mimeType,
        updatedAt: new Date().toISOString(),
      });
    }

    if (isFinal) {
      const leaseFailure = await rejectIfLeaseLost();
      if (leaseFailure) return leaseFailure;
      bytesReceived = await sumRecordingChunkBytes(
        ownerEmail,
        recordingId,
        uploadGenerationId,
      );
      if (bytesReceived > maxUploadBytes) {
        return failRecordingTooLarge(bytesReceived);
      }
      const finalLease = await rejectIfLeaseLost();
      if (finalLease) return finalLease;
      debugLog("[chunk] isFinal — invoking finalize", { recordingId });
      try {
        const result = await finalizeRecording.run(
          buildFinalizeArgs(
            recordingId,
            mimeType,
            query,
            attemptId,
            uploadGenerationId,
          ),
        );
        debugLog("[chunk] finalize ok", {
          recordingId,
          videoUrl: (result as any)?.videoUrl,
        });
        if ((result as any)?.status === "failed") {
          const failure = finalizeResultFailure(result);
          if (failure.outcome === "cancelled") {
            setResponseStatus(event, 409);
            return {
              ok: false,
              finalized: false,
              aborted: true,
              status: "failed",
              error: "Recording was cancelled before it finished saving.",
            };
          }
          setResponseStatus(event, 500);
          return { ok: false, finalized: false, ...result };
        }
        const waitingForStorage =
          (result as any)?.status === "waiting_storage" ||
          (result as any)?.storageSetupRequired === true;
        const verificationPending =
          (result as any)?.status === "processing" &&
          (result as any)?.verificationPending === true;
        if (waitingForStorage || verificationPending) {
          setResponseStatus(event, 202);
        }
        return {
          ok: true,
          finalized: !waitingForStorage && !verificationPending,
          waitingForStorage,
          ...(verificationPending ? { retryAfterMs: 3_000 } : {}),
          ...result,
        };
      } catch (err) {
        console.error("[clips] finalize-recording failed:", err);
        const [committed] = await db
          .select({
            id: schema.recordings.id,
            status: schema.recordings.status,
            failureCode: schema.recordings.failureCode,
            uploadAttemptId: schema.recordings.uploadAttemptId,
            uploadGenerationId: schema.recordings.uploadGenerationId,
            videoUrl: schema.recordings.videoUrl,
            videoSizeBytes: schema.recordings.videoSizeBytes,
            durationMs: schema.recordings.durationMs,
            width: schema.recordings.width,
            height: schema.recordings.height,
            hasAudio: schema.recordings.hasAudio,
            hasCamera: schema.recordings.hasCamera,
          })
          .from(schema.recordings)
          .where(
            and(
              eq(schema.recordings.id, recordingId),
              ownerEmailMatches(schema.recordings.ownerEmail, ownerEmail),
            ),
          );
        if (
          committed?.status === "ready" &&
          committed.videoUrl &&
          (committed.uploadAttemptId ?? null) === attemptId &&
          (committed.uploadGenerationId ?? null) === uploadGenerationId
        ) {
          console.warn(
            "[clips] finalize reported an error after committing a ready recording; returning committed success.",
            {
              recordingId,
              error: err instanceof Error ? err.message : String(err),
            },
          );
          const priorReadySnapshot = await readUploadStateForRepair({
            recordingId,
            mode: "buffered",
          });
          const priorReadyState = priorReadySnapshot.readable
            ? priorReadySnapshot.state
            : {};
          const sourceSizeBytes =
            stateNumber(priorReadyState, "sourceSizeBytes") ??
            stateNumber(priorReadyState, "bytesReceived");
          try {
            const repaired = await repairUploadState({
              recordingId,
              mode: "buffered",
              attempt: uploadAttempt,
              snapshot: priorReadySnapshot,
              updates: {
                recordingId,
                status: "ready",
                progress: 100,
                pendingMediaVerification: false,
                uploadAttemptId: attemptId,
                uploadGenerationId,
                failureReason: null,
                failureCode: null,
                videoUrl: committed.videoUrl,
                videoSizeBytes: committed.videoSizeBytes,
                sourceSizeBytes,
                durationMs: committed.durationMs,
                finishedAt: new Date().toISOString(),
              },
            });
            const repairFailure = uploadStateRepairFailureResponse(
              event,
              repaired,
            );
            if (repairFailure !== null) return repairFailure;
            await deleteAppState(mediaVerificationStateKey(recordingId));
          } catch (stateErr) {
            console.warn("[clips] committed-ready state repair failed:", {
              recordingId,
              err:
                stateErr instanceof Error ? stateErr.message : String(stateErr),
            });
            setResponseStatus(event, 503);
            return;
          }
          return {
            ok: true,
            finalized: true,
            recoveredAfterFinalizeError: true,
            id: committed.id,
            status: "ready",
            videoUrl: committed.videoUrl,
            videoSizeBytes: committed.videoSizeBytes,
            sourceSizeBytes,
            durationMs: committed.durationMs,
            width: committed.width,
            height: committed.height,
            hasAudio: committed.hasAudio,
            hasCamera: committed.hasCamera,
          };
        }
        if (
          committed?.status === "failed" &&
          committed.failureCode === "user_cancelled"
        ) {
          setResponseStatus(event, 409);
          return {
            ok: false,
            finalized: false,
            aborted: true,
            status: "failed",
            error: "Recording was cancelled before it finished saving.",
          };
        }
        if (committed?.status === "processing" && committed.videoUrl) {
          const pendingSnapshot = await readUploadStateForRepair({
            recordingId,
            mode: "buffered",
          });
          if (!pendingSnapshot.readable) {
            setResponseStatus(event, 503);
            return;
          }
          const pendingState = pendingMediaVerificationState(
            pendingSnapshot.state,
          );
          if (pendingState) {
            return acceptedProcessingResponse(event, recordingId, pendingState);
          }
        }
        const hostedAuthFailure =
          existing.storageMode === "hosted"
            ? hostedStorageAuthFailure(err)
            : null;
        const failureCode = hostedAuthFailure
          ? "hosted_storage_unavailable"
          : "finalize_failed";
        const failureReason = hostedAuthFailure
          ? HOSTED_STORAGE_UNAVAILABLE_REASON
          : err instanceof Error
            ? err.message
            : "Finalize failed";
        const failed = await db
          .update(schema.recordings)
          .set({
            status: "failed",
            failureCode,
            failureReason,
            updatedAt: new Date().toISOString(),
          })
          .where(
            and(
              eq(schema.recordings.id, recordingId),
              ownerEmailMatches(schema.recordings.ownerEmail, ownerEmail),
              eq(schema.recordings.status, "processing"),
              attemptId
                ? eq(schema.recordings.uploadAttemptId, attemptId)
                : isNull(schema.recordings.uploadAttemptId),
              uploadGenerationId
                ? eq(schema.recordings.uploadGenerationId, uploadGenerationId)
                : isNull(schema.recordings.uploadGenerationId),
            ),
          )
          .returning({ id: schema.recordings.id });
        if (failed.length !== 1) {
          throw err;
        }
        const failedUploadSnapshot = await readUploadStateForRepair({
          recordingId,
          mode: "buffered",
        });
        const failedUploadState = failedUploadSnapshot.readable
          ? failedUploadSnapshot.state
          : undefined;
        const failureSessionId =
          recordingUploadBrowserSessionId(failedUploadState, uploadAttempt) ??
          uploadSessionId;
        trackUploadBlockingFailure(
          ownerEmail,
          recordingId,
          attemptId,
          existing.recordingPlatform,
          {
            stage: "finalize_recording",
            outcome: "failed",
            failure_type: classifyTrackingFailure(err),
            upload_mode: "buffered",
          },
          failureSessionId,
        );
        trackRecordingFailure({
          recordingId,
          userId: ownerEmail,
          uploadAttemptId: attemptId,
          platform: existing.recordingPlatform,
          failureCode,
          ...finalizeFailureTracking(err),
          browserSessionId: failureSessionId,
        });
        const repairResult = await repairUploadState({
          recordingId,
          mode: "buffered",
          attempt: uploadAttempt,
          snapshot: failedUploadSnapshot,
          preserveCancellation: true,
          updates: {
            recordingId,
            status: "failed",
            uploadAttemptId: attemptId,
            uploadGenerationId,
            failureCode,
            failureReason,
            updatedAt: new Date().toISOString(),
          },
        });
        await reconcileMeetingOnRecordingFailedBestEffort({
          recordingId,
          ownerEmail,
        });
        if (
          repairResult.outcome === "unreadable" ||
          repairResult.outcome === "contention" ||
          repairResult.outcome === "write_failed"
        ) {
          return terminalFinalizeFailureResponse(event, failureReason, {
            ...(hostedAuthFailure
              ? { errorCode: "hosted_storage_unavailable" }
              : {}),
          });
        }
        const repairFailure = uploadStateRepairFailureResponse(
          event,
          repairResult,
        );
        if (repairFailure !== null) return repairFailure;
        setResponseStatus(event, hostedAuthFailure ? 503 : 500);
        return {
          ok: false,
          error: failureReason,
          ...(hostedAuthFailure ? { retryable: true } : {}),
          ...(hostedAuthFailure
            ? { errorCode: "hosted_storage_unavailable" }
            : {}),
        };
      }
    }

    return { ok: true, finalized: false, index, bytes: bytes.byteLength };
  });
}

export default defineEventHandler((event) => handleRecordingChunk(event));

function buildFinalizeArgs(
  recordingId: string,
  mimeType: string,
  query: Record<string, unknown>,
  uploadAttemptId: string | null,
  uploadGenerationId: string | null,
) {
  const queryBoolean = (value: unknown): boolean | undefined => {
    if (value === undefined) return undefined;
    if (Array.isArray(value)) return queryBoolean(value[0]);
    return value === "1" || value === "true" || value === true;
  };
  const rawCaptureMetadata = Array.isArray(query.captureMetadata)
    ? query.captureMetadata[0]
    : query.captureMetadata;
  let captureMetadata;
  if (typeof rawCaptureMetadata === "string" && rawCaptureMetadata.length) {
    try {
      const parsed = recordingCaptureMetadataSchema.safeParse(
        JSON.parse(rawCaptureMetadata),
      );
      if (!parsed.success) throw new Error("schema");
      captureMetadata = parsed.data;
    } catch {
      throw createError({
        statusCode: 400,
        statusMessage: "captureMetadata must be valid JSON",
      });
    }
  }

  return {
    id: recordingId,
    durationMs: normalizeChunkUploadNumber(query.durationMs),
    width: normalizeChunkUploadNumber(query.width),
    height: normalizeChunkUploadNumber(query.height),
    hasAudio: queryBoolean(query.hasAudio),
    hasCamera: queryBoolean(query.hasCamera),
    locallyTranscoded: queryBoolean(query.locallyTranscoded),
    mimeType,
    uploadAttemptId,
    ...(captureMetadata === undefined ? {} : { captureMetadata }),
    ...(uploadGenerationId ? { uploadGenerationId } : {}),
  };
}

async function handleResumableChunk(
  event: H3Event,
  session: StoredResumableSession,
  recordingId: string,
  index: number,
  isFinal: boolean,
  mimeType: string,
  query: Record<string, unknown>,
  ownerEmail: string,
  attemptId: string | null,
  uploadGenerationId: string | null,
  recordingPlatform: string | null,
  browserSessionId?: string,
  maxUploadBytes = MAX_RECORDING_UPLOAD_BYTES,
  storageMode: "own" | "hosted" | null = null,
  authUserId?: string,
  failCurrentUpload?: (
    failureCode: "storage_setup_required" | "recording_too_large",
    failureReason: string,
  ) => Promise<boolean>,
  uploadStateAttribution?: Record<string, unknown> | null,
) {
  const uploadProvider = await resolveResumableUploadProvider(
    session.providerId,
  );
  if (!uploadProvider?.resumable) {
    setResponseStatus(event, 502);
    return { ok: false, error: "Upload storage is not configured" };
  }

  const hostedStorageFailureResponse = async (
    error: unknown,
    status?: number,
  ) => {
    if (storageMode !== "hosted") return null;
    const authFailure = hostedStorageAuthFailure(
      status ? { statusCode: status, cause: error } : error,
    );
    if (!authFailure) return null;

    try {
      const [persisted] = await getDb()
        .update(schema.recordings)
        .set({
          failureCode: "hosted_storage_unavailable",
          failureReason: HOSTED_STORAGE_UNAVAILABLE_REASON,
          updatedAt: new Date().toISOString(),
        })
        .where(
          and(
            eq(schema.recordings.id, recordingId),
            ownerEmailMatches(schema.recordings.ownerEmail, ownerEmail),
            inArray(schema.recordings.status, ["uploading", "processing"]),
            attemptId === null
              ? isNull(schema.recordings.uploadAttemptId)
              : eq(schema.recordings.uploadAttemptId, attemptId),
            uploadGenerationId === null
              ? isNull(schema.recordings.uploadGenerationId)
              : eq(schema.recordings.uploadGenerationId, uploadGenerationId),
          ),
        )
        .returning({ id: schema.recordings.id });
      if (!persisted) return null;
    } catch (persistError) {
      console.error("[chunk] hosted storage failure could not be saved", {
        recordingId,
        error:
          persistError instanceof Error
            ? persistError.message
            : String(persistError),
      });
      return null;
    }

    const reportableError =
      error instanceof Error
        ? error
        : Object.assign(new Error("Hosted storage authorization failed"), {
            cause: error,
            ...(status ? { statusCode: status } : {}),
          });
    try {
      captureError(reportableError, {
        route: "/api/uploads/:recordingId/chunk",
        errorMessagePolicy: "omit",
        tags: {
          area: "clips-storage",
          source: "clips-hosted-storage",
          storageMode: "hosted",
          errorCode: "hosted_storage_unavailable",
          reportExpected: "true",
          ...(authFailure.status
            ? { providerStatus: String(authFailure.status) }
            : {}),
        },
        extra: { recordingId },
      });
    } catch {
      console.warn("[chunk] could not report hosted storage failure");
    }

    setResponseStatus(event, 503);
    return {
      ok: false,
      error: HOSTED_STORAGE_UNAVAILABLE_REASON,
      errorCode: "hosted_storage_unavailable",
      retryable: true,
    };
  };

  console.log(
    `[resumable-chunk-${recordingId}] resumable session exists - bytesUploaded=${session.bytesUploaded} index=${index} isFinal=${isFinal}`,
  );

  const settleAcceptedProviderEffect = async (
    next: StoredResumableSession,
  ): Promise<"settled" | "superseded" | "contradictory"> => {
    if (
      await compareAndSetResumableSession(
        recordingId,
        session,
        next,
        uploadGenerationId,
      )
    ) {
      session = next;
      return "settled";
    }

    const current = await getResumableSession(recordingId, uploadGenerationId);
    if (!current || current.sessionId !== session.sessionId) {
      return "superseded";
    }
    const metaSettled = Object.entries(next.meta).every(
      ([key, value]) =>
        JSON.stringify(current.meta[key]) === JSON.stringify(value),
    );
    if (
      current.bytesUploaded >= next.bytesUploaded &&
      (current.lastCommittedIndex ?? -1) >= (next.lastCommittedIndex ?? -1) &&
      (!next.providerClosed || current.providerClosed === true) &&
      metaSettled
    ) {
      session = current;
      return "settled";
    }
    return "contradictory";
  };

  const settlementFailure = (outcome: "superseded" | "contradictory") => {
    setResponseStatus(event, 409);
    return outcome === "superseded"
      ? {
          ok: false,
          error:
            "Upload retry ownership was lost while the provider was responding.",
          staleAttempt: true,
        }
      : {
          ok: false,
          error: "Accepted provider state could not be reconciled safely.",
          restartRequired: true,
        };
  };

  const raw = await readRawBody(event, false);
  const bytes: Uint8Array = raw ?? new Uint8Array(0);
  let finalizedSourceSizeBytes = session.bytesUploaded;
  const isCommittedReplay = index <= (session.lastCommittedIndex ?? -1);
  const nextBytesUploaded = isCommittedReplay
    ? session.bytesUploaded
    : session.bytesUploaded + bytes.byteLength;

  if (nextBytesUploaded > maxUploadBytes) {
    const lease = await renewUploadLease(recordingId, {
      attemptId,
      generationId: uploadGenerationId,
    });
    if (!lease.held) {
      setResponseStatus(event, 409);
      return {
        ok: false,
        error: lease.failureReason ?? "Recording upload has already failed.",
      };
    }
    if (
      !failCurrentUpload ||
      !(await failCurrentUpload(
        "recording_too_large",
        recordingTooLargeReason(maxUploadBytes),
      ))
    ) {
      setResponseStatus(event, 409);
      return {
        ok: false,
        error: "A newer upload retry is already active.",
        staleAttempt: true,
      };
    }

    const cleaned = await abortResumableUploadSession(session, {
      provider: uploadProvider,
      label: "resumable-chunk-" + recordingId,
    });
    if (cleaned) {
      await deleteResumableSession(recordingId, uploadGenerationId).catch(
        (error: unknown) => {
          console.warn("[chunk] could not clear aborted hosted upload state", {
            recordingId,
            err: error instanceof Error ? error.message : String(error),
          });
        },
      );
      if (storageMode === "hosted") {
        if (!authUserId) {
          throw new Error(
            "Hosted Clips reservation is missing its authenticated user id.",
          );
        }
        await markHostedCleanupConfirmed(recordingId, ownerEmail);
        await releaseHostedClipRecording({
          recordingId,
          userId: authUserId,
          reason: "upload_failed",
        });
      }
    } else if (storageMode === "hosted") {
      console.error(
        "[chunk] hosted oversized upload cleanup was not confirmed",
        {
          recordingId,
        },
      );
    }

    const failureReason = recordingTooLargeReason(maxUploadBytes);
    const now = new Date().toISOString();
    trackRecordingFailure({
      recordingId,
      userId: ownerEmail,
      uploadAttemptId: attemptId,
      platform: recordingPlatform,
      failureCode: "recording_too_large",
      browserSessionId,
    });
    await writeAppState("recording-upload-" + recordingId, {
      ...(uploadStateAttribution ?? {}),
      recordingId,
      uploadAttemptId: attemptId,
      uploadGenerationId,
      status: "failed",
      failureReason,
      bytesReceived: session.bytesUploaded,
      maxBytes: maxUploadBytes,
      updatedAt: now,
    });
    await deleteRecordingChunks(
      ownerEmail,
      recordingId,
      uploadGenerationId,
    ).catch((error: unknown) => {
      console.warn("[chunk] oversized resumable chunk cleanup failed:", {
        recordingId,
        err: error instanceof Error ? error.message : String(error),
      });
    });
    await reconcileMeetingOnRecordingFailedBestEffort({
      recordingId,
      ownerEmail,
    });
    setResponseStatus(event, 413);
    return {
      ok: false,
      error: failureReason,
      bytesReceived: session.bytesUploaded,
      maxBytes: maxUploadBytes,
    };
  }

  if (!isFinal && bytes.byteLength === 0) {
    throw createError({ statusCode: 400, message: "Empty chunk body" });
  }

  if (isFinal && bytes.byteLength === 0) {
    if (session.bytesUploaded <= 0) {
      setResponseStatus(event, 400);
      return {
        ok: false,
        error: "Cannot finalize an empty resumable upload",
      };
    }
    const lease = await renewUploadLease(recordingId, {
      attemptId,
      generationId: uploadGenerationId,
    });
    if (!lease.held) {
      setResponseStatus(event, 409);
      return {
        ok: false,
        error: lease.failureReason ?? "Recording upload has already failed.",
      };
    }
    if (session.providerClosed) {
      // A prior close response was accepted but its caller lost ownership.
      // The durable marker makes replay a no-op before idempotent finalization.
    } else {
      let closeRes;
      try {
        const relayed = await relayWithRetryOwnershipHeartbeat(
          recordingId,
          attemptId,
          uploadGenerationId,
          () =>
            uploadProvider.resumable!.relayChunk(
              { sessionId: session.sessionId, meta: session.meta },
              `bytes */${session.bytesUploaded}`,
              new Uint8Array(0),
            ),
        );
        closeRes = relayed.result;
        if (closeRes.ok && closeRes.status !== 308) {
          const settlement = await settleAcceptedProviderEffect({
            ...session,
            ...(closeRes.updatedMeta
              ? { meta: { ...session.meta, ...closeRes.updatedMeta } }
              : {}),
            providerClosed: true,
          });
          if (settlement !== "settled") return settlementFailure(settlement);
        }
        if (relayed.ownershipFailure) {
          setResponseStatus(event, 409);
          return {
            ok: false,
            error:
              "Upload retry ownership was lost while the provider was responding.",
            staleAttempt: true,
          };
        }
      } catch (error) {
        const failedCloseLease = await renewUploadLease(recordingId, {
          attemptId,
          generationId: uploadGenerationId,
        });
        if (!failedCloseLease.held) {
          setResponseStatus(event, 409);
          return {
            ok: false,
            error:
              "Upload retry ownership was lost while the provider was responding.",
            staleAttempt: true,
          };
        }
        const hostedStorageFailure = await hostedStorageFailureResponse(error);
        if (hostedStorageFailure) return hostedStorageFailure;
        const detail = error instanceof Error ? error.message : String(error);
        console.error(
          `[resumable-chunk-${recordingId}] session close threw:`,
          error,
        );
        setResponseStatus(event, 409);
        return {
          ok: false,
          error: `Resumable session close outcome is unknown: ${detail}`,
          restartRequired: true,
        };
      }
      if (!closeRes.ok || closeRes.status === 308) {
        const failedCloseLease = await renewUploadLease(recordingId, {
          attemptId,
          generationId: uploadGenerationId,
        });
        if (!failedCloseLease.held) {
          setResponseStatus(event, 409);
          return {
            ok: false,
            error:
              "Upload retry ownership was lost while the provider was responding.",
            staleAttempt: true,
          };
        }
        const hostedStorageFailure = await hostedStorageFailureResponse({
          statusCode: closeRes.status,
        });
        if (hostedStorageFailure) return hostedStorageFailure;
        console.error(
          `[resumable-chunk-${recordingId}] session close failed (${closeRes.status})`,
        );
        const restartRequired =
          closeRes.status === 404 || closeRes.status === 410;
        setResponseStatus(event, restartRequired ? 409 : 502);
        return {
          ok: false,
          error: `Resumable session close failed (${closeRes.status})`,
          ...(restartRequired ? { restartRequired: true } : {}),
        };
      }
      const postCloseLease = await renewUploadLease(recordingId, {
        attemptId,
        generationId: uploadGenerationId,
      });
      if (!postCloseLease.held) {
        setResponseStatus(event, 409);
        return {
          ok: false,
          error:
            postCloseLease.failureReason ??
            "Recording upload has already failed.",
          staleAttempt: true,
        };
      }
    }
  } else {
    const isReplay = index <= (session.lastCommittedIndex ?? -1);
    if (isReplay) {
      console.warn(
        `[resumable-chunk-${recordingId}] duplicate chunk ${index}, acking without re-upload`,
      );
      if (!isFinal) {
        return {
          ok: true,
          finalized: false,
          index,
          bytes: bytes.byteLength,
          duplicate: true,
        };
      }
    } else {
      const lease = await renewUploadLease(recordingId, {
        attemptId,
        generationId: uploadGenerationId,
      });
      if (!lease.held) {
        setResponseStatus(event, 409);
        return {
          ok: false,
          error: lease.failureReason ?? "Recording upload has already failed.",
        };
      }
      // Here and not before the replay check: a committed chunk's replay is
      // acked without storing its bytes, so it must not change the fingerprint.
      await recordSourceHeadFromFirstChunk({
        recordingId,
        ownerEmail,
        index,
        bytes,
        isFinal,
      });
      const start = session.bytesUploaded;
      const end = start + bytes.byteLength - 1;
      const contentRange = isFinal
        ? `bytes ${start}-${end}/${start + bytes.byteLength}`
        : `bytes ${start}-${end}/*`;

      const putT0 = Date.now();
      let putResult;
      try {
        const relayed = await relayWithRetryOwnershipHeartbeat(
          recordingId,
          attemptId,
          uploadGenerationId,
          () =>
            uploadProvider.resumable!.relayChunk(
              { sessionId: session.sessionId, meta: session.meta },
              contentRange,
              bytes,
              { mimeType: mimeType.split(";")[0].trim() },
            ),
        );
        putResult = relayed.result;
        if (isFinal ? putResult.ok && putResult.status !== 308 : putResult.ok) {
          const settlement = await settleAcceptedProviderEffect({
            ...session,
            ...(putResult.updatedMeta
              ? { meta: { ...session.meta, ...putResult.updatedMeta } }
              : {}),
            bytesUploaded: start + bytes.byteLength,
            lastCommittedIndex: index,
          });
          if (settlement !== "settled") return settlementFailure(settlement);
          finalizedSourceSizeBytes = start + bytes.byteLength;
        }
        if (relayed.ownershipFailure) {
          setResponseStatus(event, 409);
          return {
            ok: false,
            error:
              "Upload retry ownership was lost while the provider was responding.",
            staleAttempt: true,
          };
        }
      } catch (error) {
        const failedUploadLease = await renewUploadLease(recordingId, {
          attemptId,
          generationId: uploadGenerationId,
        });
        if (!failedUploadLease.held) {
          setResponseStatus(event, 409);
          return {
            ok: false,
            error:
              "Upload retry ownership was lost while the provider was responding.",
            staleAttempt: true,
          };
        }
        const hostedStorageFailure = await hostedStorageFailureResponse(error);
        if (hostedStorageFailure) return hostedStorageFailure;
        const detail = error instanceof Error ? error.message : String(error);
        console.error(
          `[resumable-chunk-${recordingId}] provider response was ambiguous:`,
          error,
        );
        setResponseStatus(event, 409);
        return {
          ok: false,
          error: `Chunk upload outcome is unknown: ${detail}`,
          restartRequired: true,
        };
      }
      console.log(
        `[resumable-chunk-${recordingId}] PUT ${Date.now() - putT0}ms status=${putResult.status} range="${contentRange}"`,
      );

      const resultOk = isFinal
        ? putResult.ok && putResult.status !== 308
        : putResult.ok;
      if (!resultOk) {
        const failedUploadLease = await renewUploadLease(recordingId, {
          attemptId,
          generationId: uploadGenerationId,
        });
        if (!failedUploadLease.held) {
          setResponseStatus(event, 409);
          return {
            ok: false,
            error:
              "Upload retry ownership was lost while the provider was responding.",
            staleAttempt: true,
          };
        }
        const hostedStorageFailure = await hostedStorageFailureResponse({
          statusCode: putResult.status,
        });
        if (hostedStorageFailure) return hostedStorageFailure;
        const restartRequired =
          putResult.status === 404 || putResult.status === 410;
        setResponseStatus(event, restartRequired ? 409 : 502);
        return {
          ok: false,
          error: `Chunk upload failed (${putResult.status})`,
          ...(restartRequired ? { restartRequired: true } : {}),
        };
      }

      const postUploadLease = await renewUploadLease(recordingId, {
        attemptId,
        generationId: uploadGenerationId,
      });
      if (!postUploadLease.held) {
        setResponseStatus(event, 409);
        return {
          ok: false,
          error:
            postUploadLease.failureReason ??
            "Recording upload has already failed.",
        };
      }
      if (!isFinal) {
        return { ok: true, finalized: false, index, bytes: bytes.byteLength };
      }
    }
  }

  const finalLease = await renewUploadLease(recordingId, {
    attemptId,
    generationId: uploadGenerationId,
  });
  if (!finalLease.held) {
    setResponseStatus(event, 409);
    return {
      ok: false,
      error: finalLease.failureReason ?? "Recording upload has already failed.",
    };
  }
  try {
    const result = await finalizeRecording.run(
      buildFinalizeArgs(
        recordingId,
        mimeType,
        query,
        attemptId,
        uploadGenerationId,
      ),
    );
    if ((result as any)?.status === "failed") {
      const failure = finalizeResultFailure(result);
      if (failure.outcome === "cancelled") {
        setResponseStatus(event, 409);
        return {
          ok: false,
          finalized: false,
          aborted: true,
          status: "failed",
          error: "Recording was cancelled before it finished saving.",
        };
      }
      setResponseStatus(event, 500);
      return { ok: false, finalized: false, ...result };
    }
    const verificationPending =
      (result as any)?.status === "processing" &&
      (result as any)?.verificationPending === true;
    if (verificationPending) setResponseStatus(event, 202);
    return {
      ok: true,
      finalized: !verificationPending,
      ...(verificationPending ? { retryAfterMs: 3_000 } : {}),
      ...result,
    };
  } catch (err) {
    console.error(`[resumable-chunk-${recordingId}] finalize failed:`, err);
    const db = getDb();
    const [committed] = await db
      .select({
        id: schema.recordings.id,
        status: schema.recordings.status,
        uploadAttemptId: schema.recordings.uploadAttemptId,
        uploadGenerationId: schema.recordings.uploadGenerationId,
        videoUrl: schema.recordings.videoUrl,
        videoSizeBytes: schema.recordings.videoSizeBytes,
        durationMs: schema.recordings.durationMs,
        width: schema.recordings.width,
        height: schema.recordings.height,
        hasAudio: schema.recordings.hasAudio,
        hasCamera: schema.recordings.hasCamera,
      })
      .from(schema.recordings)
      .where(
        and(
          eq(schema.recordings.id, recordingId),
          ownerEmailMatches(schema.recordings.ownerEmail, ownerEmail),
        ),
      );
    const sameUpload =
      committed?.uploadAttemptId === attemptId &&
      committed.uploadGenerationId === uploadGenerationId;
    if (sameUpload && committed.status === "ready" && committed.videoUrl) {
      console.warn(
        `[resumable-chunk-${recordingId}] finalize reported an error after committing a ready recording; returning committed success.`,
        { error: err instanceof Error ? err.message : String(err) },
      );
      const priorReadySnapshot = await readUploadStateForRepair({
        recordingId,
        mode: "resumable",
      });
      const priorReadyState = priorReadySnapshot.readable
        ? priorReadySnapshot.state
        : {};
      const sourceSizeBytes =
        stateNumber(priorReadyState, "sourceSizeBytes") ??
        finalizedSourceSizeBytes;
      const repaired = await repairUploadState({
        recordingId,
        mode: "resumable",
        attempt: {
          recordingId,
          uploadAttemptId: attemptId,
          uploadGenerationId,
        },
        snapshot: priorReadySnapshot,
        updates: {
          recordingId,
          status: "ready",
          progress: 100,
          pendingMediaVerification: false,
          uploadAttemptId: attemptId,
          uploadGenerationId,
          failureReason: null,
          failureCode: null,
          videoUrl: committed.videoUrl,
          videoSizeBytes: committed.videoSizeBytes,
          sourceSizeBytes,
          durationMs: committed.durationMs,
          finishedAt: new Date().toISOString(),
        },
      });
      const repairFailure = uploadStateRepairFailureResponse(event, repaired);
      if (repairFailure !== null) return repairFailure;
      try {
        await deleteAppState(mediaVerificationStateKey(recordingId));
      } catch (stateErr) {
        console.warn(
          `[resumable-chunk-${recordingId}] committed-ready state repair failed:`,
          stateErr,
        );
        setResponseStatus(event, 503);
        return;
      }
      return {
        ok: true,
        finalized: true,
        recoveredAfterFinalizeError: true,
        id: committed.id,
        status: "ready",
        videoUrl: committed.videoUrl,
        videoSizeBytes: committed.videoSizeBytes,
        sourceSizeBytes,
        durationMs: committed.durationMs,
        width: committed.width,
        height: committed.height,
        hasAudio: committed.hasAudio,
        hasCamera: committed.hasCamera,
      };
    }
    if (sameUpload && committed.status === "processing" && committed.videoUrl) {
      const pendingSnapshot = await readUploadStateForRepair({
        recordingId,
        mode: "resumable",
      });
      if (!pendingSnapshot.readable) {
        setResponseStatus(event, 503);
        return;
      }
      const pendingState = pendingMediaVerificationState(pendingSnapshot.state);
      if (pendingState) {
        return acceptedProcessingResponse(event, recordingId, pendingState);
      }
    }

    const hostedAuthFailure =
      storageMode === "hosted" ? hostedStorageAuthFailure(err) : null;
    const failureCode = hostedAuthFailure
      ? "hosted_storage_unavailable"
      : "finalize_failed";
    const failureReason = hostedAuthFailure
      ? HOSTED_STORAGE_UNAVAILABLE_REASON
      : err instanceof Error
        ? err.message
        : "Finalize failed";
    const failedAt = new Date().toISOString();
    const failed = await db
      .update(schema.recordings)
      .set({
        status: "failed",
        failureCode,
        failureReason,
        updatedAt: failedAt,
      })
      .where(
        and(
          eq(schema.recordings.id, recordingId),
          ownerEmailMatches(schema.recordings.ownerEmail, ownerEmail),
          eq(schema.recordings.status, "processing"),
          attemptId === null
            ? isNull(schema.recordings.uploadAttemptId)
            : eq(schema.recordings.uploadAttemptId, attemptId),
          uploadGenerationId === null
            ? isNull(schema.recordings.uploadGenerationId)
            : eq(schema.recordings.uploadGenerationId, uploadGenerationId),
        ),
      )
      .returning({
        id: schema.recordings.id,
        uploadAttemptId: schema.recordings.uploadAttemptId,
        recordingPlatform: schema.recordings.recordingPlatform,
      });
    if (failed.length !== 1) throw err;
    const failedUploadSnapshot = await readUploadStateForRepair({
      recordingId,
      mode: "resumable",
    });
    const failedUploadState = failedUploadSnapshot.readable
      ? failedUploadSnapshot.state
      : undefined;
    const failureSessionId =
      recordingUploadBrowserSessionId(failedUploadState, {
        recordingId,
        uploadAttemptId: attemptId,
        uploadGenerationId,
      }) ?? browserSessionId;
    trackUploadBlockingFailure(
      ownerEmail,
      recordingId,
      attemptId,
      recordingPlatform,
      {
        stage: "finalize_recording",
        outcome: "failed",
        failure_type: classifyTrackingFailure(err),
        upload_mode: "resumable",
      },
      failureSessionId,
    );
    trackRecordingFailure({
      recordingId,
      userId: ownerEmail,
      uploadAttemptId: failed[0]?.uploadAttemptId,
      platform: failed[0]?.recordingPlatform,
      failureCode,
      ...finalizeFailureTracking(err),
      browserSessionId: failureSessionId,
    });
    const repairResult = await repairUploadState({
      recordingId,
      mode: "resumable",
      attempt: {
        recordingId,
        uploadAttemptId: attemptId,
        uploadGenerationId,
      },
      snapshot: failedUploadSnapshot,
      preserveCancellation: true,
      updates: {
        recordingId,
        status: "failed",
        uploadAttemptId: attemptId,
        uploadGenerationId,
        failureCode,
        failureReason,
        updatedAt: failedAt,
      },
    });
    await reconcileMeetingOnRecordingFailedBestEffort({
      recordingId,
      ownerEmail,
    });
    if (
      repairResult.outcome === "unreadable" ||
      repairResult.outcome === "contention" ||
      repairResult.outcome === "write_failed"
    ) {
      return terminalFinalizeFailureResponse(event, failureReason, {
        ...(hostedAuthFailure
          ? { errorCode: "hosted_storage_unavailable" }
          : {}),
      });
    }
    const repairFailure = uploadStateRepairFailureResponse(event, repairResult);
    if (repairFailure !== null) return repairFailure;
    setResponseStatus(event, hostedAuthFailure ? 503 : 500);
    return {
      ok: false,
      error: failureReason,
      ...(hostedAuthFailure ? { retryable: true } : {}),
      ...(hostedAuthFailure ? { errorCode: "hosted_storage_unavailable" } : {}),
    };
  }
}
