// guard:allow-unreleased-schema — adds columns to app-owned share tables discovered at release time; not owned by one store
import { getAppConfig } from "../app-config/index.js";
import { getDbExec, type DbExec } from "../db/client.js";
import { ensureColumnExists } from "../db/ddl-guard.js";
import {
  assertValidDbSchemaName,
  DEFAULT_DB_SCHEMA,
  isDedicatedAppDbSchema,
  isValidDbSchemaName,
  quoteQualifiedTable,
} from "../db/schema-name.js";
import { SCHEMA_SNAPSHOT } from "../db/schema-snapshot.generated.js";

const CORE_PUBLIC_TABLES: ReadonlySet<string> = new Set(SCHEMA_SNAPSHOT.tables);

/**
 * Columns `createSharesTable()` added after its first release. Core's sharing
 * actions read and write all of them on every table built with that helper,
 * app-owned ones included, and core only migrates its own tables. Append here
 * when `createSharesTable()` gains a column, so existing app share tables
 * converge at release instead of failing their first query.
 */
export const SHARES_TABLE_ADDED_COLUMNS = [
  { name: "notified_at", type: "TEXT" },
] as const;

const PLAIN_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;
const SHARES_TABLE_COLUMNS = [
  "resource_id",
  "principal_type",
  "principal_id",
  "role",
  "created_by",
];

/**
 * Statements that bring an app-owned shares table up to date. Add them to the
 * app's own migration list so a database built from migrations alone works:
 *
 *   { version: 7, sql: sharesTableMigrationSql("project_shares") }
 */
export function sharesTableMigrationSql(
  tableName: string,
  options?: { schema?: string },
): string[] {
  if (!PLAIN_IDENTIFIER.test(tableName)) {
    throw new Error(
      `sharesTableMigrationSql: "${tableName}" is not a plain identifier`,
    );
  }
  const schema = options?.schema
    ? assertValidDbSchemaName(options.schema)
    : DEFAULT_DB_SCHEMA;
  const targetTable =
    schema !== DEFAULT_DB_SCHEMA
      ? `"${schema}"."${tableName}"`
      : `"${tableName}"`;
  return SHARES_TABLE_ADDED_COLUMNS.map(
    (column) =>
      `ALTER TABLE ${targetTable} ADD COLUMN IF NOT EXISTS "${column.name}" ${column.type}`,
  );
}

/**
 * Release-time pass: adds the columns above to every share-shaped base table
 * that lacks them. Returns the number of columns this call added.
 */
export async function ensureSharesTableColumns(
  options: { injectedClient?: DbExec } = {},
): Promise<number> {
  const client = options.injectedClient ?? getDbExec();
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
        AND columns.column_name IN ('resource_id', 'principal_type', 'principal_id', 'role', 'created_by')`,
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
  let added = 0;
  for (const { schema, table, columns } of columnsByTable.values()) {
    if (!SHARES_TABLE_COLUMNS.every((column) => columns.has(column))) continue;
    if (!PLAIN_IDENTIFIER.test(table)) continue;
    const targetTable =
      schema !== DEFAULT_DB_SCHEMA
        ? quoteQualifiedTable(schema, table)
        : `"${table}"`;
    for (const column of SHARES_TABLE_ADDED_COLUMNS) {
      const ddl = `ALTER TABLE ${targetTable} ADD COLUMN IF NOT EXISTS "${column.name}" ${column.type}`;
      if (
        await ensureColumnExists(table, column.name, ddl, {
          injectedClient: client,
          schema,
        })
      ) {
        added++;
      }
    }
  }
  return added;
}
