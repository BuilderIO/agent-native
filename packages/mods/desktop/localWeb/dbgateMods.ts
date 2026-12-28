import type { LocalWebMod } from "./types.ts";

// Both functions are served into the DbGate page as text, so each keeps its helpers inside.

/** Statements in one run that UPDATE or DELETE without a WHERE clause of their own. */
export function unfilteredWrites(sql: string, engine: string): number {
  const mysql = /^(mysql|mariadb)@/.test(engine);
  const postgres = /^(postgres|cockroach|redshift)@/.test(engine);
  const mssql = /^mssql@/.test(engine);
  const tokens: { word: string; depth: number; lineStart: boolean }[] = [];
  let depth = 0;
  let lineStart = true;
  let i = 0;
  const push = (word: string) => {
    tokens.push({ word, depth, lineStart });
    lineStart = false;
  };
  while (i < sql.length) {
    const c = sql[i]!;
    const next = sql[i + 1];
    if (mssql && lineStart && /^GO[ \t]*(\r?\n|$)/i.test(sql.slice(i))) {
      tokens.push({ word: ";", depth: (depth = 0), lineStart });
      i += 2;
    } else if (c === "\n") {
      lineStart = true;
      i++;
    } else if (/\s/.test(c)) {
      i++;
    } else if (
      (c === "-" &&
        next === "-" &&
        (!mysql || /^(\s|$)/.test(sql.slice(i + 2)))) ||
      (mysql && c === "#")
    ) {
      const at = sql.indexOf("\n", i);
      i = at < 0 ? sql.length : at;
    } else if (c === "/" && next === "*") {
      let level = 1;
      i += 2;
      while (i < sql.length && level) {
        if (sql.startsWith("*/", i)) {
          level--;
          i += 2;
        } else if (postgres && sql.startsWith("/*", i)) {
          level++;
          i += 2;
        } else i++;
      }
    } else if (c === "'" || c === '"' || c === "`" || (c === "[" && mssql)) {
      const close = c === "[" ? "]" : c;
      const escapes = mysql || (c === "'" && /^e$/i.test(sql[i - 1] ?? ""));
      i++;
      while (i < sql.length) {
        if (escapes && sql[i] === "\\") i += 2;
        else if (sql[i] === close && sql[i + 1] === close) i += 2;
        else if (sql[i++] === close) break;
      }
      push('""');
    } else if (
      c === "$" &&
      postgres &&
      /^\$([A-Za-z_]\w*)?\$/.test(sql.slice(i))
    ) {
      const tag = sql.slice(i).match(/^\$([A-Za-z_]\w*)?\$/)![0];
      const at = sql.indexOf(tag, i + tag.length);
      i = at < 0 ? sql.length : at + tag.length;
      push('""');
    } else if (/[\p{L}\p{N}_$@]/u.test(c)) {
      const word = sql.slice(i).match(/^[\p{L}\p{N}_$@]+/u)![0];
      i += word.length;
      push(word.toUpperCase());
    } else {
      if (c === ")") depth--;
      push(c);
      if (c === "(") depth++;
      i++;
    }
  }

  const statements: (typeof tokens)[] = [[]];
  for (const token of tokens) {
    const current = statements[statements.length - 1]!;
    const routine =
      current[0]?.word === "CREATE" || current[0]?.word === "ALTER";
    if (token.word === ";" && token.depth === 0 && !routine)
      statements.push([]);
    else current.push(token);
  }

  return statements.filter((statement) => {
    const first = statement[0]?.word;
    if (!first || ["CREATE", "ALTER", "GRANT", "REVOKE"].includes(first))
      return false;
    const analyzed =
      first === "EXPLAIN" &&
      statement.some((x) => x.word === "ANALYZE" || x.word === "ANALYSE");
    if (first === "EXPLAIN" && !analyzed) return false;
    return statement.some((token, index) => {
      if (token.word !== "UPDATE" && token.word !== "DELETE") return false;
      const previous = statement[index - 1]?.word ?? "";
      const verb =
        index === 0 ||
        previous === "(" ||
        (first === "WITH" && token.depth === 0 && previous === ")") ||
        (analyzed && !["FOR", "KEY"].includes(previous)) ||
        (mssql &&
          token.lineStart &&
          !["ON", "FOR", "THEN", "AFTER", "OF", "OR", ",", "GRANT"].includes(
            previous,
          ));
      if (!verb) return false;
      for (
        let j = index + 1;
        j < statement.length && statement[j]!.depth >= token.depth;
        j++
      ) {
        if (
          statement[j]!.depth === token.depth &&
          statement[j]!.word === "WHERE"
        )
          return false;
      }
      return true;
    });
  }).length;
}

/** The plain EXPLAIN for one read-only SELECT, or the reason there is none. Never ANALYZE. */
export function explainQuery(
  sql: string,
  engine: string,
): { query?: string; error?: string } {
  const mysql = /^(mysql|mariadb)@/.test(engine);
  const prefix = /^postgres@/.test(engine)
    ? "EXPLAIN (FORMAT JSON) "
    : mysql
      ? "EXPLAIN "
      : /^sqlite@/.test(engine)
        ? "EXPLAIN QUERY PLAN "
        : null;
  const pattern = mysql
    ? /'(?:\\[\s\S]|''|[^'\\])*'|"(?:\\[\s\S]|""|[^"\\])*"|`(?:``|[^`])*`|#[^\n]*|--(?=\s|$)[^\n]*|\/\*(?!!)[\s\S]*?\*\//g
    : /'(?:''|[^'])*'|"(?:""|[^"])*"|`(?:``|[^`])*`|(\$(?:[A-Za-z_]\w*)?\$)[\s\S]*?\1|--[^\n]*|\/\*[\s\S]*?\*\//g;
  const statement = sql.trim().replace(/;\s*$/, "");
  const bare = statement.replace(pattern, " _ ").toUpperCase().trim();
  if (!prefix)
    return {
      error: "Explain plan supports PostgreSQL, MySQL, MariaDB and SQLite.",
    };
  if (
    !/^[(\s_]*(SELECT|WITH)\b/.test(bare) ||
    /;|\/\*!|\b(INSERT|DELETE|MERGE|INTO|ANALYZE|ANALYSE)\b/.test(bare) ||
    /\bUPDATE\b/.test(bare.replace(/\bFOR\s+(NO\s+KEY\s+)?UPDATE\b/g, ""))
  )
    return { error: "Explain plan accepts a single read-only SELECT query." };
  return { query: prefix + statement };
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
export function readPlan(engine: string, rows: any[]): PlanStep[] {
  const dialect = /^postgres@/.test(engine)
    ? "postgres"
    : /^sqlite@/.test(engine)
      ? "sqlite"
      : /^(mysql|mariadb)@/.test(engine)
        ? "mysql"
        : null;
  const steps: PlanStep[] = [];
  function postgresSteps(node: any, depth: number, steps: PlanStep[]) {
    const type: string = node["Node Type"];
    const relation = node["Relation Name"]
      ? ` on ${node["Relation Name"]}`
      : "";
    const index = node["Index Name"];
    steps.push({
      depth,
      title: `${node["Join Type"] && /Join|Loop/.test(type) ? `${type} (${node["Join Type"]})` : type}${relation}`,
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
        node["Index Cond"],
        node["Hash Cond"],
        node["Merge Cond"],
        node["Join Filter"],
        node["Filter"],
      ]
        .filter(Boolean)
        .join(" · "),
      rows: node["Plan Rows"],
      cost: node["Total Cost"],
    });
    for (const child of node.Plans ?? [])
      postgresSteps(child, depth + 1, steps);
  }
  if (dialect === "postgres") {
    let plan = Object.values(rows[0] ?? {})[0] as any;
    if (typeof plan === "string") plan = JSON.parse(plan);
    if (plan?.[0]?.Plan) postgresSteps(plan[0].Plan, 0, steps);
  } else if (dialect === "mysql") {
    for (const row of rows) {
      const type = row.type ?? "";
      steps.push({
        depth: 0,
        title: row.table
          ? `${row.table}${type ? ` (${type})` : ""}`
          : row.Extra || row.select_type,
        access:
          type === "ALL"
            ? "full"
            : type === "index"
              ? "fullIndex"
              : row.key
                ? "index"
                : "other",
        detail: [
          row.select_type,
          row.key && `index ${row.key}`,
          row.ref && `matched on ${row.ref}`,
          row.Extra,
        ]
          .filter(Boolean)
          .join(" · "),
        rows: row.rows == null ? undefined : Number(row.rows),
      });
    }
  } else if (dialect === "sqlite") {
    const depths = new Map<number, number>();
    for (const row of rows) {
      const parent = depths.get(Number(row.parent));
      const depth = parent === undefined ? 0 : parent + 1;
      depths.set(Number(row.id), depth);
      const title = String(row.detail);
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

/* oxlint-disable unicorn/consistent-function-scoping -- The page receives this function as text. */
function installGuard(count: typeof unfilteredWrites) {
  const nativeFetch = window.fetch.bind(window);
  const engines = new Map<string, string>();
  async function engineOf(conid: string): Promise<string> {
    if (!engines.has(conid)) {
      const token = localStorage.getItem("accessToken");
      const value = await nativeFetch(
        new URL("connections/get", new URL(".", location.href)),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: "Bearer " + token } : {}),
          },
          body: JSON.stringify({ conid }),
        },
      )
        .then((r) => r.json())
        .catch(() => null);
      if (value?.engine) engines.set(conid, value.engine);
    }
    return engines.get(conid) ?? "";
  }
  const sessions = new Map<string, string>();
  let asking: Promise<boolean> | null = null;

  function ask(): Promise<boolean> {
    return (asking ??= new Promise((resolve) => {
      const dialog = document.createElement("dialog");
      dialog.dataset.anDbgateConfirm = "";
      dialog.style.cssText =
        "max-width:420px;padding:20px;border-radius:8px;border:1px solid var(--theme-generic-font-grayed,#888);background:var(--theme-modal-background,Canvas);color:var(--theme-generic-font,CanvasText);font:inherit";
      dialog.innerHTML =
        "<h3 style='margin:0 0 8px'>Run without WHERE?</h3><p>This can change or delete every row in the table.</p><div style='display:flex;gap:8px;justify-content:flex-end'><button data-choice='cancel' autofocus>Cancel</button><button data-choice='run'>Run anyway</button></div>";
      const done = (run: boolean) => {
        dialog.remove();
        asking = null;
        resolve(run);
      };
      dialog.addEventListener("cancel", () => done(false));
      dialog.addEventListener("click", (event) => {
        const choice = (event.target as HTMLElement).dataset.choice;
        if (choice) done(choice === "run");
      });
      document.body.append(dialog);
      dialog.showModal();
    }));
  }

  window.fetch = async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    let body: any;
    try {
      body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    } catch {
      body = undefined;
    }
    if (
      /\/(sessions\/execute-query|database-connections\/execute-session-query)$/.test(
        url,
      ) &&
      body?.sql
    ) {
      const engine = await engineOf(sessions.get(body.sesid) ?? body.conid);
      // The server is sent a comment when the person cancels, so the tab finishes normally.
      if (count(body.sql, engine) > 0 && !(await ask()))
        init = {
          ...init,
          body: JSON.stringify({
            ...body,
            sql: "-- Cancelled. Nothing was run.",
          }),
        };
    }
    const response = await nativeFetch(input, init);
    if (/\/sessions\/create$/.test(url) && body?.conid) {
      // Read before DbGate does, so the session is known by the time it sends the query.
      const value = await response
        .clone()
        .json()
        .catch(() => null);
      if (value?.sesid) sessions.set(value.sesid, body.conid);
    }
    return response;
  };
}

function installExplain(prepare: typeof explainQuery, read: typeof readPlan) {
  const nativeFetch = window.fetch.bind(window);
  const engines = new Map<string, string>();
  async function engineOf(conid: string): Promise<string> {
    if (!engines.has(conid)) {
      const token = localStorage.getItem("accessToken");
      const value = await nativeFetch(
        new URL("connections/get", new URL(".", location.href)),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: "Bearer " + token } : {}),
          },
          body: JSON.stringify({ conid }),
        },
      )
        .then((r) => r.json())
        .catch(() => null);
      if (value?.engine) engines.set(conid, value.engine);
    }
    return engines.get(conid) ?? "";
  }
  const visible = (selector: string) =>
    [...document.querySelectorAll<HTMLElement>(selector)].find(
      (x) => x.offsetParent,
    );

  const labels = {
    full: "Full table scan",
    fullIndex: "Full index scan",
    index: "Uses index",
    join: "Join",
    other: "",
  };

  function show(title: string, sql: string, steps: PlanStep[]) {
    const dialog = document.createElement("dialog");
    dialog.dataset.anDbgatePlan = "";
    dialog.style.cssText =
      "width:min(640px,90vw);max-height:80vh;overflow:auto;padding:20px;border-radius:8px;border:1px solid var(--theme-generic-font-grayed,#888);background:var(--theme-modal-background,Canvas);color:var(--theme-generic-font,CanvasText);font:inherit";
    const add = (
      tag: string,
      text: string,
      style = "",
      parent: HTMLElement = dialog,
    ) => {
      const node = document.createElement(tag);
      node.textContent = text;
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
        step.rows != null && "~" + step.rows + " rows",
        step.cost != null && "cost " + step.cost,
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

  // DbGate keeps its open tabs in IndexedDB.
  const activeTab = () =>
    new Promise<any>((resolve) => {
      const open = indexedDB.open("localforage");
      open.onerror = () => resolve(undefined);
      open.onsuccess = () => {
        const store = open.result
          .transaction("keyvaluepairs")
          .objectStore("keyvaluepairs");
        const all = store.getAll();
        const keys = store.getAllKeys();
        store.transaction.oncomplete = () => {
          const at = keys.result.findIndex((key) =>
            String(key).startsWith("openedTabs"),
          );
          resolve(
            (all.result[at] ?? []).find((x: any) => x.selected && !x.closedTime)
              ?.props,
          );
          open.result.close();
        };
      };
    });

  async function explain() {
    const editor = (visible(".ace_editor") as any)?.env?.editor;
    const tab = await activeTab();
    const engine = tab?.conid ? await engineOf(tab.conid) : "";
    const sql: string = editor?.getSelectedText() || editor?.getValue() || "";
    const { query, error } = prepare(sql, engine);
    if (!query) return say(sql, error!);
    const token = localStorage.getItem("accessToken");
    const response = await nativeFetch(
      new URL("database-connections/query-data", new URL(".", location.href)),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify({
          conid: tab.conid,
          database: tab.database,
          sql: query,
        }),
      },
    );
    const value = await response.json().catch(() => null);
    if (!value?.rows)
      return say(sql, value?.errorMessage || "The database returned no plan.");
    show(
      "Explain plan · estimates, the query was not run",
      sql,
      read(engine, value.rows),
    );
  }

  const place = () => {
    for (const run of document.querySelectorAll<HTMLElement>(
      '[data-testid="QueryTab_executeButton"]',
    )) {
      const strip = run.parentElement;
      if (!strip || strip.querySelector("[data-an-dbgate-explain]")) continue;
      const button = run.cloneNode(false) as HTMLElement;
      button.removeAttribute("data-testid");
      button.dataset.anDbgateExplain = "";
      button.textContent = "Explain plan";
      button.addEventListener("click", () => void explain());
      strip.append(button);
    }
  };
  new MutationObserver(place).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
}
/* oxlint-enable unicorn/consistent-function-scoping */

export const dbgateMods: readonly LocalWebMod[] = [
  {
    id: "dbgate-confirm-writes",
    name: "Confirm before writes",
    description:
      "Ask before an UPDATE or DELETE that has no WHERE clause runs.",
    script: `(${installGuard})(${unfilteredWrites});`,
  },
  {
    id: "dbgate-explain-plan",
    name: "Explain plan",
    description:
      "See whether a query scans a table or uses an index before you run it.",
    script: `(${installExplain})(${explainQuery}, ${readPlan});`,
  },
];
