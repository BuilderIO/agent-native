import {
  createDbExec,
  getDbExec,
  getMigrationDatabaseUrl,
  HostedRuntimeLocalDatabaseError,
  isPgliteUrl,
  retryOnDdlRace,
  type DbExec,
} from "./client.js";
import {
  assertNoUnmigratedPublicTables,
  ensureAppSchema,
} from "./ensure-app-schema.js";
import { releaseOwnedSchemaRuntime } from "./migration-policy.js";
import {
  isMigrationAuthorizedRuntime,
  withMigrationExecutionRuntime,
} from "./migration-runtime.js";
import {
  assertValidDbSchemaName,
  DEFAULT_DB_SCHEMA,
  quoteQualifiedTable,
} from "./schema-name.js";
import { markServerRuntimeStarted } from "./server-runtime.js";

// Core plugins must serialize boot-time DDL for each database. The same
// database can be reached through multiple Vite module runners, so keep this
// registry on globalThis rather than in module scope.
type MigrationLockRegistry = Map<string, Promise<void>>;

const migrationGlobal = globalThis as typeof globalThis & {
  __agentNativeMigrationLocks?: MigrationLockRegistry;
};
const migrationLocks = (migrationGlobal.__agentNativeMigrationLocks ??= new Map<
  string,
  Promise<void>
>());

// A PGlite process lock owns the persistent directory before this in-process
// mutex serializes the shared client's boot-time DDL. Postgres needs the same
// in-process mutex because Vite can start multiple migration runners against
// one database before any bookkeeping table exists.
async function withMigrationLock<T>(
  url: string,
  run: () => Promise<T>,
): Promise<T> {
  const previous = migrationLocks.get(url) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const queued = previous.then(() => current);
  migrationLocks.set(url, queued);

  await previous;
  try {
    return await run();
  } finally {
    release();
    if (migrationLocks.get(url) === queued) {
      migrationLocks.delete(url);
    }
  }
}
let migrationExecPromise: Promise<DbExec> | null = null;
let migrationExecRefCount = 0;

async function acquireMigrationExec(): Promise<DbExec> {
  if (!migrationExecPromise) {
    const opened = createDbExec({ url: getMigrationDatabaseUrl() });
    migrationExecPromise = opened;
    opened.catch(() => {
      if (migrationExecPromise === opened) {
        migrationExecPromise = null;
        migrationExecRefCount = 0;
      }
    });
  }
  migrationExecRefCount++;
  return migrationExecPromise;
}

async function releaseMigrationExec(): Promise<void> {
  migrationExecRefCount--;
  if (migrationExecRefCount > 0) return;
  const execPromise = migrationExecPromise;
  migrationExecPromise = null;
  migrationExecRefCount = 0;
  if (!execPromise) return;
  const migrationUrl = getMigrationDatabaseUrl();
  if (!migrationUrl || isPgliteUrl(migrationUrl)) return;
  try {
    const exec = await execPromise;
    await exec.close?.();
  } catch (err) {
    console.warn("[db] Migration connection cleanup failed:", err);
  }
}

type NitroPluginDef = (nitroApp: any) => void | Promise<void>;

export function isDuplicateColumnError(err: unknown): boolean {
  const msg = (err as Error | undefined)?.message ?? "";
  return /column .* already exists/i.test(msg) || /duplicate_object/i.test(msg);
}

/** True when the connected Postgres role cannot apply the migration. */
export function isPermissionError(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | undefined;
  if (e?.code === "42501") return true;
  const msg = e?.message ?? "";
  return (
    /must be owner of/i.test(msg) ||
    /permission denied/i.test(msg) ||
    /insufficient privilege/i.test(msg)
  );
}

function isMissingRelationError(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | undefined;
  return (
    e?.code === "42P01" ||
    e?.code === "3F000" ||
    /relation .* does not exist/i.test(e?.message ?? "") ||
    /schema .* does not exist/i.test(e?.message ?? "")
  );
}

export function splitSqlStatements(sql: string): string[] {
  const out: string[] = [];
  let buf = "";
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (ch === "-" && next === "-") {
      while (i < sql.length && sql[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      const start = i;
      let depth = 1;
      i += 2;
      while (i < sql.length && depth > 0) {
        if (sql.startsWith("/*", i)) {
          depth++;
          i += 2;
        } else if (sql.startsWith("*/", i)) {
          depth--;
          i += 2;
        } else i++;
      }
      if (depth) throw new Error("Unterminated SQL block comment");
      buf += sql.slice(start, i);
      continue;
    }
    if (ch === "'" || ch === '"') {
      const start = i++;
      const escaped =
        ch === "'" &&
        /[eE]/.test(sql[start - 1] ?? "") &&
        !/[\w$\u0080-\uFFFF]/.test(sql[start - 2] ?? "");
      let closed = false;
      while (i < sql.length) {
        if (escaped && sql[i] === "\\") {
          i += 2;
          continue;
        }
        if (sql[i] === ch) {
          if (sql[i + 1] === ch) {
            i += 2;
            continue;
          }
          i++;
          closed = true;
          break;
        }
        i++;
      }
      if (!closed) throw new Error("Unterminated SQL quoted value");
      buf += sql.slice(start, i);
      continue;
    }
    if (ch === "$" && !/[\w$\u0080-\uFFFF]/.test(sql[i - 1] ?? "")) {
      const tag =
        /^\$(?:[A-Za-z_\u0080-\uFFFF][A-Za-z_0-9\u0080-\uFFFF]*)?\$/.exec(
          sql.slice(i),
        )?.[0];
      if (tag) {
        const end = sql.indexOf(tag, i + tag.length);
        if (end < 0) throw new Error("Unterminated SQL dollar quote");
        buf += sql.slice(i, end + tag.length);
        i = end + tag.length;
        continue;
      }
    }
    if (ch === ";") {
      const trimmed = buf.trim();
      if (trimmed) out.push(trimmed);
      buf = "";
      i++;
      continue;
    }
    buf += ch;
    i++;
  }
  const tail = buf.trim();
  if (tail) out.push(tail);
  return out;
}

const CREATE_TABLE_RE =
  /\bCREATE\s+(?:UNLOGGED\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"?([A-Za-z_][A-Za-z0-9_]*)"?\.)?"?([A-Za-z_][A-Za-z0-9_]*)"?/i;

function extractCreatedTableNames(
  migrations: readonly MigrationEntry[],
  targetSchema: string,
): string[] {
  const tables = new Set<string>();
  for (const migration of migrations) {
    const raw = resolveMigrationSql(migration.sql);
    if (!raw) continue;
    for (const stmt of splitSqlStatements(raw)) {
      const match = CREATE_TABLE_RE.exec(stmt);
      if (!match) continue;
      const schemaPrefix = match[1];
      const tableName = match[2];
      if (!tableName) continue;
      if (!schemaPrefix || schemaPrefix === targetSchema) {
        tables.add(tableName);
      }
    }
  }
  return Array.from(tables);
}

export interface RunMigrationsOptions {
  runInServerlessRequest?: boolean;
  table: string;
  schema?: string;
}

export type MigrationSql = string | { postgres?: string };

export const MIGRATION_DEFERRED = Symbol("migration-deferred");

export function deferMigration(): typeof MIGRATION_DEFERRED {
  return MIGRATION_DEFERRED;
}

export type MigrationRunResult = void | typeof MIGRATION_DEFERRED;

export interface MigrationEntry {
  version: number;
  sql: MigrationSql;
  name?: string;
  run?: (exec: DbExec) => Promise<MigrationRunResult>;
  /**
   * Set when `run` makes or changes tables, so it runs on the migration
   * connection as SQL does. Otherwise a migration that only runs code uses the
   * app's own connection, which may be pooled or a role that can't.
   */
  changesSchema?: boolean;
}

export type MigrationSource =
  | Array<MigrationEntry>
  | (() => Array<MigrationEntry> | Promise<Array<MigrationEntry>>);

function resolveMigrationSql(sql: MigrationSql): string | null {
  if (typeof sql === "string") return sql;
  return sql.postgres ?? null;
}

/**
 * A long-running server of an app that migrates at release never applies a
 * pending migration: it fails boot when the release has not applied one that
 * changes schema. A pending data migration is the release's to run, so it only
 * notes it.
 */
export class ReleaseSchemaNotAppliedError extends Error {
  readonly table: string;
  readonly pending: readonly string[];

  constructor(table: string, pending: readonly string[]) {
    super(
      `"${table}" has ${pending.length} schema migration(s) the release step has not applied: ` +
        `${pending.join(", ")}. This server's schema is owned by the release step ` +
        "(AGENT_NATIVE_RELEASE_MIGRATIONS), so it will not create it; deploy the " +
        "release that applies these first.",
    );
    this.name = "ReleaseSchemaNotAppliedError";
    this.table = table;
    this.pending = pending;
  }
}

// Only these leave the schema alone. Anything else, a `DO` block included, may
// change it.
const DATA_ONLY_STATEMENT = /^\s*(?:INSERT|UPDATE|DELETE|SELECT|WITH)\b/i;

function changesSchema(migration: MigrationEntry): boolean {
  if (migration.changesSchema === true) return true;
  const raw = resolveMigrationSql(migration.sql);
  return (
    raw !== null &&
    !splitSqlStatements(raw).every((statement) =>
      DATA_ONLY_STATEMENT.test(statement),
    )
  );
}

function migrationLabel(migration: MigrationEntry): string {
  return migration.name
    ? `"${migration.name}" (v${migration.version})`
    : `v${migration.version}`;
}

export {
  withMigrationExecutionRuntime,
  withMigrationRuntime,
} from "./migration-runtime.js";

function validateMigrationNames(
  migrations: Array<MigrationEntry>,
  table: string,
): void {
  const seenNames = new Set<string>();
  for (const migration of migrations) {
    if (!migration.name) continue;
    if (seenNames.has(migration.name)) {
      throw new Error(
        `runMigrations: duplicate migration name "${migration.name}" in the migration list for table "${table}". ` +
          "Migration names must be unique - pick a different stable slug.",
      );
    }
    seenNames.add(migration.name);
  }
}

export function runMigrations(
  migrationSource: MigrationSource,
  options: RunMigrationsOptions,
): NitroPluginDef {
  const table = options?.table;
  if (
    !table ||
    typeof table !== "string" ||
    !/^[A-Za-z_][A-Za-z0-9_]*$/.test(table)
  ) {
    throw new Error(
      "runMigrations: `table` option is required and must be a valid SQL identifier.",
    );
  }
  if (Array.isArray(migrationSource)) {
    validateMigrationNames(migrationSource, table);
    if (migrationSource.length === 0) return async () => {};
  }

  const validSchema = options.schema
    ? assertValidDbSchemaName(options.schema)
    : DEFAULT_DB_SCHEMA;
  const namedTable = `${table}_named`;
  const qualifiedTable =
    validSchema !== DEFAULT_DB_SCHEMA
      ? quoteQualifiedTable(validSchema, table)
      : table;
  const qualifiedNamedTable =
    validSchema !== DEFAULT_DB_SCHEMA
      ? quoteQualifiedTable(validSchema, namedTable)
      : namedTable;
  const releaseOwned = () =>
    options.runInServerlessRequest === true || isMigrationAuthorizedRuntime()
      ? null
      : releaseOwnedSchemaRuntime();
  const migrate = async (verifyOnly: boolean) => {
    try {
      const migrations =
        typeof migrationSource === "function"
          ? await migrationSource()
          : migrationSource;
      if (!Array.isArray(migrations)) {
        throw new Error(
          "runMigrations: a lazy migration source must return an array of migration entries",
        );
      }
      if (typeof migrationSource === "function") {
        validateMigrationNames(migrations, table);
      }
      if (migrations.length === 0) return;

      // Steps run in array order, so an array declared newest-first applies the newest step first and
      // lets an older one run last - content-app's property-type CHECK was re-narrowed exactly that way
      // after its widenings. Order every store by version, keeping declaration order for equal
      // versions (Array.prototype.sort is stable), so the result never depends on how a file is laid out.
      const orderedMigrations = [...migrations].sort(
        (a, b) => a.version - b.version,
      );

      let current = -1;
      let namedRowsMissing = false;
      const hasNamedMigrations = orderedMigrations.some(
        (migration) => migration.name,
      );
      let appliedNames = new Set<string>();

      try {
        // raw-sql-ok: qualifiedTable passed assertValidDbSchemaName + plain identifier check
        const { rows } = await getDbExec().execute(
          `SELECT MAX(version) as v FROM ${qualifiedTable}`,
        );
        current = (rows[0]?.v as number) ?? 0;
      } catch (err) {
        if (!isMissingRelationError(err)) throw err;
      }
      if (hasNamedMigrations) {
        try {
          // raw-sql-ok: qualifiedNamedTable passed assertValidDbSchemaName + plain identifier check
          const { rows } = await getDbExec().execute(
            `SELECT name FROM ${qualifiedNamedTable} LIMIT 10000`,
          );
          appliedNames = new Set(rows.map((row) => String(row.name)));
        } catch (err) {
          if (!isMissingRelationError(err)) throw err;
          namedRowsMissing = true;
        }
      }

      const pendingFast = orderedMigrations.filter((migration) =>
        migration.name
          ? !appliedNames.has(migration.name)
          : migration.version > current,
      );
      if (pendingFast.length === 0) return;
      if (verifyOnly) {
        const schemaPending = pendingFast.filter(changesSchema);
        if (schemaPending.length > 0) {
          throw new ReleaseSchemaNotAppliedError(
            table,
            schemaPending.map(migrationLabel),
          );
        }
        console.info(
          `[migrations] Leaving ${pendingFast.length} pending "${table}" data migration(s) to the release step`,
        );
        return;
      }

      const runOnlyPending =
        current >= 0 &&
        !namedRowsMissing &&
        pendingFast.every(
          (migration) =>
            resolveMigrationSql(migration.sql) === null &&
            migration.changesSchema !== true,
        );
      const exec = runOnlyPending ? getDbExec() : await acquireMigrationExec();

      try {
        if (!runOnlyPending) {
          if (validSchema !== DEFAULT_DB_SCHEMA) {
            await ensureAppSchema(exec, validSchema);
            const createdTables = extractCreatedTableNames(
              pendingFast,
              validSchema,
            );
            if (createdTables.length > 0) {
              await assertNoUnmigratedPublicTables(
                exec,
                validSchema,
                createdTables,
              );
            }
          }
          await retryOnDdlRace(() =>
            exec.execute(
              `CREATE TABLE IF NOT EXISTS ${qualifiedTable} (version BIGINT PRIMARY KEY)`,
            ),
          );
          await retryOnDdlRace(() =>
            exec.execute(
              `CREATE TABLE IF NOT EXISTS ${qualifiedNamedTable} (name TEXT PRIMARY KEY, version BIGINT, applied_at TIMESTAMP NOT NULL DEFAULT now())`,
            ),
          );
        }

        if (current === -1 || (hasNamedMigrations && namedRowsMissing)) {
          if (current === -1) {
            const { rows } = await exec.execute(
              `SELECT MAX(version) as v FROM ${qualifiedTable}`,
            );
            current = (rows[0]?.v as number) ?? 0;
          }
          if (hasNamedMigrations && namedRowsMissing) {
            const { rows } = await exec.execute(
              `SELECT name FROM ${qualifiedNamedTable} LIMIT 10000`,
            );
            appliedNames = new Set(rows.map((row) => String(row.name)));
          }
        }

        // raw-sql-ok: qualifiedTable passed assertValidDbSchemaName + plain identifier check
        const insertVersionSql = `INSERT INTO ${qualifiedTable} (version) VALUES (?) ON CONFLICT DO NOTHING`;
        // raw-sql-ok: qualifiedNamedTable passed assertValidDbSchemaName + plain identifier check
        const insertNamedSql = `INSERT INTO ${qualifiedNamedTable} (name, version) VALUES (?, ?) ON CONFLICT DO NOTHING`;
        const pending = runOnlyPending
          ? pendingFast
          : orderedMigrations.filter((migration) =>
              migration.name
                ? !appliedNames.has(migration.name)
                : migration.version > current,
            );

        if (pending.length > 0) {
          console.log(
            `[db] Applying ${pending.length} migration(s) on Postgres...`,
          );
        }

        for (const migration of pending) {
          const raw = resolveMigrationSql(migration.sql);
          const label = migrationLabel(migration);
          const advancesLegacyVersion = migration.version > current;
          const recordSql: Array<{ sql: string; args: unknown[] }> = [];
          if (migration.name) {
            recordSql.push({
              sql: insertNamedSql,
              args: [migration.name, migration.version],
            });
          }
          if (advancesLegacyVersion) {
            recordSql.push({
              sql: insertVersionSql,
              args: [migration.version],
            });
          }

          // Callbacks are idempotent by contract (store-registry retries them
          // the same way), so a concurrent CREATE TABLE losing a pg_type race
          // retries instead of escaping and exiting the server.
          const run = migration.run;
          const runInSchemaTx = validSchema !== DEFAULT_DB_SCHEMA;
          if (runInSchemaTx && typeof exec.transaction !== "function") {
            throw new Error(
              `Cannot apply schema-scoped migrations to "${validSchema}" because the database executor does not support transactions.`,
            );
          }
          const executeScoped = async (
            fn: (scopedExec: DbExec) => Promise<void>,
          ) => {
            if (!runInSchemaTx || typeof exec.transaction !== "function") {
              return fn(exec);
            }
            return exec.transaction(async (tx) => {
              // raw-sql-ok: validSchema passed assertValidDbSchemaName
              await tx.execute(
                `SET LOCAL search_path = "${validSchema}", public, pg_catalog`,
              );
              await fn(tx);
            });
          };
          const runResult = run
            ? await retryOnDdlRace(async () => {
                if (!runInSchemaTx || typeof exec.transaction !== "function") {
                  return run(exec);
                }
                return exec.transaction(async (tx) => {
                  // raw-sql-ok: validSchema passed assertValidDbSchemaName
                  await tx.execute(
                    `SET LOCAL search_path = "${validSchema}", public, pg_catalog`,
                  );
                  return run(tx);
                });
              }).catch((err: unknown) => {
                console.error(
                  `[db] Migration ${label} FAILED:`,
                  (err as Error).message,
                );
                throw err;
              })
            : undefined;
          if (runResult === MIGRATION_DEFERRED) {
            console.info(
              `[db] Deferred migration ${label}; it remains pending for a later boot`,
            );
            continue;
          }

          if (raw == null) {
            for (const statement of recordSql) await exec.execute(statement);
            if (advancesLegacyVersion) current = migration.version;
            if (migration.name) appliedNames.add(migration.name);
            continue;
          }

          const statements = splitSqlStatements(raw);
          const hasConcurrently = statements.some((statement) =>
            /\bCONCURRENTLY\b/i.test(statement),
          );
          let currentStatement = "";
          try {
            if (hasConcurrently || !runInSchemaTx) {
              if (runInSchemaTx) {
                // raw-sql-ok: validSchema passed assertValidDbSchemaName; CONCURRENTLY cannot run inside a transaction
                await exec.execute(
                  `SET search_path TO "${validSchema}", public, pg_catalog`,
                );
              }
              try {
                for (const statement of statements) {
                  currentStatement = statement;
                  // raw-sql-ok: migration statements are static developer-authored SQL
                  await retryOnDdlRace(() => exec.execute(statement));
                }
                for (const statement of recordSql) {
                  // raw-sql-ok: recordSql uses validated ledger identifier and bound params
                  await exec.execute(statement);
                }
              } finally {
                if (runInSchemaTx) {
                  await exec.execute("RESET search_path");
                }
              }
            } else {
              await retryOnDdlRace(() =>
                executeScoped(async (scopedExec) => {
                  for (const statement of statements) {
                    currentStatement = statement;
                    // raw-sql-ok: migration statements are static developer-authored SQL
                    await scopedExec.execute(statement);
                  }
                  for (const statement of recordSql) {
                    // raw-sql-ok: recordSql uses validated ledger identifier and bound params
                    await scopedExec.execute(statement);
                  }
                }),
              );
            }
            if (advancesLegacyVersion) current = migration.version;
            if (migration.name) appliedNames.add(migration.name);
            console.log(
              `[db] Applied migration ${label} (${statements.length} statement${statements.length === 1 ? "" : "s"})`,
            );
          } catch (err) {
            if (isPermissionError(err)) {
              if (isMigrationAuthorizedRuntime()) throw err;
              console.warn(
                `[db] Migration ${label} skipped - insufficient privilege: ${(err as Error).message}. ` +
                  "Apply it with a database role that owns the table. Halting further migrations.",
                "\nStatement:",
                currentStatement,
              );
              break;
            }
            console.error(
              `[db] Migration ${label} FAILED:`,
              (err as Error).message,
              "\nStatement:",
              currentStatement,
            );
            throw err;
          }
        }
      } finally {
        if (!runOnlyPending) await releaseMigrationExec();
      }
    } catch (err) {
      // A deployed server with no hosted database refuses every database
      // open, and its sign-in page explains the fix, so exiting below would
      // take that page down. Recognize the refusal here rather than predicting
      // it before migrating: a Node server starts refusing once the first
      // plugin calls getH3App(), which can happen after this plugin began.
      if (err instanceof HostedRuntimeLocalDatabaseError) {
        console.error(
          `[migrations] Skipping "${table}" migrations. ${err.message}`,
        );
        return;
      }
      console.error("[db] Migration failed:", (err as Error).message);
      if (isMigrationAuthorizedRuntime()) throw err;
      const isServerless =
        !!globalThis.process?.env?.NETLIFY ||
        !!globalThis.process?.env?.AWS_LAMBDA_FUNCTION_NAME ||
        !!globalThis.process?.env?.VERCEL ||
        "__cf_env" in globalThis ||
        "__env__" in globalThis;
      if (typeof globalThis.process?.exit === "function" && !isServerless) {
        process.exit(1);
      }
    }
  };
  return async (nitroApp) => {
    // Nitro passes its app only to a real server, and the release step passes
    // null. This plugin can run before any other one calls getH3App(), and a
    // deployed server must refuse a local database from its first open.
    if (nitroApp) markServerRuntimeStarted();
    const owner = releaseOwned();
    if (owner === "serverless") {
      console.info(
        `[migrations] Skipping "${table}" migrations in a serverless request runtime`,
      );
      return;
    }
    if (owner === "server") return migrate(true);
    return withMigrationLock(getMigrationDatabaseUrl(), () =>
      withMigrationExecutionRuntime(() => migrate(false)),
    );
  };
}
