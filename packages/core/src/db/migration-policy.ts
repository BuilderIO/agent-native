import { getAppConfig } from "../app-config/index.js";
import {
  isHostedFunctionInvocationRuntime,
  isProductionServerlessFunctionRuntime,
} from "./migration-runtime.js";
import {
  isLocalPlatformEmulator,
  isProductionServerBuild,
} from "./server-runtime.js";

export function appMigratesAtRelease(): boolean {
  const { migration } = getAppConfig();
  return (
    migration.releaseMigrations ||
    migration.betaSchemaOwner?.toLowerCase() === "production"
  );
}

/**
 * Where an app that migrates at release must issue no DDL, because the release
 * step owns the schema of the database it serves. Callers exempt the release
 * step itself (`isMigrationAuthorizedRuntime()`).
 *
 * - `serverless`: hosted function invocations trust the release and read
 *   nothing at cold start.
 * - `server`: a long-running production server build (Node, Docker, Cloud
 *   Run) has no platform marker, so the build marker stands in. It must not
 *   wait for `isServerRuntimeStarted()`: migration plugins can boot before the
 *   first `getH3App()` call. It boots once, so it verifies what the release
 *   recorded and refuses to run against a schema the release never applied.
 */
export function releaseOwnedSchemaRuntime(): "serverless" | "server" | null {
  if (!appMigratesAtRelease()) return null;
  if (
    isHostedFunctionInvocationRuntime() ||
    isProductionServerlessFunctionRuntime()
  ) {
    return "serverless";
  }
  if (isProductionServerBuild() && !isLocalPlatformEmulator()) return "server";
  return null;
}

/** Operator opt-out: never run schema setup from this runtime. */
export function schemaEnsureSkipRequested(): boolean {
  return getAppConfig().migration.skipEnsureTables;
}
