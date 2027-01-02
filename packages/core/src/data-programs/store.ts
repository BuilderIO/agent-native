import { randomUUID } from "node:crypto";

import { and, count, eq, isNull, sql } from "drizzle-orm";

import { getDbExec } from "../db/client.js";
import { createGetDb } from "../db/create-get-db.js";
import {
  ensureTableExists,
  ensureIndexExists,
  ensureColumnExists,
} from "../db/ddl-guard.js";
import { defineStore } from "../db/store-registry.js";
import { accessFilter, type AccessContext } from "../sharing/access.js";
import { registerShareableResource } from "../sharing/registry.js";
import {
  dataPrograms,
  dataProgramShares,
  DATA_PROGRAMS_CREATE_SQL,
  DATA_PROGRAM_SHARES_CREATE_SQL,
  DATA_PROGRAMS_APP_OWNER_INDEX_SQL,
  DATA_PROGRAMS_APP_NAME_INDEX_SQL,
  DATA_PROGRAMS_SCHEDULED_REFRESH_COLUMN_SQL,
  DATA_PROGRAM_SHARES_RESOURCE_INDEX_SQL,
  DATA_PROGRAM_SHARES_NOTIFIED_AT_COLUMN_SQL,
  dataProgramRunsCreateSql,
  DATA_PROGRAM_RUNS_TRUNCATED_COLUMN_SQL,
  DATA_PROGRAM_RUNS_CREDENTIAL_USES_COLUMN_SQL,
  DATA_PROGRAM_RUNS_LOOKUP_INDEX_SQL,
} from "./schema.js";

export const MAX_PROGRAM_ROWS = 10_000;
export const MAX_PROGRAM_RESULT_BYTES = 4 * 1024 * 1024;
export const MAX_ACTIVE_PROGRAMS_PER_APP = 200;
export const MIN_REFRESH_TTL_MS = 60_000;
/** The shortest `refreshTtlMs` a program with a scheduled refresh can have. */
export const MIN_SCHEDULED_REFRESH_MS = 15 * 60_000;

const DEFAULT_RUN_KEEP = 5;

const getDb = createGetDb(
  { dataPrograms, dataProgramShares },
  { frameworkStore: true },
);

export const dataProgramsStore = defineStore({
  id: "data_programs",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        const integerType = "BIGINT";
        const runsCreateSql = dataProgramRunsCreateSql(integerType);

        await ensureTableExists("data_programs", DATA_PROGRAMS_CREATE_SQL);
        await ensureTableExists(
          "data_program_shares",
          DATA_PROGRAM_SHARES_CREATE_SQL,
        );
        await ensureColumnExists(
          "data_program_shares",
          "notified_at",
          DATA_PROGRAM_SHARES_NOTIFIED_AT_COLUMN_SQL,
        );
        await ensureTableExists("data_program_runs", runsCreateSql);
        await ensureColumnExists(
          "data_program_runs",
          "truncated",
          DATA_PROGRAM_RUNS_TRUNCATED_COLUMN_SQL,
        );
        await ensureIndexExists(
          "data_programs_app_owner_idx",
          DATA_PROGRAMS_APP_OWNER_INDEX_SQL,
        );
        await ensureIndexExists(
          "data_programs_app_name_idx",
          DATA_PROGRAMS_APP_NAME_INDEX_SQL,
        );
        await ensureIndexExists(
          "data_program_shares_resource_idx",
          DATA_PROGRAM_SHARES_RESOURCE_INDEX_SQL,
        );
        await ensureIndexExists(
          "data_program_runs_lookup_idx",
          DATA_PROGRAM_RUNS_LOOKUP_INDEX_SQL,
        );
      },
    },
    {
      name: "data-program-runs-credential-uses",
      run: async (exec) => {
        await ensureColumnExists(
          "data_program_runs",
          "credential_uses",
          DATA_PROGRAM_RUNS_CREDENTIAL_USES_COLUMN_SQL,
          { injectedClient: exec },
        );
      },
    },
    {
      name: "data-programs-scheduled-refresh",
      run: async (exec) => {
        await ensureColumnExists(
          "data_programs",
          "scheduled_refresh",
          DATA_PROGRAMS_SCHEDULED_REFRESH_COLUMN_SQL,
          { injectedClient: exec },
        );
      },
    },
  ],
});

export function ensureDataProgramTables(): Promise<void> {
  return dataProgramsStore.ready();
}

export function registerDataProgramsShareable(): void {
  registerShareableResource({
    type: "data_program",
    resourceTable: dataPrograms,
    sharesTable: dataProgramShares,
    displayName: "Data program",
    titleColumn: "title",
    getDb: () => getDb(),
    allowPublic: false,
    requireOrgMemberForUserShares: true,
  });
}

export function _resetDataProgramInitPromiseForTests(): void {
  dataProgramsStore.reset();
}

export type DataProgramRefreshMode = "manual" | "ttl";

export interface DataProgramRow {
  id: string;
  appId: string;
  name: string;
  title: string;
  description: string;
  code: string;
  paramsSchema: string | null;
  defaultParams: string | null;
  outputColumns: string | null;
  refreshMode: DataProgramRefreshMode;
  refreshTtlMs: number;
  background: boolean;
  scheduledRefresh: boolean;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  ownerEmail: string;
  orgId: string | null;
  visibility: "private" | "org" | "public";
}

interface RawDataProgramRow {
  id: string;
  appId: string;
  name: string;
  title: string;
  description: string;
  code: string;
  paramsSchema: string | null;
  defaultParams: string | null;
  outputColumns: string | null;
  refreshMode: string;
  refreshTtlMs: number;
  background: number | boolean;
  scheduledRefresh?: number | boolean | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  ownerEmail: string;
  orgId: string | null;
  visibility: string;
}

function normalizeRefreshMode(value: string): DataProgramRefreshMode {
  return value === "manual" ? "manual" : "ttl";
}

function rowFromRaw(row: RawDataProgramRow): DataProgramRow {
  return {
    id: row.id,
    appId: row.appId,
    name: row.name,
    title: row.title,
    description: row.description ?? "",
    code: row.code,
    paramsSchema: row.paramsSchema ?? null,
    defaultParams: row.defaultParams ?? null,
    outputColumns: row.outputColumns ?? null,
    refreshMode: normalizeRefreshMode(row.refreshMode),
    refreshTtlMs: Number(row.refreshTtlMs) || 300_000,
    background: Boolean(row.background),
    scheduledRefresh: Boolean(row.scheduledRefresh),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    archivedAt: row.archivedAt ?? null,
    ownerEmail: row.ownerEmail,
    orgId: row.orgId ?? null,
    visibility:
      row.visibility === "org" || row.visibility === "public"
        ? row.visibility
        : "private",
  };
}

export interface UpsertDataProgramInput {
  id?: string;
  appId: string;
  name: string;
  title: string;
  description?: string;
  code: string;
  paramsSchema?: string | null;
  defaultParams?: string | null;
  outputColumns?: string | null;
  refreshMode?: DataProgramRefreshMode;
  refreshTtlMs?: number;
  background?: boolean;
  /** Left out, an existing program keeps its setting. */
  scheduledRefresh?: boolean;
  ownerEmail: string;
  orgId?: string | null;
}

function generateProgramId(): string {
  return `dp_${randomUUID().replace(/-/g, "")}`;
}

export async function upsertDataProgram(
  input: UpsertDataProgramInput,
): Promise<DataProgramRow> {
  await ensureDataProgramTables();
  const db = getDb();
  const now = new Date().toISOString();

  const accessContext = {
    userEmail: input.ownerEmail,
    orgId: input.orgId ?? undefined,
  };
  const existing = input.id
    ? await getDataProgram(input.id, input.appId, accessContext)
    : await getDataProgramByName(input.appId, input.name, input.ownerEmail);

  const refreshTtlMs = Math.max(
    input.refreshTtlMs ?? existing?.refreshTtlMs ?? 300_000,
    MIN_REFRESH_TTL_MS,
  );
  const refreshMode = input.refreshMode ?? existing?.refreshMode ?? "ttl";
  const scheduledRefresh =
    input.scheduledRefresh ?? existing?.scheduledRefresh ?? false;
  if (scheduledRefresh) {
    if (!(existing ? existing.orgId : input.orgId)) {
      throw new Error(
        "A scheduled refresh needs an organization: it keeps the run the org shares fresh.",
      );
    }
    if (refreshMode === "manual") {
      throw new Error(
        'A scheduled refresh reruns the program every refreshTtlMs, so it needs refreshMode "ttl".',
      );
    }
    if (input.background ?? existing?.background) {
      throw new Error(
        "Background programs can't have a scheduled refresh: they're queued when someone opens them. Save this one with background: false to schedule it as a foreground program.",
      );
    }
    if (refreshTtlMs < MIN_SCHEDULED_REFRESH_MS) {
      throw new Error(
        `A scheduled refresh reruns the program every refreshTtlMs, which must be at least ${MIN_SCHEDULED_REFRESH_MS / 60_000} minutes.`,
      );
    }
  }

  if (existing) {
    const next = {
      title: input.title,
      description: input.description ?? existing.description,
      code: input.code,
      paramsSchema: input.paramsSchema ?? null,
      defaultParams: input.defaultParams ?? null,
      outputColumns: input.outputColumns ?? existing.outputColumns,
      refreshMode,
      refreshTtlMs,
      background: Boolean(input.background),
      scheduledRefresh,
    };
    // Reads treat runs from before updatedAt as stale, and seeded programs
    // are saved again on every ensure, so a save that changes nothing keeps it.
    const unchanged =
      existing.archivedAt === null &&
      (Object.keys(next) as (keyof typeof next)[]).every(
        (key) => next[key] === existing[key],
      );
    const updated = await db
      .update(dataPrograms)
      .set({
        ...next,
        background: next.background ? 1 : 0,
        scheduledRefresh: next.scheduledRefresh ? 1 : 0,
        updatedAt: unchanged ? existing.updatedAt : now,
        archivedAt: null,
      })
      .where(
        and(
          eq(dataPrograms.id, existing.id),
          eq(dataPrograms.appId, input.appId),
          accessFilter(
            dataPrograms,
            dataProgramShares,
            accessContext,
            "editor",
          ),
        ),
      )
      .returning({ id: dataPrograms.id });
    if (updated.length === 0)
      throw new Error("data program disappeared or is not editable");
    const row = await getDataProgram(existing.id, input.appId, accessContext);
    if (!row) throw new Error("data program disappeared during update");
    return row;
  }

  const activeCount = await countActiveDataPrograms(input.appId, accessContext);
  if (activeCount >= MAX_ACTIVE_PROGRAMS_PER_APP) {
    throw new Error(
      `This app already has ${activeCount} active data programs (limit ${MAX_ACTIVE_PROGRAMS_PER_APP}). ` +
        `Archive unused programs before creating more.`,
    );
  }

  const id = input.id || generateProgramId();
  await db.insert(dataPrograms).values({
    id,
    appId: input.appId,
    name: input.name,
    title: input.title,
    description: input.description ?? "",
    code: input.code,
    paramsSchema: input.paramsSchema ?? null,
    defaultParams: input.defaultParams ?? null,
    outputColumns: input.outputColumns ?? null,
    refreshMode,
    refreshTtlMs,
    background: input.background ? 1 : 0,
    scheduledRefresh: scheduledRefresh ? 1 : 0,
    createdAt: now,
    updatedAt: now,
    archivedAt: null,
    ownerEmail: input.ownerEmail,
    orgId: input.orgId ?? null,
    visibility: "private",
  });
  const row = await getDataProgram(id, input.appId, accessContext);
  if (!row) throw new Error("data program failed to persist");
  return row;
}

async function countActiveDataPrograms(
  appId: string,
  ctx: AccessContext,
): Promise<number> {
  const ownerScope = ctx.orgId
    ? eq(dataPrograms.orgId, ctx.orgId)
    : and(
        isNull(dataPrograms.orgId),
        sql`lower(${dataPrograms.ownerEmail}) = ${ctx.userEmail?.toLowerCase() ?? ""}`,
      );
  const [row] = await getDb()
    .select({ total: count() })
    .from(dataPrograms)
    .where(
      and(
        eq(dataPrograms.appId, appId),
        isNull(dataPrograms.archivedAt),
        ownerScope,
      ),
    );
  return Number(row?.total ?? 0);
}

/**
 * Look up a program by id. Pass `appId` to scope the lookup to the calling
 * app — in a shared-database multi-app deployment, a program created in one
 * app must not be readable/runnable from another app's agent chat just
 * because the caller otherwise has row-level (owner/org/share) access to it.
 * `appId` is optional only because a handful of internal call sites
 * (`upsertDataProgram`'s existing-row lookup, tests) look up a program they
 * already know is scoped correctly by construction.
 */
export async function getDataProgram(
  id: string,
  appId?: string,
  ctx?: AccessContext,
): Promise<DataProgramRow | null> {
  await ensureDataProgramTables();
  const db = getDb();
  const filters = [eq(dataPrograms.id, id)];
  if (appId) filters.push(eq(dataPrograms.appId, appId));
  filters.push(accessFilter(dataPrograms, dataProgramShares, ctx));
  const where = and(...filters);
  const rows = await db.select().from(dataPrograms).where(where);
  const row = rows[0] as RawDataProgramRow | undefined;
  return row ? rowFromRaw(row) : null;
}

export async function getDataProgramByName(
  appId: string,
  name: string,
  ownerEmail: string,
): Promise<DataProgramRow | null> {
  await ensureDataProgramTables();
  const db = getDb();
  const rows = await db
    .select()
    .from(dataPrograms)
    .where(
      and(
        eq(dataPrograms.appId, appId),
        eq(dataPrograms.name, name),
        eq(dataPrograms.ownerEmail, ownerEmail),
      ),
    );
  const row = rows[0] as RawDataProgramRow | undefined;
  return row ? rowFromRaw(row) : null;
}

export interface ListDataProgramsOptions {
  includeArchived?: boolean;
}

export async function listDataPrograms(
  appId: string,
  ctx: AccessContext,
  options: ListDataProgramsOptions = {},
): Promise<DataProgramRow[]> {
  await ensureDataProgramTables();
  const db = getDb();
  const base = accessFilter(dataPrograms, dataProgramShares, ctx);
  const where = options.includeArchived
    ? and(eq(dataPrograms.appId, appId), base)
    : and(eq(dataPrograms.appId, appId), base, isNull(dataPrograms.archivedAt));
  const rows = (await db
    .select()
    .from(dataPrograms)
    .where(where)) as RawDataProgramRow[];
  return rows.map(rowFromRaw);
}

/**
 * Every live program in the app with a scheduled refresh, whoever owns it, or
 * only `programId` while it still has one. Only the server's own sweep calls
 * this: it has no caller to check access for, and each run it starts checks
 * the program's owner instead.
 */
export async function listScheduledDataPrograms(
  appId: string,
  programId?: string,
): Promise<DataProgramRow[]> {
  await ensureDataProgramTables();
  // guard:allow-unscoped — the server sweep has no caller; each run checks the owner.
  const rows = (await getDb()
    .select()
    .from(dataPrograms)
    .where(
      and(
        eq(dataPrograms.appId, appId),
        eq(dataPrograms.scheduledRefresh, 1),
        isNull(dataPrograms.archivedAt),
        programId === undefined ? undefined : eq(dataPrograms.id, programId),
      ),
    )
    .orderBy(dataPrograms.id)) as RawDataProgramRow[];
  return rows.map(rowFromRaw);
}

export async function archiveDataProgram(
  id: string,
  appId?: string,
  ctx?: AccessContext,
): Promise<boolean> {
  await ensureDataProgramTables();
  const db = getDb();
  const existing = await getDataProgram(id, appId, ctx);
  if (!existing) return false;
  const filters = [eq(dataPrograms.id, id)];
  if (appId) filters.push(eq(dataPrograms.appId, appId));
  filters.push(accessFilter(dataPrograms, dataProgramShares, ctx, "editor"));
  const where = and(...filters);
  const now = new Date().toISOString();
  await db
    .update(dataPrograms)
    .set({
      archivedAt: now,
      updatedAt: now,
    })
    .where(where);
  return true;
}

export type DataProgramRunStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "timed_out";

export interface DataProgramRunRow {
  id: string;
  programId: string;
  paramsHash: string;
  paramsJson: string;
  status: DataProgramRunStatus;
  rowsJson: string | null;
  schemaJson: string | null;
  truncated: boolean;
  rowCount: number;
  byteSize: number;
  errorCode: string | null;
  errorMessage: string | null;
  logsTail: string | null;
  executionId: string | null;
  triggeredBy: string;
  startedAt: number;
  finishedAt: number | null;
  durationMs: number | null;
  credentialUsesJson: string | null;
}

export interface RecordDataProgramRunInput {
  programId: string;
  paramsHash: string;
  paramsJson: string;
  status: DataProgramRunStatus;
  rowsJson?: string | null;
  schemaJson?: string | null;
  truncated?: boolean;
  rowCount?: number;
  byteSize?: number;
  errorCode?: string | null;
  errorMessage?: string | null;
  logsTail?: string | null;
  executionId?: string | null;
  triggeredBy: string;
  startedAt?: number;
  finishedAt?: number | null;
  durationMs?: number | null;
  keep?: number;
}

function booleanFromDb(value: unknown): boolean {
  return value === true || value === 1 || value === "1";
}

function runRowFromDb(row: Record<string, unknown>): DataProgramRunRow {
  return {
    id: row.id as string,
    programId: row.program_id as string,
    paramsHash: row.params_hash as string,
    paramsJson: row.params_json as string,
    status: row.status as DataProgramRunStatus,
    rowsJson: (row.rows_json as string | null) ?? null,
    schemaJson: (row.schema_json as string | null) ?? null,
    truncated: booleanFromDb(row.truncated),
    rowCount: Number(row.row_count ?? 0),
    byteSize: Number(row.byte_size ?? 0),
    errorCode: (row.error_code as string | null) ?? null,
    errorMessage: (row.error_message as string | null) ?? null,
    logsTail: (row.logs_tail as string | null) ?? null,
    executionId: (row.execution_id as string | null) ?? null,
    triggeredBy: row.triggered_by as string,
    startedAt: Number(row.started_at ?? 0),
    finishedAt:
      row.finished_at === null || row.finished_at === undefined
        ? null
        : Number(row.finished_at),
    durationMs:
      row.duration_ms === null || row.duration_ms === undefined
        ? null
        : Number(row.duration_ms),
    credentialUsesJson: (row.credential_uses as string | null) ?? null,
  };
}

function generateRunId(): string {
  return `dpr_${randomUUID().replace(/-/g, "")}`;
}

export async function recordDataProgramRun(
  input: RecordDataProgramRunInput,
): Promise<DataProgramRunRow> {
  await ensureDataProgramTables();
  const client = getDbExec();
  const id = generateRunId();
  const startedAt = input.startedAt ?? Date.now();
  await client.execute({
    sql: `INSERT INTO data_program_runs (
      id, program_id, params_hash, params_json, status, rows_json, schema_json,
      truncated, row_count, byte_size, error_code, error_message, logs_tail,
      execution_id, triggered_by, started_at, finished_at, duration_ms
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      input.programId,
      input.paramsHash,
      input.paramsJson,
      input.status,
      input.rowsJson ?? null,
      input.schemaJson ?? null,
      input.truncated ? 1 : 0,
      input.rowCount ?? 0,
      input.byteSize ?? 0,
      input.errorCode ?? null,
      input.errorMessage ?? null,
      input.logsTail ?? null,
      input.executionId ?? null,
      input.triggeredBy,
      startedAt,
      input.finishedAt ?? null,
      input.durationMs ?? null,
    ],
  });
  await pruneDataProgramRuns(
    input.programId,
    input.paramsHash,
    input.keep ?? DEFAULT_RUN_KEEP,
  );
  return {
    id,
    programId: input.programId,
    paramsHash: input.paramsHash,
    paramsJson: input.paramsJson,
    status: input.status,
    rowsJson: input.rowsJson ?? null,
    schemaJson: input.schemaJson ?? null,
    truncated: Boolean(input.truncated),
    rowCount: input.rowCount ?? 0,
    byteSize: input.byteSize ?? 0,
    errorCode: input.errorCode ?? null,
    errorMessage: input.errorMessage ?? null,
    logsTail: input.logsTail ?? null,
    executionId: input.executionId ?? null,
    triggeredBy: input.triggeredBy,
    startedAt,
    finishedAt: input.finishedAt ?? null,
    durationMs: input.durationMs ?? null,
    credentialUsesJson: null,
  };
}

export interface UpdateDataProgramRunInput {
  status?: DataProgramRunStatus;
  rowsJson?: string | null;
  schemaJson?: string | null;
  truncated?: boolean;
  rowCount?: number;
  byteSize?: number;
  errorCode?: string | null;
  errorMessage?: string | null;
  logsTail?: string | null;
  executionId?: string | null;
  finishedAt?: number | null;
  durationMs?: number | null;
  credentialUsesJson?: string | null;
  keep?: number;
  /** Update only a queued or running run, so the first read to finish it wins. */
  onlyIfActive?: boolean;
}

/** Returns whether the run was updated. */
export async function updateDataProgramRun(
  runId: string,
  updates: UpdateDataProgramRunInput,
): Promise<boolean> {
  await ensureDataProgramTables();
  const client = getDbExec();
  const sets: string[] = [];
  const args: unknown[] = [];
  const push = (col: string, value: unknown) => {
    sets.push(`${col} = ?`);
    args.push(value);
  };
  if (updates.status !== undefined) push("status", updates.status);
  if (updates.rowsJson !== undefined) push("rows_json", updates.rowsJson);
  if (updates.schemaJson !== undefined) push("schema_json", updates.schemaJson);
  if (updates.truncated !== undefined)
    push("truncated", updates.truncated ? 1 : 0);
  if (updates.rowCount !== undefined) push("row_count", updates.rowCount);
  if (updates.byteSize !== undefined) push("byte_size", updates.byteSize);
  if (updates.errorCode !== undefined) push("error_code", updates.errorCode);
  if (updates.errorMessage !== undefined)
    push("error_message", updates.errorMessage);
  if (updates.logsTail !== undefined) push("logs_tail", updates.logsTail);
  if (updates.executionId !== undefined)
    push("execution_id", updates.executionId);
  if (updates.finishedAt !== undefined) push("finished_at", updates.finishedAt);
  if (updates.durationMs !== undefined) push("duration_ms", updates.durationMs);
  if (updates.credentialUsesJson !== undefined)
    push("credential_uses", updates.credentialUsesJson);
  if (sets.length === 0) return false;

  args.push(runId);
  // raw-sql-ok: joins this function's fixed column names; every value is a bound ? arg
  const result = await client.execute({
    sql: `UPDATE data_program_runs SET ${sets.join(", ")} WHERE id = ?${
      updates.onlyIfActive ? " AND status IN ('queued', 'running')" : ""
    }`,
    args,
  });
  if (updates.onlyIfActive && result.rowsAffected === 0) return false;

  const { rows } = await client.execute({
    sql: `SELECT program_id, params_hash FROM data_program_runs WHERE id = ?`,
    args: [runId],
  });
  const row = rows[0] as
    | { program_id?: string; params_hash?: string }
    | undefined;
  if (row?.program_id && row?.params_hash) {
    await pruneDataProgramRuns(
      row.program_id,
      row.params_hash,
      updates.keep ?? DEFAULT_RUN_KEEP,
    );
  }
  return true;
}

export async function getLatestSuccessfulRun(
  programId: string,
  paramsHash: string,
): Promise<DataProgramRunRow | null> {
  await ensureDataProgramTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT * FROM data_program_runs
      WHERE program_id = ? AND params_hash = ? AND status = 'succeeded'
      ORDER BY COALESCE(finished_at, started_at) DESC
      LIMIT 1`,
    args: [programId, paramsHash],
  });
  const row = rows[0] as Record<string, unknown> | undefined;
  return row ? runRowFromDb(row) : null;
}

export async function getLatestRun(
  programId: string,
  paramsHash: string,
): Promise<DataProgramRunRow | null> {
  await ensureDataProgramTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT * FROM data_program_runs
      WHERE program_id = ? AND params_hash = ?
      ORDER BY COALESCE(finished_at, started_at) DESC
      LIMIT 1`,
    args: [programId, paramsHash],
  });
  const row = rows[0] as Record<string, unknown> | undefined;
  return row ? runRowFromDb(row) : null;
}

/**
 * The newest run that has finished, successfully or not. Background programs
 * record a queued run as soon as they enqueue one, so `getLatestRun` returns
 * that empty row while it runs; readers that want a result use this.
 */
export async function getLatestFinishedRun(
  programId: string,
  paramsHash: string,
): Promise<DataProgramRunRow | null> {
  await ensureDataProgramTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT * FROM data_program_runs
      WHERE program_id = ? AND params_hash = ? AND status NOT IN ('queued', 'running')
      ORDER BY COALESCE(finished_at, started_at) DESC
      LIMIT 1`,
    args: [programId, paramsHash],
  });
  const row = rows[0] as Record<string, unknown> | undefined;
  return row ? runRowFromDb(row) : null;
}

export type DataProgramRunOutcome = Pick<
  DataProgramRunRow,
  "status" | "errorCode" | "errorMessage" | "startedAt" | "finishedAt"
>;

/** `getLatestFinishedRun` without the cached rows, for checks made on every read. */
export async function getLatestFinishedRunOutcome(
  programId: string,
  paramsHash: string,
): Promise<DataProgramRunOutcome | null> {
  await ensureDataProgramTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT status, error_code, error_message, started_at, finished_at
      FROM data_program_runs
      WHERE program_id = ? AND params_hash = ? AND status NOT IN ('queued', 'running')
      ORDER BY COALESCE(finished_at, started_at) DESC
      LIMIT 1`,
    args: [programId, paramsHash],
  });
  const row = rows[0] as Record<string, unknown> | undefined;
  if (!row) return null;
  const { status, errorCode, errorMessage, startedAt, finishedAt } =
    runRowFromDb(row);
  return { status, errorCode, errorMessage, startedAt, finishedAt };
}

export const SHARED_RUN_NOT_SHAREABLE = "not_shareable";
export const SHARED_RUN_FAILED = "shared_run_failed";

export type SharedRunRefusal = DataProgramRunOutcome &
  Pick<DataProgramRunRow, "durationMs">;

export async function getLatestSharedRunRefusal(
  programId: string,
  startedSinceMs: number,
): Promise<SharedRunRefusal | null> {
  await ensureDataProgramTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT status, error_code, error_message, started_at, finished_at,
        duration_ms
      FROM data_program_runs
      WHERE program_id = ? AND error_code IN (?, ?)
        AND started_at >= ?
      ORDER BY started_at DESC
      LIMIT 1`,
    args: [
      programId,
      SHARED_RUN_NOT_SHAREABLE,
      SHARED_RUN_FAILED,
      startedSinceMs,
    ],
  });
  const row = rows[0] as Record<string, unknown> | undefined;
  if (!row) return null;
  const { status, errorCode, errorMessage, startedAt, finishedAt, durationMs } =
    runRowFromDb(row);
  return {
    status,
    errorCode,
    errorMessage,
    startedAt,
    finishedAt,
    durationMs,
  };
}

export async function getActiveRun(
  programId: string,
  paramsHash: string,
): Promise<DataProgramRunRow | null> {
  await ensureDataProgramTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT * FROM data_program_runs
      WHERE program_id = ? AND params_hash = ? AND status IN ('queued', 'running')
      ORDER BY started_at DESC
      LIMIT 1`,
    args: [programId, paramsHash],
  });
  const row = rows[0] as Record<string, unknown> | undefined;
  return row ? runRowFromDb(row) : null;
}

export async function pruneDataProgramRuns(
  programId: string,
  paramsHash: string,
  keep = DEFAULT_RUN_KEEP,
): Promise<void> {
  await ensureDataProgramTables();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT id FROM data_program_runs
      WHERE program_id = ? AND params_hash = ?
      ORDER BY COALESCE(finished_at, started_at) DESC`,
    args: [programId, paramsHash],
  });
  const staleIds = (rows as Array<{ id: string }>).slice(keep).map((r) => r.id);
  if (staleIds.length === 0) return;

  for (const id of staleIds) {
    await client.execute({
      sql: `DELETE FROM data_program_runs WHERE id = ?`,
      args: [id],
    });
  }
}
