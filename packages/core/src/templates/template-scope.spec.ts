import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

import { readTemplateScope } from "../../vitest.template-scope.js";

const templatesRoot = mkdtempSync(path.join(os.tmpdir(), "template-scope-"));
afterAll(() => rmSync(templatesRoot, { recursive: true, force: true }));
afterEach(() => vi.unstubAllEnvs());

for (const app of ["alpha", "beta", "gamma", "notes"]) {
  mkdirSync(path.join(templatesRoot, app));
  if (app !== "notes") {
    writeFileSync(path.join(templatesRoot, app, "package.json"), "{}");
  }
}

describe("consumer app scope", () => {
  it("preserves the complete inventory when unset", () => {
    vi.stubEnv("AGENT_NATIVE_TEST_APPS", undefined);
    const scope = readTemplateScope(templatesRoot);
    expect(scope.list((app) => app !== "notes")).toEqual([
      "alpha",
      "beta",
      "gamma",
    ]);
    expect(scope.includes("gamma")).toBe(true);
  });

  it("only probes the two selected apps and reports excluded named tests", () => {
    vi.stubEnv("AGENT_NATIVE_TEST_APPS", "gamma, alpha,gamma");
    const scope = readTemplateScope(templatesRoot);
    const eligible = vi.fn((_app: string) => true);
    expect(scope.list(eligible)).toEqual(["alpha", "gamma"]);
    expect(eligible.mock.calls.map(([app]) => app)).toEqual(["alpha", "gamma"]);

    const skip = vi.fn((reason: string) => {
      throw new Error(reason);
    });
    scope.skipExcluded("alpha", skip);
    expect(skip).not.toHaveBeenCalled();
    expect(() => scope.skipExcluded("beta", skip)).toThrow(
      "beta is outside AGENT_NATIVE_TEST_APPS",
    );
  });

  it.each(["missing", "notes", "../alpha"])(
    "rejects unknown template %s",
    (app) => {
      vi.stubEnv("AGENT_NATIVE_TEST_APPS", `alpha,${app}`);
      expect(() => readTemplateScope(templatesRoot)).toThrow(
        `AGENT_NATIVE_TEST_APPS names unknown app templates: ${app}.`,
      );
    },
  );

  it.each(["", "alpha,"])("rejects an empty template name in %j", (raw) => {
    vi.stubEnv("AGENT_NATIVE_TEST_APPS", raw);
    expect(() => readTemplateScope(templatesRoot)).toThrow(
      "AGENT_NATIVE_TEST_APPS must be a non-empty comma-separated list",
    );
  });
});
