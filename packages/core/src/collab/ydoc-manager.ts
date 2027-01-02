import * as Y from "yjs";

import {
  dbOpTimeoutMs,
  getDbExec,
  getEnclosingTransactionDbExec,
  insideDbTransactionCallback,
  type DbExec,
} from "../db/client.js";
import { emitCollabUpdate } from "./emitter.js";
import {
  applyJsonDiff,
  applyJsonPatch,
  yDocToJson,
  initYDocWithJson,
  type PatchOp,
} from "./json-to-yjs.js";
import {
  SNAPSHOT_ADOPTION_MAP,
  type LiveCopyCatchUp,
} from "./live-copy-tasks.js";
import {
  applyLiveCopyUpdate,
  assertLiveCopy,
  assertOwnTransaction,
  commitLiveCopy,
  editLiveCopyState,
  liveCopiesDefined,
  liveCopyBindingFor,
  LiveCopyError,
  persistLiveCopyCall,
  readLiveCopyState,
  readStoredLiveCopy,
  liveCopyWriteRefused,
  refuseLiveCopyWrite,
  sameStamp,
  seedLiveCopyState,
  type LiveCopyBinding,
  type LiveCopyOutcome,
  type StoredLiveCopy,
} from "./live-copy.js";
import {
  collabStateDigest,
  ensureTable,
  CollabStateMalformedError,
  loadYDocRecord,
  loadYDocRecordWithClient,
  lockYDocRowWithClient,
  loadYDocStamp,
  loadYDocVersion,
  saveYDocState as saveStoredYDocState,
  trySaveYDocState,
  trySaveYDocStateWithClient,
  type YDocStamp,
} from "./storage.js";
import { uint8ArrayToBase64 } from "./storage.js";
import { applyTextToYDoc, initYDocWithText } from "./text-to-yjs.js";
import { searchAndReplaceInYXml, extractTextFromYXml } from "./xml-ops.js";

const DEFAULT_FIELD = "content";

export class CollabBaseVersionConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CollabBaseVersionConflictError";
  }
}

export class CollabWriteBusyError extends Error {
  constructor(docId: string) {
    super(`Document ${docId} is busy with another write; try again shortly.`);
    this.name = "CollabWriteBusyError";
  }
}

export class CollabWriteInTransactionError extends Error {
  constructor(docId: string) {
    super(
      `Document ${docId} was written inside a database transaction; write it after the transaction commits.`,
    );
    this.name = "CollabWriteInTransactionError";
  }
}

const MAX_CACHE = 50;

function touchAgentPresence(
  docId: string,
  requestSource: string | undefined,
  edit: { descriptor: Record<string, unknown>; label?: string } | null,
): void {
  if (requestSource !== "agent") return;
  import("./agent-presence.js")
    .then((mod) => {
      mod.agentTouchDocument(docId, edit ? { edit: edit as any } : undefined);
    })
    .catch(() => {
      // Presence is best-effort; never fail the write for it.
    });
}

export function computeTextEditDescriptor(
  oldText: string,
  newText: string,
): { kind: "text"; quote: string } | { kind: "doc" } {
  let start = 0;
  const maxStart = Math.min(oldText.length, newText.length);
  while (start < maxStart && oldText[start] === newText[start]) start++;

  let endOld = oldText.length;
  let endNew = newText.length;
  while (
    endOld > start &&
    endNew > start &&
    oldText[endOld - 1] === newText[endNew - 1]
  ) {
    endOld--;
    endNew--;
  }

  const inserted = newText.slice(start, endNew).trim();
  if (inserted.length > 0) {
    return { kind: "text", quote: inserted.slice(0, 120) };
  }
  return { kind: "doc" };
}

interface CacheEntry {
  doc: Y.Doc;
  lastAccess: number;
  syncedVersion: number | null;
}

const _cache = new Map<string, CacheEntry>();
const _writeLocks = new Map<string, Promise<void>>();
/** Writes holding or waiting for each document's lock. */
const _writesPending = new Map<string, number>();
const _refreshLocks = new Map<string, Promise<void>>();
const _loadLocks = new Map<string, Promise<Y.Doc>>();

export interface PreparedYDocMutationLease {
  doc: Y.Doc;
  baseVersion: number | null;
  persist(transaction: DbExec, textSnapshot: string): Promise<void>;
}

function evictIfNeeded(): void {
  if (_cache.size <= MAX_CACHE) return;
  let oldest: string | null = null;
  let oldestTime = Infinity;
  for (const [id, entry] of _cache) {
    if (entry.lastAccess < oldestTime) {
      oldestTime = entry.lastAccess;
      oldest = id;
    }
  }
  if (oldest) {
    const entry = _cache.get(oldest);
    entry?.doc.destroy();
    _cache.delete(oldest);
  }
}

/**
 * Runs `fn` alone among this instance's writes to `docId`. A live copy's
 * writes queue here, ahead of its runner, so the runner's own queue never
 * sees them; the binding bounds them instead.
 */
async function withDocWriteLock<T>(
  docId: string,
  fn: () => Promise<T>,
  refusePath?: string,
  options: { ownTransaction?: boolean } = {},
): Promise<T> {
  // A write takes its place in line before its first await, so writes keep
  // their call order and a slow `appliesTo` cannot let a burst past the bound.
  const ahead = _writesPending.get(docId) ?? 0;
  _writesPending.set(docId, ahead + 1);
  const previous = _writeLocks.get(docId) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.catch(() => {}).then(() => current);
  _writeLocks.set(docId, chained);
  // Not in `finally`: a refused write releases while earlier writes still run.
  void chained.then(() => {
    if (_writeLocks.get(docId) === chained) _writeLocks.delete(docId);
  });

  try {
    const binding = liveCopiesDefined()
      ? await liveCopyBindingFor(docId)
      : undefined;
    if (!binding && options.ownTransaction) refuseCallerTransaction(docId);
    if (binding) {
      // Refused outright, not as a full queue a retry could get past.
      if (binding && refusePath !== undefined) {
        throw liveCopyWriteRefused(docId, refusePath);
      }
      // Before waiting: from a binding's persist, which runs in its commit's
      // transaction, this write would wait on the lock that commit holds.
      if (binding) assertOwnTransaction(docId, "This write");
      if (binding && ahead > binding.maxWaitingWrites) {
        throw new LiveCopyError(
          "build_failed",
          docId,
          `Live copy ${docId} already has ${binding.maxWaitingWrites} writes waiting; try again shortly.`,
          { reason: "queue_full" },
        );
      }
    }
    await previous.catch(() => {});
    // Checked under the lock so a binding defined while this write waited
    // still refuses it.
    if (refusePath !== undefined) {
      const refusal = refuseLiveCopyWrite(docId, refusePath);
      if (refusal) await refusal;
    }
    return await fn();
  } finally {
    release();
    const pending = (_writesPending.get(docId) ?? 1) - 1;
    if (pending > 0) _writesPending.set(docId, pending);
    else _writesPending.delete(docId);
  }
}

export async function withPreparedYDocMutation<T>(
  docId: string,
  requestSource: string | undefined,
  run: (lease: PreparedYDocMutationLease) => Promise<T>,
): Promise<T> {
  return withDocWriteLock(
    docId,
    async () => {
      const latest = await loadYDocRecord(docId);
      const candidate = new Y.Doc();
      if (latest?.state.length) Y.applyUpdate(candidate, latest.state);
      const baseVector = Y.encodeStateVector(candidate);
      const baseVersion = latest?.version ?? null;
      let persisted = false;
      const lease: PreparedYDocMutationLease = {
        doc: candidate,
        baseVersion,
        persist: async (transaction, textSnapshot) => {
          if (persisted) {
            throw new Error("Prepared Yjs mutation was already persisted");
          }
          const saved = await trySaveYDocStateWithClient(
            transaction,
            docId,
            Y.encodeStateAsUpdate(candidate),
            textSnapshot,
            baseVersion,
          );
          if (!saved) {
            throw new CollabBaseVersionConflictError(
              `Document ${docId} changed while the prepared mutation was committing.`,
            );
          }
          persisted = true;
        },
      };

      try {
        const result = await run(lease);
        if (!persisted) {
          candidate.destroy();
          return result;
        }
        const update = Y.encodeStateAsUpdate(candidate, baseVector);
        cacheStoredDoc(
          docId,
          candidate,
          baseVersion === null ? 0 : baseVersion + 1,
        );
        if (update.length > 0) {
          emitCollabUpdate(docId, uint8ArrayToBase64(update), requestSource);
        }
        return result;
      } catch (error) {
        candidate.destroy();
        throw error;
      }
    },
    "withPreparedYDocMutation",
  );
}

type StoredEdit<T> =
  | { changed: false; result: T }
  | { changed: true; snapshot: string; result: T };

async function editStoredDoc<T>(
  docId: string,
  edit: (doc: Y.Doc) => StoredEdit<T>,
): Promise<T> {
  await ensureTable();
  for (let attempt = 0; attempt < 5; attempt++) {
    const outcome = await inWriteTransaction(docId, async (tx) => {
      await tx.execute({
        sql: "SELECT set_config('lock_timeout', ?, true)",
        args: [
          `${Math.max(1, Math.min(5_000, Math.floor(dbOpTimeoutMs() * 0.6)))}ms`,
        ],
      });
      const lockStarted = performance.now();
      await lockYDocRowWithClient(tx, docId);
      const lockMs = performance.now() - lockStarted;
      if (lockMs > 1000) {
        console.warn(
          `[collab] ${docId} waited ${Math.round(lockMs)} ms for its row lock`,
        );
      }
      const stored = await loadYDocRecordWithClient(tx, docId);
      const baseVersion = stored?.version ?? null;
      const doc = new Y.Doc();
      try {
        if (stored?.state.length) Y.applyUpdate(doc, stored.state);
        const edited = edit(doc);
        if (!edited.changed) {
          return { doc, version: baseVersion, result: edited.result };
        }
        const saved = await trySaveYDocStateWithClient(
          tx,
          docId,
          Y.encodeStateAsUpdate(doc),
          edited.snapshot,
          baseVersion,
        );
        if (saved) {
          return {
            doc,
            version: baseVersion === null ? 0 : baseVersion + 1,
            result: edited.result,
          };
        }
      } catch (error) {
        doc.destroy();
        throw error;
      }
      doc.destroy();
      return null;
    }).catch((error: unknown) => {
      throw isLockTimeout(error) ? new CollabWriteBusyError(docId) : error;
    });
    if (outcome) {
      cacheStoredDoc(docId, outcome.doc, outcome.version);
      return outcome.result;
    }
  }

  throw new CollabBaseVersionConflictError(
    `Document ${docId} kept changing while the edit was being applied; the write was not saved.`,
  );
}

function isLockTimeout(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === "55P03";
}

function refuseCallerTransaction(docId: string): void {
  if (
    getEnclosingTransactionDbExec({ allowUnscoped: true }) ||
    insideDbTransactionCallback()
  ) {
    throw new CollabWriteInTransactionError(docId);
  }
}

function inWriteTransaction<T>(
  docId: string,
  write: (tx: DbExec) => Promise<T>,
): Promise<T> {
  const exec = getDbExec();
  if (typeof exec.transaction !== "function") {
    throw new Error(
      `Document ${docId} needs a database that supports transactions.`,
    );
  }
  return exec.transaction(write);
}

function cacheStoredDoc(
  docId: string,
  doc: Y.Doc,
  version: number | null,
): void {
  const previous = _cache.get(docId);
  if (previous?.doc !== doc) previous?.doc.destroy();
  _cache.set(docId, { doc, lastAccess: Date.now(), syncedVersion: version });
  evictIfNeeded();
}

async function mergeNewerStoredState(
  docId: string,
  entry: CacheEntry,
): Promise<void> {
  const inFlight = _refreshLocks.get(docId);
  if (inFlight) return inFlight;

  const refresh = (async () => {
    const storedVersion = await loadYDocVersion(docId);
    if (storedVersion === null) return;
    if (entry.syncedVersion === storedVersion) return;

    const record = await loadYDocRecord(docId);
    if (record === null) return;
    if (record.state.length > 0) Y.applyUpdate(entry.doc, record.state);
    entry.syncedVersion = record.version;
  })();

  _refreshLocks.set(docId, refresh);
  try {
    await refresh;
  } finally {
    if (_refreshLocks.get(docId) === refresh) _refreshLocks.delete(docId);
  }
}

async function loadDoc(docId: string): Promise<Y.Doc> {
  const inFlight = _loadLocks.get(docId);
  if (inFlight) return inFlight;

  const load = (async () => {
    const reCached = _cache.get(docId);
    if (reCached) {
      reCached.lastAccess = Date.now();
      return reCached.doc;
    }

    const doc = new Y.Doc();
    let record = await loadYDocRecord(docId);
    if (record && record.state.length > 0) {
      Y.applyUpdate(doc, record.state);
    }
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const storedVersion = await loadYDocVersion(docId);
      if (storedVersion === (record?.version ?? null)) break;
      record = await loadYDocRecord(docId);
      if (record && record.state.length > 0) {
        Y.applyUpdate(doc, record.state);
      }
    }

    evictIfNeeded();
    _cache.set(docId, {
      doc,
      lastAccess: Date.now(),
      syncedVersion: record?.version ?? null,
    });
    return doc;
  })();

  _loadLocks.set(docId, load);
  try {
    return await load;
  } finally {
    _loadLocks.delete(docId);
  }
}

async function awaitPendingWrite(docId: string): Promise<void> {
  const pending = _writeLocks.get(docId);
  if (pending) await pending.catch(() => {});
}

type ReadTarget =
  | { kind: "doc"; doc: Y.Doc }
  | { kind: "live"; binding: LiveCopyBinding };

async function readTarget(docId: string): Promise<ReadTarget> {
  // A live copy is read from SQL, never from a write in flight here, so it
  // skips the write lock: a binding's persist runs under that lock and may
  // read its own document.
  if (liveCopiesDefined()) {
    const binding = await liveCopyBindingFor(docId);
    if (binding) return { kind: "live", binding };
  }
  await awaitPendingWrite(docId);
  // Looked up again: the write waited for may have made it a live copy.
  const binding = await liveCopyBindingFor(docId);
  if (binding) return { kind: "live", binding };
  const cached = _cache.get(docId);
  if (cached) {
    cached.lastAccess = Date.now();
    await mergeNewerStoredState(docId, cached);
    return { kind: "doc", doc: cached.doc };
  }
  return { kind: "doc", doc: await loadDoc(docId) };
}

/** The cached document, for callers that only read it. */
async function readDoc(docId: string, path: string): Promise<Y.Doc> {
  const target = await readTarget(docId);
  if (target.kind === "doc") return target.doc;
  throw new LiveCopyError(
    "read_refused",
    docId,
    `Document ${docId} is a live copy, which is never decoded on the request thread, so ${path} cannot read it; use readLiveCopy or getState.`,
    { reason: path },
  );
}

/** Refuses live copies with `read_refused`; read those with `readLiveCopy`. */
export async function getDoc(docId: string): Promise<Y.Doc> {
  return readDoc(docId, "getDoc");
}

/**
 * Commits a client update. Once any live copy is defined, the result says
 * whether the app's rows were derived from it; with none defined it is
 * undefined, as before live copies existed.
 */
export async function applyUpdate(
  docId: string,
  update: Uint8Array,
  requestSource?: string,
): Promise<LiveCopyOutcome | undefined> {
  return withDocWriteLock(
    docId,
    async () => {
      const liveCopy = await liveCopyBindingFor(docId);
      if (liveCopy) {
        return commitLiveCopyUpdate(liveCopy, docId, update, requestSource);
      }
      await editStoredDoc(docId, (doc) => {
        Y.applyUpdate(doc, update);
        return {
          changed: true,
          snapshot: doc.getText(DEFAULT_FIELD).toString(),
          result: null,
        };
      });

      emitCollabUpdate(docId, uint8ArrayToBase64(update), requestSource);
      return liveCopiesDefined()
        ? { liveCopy: "not_derived", liveCopyReason: "not_live_copy" }
        : undefined;
    },
    undefined,
    { ownTransaction: true },
  );
}

const LIVE_COPY_COMMIT_ATTEMPTS = 5;

// An empty Yjs update: no structs, no deletions.
const EMPTY_STATE = new Uint8Array([0, 0]);
const EMPTY_CATCH_UP: LiveCopyCatchUp = {
  stateVector: new Uint8Array([0]),
  deletions: EMPTY_STATE,
};

interface LiveCopyCacheEntry {
  /** Bytes are valid only for the binding that checked them. */
  binding: LiveCopyBinding;
  state: Uint8Array;
  catchUp: LiveCopyCatchUp;
  /** The row the bytes came from; null when the copy was absent. */
  stamp: YDocStamp | null;
  /** derive(state); null when the copy is absent or unseeded. */
  text: string | null;
  lastAccess: number;
}

// Live copies are cached as validated bytes, never as a Y.Doc.
const _liveCopyCache = new Map<string, LiveCopyCacheEntry>();

/** Caches the bytes `stored` holds; null caches an absent copy. */
async function cacheLiveCopyState(
  binding: LiveCopyBinding,
  docId: string,
  stored: { state: Uint8Array; version: number } | null,
  catchUp: LiveCopyCatchUp,
  text: string | null,
): Promise<LiveCopyCacheEntry> {
  const entry: LiveCopyCacheEntry = {
    binding,
    state: stored && stored.state.length > 0 ? stored.state : EMPTY_STATE,
    catchUp,
    stamp: stored && {
      version: stored.version,
      digest: await collabStateDigest(stored.state),
    },
    text,
    lastAccess: Date.now(),
  };
  const stale = _cache.get(docId);
  if (stale) {
    stale.doc.destroy();
    _cache.delete(docId);
  }
  _liveCopyCache.set(docId, entry);
  evictLiveCopyCache();
  return entry;
}

function evictLiveCopyCache(): void {
  if (_liveCopyCache.size <= MAX_CACHE) return;
  let oldest: string | null = null;
  let oldestTime = Infinity;
  for (const [id, entry] of _liveCopyCache) {
    if (entry.lastAccess < oldestTime) {
      oldestTime = entry.lastAccess;
      oldest = id;
    }
  }
  if (oldest) _liveCopyCache.delete(oldest);
}

function servedState(state: Uint8Array): Uint8Array {
  return state.length > 0 ? state.slice() : EMPTY_STATE.slice();
}

/**
 * The cached entry while the row still holds the bytes it was cached from.
 * The digest matters as much as the version: a row deleted and inserted
 * again, by any instance, starts back at version 0.
 */
function cachedLiveCopy(
  binding: LiveCopyBinding,
  docId: string,
  stamp: YDocStamp | null,
): LiveCopyCacheEntry | undefined {
  const cached = _liveCopyCache.get(docId);
  if (cached?.binding !== binding || !sameStamp(cached.stamp, stamp)) {
    return undefined;
  }
  cached.lastAccess = Date.now();
  return cached;
}

/** Cache misses being filled, shared by readers that saw the same row. */
const _liveCopyLoads = new Map<
  string,
  {
    binding: LiveCopyBinding;
    stamp: YDocStamp | null;
    load: Promise<LiveCopyCacheEntry>;
  }
>();

/**
 * The stored copy to change. When this instance cached the stored row, its
 * bytes are used instead of re-reading it; the tasks get a copy, so a
 * refused or conflicting attempt never touches the cache.
 */
async function loadLiveCopyState(
  binding: LiveCopyBinding,
  docId: string,
): Promise<StoredLiveCopy> {
  const cached = cachedLiveCopy(binding, docId, await loadYDocStamp(docId));
  if (cached) {
    return cached.stamp === null
      ? { kind: "absent" }
      : { kind: "stored", state: cached.state, ...cached.stamp };
  }
  return readStoredLiveCopy(binding, getDbExec(), docId);
}

function stampOf(stored: StoredLiveCopy): YDocStamp | null {
  return stored.kind === "absent"
    ? null
    : { version: stored.version, digest: stored.digest };
}

/**
 * The bytes a live copy serves to editors. A version this instance has not
 * seen is checked in the runner first, so malformed state fails here instead
 * of reaching an editor as an empty or broken document.
 */
async function liveCopyStateForRead(
  binding: LiveCopyBinding,
  docId: string,
): Promise<LiveCopyCacheEntry> {
  await ensureTable();
  const stamp = await loadYDocStamp(docId);
  const cached = cachedLiveCopy(binding, docId, stamp);
  if (cached) return cached;
  // One runner task per row, however many editors open it at once; the
  // load reads the row again, so a joiner never gets older bytes than it saw.
  const pending = _liveCopyLoads.get(docId);
  if (pending?.binding === binding && sameStamp(pending.stamp, stamp)) {
    return pending.load;
  }
  const load = loadLiveCopyForRead(binding, docId).finally(() => {
    if (_liveCopyLoads.get(docId)?.load === load) _liveCopyLoads.delete(docId);
  });
  _liveCopyLoads.set(docId, { binding, stamp, load });
  return load;
}

async function loadLiveCopyForRead(
  binding: LiveCopyBinding,
  docId: string,
): Promise<LiveCopyCacheEntry> {
  const stored = await readStoredLiveCopy(binding, getDbExec(), docId);
  if (stored.kind === "absent") {
    return cacheLiveCopyState(binding, docId, null, EMPTY_CATCH_UP, null);
  }
  const read = await readLiveCopyState(binding, docId, stored.state, true);
  return cacheLiveCopyState(
    binding,
    docId,
    stored,
    read.catchUp,
    read.kind === "live" ? read.text : null,
  );
}

async function commitLiveCopyUpdate(
  binding: LiveCopyBinding,
  docId: string,
  update: Uint8Array,
  requestSource: string | undefined,
): Promise<LiveCopyOutcome> {
  assertOwnTransaction(docId, "applyUpdate");
  await ensureTable();
  for (let attempt = 0; attempt < LIVE_COPY_COMMIT_ATTEMPTS; attempt += 1) {
    const stored = await loadLiveCopyState(binding, docId);
    const result = await applyLiveCopyUpdate(
      binding,
      docId,
      stored.kind === "absent" ? null : stored.state,
      update,
    );
    if (result.kind === "unchanged") return { liveCopy: "unchanged" };
    const previousVersion = stored.kind === "absent" ? null : stored.version;
    const version = previousVersion === null ? 0 : previousVersion + 1;
    const outcome = await commitLiveCopy(
      binding,
      {
        docId,
        origin: "update",
        previousVersion,
        version,
        text: result.text,
        state: result.state,
        ...(requestSource ? { requestSource } : {}),
      },
      stampOf(stored),
    );
    if (!outcome) continue;
    await cacheLiveCopyState(
      binding,
      docId,
      { state: result.state, version },
      result.catchUp,
      result.text,
    );
    emitCollabUpdate(docId, uint8ArrayToBase64(update), requestSource);
    return outcome;
  }
  throw new LiveCopyError(
    "version_conflict",
    docId,
    `Live copy ${docId} kept changing while the update was being committed; it was not saved.`,
    { reason: String(LIVE_COPY_COMMIT_ATTEMPTS) },
  );
}

export type LiveCopyRead =
  | { kind: "absent" }
  | { kind: "unseeded"; version: number; state: Uint8Array }
  | { kind: "live"; version: number; state: Uint8Array; text: string };

/**
 * The stored live copy and derive(state). Absent (no row), unseeded (a row
 * with nothing in the field, including a zero-byte state) and malformed
 * (throws `malformed_state`) are never conflated.
 */
export async function readLiveCopy(
  binding: LiveCopyBinding,
  docId: string,
): Promise<LiveCopyRead> {
  await assertLiveCopy(binding, docId);
  const { stamp, state, text } = await liveCopyStateForRead(binding, docId);
  if (stamp === null) return { kind: "absent" };
  if (text === null) {
    return {
      kind: "unseeded",
      version: stamp.version,
      state: servedState(state),
    };
  }
  return {
    kind: "live",
    version: stamp.version,
    state: servedState(state),
    text,
  };
}

export interface MutateLiveCopyOptions {
  /**
   * The name of an edit in the runner's module
   * (`defineLiveCopyTasks({ edits })`). It runs in the runner and is re-run
   * against fresh state after each version conflict.
   */
  edit: string;
  /** Passed to the edit. */
  input?: unknown;
  requestSource?: string;
  maxAttempts?: number;
  /**
   * Writes this call's own rows (say, claiming the suggestion the edit
   * applies) in the transaction that commits the edit, after the binding's
   * persist and before `_collab_docs`, so they commit or roll back together.
   * When the edit changes nothing it runs in a transaction of its own. A
   * throw reaches the caller and nothing is published. Re-run on each
   * version-conflict attempt.
   */
  persist?(tx: DbExec, change: LiveCopyCallChange): Promise<void>;
}

export interface LiveCopyCallChange {
  changed: boolean;
  /** The version this call leaves stored. */
  version: number;
  /** derive(state) at that version. */
  text: string;
}

export interface LiveCopyMutationResult extends LiveCopyOutcome {
  changed: boolean;
  /** The stored version after the call; an unchanged edit leaves it as is. */
  version: number;
  state: Uint8Array;
  /** derive(state). */
  text: string;
  /** What this call added to the state it edited. Empty when unchanged. */
  update: Uint8Array;
  attempts: number;
}

/**
 * Applies a named edit to a seeded live copy and commits it with its derived
 * text, retrying on `_collab_docs.version` conflicts. Throws `not_seeded`
 * for an absent or unseeded copy; seed it with `seedLiveCopy` first.
 */
export async function mutateLiveCopy(
  binding: LiveCopyBinding,
  docId: string,
  options: MutateLiveCopyOptions,
): Promise<LiveCopyMutationResult> {
  const maxAttempts = options.maxAttempts ?? LIVE_COPY_COMMIT_ATTEMPTS;
  if (!Number.isSafeInteger(maxAttempts) || maxAttempts < 1) {
    throw new RangeError(
      "mutateLiveCopy maxAttempts must be a positive integer",
    );
  }
  if (typeof options.edit !== "string") {
    throw new TypeError(
      "mutateLiveCopy edit must name an edit in the runner's module",
    );
  }
  const callPersist = options.persist;
  if (callPersist !== undefined && typeof callPersist !== "function") {
    throw new TypeError("mutateLiveCopy persist must be a function");
  }
  // Refused before joining the line: a caller's transaction waiting in it
  // could hold rows the write ahead needs to commit.
  assertOwnTransaction(docId, "mutateLiveCopy");
  return withDocWriteLock(docId, async () => {
    // In line, so a slow appliesTo cannot reorder writes or unbound them.
    await assertLiveCopy(binding, docId);
    await ensureTable();
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const stored = await loadLiveCopyState(binding, docId);
      if (stored.kind === "absent") {
        throw new LiveCopyError(
          "not_seeded",
          docId,
          `Live copy ${docId} is absent; seed it before editing.`,
          { reason: "absent" },
        );
      }
      const result = await editLiveCopyState(
        binding,
        docId,
        stored.state,
        options.edit,
        options.input,
      );
      if (result.kind === "unchanged") {
        if (
          callPersist &&
          !(await persistLiveCopyCall(
            binding,
            docId,
            { version: stored.version, digest: stored.digest },
            (tx) =>
              callPersist(tx, {
                changed: false,
                version: stored.version,
                text: result.text,
              }),
          ))
        ) {
          continue;
        }
        return {
          changed: false,
          liveCopy: "unchanged",
          version: stored.version,
          state: servedState(stored.state),
          text: result.text,
          update: new Uint8Array(0),
          attempts: attempt,
        };
      }
      const version = stored.version + 1;
      const outcome = await commitLiveCopy(
        binding,
        {
          docId,
          origin: "mutation",
          previousVersion: stored.version,
          version,
          text: result.text,
          state: result.state,
          ...(options.requestSource
            ? { requestSource: options.requestSource }
            : {}),
        },
        stampOf(stored),
        callPersist &&
          ((tx) =>
            callPersist(tx, { changed: true, version, text: result.text })),
      );
      if (!outcome) continue;
      await cacheLiveCopyState(
        binding,
        docId,
        { state: result.state, version },
        result.catchUp,
        result.text,
      );
      emitCollabUpdate(
        docId,
        uint8ArrayToBase64(result.update),
        options.requestSource,
      );
      touchAgentPresence(docId, options.requestSource, {
        descriptor: { kind: "doc" },
      });
      return {
        ...outcome,
        changed: true,
        version,
        state: result.state.slice(),
        text: result.text,
        update: result.update,
        attempts: attempt,
      };
    }
    throw new LiveCopyError(
      "version_conflict",
      docId,
      `Live copy ${docId} kept changing during ${maxAttempts} edit attempts; the edit was not saved.`,
      { reason: String(maxAttempts) },
    );
  });
}

export interface SeedLiveCopyOptions {
  /** Passed to the seed handler in the runner's module. */
  source: string;
  requestSource?: string;
}

export interface LiveCopySeedResult extends LiveCopyOutcome {
  seeded: boolean;
  version: number;
  state: Uint8Array;
  /** derive(state). */
  text: string;
}

/**
 * Seeds an absent or unseeded live copy from `source`. A live copy that
 * already has content comes back unchanged with `seeded: false`; malformed
 * stored state throws `malformed_state` and is never overwritten.
 */
export async function seedLiveCopy(
  binding: LiveCopyBinding,
  docId: string,
  options: SeedLiveCopyOptions,
): Promise<LiveCopySeedResult> {
  assertOwnTransaction(docId, "seedLiveCopy");
  return withDocWriteLock(docId, async () => {
    await assertLiveCopy(binding, docId);
    await ensureTable();
    for (let attempt = 0; attempt < LIVE_COPY_COMMIT_ATTEMPTS; attempt += 1) {
      const stored = await loadLiveCopyState(binding, docId);
      const result = await seedLiveCopyState(
        binding,
        docId,
        stored.kind === "absent" ? null : stored.state,
        options.source,
      );
      if (result.kind === "live") {
        if (stored.kind === "absent") {
          throw new LiveCopyError(
            "build_failed",
            docId,
            `The seed task for ${docId} called an absent copy live.`,
            { reason: "invalid_output" },
          );
        }
        return {
          seeded: false,
          liveCopy: "unchanged",
          version: stored.version,
          state: servedState(stored.state),
          text: result.text,
        };
      }
      const previousVersion = stored.kind === "absent" ? null : stored.version;
      const version = previousVersion === null ? 0 : previousVersion + 1;
      const outcome = await commitLiveCopy(
        binding,
        {
          docId,
          origin: "seed",
          previousVersion,
          version,
          text: result.text,
          state: result.state,
          ...(options.requestSource
            ? { requestSource: options.requestSource }
            : {}),
        },
        stampOf(stored),
      );
      if (!outcome) continue;
      await cacheLiveCopyState(
        binding,
        docId,
        { state: result.state, version },
        result.catchUp,
        result.text,
      );
      emitCollabUpdate(
        docId,
        uint8ArrayToBase64(result.update),
        options.requestSource,
      );
      return {
        ...outcome,
        seeded: true,
        version,
        state: result.state.slice(),
        text: result.text,
      };
    }
    throw new LiveCopyError(
      "version_conflict",
      docId,
      `Live copy ${docId} kept changing while its seed was being committed.`,
      { reason: String(LIVE_COPY_COMMIT_ATTEMPTS) },
    );
  });
}

function assertXmlFragmentSeed(seedUpdate: Uint8Array): void {
  const candidate = new Y.Doc();
  try {
    const decoded = Y.decodeUpdate(seedUpdate);
    if (decoded.ds.clients.size > 0) {
      throw new Error("Initial XmlFragment seed cannot contain deletions");
    }
    Y.applyUpdate(candidate, seedUpdate);
    const fragment = candidate.getXmlFragment("default");
    if (
      candidate.share.size !== 1 ||
      !candidate.share.has("default") ||
      isEmptyXmlSeedTarget(fragment)
    ) {
      throw new Error(
        "Initial XmlFragment seed must contain only a nonempty default fragment",
      );
    }
  } finally {
    candidate.destroy();
  }
}

function isEmptyXmlSeedTarget(fragment: Y.XmlFragment): boolean {
  if (fragment.length === 0) return true;
  if (fragment.length !== 1) return false;
  const first = fragment.get(0);
  if (!(first instanceof Y.XmlElement) || first.nodeName !== "paragraph") {
    return false;
  }
  for (let index = 0; index < first.length; index += 1) {
    const child = first.get(index);
    if (!(child instanceof Y.XmlText) || child.toString().length > 0) {
      return false;
    }
  }
  return true;
}

function holdsAnyWrite(doc: Y.Doc): boolean {
  return (
    doc.store.clients.size > 0 ||
    doc.store.pendingStructs !== null ||
    doc.store.pendingDs !== null
  );
}

/**
 * Writes `seedUpdate` into a document whose default fragment is empty, once.
 * With `onlyIfUnwritten`, it also refuses a document holding any write, even
 * one cleared since or one still waiting on an earlier write. A document that
 * took in a body once and was emptied since is filled again only when
 * `refillEmptied`, asked under the write lock, says so.
 */
export async function seedXmlFragmentIfEmpty(
  docId: string,
  seedUpdate: Uint8Array,
  requestSource?: string,
  options: {
    onlyIfUnwritten?: boolean;
    refillEmptied?: () => Promise<boolean>;
    resolveSeedMarker?: (
      seededDoc: Y.Doc,
    ) => Promise<{ revision: string; body: string } | null>;
  } = {},
): Promise<{ seeded: boolean; state: Uint8Array }> {
  // Once a live copy exists, decode only after the lock's refusal check, so
  // a covered document never integrates a seed on this thread.
  const validateInLock = liveCopiesDefined();
  if (!validateInLock) assertXmlFragmentSeed(seedUpdate);

  return withDocWriteLock(
    docId,
    async () => {
      if (validateInLock) assertXmlFragmentSeed(seedUpdate);
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const stored = await loadYDocRecord(docId);
        const committed = new Y.Doc();
        try {
          if (stored?.state.length) Y.applyUpdate(committed, stored.state);
          const fragment = committed.getXmlFragment("default");
          // A marker says what the doc held once, not what it shows now: an
          // editor can have emptied it and died before its save.
          if (
            (options.onlyIfUnwritten === true && holdsAnyWrite(committed)) ||
            !isEmptyXmlSeedTarget(fragment) ||
            (adoptedRevisionOf(committed) !== null &&
              !(await options.refillEmptied?.()))
          ) {
            return { seeded: false, state: Y.encodeStateAsUpdate(committed) };
          }

          const beforeVector = Y.encodeStateVector(committed);
          if (fragment.length === 1) fragment.delete(0, 1);
          Y.applyUpdate(committed, seedUpdate);
          if (isEmptyXmlSeedTarget(fragment)) {
            throw new Error(
              "Initial XmlFragment seed did not populate the default fragment",
            );
          }
          let marked = false;
          if (options.resolveSeedMarker) {
            const markerInfo = await options.resolveSeedMarker(committed);
            if (markerInfo) {
              committed.transact(() => {
                const marker = committed.getMap(SNAPSHOT_ADOPTION_MAP);
                markHeld(marker, markerInfo);
                marker.delete(SNAPSHOT_ADOPTION_REFUSED_KEY);
                marker.delete(SNAPSHOT_ADOPTION_REFUSED_REVISIONS_KEY);
              });
              marked = true;
            }
          }
          if (!marked && adoptedRevisionOf(committed) !== null) {
            committed.transact(() => {
              const marker = committed.getMap(SNAPSHOT_ADOPTION_MAP);
              marker.delete("revision");
              marker.delete("body");
              marker.delete(SNAPSHOT_HELD_REVISION_KEY);
              marker.delete(SNAPSHOT_HELD_BODY_KEY);
              marker.delete(SNAPSHOT_HELD_SINCE_KEY);
            });
          }
          const state = Y.encodeStateAsUpdate(committed);
          const committedUpdate = Y.encodeStateAsUpdate(
            committed,
            beforeVector,
          );
          const textSnapshot =
            committed.getText(DEFAULT_FIELD).toString() ||
            extractTextFromYXml(fragment);
          const saved = await trySaveYDocState(
            docId,
            state,
            textSnapshot,
            stored?.version ?? null,
          );
          if (!saved) continue;

          releaseDoc(docId);
          emitCollabUpdate(
            docId,
            uint8ArrayToBase64(committedUpdate),
            requestSource,
          );
          return { seeded: true, state };
        } finally {
          committed.destroy();
        }
      }
      throw new CollabBaseVersionConflictError(
        `Document ${docId} kept changing while its initial XmlFragment seed was being committed.`,
      );
    },
    "seedXmlFragmentIfEmpty",
  );
}

export type SnapshotAdoptionStatus =
  | "adopted"
  | "already-adopted"
  | "rebase"
  | "stale";

export type SnapshotAdoptionDecision =
  | "allow"
  | "already-adopted"
  | "stale"
  | "refuse-and-mark"
  /** Commits `update`, built on `committed`, in place of the proposal. */
  | { decision: "allow"; update: Uint8Array }
  | {
      decision: "refuse-and-mark";
      stampBase?: { revision: string; body: string } | null;
    };

export interface SnapshotAdoptionBeforeCommitContext {
  committed: Y.Doc;
  proposal: Y.Doc;
  /** Only with `mergeBehind`: the proposal lacks something `committed` holds. */
  proposalBehind: boolean;
  adoptedRevision: string | null;
  adoptedBody: string | null;
  isEmptyLiveDoc: boolean;
  hasPriorWrites: boolean;
}

const SNAPSHOT_ADOPTION_REFUSED_KEY = "refusedRevision";
const SNAPSHOT_ADOPTION_REFUSED_REVISIONS_KEY = "refusedRevisions";
const SNAPSHOT_ADOPTION_EVER_REFUSED_KEY = "everRefusedRevisions";
const SNAPSHOT_ADOPTION_AT_MS_KEY = "adoptedViaSnapshotAtMs";
// A body the doc was found to hold without taking it in, kept beside the one it
// took in last. A page loaded before these keys existed only knows that one.
const SNAPSHOT_HELD_REVISION_KEY = "heldRevision";
const SNAPSHOT_HELD_BODY_KEY = "heldBody";
const SNAPSHOT_HELD_SINCE_KEY = "heldSince";
const MAX_REFUSED_REVISIONS = 16;

function safeCollabErrorName(error: unknown): string {
  if (!(error instanceof Error)) return typeof error;
  return /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(error.name) ? error.name : "Error";
}

function refusedRevisionsOf(doc: Y.Doc): string[] {
  const marker = doc.getMap(SNAPSHOT_ADOPTION_MAP);
  const out: string[] = [];
  const rawList = marker.get(SNAPSHOT_ADOPTION_REFUSED_REVISIONS_KEY);
  if (typeof rawList === "string") {
    try {
      const parsed: unknown = JSON.parse(rawList);
      if (Array.isArray(parsed)) {
        for (const entry of parsed) {
          if (typeof entry === "string" && entry && !out.includes(entry)) {
            out.push(entry);
          }
        }
      }
    } catch (error) {
      // coercion-ok: malformed refusedRevisions metadata falls back to legacy key / empty list
      console.warn(
        "collab: ignoring malformed refusedRevisions metadata",
        safeCollabErrorName(error),
      );
    }
  }
  const legacy = marker.get(SNAPSHOT_ADOPTION_REFUSED_KEY);
  if (typeof legacy === "string" && legacy && !out.includes(legacy)) {
    out.push(legacy);
  }
  return out.slice(-MAX_REFUSED_REVISIONS);
}

function writeRefusedRevisions(marker: Y.Map<unknown>, revisions: string[]) {
  const unique: string[] = [];
  for (const rev of revisions) {
    if (rev && !unique.includes(rev)) unique.push(rev);
  }
  const trimmed = unique.slice(-MAX_REFUSED_REVISIONS);
  marker.delete(SNAPSHOT_ADOPTION_REFUSED_KEY);
  if (trimmed.length === 0) {
    marker.delete(SNAPSHOT_ADOPTION_REFUSED_REVISIONS_KEY);
  } else {
    marker.set(
      SNAPSHOT_ADOPTION_REFUSED_REVISIONS_KEY,
      JSON.stringify(trimmed),
    );
  }
}

function everRefusedRevisionsOf(doc: Y.Doc): string[] {
  const marker = doc.getMap(SNAPSHOT_ADOPTION_MAP);
  const out: string[] = [];
  const rawList = marker.get(SNAPSHOT_ADOPTION_EVER_REFUSED_KEY);
  if (typeof rawList === "string") {
    try {
      const parsed: unknown = JSON.parse(rawList);
      if (Array.isArray(parsed)) {
        for (const entry of parsed) {
          if (typeof entry === "string" && entry && !out.includes(entry)) {
            out.push(entry);
          }
        }
      }
    } catch (error) {
      // coercion-ok: malformed everRefusedRevisions metadata falls back to active refused list
      console.warn(
        "collab: ignoring malformed everRefusedRevisions metadata",
        safeCollabErrorName(error),
      );
    }
  }
  for (const active of refusedRevisionsOf(doc)) {
    if (!out.includes(active)) out.push(active);
  }
  return out.slice(-MAX_REFUSED_REVISIONS);
}

function writeEverRefusedRevisions(
  marker: Y.Map<unknown>,
  revisions: string[],
) {
  const unique: string[] = [];
  for (const rev of revisions) {
    if (rev && !unique.includes(rev)) unique.push(rev);
  }
  const trimmed = unique.slice(-MAX_REFUSED_REVISIONS);
  if (trimmed.length === 0) {
    marker.delete(SNAPSHOT_ADOPTION_EVER_REFUSED_KEY);
  } else {
    marker.set(SNAPSHOT_ADOPTION_EVER_REFUSED_KEY, JSON.stringify(trimmed));
  }
}

export async function readSnapshotAdoptionState(
  docId: string,
  options?: { skipEnsureTable?: boolean },
): Promise<{
  adoptedRevision: string | null;
  adoptedBody: string | null;
  adoptedViaSnapshotAtMs: number | null;
  refusedRevision: string | null;
  refusedRevisions: string[];
  everRefusedRevisions: string[];
  state: Uint8Array;
} | null> {
  const stored = await loadYDocRecord(docId, options);
  if (!stored?.state.length) return null;
  const doc = new Y.Doc();
  try {
    try {
      Y.applyUpdate(doc, stored.state);
    } catch (error) {
      throw new CollabStateMalformedError(
        docId,
        "yjs",
        "Failed to decode stored collab state while reading adoption metadata",
        { cause: error },
      );
    }
    const refusedRevisions = refusedRevisionsOf(doc);
    const everRefusedRevisions = everRefusedRevisionsOf(doc);
    const latestRefused = refusedRevisions[refusedRevisions.length - 1] ?? null;
    return {
      adoptedRevision: adoptedRevisionOf(doc),
      adoptedBody: adoptedBodyOf(doc),
      adoptedViaSnapshotAtMs: adoptedViaSnapshotAtMsOf(doc),
      refusedRevision: latestRefused,
      refusedRevisions,
      everRefusedRevisions,
      state: stored.state,
    };
  } finally {
    doc.destroy();
  }
}

export async function markSnapshotAdoptedIfHeld(
  docId: string,
  revision: string,
  body: string,
  options: {
    isCurrent?: () => Promise<boolean> | boolean;
    requireNoExistingMarker?: boolean;
    holdsBody: (
      committed: Y.Doc,
      existingMarker: { revision: string | null; body: string | null },
    ) => boolean;
    isNewerRevision?: (candidate: string, existing: string) => boolean;
    requestSource?: string;
  },
): Promise<{ marked: boolean; adoptedRevision: string | null }> {
  if (!revision) return { marked: false, adoptedRevision: null };
  return withDocWriteLock(
    docId,
    async () => {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const stored = await loadYDocRecord(docId);
        if (!stored?.state.length) {
          return { marked: false, adoptedRevision: null };
        }
        const committed = new Y.Doc();
        try {
          Y.applyUpdate(committed, stored.state);
          const fragment = committed.getXmlFragment("default");
          if (isEmptyXmlSeedTarget(fragment)) {
            return {
              marked: false,
              adoptedRevision: adoptedRevisionOf(committed),
            };
          }
          const existingRevision = adoptedRevisionOf(committed);
          const existingBody = adoptedBodyOf(committed);
          if (options.requireNoExistingMarker && existingRevision !== null) {
            return { marked: false, adoptedRevision: existingRevision };
          }
          if (existingRevision === revision) {
            return { marked: false, adoptedRevision: existingRevision };
          }
          if (
            existingRevision !== null &&
            options.isNewerRevision &&
            !options.isNewerRevision(revision, existingRevision)
          ) {
            return { marked: false, adoptedRevision: existingRevision };
          }
          if (
            !options.holdsBody(committed, {
              revision: existingRevision,
              body: existingBody,
            })
          ) {
            return { marked: false, adoptedRevision: existingRevision };
          }
          if (options.isCurrent && !(await options.isCurrent())) {
            return { marked: false, adoptedRevision: existingRevision };
          }
          const beforeVector = Y.encodeStateVector(committed);
          const nextEverRefused = everRefusedRevisionsOf(committed);
          const remainingRefused = refusedRevisionsOf(committed).filter(
            (entry) => entry !== revision,
          );
          committed.transact(() => {
            const marker = committed.getMap(SNAPSHOT_ADOPTION_MAP);
            markHeld(marker, { revision, body });
            writeRefusedRevisions(marker, remainingRefused);
            if (nextEverRefused.length > 0) {
              writeEverRefusedRevisions(marker, nextEverRefused);
            }
          });
          const state = Y.encodeStateAsUpdate(committed);
          const committedUpdate = Y.encodeStateAsUpdate(
            committed,
            beforeVector,
          );
          const textSnapshot =
            committed.getText(DEFAULT_FIELD).toString() ||
            extractTextFromYXml(fragment);
          const saved = await trySaveYDocState(
            docId,
            state,
            textSnapshot,
            stored.version,
            { preserveUpdatedAt: true },
          );
          if (!saved) continue;
          releaseDoc(docId);
          emitCollabUpdate(
            docId,
            uint8ArrayToBase64(committedUpdate),
            options.requestSource,
          );
          return { marked: true, adoptedRevision: revision };
        } finally {
          committed.destroy();
        }
      }
      return { marked: false, adoptedRevision: null };
    },
    "markSnapshotAdoptedIfHeld",
  );
}

type SnapshotMarker = { revision: string | null; body: string | null };

function markHeld(
  marker: Y.Map<unknown>,
  held: { revision: string; body: string },
) {
  marker.set(SNAPSHOT_HELD_REVISION_KEY, held.revision);
  marker.set(SNAPSHOT_HELD_BODY_KEY, held.body);
  marker.set(SNAPSHOT_HELD_SINCE_KEY, marker.get("revision") ?? "");
}

function takenInMarkerOf(doc: Y.Doc): SnapshotMarker {
  const marker = doc.getMap(SNAPSHOT_ADOPTION_MAP);
  const revision = marker.get("revision");
  const body = marker.get("body");
  return {
    revision: typeof revision === "string" ? revision : null,
    body: typeof body === "string" ? body : null,
  };
}

function heldMarkerOf(doc: Y.Doc): SnapshotMarker | null {
  const marker = doc.getMap(SNAPSHOT_ADOPTION_MAP);
  const revision = marker.get(SNAPSHOT_HELD_REVISION_KEY);
  const body = marker.get(SNAPSHOT_HELD_BODY_KEY);
  // The doc can have taken a newer body in since.
  const since = marker.get(SNAPSHOT_HELD_SINCE_KEY);
  return typeof revision === "string" &&
    typeof body === "string" &&
    since === (marker.get("revision") ?? "")
    ? { revision, body }
    : null;
}

function adoptedMarkerOf(doc: Y.Doc): SnapshotMarker {
  return heldMarkerOf(doc) ?? takenInMarkerOf(doc);
}

function adoptedRevisionOf(doc: Y.Doc): string | null {
  return adoptedMarkerOf(doc).revision;
}

function adoptedBodyOf(doc: Y.Doc): string | null {
  return adoptedMarkerOf(doc).body;
}

function adoptedViaSnapshotAtMsOf(doc: Y.Doc): number | null {
  if (heldMarkerOf(doc)) return null;
  const value = doc
    .getMap(SNAPSHOT_ADOPTION_MAP)
    .get(SNAPSHOT_ADOPTION_AT_MS_KEY);
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Whether `whole` already holds every insert and deletion in `part`. */
function holdsAll(whole: Y.Doc, part: Y.Doc): boolean {
  const merged = new Y.Doc();
  try {
    Y.applyUpdate(merged, Y.encodeStateAsUpdate(whole));
    Y.applyUpdate(merged, Y.encodeStateAsUpdate(part));
    return Y.equalSnapshots(Y.snapshot(merged), Y.snapshot(whole));
  } finally {
    merged.destroy();
  }
}

/**
 * Takes a saved-body snapshot into the live doc at most once per revision.
 * Every open editor proposes the same change, and without one arbiter each
 * editor's inserts survive the merge, so the text appears once per editor.
 *
 * `adoptionUpdate` is the proposing editor's whole doc with the snapshot
 * taken in. A proposal built before the server took in another revision is
 * refused with `rebase`: its inserts would land beside that revision's. So is
 * one built on a doc missing live edits the server holds, which would put an
 * edit in a second time, or delete one the proposal never saw.
 *
 * `body` is the saved body at `revision`. The doc keeps it next to the
 * revision, so an editor that never saw that revision can still plan the next
 * one against it rather than against its own unsaved typing.
 */
export async function adoptSnapshotOnce(
  docId: string,
  adoptionUpdate: Uint8Array,
  revision: string,
  options: {
    isCurrent?: () => Promise<boolean> | boolean;
    /**
     * Throws when the caller may no longer have the doc. Asked once the doc is
     * read under the write lock, before anything is answered or taken in.
     */
    authorize?: () => Promise<void>;
    body?: string;
    requestSource?: string;
    /** Goes by the body the doc took in last, not by one it was found to hold. */
    ignoreHeldMark?: boolean;
    /**
     * Asks `beforeCommit` also about a proposal the doc has moved past. Only an
     * `update` built on `committed` can go in then; anything else but "stale"
     * and "already-adopted" answers "rebase".
     */
    mergeBehind?: boolean;
    /**
     * Asks `beforeCommit` also about a revision the doc was seeded with or found
     * to hold, when the proposal was built on that doc: its text can have gone
     * since, deleted by an editor that never saved that. One the doc took in is
     * answered as before.
     */
    recheckHeld?: boolean;
    beforeCommit?: (
      context: SnapshotAdoptionBeforeCommitContext,
    ) => Promise<SnapshotAdoptionDecision>;
  } = {},
): Promise<{
  status: SnapshotAdoptionStatus;
  state: Uint8Array;
  adoptedRevision: string | null;
  adoptedBody: string | null;
}> {
  if (!revision) throw new Error("A snapshot revision is required");
  const proposal = new Y.Doc();
  try {
    Y.applyUpdate(proposal, adoptionUpdate);
    if (proposal.store.pendingStructs || proposal.store.pendingDs) {
      throw new Error(
        "Snapshot adoption update must hold the proposing editor's whole doc",
      );
    }
    return await adoptProposal(
      docId,
      proposal,
      adoptionUpdate,
      revision,
      options,
    );
  } finally {
    proposal.destroy();
  }
}

async function adoptProposal(
  docId: string,
  proposal: Y.Doc,
  adoptionUpdate: Uint8Array,
  revision: string,
  options: {
    isCurrent?: () => Promise<boolean> | boolean;
    /**
     * Throws when the caller may no longer have the doc. Asked once the doc is
     * read under the write lock, before anything is answered or taken in.
     */
    authorize?: () => Promise<void>;
    body?: string;
    requestSource?: string;
    /** Goes by the body the doc took in last, not by one it was found to hold. */
    ignoreHeldMark?: boolean;
    /**
     * Asks `beforeCommit` also about a proposal the doc has moved past. Only an
     * `update` built on `committed` can go in then; anything else but "stale"
     * and "already-adopted" answers "rebase".
     */
    mergeBehind?: boolean;
    /**
     * Asks `beforeCommit` also about a revision the doc was seeded with or found
     * to hold, when the proposal was built on that doc: its text can have gone
     * since, deleted by an editor that never saved that. One the doc took in is
     * answered as before.
     */
    recheckHeld?: boolean;
    beforeCommit?: (
      context: SnapshotAdoptionBeforeCommitContext,
    ) => Promise<SnapshotAdoptionDecision>;
  },
): Promise<{
  status: SnapshotAdoptionStatus;
  state: Uint8Array;
  adoptedRevision: string | null;
  adoptedBody: string | null;
}> {
  const markerOf = options.ignoreHeldMark ? takenInMarkerOf : adoptedMarkerOf;
  const baseRevision = markerOf(proposal).revision;
  return withDocWriteLock(
    docId,
    async () => {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const stored = await loadYDocRecord(docId);
        const committed = new Y.Doc();
        try {
          if (stored?.state.length) Y.applyUpdate(committed, stored.state);
          await options.authorize?.();
          const { revision: adoptedRevision, body: adoptedBody } =
            markerOf(committed);
          const answer = (status: SnapshotAdoptionStatus) => ({
            status,
            state: Y.encodeStateAsUpdate(committed),
            adoptedRevision,
            adoptedBody,
          });
          const again = adoptedRevision === revision;
          if (
            again &&
            !(
              options.recheckHeld &&
              options.beforeCommit &&
              heldMarkerOf(committed) &&
              baseRevision === revision
            )
          )
            return answer("already-adopted");
          const proposalBehind =
            adoptedRevision !== baseRevision || !holdsAll(proposal, committed);
          if (
            proposalBehind &&
            !(options.mergeBehind && options.beforeCommit)
          ) {
            return answer("rebase");
          }
          // The saved body can move on once this check passes; the newer
          // revision is then proposed against this one, which is in the doc.
          if (options.isCurrent && !(await options.isCurrent())) {
            return answer(again ? "already-adopted" : "stale");
          }

          let update = adoptionUpdate;
          if (options.beforeCommit) {
            const rawDecision = await options.beforeCommit({
              committed,
              proposal,
              proposalBehind,
              adoptedRevision,
              adoptedBody,
              isEmptyLiveDoc: isEmptyXmlSeedTarget(
                committed.getXmlFragment("default"),
              ),
              hasPriorWrites:
                stored !== null &&
                (adoptedRevision !== null || holdsAnyWrite(committed)),
            });
            const decision =
              typeof rawDecision === "string"
                ? rawDecision
                : rawDecision.decision;
            if (typeof rawDecision !== "string" && "update" in rawDecision)
              update = rawDecision.update;
            const stampBase =
              typeof rawDecision !== "string" && "stampBase" in rawDecision
                ? (rawDecision.stampBase ?? null)
                : null;
            if (decision === "already-adopted") {
              return answer("already-adopted");
            }
            if (decision === "stale") {
              return answer("stale");
            }
            if (
              proposalBehind &&
              (typeof rawDecision === "string" || !("update" in rawDecision))
            ) {
              return answer("rebase");
            }
            if (decision === "refuse-and-mark") {
              const existingRefused = refusedRevisionsOf(committed);
              const existingEverRefused = everRefusedRevisionsOf(committed);
              const needsRefusedMark = !existingRefused.includes(revision);
              const needsEverMark = !existingEverRefused.includes(revision);
              const needsBaseStamp =
                adoptedRevision === null && stampBase !== null;
              if (needsRefusedMark || needsEverMark || needsBaseStamp) {
                const refusedBefore = Y.encodeStateVector(committed);
                const nextRefused = needsRefusedMark
                  ? [...existingRefused, revision]
                  : existingRefused;
                const nextEverRefused = needsEverMark
                  ? [...existingEverRefused, revision]
                  : existingEverRefused;
                committed.transact(() => {
                  const marker = committed.getMap(SNAPSHOT_ADOPTION_MAP);
                  writeRefusedRevisions(marker, nextRefused);
                  writeEverRefusedRevisions(marker, nextEverRefused);
                  if (adoptedRevision === null && stampBase !== null) {
                    markHeld(marker, stampBase);
                  }
                });
                const refusedState = Y.encodeStateAsUpdate(committed);
                const refusedUpdate = Y.encodeStateAsUpdate(
                  committed,
                  refusedBefore,
                );
                const refusedText =
                  committed.getText(DEFAULT_FIELD).toString() ||
                  extractTextFromYXml(committed.getXmlFragment("default"));
                const savedRefusal = await trySaveYDocState(
                  docId,
                  refusedState,
                  refusedText,
                  stored?.version ?? null,
                  { preserveUpdatedAt: true },
                );
                if (!savedRefusal) continue;
                releaseDoc(docId);
                emitCollabUpdate(
                  docId,
                  uint8ArrayToBase64(refusedUpdate),
                  options.requestSource,
                );
              }
              return answer("stale");
            }
          }

          const beforeVector = Y.encodeStateVector(committed);
          const nextEverRefused = everRefusedRevisionsOf(committed);
          const remainingRefused = refusedRevisionsOf(committed).filter(
            (entry) => entry !== revision,
          );
          committed.transact(() => {
            Y.applyUpdate(committed, update);
            const marker = committed.getMap(SNAPSHOT_ADOPTION_MAP);
            marker.set("revision", revision);
            if (options.body === undefined) marker.delete("body");
            else marker.set("body", options.body);
            marker.set(SNAPSHOT_ADOPTION_AT_MS_KEY, Date.now());
            marker.delete(SNAPSHOT_HELD_REVISION_KEY);
            marker.delete(SNAPSHOT_HELD_BODY_KEY);
            marker.delete(SNAPSHOT_HELD_SINCE_KEY);
            writeRefusedRevisions(marker, remainingRefused);
            if (nextEverRefused.length > 0) {
              writeEverRefusedRevisions(marker, nextEverRefused);
            }
          });
          if (committed.store.pendingStructs || committed.store.pendingDs) {
            throw new Error(
              "Snapshot adoption update depends on state the server does not have",
            );
          }
          const state = Y.encodeStateAsUpdate(committed);
          const committedUpdate = Y.encodeStateAsUpdate(
            committed,
            beforeVector,
          );
          const textSnapshot =
            committed.getText(DEFAULT_FIELD).toString() ||
            extractTextFromYXml(committed.getXmlFragment("default"));
          const saved = await trySaveYDocState(
            docId,
            state,
            textSnapshot,
            stored?.version ?? null,
          );
          if (!saved) continue;

          releaseDoc(docId);
          emitCollabUpdate(
            docId,
            uint8ArrayToBase64(committedUpdate),
            options.requestSource,
          );
          return {
            status: "adopted",
            state,
            adoptedRevision: revision,
            adoptedBody: options.body ?? null,
          };
        } finally {
          committed.destroy();
        }
      }
      throw new CollabBaseVersionConflictError(
        `Document ${docId} kept changing while a saved snapshot was being adopted.`,
      );
    },
    "adoptSnapshotOnce",
  );
}

export async function applyText(
  docId: string,
  newText: string,
  fieldName: string = DEFAULT_FIELD,
  requestSource?: string,
  options: {
    validateBase?: (base: string) => void;
    validateSnapshot?: (snapshot: string) => void;
  } = {},
): Promise<string> {
  return withDocWriteLock(
    docId,
    async () => {
      const edited = await editStoredDoc(docId, (doc) => {
        const oldText = doc.getText(fieldName).toString();
        options.validateBase?.(oldText);
        const update = applyTextToYDoc(doc, fieldName, newText, "server");
        const snapshot = doc.getText(fieldName).toString();
        options.validateSnapshot?.(snapshot);
        const result = { snapshot, update, oldText };
        return update.length === 0
          ? { changed: false, result }
          : { changed: true, snapshot, result };
      });
      if (edited.update.length === 0) return edited.snapshot;

      emitCollabUpdate(docId, uint8ArrayToBase64(edited.update), requestSource);
      touchAgentPresence(docId, requestSource, {
        descriptor: computeTextEditDescriptor(edited.oldText, newText),
      });
      return edited.snapshot;
    },
    "applyText",
    { ownTransaction: true },
  );
}

export async function searchAndReplace(
  docId: string,
  find: string,
  replace: string,
  requestSource?: string,
): Promise<{ found: boolean; update: Uint8Array }> {
  return withDocWriteLock(
    docId,
    async () => {
      const update = await editStoredDoc(docId, (doc) => {
        const fragment = doc.getXmlFragment("default");
        let captured: Uint8Array = new Uint8Array(0);
        const handler = (u: Uint8Array) => {
          captured = u;
        };
        doc.on("update", handler);
        const found = doc.transact(
          () => searchAndReplaceInYXml(fragment, find, replace),
          "agent",
        );
        doc.off("update", handler);

        if (!found || captured.length === 0) {
          return { changed: false, result: null };
        }
        return {
          changed: true,
          snapshot: extractTextFromYXml(fragment),
          result: captured,
        };
      });
      if (update === null) return { found: false, update: new Uint8Array(0) };

      emitCollabUpdate(docId, uint8ArrayToBase64(update), requestSource);
      touchAgentPresence(docId, requestSource, {
        descriptor: {
          kind: "text",
          quote: (replace || find).slice(0, 120),
        },
      });

      return { found: true, update };
    },
    "searchAndReplace",
    { ownTransaction: true },
  );
}

export async function getText(
  docId: string,
  fieldName: string = DEFAULT_FIELD,
): Promise<string> {
  const doc = await readDoc(docId, "getText");
  return doc.getText(fieldName).toString();
}

export async function getState(docId: string): Promise<Uint8Array> {
  const target = await readTarget(docId);
  if (target.kind === "doc") return Y.encodeStateAsUpdate(target.doc);
  return (await liveCopyStateForRead(target.binding, docId)).state.slice();
}

export async function getIncUpdate(
  docId: string,
  clientStateVector: Uint8Array,
): Promise<Uint8Array> {
  return (await getIncUpdateWithStateVector(docId, clientStateVector)).update;
}

/**
 * What a client at `clientStateVector` lacks, with the server's own vector, so
 * the client can check the server holds everything it already has: a saved
 * local copy the server's doc does not cover would bring back text the
 * server no longer has.
 */
export async function getIncUpdateWithStateVector(
  docId: string,
  clientStateVector: Uint8Array,
): Promise<{ update: Uint8Array; stateVector: Uint8Array }> {
  const target = await readTarget(docId);
  if (target.kind === "doc") {
    return {
      update: Y.encodeStateAsUpdate(target.doc, clientStateVector),
      stateVector: Y.encodeStateVector(target.doc),
    };
  }
  const { state, catchUp } = await liveCopyStateForRead(target.binding, docId);
  // Diffing against the client's vector would decode the copy on this
  // thread. A client at the same vector lacks at most deletions; any other
  // gets the whole state, which Yjs applies idempotently.
  return {
    update: sameBytes(clientStateVector, catchUp.stateVector)
      ? catchUp.deletions.slice()
      : state.slice(),
    stateVector: catchUp.stateVector.slice(),
  };
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

export async function seedFromText(
  docId: string,
  text: string,
  fieldName: string = DEFAULT_FIELD,
  client?: DbExec,
): Promise<void> {
  return withDocWriteLock(
    docId,
    async () => {
      const existing = client
        ? await loadYDocRecordWithClient(client, docId)
        : await loadYDocRecord(docId);
      if (existing && existing.state.length > 0) return;
      const expectedVersion = existing ? existing.version : null;

      const { doc, state } = initYDocWithText(fieldName, text);
      let saved: boolean;
      try {
        saved = client
          ? await trySaveYDocStateWithClient(
              client,
              docId,
              state,
              text,
              expectedVersion,
            )
          : await trySaveYDocState(docId, state, text, expectedVersion);
      } catch (error) {
        doc.destroy();
        throw error;
      }
      if (!saved) {
        releaseDoc(docId);
        doc.destroy();
        return;
      }

      releaseDoc(docId);
      if (client) {
        doc.destroy();
        return;
      }

      evictIfNeeded();
      _cache.set(docId, {
        doc,
        lastAccess: Date.now(),
        syncedVersion: existing ? existing.version + 1 : 0,
      });
    },
    "seedFromText",
  );
}

export async function applyJson(
  docId: string,
  newJson: any,
  fieldName: string = "data",
  _type: "map" | "array" = "map",
  requestSource?: string,
): Promise<void> {
  return withDocWriteLock(
    docId,
    async () => {
      const update = await editStoredDoc(docId, (doc) => {
        const edit = applyJsonDiff(doc, fieldName, newJson, "server");
        if (edit.length === 0) return { changed: false, result: null };
        return {
          changed: true,
          snapshot: JSON.stringify(yDocToJson(doc, fieldName)),
          result: edit,
        };
      });
      if (update === null) return;

      emitCollabUpdate(docId, uint8ArrayToBase64(update), requestSource);
      touchAgentPresence(docId, requestSource, { descriptor: { kind: "doc" } });
    },
    "applyJson",
    { ownTransaction: true },
  );
}

export async function applyPatchOps(
  docId: string,
  ops: PatchOp[],
  fieldName: string = "data",
  requestSource?: string,
): Promise<void> {
  return withDocWriteLock(
    docId,
    async () => {
      const update = await editStoredDoc(docId, (doc) => {
        const edit = applyJsonPatch(doc, fieldName, ops, "server");
        if (edit.length === 0) return { changed: false, result: null };
        return {
          changed: true,
          snapshot: JSON.stringify(yDocToJson(doc, fieldName)),
          result: edit,
        };
      });
      if (update === null) return;

      emitCollabUpdate(docId, uint8ArrayToBase64(update), requestSource);
      touchAgentPresence(docId, requestSource, {
        descriptor: {
          kind: "paths",
          paths: ops.slice(0, 5).map((op) => op.path),
        },
      });
    },
    "applyPatchOps",
    { ownTransaction: true },
  );
}

export async function getJson(
  docId: string,
  fieldName: string = "data",
): Promise<any> {
  const doc = await readDoc(docId, "getJson");
  return yDocToJson(doc, fieldName);
}

export async function seedFromJson(
  docId: string,
  json: any,
  fieldName: string = "data",
  type: "map" | "array" = "map",
  client?: DbExec,
): Promise<void> {
  return withDocWriteLock(
    docId,
    async () => {
      const existing = client
        ? await loadYDocRecordWithClient(client, docId)
        : await loadYDocRecord(docId);
      if (existing && existing.state.length > 0) return;
      const expectedVersion = existing ? existing.version : null;

      const { doc, state } = initYDocWithJson(fieldName, json, type);
      let saved: boolean;
      try {
        saved = client
          ? await trySaveYDocStateWithClient(
              client,
              docId,
              state,
              JSON.stringify(json),
              expectedVersion,
            )
          : await trySaveYDocState(
              docId,
              state,
              JSON.stringify(json),
              expectedVersion,
            );
      } catch (error) {
        doc.destroy();
        throw error;
      }
      if (!saved) {
        releaseDoc(docId);
        doc.destroy();
        return;
      }

      releaseDoc(docId);
      if (client) {
        doc.destroy();
        return;
      }

      evictIfNeeded();
      _cache.set(docId, {
        doc,
        lastAccess: Date.now(),
        syncedVersion: existing ? existing.version + 1 : 0,
      });
    },
    "seedFromJson",
  );
}

/** Overwrites a document's stored state and text. Refuses live copies. */
export function saveYDocState(
  docId: string,
  state: Uint8Array,
  textSnapshot: string,
): Promise<void> {
  if (!liveCopiesDefined()) {
    return saveStoredYDocState(docId, state, textSnapshot);
  }
  // Refused under the lock: checked outside it, a seed that makes the
  // document a live copy could land between the check and this overwrite.
  return withDocWriteLock(
    docId,
    () => saveStoredYDocState(docId, state, textSnapshot),
    "saveYDocState",
  );
}

export function releaseDoc(docId: string): void {
  _liveCopyCache.delete(docId);
  const entry = _cache.get(docId);
  if (entry) {
    entry.doc.destroy();
    _cache.delete(docId);
  }
}
