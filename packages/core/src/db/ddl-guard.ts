function stringifyValue(value: unknown): string {
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  )
    return String(value);
  return value == null ? "" : (JSON.stringify(value) ?? "");
}

import { withoutWriteObservation } from "../action-frame.js";
import {
  getDbExec,
  isProductionServerlessFunctionRuntime,
  type DbExec,
  type DbExecStatement,
} from "./client.js";
import {
  appMigratesAtRelease,
  releaseOwnedSchemaRuntime,
  schemaEnsureSkipRequested,
} from "./migration-policy.js";
import {
  isHostedFunctionInvocationRuntime,
  isMigrationExecutingRuntime,
  isMigrationAuthorizedRuntime,
  withMigrationExecutionRuntime,
} from "./migration-runtime.js";
import { retainRequestDbPoolScope } from "./request-pool-context.js";
import { dbClientGeneration } from "./runtime-facts.js";
import { DEFAULT_DB_SCHEMA, isValidDbSchemaName } from "./schema-name.js";

const PLAIN_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

const PROBE_DIAGNOSTIC_CODES = new Set([
  "08000",
  "08001",
  "08003",
  "08004",
  "08006",
  "08007",
  "08P01",
  "28000",
  "28P01",
  "42501",
  "53300",
  "57P03",
  "ECONNREFUSED",
  "ECONNRESET",
  "CONNECT_TIMEOUT",
  "DB_CONNECT_COOLDOWN",
  "ETIMEDOUT",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "EAI_AGAIN",
  "ENOTFOUND",
]);

function probeDiagnosticCode(error: unknown): string | undefined {
  const pending: unknown[] = [error];
  const seen = new Set<object>();
  const property = (value: object, key: "code" | "cause" | "sourceError") => {
    try {
      return (value as Record<string, unknown>)[key];
      // coercion-ok: unreadable error properties mean an unknown diagnostic, not a successful probe.
    } catch {
      return undefined;
    }
  };
  while (pending.length > 0 && seen.size < 8) {
    const current = pending.shift();
    if (typeof current !== "object" || current === null || seen.has(current))
      continue;
    seen.add(current);
    const code = property(current, "code");
    if (typeof code === "string" && PROBE_DIAGNOSTIC_CODES.has(code))
      return code;
    pending.push(property(current, "cause"), property(current, "sourceError"));
  }
  return undefined;
}

function schemaEnsureDisabled(): boolean {
  if (isMigrationExecutingRuntime() || isMigrationAuthorizedRuntime())
    return false;
  if (releaseOwnedSchemaRuntime() !== null) return true;
  return schemaEnsureSkipRequested();
}

// The ensure* helpers run their DDL through here. It is idempotent setup the
// first action to need it happens to run, so it never counts as that action's
// write.
async function withLegacyServerlessSchemaDdl<T>(
  run: () => Promise<T>,
): Promise<T> {
  const exempt = () => withoutWriteObservation(run);
  if (
    !isMigrationExecutingRuntime() &&
    !appMigratesAtRelease() &&
    (isHostedFunctionInvocationRuntime() ||
      isProductionServerlessFunctionRuntime())
  ) {
    return withMigrationExecutionRuntime(exempt);
  }
  return exempt();
}

type SchemaSnapshot = {
  tables: Set<string>;
  columns: Set<string>;
  indexes: Set<string>;
};

const injectedSnapshots = new WeakMap<DbExec, Promise<SchemaSnapshot | null>>();
let globalSnapshot: Promise<SchemaSnapshot | null> | undefined;
let globalSnapshotGeneration: number | undefined;

export function invalidateSchemaSnapshot(injectedClient?: DbExec): void {
  globalSnapshot = undefined;
  if (injectedClient) injectedSnapshots.delete(injectedClient);
}

export function __resetSchemaSnapshotForTests(): void {
  globalSnapshot = undefined;
}

async function loadSchemaSnapshot(
  client: DbExec,
): Promise<SchemaSnapshot | null> {
  try {
    const [columnRows, indexRows] = await Promise.all([
      client.execute(
        `SELECT table_schema, table_name, column_name
         FROM information_schema.columns
         WHERE table_schema NOT IN ('information_schema', 'drizzle')
           AND table_schema NOT LIKE 'pg\\_%' ESCAPE '\\'`,
      ),
      client.execute(
        `SELECT indexes.schemaname, indexes.indexname
         FROM pg_indexes AS indexes
         JOIN pg_class AS index_class ON index_class.relname = indexes.indexname
         JOIN pg_namespace AS index_namespace
           ON index_namespace.oid = index_class.relnamespace
          AND index_namespace.nspname = indexes.schemaname
         JOIN pg_index AS index_state ON index_state.indexrelid = index_class.oid
         WHERE indexes.schemaname NOT IN ('information_schema', 'drizzle')
           AND indexes.schemaname NOT LIKE 'pg\\_%' ESCAPE '\\'
           AND index_state.indisvalid
           AND index_state.indisready`,
      ),
    ]);
    const columnData = columnRows.rows as Record<string, unknown>[];
    const indexData = indexRows.rows as Record<string, unknown>[];
    if (columnData.length > 0 && !("table_name" in columnData[0])) return null;
    if (indexData.length > 0 && !("indexname" in indexData[0])) return null;

    const tables = new Set<string>();
    const columns = new Set<string>();
    for (const row of columnData) {
      const schema = (
        stringifyValue(row.table_schema ?? "") || DEFAULT_DB_SCHEMA
      ).toLowerCase();
      const table = stringifyValue(row.table_name ?? "").toLowerCase();
      const column = stringifyValue(row.column_name ?? "").toLowerCase();
      if (!table) continue;
      tables.add(`${schema}.${table}`);
      if (column) columns.add(`${schema}.${table}.${column}`);
    }
    const indexes = new Set<string>();
    for (const row of indexData) {
      const schema = (
        stringifyValue(row.schemaname ?? "") || DEFAULT_DB_SCHEMA
      ).toLowerCase();
      const name = stringifyValue(row.indexname ?? "").toLowerCase();
      if (name) indexes.add(`${schema}.${name}`);
    }
    return { tables, columns, indexes };
  } catch {
    warnOnce(
      "introspection-unavailable",
      "[db] batched schema introspection unavailable; falling back to one probe " +
        "per table/column/index (slower cold starts, same behaviour)",
    );
    return null;
  }
}

const warnedOnce = new Set<string>();

function warnOnce(key: string, message: string): void {
  if (warnedOnce.has(key)) return;
  warnedOnce.add(key);
  console.warn(message);
}

function schemaSnapshot(client: DbExec, injected: boolean) {
  if (injected) {
    let pending = injectedSnapshots.get(client);
    if (!pending) {
      pending = retainRequestDbPoolScope(loadSchemaSnapshot(client));
      injectedSnapshots.set(client, pending);
    }
    return pending;
  }
  // The snapshot describes one database; closing the clients may reconnect
  // this process to another.
  const generation = dbClientGeneration();
  if (globalSnapshotGeneration !== generation) {
    globalSnapshot = undefined;
    globalSnapshotGeneration = generation;
  }
  if (!globalSnapshot) {
    globalSnapshot = retainRequestDbPoolScope(loadSchemaSnapshot(client));
  }
  return globalSnapshot;
}

async function snapshotHas(
  kind: "table" | "column" | "index",
  key: string,
  client: DbExec,
  injected: boolean,
): Promise<boolean | undefined> {
  const snapshot = await schemaSnapshot(client, injected);
  if (!snapshot) return undefined;
  const set =
    kind === "table"
      ? snapshot.tables
      : kind === "column"
        ? snapshot.columns
        : snapshot.indexes;
  return set.has(key.toLowerCase());
}

export async function pgTableExists(
  table: string,
  injectedClient?: DbExec,
  schema: string = DEFAULT_DB_SCHEMA,
): Promise<boolean | undefined> {
  if (!PLAIN_IDENTIFIER.test(table) || !isValidDbSchemaName(schema)) {
    return false;
  }
  if (schemaEnsureDisabled()) return true;
  const client = injectedClient ?? getDbExec();
  const cached = await snapshotHas(
    "table",
    `${schema}.${table}`,
    client,
    !!injectedClient,
  );
  if (cached !== undefined) return cached;
  try {
    const { rows } = await client.execute({
      sql: `SELECT 1 FROM information_schema.tables
            WHERE table_schema = ? AND table_name = ? LIMIT 1`,
      args: [schema, table],
    });
    return rows.length > 0;
  } catch (err) {
    const code = probeDiagnosticCode(err) ?? "unknown";
    warnOnce(
      `probe-unreadable:${schema}.${table}:${code}`,
      `[db] schema probe unreadable for table "${schema}.${table}" (code: ${code})`,
    );
    // coercion-ok: undefined is a typed unreadable state; callers throw rather
    // than issuing DDL against an unverified schema.
    // A failed probe is not evidence that the table is absent. Let the caller
    // fail loudly rather than issuing DDL against a database it cannot read.
    return undefined;
  }
}

export async function pgColumnExists(
  table: string,
  column: string,
  injectedClient?: DbExec,
  schema: string = DEFAULT_DB_SCHEMA,
): Promise<boolean | undefined> {
  if (
    !PLAIN_IDENTIFIER.test(table) ||
    !PLAIN_IDENTIFIER.test(column) ||
    !isValidDbSchemaName(schema)
  ) {
    return false;
  }
  if (schemaEnsureDisabled()) return true;
  const client = injectedClient ?? getDbExec();
  const cached = await snapshotHas(
    "column",
    `${schema}.${table}.${column}`,
    client,
    !!injectedClient,
  );
  if (cached !== undefined) return cached;
  try {
    const { rows } = await client.execute({
      sql: `SELECT 1 FROM information_schema.columns
            WHERE table_schema = ? AND table_name = ? AND column_name = ?
            LIMIT 1`,
      args: [schema, table, column],
    });
    return rows.length > 0;
  } catch {
    // coercion-ok: undefined distinguishes an unreadable schema probe from an
    // absent column, and ensureSchemaObject fails closed on it.
    return undefined;
  }
}

export async function pgIndexExists(
  indexName: string,
  injectedClient?: DbExec,
  schema: string = DEFAULT_DB_SCHEMA,
): Promise<boolean | undefined> {
  if (!PLAIN_IDENTIFIER.test(indexName) || !isValidDbSchemaName(schema)) {
    return false;
  }
  if (schemaEnsureDisabled()) return true;
  const client = injectedClient ?? getDbExec();
  const cached = await snapshotHas(
    "index",
    `${schema}.${indexName}`,
    client,
    !!injectedClient,
  );
  if (cached !== undefined) return cached;
  try {
    const { rows } = await client.execute({
      sql: `SELECT 1
            FROM pg_indexes AS indexes
            JOIN pg_class AS index_class
              ON index_class.relname = indexes.indexname
            JOIN pg_namespace AS index_namespace
              ON index_namespace.oid = index_class.relnamespace
             AND index_namespace.nspname = indexes.schemaname
            JOIN pg_index AS index_state
              ON index_state.indexrelid = index_class.oid
            WHERE indexes.schemaname = ?
              AND indexes.indexname = ?
              AND index_state.indisvalid
              AND index_state.indisready
            LIMIT 1`,
      args: [schema, indexName],
    });
    return rows.length > 0;
  } catch {
    // coercion-ok: undefined distinguishes an unreadable schema probe from an
    // absent index, and ensureSchemaObject fails closed on it.
    return undefined;
  }
}

export async function ensureSchemaObject(options: {
  probe: () => Promise<boolean | undefined>;
  ddl: string;
  label: string;
  lockTimeout?: string;
  timeoutMs?: number;
  injectedClient?: DbExec;
  lockRetries?: number;
  lockRetryDelayMs?: number;
}): Promise<boolean> {
  const { probe, ddl, label, lockTimeout, timeoutMs, injectedClient } = options;
  const lockRetries = options.lockRetries ?? 3;
  const lockRetryDelayMs = options.lockRetryDelayMs ?? 250;
  const initiallyExists = await probe();
  if (initiallyExists === true) return false;
  if (initiallyExists === undefined) {
    throw new Error(
      `ensureSchemaObject: could not probe required schema "${label}"; refusing to issue DDL`,
    );
  }
  let ran = false;
  for (let attempt = 0; attempt <= lockRetries && !ran; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) =>
        setTimeout(resolve, lockRetryDelayMs * 2 ** (attempt - 1)),
      );
      const appeared = await probe();
      if (appeared === true) {
        invalidateSchemaSnapshot(injectedClient);
        return true;
      }
    }
    ran = await withLegacyServerlessSchemaDdl(() =>
      runGuardedDdl(ddl, {
        ...(lockTimeout !== undefined && { lockTimeout }),
        ...(timeoutMs !== undefined && { timeoutMs }),
        ...(injectedClient !== undefined && { injectedClient }),
      }),
    );
  }
  invalidateSchemaSnapshot(injectedClient);
  if (ran) return true;
  const existsAfterTimeout = await probe();
  if (existsAfterTimeout === true) return true;
  if (existsAfterTimeout === undefined) {
    throw new Error(
      `ensureSchemaObject: could not re-probe required schema "${label}" after a lock-timed-out DDL`,
    );
  }
  throw new Error(
    `ensureSchemaObject: required schema "${label}" is still missing after a ` +
      `lock-timed-out DDL; refusing to memoize init success. The next call will retry.`,
  );
}

export class ForeignTableSchemaError extends Error {
  readonly table: string;
  readonly missingColumns: readonly string[];

  constructor(table: string, missingColumns: readonly string[]) {
    super(
      `ensureTableExists: table "${table}" already exists but lacks required ` +
        `column(s) ${missingColumns.map((c) => `"${c}"`).join(", ")}. It looks ` +
        `like a table the framework does not own that shares its name; refusing ` +
        `to alter it. Rename or drop that table, or move it to another schema.`,
    );
    this.name = "ForeignTableSchemaError";
    this.table = table;
    this.missingColumns = missingColumns;
  }
}

/**
 * Columns an existing copy of this table must already have: those declared
 * NOT NULL without a default, or as a primary key. Schema changes are additive
 * (new columns are nullable or defaulted), so every framework table that ever
 * shipped has them, and a table missing one was not created by this DDL.
 */
export function requiredColumnsOf(createSql: string): string[] {
  const open = createSql.indexOf("(");
  const close = createSql.lastIndexOf(")");
  if (open < 0 || close <= open) return [];
  const parts: string[] = [];
  let depth = 0;
  let start = open + 1;
  for (let i = start; i < close; i++) {
    const ch = createSql[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === "," && depth === 0) {
      parts.push(createSql.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(createSql.slice(start, close));
  const required: string[] = [];
  for (const raw of parts) {
    const def = raw.trim();
    const match = /^"?([A-Za-z_][A-Za-z0-9_]*)"?\s+\S/.exec(def);
    if (!match) continue;
    const name = match[1];
    if (!name) continue;
    if (
      /^(primary|unique|constraint|foreign|check|exclude|like)$/i.test(name)
    ) {
      continue;
    }
    if (/\bdefault\b|\bgenerated\b/i.test(def)) continue;
    if (/\bnot\s+null\b|\bprimary\s+key\b/i.test(def)) {
      required.push(name.toLowerCase());
    }
  }
  return required;
}

async function assertExistingTableMatches(
  table: string,
  createSql: string,
  injectedClient?: DbExec,
  schema: string = DEFAULT_DB_SCHEMA,
): Promise<void> {
  const missing: string[] = [];
  for (const column of requiredColumnsOf(createSql)) {
    if (
      (await pgColumnExists(table, column, injectedClient, schema)) === false
    ) {
      missing.push(column);
    }
  }
  if (missing.length > 0) throw new ForeignTableSchemaError(table, missing);
}

export async function ensureTableExists(
  table: string,
  createSql: string,
  options: {
    lockTimeout?: string;
    injectedClient?: DbExec;
    schema?: string;
  } = {},
): Promise<boolean> {
  const schema = options.schema ?? DEFAULT_DB_SCHEMA;
  return ensureSchemaObject({
    probe: async () => {
      const exists = await pgTableExists(table, options.injectedClient, schema);
      if (exists === true) {
        await assertExistingTableMatches(
          table,
          createSql,
          options.injectedClient,
          schema,
        );
      }
      return exists;
    },
    ddl: createSql,
    label:
      schema !== DEFAULT_DB_SCHEMA
        ? `table ${schema}.${table}`
        : `table ${table}`,
    lockTimeout: options.lockTimeout,
    injectedClient: options.injectedClient,
  });
}

export async function ensureColumnExists(
  table: string,
  column: string,
  addColumnSql: string,
  options: {
    lockTimeout?: string;
    injectedClient?: DbExec;
    schema?: string;
  } = {},
): Promise<boolean> {
  const schema = options.schema ?? DEFAULT_DB_SCHEMA;
  return ensureSchemaObject({
    probe: () => pgColumnExists(table, column, options.injectedClient, schema),
    ddl: addColumnSql,
    label:
      schema !== DEFAULT_DB_SCHEMA
        ? `column ${schema}.${table}.${column}`
        : `column ${table}.${column}`,
    lockTimeout: options.lockTimeout,
    injectedClient: options.injectedClient,
  });
}

async function dropInvalidIndex(
  indexName: string,
  client: DbExec,
  schema: string = DEFAULT_DB_SCHEMA,
): Promise<void> {
  if (!PLAIN_IDENTIFIER.test(indexName) || !isValidDbSchemaName(schema)) return;
  const { rows } = await client.execute({
    sql: `SELECT 1
          FROM pg_class AS index_class
          JOIN pg_namespace AS index_namespace
            ON index_namespace.oid = index_class.relnamespace
           AND index_namespace.nspname = ?
          JOIN pg_index AS index_state
            ON index_state.indexrelid = index_class.oid
          WHERE index_class.relname = ?
            AND NOT index_state.indisvalid
          LIMIT 1`,
    args: [schema, indexName],
  });
  if (rows.length === 0) return;
  const qualifiedIndex =
    schema !== DEFAULT_DB_SCHEMA
      ? `"${schema}"."${indexName}"`
      : `"${indexName}"`;
  console.warn(
    `[db] dropping INVALID index ${qualifiedIndex} so it can be rebuilt; ` +
      `a previous CREATE INDEX left it unusable.`,
  );
  // raw-sql-ok: schema validated by isValidDbSchemaName and indexName by PLAIN_IDENTIFIER
  await client.execute(`DROP INDEX IF EXISTS ${qualifiedIndex}`);
  invalidateSchemaSnapshot(client);
}

export async function ensureIndexExists(
  indexName: string,
  createIndexSql: string,
  options: {
    lockTimeout?: string;
    timeoutMs?: number;
    injectedClient?: DbExec;
    schema?: string;
  } = {},
): Promise<boolean> {
  const schema = options.schema ?? DEFAULT_DB_SCHEMA;
  if (!schemaEnsureDisabled()) {
    const client = options.injectedClient ?? getDbExec();
    await withLegacyServerlessSchemaDdl(() =>
      dropInvalidIndex(indexName, client, schema),
    );
  }
  return ensureSchemaObject({
    probe: () => pgIndexExists(indexName, options.injectedClient, schema),
    ddl: createIndexSql,
    label:
      schema !== DEFAULT_DB_SCHEMA
        ? `index ${schema}.${indexName}`
        : `index ${indexName}`,
    lockTimeout: options.lockTimeout,
    timeoutMs: options.timeoutMs,
    injectedClient: options.injectedClient,
  });
}

/**
 * Ensure an additive Postgres index with `CREATE INDEX CONCURRENTLY`.
 *
 * This is deliberately separate from `ensureIndexExists`: the normal helper
 * wraps DDL in a transaction so it can scope `lock_timeout`, but PostgreSQL
 * forbids `CREATE INDEX CONCURRENTLY` inside a transaction. The caller must
 * supply the concurrent form of the statement; direct execution keeps the
 * build outside a transaction and avoids blocking writes on a large table.
 */
export async function ensureIndexExistsConcurrently(
  indexName: string,
  createIndexSql: string,
  options: {
    injectedClient?: DbExec;
    schema?: string;
  } = {},
): Promise<boolean> {
  if (schemaEnsureDisabled()) return false;
  const schema = options.schema ?? DEFAULT_DB_SCHEMA;
  const client = options.injectedClient ?? getDbExec();
  const initiallyExists = await pgIndexExists(indexName, client, schema);
  if (initiallyExists === true) return false;
  if (initiallyExists === undefined) {
    throw new Error(
      `ensureIndexExistsConcurrently: could not probe required index "${indexName}"; refusing to issue DDL`,
    );
  }

  await withLegacyServerlessSchemaDdl(() =>
    dropInvalidIndex(indexName, client, schema),
  );

  await withLegacyServerlessSchemaDdl(() => client.execute(createIndexSql));
  invalidateSchemaSnapshot(client);
  const existsAfterCreate = await pgIndexExists(indexName, client, schema);
  if (existsAfterCreate !== true) {
    throw new Error(
      `ensureIndexExistsConcurrently: index "${indexName}" is still missing after CREATE INDEX CONCURRENTLY`,
    );
  }
  return true;
}

export function isLockTimeoutError(err: unknown): boolean {
  const anyErr = err as { code?: unknown; message?: unknown } | null;
  if (anyErr?.code === "55P03") return true;
  const msg = stringifyValue(anyErr?.message ?? anyErr ?? "");
  return /lock[_ ]?timeout|canceling statement due to lock timeout/i.test(msg);
}

export async function runGuardedDdl(
  ddl: string,
  options: {
    lockTimeout?: string;
    idleInTransactionTimeout?: string;
    /** Per-statement budget for the DDL itself, in place of the default. */
    timeoutMs?: number;
    injectedClient?: DbExec;
  } = {},
): Promise<boolean> {
  const client = options.injectedClient ?? getDbExec();

  const lockTimeout = options.lockTimeout ?? "3s";
  const idleInTransactionTimeout = options.idleInTransactionTimeout ?? "30s";
  const statement: DbExecStatement =
    options.timeoutMs === undefined
      ? ddl
      : { sql: ddl, timeoutMs: options.timeoutMs };
  try {
    if (typeof client.transaction === "function") {
      await client.transaction(async (tx) => {
        await tx.execute(`SET LOCAL lock_timeout = '${lockTimeout}'`);
        await tx.execute(
          `SET LOCAL idle_in_transaction_session_timeout = '${idleInTransactionTimeout}'`,
        );
        await tx.execute(statement);
      });
    } else {
      try {
        await client.execute(`SET lock_timeout = '${lockTimeout}'`);
        await client.execute(statement);
      } finally {
        await client.execute(`RESET lock_timeout`).catch(() => {});
      }
    }
    return true;
  } catch (err) {
    if (isLockTimeoutError(err)) {
      return false;
    }
    throw err;
  }
}
