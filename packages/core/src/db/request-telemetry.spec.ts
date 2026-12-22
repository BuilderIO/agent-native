import { afterEach, describe, expect, it, vi } from "vitest";

import { withDbTimeout } from "./client.js";
import {
  beginDatabaseOperation,
  createDatabaseRequestTelemetry,
  databaseCallSite,
  runWithDatabaseRequestTelemetry,
  takeDatabaseCallSites,
  trackDatabaseCallSites,
} from "./request-telemetry.js";

afterEach(() => {
  vi.useRealTimers();
});

describe("database request telemetry", () => {
  it("tracks cumulative operation time and overlapping wall time separately", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const telemetry = createDatabaseRequestTelemetry();

    runWithDatabaseRequestTelemetry(telemetry, () => {
      const finishFirst = beginDatabaseOperation("query");
      vi.setSystemTime(10);
      const finishSecond = beginDatabaseOperation("query");
      vi.setSystemTime(20);
      finishFirst("success");
      vi.setSystemTime(30);
      finishSecond("success");
    });

    expect(telemetry.queryCount).toBe(2);
    expect(telemetry.operationTotalMs).toBe(40);
    expect(telemetry.operationWallMs).toBe(30);
    expect(telemetry.slowestOperationMs).toBe(20);
  });

  it("tracks a direct HTTP query as one database query", async () => {
    const telemetry = createDatabaseRequestTelemetry();

    await runWithDatabaseRequestTelemetry(telemetry, () =>
      withDbTimeout("http-query", async () => "ok", 100),
    );

    expect(telemetry.operationCount).toBe(1);
    expect(telemetry.queryCount).toBe(1);
  });

  it("records returned rows and observed catalog and migration-table queries", async () => {
    const telemetry = createDatabaseRequestTelemetry();

    await runWithDatabaseRequestTelemetry(telemetry, () =>
      withDbTimeout(
        "http-query",
        async () => ({ rows: [{ name: "one" }, { name: "two" }] }),
        100,
        undefined,
        {
          sql: "SELECT name FROM information_schema.columns JOIN _org_migrations_named ON true",
        },
      ),
    );

    expect(telemetry.queryCount).toBe(1);
    expect(telemetry.rowsReturned).toBe(2);
    expect(telemetry.catalogQueryCount).toBe(1);
    expect(telemetry.migrationTableQueryCount).toBe(1);
  });

  it("classifies app-prefixed migration tables", async () => {
    const telemetry = createDatabaseRequestTelemetry();

    await runWithDatabaseRequestTelemetry(telemetry, () =>
      withDbTimeout("http-query", async () => [], 100, undefined, {
        sql: 'SELECT name FROM public."forms_migrations"',
      }),
    );

    expect(telemetry.migrationTableQueryCount).toBe(1);
  });

  it("does not classify catalog names inside comments or string literals", async () => {
    const telemetry = createDatabaseRequestTelemetry();

    await runWithDatabaseRequestTelemetry(telemetry, () =>
      withDbTimeout("http-query", async () => [{ ok: true }], 100, undefined, {
        sql: "SELECT 'pg_catalog._fake_migrations' AS note -- information_schema",
      }),
    );

    expect(telemetry.rowsReturned).toBe(1);
    expect(telemetry.catalogQueryCount).toBe(0);
    expect(telemetry.migrationTableQueryCount).toBe(0);
  });

  // Without AsyncLocalStorage nothing scopes the telemetry to the request, so
  // reporting it as measured would log zero database work as a real reading.
  it("reports the request as unmeasured when the runtime has no AsyncLocalStorage", async () => {
    const storageKey = Symbol.for(
      "@agent-native/core/db.request-telemetry-storage",
    );
    const globals = globalThis as Record<symbol, unknown>;
    const savedStorage = globals[storageKey];
    Reflect.deleteProperty(globals, storageKey);
    vi.resetModules();
    vi.doMock("../shared/optional-node-builtins.js", () => ({
      getAsyncLocalStorageCtor: () => undefined,
    }));
    try {
      const telemetryModule = await import("./request-telemetry.js");

      expect(
        telemetryModule.enterDatabaseRequestTelemetry(
          telemetryModule.createDatabaseRequestTelemetry(),
        ),
      ).toBe(false);
    } finally {
      vi.doUnmock("../shared/optional-node-builtins.js");
      vi.resetModules();
      globals[storageKey] = savedStorage;
    }
  });

  describe("call sites", () => {
    async function readSettingRaw() {
      return withDbTimeout("query", async () => [], 1_000, undefined, {
        sql: "SELECT value FROM settings WHERE key = ?",
      });
    }
    async function resolveEngine() {
      await readSettingRaw();
      await readSettingRaw();
    }
    async function loadThread() {
      return withDbTimeout("query", async () => [], 1_000, undefined, {
        sql: "SELECT * FROM chat_threads WHERE id = ?",
      });
    }

    it("counts the request's queries by the functions that issued them", async () => {
      const telemetry = createDatabaseRequestTelemetry();

      const sites = await runWithDatabaseRequestTelemetry(
        telemetry,
        async () => {
          trackDatabaseCallSites();
          await resolveEngine();
          await loadThread();
          return takeDatabaseCallSites(10);
        },
      );

      expect(sites).toHaveLength(2);
      expect(sites?.[0]).toMatch(/^readSettingRaw<resolveEngine=2\/\d+ms$/);
      expect(sites?.[1]).toMatch(/^loadThread(<[^=]+)?=1\/\d+ms$/);
    });

    it("stops counting once the call sites are taken", async () => {
      const telemetry = createDatabaseRequestTelemetry();

      const [first, second] = await runWithDatabaseRequestTelemetry(
        telemetry,
        async () => {
          trackDatabaseCallSites();
          await loadThread();
          const taken = takeDatabaseCallSites(10);
          await loadThread();
          return [taken, takeDatabaseCallSites(10)];
        },
      );

      expect(first).toHaveLength(1);
      expect(second).toBeUndefined();
      expect(telemetry.queryCount).toBe(2);
    });

    it("names a pooled Neon query past the pool's retry wrappers", () => {
      const stack = [
        "Error",
        "    at captureStack (file:///app/.output/server/chunks/nitro.mjs:10:5)",
        "    at beginDatabaseOperation (file:///app/.output/server/chunks/nitro.mjs:20:5)",
        "    at withDbTimeout (file:///app/.output/server/chunks/nitro.mjs:30:5)",
        "    at runAttempt (file:///app/.output/server/chunks/nitro.mjs:40:5)",
        "    at retryOnConnectionError (file:///app/.output/server/chunks/nitro.mjs:50:5)",
        "    at resilientQuery (file:///app/.output/server/chunks/nitro.mjs:60:5)",
        "    at NeonPreparedQuery.execute (file:///app/node_modules/drizzle-orm/index.mjs:1:1)",
        "    at async listWorkspaceConnections (file:///app/.output/server/chunks/nitro.mjs:90:5)",
        "    at async resolveWorkspaceConnectionsForApp (file:///app/.output/server/chunks/nitro.mjs:99:5)",
      ].join("\n");

      expect(databaseCallSite(stack)).toBe(
        "listWorkspaceConnections<resolveWorkspaceConnectionsForApp",
      );
    });

    it("names a bundled server's query by function names past the driver and Drizzle", () => {
      const stack = [
        "Error",
        "    at captureStack (file:///app/.output/server/chunks/nitro.mjs:10:5)",
        "    at beginDatabaseOperation (file:///app/.output/server/chunks/nitro.mjs:20:5)",
        "    at withDbTimeout (file:///app/.output/server/chunks/nitro.mjs:30:5)",
        "    at Object.execute (file:///app/.output/server/chunks/nitro.mjs:40:5)",
        "    at NeonPreparedQuery.execute (file:///app/node_modules/drizzle-orm/index.mjs:1:1)",
        "    at QueryPromise.then (file:///app/node_modules/drizzle-orm/index.mjs:2:1)",
        "    at new Promise (<anonymous>)",
        "    at async getThread (file:///app/.output/server/chunks/nitro.mjs:50:5)",
        "    at async getThread (file:///app/.output/server/chunks/nitro.mjs:51:5)",
        "    at async resolveAccessibleRequestThread (file:///app/.output/server/chunks/nitro.mjs:60:5)",
        "    at async handleAgentChatEvent (file:///app/.output/server/chunks/nitro.mjs:70:5)",
        "    at async Object.handler (file:///app/.output/server/chunks/nitro.mjs:80:5)",
      ].join("\n");

      expect(databaseCallSite(stack)).toBe(
        "getThread<resolveAccessibleRequestThread",
      );
    });

    it("keeps app functions whose names resemble the database layer's", () => {
      const stack = [
        "Error",
        "    at withDbTimeout (file:///app/.output/server/chunks/nitro.mjs:30:5)",
        "    at NeonPreparedQuery.execute (file:///app/node_modules/drizzle-orm/index.mjs:1:1)",
        "    at async getSession (file:///app/.output/server/chunks/nitro.mjs:90:5)",
        "    at async executeTool (file:///app/.output/server/chunks/nitro.mjs:99:5)",
      ].join("\n");

      expect(databaseCallSite(stack)).toBe("getSession<executeTool");
    });

    it("names the caller behind a generic settings read", () => {
      const stack = [
        "Error",
        "    at withDbTimeout (file:///app/.output/server/chunks/nitro.mjs:30:5)",
        "    at async readSettingRaw (file:///app/.output/server/chunks/nitro.mjs:90:5)",
        "    at async getSetting (file:///app/.output/server/chunks/nitro.mjs:95:5)",
        "    at async resolveOwnerEngineApiKey (file:///app/.output/server/chunks/nitro.mjs:99:5)",
      ].join("\n");

      expect(databaseCallSite(stack)).toBe(
        "readSettingRaw<resolveOwnerEngineApiKey",
      );
    });
  });
});
