import { getAnalyticsSessionId } from "@agent-native/core/client/analytics";
import {
  agentNativePath,
  appApiPath,
} from "@agent-native/core/client/api-path";
import { waitForAcceptedRecordingAfterFinalizeError } from "@shared/finalize-recovery";
import type { RecorderStage } from "@shared/recorder-stage";
import {
  chunkUploadUrl,
  classifyUploadResponseError,
  UPLOAD_SLICE_BYTES,
} from "@shared/recording-core";

import {
  INTAKE_CREATE_RETRY_DELAYS_MS,
  shouldRetryIntakeCreateResponse,
} from "./clip-intake-create-retry";
import { retryDropUploadTargetRow } from "./upload-target";

interface UploadChunkRequestOptions {
  url: string;
  body: ArrayBuffer;
  contentType: string;
  signal?: AbortSignal;
}

export const CHUNK_UPLOAD_MAX_ATTEMPTS = 3;
export const CHUNK_UPLOAD_RETRY_DELAYS_MS = [500, 1_500] as const;

const RETRYABLE_CHUNK_UPLOAD_STATUSES = new Set([
  408, 425, 429, 500, 502, 503, 504,
]);

export function isRetryableChunkUploadStatus(status: number): boolean {
  return RETRYABLE_CHUNK_UPLOAD_STATUSES.has(status);
}

function makeAbortError(reason?: unknown): Error {
  if (reason instanceof Error && reason.name === "AbortError") {
    return reason;
  }
  const error = new Error(
    typeof reason === "string" && reason ? reason : "Upload aborted",
  );
  error.name = "AbortError";
  return error;
}

function waitForUploadRetry(
  delayMs: number,
  signal?: AbortSignal,
): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(makeAbortError(signal.reason));
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(makeAbortError(signal?.reason));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, delayMs);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function retryDelayForAttempt(
  delays: readonly number[],
  index: number,
  fallbackMs = 1_500,
): number {
  let last = fallbackMs;
  for (const [i, delay] of delays.entries()) {
    if (i === index) return delay;
    last = delay;
  }
  return last;
}

export interface UploadChunkWithRetryOptions extends UploadChunkRequestOptions {
  isFinal?: boolean;
  maxAttempts?: number;
  retryDelaysMs?: readonly number[];
}

/**
 * Send a single chunk upload with bounded retries on transient gateway/network
 * errors (e.g. 502/503/504). For the final chunk, a 504 stops immediately so
 * callers can run finalize-recovery before deciding whether the server already
 * committed the recording.
 */
export async function uploadChunkRequestWithRetry({
  url,
  body,
  contentType,
  signal,
  isFinal = false,
  maxAttempts = CHUNK_UPLOAD_MAX_ATTEMPTS,
  retryDelaysMs = CHUNK_UPLOAD_RETRY_DELAYS_MS,
}: UploadChunkWithRetryOptions): Promise<Response> {
  const attempts = Math.max(1, maxAttempts);
  for (let attempt = 1; ; attempt += 1) {
    let response: Response;
    try {
      response = await uploadChunkRequest({
        url,
        body,
        contentType,
        ...(signal ? { signal } : {}),
      });
    } catch (error) {
      const isAbort =
        signal?.aborted ||
        (error as { name?: string } | null)?.name === "AbortError";
      if (isAbort || attempt >= attempts) {
        throw error;
      }
      const delayMs = retryDelayForAttempt(retryDelaysMs, attempt - 1);
      await waitForUploadRetry(delayMs, signal);
      continue;
    }

    if (
      !response.ok &&
      attempt < attempts &&
      isRetryableChunkUploadStatus(response.status)
    ) {
      if (isFinal && response.status === 504) {
        return response;
      }
      try {
        await response.text();
        // coercion-ok: best-effort drain of failed response body before retry
      } catch {
        // Ignore body drain errors on a response we are already retrying.
      }
      const delayMs = retryDelayForAttempt(retryDelaysMs, attempt - 1);
      await waitForUploadRetry(delayMs, signal);
      continue;
    }

    return response;
  }
}

export async function uploadChunkRequest({
  url,
  body,
  contentType,
  signal,
}: UploadChunkRequestOptions): Promise<Response> {
  const browserSessionId = getAnalyticsSessionId();
  const request = (authorization?: string) =>
    fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": contentType,
        ...(browserSessionId
          ? { "X-Agent-Native-Session-Id": browserSessionId }
          : {}),
        ...(authorization ? { Authorization: `Bearer ${authorization}` } : {}),
      },
      credentials: "include",
      body,
      signal,
    });

  const response = await request();
  if (response.status !== 401) return response;

  let sessionResponse: Response;
  try {
    sessionResponse = await fetch(
      agentNativePath("/_agent-native/auth/session"),
      { cache: "no-store", credentials: "include", signal },
    );
  } catch (error) {
    if (signal?.aborted) throw error;
    return response;
  }
  if (!sessionResponse.ok) return response;

  let session: { token?: unknown } | null;
  try {
    session = (await sessionResponse.json()) as {
      token?: unknown;
    } | null;
  } catch {
    return response;
  }
  if (typeof session?.token !== "string" || !session.token) return response;

  return request(session.token);
}

export const CREATE_RECORDING_RETRY_DELAYS_MS = [500, 1_500] as const;

export interface CreateRecordingRequestOptions {
  newId?: () => string;
  dropRow?: (id: string) => Promise<unknown>;
  retryDelaysMs?: readonly number[];
}

/**
 * POST a create-recording (or create-intake-recording) request with bounded
 * retries on transient gateway/network failures (such as 504). When non-intake
 * callers provide `newId` and `dropRow`, each attempt uses a fresh client-owned
 * recording id and schedules best-effort cleanup for any failed/timed-out
 * attempt so late-inserted rows cannot linger as orphaned "uploading" cards.
 */
export async function createRecordingRequest(
  url: string,
  body: Record<string, unknown>,
  signal?: AbortSignal,
  options?: CreateRecordingRequestOptions,
): Promise<Response> {
  const isIntakeRequest =
    typeof body.intakeId === "string" && typeof body.intakeToken === "string";
  const newId = !isIntakeRequest ? options?.newId : undefined;
  const dropRow = !isIntakeRequest ? options?.dropRow : undefined;
  const canRetryNonIntake =
    typeof newId === "function" && typeof dropRow === "function";
  const retryDelays =
    options?.retryDelaysMs ??
    (isIntakeRequest
      ? INTAKE_CREATE_RETRY_DELAYS_MS
      : canRetryNonIntake
        ? CREATE_RECORDING_RETRY_DELAYS_MS
        : []);

  for (let attempt = 0; ; attempt += 1) {
    const attemptId = canRetryNonIntake ? newId() : undefined;
    const requestBody = attemptId ? { ...body, id: attemptId } : body;
    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
        ...(signal ? { signal } : {}),
      });
    } catch (error) {
      if (attemptId && dropRow) {
        void retryDropUploadTargetRow(attemptId, dropRow);
      }
      if (signal?.aborted || attempt >= retryDelays.length) {
        throw error;
      }
      await waitForUploadRetry(
        retryDelayForAttempt(retryDelays, attempt),
        signal,
      );
      continue;
    }

    const shouldRetry =
      retryDelays.length > 0 &&
      (await shouldRetryIntakeCreateResponse(response));
    if (!shouldRetry) {
      if (
        !response.ok &&
        attemptId &&
        dropRow &&
        (response.status >= 500 || response.status === 408)
      ) {
        void retryDropUploadTargetRow(attemptId, dropRow);
      }
      return response;
    }

    if (attemptId && dropRow) {
      void retryDropUploadTargetRow(attemptId, dropRow);
    }
    if (attempt >= retryDelays.length) {
      return response;
    }

    await waitForUploadRetry(
      retryDelayForAttempt(retryDelays, attempt),
      signal,
    );
  }
}

/** The owner-scoped upload status route; 404 means this account has no row. */
export function fetchUploadStatus(
  recordingId: string,
  signal?: AbortSignal,
): Promise<Response> {
  return fetch(
    appApiPath(`/api/uploads/${encodeURIComponent(recordingId)}/status`),
    { cache: "no-store", credentials: "include", signal },
  );
}

/**
 * Mark an upload attempt failed with its classified code. `keepalive` lets
 * it outlive a closing page.
 */
export function postUploadAbort(
  abortUrl: string,
  body: {
    reason: string;
    failureCode: string;
    httpStatus?: number;
    recorderStage?: RecorderStage;
    attemptId?: string;
    uploadGenerationId?: string;
  },
): Promise<Response> {
  return fetch(abortUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    keepalive: true,
    body: JSON.stringify(body),
  });
}

export interface UploadBlobOptions {
  blob: Blob;
  /** `uploadChunkUrl` from create-recording. */
  uploadChunkUrl: string;
  recordingId: string;
  mimeType: string;
  /** What the final chunk tells finalize about the video. */
  finalize: {
    durationMs: number;
    width: number;
    height: number;
    hasAudio: boolean;
    hasCamera: boolean;
  };
  signal?: AbortSignal;
  onProgress?: (fraction: number) => void;
  retryDelaysMs?: readonly number[];
}

function chunkFailure(
  message: string,
  response: Response,
  body: string,
): Error {
  const classified = classifyUploadResponseError({
    contentType: response.headers.get("content-type"),
    body,
    status: response.status,
    stage: "chunk_upload",
  });
  return Object.assign(new Error(message), {
    status: classified.status,
    failureCode: classified.failureCode,
  });
}

/**
 * Upload a finished Blob to a recording create-recording started, in
 * UPLOAD_SLICE_BYTES chunks, and wait for the last chunk to finalize it.
 * Resolves only once the server reports the video saved; every refusal,
 * including a finalize that is waiting for storage, rejects.
 */
export async function uploadBlobInChunks({
  blob,
  uploadChunkUrl,
  recordingId,
  mimeType,
  finalize,
  signal,
  onProgress,
  retryDelaysMs,
}: UploadBlobOptions): Promise<{ status: "ready" | "processing" }> {
  const total = Math.max(1, Math.ceil(blob.size / UPLOAD_SLICE_BYTES));
  let finalResult: Record<string, unknown> | null = null;

  for (let index = 0; index < total; index++) {
    const isFinal = index === total - 1;
    const url = chunkUploadUrl(uploadChunkUrl, {
      index,
      total,
      isFinal,
      mimeType,
      ...(isFinal ? finalize : {}),
    });
    const start = index * UPLOAD_SLICE_BYTES;
    const body = await blob
      .slice(start, Math.min(start + UPLOAD_SLICE_BYTES, blob.size))
      .arrayBuffer();

    let response: Response | null = null;
    let text = "";
    let transportError: unknown = null;
    try {
      response = await uploadChunkRequestWithRetry({
        url,
        body,
        contentType: mimeType,
        isFinal,
        ...(signal ? { signal } : {}),
        ...(retryDelaysMs ? { retryDelaysMs } : {}),
      });
      text = await response.text();
    } catch (error) {
      if (signal?.aborted) throw error;
      transportError = error;
    }
    const accepted =
      response?.ok === true &&
      !classifyUploadResponseError({
        contentType: response.headers.get("content-type"),
        body: text,
        status: response.status,
        stage: "chunk_upload",
      }).isHtml;

    if (accepted) {
      onProgress?.((index + 1) / total);
      if (isFinal) {
        try {
          finalResult = JSON.parse(text) as Record<string, unknown>;
        } catch {
          throw new Error("The upload finished without a saved video.");
        }
      }
      continue;
    }

    const failure = response
      ? chunkFailure(
          `Upload failed at chunk ${index + 1}/${total} (${response.status})`,
          response,
          text,
        )
      : transportError instanceof Error
        ? transportError
        : new Error(String(transportError));
    // Only the final chunk can have committed server-side despite the failure;
    // a refusal for size is not ambiguous.
    if (!isFinal || response?.status === 413) throw failure;
    const recovered = await waitForAcceptedRecordingAfterFinalizeError({
      uploadUrl: uploadChunkUrl,
      recordingId,
      preferAuthenticated: true,
      ...(signal ? { signal } : {}),
    });
    if (!recovered) throw failure;
    finalResult = recovered as unknown as Record<string, unknown>;
    onProgress?.(1);
  }

  if (finalResult?.ok !== true) {
    throw new Error("Upload finalization returned no success result.");
  }
  if (
    finalResult.status === "waiting_storage" ||
    finalResult.waitingForStorage === true
  ) {
    throw new Error(
      "The video is waiting for storage to be connected before it can be saved.",
    );
  }
  if (finalResult.status !== "ready" && finalResult.status !== "processing") {
    throw new Error("The upload finished without a saved video.");
  }
  return { status: finalResult.status };
}
