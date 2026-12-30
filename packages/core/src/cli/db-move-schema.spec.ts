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
  it("builds a 3-deploy search_path bridge plan with rollback SQL", async () => {
    const plan = await buildSchemaMovePlan({
      to: "app_crm",
      tables: ["deals", "contacts", "deals"],
      role: "crm_app",
    });
    expect(plan.tables).toEqual(["deals", "contacts"]);
    expect(plan.deploy1BridgeSql).toBe(
      'ALTER ROLE "crm_app" SET search_path = "$user", public, "app_crm";',
    );
    expect(plan.deploy2ForwardSql).toEqual([
      'CREATE SCHEMA IF NOT EXISTS "app_crm";',
      'ALTER TABLE "public"."deals" SET SCHEMA "app_crm";',
      'ALTER TABLE "public"."contacts" SET SCHEMA "app_crm";',
    ]);
    expect(plan.rollbackSql).toEqual([
      'ALTER TABLE "app_crm"."deals" SET SCHEMA "public";',
      'ALTER TABLE "app_crm"."contacts" SET SCHEMA "public";',
    ]);
    expect(plan.deploy3CleanupSql).toBe(
      'ALTER ROLE "crm_app" RESET search_path;',
    );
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
    expect(plan.deploy2ForwardSql).toEqual([
      'CREATE SCHEMA IF NOT EXISTS "app_crm";',
      'ALTER TABLE "public"."deals" SET SCHEMA "app_crm";',
      'ALTER TABLE "public"."_app_migrations" SET SCHEMA "app_crm";',
      'ALTER TABLE "public"."_app_migrations_named" SET SCHEMA "app_crm";',
    ]);
    expect(plan.rollbackSql).toEqual([
      'ALTER TABLE "app_crm"."deals" SET SCHEMA "public";',
      'ALTER TABLE "app_crm"."_app_migrations" SET SCHEMA "public";',
      'ALTER TABLE "app_crm"."_app_migrations_named" SET SCHEMA "public";',
    ]);
  });

  it("refuses reserved target schemas and framework core tables", async () => {
    await expect(
      buildSchemaMovePlan({ to: "public", tables: ["deals"] }),
    ).rejects.toThrow();
    await expect(
      buildSchemaMovePlan({ to: "app_crm", tables: ["user", "settings"] }),
    ).rejects.toThrow(/framework core table/);
  });

  it("applies table moves transactionally against PGlite while preserving rows", async () => {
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
      const moved = (await check.unsafe(
        `SELECT id, title FROM "app_crm"."deals"`,
      )) as Array<{ id: string; title: string }>;
      expect(Array.from(moved)).toEqual([{ id: "d1", title: "Acme" }]);
    } finally {
      await check.end();
    }
  });
});
