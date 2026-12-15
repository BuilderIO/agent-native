import {
  defineEventHandler,
  getHeader,
  getMethod,
  getQuery,
  readBody,
  readRawBody,
  setResponseHeader,
  setResponseStatus,
  type H3Event,
} from "h3";

import { getSession } from "../server/auth.js";
import { runWithRequestContext } from "../server/request-context.js";
import type {
  StagedUploadErrorBody,
  StagedUploadErrorKind,
  StagedUploadStartRequest,
} from "./protocol.js";
import {
  StagedUploadError,
  finishStagedUpload,
  getStagedUploadLimits,
  putStagedUploadChunk,
  startStagedUpload,
  stagedUploadChunkBytes,
} from "./store.js";

const MAX_JSON_BODY_BYTES = 4 * 1024;

const STATUS_BY_KIND: Record<StagedUploadErrorKind, number> = {
  storage_unavailable: 503,
  quota_exceeded: 413,
  expired: 410,
  not_found: 404,
  forbidden: 403,
  too_large: 413,
  incomplete: 409,
  hash_mismatch: 422,
  invalid_request: 400,
};

function fail(
  event: H3Event,
  kind: StagedUploadErrorKind,
  message: string,
  status = STATUS_BY_KIND[kind],
): StagedUploadErrorBody {
  setResponseStatus(event, status);
  return { error: kind, message };
}

function declaredLength(event: H3Event): number | null {
  const header = getHeader(event, "content-length");
  if (header === undefined) return null;
  const length = Number(header);
  return Number.isSafeInteger(length) && length >= 0 ? length : null;
}

async function readJson(event: H3Event): Promise<Record<string, unknown>> {
  const length = declaredLength(event);
  if (length !== null && length > MAX_JSON_BODY_BYTES) {
    throw new StagedUploadError("too_large", "Request body is too large.");
  }
  let body: unknown;
  try {
    body = await readBody(event);
  } catch (error) {
    throw new StagedUploadError("invalid_request", "Body must be JSON.", {
      cause: error,
    });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new StagedUploadError(
      "invalid_request",
      "Body must be a JSON object.",
    );
  }
  return body as Record<string, unknown>;
}

async function readChunkBody(event: H3Event): Promise<Uint8Array> {
  const maxChunk = stagedUploadChunkBytes(
    getStagedUploadLimits().transportCeilingBytes,
  );
  const length = declaredLength(event);
  if (length !== null && length > maxChunk) {
    throw new StagedUploadError(
      "too_large",
      `Chunks can be up to ${maxChunk} bytes.`,
    );
  }
  const raw = await readRawBody(event, false);
  if (!raw || raw.byteLength === 0) {
    throw new StagedUploadError("invalid_request", "Chunk body is empty.");
  }
  if (raw.byteLength > maxChunk) {
    throw new StagedUploadError(
      "too_large",
      `Chunks can be up to ${maxChunk} bytes.`,
    );
  }
  return raw instanceof Uint8Array ? raw : new Uint8Array(raw);
}

async function dispatch(
  event: H3Event,
  segment: string,
  method: string,
  ownerEmail: string,
): Promise<unknown> {
  if (segment === "limits" && method === "GET") {
    return getStagedUploadLimits();
  }
  if (segment === "start" && method === "POST") {
    const body = await readJson(event);
    const result = await startStagedUpload(
      ownerEmail,
      body as unknown as StagedUploadStartRequest,
    );
    setResponseStatus(event, "uploadId" in result ? 201 : 200);
    return result;
  }
  if (segment === "chunk" && method === "PUT") {
    const query = getQuery(event);
    const uploadId = typeof query.uploadId === "string" ? query.uploadId : "";
    const index =
      typeof query.index === "string" && /^\d+$/u.test(query.index)
        ? Number(query.index)
        : Number.NaN;
    const data = await readChunkBody(event);
    await putStagedUploadChunk(ownerEmail, uploadId, index, data);
    return { index };
  }
  if (segment === "finish" && method === "POST") {
    const body = await readJson(event);
    const uploadId = typeof body.uploadId === "string" ? body.uploadId : "";
    return finishStagedUpload(ownerEmail, uploadId);
  }
  const allowed: Record<string, string> = {
    limits: "GET",
    start: "POST",
    chunk: "PUT",
    finish: "POST",
  };
  if (allowed[segment]) {
    setResponseHeader(event, "Allow", allowed[segment]);
    return fail(event, "invalid_request", "Method not allowed.", 405);
  }
  return fail(event, "not_found", "Unknown staged upload route.");
}

/**
 * `/_agent-native/staged-uploads/*`:
 *
 * - `GET  limits` → `{ transportCeilingBytes, maxUploadBytes }`
 * - `POST start`  JSON `{ byteLength, sha256, mimeType, purpose }` →
 *   201 `{ uploadId, chunkBytes, chunkCount, expiresAt, ...limits }`, or
 *   200 `{ handle, expiresAt, ...limits }` when this user already staged it
 * - `PUT  chunk?uploadId=&index=` raw `application/octet-stream` bytes →
 *   `{ index }`
 * - `POST finish` JSON `{ uploadId }` → `{ handle, expiresAt }`
 *
 * Failures answer `{ error: kind, message }` with a status per kind.
 */
export function createStagedUploadHandler() {
  return defineEventHandler(async (event: H3Event) => {
    setResponseHeader(event, "cache-control", "no-store");
    const segment =
      (event.url.pathname || "").replace(/^\/+/, "").split("/")[0] || "";
    const method = getMethod(event);
    const session = await getSession(event);
    if (!session?.email) {
      return fail(event, "forbidden", "Sign in to stage uploads.", 401);
    }
    const ownerEmail = session.email;
    try {
      return await runWithRequestContext(
        {
          userEmail: ownerEmail,
          ...(session.orgId ? { orgId: session.orgId } : {}),
        },
        () => dispatch(event, segment, method, ownerEmail),
      );
    } catch (error) {
      if (error instanceof StagedUploadError) {
        return fail(event, error.kind, error.message);
      }
      throw error;
    }
  });
}
