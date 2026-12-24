import { afterEach, describe, expect, it, vi } from "vitest";

import { scopeAppStateSessionId } from "../application-state/session-id.js";

describe("extensions/store", () => {
  afterEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it("initializes extension tables without rebuilding existing tool_data", async () => {
    const statements: string[] = [];
    const client = {
      execute: vi.fn(
        async (input: string | { sql: string; args: unknown[] }) => {
          statements.push(typeof input === "string" ? input : input.sql);
          return { rows: [], rowsAffected: 0 };
        },
      ),
    };

    vi.doMock("../db/client.js", () => ({
      getEnclosingTransactionDbExec: () => undefined,
      getDbExec: () => client,
      isProductionServerlessFunctionRuntime: () => false,
      isConnectionError: () => false,
      isLocalDatabase: () => true,
      retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
    }));
    vi.doMock("../db/create-get-db.js", () => ({
      createGetDb: () => () => ({}),
    }));
    vi.doMock("../sharing/registry.js", () => ({
      registerShareableResource: vi.fn(),
    }));

    const { ensureExtensionsTables } = await import("./store.js");

    await ensureExtensionsTables();

    expect(
      statements.some((sql) =>
        /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+tools/i.test(sql),
      ),
    ).toBe(true);
    expect(
      statements.some((sql) =>
        /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+extensions/i.test(sql),
      ),
    ).toBe(false);
    expect(
      statements.some((sql) =>
        /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+tool_history/i.test(sql),
      ),
    ).toBe(true);
    expect(
      statements.some((sql) =>
        /ALTER\s+TABLE\s+tool_shares\s+ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+notified_at/i.test(
          sql,
        ),
      ),
    ).toBe(true);
    expect(
      statements.some((sql) => /RENAME\s+TO\s+tool_data_old/i.test(sql)),
    ).toBe(false);
    expect(
      statements.some((sql) => /DROP\s+TABLE\s+tool_data_old/i.test(sql)),
    ).toBe(false);
  }, 15_000);

  it("ignores the optional misnamed extensions-table backfill when the table is absent", async () => {
    const client = {
      execute: vi.fn(
        async (input: string | { sql: string; args: unknown[] }) => {
          const sql = typeof input === "string" ? input : input.sql;
          if (/\bFROM\s+extensions\b/i.test(sql)) {
            throw new Error('relation "extensions" does not exist');
          }
          return { rows: [], rowsAffected: 0 };
        },
      ),
    };

    vi.doMock("../db/client.js", () => ({
      getEnclosingTransactionDbExec: () => undefined,
      getDbExec: () => client,
      isProductionServerlessFunctionRuntime: () => false,
      isConnectionError: () => false,
      isLocalDatabase: () => true,
      retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
    }));
    vi.doMock("../db/create-get-db.js", () => ({
      createGetDb: () => () => ({}),
    }));
    vi.doMock("../sharing/registry.js", () => ({
      registerShareableResource: vi.fn(),
    }));

    const { ensureExtensionsTables } = await import("./store.js");

    await expect(ensureExtensionsTables()).resolves.toBeUndefined();
  });

  it("retries table initialization after a transient setup failure", async () => {
    let failCreateToolsOnce = true;
    const statements: string[] = [];
    const client = {
      execute: vi.fn(
        async (input: string | { sql: string; args: unknown[] }) => {
          const sql = typeof input === "string" ? input : input.sql;
          statements.push(sql);
          if (
            failCreateToolsOnce &&
            /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+tools/i.test(sql)
          ) {
            failCreateToolsOnce = false;
            throw new Error("database setup failed");
          }
          return { rows: [], rowsAffected: 0 };
        },
      ),
    };

    vi.doMock("../db/client.js", () => ({
      getEnclosingTransactionDbExec: () => undefined,
      getDbExec: () => client,
      isProductionServerlessFunctionRuntime: () => false,
      isConnectionError: () => false,
      isLocalDatabase: () => true,
      retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
    }));
    vi.doMock("../db/create-get-db.js", () => ({
      createGetDb: () => () => ({}),
    }));
    vi.doMock("../sharing/registry.js", () => ({
      registerShareableResource: vi.fn(),
    }));

    const { ensureExtensionsTables } = await import("./store.js");

    await expect(ensureExtensionsTables()).rejects.toThrow(
      "database setup failed",
    );
    await expect(ensureExtensionsTables()).resolves.toBeUndefined();
    expect(
      statements.filter((sql) =>
        /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+tools/i.test(sql),
      ),
    ).toHaveLength(2);
  });

  it("creates new extensions as private even inside an organization", async () => {
    const insertedRows: unknown[] = [];
    const db = {
      insert: vi.fn(() => ({
        values: vi.fn(async (row: unknown) => {
          insertedRows.push(row);
        }),
      })),
    };
    const client = {
      execute: vi.fn(async () => ({ rows: [], rowsAffected: 0 })),
    };

    vi.doMock("../db/client.js", () => ({
      getEnclosingTransactionDbExec: () => undefined,
      getDbExec: () => client,
      isProductionServerlessFunctionRuntime: () => false,
      isConnectionError: () => false,
      isLocalDatabase: () => true,
      retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
    }));
    vi.doMock("../db/create-get-db.js", () => ({
      createGetDb: () => () => db,
    }));
    vi.doMock("../sharing/registry.js", () => ({
      registerShareableResource: vi.fn(),
    }));

    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { createExtension } = await import("./store.js");

    await expect(
      runWithRequestContext({ userEmail: "owner@example.com" }, () =>
        createExtension({ name: "Unresolved", content: "<div>Test</div>" }),
      ),
    ).rejects.toThrow(/scope/);
    expect(insertedRows).toHaveLength(0);
    const extension = await runWithRequestContext(
      { userEmail: "owner@example.com", orgId: "org-123" },
      () =>
        createExtension({
          name: "Foobar",
          content: "<div>Foobar</div>",
        }),
    );

    expect(extension).toMatchObject({
      name: "Foobar",
      ownerEmail: "owner@example.com",
      orgId: "org-123",
      visibility: "private",
    });
    expect(insertedRows).toHaveLength(1);
    expect(insertedRows[0]).toMatchObject({ visibility: "private" });
    expect(
      client.execute.mock.calls.some((call) => {
        const input = call[0] as string | { sql: string };
        const sql = typeof input === "string" ? input : input.sql;
        return /INSERT\s+INTO\s+tool_history/i.test(sql);
      }),
    ).toBe(true);
  });

  it("surfaces extension marker persistence failures", async () => {
    const insertedRows: unknown[] = [];
    const db = {
      insert: vi.fn(() => ({
        values: vi.fn(async (row: unknown) => {
          insertedRows.push(row);
        }),
      })),
    };
    const client = {
      execute: vi.fn(async () => ({ rows: [], rowsAffected: 0 })),
    };
    const appStatePut = vi.fn(async () => {
      throw new Error("marker unavailable");
    });

    vi.doMock("../application-state/store.js", () => ({
      appStatePut,
    }));
    vi.doMock("../db/client.js", () => ({
      getEnclosingTransactionDbExec: () => undefined,
      getDbExec: () => client,
      isProductionServerlessFunctionRuntime: () => false,
      isConnectionError: () => false,
      isLocalDatabase: () => true,
      retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
    }));
    vi.doMock("../db/create-get-db.js", () => ({
      createGetDb: () => () => db,
    }));
    vi.doMock("../sharing/registry.js", () => ({
      registerShareableResource: vi.fn(),
    }));

    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { createExtension } = await import("./store.js");

    await expect(
      runWithRequestContext(
        { userEmail: "owner@example.com", orgScope: "personal" },
        () =>
          createExtension({
            name: "Foobar",
            content: "<div>Foobar</div>",
          }),
      ),
    ).rejects.toThrow("marker unavailable");

    expect(insertedRows).toHaveLength(1);
    expect(appStatePut).toHaveBeenCalledWith(
      scopeAppStateSessionId("owner@example.com", null),
      "__extensions_change__",
      expect.objectContaining({ owner: "owner@example.com" }),
    );
  });

  it("excludes globally-hidden extensions by default and includes them on request", async () => {
    const allRows = [
      {
        id: "ext-visible",
        name: "Visible",
        archivedAt: null,
        hiddenAt: null,
      },
      {
        id: "ext-hidden",
        name: "Hidden",
        archivedAt: null,
        hiddenAt: "2026-06-08T00:00:00.000Z",
      },
      {
        id: "ext-archived",
        name: "Archived",
        archivedAt: "2026-07-22T00:00:00.000Z",
        hiddenAt: null,
      },
    ];
    const andSpy = vi.fn((...args: unknown[]) => ({
      __filter: args.some(
        (arg) => (arg as { kind?: string } | null)?.kind === "hidden",
      )
        ? "default"
        : "global",
      args,
    }));
    let isNullCall = 0;
    const isNullSpy = vi.fn(() => ({
      kind: ++isNullCall <= 2 ? "hidden" : "archived",
    }));
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn((where: unknown) =>
            Promise.resolve(
              (where as any).__filter === "default"
                ? allRows.filter(
                    (row) => row.archivedAt == null && row.hiddenAt == null,
                  )
                : (where as any).__filter === "global"
                  ? allRows.filter((row) => row.archivedAt == null)
                  : allRows,
            ),
          ),
        })),
      })),
    };
    const client = {
      execute: vi.fn(async () => ({ rows: [], rowsAffected: 0 })),
    };

    vi.doMock("../db/client.js", () => ({
      getEnclosingTransactionDbExec: () => undefined,
      getDbExec: () => client,
      isProductionServerlessFunctionRuntime: () => false,
      isConnectionError: () => false,
      isLocalDatabase: () => true,
      retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
    }));
    vi.doMock("../db/create-get-db.js", () => ({
      createGetDb: () => () => db,
    }));
    vi.doMock("../sharing/registry.js", () => ({
      registerShareableResource: vi.fn(),
    }));
    vi.doMock("../sharing/access.js", () => ({
      accessFilter: vi.fn(() => null),
      assertAccess: vi.fn(async () => ({ role: "owner", resource: {} })),
      resolveAccess: vi.fn(async () => ({ role: "owner", resource: {} })),
      ForbiddenError: class ForbiddenError extends Error {},
    }));
    vi.doMock("drizzle-orm", async (importOriginal) => {
      const actual = await importOriginal<typeof import("drizzle-orm")>();
      return { ...actual, and: andSpy, isNull: isNullSpy };
    });

    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { listExtensions } = await import("./store.js");

    const visibleOnly = await runWithRequestContext(
      { userEmail: "owner@example.com" },
      () => listExtensions({ includeHidden: true }),
    );
    expect(visibleOnly.map((row) => row.id)).toEqual(["ext-visible"]);
    expect(isNullSpy).toHaveBeenCalled();

    const withHidden = await runWithRequestContext(
      { userEmail: "owner@example.com" },
      () =>
        listExtensions({ includeHidden: true, includeGloballyHidden: true }),
    );
    expect(withHidden.map((row) => row.id)).toEqual([
      "ext-visible",
      "ext-hidden",
    ]);
  });

  it("does not recover an archived extension as a recent duplicate", async () => {
    const andSpy = vi.fn((...args: unknown[]) => ({ args }));
    const isNullSpy = vi.fn((column: { name?: string }) => ({
      kind: column.name,
    }));
    const where = vi.fn(() => ({ limit: vi.fn(async () => []) }));
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({ where })),
      })),
    };
    const client = {
      execute: vi.fn(async () => ({ rows: [], rowsAffected: 0 })),
    };

    vi.doMock("../db/client.js", () => ({
      getEnclosingTransactionDbExec: () => undefined,
      getDbExec: () => client,
      isProductionServerlessFunctionRuntime: () => false,
      isConnectionError: () => false,
      isLocalDatabase: () => true,
      retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
    }));
    vi.doMock("../db/create-get-db.js", () => ({
      createGetDb: () => () => db,
    }));
    vi.doMock("../sharing/registry.js", () => ({
      registerShareableResource: vi.fn(),
    }));
    vi.doMock("drizzle-orm", async (importOriginal) => {
      const actual = await importOriginal<typeof import("drizzle-orm")>();
      return { ...actual, and: andSpy, isNull: isNullSpy };
    });

    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { findRecentDuplicateExtension } = await import("./store.js");

    await expect(
      runWithRequestContext(
        { userEmail: "owner@example.com", orgScope: "personal" },
        () =>
          findRecentDuplicateExtension({
            name: "Foobar",
            content: "<div>Foobar</div>",
          }),
      ),
    ).resolves.toBeNull();

    expect(
      andSpy.mock.calls[0]?.some(
        (arg) => (arg as { kind?: string }).kind === "archived_at",
      ),
    ).toBe(true);
    expect(where).toHaveBeenCalledOnce();
  });

  it("globally hides and unhides an extension on the tools row", async () => {
    const statements: { sql: string; args: unknown[] }[] = [];
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(async () => [
            {
              id: "ext-1",
              ownerEmail: "owner@example.com",
              orgId: "org-123",
              visibility: "org",
            },
          ]),
        })),
      })),
    };
    const client = {
      execute: vi.fn(
        async (input: string | { sql: string; args: unknown[] }) => {
          if (typeof input !== "string") statements.push(input);
          return { rows: [], rowsAffected: 0 };
        },
      ),
    };

    vi.doMock("../application-state/store.js", () => ({
      appStatePut: vi.fn(async () => {}),
    }));
    vi.doMock("../server/poll.js", () => ({
      recordChange: vi.fn(),
    }));
    vi.doMock("../db/client.js", () => ({
      getEnclosingTransactionDbExec: () => undefined,
      getDbExec: () => client,
      isProductionServerlessFunctionRuntime: () => false,
      isConnectionError: () => false,
      isLocalDatabase: () => true,
      retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
    }));
    vi.doMock("../db/create-get-db.js", () => ({
      createGetDb: () => () => db,
    }));
    vi.doMock("../sharing/registry.js", () => ({
      registerShareableResource: vi.fn(),
    }));
    const assertAccess = vi.fn(async () => ({ role: "owner", resource: {} }));
    vi.doMock("../sharing/access.js", () => ({
      accessFilter: vi.fn(() => null),
      assertAccess,
      resolveAccess: vi.fn(async () => ({ role: "owner", resource: {} })),
      ForbiddenError: class ForbiddenError extends Error {},
    }));

    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { globalHideExtension, globalUnhideExtension } =
      await import("./store.js");

    await runWithRequestContext({ userEmail: "admin@example.com" }, () =>
      globalHideExtension("ext-1"),
    );
    expect(assertAccess).toHaveBeenCalledWith("extension", "ext-1", "admin");
    const hideStmt = statements.find((s) =>
      /UPDATE\s+tools\s+SET\s+hidden_at\s*=\s*\?/i.test(s.sql),
    );
    expect(hideStmt).toBeTruthy();
    expect(hideStmt?.args).toContain("admin@example.com");

    statements.length = 0;
    await runWithRequestContext({ userEmail: "admin@example.com" }, () =>
      globalUnhideExtension("ext-1"),
    );
    expect(
      statements.some((s) =>
        /UPDATE\s+tools\s+SET\s+hidden_at\s*=\s*NULL/i.test(s.sql),
      ),
    ).toBe(true);
  });

  it("refuses to flip an existing extension to public visibility", async () => {
    const client = {
      execute: vi.fn(async () => ({ rows: [], rowsAffected: 0 })),
    };
    const db = {};

    vi.doMock("../db/client.js", () => ({
      getEnclosingTransactionDbExec: () => undefined,
      getDbExec: () => client,
      isProductionServerlessFunctionRuntime: () => false,
      isConnectionError: () => false,
      isLocalDatabase: () => true,
      retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
    }));
    vi.doMock("../db/create-get-db.js", () => ({
      createGetDb: () => () => db,
    }));
    vi.doMock("../sharing/registry.js", () => ({
      registerShareableResource: vi.fn(),
    }));
    vi.doMock("../sharing/access.js", () => ({
      accessFilter: vi.fn(() => null),
      assertAccess: vi.fn(async () => ({ role: "owner", resource: {} })),
      resolveAccess: vi.fn(async () => ({ role: "owner", resource: {} })),
      ForbiddenError: class ForbiddenError extends Error {
        statusCode = 403;
      },
    }));

    const { updateExtension } = await import("./store.js");
    await expect(
      updateExtension("ext-1", { visibility: "public" }),
    ).rejects.toThrow(/cannot be made public/i);
  });

  it("refuses full content replacement without explicit opt-in", async () => {
    const client = {
      execute: vi.fn(async () => ({ rows: [], rowsAffected: 0 })),
    };

    vi.doMock("../db/client.js", () => ({
      getEnclosingTransactionDbExec: () => undefined,
      getDbExec: () => client,
      isProductionServerlessFunctionRuntime: () => false,
      isConnectionError: () => false,
      isLocalDatabase: () => true,
      retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
    }));
    vi.doMock("../db/create-get-db.js", () => ({
      createGetDb: () => () => ({}),
    }));
    vi.doMock("../sharing/registry.js", () => ({
      registerShareableResource: vi.fn(),
    }));
    vi.doMock("../sharing/access.js", () => ({
      accessFilter: vi.fn(() => null),
      assertAccess: vi.fn(async () => ({ role: "owner", resource: {} })),
      resolveAccess: vi.fn(async () => ({ role: "owner", resource: {} })),
      ForbiddenError: class ForbiddenError extends Error {
        statusCode = 403;
      },
    }));

    const { updateExtensionContent } = await import("./store.js");
    await expect(
      updateExtensionContent("ext-1", {
        content: "<div>replacement</div>",
      }),
    ).rejects.toThrow(/allowFullReplacement=true/i);
  });
});
