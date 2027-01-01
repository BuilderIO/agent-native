import { getAppConfig } from "../app-config/index.js";
import { getDbExec, getDatabaseUrl, type DbExec } from "../db/client.js";
import {
  assertValidDbSchemaName,
  isDedicatedAppDbSchema,
} from "../db/schema-name.js";
import {
  normalizeDatabaseToolsMode,
  type DatabaseToolsOption,
} from "../scripts/db/tool-mode.js";

interface ColumnSchema {
  name: string;
  type: string;
  notnull: boolean;
  pk: boolean;
  comment: string | null;
}

interface ForeignKey {
  from: string;
  table: string;
  to: string;
}

interface TableSchema {
  name: string;
  columns: ColumnSchema[];
  foreignKeys: ForeignKey[];
  comment: string | null;
}

const CACHE_TTL_MS = 15_000;
let _cache: {
  key: string;
  expires: number;
  tables: TableSchema[];
} | null = null;

function cacheKey(dbSchema: string): string {
  return `postgres:${getDatabaseUrl() || ""}:${dbSchema}`;
}

async function introspectPostgres(
  db: DbExec,
  dbSchema: string,
): Promise<TableSchema[]> {
  const tablesRes = await db.execute({
    sql: `SELECT table_name AS name,
                 obj_description((quote_ident(table_schema) || '.' || quote_ident(table_name))::regclass, 'pg_class') AS comment
          FROM information_schema.tables
          WHERE table_schema = ? AND table_type = 'BASE TABLE'
          ORDER BY table_name`,
    args: [dbSchema],
  });

  const tables: TableSchema[] = [];

  for (const t of tablesRes.rows as any[]) {
    const name = t.name as string;

    const colsRes = await db.execute({
      sql: `SELECT c.column_name AS name,
                   c.data_type AS type,
                   CASE WHEN c.is_nullable = 'NO' THEN 1 ELSE 0 END AS notnull,
                   col_description((quote_ident(c.table_schema) || '.' || quote_ident(c.table_name))::regclass, c.ordinal_position) AS comment
            FROM information_schema.columns c
            WHERE c.table_name = ? AND c.table_schema = ?
            ORDER BY c.ordinal_position`,
      args: [name, dbSchema],
    });

    const pksRes = await db.execute({
      sql: `SELECT kcu.column_name AS name
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu
              ON tc.constraint_name = kcu.constraint_name
             AND tc.table_schema = kcu.table_schema
            WHERE tc.table_name = ? AND tc.table_schema = ? AND tc.constraint_type = 'PRIMARY KEY'`,
      args: [name, dbSchema],
    });
    const pkSet = new Set((pksRes.rows as any[]).map((r) => r.name as string));

    const fksRes = await db.execute({
      sql: `SELECT kcu.column_name AS col_from,
                   ccu.table_name  AS ref_table,
                   ccu.column_name AS ref_col
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu
              ON tc.constraint_name = kcu.constraint_name
             AND tc.table_schema = kcu.table_schema
            JOIN information_schema.constraint_column_usage ccu
              ON tc.constraint_name = ccu.constraint_name
             AND tc.constraint_schema = ccu.constraint_schema
            WHERE tc.table_name = ? AND tc.table_schema = ? AND tc.constraint_type = 'FOREIGN KEY'`,
      args: [name, dbSchema],
    });

    tables.push({
      name,
      comment: (t.comment as string | null) ?? null,
      columns: (colsRes.rows as any[]).map((c) => ({
        name: c.name as string,
        type: (c.type as string) || "any",
        notnull: Number(c.notnull) === 1,
        pk: pkSet.has(c.name as string),
        comment: (c.comment as string | null) ?? null,
      })),
      foreignKeys: (fksRes.rows as any[]).map((f) => ({
        from: f.col_from as string,
        table: f.ref_table as string,
        to: f.ref_col as string,
      })),
    });
  }

  return tables;
}

let _inflight: {
  key: string;
  promise: Promise<TableSchema[]>;
} | null = null;

async function getSchema(dbSchema: string): Promise<TableSchema[]> {
  const key = cacheKey(dbSchema);
  const now = Date.now();
  if (_cache && _cache.key === key && _cache.expires > now) {
    return _cache.tables;
  }
  if (_inflight && _inflight.key === key) {
    return _inflight.promise;
  }

  const promise = (async () => {
    const db = getDbExec();
    const tables = await introspectPostgres(db, dbSchema);

    _cache = { key, expires: Date.now() + CACHE_TTL_MS, tables };
    return tables;
  })();
  _inflight = { key, promise };
  try {
    return await promise;
  } finally {
    if (_inflight?.promise === promise) _inflight = null;
  }
}

export function invalidateSchemaPromptCache(): void {
  _cache = null;
}

function shortType(type: string): string {
  const t = type.toLowerCase();
  if (t === "character varying") return "varchar";
  if (t === "timestamp without time zone") return "timestamp";
  if (t === "timestamp with time zone") return "timestamptz";
  if (t === "double precision") return "double";
  return t;
}

function formatTable(table: TableSchema): string {
  const fkByCol = new Map<string, string>();
  for (const fk of table.foreignKeys) {
    fkByCol.set(fk.from, `${fk.table}.${fk.to}`);
  }

  const cols = table.columns.map((c) => {
    const flags: string[] = [];
    if (c.pk) flags.push("pk");
    if (!c.notnull && !c.pk) flags.push("null");
    const fk = fkByCol.get(c.name);
    if (fk) flags.push(`→${fk}`);

    if (c.name === "owner_email") flags.push("user-scope");
    if (c.name === "org_id") flags.push("org-scope");

    const flagStr = flags.length ? ` [${flags.join(", ")}]` : "";
    const commentStr = c.comment ? ` -- ${c.comment.replace(/\s+/g, " ")}` : "";
    return `    ${c.name} ${shortType(c.type)}${flagStr}${commentStr}`;
  });

  const header = table.comment
    ? `  ${table.name}  -- ${table.comment.replace(/\s+/g, " ")}`
    : `  ${table.name}`;

  return [header, ...cols].join("\n");
}

export async function loadSchemaPromptBlock(opts: {
  owner?: string | null;
  orgId?: string | null;
  databaseTools?: DatabaseToolsOption;
  /** @deprecated Use databaseTools instead. */
  hasRawDbTools?: boolean;
}): Promise<string> {
  const dbSchema = assertValidDbSchemaName(getAppConfig().database.schema);
  const dedicatedSchema = isDedicatedAppDbSchema(dbSchema);
  let tables: TableSchema[];
  try {
    tables = await getSchema(dbSchema);
  } catch {
    // DB not ready, or introspection blew up — don't take the chat down.
    return "";
  }

  if (tables.length === 0) return "";

  const CORE_TABLES = new Set([
    "application_state",
    "settings",
    "oauth_tokens",
    "sessions",
    "resources",
    "chat_threads",
    "_collab_docs",
    "usage_events",
    "usage_totals",
    "user",
    "account",
    "verification",
    "organization",
    "member",
    "invitation",
  ]);

  const templateTables = dedicatedSchema
    ? tables
    : tables.filter((t) => !CORE_TABLES.has(t.name));
  const coreTables = dedicatedSchema
    ? []
    : tables.filter((t) => CORE_TABLES.has(t.name));

  const lines: string[] = [];
  lines.push("<sql-database>");
  lines.push(
    "The app's state lives in PostgreSQL. The schema below is auto-introspected fresh each turn - treat it as authoritative.",
  );
  lines.push("");

  if (templateTables.length > 0) {
    lines.push("## Template tables");
    lines.push("");
    for (const t of templateTables) {
      lines.push(formatTable(t));
      lines.push("");
    }
  }

  if (coreTables.length > 0) {
    lines.push(
      "## Framework tables (auth, resources, chat threads, app-state, etc.) — usually read/written via dedicated tools, not raw SQL",
    );
    lines.push("");
    for (const t of coreTables) {
      lines.push(formatTable(t));
      lines.push("");
    }
  }

  const databaseToolsMode =
    opts.databaseTools === undefined && opts.hasRawDbTools !== undefined
      ? normalizeDatabaseToolsMode(opts.hasRawDbTools)
      : normalizeDatabaseToolsMode(opts.databaseTools);
  const hasRawDbTools = databaseToolsMode !== "off";
  const hasRawDbWriteTools = databaseToolsMode === "write";

  if (hasRawDbTools) {
    lines.push("## SQL tools");
    lines.push(
      "- `db-schema` — refresh the full schema with indexes and foreign keys",
    );
    lines.push(
      "- `db-query` — run a SELECT (read-only; results already filtered to the current user/org)",
    );
    if (hasRawDbWriteTools) {
      lines.push(
        "- `db-exec` — run INSERT / UPDATE / DELETE / REPLACE (writes already scoped; owner_email and org_id are auto-injected on INSERT). For multiple related writes, pass `statements` so they run in one transaction instead of separate tool calls. Schema changes are blocked.",
      );
      lines.push(
        "- `db-patch` — surgical search-and-replace on a large text column. Send `{find, replace}` pairs instead of the full new value. Use this for edits to large fields (documents, slide HTML, dashboard/form JSON) — it avoids re-sending multi-kilobyte strings and saves tokens. Targets exactly one row (narrow `--where` by primary key). Uses the same per-user/per-org scoping as db-exec.",
      );
    }
    lines.push("");
    lines.push("### When to pick which SQL tool");
    if (hasRawDbWriteTools) {
      lines.push(
        "- Set a short column outright, update multiple columns, or do computed updates (`calories = calories + 50`) → `db-exec UPDATE`.",
      );
      lines.push(
        '- Insert/update several rows as one logical operation → `db-exec` with `statements: \'[{"sql":"...","args":[...]}]\'` so the batch commits or rolls back together.',
      );
      lines.push(
        "- Change a small slice of a large text/JSON column → `db-patch`. Much cheaper token-wise than re-sending the whole column.",
      );
    } else {
      lines.push(
        "- Read data and inspect shape → `db-query` / `db-schema`. Raw SQL write tools are not available on this surface.",
      );
    }
    lines.push(
      "- A template-specific action exists for the table (`edit-document`, `update-slide`, etc.) → use that action. It encodes business rules and pushes live Yjs updates to any open collaborative editor; raw SQL does neither.",
    );
    lines.push(
      "- Read data → `db-query`. Never re-add `WHERE owner_email = ...` — scoping already applies it.",
    );
    lines.push("");
    lines.push("### External data sources vs the app database");
    lines.push(
      "The `db-*` tools ONLY query the app's own SQL database (the tables listed above). They do NOT reach external data warehouses, analytics platforms, or third-party services.",
    );
    lines.push(
      "If the user asks about tables that are NOT in the schema above, use the relevant provider, warehouse, MCP, or template action listed in your available tools. When provider-api-catalog/provider-api-docs/provider-api-request are available, use them for provider endpoints or filters that no first-class shortcut models.",
    );
    lines.push(
      "**Never use `db-query` for external data.** It will fail because those tables don't exist in the app database.",
    );
    lines.push("");
  } else {
    lines.push(
      "SQL is accessed through the template actions listed above. The schema is shown for context — so you understand the data model those actions operate on.",
    );
    lines.push("");
  }

  const ownerLine = opts.owner ? opts.owner : "(unresolved)";
  const orgLine = opts.orgId ? opts.orgId : "(none)";
  lines.push("## Data scoping (enforced at the SQL layer)");
  lines.push(`- Current user: \`${ownerLine}\``);
  lines.push(`- Current org:  \`${orgLine}\``);
  lines.push(
    "- Tables with an `owner_email` column are automatically filtered to the current user via temporary views before every query.",
  );
  lines.push(
    "- Tables with an `org_id` column are automatically filtered to the current org as well.",
  );
  lines.push(
    "- On INSERT, `owner_email` and `org_id` are auto-injected — do NOT set them manually.",
  );
  lines.push(
    "- Do NOT add `WHERE owner_email = ...` or `WHERE org_id = ...` to your queries — the filter is already applied, and re-adding it will confuse the scoped view.",
  );
  lines.push("</sql-database>");

  return "\n\n" + lines.join("\n");
}
