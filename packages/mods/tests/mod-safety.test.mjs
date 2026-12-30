import assert from "node:assert/strict";
import test from "node:test";

import { inspectModPatch } from "../src/modSafety.ts";
const scan = (code, hosts) =>
  inspectModPatch(
    "diff --git a/view.tsx b/view.tsx\n@@ -1 +1 @@\n+" + code,
    hosts,
  );
test("normal callbacks and SVG namespace declarations are not network or execution findings", () => {
  assert.deepEqual(
    scan(
      'export default function () { return <svg xmlns="http://www.w3.org/2000/svg" />; }',
    ).warnings,
    [],
  );
  assert.ok(scan('Function("return 1")').warnings.length);
  assert.ok(scan('fetch("http://www.w3.org/2000/svg")').warnings.length);
});
test("both declared and undeclared destinations are shown without rejecting code", () => {
  const code = 'fetch("https://example.org/status")';
  assert.match(scan(code).warnings[0], /undeclared/);
  assert.deepEqual(scan(code).blocked, []);
  assert.deepEqual(scan(code, ["example.org"]).blocked, []);
  assert.deepEqual(scan(code, ["example.org"]).hosts, ["example.org"]);
});

test("server, native, build and shared source all use the same rules", () => {
  for (const file of [
    "apps/server/src/review.ts",
    "src-tauri/Cargo.toml",
    "build.rs",
    "packages/shared/src/common.ts",
    "src/main.swift",
    "src/My App/main.swift",
  ]) {
    const result = inspectModPatch(
      "diff --git a/" +
        file +
        " b/" +
        file +
        "\n@@ -0,0 +1 @@\n+const settings = process.env.NODE_ENV;",
    );
    assert.deepEqual(result.blocked, []);
    assert.match(result.warnings.join(" "), /environment/);
    if (file.endsWith("toml") || file === "build.rs")
      assert.match(result.warnings.join(" "), /dependencies/);
  }
  assert.ok(inspectModPatch("diff --git a/file b/other\n").blocked.length);
});
