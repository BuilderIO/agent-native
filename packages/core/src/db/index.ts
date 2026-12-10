import { createGetDb } from "./create-get-db.js";

export type DrizzleDb = ReturnType<typeof createGetDb>;

export { createGetDb } from "./create-get-db.js";
export {
  deferMigration,
  MIGRATION_DEFERRED,
  runMigrations,
  withMigrationExecutionRuntime,
  withMigrationRuntime,
  type MigrationEntry,
  type MigrationRunResult,
  type MigrationSource,
  type MigrationSql,
} from "./migrations.js";
export { configurePgliteExtensions } from "./client.js";
export {
  getDbExec,
  withDbExec,
  getEnclosingTransactionDbExec,
  createDbExec,
  getDatabaseUrl,
  getMigrationDatabaseUrl,
  getRuntimeDatabaseUrl,
  getRuntimeDatabaseSource,
  isLocalDatabase,
  assertSchemaMutationAllowed,
  isSchemaMutationStatement,
  isProductionServerlessFunctionRuntime,
  closeDbExec,
  isUniqueViolation,
  isTransientDatabaseError,
  type DbExec,
  type DbExecConfig,
  type DbExecInput,
  type DbExecQuery,
  type DbExecStatement,
} from "./client.js";
export {
  claimLease,
  holdsLease,
  isLeaseHeld,
  isLeaseLost,
  leaseHeld,
  LeaseLostError,
  releaseLease,
  renewLease,
  writeUnderLease,
  type Lease,
  type LeaseOptions,
} from "./leases.js";
export { table, text, integer, real, now } from "./schema.js";
export {
  sql,
  withSqlBudget,
  type BudgetedSqlFragment,
  type SqlExecutionBudget,
  type SqlFragment,
  type SqlTag,
} from "./sql.js";
export {
  ensureAdditiveColumns,
  type EnsureAdditiveColumnsOptions,
  type EnsureAdditiveColumnsResult,
  type EnsureAdditiveColumnsLogger,
} from "./ensure-additive-columns.js";
export { ensureIndexExistsConcurrently } from "./ddl-guard.js";
export { widenIntColumnsToBigInt } from "./widen-columns.js";
