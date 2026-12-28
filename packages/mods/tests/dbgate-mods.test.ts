import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  dbgateMods,
  explainQuery,
  readPlan,
  unfilteredWrites,
} from "../desktop/localWeb/dbgateMods.ts";

const pg = "postgres@dbgate-plugin-postgres";

test("asks only for writes without their own WHERE", () => {
  for (const sql of [
    "DELETE FROM t",
    "-- WHERE id = 1\nUPDATE t SET a = 1",
    "UPDATE t SET a = (SELECT b FROM u WHERE u.id = 1)",
    "WITH gone AS (DELETE FROM t RETURNING *) SELECT * FROM gone WHERE id = 1",
  ])
    assert.equal(unfilteredWrites(sql, pg), 1, sql);
  for (const sql of [
    "DELETE FROM t WHERE id = 1",
    "SELECT * FROM t FOR UPDATE",
    "SELECT 'DELETE FROM t'",
  ])
    assert.equal(unfilteredWrites(sql, pg), 0, sql);
  assert.equal(
    unfilteredWrites(
      "DELETE FROM a\nGO\nDELETE FROM b WHERE id = 1",
      "mssql@x",
    ),
    1,
  );
});

test("explains one read-only query without ANALYZE", () => {
  assert.equal(
    explainQuery("SELECT 1;", pg).query,
    "EXPLAIN (FORMAT JSON) SELECT 1",
  );
  for (const sql of [
    "DELETE FROM t",
    "SELECT 1; SELECT 2",
    "ANALYZE SELECT 1",
    "SELECT * INTO c FROM t",
  ])
    assert.equal(explainQuery(sql, pg).query, undefined, sql);
  assert.equal(
    readPlan("sqlite@x", [{ id: 1, parent: 0, detail: "SCAN a" }])[0]?.access,
    "full",
  );
});

test("the CLI patches carry the same checks Desktop serves", () => {
  const read = (path: string) =>
    readFileSync(new URL(path, import.meta.url), "utf8");
  const shared = read("../desktop/localWeb/dbgateMods.ts");
  for (const [id, names] of [
    ["dbgate-confirm-writes", ["unfilteredWrites"]],
    ["dbgate-explain-plan", ["explainQuery", "readPlan"]],
  ] as const) {
    const added = read(`../../../mods/dbgate/${id}/changes.patch`)
      .split("\n")
      .filter((line) => line.startsWith("+"))
      .map((line) => line.slice(1))
      .join("\n");
    for (const name of names) {
      const start = shared.indexOf(`export function ${name}(`);
      const body = shared.slice(start, shared.indexOf("\n}\n", start) + 3);
      assert.ok(start >= 0 && added.includes(body), name);
    }
    assert.ok(dbgateMods.some((mod) => mod.id === id));
  }
});
