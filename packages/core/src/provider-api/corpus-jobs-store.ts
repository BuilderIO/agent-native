import { getDbExec, type DbExec } from "../db/client.js";
import {
  ensureColumnExists,
  ensureTableExists,
  ensureIndexExists,
} from "../db/ddl-guard.js";
import { sql } from "../db/sql.js";
import { defineStore } from "../db/store-registry.js";
import { widenIntColumnsToBigInt } from "../db/widen-columns.js";
import {
  withDbTransaction,
  STAGED_DATASET_LEGACY_SCOPE,
  STAGED_DATASET_PERSONAL_SCOPE,
  stagedDatasetScope as providerCorpusJobScope,
} from "./staged-datasets-store.js";

export type ProviderCorpusJobStatus =
  | "running"
  | "paused"
  | "quota_wait"
  | "completed"
  | "failed";

export interface ProviderCorpusJobRecord {
  id: string;
  appId: string;
  ownerEmail: string;
  orgId: string | null;
  name: string;
  mode: string;
  status: ProviderCorpusJobStatus;
  provider: string;
  request: Record<string, unknown>;
  pagination: Record<string, unknown> | null;
  batch: Record<string, unknown> | null;
  search: Record<string, unknown>;
  limits: Record<string, unknown>;
  checkpoint: Record<string, unknown>;
  pagesProcessed: number;
  batchesProcessed: number;
  itemsProcessed: number;
  matchedItems: number;
  totalHits: number;
  storedHits: number;
  error: string | null;
  nextResumeAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface CreateProviderCorpusJobOptions {
  id: string;
  appId: string;
  ownerEmail: string;
  orgId?: string | null;
  name: string;
  mode: string;
  status: ProviderCorpusJobStatus;
  provider: string;
  request: Record<string, unknown>;
  pagination?: Record<string, unknown> | null;
  batch?: Record<string, unknown> | null;
  search: Record<string, unknown>;
  limits: Record<string, unknown>;
  checkpoint: Record<string, unknown>;
}

export interface UpdateProviderCorpusJobOptions {
  id: string;
  appId: string;
  ownerEmail: string;
  orgId?: string | null;
  status?: ProviderCorpusJobStatus;
  checkpoint?: Record<string, unknown>;
  pagesProcessed?: number;
  batchesProcessed?: number;
  itemsProcessed?: number;
  matchedItems?: number;
  totalHits?: number;
  storedHits?: number;
  error?: string | null;
  nextResumeAt?: number | null;
}

export const providerCorpusJobsStore = defineStore({
  id: "provider_corpus_jobs",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        const integerType = "BIGINT";
        const createJobsSql = `
          CREATE TABLE IF NOT EXISTS provider_corpus_jobs (
            id TEXT NOT NULL,
            app_id TEXT NOT NULL,
            owner_email TEXT NOT NULL,
            name TEXT NOT NULL,
            mode TEXT NOT NULL,
            status TEXT NOT NULL,
            provider TEXT NOT NULL,
            request_json TEXT NOT NULL,
            pagination_json TEXT,
            batch_json TEXT,
            search_json TEXT NOT NULL,
            limits_json TEXT NOT NULL,
            checkpoint_json TEXT NOT NULL,
            pages_processed ${integerType} NOT NULL DEFAULT 0,
            batches_processed ${integerType} NOT NULL DEFAULT 0,
            items_processed ${integerType} NOT NULL DEFAULT 0,
            matched_items ${integerType} NOT NULL DEFAULT 0,
            total_hits ${integerType} NOT NULL DEFAULT 0,
            stored_hits ${integerType} NOT NULL DEFAULT 0,
            error TEXT,
            next_resume_at ${integerType},
            created_at ${integerType} NOT NULL,
            updated_at ${integerType} NOT NULL,
            PRIMARY KEY (id)
          )
        `;
        const createHitsSql = `
          CREATE TABLE IF NOT EXISTS provider_corpus_job_hits (
            job_id TEXT NOT NULL,
            hit_index ${integerType} NOT NULL,
            hit_data TEXT NOT NULL,
            PRIMARY KEY (job_id, hit_index)
          )
        `;
        await ensureTableExists("provider_corpus_jobs", createJobsSql);
        await ensureTableExists("provider_corpus_job_hits", createHitsSql);
      },
    },
    {
      name: "widen-bigint",
      run: async () => {
        await widenIntColumnsToBigInt("provider_corpus_jobs", [
          "pages_processed",
          "batches_processed",
          "items_processed",
          "matched_items",
          "total_hits",
          "stored_hits",
          "next_resume_at",
          "created_at",
          "updated_at",
        ]);
        await widenIntColumnsToBigInt("provider_corpus_job_hits", [
          "hit_index",
        ]);
      },
    },
    {
      name: "indexes",
      run: async () => {
        await ensureIndexExists(
          "provider_corpus_jobs_scope_idx",
          `CREATE INDEX IF NOT EXISTS provider_corpus_jobs_scope_idx ON provider_corpus_jobs (app_id, owner_email, updated_at)`,
        );
        await ensureIndexExists(
          "provider_corpus_jobs_status_idx",
          `CREATE INDEX IF NOT EXISTS provider_corpus_jobs_status_idx ON provider_corpus_jobs (app_id, owner_email, status)`,
        );
        await ensureIndexExists(
          "provider_corpus_job_hits_job_idx",
          `CREATE INDEX IF NOT EXISTS provider_corpus_job_hits_job_idx ON provider_corpus_job_hits (job_id)`,
        );
      },
    },
    {
      name: "org-scope-column",
      run: async () => {
        await ensureColumnExists(
          "provider_corpus_jobs",
          "org_id",
          `ALTER TABLE provider_corpus_jobs ADD COLUMN IF NOT EXISTS org_id TEXT NOT NULL DEFAULT '${STAGED_DATASET_LEGACY_SCOPE}'`,
        );
      },
    },
    {
      name: "org-scope-indexes",
      run: async () => {
        await ensureIndexExists(
          "provider_corpus_jobs_scope_v2_idx",
          `CREATE INDEX IF NOT EXISTS provider_corpus_jobs_scope_v2_idx ON provider_corpus_jobs (app_id, org_id, owner_email, updated_at)`,
        );
        await ensureIndexExists(
          "provider_corpus_jobs_status_v2_idx",
          `CREATE INDEX IF NOT EXISTS provider_corpus_jobs_status_v2_idx ON provider_corpus_jobs (app_id, org_id, owner_email, status)`,
        );
      },
    },
  ],
});

export function ensureTables(): Promise<void> {
  return providerCorpusJobsStore.ready();
}

export async function createProviderCorpusJob(
  options: CreateProviderCorpusJobOptions,
): Promise<ProviderCorpusJobRecord> {
  await ensureTables();
  return withDbTransaction(getDbExec(), async (db) => {
    const now = Date.now();
    const orgScope = providerCorpusJobScope(options.orgId);
    await db.execute({
      sql: `
        INSERT INTO provider_corpus_jobs
          (id, app_id, owner_email, org_id, name, mode, status, provider, request_json, pagination_json, batch_json, search_json, limits_json, checkpoint_json, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (id) DO UPDATE SET
          app_id = EXCLUDED.app_id,
          owner_email = EXCLUDED.owner_email,
          org_id = EXCLUDED.org_id,
          name = EXCLUDED.name,
          mode = EXCLUDED.mode,
          status = EXCLUDED.status,
          provider = EXCLUDED.provider,
          request_json = EXCLUDED.request_json,
          pagination_json = EXCLUDED.pagination_json,
          batch_json = EXCLUDED.batch_json,
          search_json = EXCLUDED.search_json,
          limits_json = EXCLUDED.limits_json,
          checkpoint_json = EXCLUDED.checkpoint_json,
          pages_processed = 0,
          batches_processed = 0,
          items_processed = 0,
          matched_items = 0,
          total_hits = 0,
          stored_hits = 0,
          error = NULL,
          next_resume_at = NULL,
          updated_at = EXCLUDED.updated_at
        WHERE provider_corpus_jobs.app_id = EXCLUDED.app_id
          AND provider_corpus_jobs.owner_email = EXCLUDED.owner_email
          AND provider_corpus_jobs.org_id = EXCLUDED.org_id
      `,
      args: [
        options.id,
        options.appId,
        options.ownerEmail,
        orgScope,
        options.name,
        options.mode,
        options.status,
        options.provider,
        JSON.stringify(options.request),
        jsonOrNull(options.pagination),
        jsonOrNull(options.batch),
        JSON.stringify(options.search),
        JSON.stringify(options.limits),
        JSON.stringify(options.checkpoint),
        now,
        now,
      ],
    });
    const job = await lockJob(db, {
      id: options.id,
      appId: options.appId,
      ownerEmail: options.ownerEmail,
      orgId: options.orgId,
    });
    if (!job) {
      throw new Error(
        `Failed to create provider corpus job ${options.id}: a job with this id ` +
          `already exists for a different owner or organization scope. Use a different jobId.`,
      );
    }
    await db.execute({
      sql: `DELETE FROM provider_corpus_job_hits WHERE job_id = ?`,
      args: [options.id],
    });
    return job;
  });
}

type JobScope = {
  id: string;
  appId: string;
  ownerEmail: string;
  orgId?: string | null;
};

export async function getProviderCorpusJob(
  options: JobScope,
): Promise<ProviderCorpusJobRecord | null> {
  await ensureTables();
  return readJob(getDbExec(), options, false);
}

async function lockJob(db: DbExec, options: JobScope) {
  return readJob(db, options, true);
}

async function readJob(db: DbExec, options: JobScope, lock: boolean) {
  const { rows } = await db.execute({
    sql: lock
      ? "SELECT * FROM provider_corpus_jobs WHERE id = ? AND app_id = ? AND owner_email = ? AND org_id = ? FOR UPDATE"
      : "SELECT * FROM provider_corpus_jobs WHERE id = ? AND app_id = ? AND owner_email = ? AND org_id = ?",
    args: [
      options.id,
      options.appId,
      options.ownerEmail,
      providerCorpusJobScope(options.orgId),
    ],
  });
  return rows[0] ? rowToJob(rows[0]) : null;
}

export async function listProviderCorpusJobs(options: {
  appId: string;
  ownerEmail: string;
  orgId?: string | null;
  limit?: number;
}): Promise<ProviderCorpusJobRecord[]> {
  await ensureTables();
  const db = getDbExec();
  const limit = Math.max(1, Math.min(options.limit ?? 20, 100));
  const { rows } = await db.execute({
    sql: `SELECT * FROM provider_corpus_jobs WHERE app_id = ? AND owner_email = ? AND org_id = ? ORDER BY updated_at DESC LIMIT ?`,
    args: [
      options.appId,
      options.ownerEmail,
      providerCorpusJobScope(options.orgId),
      limit,
    ],
  });
  return rows.map(rowToJob);
}

export async function updateProviderCorpusJob(
  options: UpdateProviderCorpusJobOptions,
): Promise<ProviderCorpusJobRecord | null> {
  await ensureTables();
  const existing = await getProviderCorpusJob({
    id: options.id,
    appId: options.appId,
    ownerEmail: options.ownerEmail,
    orgId: options.orgId,
  });
  if (!existing) return null;
  const next = {
    status: options.status ?? existing.status,
    checkpoint: options.checkpoint ?? existing.checkpoint,
    pagesProcessed: options.pagesProcessed ?? existing.pagesProcessed,
    batchesProcessed: options.batchesProcessed ?? existing.batchesProcessed,
    itemsProcessed: options.itemsProcessed ?? existing.itemsProcessed,
    matchedItems: options.matchedItems ?? existing.matchedItems,
    totalHits: options.totalHits ?? existing.totalHits,
    storedHits: options.storedHits ?? existing.storedHits,
    error: options.error === undefined ? existing.error : options.error,
    nextResumeAt:
      options.nextResumeAt === undefined
        ? existing.nextResumeAt
        : options.nextResumeAt,
  };
  const db = getDbExec();
  await db.execute({
    sql: `
      UPDATE provider_corpus_jobs SET
        status = ?,
        checkpoint_json = ?,
        pages_processed = ?,
        batches_processed = ?,
        items_processed = ?,
        matched_items = ?,
        total_hits = ?,
        stored_hits = ?,
        error = ?,
        next_resume_at = ?,
        updated_at = ?
      WHERE id = ? AND app_id = ? AND owner_email = ? AND org_id = ?
    `,
    args: [
      next.status,
      JSON.stringify(next.checkpoint),
      next.pagesProcessed,
      next.batchesProcessed,
      next.itemsProcessed,
      next.matchedItems,
      next.totalHits,
      next.storedHits,
      next.error,
      next.nextResumeAt,
      Date.now(),
      options.id,
      options.appId,
      options.ownerEmail,
      providerCorpusJobScope(options.orgId),
    ],
  });
  return getProviderCorpusJob({
    id: options.id,
    appId: options.appId,
    ownerEmail: options.ownerEmail,
    orgId: options.orgId,
  });
}

export async function appendProviderCorpusJobHits(options: {
  jobId: string;
  appId: string;
  ownerEmail: string;
  orgId?: string | null;
  startIndex: number;
  hits: Record<string, unknown>[];
}): Promise<void> {
  if (options.hits.length === 0) return;
  await ensureTables();
  return withDbTransaction(getDbExec(), async (db) => {
    const job = await lockJob(db, {
      id: options.jobId,
      appId: options.appId,
      ownerEmail: options.ownerEmail,
      ...(options.orgId === undefined ? {} : { orgId: options.orgId }),
    });
    if (!job) {
      throw new Error(
        `Provider corpus job ${options.jobId} not found or belongs to another owner/app scope.`,
      );
    }
    const CHUNK = 100;
    for (let start = 0; start < options.hits.length; start += CHUNK) {
      const chunk = options.hits.slice(start, start + CHUNK);
      const values = chunk.map(
        (hit, index) =>
          sql`(${sql.value(options.jobId)}, ${sql.value(options.startIndex + start + index)}, ${sql.value(JSON.stringify(hit))})`,
      );
      await db.execute(
        sql`INSERT INTO provider_corpus_job_hits (job_id, hit_index, hit_data) VALUES ${sql.join(values, sql`, `)} ON CONFLICT (job_id, hit_index) DO NOTHING`,
      );
    }
  });
}

export async function getProviderCorpusJobHits(options: {
  jobId: string;
  appId: string;
  ownerEmail: string;
  orgId?: string | null;
  offset?: number;
  limit?: number;
}): Promise<Record<string, unknown>[]> {
  await ensureTables();
  const offset = Math.max(0, options.offset ?? 0);
  const limit = Math.max(1, Math.min(options.limit ?? 100, 1000));
  const db = getDbExec();
  const { rows } = await db.execute({
    sql: `SELECT hit_data FROM provider_corpus_job_hits WHERE job_id = ? AND EXISTS (SELECT 1 FROM provider_corpus_jobs WHERE id = job_id AND app_id = ? AND owner_email = ? AND org_id = ?) ORDER BY hit_index ASC LIMIT ? OFFSET ?`,
    args: [
      options.jobId,
      options.appId,
      options.ownerEmail,
      providerCorpusJobScope(options.orgId),
      limit,
      offset,
    ],
  });
  return rows.map((row) => parseJsonRecord(row.hit_data));
}

export async function deleteProviderCorpusJob(options: {
  id: string;
  appId: string;
  ownerEmail: string;
  orgId?: string | null;
}): Promise<boolean> {
  await ensureTables();
  return withDbTransaction(getDbExec(), async (db) => {
    const existing = await lockJob(db, options);
    if (!existing) return false;

    await db.execute({
      sql: `DELETE FROM provider_corpus_job_hits WHERE job_id = ?`,
      args: [options.id],
    });
    const result = await db.execute({
      sql: `DELETE FROM provider_corpus_jobs WHERE id = ? AND app_id = ? AND owner_email = ? AND org_id = ?`,
      args: [
        options.id,
        options.appId,
        options.ownerEmail,
        providerCorpusJobScope(options.orgId),
      ],
    });
    return result.rowsAffected > 0;
  });
}

function jsonOrNull(
  value: Record<string, unknown> | null | undefined,
): string | null {
  return value ? JSON.stringify(value) : null;
}

function parseJsonRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "string") return {};
  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function parseNullableJsonRecord(
  value: unknown,
): Record<string, unknown> | null {
  if (typeof value !== "string" || !value) return null;
  return parseJsonRecord(value);
}

function nullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function rowToJob(row: Record<string, unknown>): ProviderCorpusJobRecord {
  const scope = String(row.org_id ?? STAGED_DATASET_LEGACY_SCOPE);
  if (scope === STAGED_DATASET_LEGACY_SCOPE) {
    throw new Error(
      `Provider corpus job ${String(row.id ?? "") || "(unknown)"} is legacy-scoped and not accessible in the current organization context. Restart it in this scope.`,
    );
  }
  return {
    id: String(row.id),
    appId: String(row.app_id),
    ownerEmail: String(row.owner_email),
    orgId: scope === STAGED_DATASET_PERSONAL_SCOPE ? null : scope,
    name: String(row.name),
    mode: String(row.mode),
    status: String(row.status) as ProviderCorpusJobStatus,
    provider: String(row.provider),
    request: parseJsonRecord(row.request_json),
    pagination: parseNullableJsonRecord(row.pagination_json),
    batch: parseNullableJsonRecord(row.batch_json),
    search: parseJsonRecord(row.search_json),
    limits: parseJsonRecord(row.limits_json),
    checkpoint: parseJsonRecord(row.checkpoint_json),
    pagesProcessed: Number(row.pages_processed ?? 0),
    batchesProcessed: Number(row.batches_processed ?? 0),
    itemsProcessed: Number(row.items_processed ?? 0),
    matchedItems: Number(row.matched_items ?? 0),
    totalHits: Number(row.total_hits ?? 0),
    storedHits: Number(row.stored_hits ?? 0),
    error: row.error == null ? null : String(row.error),
    nextResumeAt: nullableNumber(row.next_resume_at),
    createdAt: Number(row.created_at ?? 0),
    updatedAt: Number(row.updated_at ?? 0),
  };
}

export function _resetProviderCorpusJobsStoreForTests(): void {
  providerCorpusJobsStore.reset();
}
