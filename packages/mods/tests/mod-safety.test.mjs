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
    ).blocked,
    [],
  );
  assert.ok(scan('Function("return 1")').blocked.length);
  assert.ok(scan('fetch("http://www.w3.org/2000/svg")').blocked.length);
});
test("only declared HTTPS destinations can be disclosed and accepted", () => {
  const code = 'fetch("https://example.org/status")';
  assert.ok(scan(code).blocked.length);
  assert.deepEqual(scan(code, ["example.org"]).blocked, []);
  assert.deepEqual(scan(code, ["example.org"]).hosts, ["example.org"]);
});
