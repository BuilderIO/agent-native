import { getDbExec, type DbExec } from "./client.js";
import { releaseOwnedSchemaRuntime } from "./migration-policy.js";
import {
  isHostedFunctionInvocationRuntime,
  isMigrationExecutingRuntime,
  isMigrationAuthorizedRuntime,
  isProductionServerlessFunctionRuntime,
} from "./migration-runtime.js";
import { isRecordingStoreMigration } from "./runtime-facts.js";
import { DEFAULT_DB_SCHEMA, isValidDbSchemaName } from "./schema-name.js";

const PLAIN_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * Widen pre-existing 32-bit `integer` columns to 64-bit `BIGINT` in place on
 * Postgres.
 *
 * Several stores historically created millisecond-timestamp columns (e.g.
 * `agent_runs.started_at`, `application_state.updated_at`) as a literal
 * `INTEGER`. On Postgres that is int4 (max 2,147,483,647), so a millisecond
 * epoch such as 1782269273204 overflows with:
 *   `value "1782269273204" is out of range for type integer`
 * The CREATE TABLE source was later switched to `BIGINT`,
 * but `CREATE TABLE IF NOT EXISTS` cannot re-type a column that already
 * exists, so long-lived databases keep the int4 column and every write
 * into it fails. Migrations now use `BIGINT` directly; this helper covers
 * tables created by older raw `ensureTable()` definitions.
 *
 * This widens such columns once, then no-ops: it only ALTERs columns whose
 * current type is `integer`, so already-bigint tables are never rewritten.
 * Widening int4 → int8 is additive and non-destructive (no data loss, no
 * narrowing), so it is safe to run unconditionally on every boot.
 *
 * Call from a store's `ensureTable()` right after its `CREATE TABLE IF NOT
 * EXISTS`, passing the millisecond-timestamp columns for that table. Pass the
 * UNQUALIFIED table name (the lookup is scoped to the `public` schema); the
 * `ALTER` resolves the table through the search path.
 */
export async function widenIntColumnsToBigInt(
  table: string,
  columns: string[],
  injectedClient?: DbExec,
  schema: string = DEFAULT_DB_SCHEMA,
): Promise<void> {
  if (
    columns.length === 0 ||
    (!isMigrationExecutingRuntime() &&
      (isHostedFunctionInvocationRuntime() ||
        (!isMigrationAuthorizedRuntime() &&
          (isProductionServerlessFunctionRuntime() ||
            releaseOwnedSchemaRuntime() !== null))))
  ) {
    return;
  }
  if (!PLAIN_IDENTIFIER.test(table) || !isValidDbSchemaName(schema)) return;
  const client = injectedClient ?? getDbExec();
  let int4Columns: Set<string>;
  try {
    const { rows } = await client.execute({
      sql: `SELECT column_name FROM information_schema.columns
            WHERE table_schema = ? AND table_name = ? AND data_type = 'integer'`,
      args: [schema, table],
    });
    int4Columns = new Set(rows.map((r) => String(r.column_name)));
  } catch (err) {
    // At release the store ledger records success, so a skipped widen must fail.
    if (isMigrationAuthorizedRuntime() || isRecordingStoreMigration()) {
      throw err;
    }
    return;
  }
  const targetTable =
    schema !== DEFAULT_DB_SCHEMA ? `"${schema}"."${table}"` : table;
  for (const col of columns) {
    if (!int4Columns.has(col) || !PLAIN_IDENTIFIER.test(col)) continue;
    try {
      // raw-sql-ok: schema validated by isValidDbSchemaName, table and col by PLAIN_IDENTIFIER
      await client.execute(
        `ALTER TABLE ${targetTable} ALTER COLUMN ${col} TYPE BIGINT`,
      );
    } catch (err) {
      if (isMigrationAuthorizedRuntime() || isRecordingStoreMigration()) {
        throw err;
      }
      // A concurrent boot already widened it, or the role lacks ALTER — both
      // are safe to ignore; a later boot retries if still needed.
    }
  }
}
