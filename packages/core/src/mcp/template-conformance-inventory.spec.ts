import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { readTemplateScope } from "../../vitest.template-scope.js";
import { workspaceRoot } from "../../vitest.workspace-root.js";

// Reads the monorepo's `templates/`, which Stryker's Core-only sandbox lacks, so
// this stays out of provider-schema-conformance.spec.ts, the spec mutation runs.
const scope = readTemplateScope();

describe("template conformance inventory", () => {
  const templates = scope.list((app) =>
    fs.existsSync(path.join(workspaceRoot, "templates", app, "actions")),
  );

  it("finds the action-bearing templates", ({ skip }) => {
    skip(scope.isScoped, "The full template count requires an unscoped run");
    expect(templates.length).toBeGreaterThan(10);
  });

  it.each(templates)("%s runs the provider-schema spec", (app) => {
    const server = path.join(workspaceRoot, "templates", app, "server");
    expect(
      ["mcp-provider-schemas.spec.ts", "mcp-provider-schemas.test.ts"].some(
        (file) => fs.existsSync(path.join(server, file)),
      ),
      `templates/${app}/server/mcp-provider-schemas.spec.ts is missing`,
    ).toBe(true);
  });
});
