import path from "node:path";

import { getAppConfig } from "../../app-config/index.js";
import { getDatabaseUrl } from "../../db/client.js";
import {
  assertValidDbSchemaName,
  isDedicatedAppDbSchema,
  quoteQualifiedTable,
} from "../../db/schema-name.js";
import { parseArgs } from "../utils.js";
import { createPostgresScriptClient } from "./postgres-client.js";

const DEV_FALLBACK_EMAIL = "local@localhost"; // guard:allow-localhost-fallback - intentional dev-owner migration sentinel

interface ScriptArgs {
  to: string;
  table?: string;
  dryRun: boolean;
}

function printHelp(): void {
  console.log(`Usage: pnpm action db-reset-dev-owner --to <email> [options]

Reassign rows owned by '${DEV_FALLBACK_EMAIL}' across tables with an owner_email column.

Options:
  --table <name>  Only reset one table
  --schema <name> PostgreSQL schema to reset (default: configured database.schema)
  --dry-run       Print what would change without writing
  --db <path>     PGlite data directory (default: data/pglite)
  --help          Show this help message`);
}

function parseScriptArgs(args: string[]): ScriptArgs {
  const parsed = parseArgs(args);
  const to = parsed.to?.trim();
  if (!to || !to.includes("@") || to === DEV_FALLBACK_EMAIL) {
    throw new Error("--to must be a different email address");
  }
  return {
    to,
    table: parsed.table?.trim() || undefined,
    dryRun: parsed["dry-run"] === "true",
  };
}

function quoteIdentifier(value: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) {
    throw new Error(`Invalid table name: ${value}`);
  }
  return `"${value}"`;
}

async function discoverOwnerTables(
  client: {
    unsafe(sql: string, args?: unknown[]): Promise<unknown[]>;
  },
  schema: string,
): Promise<string[]> {
  const rows = (await client.unsafe(
    `SELECT DISTINCT table_name
       FROM information_schema.columns
      WHERE table_schema = $1 AND column_name = 'owner_email'
      ORDER BY table_name`,
    [schema],
  )) as Array<{ table_name: string }>;
  return rows.map((row) => row.table_name);
}

export default async function dbResetDevOwner(args: string[]): Promise<void> {
  if (args.length === 0 || args.includes("--help")) {
    printHelp();
    return;
  }
  const parsed = parseScriptArgs(args);
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run db-reset-dev-owner in production.");
  }

  const rawArgs = parseArgs(args);
  if (rawArgs.schema === "true") {
    throw new Error("Missing value for --schema <name>.");
  }
  const schema = assertValidDbSchemaName(
    (rawArgs.schema || "").trim() || getAppConfig().database.schema,
  );
  const dedicatedSchema = isDedicatedAppDbSchema(schema);
  const dbPath = (rawArgs.db || "").trim();
  const url = dbPath
    ? `pglite:${path.resolve(dbPath)}`
    : getDatabaseUrl("pglite:./data/pglite");
  const client = await createPostgresScriptClient(url);
  try {
    await client.begin(async (tx) => {
      const tables = parsed.table
        ? [parsed.table]
        : await discoverOwnerTables(tx, schema);
      let totalUpdated = 0;
      for (const table of tables) {
        const identifier = dedicatedSchema
          ? quoteQualifiedTable(schema, table)
          : quoteIdentifier(table);
        // raw-sql-ok: validated schema and table identifiers
        const countRows = (await tx.unsafe(
          `SELECT COUNT(*)::int AS count FROM ${identifier} WHERE owner_email = $1`,
          [DEV_FALLBACK_EMAIL],
        )) as Array<{ count: number }>;
        const count = Number(countRows[0]?.count ?? 0);
        console.log(
          `  ${table}: ${count} row(s)${parsed.dryRun ? " (dry-run)" : ""}`,
        );
        if (parsed.dryRun || count === 0) continue;
        // raw-sql-ok: validated schema and table identifiers
        const result = await tx.unsafe(
          `UPDATE ${identifier} SET owner_email = $1 WHERE owner_email = $2`,
          [parsed.to, DEV_FALLBACK_EMAIL],
        );
        totalUpdated += result.count ?? 0;
      }
      console.log(
        parsed.dryRun
          ? "[reset-dev-owner] dry-run complete."
          : `[reset-dev-owner] reassigned ${totalUpdated} row(s) across ${tables.length} table(s).`,
      );
    });
  } finally {
    await client.end();
  }
}
