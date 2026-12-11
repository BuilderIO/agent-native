import { getDbExec, type DbExec, type DbExecQuery } from "../db/client.js";
import { ensureIndexExists, ensureTableExists } from "../db/ddl-guard.js";
import { retainRequestDbPoolScope } from "../db/request-pool-context.js";
import { defineStore } from "../db/store-registry.js";
import type { CacheDriver } from "./types.js";

/**
 * Largest serialized value the driver stores. A cache entry is an answer, not
 * a payload: files, transcripts and model output belong in blob storage.
 */
export const POSTGRES_CACHE_MAX_VALUE_BYTES = 64 * 1024;

const PURGE_BATCH_SIZE = 500;
const PURGE_WRITE_INTERVAL_MS = 5 * 60_000;
const PURGE_WRITE_BUDGET_MS = 3_000;

let lastPurgeAt = 0;
let purgeInFlight: Promise<void> | undefined;

/**
 * UNLOGGED: entries skip the WAL, so a write costs about what a read does,
 * and a crash or Neon compute restart empties the table, which every cache
 * caller already treats as a miss.
 */
export const FRAMEWORK_CACHE_CREATE_SQL = `CREATE UNLOGGED TABLE IF NOT EXISTS _framework_cache (
  namespace TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  PRIMARY KEY (namespace, key)
)`;

export const frameworkCacheStore = defineStore({
  id: "framework_cache",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        await ensureTableExists("_framework_cache", FRAMEWORK_CACHE_CREATE_SQL);
        await ensureIndexExists(
          "_framework_cache_expires_at_idx",
          "CREATE INDEX IF NOT EXISTS _framework_cache_expires_at_idx ON _framework_cache (expires_at)",
        );
      },
    },
  ],
});

/**
 * Shared cache driver on the app's own database, for deployments with no
 * Redis or Valkey. One indexed statement per call; expired rows are filtered
 * on read, and a write starts a bounded background purge of them at most once
 * every five minutes per process.
 */
export function createPostgresCacheDriver(
  options: { db?: () => DbExec } = {},
): CacheDriver {
  const db = options.db ?? getDbExec;
  const execute = async (query: DbExecQuery) => {
    await frameworkCacheStore.ready();
    return db().execute(query);
  };
  return {
    id: "postgres",
    async get(namespace, key) {
      const { rows } = await execute({
        sql: `SELECT value FROM _framework_cache WHERE namespace = ? AND key = ? AND expires_at > ?`,
        args: [namespace, key, Date.now()],
      });
      const stored: unknown = rows[0]?.value;
      if (stored === undefined) return undefined;
      if (typeof stored !== "string") {
        throw new Error(`_framework_cache value for ${namespace} is not text.`);
      }
      return JSON.parse(stored) as unknown;
    },
    async set(namespace, key, value, ttlMs) {
      const serialized = JSON.stringify(value);
      if (typeof serialized !== "string") {
        throw new TypeError(
          `Cache ${namespace} value does not serialize to JSON.`,
        );
      }
      const bytes = Buffer.byteLength(serialized, "utf8");
      if (bytes > POSTGRES_CACHE_MAX_VALUE_BYTES) {
        throw new RangeError(
          `Cache ${namespace} value is ${bytes} bytes; the Postgres cache driver stores at most ${POSTGRES_CACHE_MAX_VALUE_BYTES}.`,
        );
      }
      await execute({
        sql: `INSERT INTO _framework_cache (namespace, key, value, expires_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT (namespace, key)
         DO UPDATE SET value = EXCLUDED.value, expires_at = EXCLUDED.expires_at`,
        args: [namespace, key, serialized, Date.now() + ttlMs],
      });
      purgeAfterWrite(db);
    },
    async delete(namespace, key) {
      await execute({
        sql: `DELETE FROM _framework_cache WHERE namespace = ? AND key = ?`,
        args: [namespace, key],
      });
    },
    async clear(namespace) {
      await execute({
        sql: `DELETE FROM _framework_cache WHERE namespace = ?`,
        args: [namespace],
      });
    },
  };
}

function purgeAfterWrite(db: () => DbExec): void {
  const now = Date.now();
  if (purgeInFlight || now - lastPurgeAt < PURGE_WRITE_INTERVAL_MS) return;
  lastPurgeAt = now;
  const run = retainRequestDbPoolScope(
    purgeExpiredCacheEntries(db(), now + PURGE_WRITE_BUDGET_MS),
  )
    .then(() => undefined)
    .catch((error: unknown) => {
      console.error("[cache] _framework_cache purge failed:", error);
    })
    .finally(() => {
      if (purgeInFlight === run) purgeInFlight = undefined;
    });
  purgeInFlight = run;
}

/** Deletes expired entries in batches until none are left or the deadline passes. */
export async function purgeExpiredCacheEntries(
  db: DbExec,
  deadlineAt: number,
): Promise<number> {
  let purged = 0;
  do {
    const { rowsAffected } = await db.execute({
      sql: `WITH batch AS MATERIALIZED (
              SELECT namespace, key
              FROM _framework_cache
              WHERE expires_at <= ?
              ORDER BY expires_at
              LIMIT ?
              FOR UPDATE SKIP LOCKED
            )
            DELETE FROM _framework_cache AS entry
            USING batch
            WHERE entry.namespace = batch.namespace
              AND entry.key = batch.key`,
      args: [Date.now(), PURGE_BATCH_SIZE],
    });
    purged += rowsAffected;
    if (rowsAffected < PURGE_BATCH_SIZE) break;
  } while (Date.now() < deadlineAt);
  return purged;
}

export function _settleCachePurge(): Promise<void> {
  return purgeInFlight ?? Promise.resolve();
}

export function _resetCachePurgeForTests(): void {
  lastPurgeAt = 0;
  purgeInFlight = undefined;
}
