import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { closeDbExec, getDbExec } from "./client.js";
import { runMigrations } from "./migrations.js";

afterEach(async () => {
  await closeDbExec();
  vi.unstubAllEnvs();
});

describe("runMigrations with dedicated app schema (PGlite)", () => {
  it("creates schema, places ledger and unqualified DDL in app schema, and stays idempotent", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "an-mig-schema-"));
    vi.stubEnv("DATABASE_URL", `pglite:${path.join(dir, "db")}`);
    try {
      const plugin = runMigrations(
        [
          {
            version: 1,
            name: "create-items",
            sql: "CREATE TABLE items (id TEXT PRIMARY KEY, title TEXT NOT NULL)",
          },
        ],
        {
          schema: "app_forms",
          table: "forms_migrations",
        },
      );

      await plugin(null);

      const tables = await getDbExec().execute(
        `SELECT table_schema, table_name
         FROM information_schema.tables
         WHERE table_name IN ('items', 'forms_migrations', 'forms_migrations_named')
         ORDER BY table_schema, table_name`,
      );
      expect(tables.rows).toEqual([
        { table_schema: "app_forms", table_name: "forms_migrations" },
        { table_schema: "app_forms", table_name: "forms_migrations_named" },
        { table_schema: "app_forms", table_name: "items" },
      ]);

      // Rerun must be a no-op
      await plugin(null);
      const named = await getDbExec().execute(
        `SELECT name, version FROM "app_forms"."forms_migrations_named"`,
      );
      expect(named.rows).toEqual([{ name: "create-items", version: 1 }]);
    } finally {
      await closeDbExec();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("sets and resets search_path for CONCURRENTLY migrations targeting an app schema", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "an-mig-conc-"));
    vi.stubEnv("DATABASE_URL", `pglite:${path.join(dir, "db")}`);
    try {
      const plugin = runMigrations(
        [
          {
            version: 1,
            name: "create-items",
            sql: "CREATE TABLE items (id TEXT PRIMARY KEY, title TEXT NOT NULL)",
          },
          {
            version: 2,
            name: "index-items-concurrently",
            sql: "CREATE INDEX CONCURRENTLY IF NOT EXISTS items_title_idx ON items (title)",
          },
        ],
        {
          schema: "app_forms",
          table: "forms_migrations",
        },
      );

      await plugin(null);

      const idx = await getDbExec().execute(
        `SELECT schemaname, indexname
         FROM pg_indexes
         WHERE schemaname = 'app_forms' AND indexname = 'items_title_idx'`,
      );
      expect(idx.rows).toEqual([
        { schemaname: "app_forms", indexname: "items_title_idx" },
      ]);

      const sp = await getDbExec().execute("SHOW search_path");
      expect(String(sp.rows[0]?.search_path ?? "")).not.toContain("app_forms");
    } finally {
      await closeDbExec();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("fails loudly before creating ledger or app tables when public base tables have rows", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "an-mig-guard-"));
    vi.stubEnv("DATABASE_URL", `pglite:${path.join(dir, "db")}`);
    try {
      await getDbExec().execute(
        "CREATE TABLE public.deals (id TEXT PRIMARY KEY)",
      );
      await getDbExec().execute("INSERT INTO public.deals (id) VALUES ('d1')");

      const plugin = runMigrations(
        [
          {
            version: 1,
            name: "create-deals",
            sql: "CREATE TABLE IF NOT EXISTS deals (id TEXT PRIMARY KEY)",
          },
        ],
        {
          schema: "app_crm",
          table: "_app_migrations",
        },
      );

      const exitError = new Error("exit");
      const exitSpy = vi.spyOn(process, "exit").mockImplementation((() => {
        throw exitError;
      }) as never);
      const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        await expect(plugin(null)).rejects.toBe(exitError);
        expect(exitSpy).toHaveBeenCalledWith(1);
        expect(errSpy.mock.calls.flat().join("\n")).toMatch(
          /agent-native db-move-schema --to app_crm --tables deals/,
        );
      } finally {
        exitSpy.mockRestore();
        errSpy.mockRestore();
      }

      const appTables = await getDbExec().execute(
        `SELECT table_name
         FROM information_schema.tables
         WHERE table_schema = 'app_crm'`,
      );
      expect(appTables.rows).toEqual([]);
    } finally {
      await closeDbExec();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("allows dedicated-schema migrations when public table is empty or a compatibility view", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "an-mig-view-"));
    vi.stubEnv("DATABASE_URL", `pglite:${path.join(dir, "db")}`);
    try {
      await getDbExec().execute("CREATE SCHEMA app_crm");
      await getDbExec().execute(
        "CREATE TABLE app_crm.deals (id TEXT PRIMARY KEY)",
      );
      await getDbExec().execute("INSERT INTO app_crm.deals (id) VALUES ('d1')");
      await getDbExec().execute(
        "CREATE VIEW public.deals AS SELECT * FROM app_crm.deals",
      );
      await getDbExec().execute(
        "CREATE TABLE public.notes (id TEXT PRIMARY KEY)",
      );

      const plugin = runMigrations(
        [
          {
            version: 1,
            name: "create-deals",
            sql: "CREATE TABLE IF NOT EXISTS deals (id TEXT PRIMARY KEY)",
          },
          {
            version: 2,
            name: "create-notes",
            sql: "CREATE TABLE IF NOT EXISTS notes (id TEXT PRIMARY KEY)",
          },
        ],
        {
          schema: "app_crm",
          table: "_app_migrations",
        },
      );

      await plugin(null);

      const appTables = await getDbExec().execute(
        `SELECT table_name
         FROM information_schema.tables
         WHERE table_schema = 'app_crm' AND table_name IN ('deals', 'notes')
         ORDER BY table_name`,
      );
      expect(appTables.rows).toEqual([
        { table_name: "deals" },
        { table_name: "notes" },
      ]);
    } finally {
      await closeDbExec();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("treats PostgreSQL 3F000 (missing schema) during initial ledger probe as a fresh database", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "an-mig-3f000-"));
    vi.stubEnv("DATABASE_URL", `pglite:${path.join(dir, "db")}`);
    try {
      const exec = getDbExec();
      const origExecute = exec.execute.bind(exec);
      let firstProbe = true;
      // raw-sql-ok: test spy simulating PostgreSQL 3F000 missing-schema error
      const spy = vi.spyOn(exec, "execute").mockImplementation(async (stmt) => {
        const sql =
          typeof stmt === "string" ? stmt : (stmt as { sql: string }).sql;
        if (firstProbe && sql.includes("SELECT MAX(version)")) {
          firstProbe = false;
          throw Object.assign(new Error('schema "app_fresh" does not exist'), {
            code: "3F000",
          });
        }
        return origExecute(stmt);
      });
      try {
        const plugin = runMigrations(
          [
            {
              version: 1,
              name: "create-items",
              sql: "CREATE TABLE items (id TEXT PRIMARY KEY)",
            },
          ],
          { schema: "app_fresh", table: "fresh_migrations" },
        );
        await plugin(null);
      } finally {
        spy.mockRestore();
      }
      const tables = await getDbExec().execute(
        `SELECT table_name FROM information_schema.tables WHERE table_schema = 'app_fresh' ORDER BY table_name`,
      );
      expect(tables.rows).toEqual([
        { table_name: "fresh_migrations" },
        { table_name: "fresh_migrations_named" },
        { table_name: "items" },
      ]);
    } finally {
      await closeDbExec();
      await rm(dir, { recursive: true, force: true });
    }
  });
});
