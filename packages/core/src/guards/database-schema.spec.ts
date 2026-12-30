import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  scanDatabaseSchema,
  scanWorkspaceDatabaseSchemas,
} from "./database-schema.js";

const tmpRoots: string[] = [];

afterEach(() => {
  for (const root of tmpRoots.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

function makeRoot(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "an-db-schema-guard-"));
  tmpRoots.push(root);
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(root, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  return root;
}

describe("scanDatabaseSchema", () => {
  it("passes cleanly for a matching dedicated app schema", () => {
    const root = makeRoot({
      "server/db/schema.ts": [
        'import { defineAppSchema } from "@agent-native/core/db/schema";',
        'export const appSchema = defineAppSchema("app_crm");',
        'export const deals = appSchema.table("deals", {});',
      ].join("\n"),
      "server/plugins/config.ts": [
        'import { defineAppConfig } from "@agent-native/core/server";',
        'export default defineAppConfig({ database: { schema: "app_crm" } });',
      ].join("\n"),
    });
    const res = scanDatabaseSchema({ root });
    expect(res.findings).toEqual([]);
    expect(res.warnings).toEqual([]);
  });

  it("warns when an app defines tables without a dedicated schema", () => {
    const root = makeRoot({
      "server/db/schema.ts": 'export const deals = pgTable("deals", {});\n',
    });
    const res = scanDatabaseSchema({ root });
    expect(res.findings).toEqual([]);
    expect(res.warnings).toHaveLength(1);
    expect(res.warnings[0].message).toContain('defineAppSchema("app_<slug>")');
  });

  it("errors on reserved schema names and schema/config mismatches", () => {
    const reservedRoot = makeRoot({
      "server/db/schema.ts":
        'export const appSchema = defineAppSchema("public");\n',
    });
    expect(scanDatabaseSchema({ root: reservedRoot }).findings).toHaveLength(1);

    const mismatchRoot = makeRoot({
      "server/db/schema.ts":
        'export const appSchema = defineAppSchema("app_crm");\n',
      "server/plugins/config.ts":
        'export default defineAppConfig({ database: { schema: "app_sales" } });\n',
    });
    expect(scanDatabaseSchema({ root: mismatchRoot }).findings).toHaveLength(1);
    expect(
      scanDatabaseSchema({ root: mismatchRoot }).findings[0].message,
    ).toContain("does not match");
  });
});

describe("scanWorkspaceDatabaseSchemas", () => {
  it("reports duplicate dedicated schemas across sibling apps", () => {
    const root = makeRoot({
      "apps/a/server/db/schema.ts":
        'export const appSchema = defineAppSchema("app_crm");\n',
      "apps/b/server/db/schema.ts":
        'export const appSchema = defineAppSchema("app_crm");\n',
      "apps/c/server/db/schema.ts":
        'export const appSchema = defineAppSchema("app_mail");\n',
    });
    const findings = scanWorkspaceDatabaseSchemas(root, [
      path.join(root, "apps/a"),
      path.join(root, "apps/b"),
      path.join(root, "apps/c"),
    ]);
    expect(findings).toHaveLength(2);
    expect(findings.map((f) => f.file).sort()).toEqual([
      "apps/a/server/db/schema.ts",
      "apps/b/server/db/schema.ts",
    ]);
  });
});
