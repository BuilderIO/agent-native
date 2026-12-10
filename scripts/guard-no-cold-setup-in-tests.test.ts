import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { findColdSetupInTests } from "./guard-no-cold-setup-in-tests.ts";

function kinds(source: string, added: Set<number> | null = null) {
  return findColdSetupInTests("a.spec.ts", source, added).map(
    ({ line, kind }) => ({ line, kind }),
  );
}

void describe("findColdSetupInTests", () => {
  void it("flags a browser launched inside a test body", () => {
    const source = [
      'import { chromium } from "playwright";',
      'it("renders", async () => {',
      "  const browser = await chromium.launch({ headless: true });",
      "});",
    ].join("\n");

    assert.deepEqual(kinds(source), [
      { line: 3, kind: "browser launched inside a test" },
    ]);
  });

  void it("allows the same launch in beforeAll and in a describe block", () => {
    const source = [
      'import { chromium } from "playwright";',
      'describe("x", () => {',
      "  let browser;",
      "  beforeAll(async () => {",
      "    browser = await chromium.launch();",
      "  }, 120_000);",
      '  it("renders", async () => {',
      "    const page = await browser.newPage();",
      "  });",
      "});",
    ].join("\n");

    assert.deepEqual(kinds(source), []);
  });

  void it("follows test modifiers and each tables", () => {
    const source = [
      'import { createServer as createVite } from "vite";',
      'import { createJiti } from "jiti";',
      'it.only("a", async () => { await createVite({}); });',
      'test.each([1])("b %s", async () => { createJiti(import.meta.url); });',
      'it.concurrent.skip("c", async () => { await firefox.launch(); });',
    ].join("\n");

    assert.deepEqual(kinds(source), [
      { line: 3, kind: "Vite server started inside a test" },
      { line: 4, kind: "jiti loader created inside a test" },
      { line: 5, kind: "browser launched inside a test" },
    ]);
  });

  void it("allows setup in Playwright-style test hooks and describe blocks", () => {
    const source = [
      'test.describe("x", () => {',
      "  test.beforeAll(async () => {",
      "    browser = await chromium.launch();",
      "  });",
      "  test.beforeEach(async () => {",
      "    jiti = createJiti(import.meta.url);",
      "  });",
      '  test("a", async () => {});',
      "});",
    ].join("\n");

    assert.deepEqual(kinds(source), []);
  });

  void it("still flags test.only, it.skipIf and test.each bodies", () => {
    const source = [
      'test.only("a", async () => { await chromium.launch(); });',
      'it.skipIf(ci)("b", async () => { await webkit.launch(); });',
      'test.each([1])("c %s", async () => { await chromium.launch(); });',
    ].join("\n");

    assert.deepEqual(
      kinds(source).map(({ line }) => line),
      [1, 2, 3],
    );
  });

  void it("follows an aliased Vite createServer into a test body", () => {
    const source = [
      'import { createServer as createVite } from "vite";',
      'it("x", async () => { await createVite(); });',
    ].join("\n");

    assert.deepEqual(kinds(source), [
      { line: 2, kind: "Vite server started inside a test" },
    ]);
  });

  void it("does not take another library's createServer for Vite's", () => {
    const source = [
      'import { createServer } from "node:http";',
      'it("listens", () => { createServer(); });',
    ].join("\n");

    assert.deepEqual(kinds(source), []);
  });

  void it("flags cold Core agent and auth imports in test callbacks", () => {
    const source = [
      'it("agent", async () => { await import("../agent/production-agent.js"); });',
      'test.each([1])("auth %s", async () => { await import("./auth.js"); });',
      'it("auth by relative path", async () => { await import("../server/auth.js"); });',
      'it.extend({ foo: true })("extended", async () => { await import("./auth.js"); });',
      'it("not server auth", async () => { await import("../shared/auth.js"); });',
      'it.extend("auth", async () => await import("./auth.js"));',
    ].join("\n");
    assert.deepEqual(
      findColdSetupInTests(
        "packages/core/src/server/example.spec.ts",
        source,
        null,
      ).map(({ line, kind }) => ({ line, kind })),
      [1, 2, 3, 4].map((line) => ({
        line,
        kind: "heavy Core module imported inside a test without a beforeAll warm-up",
      })),
    );
  });

  void it("exempts a heavy import only when the file warms that module in beforeAll or a static import, never for a doMock", () => {
    const warm = [
      'beforeAll(async () => { await import("./auth.js"); vi.resetModules(); }, 120_000);',
      'it("mocked", async () => { vi.doMock("./dep.js"); await import("./auth.js"); });',
      'it("agent", async () => { await import("../agent/production-agent.js"); });',
    ].join("\n");
    const staticImport = [
      'import { runAgentLoop } from "../agent/production-agent.js";',
      'it("agent", async () => { await import("../agent/production-agent.js"); });',
      'beforeEach(async () => { await import("./auth.js"); });',
      'it("auth warmed only per test", async () => { vi.doMock("./dep.js"); await import("./auth.js"); });',
    ].join("\n");
    const lines = (source: string) =>
      findColdSetupInTests(
        "packages/core/src/server/example.spec.ts",
        source,
        null,
      ).map(({ line }) => line);
    assert.deepEqual(lines(warm), [3]);
    assert.deepEqual(lines(staticImport), [4]);
  });

  void it("flags a lease expiry that leaves updated_at at the claim time", () => {
    const source = [
      "await sql`",
      "  UPDATE agent_execution_leases",
      `  SET ${"lease_expires_at"} = clock_timestamp() - INTERVAL '1 millisecond'`,
      "  WHERE thread_id = ${threadId}",
      "`;",
      "const ok = \"UPDATE agent_execution_leases SET lease_expires_at = clock_timestamp() - INTERVAL '1 second', updated_at = clock_timestamp() WHERE thread_id = ?\";",
      "const renew = \"UPDATE agent_execution_leases SET lease_expires_at = clock_timestamp() + INTERVAL '5 minutes' WHERE thread_id = ?\";",
    ].join("\n");

    assert.deepEqual(kinds(source), [
      { line: 1, kind: "lease expiry that leaves updated_at unset" },
    ]);
  });

  void it("only reports findings on added lines", () => {
    const source = [
      'it("renders", async () => {',
      "  const browser = await chromium.launch();",
      "});",
    ].join("\n");

    assert.deepEqual(kinds(source, new Set([1, 3])), []);
    assert.equal(kinds(source, new Set([2])).length, 1);
  });

  void it("honors an opt-out with a reason and reports a short one", () => {
    const withReason = [
      'it("launch time", async () => {',
      "  // cold-setup-ok: this test measures the launch path itself",
      "  await chromium.launch();",
      "});",
    ].join("\n");
    const shortReason = withReason.replace(
      "this test measures the launch path itself",
      "launch",
    );

    assert.deepEqual(kinds(withReason), []);
    assert.equal(
      findColdSetupInTests("a.spec.ts", shortReason, null)[0]?.shortReason,
      true,
    );
  });
});
