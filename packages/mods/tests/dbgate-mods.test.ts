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

test("plans inside a read-only transaction that is rolled back and closed", async () => {
  for (const [engine, begin] of [
    [pg, "BEGIN TRANSACTION READ ONLY"],
    [mysql, "START TRANSACTION READ ONLY"],
  ] as const) {
    for (const fail of [undefined, "EXPLAIN SELECT 1"]) {
      const { api, calls } = fakeApi(fail);
      const result = await planInSession(api, {
        conid: "c",
        database: "d",
        engine,
        query: "EXPLAIN SELECT 1",
      });
      assert.equal(result.error, fail ? "no" : undefined);
      assert.deepEqual(
        calls.filter((call) => !call.includes("/") || call === "sessions/kill"),
        [begin, "EXPLAIN SELECT 1", "ROLLBACK", "sessions/kill"],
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
