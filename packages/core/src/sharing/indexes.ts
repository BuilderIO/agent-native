// guard:allow-unreleased-schema — indexes framework and app share tables discovered at release time; runs last in release-migrations.ts, not owned by one store
import { createHash } from "node:crypto";

import { getAppConfig } from "../app-config/index.js";
import { getDbExec, type DbExec } from "../db/client.js";
import { ensureIndexExists } from "../db/ddl-guard.js";
import {
  DEFAULT_DB_SCHEMA,
  isDedicatedAppDbSchema,
  isValidDbSchemaName,
  quoteQualifiedTable,
} from "../db/schema-name.js";
import { SCHEMA_SNAPSHOT } from "../db/schema-snapshot.generated.js";

const CORE_PUBLIC_TABLES: ReadonlySet<string> = new Set(SCHEMA_SNAPSHOT.tables);

/**
 * Release-time indexes for the sharing access filters.
 *
 * They are created here rather than declared on `ownableColumns()` or
 * `createSharesTable()`: those run at module load, and index DDL must not run
 * at startup. Tables are matched by column shape, so every app's ownable and
 * share tables are covered without registering them. The framework release step
 * runs before the app's own migrations, so a table created by the same release
 * gets its indexes on the next release.
 */

const OWNABLE_COLUMNS = ["owner_email", "org_id", "visibility"];
const SHARE_COLUMNS = ["resource_id", "principal_type", "principal_id"];
const POSTGRES_IDENTIFIER_MAX_BYTES = 63;
// Plain CREATE INDEX, not CONCURRENTLY: a transaction-pooled connection
// returns from CONCURRENTLY without building the index, and the release then
// fails its probe (see chat-threads/store.ts). The build holds a SHARE lock for
// its duration. The default 3s lock_timeout would abort it on a busy table, so
// only this step waits longer for that lock.
const INDEX_LOCK_TIMEOUT = "60s";
// The build is one statement. Serverless' default per-statement budget is
// shorter than a build the lock budget allows, so the statement gets this one.
const INDEX_BUILD_TIMEOUT_MS = 60_000;
const PLAIN_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

interface IndexSpec {
  name: string;
  sql: string;
}

function quoteIdentifier(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

function indexName(table: string, suffix: string): string {
  const name = `${table}_access_${suffix}`;
  if (name.length <= POSTGRES_IDENTIFIER_MAX_BYTES) return name;
  // Postgres truncates an over-long identifier, and IF NOT EXISTS would then
  // skip a second table whose name truncates the same way. The hash of the full
  // name keeps the truncated names distinct, and it is stable across releases.
  const hash = createHash("sha256").update(name).digest("hex").slice(0, 8);
  const tail = `_${hash}_access_${suffix}`;
  return `${table.slice(0, POSTGRES_IDENTIFIER_MAX_BYTES - tail.length)}${tail}`;
}

function indexSpec(
  table: string,
  suffix: string,
  columns: string,
  schema: string = DEFAULT_DB_SCHEMA,
): IndexSpec {
  if (!PLAIN_IDENTIFIER.test(table)) {
    throw new Error(
      `sharing indexes: table "${table}" is not a plain identifier; rename it`,
    );
  }
  const name = indexName(table, suffix);
  if (new TextEncoder().encode(name).length > POSTGRES_IDENTIFIER_MAX_BYTES) {
    throw new Error(
      `sharing indexes: "${name}" exceeds ${POSTGRES_IDENTIFIER_MAX_BYTES} bytes`,
    );
  }
  const targetTable =
    schema !== DEFAULT_DB_SCHEMA
      ? quoteQualifiedTable(schema, table)
      : quoteIdentifier(table);
  // raw-sql-ok: schema, table, and index name are validated identifiers
  return {
    name,
    sql: `CREATE INDEX IF NOT EXISTS "${name}" ON ${targetTable} (${columns})`,
  };
}

function specsFor(
  table: string,
  columns: ReadonlySet<string>,
  schema: string = DEFAULT_DB_SCHEMA,
): IndexSpec[] {
  const specs: IndexSpec[] = [];
  if (OWNABLE_COLUMNS.every((column) => columns.has(column))) {
    specs.push(
      indexSpec(table, "owner_lower_idx", "lower(owner_email)", schema),
    );
  }
  if (SHARE_COLUMNS.every((column) => columns.has(column))) {
    // principal_type leads the principal indexes because both access branches
    // filter on it first; a leading principal_id would never match them.
    specs.push(
      indexSpec(table, "resource_idx", "resource_id", schema),
      indexSpec(table, "principal_idx", "principal_type, principal_id", schema),
      indexSpec(
        table,
        "principal_lower_idx",
        "principal_type, lower(principal_id)",
        schema,
      ),
    );
  }
  return specs;
}

/** Returns the number of indexes this call created. */
export async function ensureSharingAccessIndexes(
  options: { injectedClient?: DbExec } = {},
): Promise<number> {
  const client = options.injectedClient ?? getDbExec();
  // Base tables only: a view can carry the same columns, and CREATE INDEX on a
  // view fails the whole release.
  const activeSchema = getAppConfig().database.schema;
  const targetSchemas = isDedicatedAppDbSchema(activeSchema)
    ? [DEFAULT_DB_SCHEMA, activeSchema]
    : [DEFAULT_DB_SCHEMA];
  const placeholders = targetSchemas.map(() => "?").join(", ");
  // raw-sql-ok: placeholders are generated solely for bound targetSchemas values
  const { rows } = await client.execute({
    sql: `SELECT columns.table_schema, columns.table_name, columns.column_name
       FROM information_schema.columns AS columns
       JOIN information_schema.tables AS tables
         ON tables.table_schema = columns.table_schema
        AND tables.table_name = columns.table_name
      WHERE columns.table_schema IN (${placeholders})
        AND tables.table_type = 'BASE TABLE'
        AND columns.column_name IN ('owner_email', 'org_id', 'visibility', 'resource_id', 'principal_type', 'principal_id')`,
    args: targetSchemas,
  });
  const columnsByTable = new Map<
    string,
    { schema: string; table: string; columns: Set<string> }
  >();
  for (const row of rows) {
    const schema = row.table_schema
      ? String(row.table_schema)
      : DEFAULT_DB_SCHEMA;
    if (!isValidDbSchemaName(schema)) continue;
    const table = String(row.table_name);
    if (
      isDedicatedAppDbSchema(activeSchema) &&
      schema === DEFAULT_DB_SCHEMA &&
      !CORE_PUBLIC_TABLES.has(table)
    ) {
      continue;
    }
    const key = `${schema}.${table}`;
    const entry = columnsByTable.get(key) ?? {
      schema,
      table,
      columns: new Set<string>(),
    };
    entry.columns.add(String(row.column_name));
    columnsByTable.set(key, entry);
  }

  let created = 0;
  for (const { schema, table, columns } of columnsByTable.values()) {
    for (const spec of specsFor(table, columns, schema)) {
      if (
        await ensureIndexExists(spec.name, spec.sql, {
          lockTimeout: INDEX_LOCK_TIMEOUT,
          timeoutMs: INDEX_BUILD_TIMEOUT_MS,
          injectedClient: client,
          schema,
        })
      ) {
        created++;
      }
    }
  }
  return created;
}
