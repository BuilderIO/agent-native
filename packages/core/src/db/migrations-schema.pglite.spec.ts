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
});
