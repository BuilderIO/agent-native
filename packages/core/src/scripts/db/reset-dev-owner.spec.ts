import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { createPostgresScriptClient } from "./postgres-client.js";
import dbResetDevOwner from "./reset-dev-owner.js";

const tmpDirs: string[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  for (const dir of tmpDirs.splice(0)) {
    await rm(dir, { recursive: true, force: true });
  }
});

describe("db-reset-dev-owner", () => {
  it("reassigns local@localhost rows in the requested schema and supports --dry-run", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "db-reset-owner-"));
    tmpDirs.push(dir);
    const dbDir = path.join(dir, "db");
    const dbUrl = `pglite:${dbDir}`;

    const seed = await createPostgresScriptClient(dbUrl);
    try {
      await seed.unsafe(`CREATE SCHEMA app_crm`);
      await seed.unsafe(
        `CREATE TABLE public.notes (id TEXT PRIMARY KEY, owner_email TEXT NOT NULL)`,
      );
      await seed.unsafe(
        `CREATE TABLE app_crm.deals (id TEXT PRIMARY KEY, owner_email TEXT NOT NULL)`,
      );
      await seed.unsafe(
        `INSERT INTO public.notes VALUES ('n1', 'local@localhost')`,
      );
      await seed.unsafe(
        `INSERT INTO app_crm.deals VALUES ('d1', 'local@localhost')`,
      );
    } finally {
      await seed.end();
    }

    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    await dbResetDevOwner([
      "--to",
      "alice@example.com",
      "--schema",
      "app_crm",
      "--dry-run",
      "--db",
      dbDir,
    ]);
    expect(logSpy.mock.calls.flat().join("\n")).toContain("dry-run");

    await dbResetDevOwner([
      "--to",
      "alice@example.com",
      "--schema",
      "app_crm",
      "--db",
      dbDir,
    ]);

    const check = await createPostgresScriptClient(dbUrl);
    try {
      const publicRow = (await check.unsafe(
        `SELECT owner_email FROM public.notes WHERE id = 'n1'`,
      )) as Array<{ owner_email: string }>;
      const crmRow = (await check.unsafe(
        `SELECT owner_email FROM app_crm.deals WHERE id = 'd1'`,
      )) as Array<{ owner_email: string }>;
      expect(publicRow[0]?.owner_email).toBe("local@localhost");
      expect(crmRow[0]?.owner_email).toBe("alice@example.com");
    } finally {
      await check.end();
    }
  });
});
