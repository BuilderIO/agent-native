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

interface UploadChunkRequestOptions {
  url: string;
  body: ArrayBuffer;
  contentType: string;
  signal?: AbortSignal;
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
      response = await uploadChunkRequest({
        url,
        body,
        contentType: mimeType,
        ...(signal ? { signal } : {}),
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
