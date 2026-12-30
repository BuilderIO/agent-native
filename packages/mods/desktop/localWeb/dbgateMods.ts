import type { LocalWebMod } from "./types.ts";

// Every function here is served into the DbGate page as text, so each keeps its helpers inside.

/**
 * How many statements in one run can delete or overwrite whole tables: DROP, TRUNCATE, and UPDATE
 * or DELETE without a WHERE clause of their own. Quoting rules differ between engines and server
 * settings, so the text is read every plausible way and the highest count wins. When in doubt it asks.
 */
export function unfilteredWrites(
  sql: string,
  engine: string | undefined,
): number {
  type Token = {
    word: string;
    depth: number;
    lineStart: boolean;
    body: string;
  };
  type Rules = {
    escapes: boolean;
    mysql: boolean;
    nested: boolean;
    dollar: boolean;
    brackets: boolean;
  };
  const risky = /\b(delete|update|drop|truncate)\b/i;
  const known = engine !== undefined && engine !== "";
  const isMysql = known && /^(mysql|mariadb)@/.test(engine);
  const isPostgres = known && /^(postgres|cockroach|redshift)@/.test(engine);
  const mssql = !known || /^mssql@/.test(engine);
  const oracle = !known || /^oracle@/.test(engine);
  // DbGate cuts the text again before running it. A custom delimiter or terminator can turn a
  // comment or a later clause into its own statement, so those texts are never read as safe.
  const recut =
    /delimiter/i.test(sql) || /\bset\s+(term\b|sqlt(erminator)?\b)/i.test(sql);
  // Quoting the reader below does not know: dollar tags with other letters, Oracle's q'[...]', and
  // backticks where DbGate cuts inside them.
  const foreign =
    /\$[^$\s]*[^\x20-\x7e\s$][^$\s]*\$/.test(sql) ||
    (oracle && /(^|[^\w$'])n?q'/i.test(sql)) ||
    ((isPostgres || oracle) && sql.includes("`"));

  function lex(rules: Rules): Token[] | null {
    const tokens: Token[] = [];
    let depth = 0;
    const line: { start: boolean } = { start: true };
    let executable = 0;
    let i = 0;
    const push = (word: string, body = "") => {
      tokens.push({ word, depth, lineStart: line.start, body });
      line.start = false;
    };
    while (i < sql.length) {
      const c = sql.charAt(i);
      const next = sql.charAt(i + 1);
      if (mssql && line.start && /^GO[ \t]*(\r?\n|$)/i.test(sql.slice(i))) {
        depth = 0;
        push(";");
        i += 2;
      } else if (
        oracle &&
        line.start &&
        /^\/[ \t\r]*(\n|$)/.test(sql.slice(i))
      ) {
        // A slash on its own line ends a statement for DbGate on Oracle.
        depth = 0;
        push(";");
        i++;
      } else if (c === "\n") {
        line.start = true;
        i++;
      } else if (/\s/.test(c)) {
        i++;
      } else if (
        (c === "-" &&
          next === "-" &&
          (!rules.mysql || /^(\s|$)/.test(sql.slice(i + 2)))) ||
        (rules.mysql && c === "#")
      ) {
        const at = sql.indexOf("\n", i);
        i = at < 0 ? sql.length : at;
      } else if (executable > 0 && c === "*" && next === "/") {
        executable--;
        i += 2;
      } else if (
        rules.mysql &&
        c === "/" &&
        next === "*" &&
        /^M?!/.test(sql.slice(i + 2))
      ) {
        // MySQL and MariaDB run the text inside /*! ... */.
        i += 2 + (/^M?!\d*/.exec(sql.slice(i + 2))?.[0].length ?? 1);
        executable++;
      } else if (c === "/" && next === "*") {
        let level = 1;
        i += 2;
        while (i < sql.length && level > 0) {
          if (sql.startsWith("*/", i)) {
            level--;
            i += 2;
          } else if (rules.nested && sql.startsWith("/*", i)) {
            level++;
            i += 2;
          } else i++;
        }
        if (level > 0) return null;
      } else if (
        c === "'" ||
        c === '"' ||
        c === "`" ||
        (c === "[" && rules.brackets)
      ) {
        const close = c === "[" ? "]" : c;
        const from = ++i;
        let closed = false;
        while (i < sql.length && !closed) {
          if (rules.escapes && c !== "`" && c !== "[" && sql.charAt(i) === "\\")
            i += 2;
          else if (sql.charAt(i) === close && sql.charAt(i + 1) === close)
            i += 2;
          else closed = sql.charAt(i++) === close;
        }
        if (!closed) return null;
        push('""', sql.slice(from, i - 1));
      } else if (
        c === "$" &&
        rules.dollar &&
        /^\$([A-Za-z_]\w*)?\$/.test(sql.slice(i))
      ) {
        const tag = /^\$([A-Za-z_]\w*)?\$/.exec(sql.slice(i))?.[0] ?? "$$";
        const at = sql.indexOf(tag, i + tag.length);
        if (at < 0) return null;
        push('""', sql.slice(i + tag.length, at));
        i = at + tag.length;
      } else {
        const word = /^[\p{L}\p{N}_$@]+/u.exec(sql.slice(i))?.[0];
        if (word) {
          push(word.toUpperCase());
          i += word.length;
        } else {
          if (c === ")") depth--;
          push(c);
          if (c === "(") depth++;
          i++;
        }
      }
    }
    return tokens;
  }

  function filtered(tokens: Token[], at: number, depth: number): boolean {
    const starters = [
      "SELECT",
      "INSERT",
      "UPDATE",
      "DELETE",
      "DECLARE",
      "EXEC",
      "EXECUTE",
      "IF",
      "WHILE",
      "BEGIN",
      "PRINT",
      "DROP",
      "TRUNCATE",
      "CREATE",
      "ALTER",
      "MERGE",
      "USE",
    ];
    for (let j = at + 1; j < tokens.length; j++) {
      const token = tokens[j];
      if (!token || token.depth < depth) return false;
      if (token.depth > depth) continue;
      if (token.word === "WHERE") return true;
      if (token.word === ";") return false;
      if (starters.includes(token.word) && tokens[j + 1]?.word !== "(")
        return false;
    }
    return false;
  }

  function count(tokens: Token[]): number {
    let found = 0;
    let start = 0;
    for (let end = 0; end <= tokens.length; end++) {
      const boundary = tokens[end];
      if (boundary && !(boundary.word === ";" && boundary.depth === 0))
        continue;
      const statement = tokens.slice(start, end);
      start = end + 1;
      const first = statement[0]?.word;
      if (!first || first === "GRANT" || first === "REVOKE") continue;
      const has = (word: string) =>
        statement.some((token) => token.word === word);
      // SQL Server needs no semicolon, so EXEC can follow another statement.
      const dynamic = ["EXEC", "EXECUTE", "PREPARE", "SP_EXECUTESQL"];
      if (
        (first === "DO" || dynamic.some(has)) &&
        statement.some((token) => risky.test(token.body))
      )
        found++;
      // A plain EXPLAIN only plans. EXPLAIN ANALYZE runs the statement.
      if (first === "EXPLAIN" && !has("ANALYZE") && !has("ANALYSE") && !mssql)
        continue;
      const trigger = first === "CREATE" && has("TRIGGER");
      statement.forEach((token, index) => {
        const verb = token.word;
        if (!["UPDATE", "DELETE", "DROP", "TRUNCATE"].includes(verb)) return;
        const previous = statement[index - 1]?.word ?? "";
        const following = statement[index + 1]?.word ?? "";
        if (trigger && ["AFTER", "BEFORE", "OF", "OR"].includes(previous))
          return;
        if (verb === "DROP") {
          // Only ON COMMIT DROP is a table option. COMMIT followed by DROP is two statements.
          if (previous !== "COMMIT" || statement[index - 2]?.word !== "ON")
            found++;
          return;
        }
        if (verb === "TRUNCATE") {
          // TRUNCATE(x, 2) rounds a number.
          if (following !== "(") found++;
          return;
        }
        const before = statement[index - 2]?.word ?? "";
        // SELECT ... FOR UPDATE and a policy's FOR clause write nothing. MariaDB's SET STATEMENT
        // ... FOR DELETE does.
        if (
          previous === "FOR" &&
          (first === "CREATE" ||
            first === "ALTER" ||
            (verb === "UPDATE" && first !== "SET" && has("SELECT")))
        )
          return;
        if (previous === "KEY" && (before === "NO" || before === "DUPLICATE"))
          return;
        if (previous === "ON" && (first === "CREATE" || first === "ALTER"))
          return;
        if (previous === "DO" && following === "SET") return;
        if (!filtered(statement, index, token.depth)) found++;
      });
    }
    return found;
  }

  const either = [false, true];
  let highest = 0;
  let unclear = false;
  for (const escapes of either)
    // DbGate does not read # as a comment when it cuts MySQL text, so MySQL text is read both ways.
    for (const mysql of known && !isMysql ? [false] : either)
      for (const nested of known ? [isPostgres || mssql] : either)
        for (const dollar of known ? [isPostgres] : either) {
          // SQLite takes [name] as a quoted name, and DbGate may cut inside it, so read both ways.
          for (const brackets of !known || /^sqlite@/.test(engine)
            ? either
            : [mssql]) {
            const tokens = lex({ escapes, mysql, nested, dollar, brackets });
            if (tokens) highest = Math.max(highest, count(tokens));
            else unclear = true;
          }
        }
  const doubt = unclear || recut || foreign;
  return doubt && risky.test(sql) ? Math.max(highest, 1) : highest;
}

/**
 * The plain EXPLAIN for one SELECT, or the reason there is none. It does not try to understand
 * quoting: any semicolon in the statement or any other first word is refused, so a second statement
 * or ANALYZE can never be sent. DbGate splits the text again and also honors DELIMITER, so that word is refused
 * wherever it appears. The database runs it in a read-only session. Never ANALYZE.
 */
export function explainQuery(
  sql: string,
  engine: string,
): { query?: string; error?: string } {
  const prefix = /^postgres@/.test(engine)
    ? "EXPLAIN (FORMAT JSON) "
    : /^(mysql|mariadb)@/.test(engine)
      ? "EXPLAIN "
      : /^sqlite@/.test(engine)
        ? "EXPLAIN QUERY PLAN "
        : null;
  if (!prefix)
    return {
      error: "Explain plan supports PostgreSQL, MySQL, MariaDB and SQLite.",
    };
  if (/delimiter/i.test(sql))
    return {
      error: "Explain plan cannot run text that contains the word DELIMITER.",
    };
  // Comments ahead of the statement are dropped, never sent. MySQL's /*! ... */ is not a comment.
  const comments = /^(mysql|mariadb)@/.test(engine)
    ? /^(\s+|(--|#)[^\n]*|\/\*(?!M?!)[\s\S]*?\*\/)+/
    : /^(\s+|--[^\n]*|\/\*[\s\S]*?\*\/)+/;
  const statement = sql.replace(comments, "").trim().replace(/;$/, "").trim();
  if (!/^(SELECT|WITH)\b/i.test(statement))
    return {
      error: "Select one statement that starts with SELECT or WITH.",
    };
  if (statement.includes(";"))
    return {
      error:
        "Explain plan cannot run a semicolon inside a statement, even in quotes or a comment, because DbGate could cut it into a second statement.",
    };
  return { query: prefix + statement };
}

/** The part of DbGate's API a plan needs. Desktop and the built-in patch each supply one. */
export type DbgateApi = {
  ready: () => Promise<void>;
  call: (route: string, body: object) => Promise<unknown>;
  on: (event: string, handler: (data: unknown) => void) => () => void;
};

/**
 * Runs one EXPLAIN on a connection of its own, inside a read-only transaction that is always rolled
 * back, then closes that connection.
 */
export async function planInSession(
  api: DbgateApi,
  request: {
    conid: string;
    database: string | undefined;
    engine: string;
    query: string;
  },
): Promise<{ rows?: unknown[]; error?: string }> {
  const text = (value: unknown, key: string): string | undefined => {
    if (typeof value !== "object" || value === null) return undefined;
    const found: unknown = Reflect.get(value, key);
    return typeof found === "string" ? found : undefined;
  };
  const connection = await api.call("connections/get", {
    conid: request.conid,
  });
  const password = text(connection, "passwordMode");
  if (password === "askPassword" || password === "askUser")
    return { error: "Explain plan needs a connection with a saved password." };
  await api.ready();
  const created = await api.call("sessions/create", {
    conid: request.conid,
    database: request.database,
  });
  const sesid = text(created, "sesid");
  if (!sesid)
    return {
      error: text(created, "errorMessage") ?? "DbGate could not connect.",
    };

  const run = (sql: string) =>
    new Promise<{ jslid: string | undefined; errors: string[] }>(
      (resolve, reject) => {
        const errors: string[] = [];
        let jslid: string | undefined;
        const stops: (() => void)[] = [];
        const stop = () => {
          for (const off of stops) off();
          clearTimeout(timer);
        };
        const done = () => {
          stop();
          resolve({ jslid, errors });
        };
        const fail = (error: unknown) => {
          stop();
          reject(error);
        };
        const timer = setTimeout(
          () => fail(new Error("The database did not answer.")),
          20_000,
        );
        stops.push(
          api.on("session-recordset-" + sesid, (data) => {
            jslid = text(data, "jslid");
          }),
          api.on("session-info-" + sesid, (data) => {
            if (text(data, "severity") === "error")
              errors.push(
                text(data, "message") ?? "The database refused the query.",
              );
          }),
          api.on("session-done-" + sesid, done),
          api.on("session-closed-" + sesid, () =>
            fail(new Error("DbGate could not connect.")),
          ),
        );
        // raw-sql-ok: the person's own single statement, or the fixed read-only statements below
        api.call("sessions/execute-query", { sesid, sql }).then((answer) => {
          const refused = text(answer, "errorMessage");
          if (refused) fail(new Error(refused));
        }, fail);
      },
    );

  // A DROP ends a MySQL transaction by itself, so MySQL and MariaDB also get a read-only session.
  const [enter, leave] = /^postgres@/.test(request.engine)
    ? [["BEGIN TRANSACTION READ ONLY"], ["ROLLBACK"]]
    : /^(mysql|mariadb)@/.test(request.engine)
      ? [
          ["SET SESSION TRANSACTION READ ONLY", "START TRANSACTION READ ONLY"],
          ["ROLLBACK", "SET SESSION TRANSACTION READ WRITE"],
        ]
      : [["PRAGMA query_only = ON"], ["PRAGMA query_only = OFF"]];
  try {
    for (const sql of enter) {
      const started = await run(sql);
      if (started.errors.length) return { error: started.errors.join(" ") };
    }
    const result = await run(request.query);
    if (result.errors.length) return { error: result.errors.join(" ") };
    if (!result.jslid) return { error: "The database returned no plan." };
    const rows = await api.call("jsldata/get-rows", {
      jslid: result.jslid,
      offset: 0,
      limit: 500,
    });
    return Array.isArray(rows) && rows.length
      ? { rows }
      : { error: "The database returned no plan." };
  } finally {
    // Each step runs even when one before it failed, and none of them hides the first error.
    for (const sql of leave) await run(sql).catch(() => undefined);
    // Closing the connection also rolls back anything still open.
    await api.call("sessions/kill", { sesid }).catch(() => undefined);
  }
}

export type PlanStep = {
  depth: number;
  title: string;
  access: "full" | "fullIndex" | "index" | "join" | "other";
  detail: string;
  rows?: number | undefined;
  cost?: number | undefined;
};

/** The engine's answer as indented steps. */
export function readPlan(engine: string, rows: unknown[]): PlanStep[] {
  const record = (value: unknown): Record<string, unknown> =>
    typeof value === "object" && value !== null
      ? Object.fromEntries(Object.entries(value))
      : {};
  const text = (value: unknown): string =>
    typeof value === "string" || typeof value === "number" ? String(value) : "";
  const amount = (value: unknown): number | undefined =>
    value === undefined || value === null || value === ""
      ? undefined
      : Number(value);
  const steps: PlanStep[] = [];
  function postgresSteps(node: Record<string, unknown>, depth: number) {
    const type = text(node["Node Type"]);
    const relation = text(node["Relation Name"]);
    const join = text(node["Join Type"]);
    const index = text(node["Index Name"]);
    const title = join && /Join|Loop/.test(type) ? `${type} (${join})` : type;
    steps.push({
      depth,
      title: relation ? `${title} on ${relation}` : title,
      access: /Seq Scan/.test(type)
        ? "full"
        : /Index|Bitmap Heap/.test(type)
          ? node["Index Cond"] || node["Recheck Cond"]
            ? "index"
            : "fullIndex"
          : /Join|Nested Loop/.test(type)
            ? "join"
            : "other",
      detail: [
        index && `index ${index}`,
        text(node["Index Cond"]),
        text(node["Hash Cond"]),
        text(node["Merge Cond"]),
        text(node["Join Filter"]),
        text(node["Filter"]),
      ]
        .filter(Boolean)
        .join(" · "),
      rows: amount(node["Plan Rows"]),
      cost: amount(node["Total Cost"]),
    });
    const children: unknown = node["Plans"];
    if (Array.isArray(children))
      for (const child of children) postgresSteps(record(child), depth + 1);
  }
  if (/^postgres@/.test(engine)) {
    let plan: unknown = Object.values(record(rows[0]))[0];
    if (typeof plan === "string") plan = JSON.parse(plan);
    const root = Array.isArray(plan) ? record(plan[0])["Plan"] : undefined;
    if (root) postgresSteps(record(root), 0);
  } else if (/^(mysql|mariadb)@/.test(engine)) {
    for (const value of rows) {
      const row = record(value);
      const type = text(row["type"]);
      const table = text(row["table"]);
      const key = text(row["key"]);
      const ref = text(row["ref"]);
      steps.push({
        depth: 0,
        title: table
          ? `${table}${type ? ` (${type})` : ""}`
          : text(row["Extra"]) || text(row["select_type"]),
        access:
          type === "ALL"
            ? "full"
            : type === "index"
              ? "fullIndex"
              : key
                ? "index"
                : "other",
        detail: [
          text(row["select_type"]),
          key && `index ${key}`,
          ref && `matched on ${ref}`,
          text(row["Extra"]),
        ]
          .filter(Boolean)
          .join(" · "),
        rows: amount(row["rows"]),
      });
    }
  } else if (/^sqlite@/.test(engine)) {
    const depths = new Map<number, number>();
    for (const value of rows) {
      const row = record(value);
      const parent = depths.get(Number(row["parent"]));
      const depth = parent === undefined ? 0 : parent + 1;
      depths.set(Number(row["id"]), depth);
      const title = text(row["detail"]);
      steps.push({
        depth,
        title,
        access: /^SCAN .*USING .*INDEX/.test(title)
          ? "fullIndex"
          : /^SCAN (?!CONSTANT|SUBQUERY|\()/.test(title)
            ? "full"
            : /^SEARCH /.test(title)
              ? "index"
              : "other",
        detail: "",
      });
    }
  }
  return steps;
}

/** DbGate's own API as the page reaches it, with an event stream of the mod's own. */
function dbgatePage(nativeFetch: typeof fetch): DbgateApi {
  const stream = "an-" + crypto.randomUUID();
  const address = (route: string) =>
    new URL(route, new URL(".", location.href));
  let source: EventSource | undefined;
  const events = () =>
    // request-storm-allow: DbGate sends query results only over its own stream; one per page, opened on the first Explain.
    (source ??= new EventSource(address("stream?strmid=" + stream)));
  return {
    ready: () =>
      new Promise((resolve, reject) => {
        const open = events();
        if (open.readyState === EventSource.OPEN) return resolve();
        open.addEventListener("open", () => resolve(), { once: true });
        open.addEventListener(
          "error",
          () => reject(new Error("DbGate is not answering.")),
          {
            once: true,
          },
        );
      }),
    call: async (route, body) => {
      const token = localStorage.getItem("accessToken");
      const response = await nativeFetch(address(route), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-dbgate-strmid": stream,
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify(body),
      });
      if (!response.ok)
        throw new Error("DbGate answered " + response.status + ".");
      return response.json();
    },
    on: (event, handler) => {
      const open = events();
      const listen = (message: MessageEvent) =>
        handler(JSON.parse(String(message.data)));
      open.addEventListener(event, listen);
      return () => open.removeEventListener(event, listen);
    },
  };
}

/** A connection's engine, or nothing when DbGate cannot say. */
function dbgateEngines(api: DbgateApi) {
  const engines = new Map<string, string>();
  return async (conid: unknown): Promise<string | undefined> => {
    if (typeof conid !== "string" || !conid) return undefined;
    const cached = engines.get(conid);
    if (cached) return cached;
    try {
      const connection = await api.call("connections/get", { conid });
      if (typeof connection !== "object" || connection === null)
        return undefined;
      const engine: unknown = Reflect.get(connection, "engine");
      if (typeof engine !== "string") return undefined;
      engines.set(conid, engine);
      return engine;
    } catch (error) {
      console.warn(
        "DbGate did not say which engine this is, so every rule is applied.",
        error,
      );
      return undefined;
    }
  };
}

function installGuard(
  count: typeof unfilteredWrites,
  page: typeof dbgatePage,
  engines: typeof dbgateEngines,
) {
  const nativeFetch = window.fetch.bind(window);
  const api = page(nativeFetch);
  const engineOf = engines(api);
  const sessions = new Map<string, { conid: string; database?: string }>();
  // One question at a time: every run gets its own answer.
  let queue: Promise<unknown> = Promise.resolve();

  const field = (value: unknown, key: string): string | undefined => {
    if (typeof value !== "object" || value === null) return undefined;
    const found: unknown = Reflect.get(value, key);
    return typeof found === "string" ? found : undefined;
  };

  // The connection and database the statement would run on, to name them in the question.
  const targetOf = async (conid?: string, database?: string) => {
    if (!conid) return "";
    try {
      const connection = await api.call("connections/get", { conid });
      const name =
        field(connection, "displayName") ||
        field(connection, "server") ||
        field(connection, "databaseFile");
      return [name, database].filter(Boolean).join(" / ");
    } catch (error) {
      console.warn("DbGate did not name this connection.", error);
      return "";
    }
  };

  const show = (statements: number, sql: string, target: string) =>
    new Promise<boolean>((resolve) => {
      const dialog = document.createElement("dialog");
      dialog.dataset["anDbgateConfirm"] = "";
      dialog.style.cssText =
        "max-width:420px;padding:20px;border-radius:8px;border:1px solid var(--theme-generic-font-grayed,#888);background:var(--theme-modal-background,Canvas);color:var(--theme-generic-font,CanvasText);font:inherit";
      const add = (
        tag: string,
        content: string,
        style: string,
        parent: HTMLElement,
      ) => {
        const node = document.createElement(tag);
        node.textContent = content;
        node.style.cssText = style;
        parent.append(node);
        return node;
      };
      add("h3", "Run this?", "margin:0 0 8px", dialog);
      add(
        "p",
        statements === 1
          ? "This can delete or change every row in a table, or remove it."
          : statements +
              " statements here can delete or change whole tables, or remove them.",
        "",
        dialog,
      );
      if (target) add("p", "Connection: " + target, "font-weight:600", dialog);
      add(
        "pre",
        sql,
        "white-space:pre-wrap;max-height:90px;overflow:auto;opacity:.75",
        dialog,
      );
      const row = add(
        "div",
        "",
        "display:flex;gap:8px;justify-content:flex-end",
        dialog,
      );
      const done = (run: boolean) => {
        dialog.remove();
        resolve(run);
      };
      const cancel = add("button", "Cancel", "", row);
      cancel.dataset["choice"] = "cancel";
      cancel.autofocus = true;
      cancel.addEventListener("click", () => done(false));
      const run = add("button", "Run anyway", "", row);
      run.dataset["choice"] = "run";
      run.addEventListener("click", () => done(true));
      dialog.addEventListener("cancel", () => done(false));
      document.body.append(dialog);
      dialog.showModal();
    });

  const ask = (statements: number, sql: string, target: string) => {
    const answer = queue.then(() => show(statements, sql, target));
    queue = answer;
    return answer;
  };

  window.fetch = async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    let body: unknown;
    try {
      body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    } catch {
      body = undefined;
    }
    const sql = field(body, "sql");
    if (
      /\/(sessions\/execute-query|database-connections\/execute-session-query)$/.test(
        url,
      ) &&
      sql
    ) {
      const session = field(body, "sesid");
      const opened = session ? sessions.get(session) : undefined;
      const conid = opened?.conid ?? field(body, "conid");
      const engine = await engineOf(conid);
      const statements = count(sql, engine);
      // On Cancel the server gets empty text. DbGate splits it into no statement, so the database
      // is sent nothing and the tab finishes. A comment is an error on SQLite.
      if (
        statements > 0 &&
        !(await ask(
          statements,
          sql,
          await targetOf(conid, opened?.database ?? field(body, "database")),
        ))
      )
        init = {
          ...init,
          body: JSON.stringify(Object.assign({}, body, { sql: "" })),
        };
    }
    const response = await nativeFetch(input, init);
    const conid = field(body, "conid");
    if (/\/sessions\/create$/.test(url) && conid && response.ok) {
      // Read before DbGate does, so the session is known by the time it sends the query.
      const sesid = field(await response.clone().json(), "sesid");
      if (sesid)
        sessions.set(sesid, { conid, database: field(body, "database") });
    }
    return response;
  };
}

function installExplain(
  prepare: typeof explainQuery,
  plan: typeof planInSession,
  read: typeof readPlan,
  page: typeof dbgatePage,
  engines: typeof dbgateEngines,
) {
  const api = page(window.fetch.bind(window));
  const engineOf = engines(api);
  type Editor = { getSelectedText: () => string; getValue: () => string };
  type Tab = { conid: string | undefined; database: string | undefined };

  const labels = {
    full: "Full table scan",
    fullIndex: "Full index scan",
    index: "Uses index",
    join: "Join",
    other: "",
  };

  function show(title: string, sql: string, steps: PlanStep[]) {
    const dialog = document.createElement("dialog");
    dialog.dataset["anDbgatePlan"] = "";
    dialog.style.cssText =
      "width:min(640px,90vw);max-height:80vh;overflow:auto;padding:20px;border-radius:8px;border:1px solid var(--theme-generic-font-grayed,#888);background:var(--theme-modal-background,Canvas);color:var(--theme-generic-font,CanvasText);font:inherit";
    const add = (
      tag: string,
      content: string,
      style = "",
      parent: HTMLElement = dialog,
    ) => {
      const node = document.createElement(tag);
      node.textContent = content;
      node.style.cssText = style;
      parent.append(node);
      return node;
    };
    add("h3", title, "margin:0 0 8px");
    add(
      "pre",
      sql,
      "white-space:pre-wrap;max-height:90px;overflow:auto;opacity:.75",
    );
    for (const step of steps) {
      const row = add(
        "div",
        "",
        "margin:0 0 10px;padding-left:" + step.depth * 20 + "px",
      );
      add("b", step.title, "", row);
      if (labels[step.access])
        add(
          "span",
          labels[step.access],
          "margin-left:8px;padding:0 6px;border:1px solid currentColor;border-radius:3px;font-size:85%",
          row,
        );
      const facts = [
        step.rows === undefined ? "" : "~" + step.rows + " rows",
        step.cost === undefined ? "" : "cost " + step.cost,
        step.detail,
      ];
      add("div", facts.filter(Boolean).join(" · "), "opacity:.7", row);
    }
    add("button", "Close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  }
  const say = (sql: string, message: string) =>
    show("Explain plan", sql, [
      { depth: 0, title: message, access: "other", detail: "" },
    ]);

  const field = (value: unknown, key: string): unknown =>
    typeof value === "object" && value !== null
      ? Reflect.get(value, key)
      : undefined;

  // DbGate keeps its open tabs in IndexedDB. Nothing is stored there until a tab is saved.
  const activeTab = () =>
    new Promise<Tab | undefined>((resolve, reject) => {
      const open = indexedDB.open("localforage");
      open.onerror = () =>
        reject(new Error("DbGate's open tabs could not be read."));
      open.onsuccess = () => {
        const database = open.result;
        if (!database.objectStoreNames.contains("keyvaluepairs")) {
          database.close();
          return resolve(undefined);
        }
        const store = database
          .transaction("keyvaluepairs")
          .objectStore("keyvaluepairs");
        const all = store.getAll();
        const keys = store.getAllKeys();
        store.transaction.oncomplete = () => {
          database.close();
          const at = keys.result.findIndex((key) =>
            String(key).startsWith("openedTabs"),
          );
          const tabs: unknown = all.result[at];
          const selected: unknown = Array.isArray(tabs)
            ? tabs.find(
                (tab) => field(tab, "selected") && !field(tab, "closedTime"),
              )
            : undefined;
          const props = field(selected, "props");
          const conid = field(props, "conid");
          const name = field(props, "database");
          resolve({
            conid: typeof conid === "string" ? conid : undefined,
            database: typeof name === "string" ? name : undefined,
          });
        };
      };
    });

  const editorText = () => {
    // DbGate hides the other tabs' editors with visibility, so they still take up space.
    const host = [
      ...document.querySelectorAll<HTMLElement>(".ace_editor"),
    ].find((node) => node.checkVisibility({ visibilityProperty: true }));
    const editor = field(field(host, "env"), "editor") as Editor | undefined;
    return editor?.getSelectedText() || editor?.getValue() || "";
  };

  async function explain() {
    const sql = editorText();
    try {
      const tab = await activeTab();
      if (!tab?.conid)
        return say(sql, "Choose a connection for this query first.");
      const engine = (await engineOf(tab.conid)) ?? "";
      const { query, error } = prepare(sql, engine); // raw-sql-ok: explains the person's own single read-only statement
      if (!query) return say(sql, error ?? "");
      const result = await plan(api, {
        conid: tab.conid,
        database: tab.database,
        engine,
        query,
      });
      if (!result.rows) return say(sql, result.error ?? "");
      show(
        "Explain plan · estimates, the query was not run",
        sql,
        read(engine, result.rows),
      );
    } catch (error) {
      say(sql, error instanceof Error ? error.message : "Explain plan failed.");
    }
  }

  let busy = false;
  const place = () => {
    for (const run of document.querySelectorAll<HTMLElement>(
      '[data-testid="QueryTab_executeButton"]',
    )) {
      const strip = run.parentElement;
      if (!strip || strip.querySelector("[data-an-dbgate-explain]")) continue;
      const button = document.createElement(run.tagName);
      button.className = run.className;
      // The class is for the left half of a split button, so close its right side.
      button.style.cssText =
        "border-right:var(--theme-toolstrip-button-border);border-radius:4px;margin:0 4px";
      button.dataset["anDbgateExplain"] = "";
      button.textContent = "Explain plan";
      button.addEventListener("click", () => {
        if (busy) return;
        busy = true;
        void explain().finally(() => {
          busy = false;
        });
      });
      strip.append(button);
    }
  };
  place();
  new MutationObserver(place).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
}

export const dbgateMods: readonly LocalWebMod[] = [
  {
    id: "confirm-writes",
    name: "Confirm before writes",
    description:
      "Ask before DROP, TRUNCATE, or an UPDATE or DELETE without WHERE runs from a query.",
    script: `(${installGuard})(${unfilteredWrites}, ${dbgatePage}, ${dbgateEngines});`,
  },
  {
    id: "explain-plan",
    name: "Explain plan",
    description:
      "See whether a query scans a table or uses an index before you run it.",
    script: `(${installExplain})(${explainQuery}, ${planInSession}, ${readPlan}, ${dbgatePage}, ${dbgateEngines});`,
  },
];
