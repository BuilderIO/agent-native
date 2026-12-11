import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { test, type TestContext } from "node:test";

function verify(t: TestContext, mutationConfig: string) {
  const temp = path.resolve(import.meta.dirname, "../.tmp");
  mkdirSync(temp, { recursive: true });
  const root = mkdtempSync(path.join(temp, "verify-execution-lease-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const script = path.join(root, "scripts", "verify-execution-lease.ts");
  mkdirSync(path.dirname(script));
  copyFileSync(
    path.join(import.meta.dirname, "verify-execution-lease.ts"),
    script,
  );
  const model = path.join(root, "verification", "execution-lease");
  mkdirSync(model, { recursive: true });
  writeFileSync(
    path.join(model, "TinyLease.tla"),
    String.raw`---- MODULE TinyLease ----
VARIABLE x
Init == x = 0
Next == x' = 1
P1 == x = 0
P8 == x \in {0, 1}
====
`,
  );
  const config = "INIT Init\nNEXT Next\n";
  writeFileSync(path.join(model, "pass.cfg"), `${config}INVARIANT P8\n`);
  writeFileSync(path.join(model, "mutation.cfg"), `${config}INVARIANT P1\n`);
  writeFileSync(
    path.join(model, "manifest.json"),
    JSON.stringify({
      spec: "TinyLease.tla",
      checks: [{ config: "pass.cfg" }],
      mutations: [{ config: mutationConfig, invariant: "P8", breaks: "P8" }],
      findings: [],
      coverage: { syncCommit: "HEAD", code: [] },
    }),
  );
  return spawnSync(process.execPath, ["--import", "tsx", script], {
    encoding: "utf8",
    timeout: 10_000,
  });
}

test("rejects a mutation that violates a different invariant", (t) => {
  const result = verify(t, "mutation.cfg");
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /pass\.cfg: pass/);
  assert.match(
    result.stderr,
    /mutation\.cfg should violate P8 but gave P1 instead/,
  );
});

test("reports a missing checker input as a run failure", (t) => {
  const result = verify(t, "missing.cfg");
  assert.equal(result.status, 2, result.stdout + result.stderr);
  assert.match(result.stderr, /could not run: everystate.*missing\.cfg/i);
});
