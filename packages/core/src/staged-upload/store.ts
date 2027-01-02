import { createHash, randomUUID } from "node:crypto";

import { and, asc, eq, gt, inArray, lte, sql } from "drizzle-orm";

import { getAppConfig } from "../app-config/index.js";
import { isServerlessRuntime } from "../db/client.js";
import { createGetDb } from "../db/create-get-db.js";
import { ensureIndexExists, ensureTableExists } from "../db/ddl-guard.js";
import { defineStore } from "../db/store-registry.js";
import {
  deletePrivateBlob,
  getPrivateBlobReadUrl,
  isPrivateBlobConfiguredForRequest,
  isPrivateBlobError,
  putPrivateBlob,
  readPrivateBlob,
  type PrivateBlobHandle,
} from "../private-blob/index.js";
import { CredentialUnavailableError } from "../secrets/errors.js";
import { getRequestUserEmail } from "../server/request-context.js";
import {
  STAGED_UPLOAD_HANDLE_PREFIX,
  isStagedUploadHandle,
  type StagedUploadErrorKind,
  type StagedUploadFinishResponse,
  type StagedUploadLimits,
  type StagedUploadStartRequest,
  type StagedUploadStartResponse,
} from "./protocol.js";
import { stagedUploadChunks, stagedUploads } from "./schema.js";

export const STAGED_UPLOAD_TTL_MS = 60 * 60 * 1000;

const KIB = 1024;
const MIB = 1024 * KIB;
const SERVERLESS_TRANSPORT_CEILING_BYTES = 4 * MIB;
const UNBOUNDED_CHUNK_BYTES = 8 * MIB;
const CHUNK_HEADROOM_BYTES = 64 * KIB;
const SWEEP_BATCH_SIZE = 100;
const MAX_SWEEP_DURATION_MS = 5 * 60 * 1000;

const SHA256_HEX = /^[0-9a-f]{64}$/u;
const MIME_TYPE = /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/u;
const PURPOSE = /^[a-z0-9][a-z0-9._-]{0,63}$/u;
const STORAGE_UNAVAILABLE_MESSAGE =
  "No private storage is connected. Connect Builder.io or add S3-compatible storage in Settings → File uploads.";
const UPLOAD_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;

/**
 * Staged uploads: a file too large for one request body arrives in chunks,
 * each stored as its own private blob, and is read back whole by a later
 * request through an owner-bound handle.
 *
 * Chunks stay separate blobs because S3 multipart parts must be at least
 * 5 MB, which is above the serverless request ceiling, so the object can't be
 * assembled in storage. Rows here are metadata only; bytes live in the
 * private blob store. Every upload expires an hour after it is last started,
 * finished or reused, and reads refuse expired rows because plain AWS Lambda
 * never runs the sweep that deletes them.
 */
export const stagedUploadsStore = defineStore({
  id: "staged_uploads",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        await ensureTableExists(
          "staged_uploads",
          `CREATE TABLE IF NOT EXISTS staged_uploads (
            id TEXT PRIMARY KEY,
            owner_email TEXT NOT NULL,
            purpose TEXT NOT NULL,
            sha256 TEXT NOT NULL,
            mime_type TEXT NOT NULL,
            byte_length BIGINT NOT NULL,
            chunk_bytes BIGINT NOT NULL,
            chunk_count INTEGER NOT NULL,
            status TEXT NOT NULL,
            created_at BIGINT NOT NULL,
            expires_at BIGINT NOT NULL
          )`,
        );
        await ensureIndexExists(
          "staged_uploads_owner_sha256_idx",
          `CREATE INDEX IF NOT EXISTS staged_uploads_owner_sha256_idx
            ON staged_uploads (owner_email, sha256)`,
        );
        await ensureIndexExists(
          "staged_uploads_expires_at_idx",
          `CREATE INDEX IF NOT EXISTS staged_uploads_expires_at_idx
            ON staged_uploads (expires_at)`,
        );
        await ensureTableExists(
          "staged_upload_chunks",
          `CREATE TABLE IF NOT EXISTS staged_upload_chunks (
            id TEXT PRIMARY KEY,
            upload_id TEXT NOT NULL,
            chunk_index INTEGER NOT NULL,
            byte_length BIGINT NOT NULL,
            blob_handle_json TEXT NOT NULL,
            expires_at BIGINT NOT NULL
          )`,
        );
        await ensureIndexExists(
          "staged_upload_chunks_upload_index_idx",
          `CREATE UNIQUE INDEX IF NOT EXISTS staged_upload_chunks_upload_index_idx
            ON staged_upload_chunks (upload_id, chunk_index)`,
        );
        await ensureIndexExists(
          "staged_upload_chunks_expires_at_idx",
          `CREATE INDEX IF NOT EXISTS staged_upload_chunks_expires_at_idx
            ON staged_upload_chunks (expires_at)`,
        );
      },
    },
  ],
});

const getDb = createGetDb({ stagedUploads, stagedUploadChunks });

type UploadRow = typeof stagedUploads.$inferSelect;
type ChunkRow = typeof stagedUploadChunks.$inferSelect;

export class StagedUploadError extends Error {
  readonly kind: StagedUploadErrorKind;

  constructor(
    kind: StagedUploadErrorKind,
    message: string,
    options: { cause?: unknown } = {},
  ) {
    super(
      message,
      options.cause === undefined ? undefined : { cause: options.cause },
    );
    this.name = "StagedUploadError";
    this.kind = kind;
  }
}

/** Raised by `deleteStagedUploads` with one entry per handle it couldn't delete. */
export class StagedUploadDeleteError extends AggregateError {
  readonly failures: ReadonlyArray<{ handle: string; error: unknown }>;

  constructor(failures: Array<{ handle: string; error: unknown }>) {
    super(
      failures.map(({ error }) => error),
      `${failures.length} staged upload(s) could not be deleted`,
    );
    this.name = "StagedUploadDeleteError";
    this.failures = failures;
  }
}

/**
 * The largest request or response body the host lets through, or null when
 * it has none. App config wins; otherwise 4 MB on serverless hosts, whose
 * limits run from Vercel's 4.5 MB to Netlify's and Lambda's 6 MB.
 */
export function getTransportCeilingBytes(): number | null {
  const configured = getAppConfig().stagedUploads.transportCeilingBytes;
  if (configured !== undefined) return configured;
  return isServerlessRuntime() ? SERVERLESS_TRANSPORT_CEILING_BYTES : null;
}

export function getStagedUploadLimits(): StagedUploadLimits {
  return {
    transportCeilingBytes: getTransportCeilingBytes(),
    maxUploadBytes: getAppConfig().stagedUploads.maxUploadBytes,
  };
}

/**
 * Chunks travel as raw `application/octet-stream` bodies. Netlify and Lambda
 * base64-encode binary bodies before applying their limit, so a chunk is
 * sized for its encoded form (4/3 of the bytes) to fit under the ceiling.
 * Sending chunks some other way does not lift this: a text body with binary
 * bytes would be corrupted by UTF-8 decoding instead.
 */
export function stagedUploadChunkBytes(ceiling: number | null): number {
  if (ceiling === null) return UNBOUNDED_CHUNK_BYTES;
  const raw = Math.floor(((ceiling - CHUNK_HEADROOM_BYTES) * 3) / 4);
  return Math.max(64 * KIB, raw - (raw % (64 * KIB)));
}

function normalizeOwner(email: string | null | undefined): string {
  const owner = email?.trim().toLowerCase();
  if (!owner) {
    throw new StagedUploadError("forbidden", "Sign in to stage uploads.");
  }
  return owner;
}

function handleFor(id: string): string {
  return `${STAGED_UPLOAD_HANDLE_PREFIX}${id}`;
}

function uploadIdFromHandle(handle: string): string {
  if (!isStagedUploadHandle(handle)) {
    throw new StagedUploadError(
      "invalid_request",
      "Not a staged upload handle.",
    );
  }
  return handle.slice(STAGED_UPLOAD_HANDLE_PREFIX.length);
}

function isPrivateBlobHandle(value: unknown): value is PrivateBlobHandle {
  if (typeof value !== "object" || value === null) return false;
  const handle = value as Record<string, unknown>;
  return (
    typeof handle.id === "string" &&
    typeof handle.provider === "string" &&
    handle.opaque === true
  );
}

function parseBlobHandle(chunk: ChunkRow): PrivateBlobHandle {
  const handle: unknown = JSON.parse(chunk.blobHandleJson);
  if (!isPrivateBlobHandle(handle)) {
    throw new Error(
      `Staged upload chunk ${chunk.id} has an invalid private blob handle`,
    );
  }
  return handle;
}

function expectedChunkLength(row: UploadRow, index: number): number {
  return index < row.chunkCount - 1
    ? row.chunkBytes
    : row.byteLength - row.chunkBytes * (row.chunkCount - 1);
}

async function findUpload(id: string): Promise<UploadRow | null> {
  await stagedUploadsStore.ready();
  const rows = await getDb()
    .select()
    .from(stagedUploads)
    .where(eq(stagedUploads.id, id))
    .limit(1);
  return rows.at(0) ?? null;
}

async function requireOwnedUpload(
  id: string,
  owner: string,
  now: number,
): Promise<UploadRow> {
  if (!UPLOAD_ID.test(id)) {
    throw new StagedUploadError("not_found", "No such staged upload.");
  }
  const row = await findUpload(id);
  if (!row) throw new StagedUploadError("not_found", "No such staged upload.");
  if (row.ownerEmail !== owner) {
    throw new StagedUploadError(
      "forbidden",
      "This staged upload belongs to another user.",
    );
  }
  if (row.expiresAt <= now) {
    throw new StagedUploadError("expired", "This staged upload has expired.");
  }
  return row;
}

async function requireAllChunks(row: UploadRow): Promise<ChunkRow[]> {
  const chunks = await getDb()
    .select()
    .from(stagedUploadChunks)
    .where(eq(stagedUploadChunks.uploadId, row.id))
    .orderBy(asc(stagedUploadChunks.chunkIndex))
    .limit(row.chunkCount + 1);
  for (let index = 0; index < row.chunkCount; index++) {
    if (chunks[index]?.chunkIndex !== index) {
      throw new StagedUploadError(
        "incomplete",
        `Staged upload is missing chunk ${index} of ${row.chunkCount}.`,
      );
    }
  }
  return chunks.slice(0, row.chunkCount);
}

async function readChunk(row: UploadRow, chunk: ChunkRow): Promise<Uint8Array> {
  let data: Uint8Array;
  try {
    data = (await readPrivateBlob(parseBlobHandle(chunk))).data;
  } catch (error) {
    if (isPrivateBlobError(error)) {
      if (error.kind === "not_found" || error.kind === "gone") {
        throw new StagedUploadError(
          "incomplete",
          `Chunk ${chunk.chunkIndex} of this staged upload is no longer stored.`,
          { cause: error },
        );
      }
      if (error.kind === "not_configured") {
        throw new StagedUploadError(
          "storage_unavailable",
          "The storage that holds this staged upload is not connected.",
          { cause: error },
        );
      }
    }
    throw error;
  }
  if (data.byteLength !== expectedChunkLength(row, chunk.chunkIndex)) {
    throw new StagedUploadError(
      "hash_mismatch",
      `Chunk ${chunk.chunkIndex} of this staged upload has the wrong size.`,
    );
  }
  return data;
}

async function setExpiry(id: string, expiresAt: number): Promise<void> {
  await getDb().transaction(async (tx) => {
    await tx
      .update(stagedUploads)
      .set({ expiresAt })
      .where(eq(stagedUploads.id, id));
    await tx
      .update(stagedUploadChunks)
      .set({ expiresAt })
      .where(eq(stagedUploadChunks.uploadId, id));
  });
}

async function deleteBlobOrThrow(handle: PrivateBlobHandle): Promise<void> {
  const result = await deletePrivateBlob(handle);
  if (!result.deleted) {
    throw new Error(
      result.reason ?? `Private blob provider ${result.provider} kept the blob`,
    );
  }
}

async function deleteUploadAndChunks(id: string): Promise<void> {
  const chunks = await getDb()
    .select()
    .from(stagedUploadChunks)
    .where(eq(stagedUploadChunks.uploadId, id))
    .limit(SWEEP_BATCH_SIZE);
  const errors: unknown[] = [];
  for (const chunk of chunks) {
    try {
      await deleteBlobOrThrow(parseBlobHandle(chunk));
      await getDb()
        .delete(stagedUploadChunks)
        .where(eq(stagedUploadChunks.id, chunk.id));
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length > 0) {
    throw new AggregateError(
      errors,
      `${errors.length} chunk(s) of staged upload ${id} could not be deleted`,
    );
  }
  await getDb().delete(stagedUploads).where(eq(stagedUploads.id, id));
}

function normalizeMimeType(mimeType: unknown): string {
  const type =
    typeof mimeType === "string"
      ? (mimeType.split(";")[0]?.trim().toLowerCase() ?? "")
      : "";
  if (type.length > 255 || !MIME_TYPE.test(type)) {
    throw new StagedUploadError(
      "invalid_request",
      "mimeType must be a type/subtype media type.",
    );
  }
  return type;
}

function assertPurpose(purpose: unknown): asserts purpose is string {
  if (typeof purpose !== "string" || !PURPOSE.test(purpose)) {
    throw new StagedUploadError(
      "invalid_request",
      "purpose must be 1-64 lowercase letters, digits, '.', '_' or '-'.",
    );
  }
}

function validateStart(
  input: StagedUploadStartRequest,
  maxUploadBytes: number,
): StagedUploadStartRequest {
  const { byteLength, sha256, mimeType, purpose } = input;
  if (!Number.isSafeInteger(byteLength) || byteLength <= 0) {
    throw new StagedUploadError(
      "invalid_request",
      "byteLength must be a positive integer.",
    );
  }
  if (byteLength > maxUploadBytes) {
    throw new StagedUploadError(
      "too_large",
      `Staged uploads can be up to ${maxUploadBytes} bytes.`,
    );
  }
  if (typeof sha256 !== "string" || !SHA256_HEX.test(sha256)) {
    throw new StagedUploadError(
      "invalid_request",
      "sha256 must be 64 lowercase hex characters.",
    );
  }
  const type = normalizeMimeType(mimeType);
  assertPurpose(purpose);
  return { byteLength, sha256, mimeType: type, purpose };
}

async function assertStorageConfigured(): Promise<void> {
  let configured: boolean;
  try {
    configured = await isPrivateBlobConfiguredForRequest();
  } catch (error) {
    if (error instanceof CredentialUnavailableError) {
      throw new StagedUploadError("storage_unavailable", error.message, {
        cause: error,
      });
    }
    throw error;
  }
  if (!configured) {
    throw new StagedUploadError(
      "storage_unavailable",
      STORAGE_UNAVAILABLE_MESSAGE,
    );
  }
}

async function assertWithinQuota(
  owner: string,
  byteLength: number,
  now: number,
): Promise<void> {
  const rows = await getDb()
    .select({
      bytes: sql<
        string | number
      >`coalesce(sum(${stagedUploads.byteLength}), 0)`,
    })
    .from(stagedUploads)
    .where(
      and(
        eq(stagedUploads.ownerEmail, owner),
        gt(stagedUploads.expiresAt, now),
      ),
    );
  const held = rows.at(0);
  if (!held) {
    throw new Error("Staged upload quota query returned no row.");
  }
  const quota = getAppConfig().stagedUploads.perUserQuotaBytes;
  if (Number(held.bytes) + byteLength > quota) {
    throw new StagedUploadError(
      "quota_exceeded",
      `Staged uploads are limited to ${quota} bytes per user until older ones expire.`,
    );
  }
}

/**
 * Starts an upload, or returns the owner's existing finished upload of the
 * same bytes (same hash, size and type) with its expiry pushed out an hour.
 * The per-user quota is checked without a lock, so two concurrent starts can
 * overshoot it slightly; it exists to stop abandoned uploads piling up.
 */
export async function startStagedUpload(
  ownerEmail: string,
  input: StagedUploadStartRequest,
  now: number = Date.now(),
): Promise<StagedUploadStartResponse> {
  const owner = normalizeOwner(ownerEmail);
  const limits = getStagedUploadLimits();
  const request = validateStart(input, limits.maxUploadBytes);
  await assertStorageConfigured();
  await stagedUploadsStore.ready();
  const expiresAt = now + STAGED_UPLOAD_TTL_MS;

  const existing = await getDb()
    .select({ id: stagedUploads.id })
    .from(stagedUploads)
    .where(
      and(
        eq(stagedUploads.ownerEmail, owner),
        eq(stagedUploads.sha256, request.sha256),
        eq(stagedUploads.byteLength, request.byteLength),
        eq(stagedUploads.mimeType, request.mimeType),
        eq(stagedUploads.status, "complete"),
        gt(stagedUploads.expiresAt, now),
      ),
    )
    .limit(1);
  const reused = existing.at(0);
  if (reused) {
    await setExpiry(reused.id, expiresAt);
    return { ...limits, handle: handleFor(reused.id), expiresAt };
  }

  await assertWithinQuota(owner, request.byteLength, now);

  const chunkBytes = stagedUploadChunkBytes(limits.transportCeilingBytes);
  const chunkCount = Math.ceil(request.byteLength / chunkBytes);
  const id = randomUUID();
  await getDb().insert(stagedUploads).values({
    id,
    ownerEmail: owner,
    purpose: request.purpose,
    sha256: request.sha256,
    mimeType: request.mimeType,
    byteLength: request.byteLength,
    chunkBytes,
    chunkCount,
    status: "pending",
    createdAt: now,
    expiresAt,
  });
  return { ...limits, uploadId: id, chunkBytes, chunkCount, expiresAt };
}

/**
 * Stores one chunk. Sending an index again keeps the chunk already stored, so
 * a retry after a lost response is safe; `finish` checks the whole file's
 * hash either way.
 */
export async function putStagedUploadChunk(
  ownerEmail: string,
  uploadId: string,
  index: number,
  data: Uint8Array,
  now: number = Date.now(),
): Promise<void> {
  const owner = normalizeOwner(ownerEmail);
  const row = await requireOwnedUpload(uploadId, owner, now);
  if (row.status !== "pending") {
    throw new StagedUploadError(
      "invalid_request",
      "This staged upload is already finished.",
    );
  }
  if (!Number.isSafeInteger(index) || index < 0 || index >= row.chunkCount) {
    throw new StagedUploadError(
      "invalid_request",
      `Chunk index must be from 0 to ${row.chunkCount - 1}.`,
    );
  }
  const expected = expectedChunkLength(row, index);
  if (data.byteLength !== expected) {
    throw new StagedUploadError(
      data.byteLength > expected ? "too_large" : "invalid_request",
      `Chunk ${index} must be exactly ${expected} bytes.`,
    );
  }

  const blob = await putPrivateBlob({
    data,
    filename: `staged-upload-${row.id}-${index}`,
    mimeType: "application/octet-stream",
    ownerEmail: owner,
  });
  if (!blob) {
    throw new StagedUploadError(
      "storage_unavailable",
      STORAGE_UNAVAILABLE_MESSAGE,
    );
  }
  const inserted = await getDb()
    .insert(stagedUploadChunks)
    .values({
      id: randomUUID(),
      uploadId: row.id,
      chunkIndex: index,
      byteLength: data.byteLength,
      blobHandleJson: JSON.stringify(blob),
      expiresAt: row.expiresAt,
    })
    .onConflictDoNothing({
      target: [stagedUploadChunks.uploadId, stagedUploadChunks.chunkIndex],
    })
    .returning({ id: stagedUploadChunks.id });
  if (inserted.length === 0) await deleteBlobOrThrow(blob);
}

/**
 * Checks that every chunk is stored and that together they hash to the
 * declared sha256, then returns the handle. Finishing twice returns the same
 * handle. A hash mismatch deletes the upload.
 */
export async function finishStagedUpload(
  ownerEmail: string,
  uploadId: string,
  now: number = Date.now(),
): Promise<StagedUploadFinishResponse> {
  const owner = normalizeOwner(ownerEmail);
  const row = await requireOwnedUpload(uploadId, owner, now);
  const expiresAt = now + STAGED_UPLOAD_TTL_MS;
  if (row.status === "complete") {
    await setExpiry(row.id, expiresAt);
    return { handle: handleFor(row.id), expiresAt };
  }

  const chunks = await requireAllChunks(row);
  const hash = createHash("sha256");
  try {
    for (const chunk of chunks) hash.update(await readChunk(row, chunk));
  } catch (error) {
    if (error instanceof StagedUploadError && error.kind === "hash_mismatch") {
      await discardUpload(row.id, error);
    }
    throw error;
  }
  if (hash.digest("hex") !== row.sha256) {
    const mismatch = new StagedUploadError(
      "hash_mismatch",
      "The uploaded bytes don't match the declared sha256.",
    );
    await discardUpload(row.id, mismatch);
    throw mismatch;
  }

  await getDb().transaction(async (tx) => {
    await tx
      .update(stagedUploads)
      .set({ status: "complete", expiresAt })
      .where(eq(stagedUploads.id, row.id));
    await tx
      .update(stagedUploadChunks)
      .set({ expiresAt })
      .where(eq(stagedUploadChunks.uploadId, row.id));
  });
  return { handle: handleFor(row.id), expiresAt };
}

async function discardUpload(
  id: string,
  reason: StagedUploadError,
): Promise<void> {
  try {
    await deleteUploadAndChunks(id);
  } catch (cleanupError) {
    throw new StagedUploadError(reason.kind, reason.message, {
      cause: cleanupError,
    });
  }
}

export interface StagedUploadContents {
  bytes: Buffer;
  mimeType: string;
  sha256: string;
  byteLength: number;
}

/**
 * Reads a finished upload whole, in chunk order, for the request's user.
 *
 * Throws `StagedUploadError`: `forbidden` (no request user, or another
 * user's upload), `not_found`, `expired`, `incomplete` (not finished, or a
 * chunk is gone from storage), `hash_mismatch`, `storage_unavailable` (the
 * chunk's storage is not connected). Any other storage failure propagates as
 * the original `PrivateBlobError`, which says whether a retry may help.
 */
export async function readStagedUpload(
  handle: string,
): Promise<StagedUploadContents> {
  const owner = normalizeOwner(getRequestUserEmail());
  const row = await requireOwnedUpload(
    uploadIdFromHandle(handle),
    owner,
    Date.now(),
  );
  if (row.status !== "complete") {
    throw new StagedUploadError(
      "incomplete",
      "This staged upload was never finished.",
    );
  }
  const chunks = await requireAllChunks(row);
  const parts: Uint8Array[] = [];
  const hash = createHash("sha256");
  for (const chunk of chunks) {
    const data = await readChunk(row, chunk);
    hash.update(data);
    parts.push(data);
  }
  if (hash.digest("hex") !== row.sha256) {
    throw new StagedUploadError(
      "hash_mismatch",
      "This staged upload's stored bytes no longer match its sha256.",
    );
  }
  return {
    bytes: Buffer.concat(parts),
    mimeType: row.mimeType,
    sha256: row.sha256,
    byteLength: row.byteLength,
  };
}

/**
 * Stores bytes the server produced (a rendered export, for example) as a
 * finished single-chunk staged upload owned by the request user. It shares
 * the hour expiry, the sweep and the per-user quota with browser uploads, but
 * not `maxUploadBytes`, which bounds what a browser may send.
 *
 * Throws `StagedUploadError`: `forbidden` without a request user,
 * `invalid_request`, `quota_exceeded`, or `storage_unavailable` when no
 * private storage is connected.
 */
export async function stageServerBytes(
  bytes: Uint8Array,
  options: { purpose: string; mimeType: string },
): Promise<{ handle: string; expiresAt: number }> {
  const owner = normalizeOwner(getRequestUserEmail());
  const mimeType = normalizeMimeType(options.mimeType);
  assertPurpose(options.purpose);
  if (bytes.byteLength === 0) {
    throw new StagedUploadError(
      "invalid_request",
      "There are no bytes to stage.",
    );
  }
  await assertStorageConfigured();
  await stagedUploadsStore.ready();
  const now = Date.now();
  await assertWithinQuota(owner, bytes.byteLength, now);

  const id = randomUUID();
  const blob = await putPrivateBlob({
    data: bytes,
    filename: `staged-upload-${id}-0`,
    mimeType,
    ownerEmail: owner,
  });
  if (!blob) {
    throw new StagedUploadError(
      "storage_unavailable",
      STORAGE_UNAVAILABLE_MESSAGE,
    );
  }
  const expiresAt = now + STAGED_UPLOAD_TTL_MS;
  try {
    await getDb().transaction(async (tx) => {
      await tx.insert(stagedUploads).values({
        id,
        ownerEmail: owner,
        purpose: options.purpose,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        mimeType,
        byteLength: bytes.byteLength,
        chunkBytes: bytes.byteLength,
        chunkCount: 1,
        status: "complete",
        createdAt: now,
        expiresAt,
      });
      await tx.insert(stagedUploadChunks).values({
        id: randomUUID(),
        uploadId: id,
        chunkIndex: 0,
        byteLength: bytes.byteLength,
        blobHandleJson: JSON.stringify(blob),
        expiresAt,
      });
    });
  } catch (error) {
    try {
      await deleteBlobOrThrow(blob);
    } catch (cleanupError) {
      throw new AggregateError(
        [error, cleanupError],
        "Staging server bytes failed and blob cleanup failed",
      );
    }
    throw error;
  }
  return { handle: handleFor(id), expiresAt };
}

/**
 * A link that reads a finished upload straight from storage until the upload
 * expires, for the request user. Null when storage can't hand one out: the
 * blob is encrypted, or the upload has more than one chunk.
 *
 * Throws `StagedUploadError` for the same refusals as `readStagedUpload`.
 */
export async function getStagedUploadReadUrl(
  handle: string,
  options: { contentType?: string; contentDisposition?: string } = {},
): Promise<{ url: string; expiresAt: string } | null> {
  const owner = normalizeOwner(getRequestUserEmail());
  const now = Date.now();
  const row = await requireOwnedUpload(uploadIdFromHandle(handle), owner, now);
  if (row.status !== "complete") {
    throw new StagedUploadError(
      "incomplete",
      "This staged upload was never finished.",
    );
  }
  if (row.chunkCount !== 1) return null;
  const chunk = (await requireAllChunks(row)).at(0);
  if (!chunk) {
    throw new StagedUploadError(
      "incomplete",
      "Staged upload is missing chunk 0 of 1.",
    );
  }
  return getPrivateBlobReadUrl(parseBlobHandle(chunk), {
    expiresInSeconds: Math.max(1, Math.floor((row.expiresAt - now) / 1000)),
    contentType: options.contentType ?? row.mimeType,
    ...(options.contentDisposition
      ? { contentDisposition: options.contentDisposition }
      : {}),
  });
}

/**
 * Deletes the request user's staged uploads. Handles that no longer exist
 * count as deleted. Throws `StagedUploadDeleteError` listing every handle it
 * could not delete (malformed, another user's, or storage refused); the rest
 * are still deleted, and the sweep retries leftover chunks once they expire.
 */
export async function deleteStagedUploads(
  handles: readonly string[],
): Promise<void> {
  const owner = normalizeOwner(getRequestUserEmail());
  await stagedUploadsStore.ready();
  const failures: Array<{ handle: string; error: unknown }> = [];
  for (const handle of new Set(handles)) {
    try {
      const id = uploadIdFromHandle(handle);
      const row = await findUpload(id);
      if (!row) continue;
      if (row.ownerEmail !== owner) {
        throw new StagedUploadError(
          "forbidden",
          "This staged upload belongs to another user.",
        );
      }
      await deleteUploadAndChunks(id);
    } catch (error) {
      failures.push({ handle, error });
    }
  }
  if (failures.length > 0) throw new StagedUploadDeleteError(failures);
}

export interface StagedUploadSweepResult {
  chunksRemoved: number;
  uploadsRemoved: number;
  failedChunks: number;
}

/**
 * Deletes expired chunks (blob first, then row) and then expired upload rows
 * with no chunks left. Throws after the pass when any chunk blob could not be
 * deleted, so the sweep runner records the failure; those rows stay for the
 * next pass.
 */
export async function sweepExpiredStagedUploads(
  options: { deadlineAt?: number; signal?: AbortSignal; now?: number } = {},
): Promise<StagedUploadSweepResult> {
  const startedAt = Date.now();
  const now = options.now ?? startedAt;
  const deadlineAt = Math.min(
    options.deadlineAt ?? startedAt + MAX_SWEEP_DURATION_MS,
    startedAt + MAX_SWEEP_DURATION_MS,
  );
  options.signal?.throwIfAborted();
  await stagedUploadsStore.ready();
  const result: StagedUploadSweepResult = {
    chunksRemoved: 0,
    uploadsRemoved: 0,
    failedChunks: 0,
  };
  const failures: unknown[] = [];
  const failedIds = new Set<string>();

  while (Date.now() < deadlineAt) {
    options.signal?.throwIfAborted();
    const expired = await getDb()
      .select()
      .from(stagedUploadChunks)
      .where(lte(stagedUploadChunks.expiresAt, now))
      .orderBy(asc(stagedUploadChunks.expiresAt), asc(stagedUploadChunks.id))
      .limit(SWEEP_BATCH_SIZE + failedIds.size);
    const batch = expired.filter((chunk) => !failedIds.has(chunk.id));
    if (batch.length === 0) break;
    for (const chunk of batch) {
      options.signal?.throwIfAborted();
      try {
        await deleteBlobOrThrow(parseBlobHandle(chunk));
        await getDb()
          .delete(stagedUploadChunks)
          .where(eq(stagedUploadChunks.id, chunk.id));
        result.chunksRemoved++;
      } catch (error) {
        failedIds.add(chunk.id);
        failures.push(error);
      }
    }
    if (expired.length < SWEEP_BATCH_SIZE + failedIds.size) break;
  }
  result.failedChunks = failedIds.size;

  while (Date.now() < deadlineAt) {
    options.signal?.throwIfAborted();
    const expiredUploads = await getDb()
      .select({ id: stagedUploads.id })
      .from(stagedUploads)
      .where(
        and(
          lte(stagedUploads.expiresAt, now),
          sql`not exists (select 1 from ${stagedUploadChunks} where ${stagedUploadChunks.uploadId} = ${stagedUploads.id})`,
        ),
      )
      .limit(SWEEP_BATCH_SIZE);
    if (expiredUploads.length === 0) break;
    await getDb()
      .delete(stagedUploads)
      .where(
        inArray(
          stagedUploads.id,
          expiredUploads.map(({ id }) => id),
        ),
      );
    result.uploadsRemoved += expiredUploads.length;
    if (expiredUploads.length < SWEEP_BATCH_SIZE) break;
  }

  if (failures.length > 0) {
    throw new AggregateError(
      failures,
      `Staged upload sweep could not delete ${failures.length} expired chunk blob(s)`,
    );
  }
  return result;
}
