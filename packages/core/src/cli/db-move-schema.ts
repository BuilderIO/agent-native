import { getDatabaseUrl } from "../db/client.js";
import {
  DEFAULT_DB_SCHEMA,
  assertValidAppDbSchemaName,
  assertValidDbSchemaName,
  quoteQualifiedTable,
} from "../db/schema-name.js";
import { createPostgresScriptClient } from "../scripts/db/postgres-client.js";

const SQL_IDENTIFIER_RE = /^[a-z_][a-z0-9_]*$/i;
const LOCK_TIMEOUT_RE = /^[1-9]\d*(?:ms|s|min)$/;
const DEFAULT_LOCK_TIMEOUT = "5s";

export interface SchemaMovePlanOptions {
  from?: string | undefined;
  to: string;
  tables: string[];
  ledger?: string | undefined;
  role?: string | undefined;
}

export interface SchemaMovePlan {
  from: string;
  to: string;
  tables: string[];
  deploy1MoveWithViewsSql: string[];
  deploy2CleanupViewsSql: string[];
  rollbackSql: string[];
}

function quoteIdent(name: string): string {
  if (!SQL_IDENTIFIER_RE.test(name) || Buffer.byteLength(name, "utf8") > 63) {
    throw new Error(`Invalid SQL identifier: ${JSON.stringify(name)}`);
  }
  return `"${name}"`;
}

export async function buildSchemaMovePlan(
  options: SchemaMovePlanOptions,
): Promise<SchemaMovePlan> {
  const from = assertValidDbSchemaName(options.from ?? DEFAULT_DB_SCHEMA);
  const to = assertValidAppDbSchemaName(options.to);
  if (from === to) {
    throw new Error(`Source and target schemas must differ (got "${to}").`);
  }

  const requestedTables = [...options.tables];
  if (options.ledger !== undefined) {
    const ledger = options.ledger.trim();
    if (!SQL_IDENTIFIER_RE.test(ledger)) {
      throw new Error(`Invalid ledger identifier: ${JSON.stringify(ledger)}`);
    }
    requestedTables.push(ledger, `${ledger}_named`);
  }
  const tables = Array.from(
    new Set(requestedTables.map((t) => t.trim()).filter(Boolean)),
  );
  if (tables.length === 0) {
    throw new Error(
      "Specify at least one table to move via --tables <t1,t2,...>.",
    );
  }
  for (const table of tables) {
    if (!SQL_IDENTIFIER_RE.test(table)) {
      throw new Error(`Invalid table identifier: ${JSON.stringify(table)}`);
    }
  }

  if (from === DEFAULT_DB_SCHEMA) {
    const { SCHEMA_SNAPSHOT } =
      await import("../db/schema-snapshot.generated.js");
    const coreTables = new Set(SCHEMA_SNAPSHOT.tables);
    const forbidden = tables.filter((table) => coreTables.has(table));
    if (forbidden.length > 0) {
      throw new Error(
        `Refusing to move framework core table(s) out of public: ${forbidden.join(", ")}. Core stores must remain in public.`,
      );
    }
  }

  const deploy1MoveWithViewsSql = [
    `CREATE SCHEMA IF NOT EXISTS ${quoteIdent(to)};`,
  ];
  if (options.role) {
    deploy1MoveWithViewsSql.push(
      `GRANT USAGE ON SCHEMA ${quoteIdent(to)} TO ${quoteIdent(options.role)};`,
    );
  }
  for (const table of tables) {
    deploy1MoveWithViewsSql.push(
      `ALTER TABLE ${quoteQualifiedTable(from, table)} SET SCHEMA ${quoteIdent(to)};`,
    );
  }
  if (from === DEFAULT_DB_SCHEMA) {
    for (const table of tables) {
      deploy1MoveWithViewsSql.push(
        `CREATE VIEW ${quoteQualifiedTable(DEFAULT_DB_SCHEMA, table)} WITH (security_invoker = true) AS SELECT * FROM ${quoteQualifiedTable(to, table)};`,
      );
      if (options.role) {
        deploy1MoveWithViewsSql.push(
          `GRANT SELECT, INSERT, UPDATE, DELETE ON ${quoteQualifiedTable(DEFAULT_DB_SCHEMA, table)} TO ${quoteIdent(options.role)};`,
        );
      }
    }
  }

  const deploy2CleanupViewsSql =
    from === DEFAULT_DB_SCHEMA
      ? tables.map(
          (table) =>
            `DROP VIEW IF EXISTS ${quoteQualifiedTable(DEFAULT_DB_SCHEMA, table)};`,
        )
      : [];

  const rollbackSql = [
    ...deploy2CleanupViewsSql,
    ...tables.map(
      (table) =>
        `ALTER TABLE ${quoteQualifiedTable(to, table)} SET SCHEMA ${quoteIdent(from)};`,
    ),
  ];

  return {
    from,
    to,
    tables,
    deploy1MoveWithViewsSql,
    deploy2CleanupViewsSql,
    rollbackSql,
  };
}

function formatPlan(plan: SchemaMovePlan, applied: boolean): string {
  const lines = [
    applied
      ? `Moved ${plan.tables.length} table(s) from "${plan.from}" to "${plan.to}".`
      : `Dry-run plan to move ${plan.tables.length} table(s) from "${plan.from}" to "${plan.to}" (pass --apply to execute Deploy 1).`,
    "",
    applied
      ? "-- Deploy 1 (applied — moved tables with auto-updatable compatibility views):"
      : "-- Deploy 1 (move tables and leave auto-updatable compatibility views in public):",
    ...plan.deploy1MoveWithViewsSql,
    "",
    "-- Rollback SQL (run if you need to revert Deploy 1):",
    ...plan.rollbackSql,
  ];
  if (plan.deploy2CleanupViewsSql.length > 0) {
    lines.push(
      "",
      "-- Deploy 2 (run after all deploys use schema-qualified code):",
      ...plan.deploy2CleanupViewsSql,
    );
  }
  return lines.join("\n");
}

function requireFlagValue(flag: string, value: string | undefined): string {
  if (value === undefined || value.trim() === "" || value.startsWith("-")) {
    throw new Error(`Missing or empty value for ${flag}.`);
  }
  return value.trim();
}

function parseDbMoveSchemaArgs(args: string[]): {
  help?: boolean | undefined;
  apply: boolean;
  from?: string | undefined;
  to?: string | undefined;
  tables: string[];
  ledger?: string | undefined;
  role?: string | undefined;
  url?: string | undefined;
  lockTimeout: string;
} {
  let help = false;
  let apply = false;
  let from: string | undefined;
  let to: string | undefined;
  let ledger: string | undefined;
  let role: string | undefined;
  let url: string | undefined;
  let lockTimeout = DEFAULT_LOCK_TIMEOUT;
  const tables: string[] = [];

  for (let i = 0; i < args.length; i++) {
    const arg = args.at(i);
    if (arg === undefined) continue;
    const next = args.at(i + 1);
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--apply") {
      apply = true;
    } else if (arg === "--from") {
      from = requireFlagValue("--from", next);
      i++;
    } else if (arg.startsWith("--from=")) {
      from = requireFlagValue("--from", arg.slice("--from=".length));
    } else if (arg === "--to") {
      to = requireFlagValue("--to", next);
      i++;
    } else if (arg.startsWith("--to=")) {
      to = requireFlagValue("--to", arg.slice("--to=".length));
    } else if (arg === "--tables") {
      tables.push(...requireFlagValue("--tables", next).split(","));
      i++;
    } else if (arg.startsWith("--tables=")) {
      tables.push(
        ...requireFlagValue("--tables", arg.slice("--tables=".length)).split(
          ",",
        ),
      );
    } else if (arg === "--ledger") {
      ledger = requireFlagValue("--ledger", next);
      i++;
    } else if (arg.startsWith("--ledger=")) {
      ledger = requireFlagValue("--ledger", arg.slice("--ledger=".length));
    } else if (arg === "--role") {
      role = requireFlagValue("--role", next);
      i++;
    } else if (arg.startsWith("--role=")) {
      role = requireFlagValue("--role", arg.slice("--role=".length));
    } else if (arg === "--url") {
      url = requireFlagValue("--url", next);
      i++;
    } else if (arg.startsWith("--url=")) {
      url = requireFlagValue("--url", arg.slice("--url=".length));
    } else if (arg === "--lock-timeout") {
      lockTimeout = requireFlagValue("--lock-timeout", next);
      i++;
    } else if (arg.startsWith("--lock-timeout=")) {
      lockTimeout = requireFlagValue(
        "--lock-timeout",
        arg.slice("--lock-timeout=".length),
      );
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  if (!LOCK_TIMEOUT_RE.test(lockTimeout)) {
    throw new Error(
      `Invalid --lock-timeout value "${lockTimeout}". Expected a positive duration like 500ms, 5s, or 1min.`,
    );
  }
  return { help, apply, from, to, tables, ledger, role, url, lockTimeout };
}

export async function runDbMoveSchema(
  args: string[],
  io: { log: (msg: string) => void; err: (msg: string) => void } = {
    log: (msg) => console.log(msg),
    err: (msg) => console.error(msg),
  },
): Promise<number> {
  let parsed: ReturnType<typeof parseDbMoveSchemaArgs>;
  try {
    parsed = parseDbMoveSchemaArgs(args);
  } catch (error) {
    io.err(error instanceof Error ? error.message : String(error));
    return 1;
  }

  if (parsed.help) {
    io.log(`Usage: agent-native db-move-schema --to <app_schema> --tables <t1,t2,...> [options]

Options:
  --from <schema>      Source schema (default: public)
  --to <schema>        Target app schema (e.g. app_crm)
  --tables <list>      Comma-separated table names to move
  --ledger <name>      Also move <name> and <name>_named migration ledger tables
  --role <name>        Runtime role to grant USAGE on the target schema
  --url <url>          Database URL (default: DATABASE_URL_UNPOOLED or DATABASE_URL)
  --lock-timeout <dur> PostgreSQL lock_timeout for --apply (default: ${DEFAULT_LOCK_TIMEOUT})
  --apply              Execute Deploy 1 statements inside a single transaction
  --help, -h           Show this help message`);
    return 0;
  }

  if (!parsed.to) {
    io.err("--to <app_schema> is required.");
    return 1;
  }

  let plan: SchemaMovePlan;
  try {
    plan = await buildSchemaMovePlan({
      from: parsed.from,
      to: parsed.to,
      tables: parsed.tables,
      ledger: parsed.ledger,
      role: parsed.role,
    });
  } catch (error) {
    io.err(error instanceof Error ? error.message : String(error));
    return 1;
  }

  if (!parsed.apply) {
    io.log(formatPlan(plan, false));
    return 0;
  }

  const dbUrl =
    parsed.url ||
    // config-ok: migration CLI runs outside app runtime and needs the unpooled connection when set.
    process.env.DATABASE_URL_UNPOOLED ||
    // config-ok: Netlify DB's name for the same unpooled connection.
    process.env.NETLIFY_DATABASE_URL_UNPOOLED ||
    getDatabaseUrl();
  if (!dbUrl) {
    io.err(
      "DATABASE_URL (or DATABASE_URL_UNPOOLED / --url) is required with --apply.",
    );
    return 1;
  }

  const client = await createPostgresScriptClient(dbUrl);
  try {
    await client.begin(async (tx) => {
      // raw-sql-ok: validated PostgreSQL duration literal
      await tx.unsafe(`SET LOCAL lock_timeout = '${parsed.lockTimeout}'`);
      for (const stmt of plan.deploy1MoveWithViewsSql) {
        // raw-sql-ok: validated schema and table identifiers
        await tx.unsafe(stmt);
      }
    });
    io.log(formatPlan(plan, true));
    return 0;
  } catch (error) {
    io.err(
      `Failed to move tables to "${plan.to}": ${error instanceof Error ? error.message : String(error)}`,
    );
    return 1;
  } finally {
    await client.end();
  }
}
