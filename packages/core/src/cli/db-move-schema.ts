import { getDatabaseUrl } from "../db/client.js";
import {
  DEFAULT_DB_SCHEMA,
  assertValidAppDbSchemaName,
  assertValidDbSchemaName,
  quoteQualifiedTable,
} from "../db/schema-name.js";
import { createPostgresScriptClient } from "../scripts/db/postgres-client.js";

const SQL_IDENTIFIER_RE = /^[a-z_][a-z0-9_]*$/i;

export interface SchemaMovePlanOptions {
  from?: string | undefined;
  to: string;
  tables: string[];
  ledger?: string | undefined;
  role?: string | undefined;
  database?: string | undefined;
}

export interface SchemaMovePlan {
  from: string;
  to: string;
  tables: string[];
  deploy1BridgeSql: string;
  deploy2ForwardSql: string[];
  rollbackSql: string[];
  deploy3CleanupSql: string;
}

function quoteIdent(name: string): string {
  if (!SQL_IDENTIFIER_RE.test(name)) {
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
  if (options.ledger?.trim()) {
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

  const searchPath = `"$user", public, ${quoteIdent(to)}`;
  const deploy1BridgeSql = options.role
    ? `ALTER ROLE ${quoteIdent(options.role)} SET search_path = ${searchPath};`
    : options.database
      ? `ALTER DATABASE ${quoteIdent(options.database)} SET search_path = ${searchPath};`
      : `-- ALTER ROLE "<app_role>" SET search_path = ${searchPath};`;
  const deploy3CleanupSql = options.role
    ? `ALTER ROLE ${quoteIdent(options.role)} RESET search_path;`
    : options.database
      ? `ALTER DATABASE ${quoteIdent(options.database)} RESET search_path;`
      : `-- ALTER ROLE "<app_role>" RESET search_path;`;

  const deploy2ForwardSql = [
    `CREATE SCHEMA IF NOT EXISTS ${quoteIdent(to)};`,
    ...tables.map(
      (table) =>
        `ALTER TABLE ${quoteQualifiedTable(from, table)} SET SCHEMA ${quoteIdent(to)};`,
    ),
  ];
  const rollbackSql = tables.map(
    (table) =>
      `ALTER TABLE ${quoteQualifiedTable(to, table)} SET SCHEMA ${quoteIdent(from)};`,
  );

  return {
    from,
    to,
    tables,
    deploy1BridgeSql,
    deploy2ForwardSql,
    rollbackSql,
    deploy3CleanupSql,
  };
}

function formatPlan(plan: SchemaMovePlan, applied: boolean): string {
  const lines = [
    applied
      ? `Moved ${plan.tables.length} table(s) from "${plan.from}" to "${plan.to}".`
      : `Dry-run plan to move ${plan.tables.length} table(s) from "${plan.from}" to "${plan.to}" (pass --apply to execute Deploy 2).`,
    "",
    "-- Deploy 1 (run before moving tables so existing code resolves both schemas):",
    plan.deploy1BridgeSql,
    "",
    applied ? "-- Deploy 2 (applied):" : "-- Deploy 2 (move tables):",
    ...plan.deploy2ForwardSql,
    "",
    "-- Rollback SQL (run if you need to revert Deploy 2):",
    ...plan.rollbackSql,
    "",
    "-- Deploy 3 (run after all deploys use schema-qualified code):",
    plan.deploy3CleanupSql,
  ];
  return lines.join("\n");
}

function parseDbMoveSchemaArgs(args: string[]): {
  help?: boolean | undefined;
  apply: boolean;
  from?: string | undefined;
  to?: string | undefined;
  tables: string[];
  ledger?: string | undefined;
  role?: string | undefined;
  database?: string | undefined;
  url?: string | undefined;
} {
  let help = false;
  let apply = false;
  let from: string | undefined;
  let to: string | undefined;
  let ledger: string | undefined;
  let role: string | undefined;
  let database: string | undefined;
  let url: string | undefined;
  const tables: string[] = [];

  for (let i = 0; i < args.length; i++) {
    const arg = args.at(i);
    if (arg === undefined) continue;
    const next = args.at(i + 1);
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--apply") {
      apply = true;
    } else if (arg === "--from" && next !== undefined) {
      from = next;
      i++;
    } else if (arg.startsWith("--from=")) {
      from = arg.slice("--from=".length);
    } else if (arg === "--to" && next !== undefined) {
      to = next;
      i++;
    } else if (arg.startsWith("--to=")) {
      to = arg.slice("--to=".length);
    } else if (arg === "--tables" && next !== undefined) {
      tables.push(...next.split(","));
      i++;
    } else if (arg.startsWith("--tables=")) {
      tables.push(...arg.slice("--tables=".length).split(","));
    } else if (arg === "--ledger" && next !== undefined) {
      ledger = next;
      i++;
    } else if (arg.startsWith("--ledger=")) {
      ledger = arg.slice("--ledger=".length);
    } else if (arg === "--role" && next !== undefined) {
      role = next;
      i++;
    } else if (arg.startsWith("--role=")) {
      role = arg.slice("--role=".length);
    } else if (arg === "--database" && next !== undefined) {
      database = next;
      i++;
    } else if (arg.startsWith("--database=")) {
      database = arg.slice("--database=".length);
    } else if (arg === "--url" && next !== undefined) {
      url = next;
      i++;
    } else if (arg.startsWith("--url=")) {
      url = arg.slice("--url=".length);
    }
  }
  return { help, apply, from, to, tables, ledger, role, database, url };
}

export async function runDbMoveSchema(
  args: string[],
  io: { log: (msg: string) => void; err: (msg: string) => void } = {
    log: (msg) => console.log(msg),
    err: (msg) => console.error(msg),
  },
): Promise<number> {
  const parsed = parseDbMoveSchemaArgs(args);
  if (parsed.help) {
    io.log(`Usage: agent-native db-move-schema --to <app_schema> --tables <t1,t2,...> [options]

Options:
  --from <schema>      Source schema (default: public)
  --to <schema>        Target app schema (e.g. app_crm)
  --tables <list>      Comma-separated table names to move
  --ledger <name>      Also move <name> and <name>_named migration ledger tables
  --role <name>        Role name for ALTER ROLE search_path bridge SQL
  --database <name>    Database name for ALTER DATABASE search_path bridge SQL
  --url <url>          Database URL (default: DATABASE_URL_UNPOOLED or DATABASE_URL)
  --apply              Execute Deploy 2 statements inside a single transaction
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
      database: parsed.database,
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
      for (const stmt of plan.deploy2ForwardSql) {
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
