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
} from "./schema-name.js";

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
    sql: `SELECT nspname, has_schema_privilege(current_user, nspname, 'USAGE') AS can_use
          FROM pg_namespace
          WHERE nspname = ?
          LIMIT 1`,
    args: [validSchema],
  });
  const existing = probe.rows[0] as { can_use?: unknown } | undefined;
  if (existing) {
    if (existing.can_use === true || existing.can_use === "t") {
      return "exists";
    }
    throw new Error(
      `PostgreSQL schema "${validSchema}" exists, but the current role lacks USAGE privilege. Grant access with: GRANT USAGE, CREATE ON SCHEMA "${validSchema}" TO <app_role>;`,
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
