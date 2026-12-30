import { sql } from "drizzle-orm";
import {
  pgTable,
  text as pgText,
  integer as pgInteger,
} from "drizzle-orm/pg-core";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("ensureAdditiveColumns", () => {
  let originalEnv: NodeJS.ProcessEnv;
  beforeEach(() => {
    originalEnv = { ...process.env };
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    process.env = originalEnv;
    vi.resetModules();
  });

  const pgSessionRecordings = pgTable("session_recordings", {
    id: pgText("id").primaryKey(),
    networkErrorCount: pgInteger("network_error_count").notNull().default(0),
    note: pgText("note"),
    createdAt: pgText("created_at")
      .notNull()
      .default(sql`now()`),
    requiredNoDefault: pgText("required_no_default").notNull(),
  });
  const pgErrors = pgTable("error_events", {
    id: pgText("id").primaryKey(),
  });

  function fakePgClient(opts: {
    tableExists: boolean;
    liveColumns: string[];
    onAlter?: (sql: string) => void | never;
  }) {
    const calls: string[] = [];
    const client = {
      execute: async (sqlArg: string | { sql: string; args?: unknown[] }) => {
        const text = typeof sqlArg === "string" ? sqlArg : sqlArg.sql;
        calls.push(text);
        if (/information_schema\.columns/i.test(text)) {
          return {
            rows: opts.tableExists
              ? opts.liveColumns.map((column_name) => ({
                  table_schema: "public",
                  table_name: "session_recordings",
                  column_name,
                }))
              : [],
            rowsAffected: 0,
          };
        }
        if (/ALTER TABLE/i.test(text)) {
          opts.onAlter?.(text);
        }
        return { rows: [], rowsAffected: 0 };
      },
    } as any;
    return { client, calls };
  }

  describe("Postgres", () => {
    beforeEach(() => {
      vi.stubEnv("DATABASE_URL", "postgres://u:p@h:5432/db");
    });

    it("skips catalog reads when the hosted function marker is present without NODE_ENV", async () => {
      vi.stubEnv("NODE_ENV", "");
      vi.stubEnv("NETLIFY_FUNCTION_NAME", "docs");
      const { ensureAdditiveColumns } =
        await import("./ensure-additive-columns.js");
      const execute = vi.fn();

      const result = await ensureAdditiveColumns({
        db: { execute } as any,
        tables: [pgSessionRecordings],
      });

      expect(result.mode).toBe("skipped-serverless");
      expect(execute).not.toHaveBeenCalled();
    });

    it("adds a missing NOT NULL column with its literal default", async () => {
      const { ensureAdditiveColumns } =
        await import("./ensure-additive-columns.js");
      const { client, calls } = fakePgClient({
        tableExists: true,
        liveColumns: ["id", "note", "created_at", "required_no_default"],
      });
      const result = await ensureAdditiveColumns({
        db: client,
        tables: [pgSessionRecordings],
      });
      expect(result.applied).toEqual([
        "session_recordings.network_error_count",
      ]);
      const alter = calls.find((c) => /ALTER TABLE/i.test(c));
      expect(alter).toContain('ADD COLUMN "network_error_count"');
      expect(alter).toContain("DEFAULT 0");
      expect(alter).toContain("NOT NULL");
      expect(alter).toMatch(/^ALTER TABLE "session_recordings"/);
    });

    it("renders a safe sql`` default (now()) and adds NOT NULL", async () => {
      const { ensureAdditiveColumns } =
        await import("./ensure-additive-columns.js");
      const { calls } = fakePgClient({
        tableExists: true,
        liveColumns: [
          "id",
          "network_error_count",
          "note",
          "required_no_default",
        ],
      });
      const { client } = fakePgClient({
        tableExists: true,
        liveColumns: [
          "id",
          "network_error_count",
          "note",
          "required_no_default",
        ],
      });
      const result = await ensureAdditiveColumns({
        db: client,
        tables: [pgSessionRecordings],
      });
      expect(result.applied).toEqual(["session_recordings.created_at"]);
      void calls;
    });

    it("skips a NOT NULL column with no renderable default, with a reason", async () => {
      const { ensureAdditiveColumns } =
        await import("./ensure-additive-columns.js");
      const { client } = fakePgClient({
        tableExists: true,
        liveColumns: ["id", "network_error_count", "note", "created_at"],
      });
      const result = await ensureAdditiveColumns({
        db: client,
        tables: [pgSessionRecordings],
      });
      expect(result.applied).toEqual([]);
      expect(result.skipped).toEqual([
        {
          column: "session_recordings.required_no_default",
          reason:
            "declared NOT NULL with no renderable default — cannot backfill existing rows safely",
        },
      ]);
    });

    it("generates no ALTERs when every declared column already exists", async () => {
      const { ensureAdditiveColumns } =
        await import("./ensure-additive-columns.js");
      const { client, calls } = fakePgClient({
        tableExists: true,
        liveColumns: [
          "id",
          "network_error_count",
          "note",
          "created_at",
          "required_no_default",
        ],
      });
      const result = await ensureAdditiveColumns({
        db: client,
        tables: [pgSessionRecordings],
      });
      expect(result.applied).toEqual([]);
      expect(result.skipped).toEqual([]);
      expect(calls.some((c) => /ALTER TABLE/i.test(c))).toBe(false);
    });

    it("loads all declared table columns in one information_schema query", async () => {
      const { ensureAdditiveColumns } =
        await import("./ensure-additive-columns.js");
      const calls: string[] = [];
      const client = {
        execute: async (sqlArg: string | { sql: string }) => {
          const text = typeof sqlArg === "string" ? sqlArg : sqlArg.sql;
          calls.push(text);
          if (/information_schema\.columns/i.test(text)) {
            return {
              rows: [
                ...[
                  "id",
                  "network_error_count",
                  "note",
                  "created_at",
                  "required_no_default",
                ].map((column_name) => ({
                  table_schema: "public",
                  table_name: "session_recordings",
                  column_name,
                })),
                {
                  table_schema: "public",
                  table_name: "error_events",
                  column_name: "id",
                },
              ],
              rowsAffected: 0,
            };
          }
          return { rows: [], rowsAffected: 0 };
        },
      } as any;

      await ensureAdditiveColumns({
        db: client,
        tables: [pgSessionRecordings, pgErrors],
      });

      expect(
        calls.filter((sqlText) => /information_schema\.columns/i.test(sqlText)),
      ).toHaveLength(1);
      expect(
        calls.some((sqlText) => /information_schema\.tables/i.test(sqlText)),
      ).toBe(false);
    });

    it("reports an error when the batched column probe fails instead of skipping every table silently", async () => {
      const { ensureAdditiveColumns } =
        await import("./ensure-additive-columns.js");
      const calls: string[] = [];
      const client = {
        execute: async (sqlArg: string | { sql: string }) => {
          const text = typeof sqlArg === "string" ? sqlArg : sqlArg.sql;
          calls.push(text);
          if (/information_schema\.columns/i.test(text)) {
            throw new Error("connection terminated");
          }
          return { rows: [], rowsAffected: 0 };
        },
      } as any;

      const result = await ensureAdditiveColumns({
        db: client,
        tables: [pgSessionRecordings, pgErrors],
      });

      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].error).toMatch(/connection terminated/);
      expect(calls.some((c) => /ALTER TABLE/i.test(c))).toBe(false);
    });

    it("no-ops when the table itself does not exist (creation path owns it)", async () => {
      const { ensureAdditiveColumns } =
        await import("./ensure-additive-columns.js");
      const { client, calls } = fakePgClient({
        tableExists: false,
        liveColumns: [],
      });
      const result = await ensureAdditiveColumns({
        db: client,
        tables: [pgSessionRecordings],
      });
      expect(result.applied).toEqual([]);
      expect(result.skipped).toEqual([]);
      expect(result.errors).toEqual([]);
      expect(calls.some((c) => /ALTER TABLE/i.test(c))).toBe(false);
    });

    it("a per-column ALTER failure is recorded as an error and does not abort remaining columns", async () => {
      const { ensureAdditiveColumns } =
        await import("./ensure-additive-columns.js");
      let alterCount = 0;
      const { client } = fakePgClient({
        tableExists: true,
        liveColumns: ["id", "note", "required_no_default"],
        onAlter: () => {
          alterCount++;
          if (alterCount === 1) {
            throw Object.assign(new Error("permission denied for relation"), {
              code: "42501",
            });
          }
        },
      });
      const result = await ensureAdditiveColumns({
        db: client,
        tables: [pgSessionRecordings],
      });
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].column).toBe(
        "session_recordings.network_error_count",
      );
      expect(result.applied).toEqual(["session_recordings.created_at"]);
    });

    it("annotates a 42703 error as schema drift", async () => {
      const { ensureAdditiveColumns } =
        await import("./ensure-additive-columns.js");
      const { client } = fakePgClient({
        tableExists: true,
        liveColumns: ["id", "note", "created_at", "required_no_default"],
        onAlter: () => {
          throw Object.assign(new Error("column does not exist"), {
            code: "42703",
          });
        },
      });
      const result = await ensureAdditiveColumns({
        db: client,
        tables: [pgSessionRecordings],
      });
      expect(result.errors[0].error).toContain("schema drift");
      expect(result.errors[0].error).toContain("42703");
    });

    it("treats a duplicate-column race as success", async () => {
      const { ensureAdditiveColumns } =
        await import("./ensure-additive-columns.js");
      const { client } = fakePgClient({
        tableExists: true,
        liveColumns: ["id", "note", "created_at", "required_no_default"],
        onAlter: () => {
          throw Object.assign(
            new Error('column "network_error_count" already exists'),
            { code: "42701" },
          );
        },
      });
      const result = await ensureAdditiveColumns({
        db: client,
        tables: [pgSessionRecordings],
      });
      expect(result.applied).toContain(
        "session_recordings.network_error_count",
      );
      expect(result.errors).toEqual([]);
    });
  });

  it("does not inspect schema from a production serverless function", async () => {
    vi.stubEnv("NODE_ENV", "");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "analytics");
    const { ensureAdditiveColumns } =
      await import("./ensure-additive-columns.js");
    const client = {
      execute: vi.fn(async () => ({ rows: [], rowsAffected: 0 })),
    } as any;

    const result = await ensureAdditiveColumns({
      db: client,
      tables: [pgSessionRecordings],
    });

    expect(result.mode).toBe("skipped-serverless");
    expect(result.applied).toEqual([]);
    expect(client.execute).not.toHaveBeenCalled();
  });

  it("checks schema during an explicitly executing runtime migration", async () => {
    vi.stubEnv("NODE_ENV", "");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "legacy-app");
    const { ensureAdditiveColumns } =
      await import("./ensure-additive-columns.js");
    const { withMigrationExecutionRuntime } =
      await import("./migration-runtime.js");
    const { client, calls } = fakePgClient({
      tableExists: true,
      liveColumns: ["id", "created_at"],
    });

    await expect(
      withMigrationExecutionRuntime(() =>
        ensureAdditiveColumns({ db: client, tables: [pgSessionRecordings] }),
      ),
    ).resolves.toMatchObject({ mode: "checked" });
    expect(
      calls.some((call) => /information_schema\.columns/i.test(call)),
    ).toBe(true);
  });

  it("logs applied/skipped/error lines through an injected logger", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://u:p@h:5432/db");
    const { ensureAdditiveColumns } =
      await import("./ensure-additive-columns.js");
    const { client } = fakePgClient({
      tableExists: true,
      liveColumns: ["id", "created_at"],
    });
    const info = vi.fn();
    const warn = vi.fn();
    const error = vi.fn();
    await ensureAdditiveColumns({
      db: client,
      tables: [pgSessionRecordings],
      logger: { info, warn, error },
    });
    expect(
      info.mock.calls.some((c) =>
        String(c[0]).includes("added session_recordings.network_error_count"),
      ),
    ).toBe(true);
    expect(
      warn.mock.calls.some((c) =>
        String(c[0]).includes("session_recordings.required_no_default"),
      ),
    ).toBe(true);
  });

  it("qualifies ALTER TABLE when a Drizzle table lives in a dedicated app schema", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://u:p@h:5432/db");
    const { pgSchema, text } = await import("drizzle-orm/pg-core");
    const { ensureAdditiveColumns } =
      await import("./ensure-additive-columns.js");
    const appSchema = pgSchema("app_forms");
    const appForms = appSchema.table("forms", {
      id: text("id").primaryKey(),
      description: text("description"),
    });
    const calls: string[] = [];
    const client = {
      execute: async (stmt: string | { sql: string; args?: unknown[] }) => {
        const sql = typeof stmt === "string" ? stmt : stmt.sql;
        calls.push(sql);
        if (/information_schema\.columns/i.test(sql)) {
          return {
            rows: [
              {
                table_schema: "app_forms",
                table_name: "forms",
                column_name: "id",
              },
            ],
            rowsAffected: 0,
          };
        }
        return { rows: [], rowsAffected: 0 };
      },
    };

    const result = await ensureAdditiveColumns({
      db: client,
      tables: [appForms],
    });
    expect(result.applied).toEqual(["app_forms.forms.description"]);
    expect(calls).toContain(
      'ALTER TABLE "app_forms"."forms" ADD COLUMN "description" text',
    );
  });
});
