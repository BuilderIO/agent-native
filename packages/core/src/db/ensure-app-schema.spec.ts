import { afterEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import type { DbExec } from "./client.js";
import {
  assertNoUnmigratedPublicTables,
  ensureAppSchema,
} from "./ensure-app-schema.js";

function toDollarParams(sql: string): string {
  let n = 0;
  return sql.replace(/\?/g, () => `$${++n}`);
}

async function createPgliteExec() {
  const pg = await createTestPglite({ reuseEmptyBootstrap: true });
  const exec: DbExec = {
    execute: async (statement) => {
      const sql = typeof statement === "string" ? statement : statement.sql;
      const args = typeof statement === "string" ? [] : statement.args;
      const result = await pg.query(toDollarParams(sql), args);
      return {
        rows: result.rows as Record<string, unknown>[],
        rowsAffected: result.affectedRows ?? 0,
      };
    },
  };
  return { pg, exec };
}

afterEach(() => {
  vi.unstubAllEnvs();
  resetAppConfigForTests();
});

describe("ensureAppSchema", () => {
  it("no-ops for public", async () => {
    const exec: DbExec = { execute: vi.fn() };
    await expect(ensureAppSchema(exec, "public")).resolves.toBe("exists");
    expect(exec.execute).not.toHaveBeenCalled();
  });

  it("creates a missing app schema on PGlite and skips creation on rerun", async () => {
    const { pg, exec } = await createPgliteExec();
    try {
      expect(await ensureAppSchema(exec, "app_forms")).toBe("created");
      const check = await pg.query(
        "SELECT nspname FROM pg_namespace WHERE nspname = 'app_forms'",
      );
      expect(check.rows).toHaveLength(1);
      expect(await ensureAppSchema(exec, "app_forms")).toBe("exists");
    } finally {
      await pg.close();
    }
  });

  it("skips CREATE SCHEMA when the schema already exists and current_user has USAGE and CREATE", async () => {
    const execute = vi.fn(async () => ({
      rows: [{ nspname: "app_crm", can_use: true, can_create: true }],
      rowsAffected: 0,
    }));
    await expect(ensureAppSchema({ execute }, "app_crm")).resolves.toBe(
      "exists",
    );
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("throws actionable guidance when schema exists without USAGE or CREATE privilege", async () => {
    const noUsage = vi.fn(async () => ({
      rows: [{ nspname: "app_crm", can_use: false, can_create: true }],
      rowsAffected: 0,
    }));
    await expect(
      ensureAppSchema({ execute: noUsage }, "app_crm"),
    ).rejects.toThrow(/USAGE.*GRANT USAGE, CREATE ON SCHEMA "app_crm"/);

    const noCreate = vi.fn(async () => ({
      rows: [{ nspname: "app_crm", can_use: true, can_create: false }],
      rowsAffected: 0,
    }));
    await expect(
      ensureAppSchema({ execute: noCreate }, "app_crm"),
    ).rejects.toThrow(/CREATE.*GRANT USAGE, CREATE ON SCHEMA "app_crm"/);
  });

  it("refuses to create a schema from betaSchemaOwner=production preview runtime", async () => {
    defineAppConfig({ migration: { betaSchemaOwner: "production" } });
    const execute = vi.fn(async () => ({ rows: [], rowsAffected: 0 }));
    await expect(ensureAppSchema({ execute }, "app_preview")).rejects.toThrow(
      /Refusing to create PostgreSQL schema "app_preview"/,
    );
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("wraps 42501 permission errors with remediation SQL", async () => {
    const execute = vi.fn(async (stmt: unknown) => {
      const sql =
        typeof stmt === "string" ? stmt : (stmt as { sql: string }).sql;
      if (sql.includes("pg_namespace")) return { rows: [], rowsAffected: 0 };
      const err = Object.assign(new Error("permission denied for database"), {
        code: "42501",
      });
      throw err;
    });
    await expect(ensureAppSchema({ execute }, "app_billing")).rejects.toThrow(
      /CREATE SCHEMA IF NOT EXISTS "app_billing"; GRANT USAGE, CREATE ON SCHEMA "app_billing"/,
    );
  });
});

describe("assertNoUnmigratedPublicTables", () => {
  it("throws when public base table has rows and dedicated app table is missing or empty", async () => {
    const { pg, exec } = await createPgliteExec();
    try {
      await pg.exec(
        "CREATE SCHEMA app_crm; CREATE TABLE public.deals (id TEXT PRIMARY KEY); INSERT INTO public.deals VALUES ('d1');",
      );
      await expect(
        assertNoUnmigratedPublicTables(exec, "app_crm", ["deals"]),
      ).rejects.toThrow(
        /agent-native db-move-schema --to app_crm --tables deals/,
      );

      await pg.exec("CREATE TABLE app_crm.deals (id TEXT PRIMARY KEY);");
      await expect(
        assertNoUnmigratedPublicTables(exec, "app_crm", ["deals"]),
      ).rejects.toThrow(/deals/);
    } finally {
      await pg.close();
    }
  });

  it("allows migrated tables and public compatibility views", async () => {
    const { pg, exec } = await createPgliteExec();
    try {
      await pg.exec(
        "CREATE SCHEMA app_crm; CREATE TABLE app_crm.deals (id TEXT PRIMARY KEY); INSERT INTO app_crm.deals VALUES ('d1'); CREATE VIEW public.deals AS SELECT * FROM app_crm.deals;",
      );
      await expect(
        assertNoUnmigratedPublicTables(exec, "app_crm", ["deals"]),
      ).resolves.toBeUndefined();
    } finally {
      await pg.close();
    }
  });
});
