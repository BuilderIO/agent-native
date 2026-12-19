import { createHash, randomUUID } from "node:crypto";

import { getDbExec } from "@agent-native/core/db";

export interface StagingObjectStore {
  putObject(key: string, bytes: Uint8Array): Promise<void>;
  getObject(key: string): Promise<Uint8Array>;
  deleteObject(key: string): Promise<void>;
}

export interface StagingUpload {
  stagingKey: string;
  uploadId: string;
  targetKey: string;
  storageFingerprint: string;
}

export type MultipartUploadState = "active" | "gone" | "unknown";

export type StagedChunk = { offset: number; bytes: Uint8Array };

export type StagedChunkRef = {
  offset: number;
  length: number;
  objectKey: string;
};

const REFS_PER_PAGE = 1_000;
const SWEEP_UPLOADS_PER_RUN = 25;
export const STAGING_PROBE_AFTER_MS = 60 * 60 * 1000;

export function stagedChunkObjectKey(
  upload: Pick<StagingUpload, "stagingKey" | "uploadId">,
  offset: number,
  length: number,
): string {
  const uploadTag = createHash("sha256")
    .update(upload.uploadId)
    .digest("hex")
    .slice(0, 24);
  return `${upload.stagingKey}/${uploadTag}/${offset}-${length}`;
}

function rowInteger(value: unknown, label: string): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new Error(`Multipart staging row has an invalid ${label}`);
  }
  return n;
}

function readRef(row: unknown): StagedChunkRef {
  const r = row as {
    byte_offset?: unknown;
    byte_length?: unknown;
    object_key?: unknown;
  };
  if (typeof r.object_key !== "string" || !r.object_key) {
    throw new Error("Multipart staging row has no object key");
  }
  return {
    offset: rowInteger(r.byte_offset, "byte offset"),
    length: rowInteger(r.byte_length, "byte length"),
    objectKey: r.object_key,
  };
}

function warn(message: string, error: unknown): void {
  console.warn(
    `[multipart-staging] ${message}:`,
    error instanceof Error ? error.message : String(error),
  );
}

async function writeRef(
  upload: StagingUpload,
  ref: StagedChunkRef,
  cleanupId: string | null,
): Promise<void> {
  const now = new Date().toISOString();
  await getDbExec().execute({
    sql: `INSERT INTO multipart_staging_parts
        (staging_key, upload_id, byte_offset, byte_length, object_key,
         target_key, storage_fingerprint, created_at, updated_at, cleanup_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8, $9)
      ON CONFLICT (staging_key, upload_id, byte_offset, byte_length) DO UPDATE SET
        cleanup_id = CASE WHEN multipart_staging_parts.cleanup_id IS NULL
                          THEN excluded.cleanup_id
                          ELSE COALESCE(excluded.cleanup_id, $10) END,
        updated_at = CASE WHEN excluded.cleanup_id IS NULL THEN excluded.updated_at
                          ELSE multipart_staging_parts.updated_at END`,
    args: [
      upload.stagingKey,
      upload.uploadId,
      ref.offset,
      ref.length,
      ref.objectKey,
      upload.targetKey,
      upload.storageFingerprint,
      now,
      cleanupId,
      randomUUID(),
    ],
  });
}

// Mark before DELETE so an overlapping PUT sees cleanup in progress. A late
// writer takes a fresh claim, even if the original row is already gone. Only
// its own successful DELETE can retire that claim, leaving failures retryable.
async function deleteRef(
  store: StagingObjectStore,
  upload: StagingUpload,
  ref: StagedChunkRef,
): Promise<void> {
  const cleanupId = randomUUID();
  await writeRef(upload, ref, cleanupId);
  await store.deleteObject(ref.objectKey);
  await getDbExec().execute({
    sql: `DELETE FROM multipart_staging_parts
      WHERE staging_key = $1 AND upload_id = $2
        AND byte_offset = $3 AND byte_length = $4 AND cleanup_id = $5`,
    args: [
      upload.stagingKey,
      upload.uploadId,
      ref.offset,
      ref.length,
      cleanupId,
    ],
  });
}

export async function stageChunk(
  store: StagingObjectStore,
  upload: StagingUpload,
  offset: number,
  bytes: Uint8Array,
): Promise<void> {
  const objectKey = stagedChunkObjectKey(upload, offset, bytes.byteLength);
  const ref = { offset, length: bytes.byteLength, objectKey };
  await writeRef(upload, ref, null);
  try {
    await store.putObject(objectKey, bytes);
  } catch (error) {
    // The bucket may have stored the bytes after abort removed our row.
    // Refresh the reference and supersede any earlier cleanup for the sweep.
    await writeRef(upload, ref, null);
    throw error;
  }
  const { rows } = await getDbExec().execute({
    sql: `SELECT 1 AS present FROM multipart_staging_parts
      WHERE staging_key = $1 AND upload_id = $2
        AND byte_offset = $3 AND byte_length = $4 AND cleanup_id IS NULL`,
    args: [upload.stagingKey, upload.uploadId, offset, bytes.byteLength],
  });
  if (rows.length === 0) await deleteRef(store, upload, ref);
}

async function* stagedRefs(
  upload: Pick<StagingUpload, "stagingKey" | "uploadId">,
  fromOffset: number,
  toOffset: number,
): AsyncGenerator<StagedChunkRef> {
  let after: StagedChunkRef | null = null;
  for (;;) {
    const { rows } = await getDbExec().execute({
      sql: `SELECT byte_offset, byte_length, object_key FROM multipart_staging_parts
        WHERE staging_key = $1 AND upload_id = $2
          AND byte_offset >= $3 AND byte_offset < $4
          AND (byte_offset, byte_length) > ($5, $6)
        ORDER BY byte_offset, byte_length
        LIMIT $7`,
      args: [
        upload.stagingKey,
        upload.uploadId,
        fromOffset,
        toOffset,
        after?.offset ?? -1,
        after?.length ?? -1,
        REFS_PER_PAGE,
      ],
    });
    for (const row of rows) {
      after = readRef(row);
      yield after;
    }
    if (rows.length < REFS_PER_PAGE) return;
  }
}

async function readRefs(
  upload: StagingUpload,
  fromOffset: number,
  toOffset: number,
): Promise<StagedChunkRef[]> {
  const refs: StagedChunkRef[] = [];
  for await (const ref of stagedRefs(upload, fromOffset, toOffset)) {
    refs.push(ref);
  }
  return refs;
}

export function coveringRefs<T extends { offset: number; length: number }>(
  refs: T[],
  fromOffset: number,
  toOffset: number,
): T[] | null {
  const startingAt = new Map<number, T[]>();
  for (const ref of refs) {
    if (ref.length <= 0 || ref.offset + ref.length > toOffset) continue;
    const list = startingAt.get(ref.offset);
    if (list) list.push(ref);
    else startingAt.set(ref.offset, [ref]);
  }
  const reachesEnd = new Map<number, T>();
  const offsets = [...startingAt.keys()].sort((a, b) => b - a);
  for (const offset of offsets) {
    for (const ref of startingAt.get(offset) ?? []) {
      const end = ref.offset + ref.length;
      if (end === toOffset || reachesEnd.has(end)) {
        reachesEnd.set(offset, ref);
        break;
      }
    }
  }
  const chain: T[] = [];
  let cursor = fromOffset;
  while (cursor < toOffset) {
    const ref = reachesEnd.get(cursor);
    if (!ref) return null;
    chain.push(ref);
    cursor += ref.length;
  }
  return cursor === toOffset ? chain : null;
}

export async function findStagedRange(
  upload: StagingUpload,
  fromOffset: number,
  toOffset: number,
): Promise<StagedChunkRef[] | null> {
  if (toOffset <= fromOffset) return null;
  return coveringRefs(
    await readRefs(upload, fromOffset, toOffset),
    fromOffset,
    toOffset,
  );
}

export async function readStagedChunks(
  store: StagingObjectStore,
  refs: StagedChunkRef[],
  fromOffset: number,
  toOffset: number,
): Promise<Uint8Array> {
  const chunks = await Promise.all(
    refs.map(async (ref): Promise<StagedChunk> => {
      const bytes = await store.getObject(ref.objectKey);
      if (bytes.byteLength !== ref.length) {
        throw new Error(
          `Staged chunk at ${ref.offset} has ${bytes.byteLength} bytes; expected ${ref.length}`,
        );
      }
      return { offset: ref.offset, bytes };
    }),
  );
  const joined = joinContiguous(chunks, fromOffset, toOffset);
  if (!joined) {
    throw new Error(
      `Staged chunks do not cover bytes ${fromOffset}-${toOffset}`,
    );
  }
  return joined;
}

export function joinContiguous(
  chunks: StagedChunk[],
  fromOffset: number,
  toOffset: number,
): Uint8Array | null {
  if (toOffset < fromOffset) return null;
  if (toOffset === fromOffset) {
    return chunks.length === 0 ? new Uint8Array(0) : null;
  }
  const out = new Uint8Array(toOffset - fromOffset);
  let cursor = fromOffset;
  for (const chunk of [...chunks].sort((a, b) => a.offset - b.offset)) {
    if (chunk.offset !== cursor) return null;
    if (cursor + chunk.bytes.byteLength > toOffset) return null;
    out.set(chunk.bytes, cursor - fromOffset);
    cursor += chunk.bytes.byteLength;
  }
  return cursor === toOffset ? out : null;
}

async function dropStaged(
  store: StagingObjectStore,
  upload: StagingUpload,
  beforeOffset?: number,
): Promise<boolean> {
  try {
    let complete = true;
    for await (const ref of stagedRefs(
      upload,
      0,
      beforeOffset ?? Number.MAX_SAFE_INTEGER,
    )) {
      try {
        await deleteRef(store, upload, ref);
      } catch (error) {
        complete = false;
        warn("failed to delete a staged chunk object", error);
      }
    }
    return complete;
  } catch (error) {
    warn("failed to clear staged chunks", error);
    return false;
  }
}

export async function clearStaged(
  store: StagingObjectStore,
  upload: StagingUpload,
): Promise<void> {
  await dropStaged(store, upload);
}

export async function clearStagedBefore(
  store: StagingObjectStore,
  upload: StagingUpload,
  offset: number,
): Promise<void> {
  await dropStaged(store, upload, offset);
}

export async function sweepExpiredStaging(options: {
  store: StagingObjectStore;
  storageFingerprint: string;
  probe: (targetKey: string, uploadId: string) => Promise<MultipartUploadState>;
  now?: number;
}): Promise<{ checked: number; cleared: number }> {
  const now = options.now ?? Date.now();
  const probedAt = new Date(now).toISOString();
  const idleSince = new Date(now - STAGING_PROBE_AFTER_MS).toISOString();
  let checked = 0;
  let cleared = 0;
  const { rows } = await getDbExec().execute({
    sql: `SELECT staging_key, upload_id, MIN(target_key) AS target_key
      FROM multipart_staging_parts
      WHERE storage_fingerprint = $1
      GROUP BY staging_key, upload_id
      HAVING MAX(updated_at) < $2
        AND (MAX(probed_at) IS NULL OR MAX(probed_at) < $2)
      ORDER BY MAX(probed_at) NULLS FIRST, MAX(updated_at)
      LIMIT $3`,
    args: [options.storageFingerprint, idleSince, SWEEP_UPLOADS_PER_RUN],
  });
  for (const row of rows) {
    const r = row as {
      staging_key?: unknown;
      upload_id?: unknown;
      target_key?: unknown;
    };
    if (
      typeof r.staging_key !== "string" ||
      typeof r.upload_id !== "string" ||
      typeof r.target_key !== "string"
    ) {
      throw new Error("Multipart staging sweep read a malformed upload row");
    }
    checked += 1;
    const upload = {
      stagingKey: r.staging_key,
      uploadId: r.upload_id,
      targetKey: r.target_key,
      storageFingerprint: options.storageFingerprint,
    };
    let state: MultipartUploadState;
    try {
      state = await options.probe(r.target_key, r.upload_id);
    } catch (error) {
      warn("failed to check a staged upload", error);
      state = "unknown";
    }
    if (state === "gone" && (await dropStaged(options.store, upload))) {
      cleared += 1;
      continue;
    }
    await getDbExec().execute({
      sql: `UPDATE multipart_staging_parts SET probed_at = $3
        WHERE staging_key = $1 AND upload_id = $2`,
      args: [upload.stagingKey, upload.uploadId, probedAt],
    });
  }
  return { checked, cleared };
}
