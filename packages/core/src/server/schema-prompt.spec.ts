import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const executed: Array<{ sql: string; args?: unknown[] }> = [];
let activeSchema = "public";

vi.mock("../app-config/index.js", () => ({
  getAppConfig: () => ({
    database: { schema: activeSchema },
  }),
}));

vi.mock("../db/client.js", () => ({
  getDatabaseUrl: () => "postgres://db.example/app",
  getDbExec: () => ({
    execute: async (input: string | { sql: string; args?: unknown[] }) => {
      const sql = typeof input === "string" ? input : input.sql;
      const args = typeof input === "string" ? undefined : input.args;
      // raw-sql-ok: test mock capturing query text and args
      executed.push({ sql, args });
      if (sql.includes("FROM information_schema.tables")) {
        return {
          rows:
            args?.[0] === "app_crm"
              ? [{ name: "settings", comment: null }]
              : [
                  { name: "settings", comment: null },
                  { name: "notes", comment: null },
                ],
          rowsAffected: 0,
        };
      }
      if (sql.includes("FROM information_schema.columns")) {
        return {
          rows: [
            { name: "id", type: "text", notnull: 1, comment: null },
            { name: "owner_email", type: "text", notnull: 0, comment: null },
          ],
          rowsAffected: 0,
        };
      }
      return { rows: [], rowsAffected: 0 };
    },
  }),
}));

const { invalidateSchemaPromptCache, loadSchemaPromptBlock } =
  await import("./schema-prompt.js");

describe("loadSchemaPromptBlock", () => {
  beforeEach(() => {
    executed.length = 0;
    activeSchema = "public";
    invalidateSchemaPromptCache();
  });

  afterEach(() => {
    invalidateSchemaPromptCache();
  });

  it("separates cache keys by schema and filters PK/FK queries by schema", async () => {
    const publicPrompt = await loadSchemaPromptBlock({
      owner: "alice@example.com",
      databaseTools: "read",
    });
    const [publicTemplatePart = "", publicFrameworkPart = ""] =
      publicPrompt.split("## Framework tables");
    expect(publicTemplatePart).toContain("notes");
    expect(publicTemplatePart).not.toContain("settings");
    expect(publicFrameworkPart).toContain("settings");

    executed.length = 0;
    activeSchema = "app_crm";
    const crmPrompt = await loadSchemaPromptBlock({
      owner: "alice@example.com",
      databaseTools: "read",
    });
    expect(crmPrompt).toContain("## Template tables");
    expect(crmPrompt).toContain("settings");
    expect(crmPrompt).not.toContain("## Framework tables");
    expect(
      executed.some(
        (call) =>
          call.sql.includes("FROM information_schema.tables") &&
          call.args?.[0] === "app_crm",
      ),
    ).toBe(true);
    expect(
      executed.some(
        (call) =>
          call.sql.includes("constraint_type = 'PRIMARY KEY'") &&
          call.sql.includes("tc.table_schema = ?") &&
          call.args?.[1] === "app_crm",
      ),
    ).toBe(true);
    expect(
      executed.some(
        (call) =>
          call.sql.includes("constraint_type = 'FOREIGN KEY'") &&
          call.sql.includes("tc.table_schema = ?") &&
          call.sql.includes("tc.table_schema = kcu.table_schema") &&
          call.sql.includes("tc.constraint_schema = ccu.constraint_schema") &&
          call.args?.[1] === "app_crm",
      ),
    ).toBe(true);
  });
});
