import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { createPostgresScriptClient } from "../scripts/db/postgres-client.js";
import { buildSchemaMovePlan, runDbMoveSchema } from "./db-move-schema.js";

const tmpDirs: string[] = [];

afterEach(async () => {
  for (const dir of tmpDirs.splice(0)) {
    await rm(dir, { recursive: true, force: true });
  }
});

describe("db-move-schema", () => {
  it("builds a two-deploy compatibility-view plan with GRANT USAGE and rollback SQL", async () => {
    const plan = await buildSchemaMovePlan({
      to: "app_crm",
      tables: ["deals", "contacts", "deals"],
      role: "crm_app",
    });
    expect(plan.tables).toEqual(["deals", "contacts"]);
    expect(plan.deploy1MoveWithViewsSql).toEqual([
      'CREATE SCHEMA IF NOT EXISTS "app_crm";',
      'GRANT USAGE ON SCHEMA "app_crm" TO "crm_app";',
      'ALTER TABLE "public"."deals" SET SCHEMA "app_crm";',
      'ALTER TABLE "public"."contacts" SET SCHEMA "app_crm";',
      'CREATE VIEW "public"."deals" WITH (security_invoker = true) AS SELECT * FROM "app_crm"."deals";',
      'GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."deals" TO "crm_app";',
      'CREATE VIEW "public"."contacts" WITH (security_invoker = true) AS SELECT * FROM "app_crm"."contacts";',
      'GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."contacts" TO "crm_app";',
    ]);
    expect(plan.deploy2CleanupViewsSql).toEqual([
      'DROP VIEW IF EXISTS "public"."deals";',
      'DROP VIEW IF EXISTS "public"."contacts";',
    ]);
    expect(plan.rollbackSql).toEqual([
      'DROP VIEW IF EXISTS "public"."deals";',
      'DROP VIEW IF EXISTS "public"."contacts";',
      'ALTER TABLE "app_crm"."deals" SET SCHEMA "public";',
      'ALTER TABLE "app_crm"."contacts" SET SCHEMA "public";',
    ]);
  });

  it("includes migration ledger tables when --ledger is specified", async () => {
    const plan = await buildSchemaMovePlan({
      to: "app_crm",
      tables: ["deals"],
      ledger: "_app_migrations",
    });
    expect(plan.tables).toEqual([
      "deals",
      "_app_migrations",
      "_app_migrations_named",
    ]);
    expect(plan.deploy1MoveWithViewsSql).toEqual([
      'CREATE SCHEMA IF NOT EXISTS "app_crm";',
      'ALTER TABLE "public"."deals" SET SCHEMA "app_crm";',
      'ALTER TABLE "public"."_app_migrations" SET SCHEMA "app_crm";',
      'ALTER TABLE "public"."_app_migrations_named" SET SCHEMA "app_crm";',
      'CREATE VIEW "public"."deals" WITH (security_invoker = true) AS SELECT * FROM "app_crm"."deals";',
      'CREATE VIEW "public"."_app_migrations" WITH (security_invoker = true) AS SELECT * FROM "app_crm"."_app_migrations";',
      'CREATE VIEW "public"."_app_migrations_named" WITH (security_invoker = true) AS SELECT * FROM "app_crm"."_app_migrations_named";',
    ]);
    expect(plan.deploy2CleanupViewsSql).toEqual([
      'DROP VIEW IF EXISTS "public"."deals";',
      'DROP VIEW IF EXISTS "public"."_app_migrations";',
      'DROP VIEW IF EXISTS "public"."_app_migrations_named";',
    ]);
  });

  it("refuses reserved target schemas, framework core tables, unknown flags, and missing flag values", async () => {
    await expect(
      buildSchemaMovePlan({ to: "public", tables: ["deals"] }),
    ).rejects.toThrow();
    await expect(
      buildSchemaMovePlan({ to: "app_crm", tables: ["user", "settings"] }),
    ).rejects.toThrow(/framework core table/);

    const errors: string[] = [];
    const io = { log: () => {}, err: (msg: string) => errors.push(msg) };
    expect(
      await runDbMoveSchema(
        ["--to", "app_crm", "--tables", "deals", "--ledgr"],
        io,
      ),
    ).toBe(1);
    expect(errors.at(-1)).toMatch(/Unknown option: --ledgr/);

    expect(
      await runDbMoveSchema(
        ["--to", "app_crm", "--tables", "deals", "--ledger"],
        io,
      ),
    ).toBe(1);
    expect(errors.at(-1)).toMatch(/Missing or empty value for --ledger/);

    expect(
      await runDbMoveSchema(
        ["--to", "app_crm", "--tables", "deals", "--ledger="],
        io,
      ),
    ).toBe(1);
    expect(errors.at(-1)).toMatch(/Missing or empty value for --ledger/);

    expect(
      await runDbMoveSchema(
        ["--to", "app_crm", "--tables", "deals", "--lock-timeout", "0s"],
        io,
      ),
    ).toBe(1);
    expect(errors.at(-1)).toMatch(/Invalid --lock-timeout value "0s"/);

    expect(
      await runDbMoveSchema(
        ["--to", "app_crm", "--tables", "deals", "--lock-timeout=5s; DROP"],
        io,
      ),
    ).toBe(1);
    expect(errors.at(-1)).toMatch(/Invalid --lock-timeout value/);

    await expect(
      buildSchemaMovePlan({
        to: "app_crm",
        tables: ["deals"],
        role: "r".repeat(64),
      }),
    ).rejects.toThrow(/Invalid SQL identifier/);
  });

  it("moves tables with auto-updatable compatibility views supporting INSERT ... ON CONFLICT", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "db-move-schema-"));
    tmpDirs.push(dir);
    const dbUrl = `pglite:${path.join(dir, "db")}`;

    const seed = await createPostgresScriptClient(dbUrl);
    try {
      await seed.unsafe(
        `CREATE TABLE public.deals (id TEXT PRIMARY KEY, title TEXT NOT NULL)`,
      );
      await seed.unsafe(
        `INSERT INTO public.deals (id, title) VALUES ('d1', 'Acme')`,
      );
    } finally {
      await seed.end();
    }

    const logs: string[] = [];
    const errors: string[] = [];
    const code = await runDbMoveSchema(
      ["--to", "app_crm", "--tables", "deals", "--url", dbUrl, "--apply"],
      {
        log: (msg) => logs.push(msg),
        err: (msg) => errors.push(msg),
      },
    );
    expect(errors).toEqual([]);
    expect(code).toBe(0);
    expect(logs.join("\n")).toContain(
      'Moved 1 table(s) from "public" to "app_crm"',
    );

    const check = await createPostgresScriptClient(dbUrl);
    try {
      await check.unsafe(
        `INSERT INTO public.deals (id, title) VALUES ('d1', 'Acme Updated') ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title`,
      );
      const moved = (await check.unsafe(
        `SELECT id, title FROM "app_crm"."deals"`,
      )) as Array<{ id: string; title: string }>;
      expect(Array.from(moved)).toEqual([{ id: "d1", title: "Acme Updated" }]);
    } finally {
      await check.end();
    }
  });
});
