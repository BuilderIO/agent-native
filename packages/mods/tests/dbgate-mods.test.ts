import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  dbgateMods,
  explainQuery,
  planInSession,
  readPlan,
  unfilteredWrites,
  type DbgateApi,
} from "../desktop/localWeb/dbgateMods.ts";

const pg = "postgres@dbgate-plugin-postgres";
const mysql = "mysql@dbgate-plugin-mysql";
const maria = "mariadb@dbgate-plugin-mysql";
const mssql = "mssql@dbgate-plugin-mssql";
const sqlite = "sqlite@dbgate-plugin-sqlite";

test("asks before whole-table writes, DROP and TRUNCATE", () => {
  for (const [sql, engine] of [
    ["DELETE FROM t", pg],
    ["-- WHERE id = 1\nUPDATE t SET a = 1", pg],
    ["UPDATE t SET a = (SELECT b FROM u WHERE u.id = 1)", pg],
    [
      "WITH gone AS (DELETE FROM t RETURNING *) SELECT * FROM gone WHERE id = 1",
      pg,
    ],
    ["DROP TABLE t", pg],
    ["TRUNCATE TABLE t", mysql],
    ["ALTER TABLE t DROP COLUMN a", pg],
    ["CREATE TEMP TABLE x (id int); DELETE FROM users;", pg],
    ["ALTER TABLE users ADD COLUMN x int; UPDATE users SET x = 1;", pg],
    ["DELETE FROM users\nSELECT * FROM audit WHERE id = 1", mssql],
    ["DELETE FROM users\nUPDATE other SET a = 1 WHERE id = 1", mssql],
    ["/*! DELETE FROM users */", mysql],
    ["/*!50000 UPDATE users SET active = 0 */", maria],
    ["/*M! DELETE FROM users */", maria],
    ["SELECT * FROM t WHERE a LIKE'foo\\'; DELETE FROM users; --'", pg],
    ["SELECT * FROM t WHERE a LIKE'foo\\'; DELETE FROM users; --'", sqlite],
    [
      "WITH RECURSIVE r AS (SELECT 1 AS id) SEARCH DEPTH FIRST BY id SET ord DELETE FROM users",
      pg,
    ],
    ["SELECT E'\\''; DELETE FROM users; -- '", pg],
    ["SELECT '\\'; DELETE FROM users; -- '", mysql],
    ["DO $$ BEGIN DELETE FROM users; END $$", pg],
    ["EXPLAIN ANALYZE DELETE FROM users", pg],
    ["DELETE FROM users", undefined],
    ["BEGIN TRAN\nCOMMIT\nDROP TABLE users", mssql],
    ["SELECT 1\nEXEC('DROP TABLE users')", mssql],
    ["SET STATEMENT max_statement_time=10 FOR DELETE FROM users", maria],
    ["SET STATEMENT max_statement_time=10 FOR UPDATE users SET a = 1", maria],
    ["UPDATE users AS ['a] SET note = ' WHERE ' || note", sqlite],
    ["SELECT [;DELETE FROM t;]", sqlite],
    ["UPDATE t SET a = $é$ ' WHERE $é$ || '", pg],
    ["UPDATE t SET a = q'[' WHERE ]'", "oracle@x"],
    ["SELECT `;DROP TABLE t; `", pg],
  ] as const)
    assert.ok(unfilteredWrites(sql, engine) >= 1, sql);
});

test("counts each write and leaves filtered and read-only statements alone", () => {
  assert.equal(unfilteredWrites("DELETE FROM a; DROP TABLE b", pg), 2);
  assert.equal(
    unfilteredWrites("DELETE FROM a\nGO\nDELETE FROM b WHERE id = 1", mssql),
    1,
  );
  for (const [sql, engine] of [
    ["DELETE FROM t WHERE id = 1", pg],
    ["UPDATE t SET a = CASE WHEN b THEN 1 ELSE 2 END WHERE id = 1", mysql],
    ["SELECT * FROM t FOR UPDATE", pg],
    ["SELECT * FROM t FOR NO KEY UPDATE", pg],
    ["INSERT INTO t VALUES (1) ON CONFLICT (a) DO UPDATE SET a = 2", pg],
    ["INSERT INTO t VALUES (1) ON DUPLICATE KEY UPDATE a = 2", mysql],
    [
      "CREATE TABLE c (p int REFERENCES t ON DELETE CASCADE ON UPDATE CASCADE)",
      pg,
    ],
    ["GRANT DELETE, UPDATE ON t TO u", pg],
    ["SELECT TRUNCATE(price, 2) FROM t", mysql],
    ["SELECT 'DELETE FROM t'", pg],
    ["EXPLAIN DELETE FROM t", pg],
    ["CREATE TEMP TABLE x (id int) ON COMMIT DROP", pg],
    ["SELECT * FROM t FOR UPDATE SKIP LOCKED", pg],
    ["SELECT * FROM t WHERE a = 'q' AND b = 'update'", "oracle@x"],
  ] as const)
    assert.equal(unfilteredWrites(sql, engine), 0, sql);
});

test("refuses to explain anything but one statement starting with SELECT or WITH", () => {
  assert.equal(
    explainQuery("SELECT 1;", pg).query,
    "EXPLAIN (FORMAT JSON) SELECT 1",
  );
  for (const sql of [
    "DELETE FROM t",
    "SELECT 1; SELECT 2",
    "SELECT E'\\''; DELETE FROM users; -- '",
    "SELECT E'\\''; EXPLAIN ANALYZE DELETE FROM users; -- '",
    "SELECT '\\'; DELETE FROM users; -- '",
    "SELECT ';'",
    "ANALYZE SELECT 1",
    "/* x */ ANALYZE DELETE FROM t",
    "(SELECT 1)",
  ])
    for (const engine of [pg, mysql, maria, sqlite])
      assert.equal(explainQuery(sql, engine).query, undefined, sql);
  assert.equal(explainQuery("SELECT 1", mssql).query, undefined);
});

test("drops comments ahead of the statement and says why a semicolon is refused", () => {
  for (const [sql, engine] of [
    ["-- orders; all of them\nSELECT 1;", sqlite],
    ["/* a; b */\n-- c\nSELECT 1", pg],
    ["# note\nSELECT 1", maria],
  ] as const)
    assert.match(
      explainQuery(sql, engine).query ?? "",
      /^EXPLAIN[^;#]*SELECT 1$/,
    );
  for (const sql of [
    "/*! DROP TABLE t */ SELECT 1",
    "-- SELECT 1\nDROP TABLE t",
  ])
    assert.equal(explainQuery(sql, maria).query, undefined, sql);
  assert.match(explainQuery("SELECT ';'", pg).error ?? "", /because DbGate/);
});

test("keeps the first error and still resets when leaving fails", async () => {
  const { api, calls } = fakeApi();
  const inner = api.call;
  api.call = async (route, body) => {
    const sql: unknown = Reflect.get(body, "sql");
    if (route === "sessions/kill") throw new Error("kill failed");
    if (sql === "EXPLAIN SELECT 1") throw new Error("the real error");
    if (sql === "ROLLBACK") throw new Error("rollback failed");
    return inner(route, body);
  };
  await assert.rejects(
    planInSession(api, {
      conid: "c",
      database: "d",
      engine: maria,
      query: "EXPLAIN SELECT 1",
    }),
    /the real error/,
  );
  assert.equal(calls.at(-1), "SET SESSION TRANSACTION READ WRITE");
});

function fakeApi(fail?: string) {
  const calls: string[] = [];
  const handlers = new Map<string, (data: unknown) => void>();
  const api: DbgateApi = {
    ready: async () => {},
    on: (event, handler) => {
      handlers.set(event, handler);
      return () => handlers.delete(event);
    },
    call: async (route, body) => {
      const sql: unknown = Reflect.get(body, "sql");
      calls.push(typeof sql === "string" ? sql : route);
      if (route === "sessions/create") return { sesid: "s" };
      if (route === "jsldata/get-rows") return [{ detail: "SCAN a" }];
      if (route === "sessions/execute-query")
        queueMicrotask(() => {
          if (sql === fail)
            handlers.get("session-info-s")?.({
              severity: "error",
              message: "no",
            });
          if (String(sql).startsWith("EXPLAIN"))
            handlers.get("session-recordset-s")?.({ jslid: "j" });
          handlers.get("session-done-s")?.(null);
        });
      return {};
    },
  };
  return { api, calls };
}

const hidden = "SELECT 1\nDELIMITER //\nDROP TABLE users //";

test("never explains text that DbGate could cut into a second statement", () => {
  for (const sql of [
    hidden,
    "SELECT 1\ndelimiter $$\nDELETE FROM t $$",
    "SELECT 1 /*\nDelimiter //\n*/ //\nDROP TABLE t",
    "SELECT 1\nDELIMITER --\n-- DROP TABLE t",
  ])
    for (const engine of [pg, mysql, maria, sqlite, mssql, "oracle@x"])
      assert.equal(explainQuery(sql, engine).query, undefined, engine + sql);
});

test("asks when a custom delimiter or slash could hide a whole-table write", () => {
  for (const [sql, engine] of [
    [hidden, mysql],
    ["SELECT 1\nDELIMITER --\n-- DELETE FROM t", maria],
    ["DELETE FROM t\nDELIMITER //\nWHERE id = 1 //", mysql],
    ["DELETE FROM t\n/\nWHERE id = 1", "oracle@x"],
    ["UPDATE t SET a = 1\nSET TERM ^ ;\nWHERE id = 1 ^", "firebird@x"],
    ["SELECT # ; DELETE FROM t", mysql],
    ["SELECT 1 # ; DROP TABLE users", maria],
  ] as const)
    assert.ok(unfilteredWrites(sql, engine) > 0, engine + sql);
});

test("plans in a read-only session that is restored and closed", async () => {
  for (const [engine, enter, leave] of [
    [pg, ["BEGIN TRANSACTION READ ONLY"], ["ROLLBACK"]],
    ...[mysql, maria].map(
      (engine) =>
        [
          engine,
          ["SET SESSION TRANSACTION READ ONLY", "START TRANSACTION READ ONLY"],
          ["ROLLBACK", "SET SESSION TRANSACTION READ WRITE"],
        ] as const,
    ),
    [sqlite, ["PRAGMA query_only = ON"], ["PRAGMA query_only = OFF"]],
  ] as const) {
    for (const fail of [undefined, "EXPLAIN SELECT 1", enter[0]]) {
      const { api, calls } = fakeApi(fail);
      const result = await planInSession(api, {
        conid: "c",
        database: "d",
        engine,
        query: "EXPLAIN SELECT 1",
      });
      assert.equal(result.error, fail ? "no" : undefined);
      // A step that fails stops everything after it, and the session is still closed.
      const entered = fail === enter[0] ? [enter[0]] : [...enter];
      assert.deepEqual(
        calls.filter((call) => !call.includes("/") || call === "sessions/kill"),
        [
          ...entered,
          ...(fail === enter[0] ? [] : ["EXPLAIN SELECT 1"]),
          ...leave,
          "sessions/kill",
        ],
        engine,
      );
    }
  }
});

test("reads a plan into steps", () => {
  assert.equal(
    readPlan(sqlite, [{ id: 1, parent: 0, detail: "SCAN a" }])[0]?.access,
    "full",
  );
  assert.equal(
    readPlan(pg, [{ "QUERY PLAN": [{ Plan: { "Node Type": "Seq Scan" } }] }])[0]
      ?.access,
    "full",
  );
});

test("the CLI patches carry the same checks Desktop serves", () => {
  // source-read-ok: asserts both delivery routes ship identical check source
  const read = (path: string) =>
    readFileSync(new URL(path, import.meta.url), "utf8");
  // source-read-ok: asserts both delivery routes ship identical check source
  const shared = read("../desktop/localWeb/dbgateMods.ts");
  for (const [id, names] of [
    ["dbgate-confirm-writes", ["function unfilteredWrites("]],
    [
      "dbgate-explain-plan",
      [
        "function explainQuery(",
        "function planInSession(",
        "function readPlan(",
      ],
    ],
  ] as const) {
    // source-read-ok: asserts both delivery routes ship identical check source
    const added = read(`../../../mods/dbgate/${id}/changes.patch`)
      .split("\n")
      .filter((line) => line.startsWith("+"))
      .map((line) => line.slice(1))
      .join("\n");
    for (const name of names) {
      const start = shared.indexOf(name);
      const body = shared.slice(start, shared.indexOf("\n}\n", start) + 3);
      assert.ok(start >= 0 && added.includes(body), name);
    }
    assert.ok(dbgateMods.some((mod) => "dbgate-" + mod.id === id));
  }
});

// Runs the guard as DbGate's page does, answers its question and returns what reaches the server.
async function sentAfterAnswer(
  engine: string,
  choice: "cancel" | "run",
  route = "sessions/execute-query",
) {
  const sent: string[] = [];
  const shown: string[] = [];
  const node = (): Record<string, unknown> => {
    const clicks: (() => void)[] = [];
    const element = {
      dataset: {} as Record<string, string>,
      style: {},
      set textContent(value: string) {
        shown.push(value);
      },
      append() {},
      remove() {},
      showModal() {
        queueMicrotask(() => buttons.get(choice)?.());
      },
      addEventListener(event: string, handler: () => void) {
        if (event !== "click") return;
        clicks.push(handler);
        if (element.dataset["choice"])
          buttons.set(element.dataset["choice"], handler);
      },
    };
    return element;
  };
  const buttons = new Map<string, () => void>();
  const window = {
    fetch: async (url: unknown, init?: { body?: string }) => {
      if (String(url).endsWith("connections/get"))
        return Response.json({ engine, displayName: "QA shop" });
      if (String(url).endsWith("sessions/create"))
        return Response.json({ sesid: "s1" });
      sent.push(JSON.parse(init?.body ?? "{}").sql);
      return Response.json({ state: "ok" });
    },
  };
  const guard = dbgateMods.find((mod) => mod.id === "confirm-writes");
  new Function(
    "window",
    "document",
    "location",
    "localStorage",
    guard?.script ?? "",
  )(
    window,
    { createElement: node, body: node() },
    { href: "http://127.0.0.1/index.html" },
    { getItem: () => null },
  );
  const post = (path: string, body: object) =>
    window.fetch("http://127.0.0.1/" + path, { body: JSON.stringify(body) });
  await post("sessions/create", { conid: "c1", database: "shop" });
  await post(route, {
    sesid: "s1",
    ...(route.startsWith("database-connections")
      ? { conid: "c1", database: "shop" }
      : {}),
    sql: "DELETE FROM users",
  });
  return { sent, shown };
}

test("Cancel sends no statement at all, on every engine and query route", async () => {
  for (const engine of [sqlite, pg, mysql, maria])
    for (const route of [
      "sessions/execute-query",
      "database-connections/execute-session-query",
    ]) {
      const { sent, shown } = await sentAfterAnswer(engine, "cancel", route);
      // Empty text is what DbGate's splitter turns into no statement; a comment is not.
      assert.deepEqual(sent, [""], engine + " " + route);
      assert.ok(shown.includes("Connection: QA shop / shop"), engine);
    }
  assert.deepEqual((await sentAfterAnswer(sqlite, "run")).sent, [
    "DELETE FROM users",
  ]);
});
