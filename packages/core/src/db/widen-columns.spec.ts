import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("widenIntColumnsToBigInt", () => {
  let originalEnv: NodeJS.ProcessEnv;
  beforeEach(() => {
    originalEnv = { ...process.env };
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    process.env = originalEnv;
    vi.resetModules();
  });

  function fakeClient(int4Columns: string[]) {
    const calls: string[] = [];
    const client = {
      execute: async (sql: string | { sql: string; args?: unknown[] }) => {
        const text = typeof sql === "string" ? sql : sql.sql;
        calls.push(text);
        if (/information_schema\.columns/i.test(text)) {
          return {
            rows: int4Columns.map((column_name) => ({ column_name })),
            rowsAffected: 0,
          };
        }
        return { rows: [], rowsAffected: 0 };
      },
    } as any;
    return { client, calls };
  }

  it("only ALTERs columns that are currently int4 (skips already-bigint)", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://u:p@h:5432/db");
    const { widenIntColumnsToBigInt } = await import("./widen-columns.js");
    const { client, calls } = fakeClient(["started_at", "completed_at"]);
    await widenIntColumnsToBigInt(
      "agent_runs",
      ["started_at", "completed_at", "heartbeat_at"],
      client,
    );
    const alters = calls.filter((c) => /ALTER TABLE/i.test(c));
    expect(alters).toEqual([
      "ALTER TABLE agent_runs ALTER COLUMN started_at TYPE BIGINT",
      "ALTER TABLE agent_runs ALTER COLUMN completed_at TYPE BIGINT",
    ]);
  });

  it("issues no ALTER when no requested column is int4", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://u:p@h:5432/db");
    const { widenIntColumnsToBigInt } = await import("./widen-columns.js");
    const { client, calls } = fakeClient([]);
    await widenIntColumnsToBigInt("chat_threads", ["created_at"], client);
    expect(calls.some((c) => /ALTER TABLE/i.test(c))).toBe(false);
  });

  it("skips production function probes even during migration duty but keeps release checks", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://u:p@h:5432/db");
    vi.stubEnv("NODE_ENV", "");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "docs");
    const { widenIntColumnsToBigInt } = await import("./widen-columns.js");
    const { withMigrationRuntime } = await import("./migration-runtime.js");
    const { client, calls } = fakeClient(["updated_at"]);

    await widenIntColumnsToBigInt("settings", ["updated_at"], client);
    expect(calls).toEqual([]);

    await withMigrationRuntime(() =>
      widenIntColumnsToBigInt("settings", ["updated_at"], client),
    );
    expect(calls).toEqual([]);

    vi.stubEnv("NETLIFY_FUNCTION_NAME", "");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NETLIFY", "true");
    await withMigrationRuntime(() =>
      widenIntColumnsToBigInt("settings", ["updated_at"], client),
    );
    expect(calls[0]).toMatch(/information_schema\.columns/i);
    expect(calls).toContain(
      "ALTER TABLE settings ALTER COLUMN updated_at TYPE BIGINT",
    );
  });

  it("allows widening within a runtime-owned migration", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://u:p@h:5432/db");
    vi.stubEnv("NODE_ENV", "");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "legacy-app");
    const { widenIntColumnsToBigInt } = await import("./widen-columns.js");
    const { withMigrationExecutionRuntime } =
      await import("./migration-runtime.js");
    const { client, calls } = fakeClient(["updated_at"]);

    await withMigrationExecutionRuntime(() =>
      widenIntColumnsToBigInt("settings", ["updated_at"], client),
    );

    expect(
      calls.some((call) => /information_schema\.columns/i.test(call)),
    ).toBe(true);
    expect(calls).toContain(
      "ALTER TABLE settings ALTER COLUMN updated_at TYPE BIGINT",
    );
  });

  it("rejects non-identifier table names (no query issued)", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://u:p@h:5432/db");
    const { widenIntColumnsToBigInt } = await import("./widen-columns.js");
    const { client, calls } = fakeClient(["created_at"]);
    await widenIntColumnsToBigInt(
      "agent_runs; DROP TABLE x",
      ["created_at"],
      client,
    );
    expect(calls).toEqual([]);
  });

  it("swallows errors so a failed widen never breaks boot", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://u:p@h:5432/db");
    const { widenIntColumnsToBigInt } = await import("./widen-columns.js");
    const throwing = {
      execute: async () => {
        throw new Error("permission denied for relation");
      },
    } as any;
    await expect(
      widenIntColumnsToBigInt("agent_runs", ["started_at"], throwing),
    ).resolves.toBeUndefined();
  });

  it("qualifies ALTER TABLE when targeting a dedicated app schema", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://u:p@h:5432/db");
    const { widenIntColumnsToBigInt } = await import("./widen-columns.js");
    const { client, calls } = fakeClient(["created_at"]);
    await widenIntColumnsToBigInt("deals", ["created_at"], client, "app_crm");
    expect(calls).toContain(
      'ALTER TABLE "app_crm"."deals" ALTER COLUMN created_at TYPE BIGINT',
    );
  });
});
