import { getAppConfig } from "../app-config/index.js";
import { retryOnDdlRace, type DbExec } from "./client.js";
import {
  isHostedFunctionInvocationRuntime,
  isMigrationAuthorizedRuntime,
  isMigrationExecutingRuntime,
} from "./migration-runtime.js";
import { isPermissionError } from "./migrations.js";
import {
  assertValidAppDbSchemaName,
  DEFAULT_DB_SCHEMA,
  quoteQualifiedTable,
} from "./schema-name.js";
import { SCHEMA_SNAPSHOT } from "./schema-snapshot.generated.js";

const CORE_PUBLIC_TABLES: ReadonlySet<string> = new Set(SCHEMA_SNAPSHOT.tables);

/**
 * Ensures a dedicated PostgreSQL app schema exists and is usable by the
 * current role. Probes `pg_namespace` before issuing `CREATE SCHEMA` so roles
 * without database-level `CREATE` still succeed when a DBA pre-created the
 * schema. Refuses to create schemas from hosted request or beta preview
 * runtimes.
 */
export async function ensureAppSchema(
  exec: DbExec,
  schemaName: string,
): Promise<"exists" | "created"> {
  if (schemaName === DEFAULT_DB_SCHEMA) return "exists";
  const validSchema = assertValidAppDbSchemaName(schemaName);

  const probe = await exec.execute({
    sql: `SELECT nspname,
                 has_schema_privilege(current_user, nspname, 'USAGE') AS can_use,
                 has_schema_privilege(current_user, nspname, 'CREATE') AS can_create
          FROM pg_namespace
          WHERE nspname = ?
          LIMIT 1`,
    args: [validSchema],
  });
  const existing = probe.rows[0] as
    | { can_use?: unknown; can_create?: unknown }
    | undefined;
  if (existing) {
    const canUse = existing.can_use === true || existing.can_use === "t";
    const canCreate =
      existing.can_create === true || existing.can_create === "t";
    if (canUse && canCreate) {
      return "exists";
    }
    const missing = [
      !canUse ? "USAGE" : null,
      !canCreate ? "CREATE" : null,
    ].filter(Boolean);
    throw new Error(
      `PostgreSQL schema "${validSchema}" exists, but the current role lacks ${missing.join(" and ")} privilege. Grant access with: GRANT USAGE, CREATE ON SCHEMA "${validSchema}" TO <app_role>;`,
    );
  }

  const betaSchemaOwner = getAppConfig().migration.betaSchemaOwner;
  if (
    betaSchemaOwner === "production" ||
    (isHostedFunctionInvocationRuntime() &&
      !isMigrationAuthorizedRuntime() &&
      !isMigrationExecutingRuntime())
  ) {
    throw new Error(
      `Refusing to create PostgreSQL schema "${validSchema}" from a hosted request or preview runtime. Create it during release migrations or pre-provision it with: CREATE SCHEMA IF NOT EXISTS "${validSchema}";`,
    );
  }

  try {
    // raw-sql-ok: validSchema passed assertValidAppDbSchemaName
    await retryOnDdlRace(() =>
      exec.execute(`CREATE SCHEMA IF NOT EXISTS "${validSchema}"`),
    );
  } catch (err) {
    if (isPermissionError(err)) {
      throw new Error(
        `Insufficient privilege to create PostgreSQL schema "${validSchema}". Pre-create it with a privileged role: CREATE SCHEMA IF NOT EXISTS "${validSchema}"; GRANT USAGE, CREATE ON SCHEMA "${validSchema}" TO <app_role>;`,
        { cause: err },
      );
    }
    throw err;
  }
  return "created";
}

function isMissingRelationError(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | undefined;
  return (
    e?.code === "42P01" || /relation .* does not exist/i.test(e?.message ?? "")
  );
}

/**
 * Fails loudly when an app opts into a dedicated schema while one or more of
 * its domain tables still live as populated base tables in `public` and are
 * absent or empty in the target schema (ignoring compatibility views).
 */
export async function assertNoUnmigratedPublicTables(
  exec: DbExec,
  schemaName: string,
  tableNames: readonly string[],
): Promise<void> {
  if (schemaName === DEFAULT_DB_SCHEMA || tableNames.length === 0) return;
  const validSchema = assertValidAppDbSchemaName(schemaName);
  const candidates = Array.from(
    new Set(
      tableNames
        .map((name) => name.trim())
        .filter((name) => name.length > 0 && !CORE_PUBLIC_TABLES.has(name)),
    ),
  );
  if (candidates.length === 0) return;

  const placeholders = candidates.map(() => "?").join(", ");
  // raw-sql-ok: placeholders are generated solely for bound candidate table names
  const publicBaseTables = await exec.execute({
    sql: `SELECT table_name
          FROM information_schema.tables
          WHERE table_schema = 'public'
            AND table_type = 'BASE TABLE'
            AND table_name IN (${placeholders})`,
    args: candidates,
  });
  const unmigrated: string[] = [];
  for (const row of publicBaseTables.rows) {
    const tableName = String(
      (row as { table_name?: unknown }).table_name ?? "",
    );
    if (!tableName) continue;
    const publicRef = quoteQualifiedTable(DEFAULT_DB_SCHEMA, tableName);
    const appRef = quoteQualifiedTable(validSchema, tableName);
    // raw-sql-ok: validated schema and table identifiers
    const publicHasRows = await exec.execute(
      `SELECT 1 FROM ${publicRef} LIMIT 1`,
    );
    if (publicHasRows.rows.length === 0) continue;
    let appHasRows = false;
    try {
      // raw-sql-ok: validated schema and table identifiers
      const appCheck = await exec.execute(`SELECT 1 FROM ${appRef} LIMIT 1`);
      appHasRows = appCheck.rows.length > 0;
    } catch (err) {
      if (!isMissingRelationError(err)) throw err;
    }
    if (!appHasRows) {
      unmigrated.push(tableName);
    }
  }
  if (unmigrated.length > 0) {
    throw new Error(
      `Refusing to start against empty "${validSchema}" schema while populated base table(s) still exist in "public": ${unmigrated.join(", ")}. Migrate existing data first with \`agent-native db-move-schema --to ${validSchema} --tables ${unmigrated.join(",")}\`.`,
    );
  }
}
