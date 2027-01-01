import fs from "node:fs";

import { defineConfig, type Config } from "drizzle-kit";

import { getAppConfig } from "../app-config/index.js";
import {
  getIsolatedTestDatabaseUrl,
  isProcessAlive,
  pgliteProcessLockPath,
  readPgliteProcessLockOwner,
} from "./client.js";
import {
  assertValidAppDbSchemaName,
  DEFAULT_DB_SCHEMA,
} from "./schema-name.js";

export interface CreateDrizzleConfigOptions {
  schema?: string;
  schemaName?: string;
  out?: string;
  url?: string;
}

export type DrizzleKitDialect = "postgresql";

function isDrizzlePushInvocation(): boolean {
  const argv = process.argv.map((a) => a.toLowerCase());
  const joined = argv.join(" ");
  if (/\bdrizzle-kit\b/.test(joined) && /\bpush\b/.test(joined)) return true;
  const lifecycleScript = (
    process.env.npm_lifecycle_script ||
    process.env.npm_lifecycle_event ||
    ""
  ).toLowerCase();
  return /\bdrizzle-kit\s+push\b/.test(lifecycleScript);
}

const DRIZZLE_KIT_COMMANDS = new Set([
  "generate",
  "migrate",
  "push",
  "pull",
  "introspect",
  "studio",
  "check",
  "up",
  "drop",
  "export",
]);
const PGLITE_EXCLUSIVE_COMMANDS = new Set([
  "migrate",
  "push",
  "pull",
  "introspect",
  "studio",
]);

function drizzleKitCommandAfterBin(tokens: string[]): string | undefined {
  const bin = tokens.findIndex((t) => /\bdrizzle-kit\b/.test(t));
  if (bin === -1) return undefined;
  return tokens.slice(bin + 1).find((t) => DRIZZLE_KIT_COMMANDS.has(t));
}

function isPgliteExclusiveDrizzleInvocation(): boolean {
  const argv = process.argv.map((a) => a.toLowerCase());
  const argvCommand = drizzleKitCommandAfterBin(argv);
  if (argvCommand) return PGLITE_EXCLUSIVE_COMMANDS.has(argvCommand);
  const lifecycleScript = (
    process.env.npm_lifecycle_script ||
    process.env.npm_lifecycle_event ||
    ""
  ).toLowerCase();
  const scriptCommand = drizzleKitCommandAfterBin(
    lifecycleScript.split(/\s+/).filter(Boolean),
  );
  return scriptCommand ? PGLITE_EXCLUSIVE_COMMANDS.has(scriptCommand) : false;
}

function assertPgliteNotOpenInAnotherProcess(dataDir: string): void {
  if (dataDir === "memory://") return;
  const lockPath = pgliteProcessLockPath(dataDir);
  if (!fs.existsSync(lockPath)) return;
  const { pid } = readPgliteProcessLockOwner(fs, lockPath, dataDir);
  if (pid === process.pid || !isProcessAlive(pid)) return;
  throw new Error(
    `PGlite database directory "${dataDir}" is open in the running dev server (pid ${pid}). ` +
      "Running drizzle-kit against it from another process corrupts it. " +
      "Use `agent-native db-migrate` (the starter's `pnpm db:migrate`), which applies migrations through the dev server, or stop the dev server first.",
  );
}

function isNeonUrl(url: string): boolean {
  return /(?:^|\.)neon\.tech(?:[/:?]|$)/i.test(url);
}

function pgliteDataDirFromUrl(url: string): string {
  const raw = url.slice("pglite:".length);
  const dataDir = raw.startsWith("//") ? raw.slice(2) : raw;
  if (!dataDir || dataDir === "/") return "./data/pglite";
  if (
    dataDir === "memory" ||
    dataDir === "memory:" ||
    dataDir === "/memory" ||
    dataDir === "/memory:" ||
    dataDir === ":memory:" ||
    dataDir === "/:memory:" ||
    dataDir === "memory://"
  ) {
    return "memory://";
  }
  return dataDir;
}

export function createDrizzleConfig(
  opts: CreateDrizzleConfigOptions = {},
): Config {
  const { schema = "./server/db/schema.ts", out = "./server/db/migrations" } =
    opts;
  const app = getAppConfig().app;
  const appName = (app.workspaceId || app.name)
    ?.toUpperCase()
    .replace(/-/g, "_");
  const explicitUrl = opts.url?.trim();
  const url =
    explicitUrl ||
    getIsolatedTestDatabaseUrl() ||
    (appName && process.env[`${appName}_DATABASE_URL`]) ||
    process.env.DATABASE_URL ||
    "pglite:./data/pglite";

  if (
    !url.toLowerCase().startsWith("pglite:") &&
    !/^postgres(?:ql)?:\/\//i.test(url)
  ) {
    throw new Error(
      "createDrizzleConfig: DATABASE_URL must be a PostgreSQL URL or a pglite: URL.",
    );
  }

  if (
    isNeonUrl(url) &&
    isDrizzlePushInvocation() &&
    process.env.ALLOW_DRIZZLE_PUSH_ON_NEON !== "1"
  ) {
    throw new Error(
      [
        "Refusing to run `drizzle-kit push` against a Neon database.",
        "Use `runMigrations()` in `server/plugins/db.ts` instead.",
        "Detected database host: " +
          (() => {
            try {
              return new URL(url).host;
            } catch {
              return "(unparseable)";
            }
          })(),
      ].join("\n"),
    );
  }

  const isPglite = url.toLowerCase().startsWith("pglite:");
  if (isPglite && isPgliteExclusiveDrizzleInvocation()) {
    assertPgliteNotOpenInAnotherProcess(pgliteDataDirFromUrl(url));
  }
  const appSchemaName =
    opts.schemaName && opts.schemaName !== DEFAULT_DB_SCHEMA
      ? assertValidAppDbSchemaName(opts.schemaName)
      : undefined;
  return defineConfig({
    schema,
    out,
    dialect: "postgresql",
    ...(appSchemaName
      ? {
          schemaFilter: [appSchemaName],
          migrations: {
            schema: appSchemaName,
            table: "__drizzle_migrations",
          },
        }
      : {}),
    ...(isPglite ? { driver: "pglite" as const } : {}),
    dbCredentials: isPglite ? { url: pgliteDataDirFromUrl(url) } : { url },
  });
}
