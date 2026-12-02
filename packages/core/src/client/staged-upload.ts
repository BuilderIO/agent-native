import {
  STAGED_UPLOAD_ROUTE,
  isStagedUploadErrorKind,
  type StagedUploadErrorKind,
  type StagedUploadFinishResponse,
  type StagedUploadLimits,
  type StagedUploadStartResponse,
} from "../staged-upload/protocol.js";
import { agentNativePath } from "./api-path.js";

export {
  isStagedUploadHandle,
  type StagedUploadErrorKind,
} from "../staged-upload/protocol.js";

const CHUNK_CONCURRENCY = 3;

/**
 * A staged upload that failed. `kind` is the server's error kind, `network`
 * when no response arrived, or `unexpected_response` when one arrived that
 * isn't the staged-upload error shape (a proxy error page, for example).
 */
export class StagedUploadClientError extends Error {
  readonly kind: StagedUploadErrorKind | "network" | "unexpected_response";
  readonly status?: number;

  constructor(
    kind: StagedUploadClientError["kind"],
    message: string,
    options: { status?: number; cause?: unknown } = {},
  ) {
    super(
      message,
      options.cause === undefined ? undefined : { cause: options.cause },
    );
    this.name = "StagedUploadClientError";
    this.kind = kind;
    if (options.status !== undefined) this.status = options.status;
  }
}

let cachedLimits: Promise<StagedUploadLimits> | undefined;

function url(path: string): string {
  return agentNativePath(`${STAGED_UPLOAD_ROUTE}/${path}`);
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url(path), {
      credentials: "include",
      ...init,
      headers: { "X-Agent-Native-CSRF": "1", ...init.headers },
    });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new StagedUploadClientError(
      "network",
      "The staged upload request did not reach the server.",
      { cause: error },
    );
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch (error) {
    throw new StagedUploadClientError(
      "unexpected_response",
      `Staged upload request answered ${response.status} without JSON.`,
      { status: response.status, cause: error },
    );
  }
  if (response.ok) return body as T;
  const failure = body as { error?: unknown; message?: unknown } | null;
  if (failure && isStagedUploadErrorKind(failure.error)) {
    throw new StagedUploadClientError(
      failure.error,
      typeof failure.message === "string" ? failure.message : failure.error,
      { status: response.status },
    );
  }
  throw new StagedUploadClientError(
    "unexpected_response",
    `Staged upload request failed with ${response.status}.`,
    { status: response.status },
  );
}

function rememberLimits(limits: StagedUploadLimits): void {
  cachedLimits = Promise.resolve({
    transportCeilingBytes: limits.transportCeilingBytes,
    maxUploadBytes: limits.maxUploadBytes,
  });
}

/** The server's staging limits, fetched once per page load. */
export function getStagedUploadLimits(): Promise<StagedUploadLimits> {
  cachedLimits ??= request<StagedUploadLimits>("limits", {
    method: "GET",
  }).catch((error: unknown) => {
    cachedLimits = undefined;
    throw error;
  });
  return cachedLimits;
}

/**
 * The largest request body the server's host accepts, or null when it has no
 * ceiling. A body at or under this can be sent whole; anything larger should
 * be staged.
 */
export async function getTransportCeilingBytes(): Promise<number | null> {
  return (await getStagedUploadLimits()).transportCeilingBytes;
}

async function sha256Hex(data: Blob): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await data.arrayBuffer(),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function isRetryable(error: unknown): boolean {
  return (
    error instanceof StagedUploadClientError &&
    (error.kind === "network" ||
      (error.kind === "unexpected_response" &&
        (error.status === undefined || error.status >= 500)))
  );
}

export interface StageUploadOptions {
  /** What the upload is for, e.g. `design-export`; 1-64 of `[a-z0-9._-]`. */
  purpose: string;
  signal?: AbortSignal;
  onProgress?: (sentBytes: number, totalBytes: number) => void;
}

/**
 * Uploads `data` in chunks that each fit the host's request ceiling and
 * returns an owner-bound handle a server action can read with
 * `readStagedUpload`. When this user already staged the same bytes, the
 * existing handle comes back without uploading again.
 *
 * Throws `StagedUploadClientError`; an abort rejects with the signal's reason.
 */
export async function stageUpload(
  data: Blob,
  options: StageUploadOptions,
): Promise<{ handle: string }> {
  const { signal } = options;
  signal?.throwIfAborted();
  const sha256 = await sha256Hex(data);
  signal?.throwIfAborted();
  const started = await request<StagedUploadStartResponse>("start", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      byteLength: data.size,
      sha256,
      mimeType: data.type || "application/octet-stream",
      purpose: options.purpose,
    }),
    ...(signal ? { signal } : {}),
  });
  rememberLimits(started);
  if ("handle" in started) {
    options.onProgress?.(data.size, data.size);
    return { handle: started.handle };
  }

  const { uploadId, chunkBytes, chunkCount } = started;
  let sent = 0;
  let next = 0;
  const sendChunk = async (index: number) => {
    const body = data.slice(
      index * chunkBytes,
      Math.min(data.size, (index + 1) * chunkBytes),
    );
    const path = `chunk?uploadId=${encodeURIComponent(uploadId)}&index=${index}`;
    const init: RequestInit = {
      method: "PUT",
      headers: { "Content-Type": "application/octet-stream" },
      body,
      ...(signal ? { signal } : {}),
    };
    try {
      await request(path, init);
    } catch (error) {
      if (!isRetryable(error)) throw error;
      signal?.throwIfAborted();
      await request(path, init);
    }
    sent += body.size;
    options.onProgress?.(sent, data.size);
  };
  let failed = false;
  const worker = async () => {
    while (!failed && next < chunkCount) {
      signal?.throwIfAborted();
      try {
        await sendChunk(next++);
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(CHUNK_CONCURRENCY, chunkCount) }, worker),
  );

  const finished = await request<StagedUploadFinishResponse>("finish", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ uploadId }),
    ...(signal ? { signal } : {}),
  });
  return { handle: finished.handle };
}
