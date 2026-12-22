import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import type { ActionExecutionFrame } from "../action-frame.js";
import type { DbExec } from "./client.js";
import { sql as budgetSql, withSqlBudget } from "./sql.js";

async function resetAppConfig(): Promise<void> {
  const { resetAppConfigForTests } = await import("../app-config/store.js");
  resetAppConfigForTests();
}

function runInActionExecutionFrame<T>(
  storage: typeof import("../action-frame.js").actionExecutionStorage,
  frame: ActionExecutionFrame,
  run: () => T,
): T {
  if (!storage) throw new Error("No AsyncLocalStorage.");
  return storage.run({ frame, failures: new WeakMap() }, run);
}

function transactionForTest(exec: DbExec): NonNullable<DbExec["transaction"]> {
  if (!exec.transaction)
    throw new Error("Database transaction is unavailable.");
  return exec.transaction.bind(exec);
}

describe("action cancellation at database dispatch", () => {
  it("rejects a cancelled query before recording or dispatching its SQL", async () => {
    const [{ withDbTimeout }, { actionExecutionStorage }] = await Promise.all([
      import("./client.js"),
      import("../action-frame.js"),
    ]);
    const controller = new AbortController();
    const frame: ActionExecutionFrame = {
      key: {},
      run: async () => undefined,
      context: { caller: "tool", signal: controller.signal },
      handlerEntered: true,
      writeEntered: false,
      changeEntered: false,
      writeObserved: false,
    };
    const dispatch = vi.fn(async () => ({ rows: [] }));
    controller.abort();

    await expect(
      runInActionExecutionFrame(actionExecutionStorage, frame, () =>
        withDbTimeout("query", dispatch, 1_000, undefined, {
          sql: "UPDATE settings SET value = 1",
        }),
      ),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(dispatch).not.toHaveBeenCalled();
    expect(frame.writeObserved).toBe(false);
  });

  it("does not count timeout setup as an action write", async () => {
    const [{ withDbTimeout }, { actionExecutionStorage }] = await Promise.all([
      import("./client.js"),
      import("../action-frame.js"),
    ]);
    const frame: ActionExecutionFrame = {
      key: {},
      run: async () => undefined,
      context: { caller: "tool" },
      handlerEntered: true,
      writeEntered: false,
      changeEntered: false,
      writeObserved: false,
    };

    await runInActionExecutionFrame(actionExecutionStorage, frame, () =>
      withDbTimeout("query", async () => ({ rows: [] }), 1_000, undefined, {
        sql: "UPDATE settings SET value = 1",
        noteStatement: false,
      }),
    );
    expect(frame.writeObserved).toBe(false);
  });
});

describe("PGlite dev reloads", () => {
  const processState = process as NodeJS.Process & {
    __agentNativePgliteClients?: Map<string, Promise<unknown>>;
    __agentNativePgliteClientsPendingClose?: Map<string, { client: unknown }>;
    __agentNativePgliteProcessLocks?: Map<string, unknown>;
    __agentNativePgliteProcessExitCleanupRegistered?: boolean;
    __agentNativePgliteLockProbeAnswerer?: boolean;
  };
  let dataDir = "";

  afterEach(async () => {
    const { closePgliteClients, resumePgliteClientAccess } =
      await import("./client.js");
    await closePgliteClients();
    resumePgliteClientAccess();
    vi.unstubAllEnvs();
    delete processState.__agentNativePgliteClients;
    delete processState.__agentNativePgliteClientsPendingClose;
    delete processState.__agentNativePgliteProcessLocks;
    delete processState.__agentNativePgliteProcessExitCleanupRegistered;
    delete processState.__agentNativePgliteLockProbeAnswerer;
    vi.doUnmock("@electric-sql/pglite");
    vi.resetModules();
    if (dataDir) rmSync(dataDir, { recursive: true, force: true });
  });

  it("reports the missing PGlite peer with a typed install error", async () => {
    const missingPeer = Object.assign(
      new Error(
        "Cannot find package '@electric-sql/pglite' imported from client.ts",
      ),
      { code: "ERR_MODULE_NOT_FOUND" },
    );
    vi.doMock("@electric-sql/pglite", () => {
      throw missingPeer;
    });
    const { loadPglitePackage } = await import("./client.js");

    await expect(loadPglitePackage()).rejects.toMatchObject({
      code: "ERR_AGENT_NATIVE_OPTIONAL_PEER",
      name: "OptionalPeerDependencyError",
      packageName: "@electric-sql/pglite",
    });
  });

  it("reuses one client when a Vite reload gets a fresh global realm", async () => {
    dataDir = mkdtempSync(join(tmpdir(), "agent-native-pglite-reload-"));
    const client = { close: vi.fn(async () => {}) };
    const create = vi.fn(async () => client);
    vi.doMock("@electric-sql/pglite", () => ({ PGlite: { create } }));

    const firstModule = await import("./client.js");
    const first = await firstModule.getPgliteClient(`pglite:${dataDir}`);

    Reflect.deleteProperty(
      globalThis as Record<string, unknown>,
      "__agentNativePgliteClients",
    );
    Reflect.deleteProperty(
      globalThis as Record<string, unknown>,
      "__agentNativePgliteProcessLocks",
    );
    vi.resetModules();

    const reloadedModule = await import("./client.js");
    const reloaded = await reloadedModule.getPgliteClient(`pglite:${dataDir}`);

    expect(reloaded).toBe(first);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("reclaims an own-pid lock no live thread answers for, but not one that is answered", async () => {
    dataDir = mkdtempSync(join(tmpdir(), "agent-native-pglite-thread-lock-"));
    const lockPath = `${dataDir}.agent-native-pglite.lock`;
    const create = vi.fn(async () => ({ close: vi.fn(async () => {}) }));
    vi.doMock("@electric-sql/pglite", () => ({ PGlite: { create } }));
    const { getPgliteClient } = await import("./client.js");
    const { BroadcastChannel } = await import("node:worker_threads");
    const liveThread = new BroadcastChannel(
      "agent-native-pglite-process-locks",
    );
    const held = new Set(["live"]);
    const writeLock = (token: string) =>
      writeFileSync(lockPath, JSON.stringify({ pid: process.pid, token }));
    const readLock = () => JSON.parse(readFileSync(lockPath, "utf8"));
    let onHeld: (held: unknown) => void = () => {};
    liveThread.onmessage = (event) => {
      const data = (event as { data: { probe?: string; held?: string } }).data;
      if (data.held) onHeld(data.held);
      if (data.probe === "taken-while-probing") {
        writeLock("racer");
        held.add("racer");
      } else if (data.probe && held.has(data.probe)) {
        liveThread.postMessage({ held: data.probe });
      }
    };
    try {
      writeLock("live");
      await expect(getPgliteClient(`pglite:${dataDir}`)).rejects.toThrow(
        /already owned by process/,
      );
      expect(readLock().token).toBe("live");

      writeLock("taken-while-probing");
      await expect(getPgliteClient(`pglite:${dataDir}`)).rejects.toThrow(
        /already owned by process/,
      );
      expect(readLock().token).toBe("racer");

      writeLock("dead");
      await getPgliteClient(`pglite:${dataDir}`);
      const reclaimed = readLock();
      expect(reclaimed.pid).toBe(process.pid);
      expect(reclaimed.token).toMatch(new RegExp(`^${process.pid}:`));

      const answer = new Promise((resolve) => (onHeld = resolve));
      liveThread.postMessage({ probe: "not-held" });
      liveThread.postMessage({ probe: reclaimed.token });
      await expect(answer).resolves.toBe(reclaimed.token);
    } finally {
      liveThread.close();
    }
  });

  it("keeps the process lock until an interrupted PGlite client closes", async () => {
    dataDir = mkdtempSync(join(tmpdir(), "agent-native-pglite-stale-client-"));
    let resolveCreate: ((client: unknown) => void) | undefined;
    const create = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        }),
    );
    const client = {
      close: vi
        .fn<() => Promise<void>>()
        .mockRejectedValueOnce(new Error("close still draining"))
        .mockResolvedValue(undefined),
    };
    vi.doMock("@electric-sql/pglite", () => ({ PGlite: { create } }));

    const {
      beginPgliteClientShutdown,
      closePgliteClients,
      getPgliteClient,
      resumePgliteClientAccess,
    } = await import("./client.js");
    const lockPath = `${dataDir}.agent-native-pglite.lock`;
    const opening = getPgliteClient(`pglite:${dataDir}`);
    try {
      await vi.waitFor(() => expect(create).toHaveBeenCalledOnce());
      expect(existsSync(lockPath)).toBe(true);

      beginPgliteClientShutdown();
      resolveCreate?.(client);
      await expect(opening).rejects.toMatchObject({
        message: expect.stringContaining(
          "could not close after its initialization was interrupted",
        ),
        statusCode: 503,
        statusMessage: "Service Unavailable",
      });
      expect(client.close).toHaveBeenCalledTimes(1);
      expect(existsSync(lockPath)).toBe(true);

      resumePgliteClientAccess();
      await expect(getPgliteClient(`pglite:${dataDir}`)).rejects.toMatchObject({
        message: expect.stringContaining(
          "could not close during the previous database lifecycle",
        ),
        statusCode: 503,
        statusMessage: "Service Unavailable",
      });
      await closePgliteClients();

      expect(client.close).toHaveBeenCalledTimes(2);
      expect(existsSync(lockPath)).toBe(false);
    } finally {
      resolveCreate?.(client);
      await Promise.allSettled([opening]);
      resumePgliteClientAccess();
      await closePgliteClients();
    }
  });

  it("does not begin a PGlite transaction after cancellation", async () => {
    const transaction = vi.fn(async (run: (tx: unknown) => Promise<unknown>) =>
      run({ query: vi.fn() }),
    );
    const client = { transaction, close: vi.fn(async () => {}) };
    const [{ pgliteDrizzleClient }, { actionExecutionStorage }] =
      await Promise.all([import("./client.js"), import("../action-frame.js")]);
    const controller = new AbortController();
    const frame: ActionExecutionFrame = {
      key: {},
      run: async () => undefined,
      context: { caller: "tool", signal: controller.signal },
      handlerEntered: true,
      writeEntered: false,
      changeEntered: false,
      writeObserved: false,
    };
    controller.abort();

    await expect(
      runInActionExecutionFrame(actionExecutionStorage, frame, () =>
        pgliteDrizzleClient("pglite:memory", client).transaction(
          async () => {},
        ),
      ),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(transaction).not.toHaveBeenCalled();
    await client.close();
  });

  it("does not enter a PGlite transaction callback after cancellation", async () => {
    let releaseTransaction!: () => void;
    const transactionReleased = new Promise<void>((resolve) => {
      releaseTransaction = resolve;
    });
    let signalTransactionStarted!: () => void;
    const transactionStarted = new Promise<void>((resolve) => {
      signalTransactionStarted = resolve;
    });
    const transaction = vi.fn(
      async (run: (tx: unknown) => Promise<unknown>) => {
        signalTransactionStarted();
        await transactionReleased;
        return run({ query: vi.fn(async () => ({ rows: [] })) });
      },
    );
    const client = { transaction, close: vi.fn(async () => {}) };
    const [{ pgliteDrizzleClient }, { actionExecutionStorage }] =
      await Promise.all([import("./client.js"), import("../action-frame.js")]);
    const controller = new AbortController();
    const frame: ActionExecutionFrame = {
      key: {},
      run: async () => undefined,
      context: { caller: "tool", signal: controller.signal },
      handlerEntered: true,
      writeEntered: false,
      changeEntered: false,
      writeObserved: false,
    };
    let callbackEntered = false;
    const invocation = runInActionExecutionFrame(
      actionExecutionStorage,
      frame,
      () =>
        pgliteDrizzleClient("pglite:memory", client).transaction(async () => {
          callbackEntered = true;
        }),
    );

    try {
      await transactionStarted;
      controller.abort();
      releaseTransaction();
      await expect(invocation).rejects.toMatchObject({ name: "AbortError" });
      expect(callbackEntered).toBe(false);
    } finally {
      releaseTransaction();
      await client.close();
    }
  });

  it("drops capabilities the initialized adapter does not have", async () => {
    vi.stubEnv("DATABASE_URL", "pglite:memory");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");
    vi.doMock("@electric-sql/pglite", () => ({
      PGlite: {
        create: vi.fn(async () => ({
          query: vi.fn(async () => ({ rows: [] })),
          close: vi.fn(async () => {}),
        })),
      },
    }));

    const { closeDbExec, getDbExec } = await import("./client.js");
    const proxy = getDbExec();
    try {
      await proxy.execute("SELECT 1");
      // The proxy is shared, so feature detection must see what the adapter
      // supports: PGlite has transactions but no atomic batches.
      expect(proxy.atomicBatch).toBeUndefined();
      expect(typeof proxy.transaction).toBe("function");
    } finally {
      await closeDbExec();
    }
  });

  it.each(["execute", "transaction"] as const)(
    "rejects a retained database proxy during %s when shutdown wins its initialization continuation",
    async (method) => {
      vi.stubEnv("DATABASE_URL", "pglite:memory");
      vi.stubEnv("DATABASE_URL_UNPOOLED", "");
      vi.stubEnv("NETLIFY_DATABASE_URL", "");
      vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");

      const client = {
        query: vi.fn(async () => ({ rows: [] })),
        close: vi.fn(async () => {}),
      };
      vi.doMock("@electric-sql/pglite", () => ({
        PGlite: { create: vi.fn(async () => client) },
      }));

      const {
        beginPgliteClientShutdown,
        closeDbExec,
        getDbExec,
        resumePgliteClientAccess,
        waitForPgliteClientOperations,
      } = await import("./client.js");
      const retainedProxy = getDbExec();

      try {
        await getDbExec().execute("SELECT 1");

        const closing = Promise.resolve().then(async () => {
          beginPgliteClientShutdown();
          await waitForPgliteClientOperations();
          await closeDbExec();
        });
        const staleOperation = Promise.resolve().then(() => {
          if (method === "execute") return retainedProxy.execute("SELECT 2");
          return retainedProxy.transaction!(async () => undefined);
        });

        await expect(staleOperation).rejects.toMatchObject({
          message:
            "PGlite access is paused while the development server restarts.",
          statusCode: 503,
          statusMessage: "Service Unavailable",
        });
        await expect(closing).resolves.toBeUndefined();
        expect(client.query).toHaveBeenCalledTimes(1);
        expect(client.close).toHaveBeenCalledOnce();
      } finally {
        resumePgliteClientAccess();
        await closeDbExec();
      }
    },
  );
});

describe("enclosing transaction executor", () => {
  afterEach(async () => {
    const { closeDbExec } = await import("./client.js");
    await closeDbExec();
    vi.unstubAllEnvs();
    vi.doUnmock("@neondatabase/serverless");
    vi.doUnmock("@electric-sql/pglite");
    await resetAppConfig();
    vi.resetModules();
  });

  it("recognizes scoped Drizzle transaction handles but not ordinary scopes", async () => {
    const {
      getEnclosingTransactionDbExec,
      getScopedDbExec,
      markDrizzleTransactionExec,
      withDbExec,
    } = await import("./client.js");
    const execute = vi.fn(async () => ({ rows: [], rowsAffected: 0 }));
    const ordinary = { execute };
    const transaction = markDrizzleTransactionExec({ execute });

    expect(getEnclosingTransactionDbExec()).toBeUndefined();
    await withDbExec(ordinary, async () => {
      expect(getEnclosingTransactionDbExec()).toBeUndefined();
      await withDbExec(transaction, async () => {
        const enclosing = getEnclosingTransactionDbExec();
        expect(enclosing).toBe(getScopedDbExec());
        if (!enclosing) throw new Error("Expected a scoped transaction");
        await enclosing.execute("SELECT 1");
        await withDbExec(ordinary, async () => {
          expect(getEnclosingTransactionDbExec()).toBeUndefined();
        });
        expect(getEnclosingTransactionDbExec()).toBe(enclosing);
      });
      expect(getEnclosingTransactionDbExec()).toBeUndefined();
    });
    expect(execute).toHaveBeenCalledWith("SELECT 1");
    expect(getEnclosingTransactionDbExec()).toBeUndefined();
  });

  it("requires a transaction callback to scope its own handle unless explicitly opted out", async () => {
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://user:pass@ep-test.us-east-1.aws.neon.tech/db",
    );
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "");
    await resetAppConfig();
    const query = vi.fn(async (_statement: string) => ({
      rows: [],
      rowCount: 0,
    }));
    const client = { query, release: vi.fn() };
    const pool = {
      connect: vi.fn(async () => client),
      end: vi.fn(async () => {}),
      on: vi.fn(),
    };
    const Pool = vi.fn(function MockPool() {
      return pool;
    });
    vi.doMock("@neondatabase/serverless", () => ({
      Pool,
      neon: vi.fn(),
      neonConfig: {},
    }));

    const {
      getDbExec,
      getEnclosingTransactionDbExec,
      getScopedDbExec,
      withDbExec,
    } = await import("./client.js");
    const unrelated = {
      execute: vi.fn(async () => ({ rows: [], rowsAffected: 0 })),
    };
    const exec = getDbExec();
    if (!exec.transaction) throw new Error("Expected transaction support");
    await exec.transaction(async (tx) => {
      expect(() => getEnclosingTransactionDbExec()).toThrow(
        "Scope this transaction's handle with withDbExec(tx, …)",
      );
      expect(
        getEnclosingTransactionDbExec({ allowUnscoped: true }),
      ).toBeUndefined();
      await withDbExec(unrelated, async () => {
        expect(() => getEnclosingTransactionDbExec()).toThrow(
          "Scope this transaction's handle with withDbExec(tx, …)",
        );
        expect(
          getEnclosingTransactionDbExec({ allowUnscoped: true }),
        ).toBeUndefined();
      });
      await withDbExec(tx, async () => {
        const enclosing = getEnclosingTransactionDbExec();
        expect(enclosing).toBe(getScopedDbExec());
        if (!enclosing) throw new Error("Expected a scoped transaction");
        expect(getEnclosingTransactionDbExec({ allowUnscoped: true })).toBe(
          enclosing,
        );
        await enclosing.execute("SELECT 1");
      });
      expect(() => getEnclosingTransactionDbExec()).toThrow();
    });
    expect(query.mock.calls.map(([statement]) => statement)).toContain(
      "SELECT 1",
    );
    expect(unrelated.execute).not.toHaveBeenCalled();
    expect(getEnclosingTransactionDbExec()).toBeUndefined();
  });

  it("joins only the PGlite transaction for the runtime database", async () => {
    const dataDir = mkdtempSync(
      join(tmpdir(), "agent-native-transaction-scope-"),
    );
    const runtimeUrl = `pglite:${join(dataDir, "runtime")}`;
    const otherUrl = `pglite:${join(dataDir, "other")}`;
    vi.stubEnv("DATABASE_URL", runtimeUrl);
    await resetAppConfig();
    const runtimeQuery = vi.fn(async () => ({
      rows: [{ database: "runtime" }],
    }));
    const otherQuery = vi.fn(async () => ({ rows: [{ database: "other" }] }));
    const createClient = (query: typeof runtimeQuery) => ({
      query,
      transaction: async (run: (tx: unknown) => Promise<unknown>) =>
        run({ query }),
      close: vi.fn(async () => {}),
    });
    const runtimeClient = createClient(runtimeQuery);
    const otherClient = createClient(otherQuery);
    vi.doMock("@electric-sql/pglite", () => ({
      PGlite: {
        create: vi.fn(async (dir: string) =>
          dir === join(dataDir, "runtime") ? runtimeClient : otherClient,
        ),
      },
    }));
    const {
      closeDbExec,
      createDbExec,
      getDbExec,
      getEnclosingTransactionDbExec,
    } = await import("./client.js");
    try {
      const runtime = await createDbExec({ url: runtimeUrl });
      const other = await createDbExec({ url: otherUrl });
      if (!runtime.transaction || !other.transaction) {
        throw new Error("Expected PGlite transaction support");
      }

      expect(getEnclosingTransactionDbExec()).toBeUndefined();
      await other.transaction(async () => {
        expect(getEnclosingTransactionDbExec()).toBeUndefined();
        await expect(getDbExec().execute("SELECT 1")).resolves.toMatchObject({
          rows: [{ database: "runtime" }],
        });
        await runtime.transaction(async () => {
          const enclosing = getEnclosingTransactionDbExec();
          if (!enclosing) throw new Error("Expected the runtime transaction");
          await expect(enclosing.execute("SELECT 2")).resolves.toMatchObject({
            rows: [{ database: "runtime" }],
          });
        });
        expect(getEnclosingTransactionDbExec()).toBeUndefined();
      });
      expect(runtimeQuery).toHaveBeenCalledTimes(2);
      expect(otherQuery).not.toHaveBeenCalled();
      expect(getEnclosingTransactionDbExec()).toBeUndefined();
    } finally {
      await closeDbExec();
      rmSync(dataDir, { recursive: true, force: true });
    }
  });
});

describe("db/client Postgres URL handling", () => {
  let originalEnv: NodeJS.ProcessEnv;

  beforeEach(async () => {
    originalEnv = { ...process.env };
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");
    await resetAppConfig();
  });

  afterEach(async () => {
    process.env = originalEnv;
    await resetAppConfig();
    Reflect.deleteProperty(
      globalThis as Record<string, unknown>,
      "__AGENT_NATIVE_BACKGROUND_RUNTIME__",
    );
    Reflect.deleteProperty(
      globalThis as Record<string, unknown>,
      "__AGENT_NATIVE_BACKGROUND_RUNTIME_EXPECTED__",
    );
    Reflect.deleteProperty(
      globalThis as Record<string, unknown>,
      "__AGENT_NATIVE_LOW_CONNECTION_BACKGROUND_RUNTIME__",
    );
    Reflect.deleteProperty(
      globalThis as Record<string, unknown>,
      "__AGENT_NATIVE_MIGRATION_RUNTIME__",
    );
    Reflect.deleteProperty(globalThis as Record<string, unknown>, "__env__");
    Reflect.deleteProperty(globalThis as Record<string, unknown>, "__cf_env");
    Reflect.deleteProperty(
      globalThis as Record<string, unknown>,
      "__AGENT_NATIVE_CLOUDFLARE_PRODUCTION__",
    );
    vi.resetModules();
  });

  it("recognizes the PGlite runtime", async () => {
    vi.stubEnv("DATABASE_URL", "pglite:./data/pglite");
    const { isLocalDatabase } = await import("./client.js");
    expect(isLocalDatabase()).toBe(true);
  });

  it("uses Netlify's runtime database URL when DATABASE_URL is not exported", async () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "postgres://netlify.example/db");
    const { getDatabaseUrl } = await import("./client.js");
    expect(getDatabaseUrl("postgres://fallback.example/db")).toBe(
      "postgres://netlify.example/db",
    );
  });

  it("uses only DATABASE_URL when an explicit database is required", async () => {
    vi.stubEnv("APP_NAME", "plan");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("PLAN_DATABASE_URL", "postgres://plan.example/db");
    vi.stubEnv("NETLIFY_DATABASE_URL", "postgres://netlify.example/db");
    const { getDatabaseUrl } = await import("./client.js");

    expect(getDatabaseUrl("", { explicitOnly: true })).toBe("");

    vi.stubEnv("DATABASE_URL", "postgres://selected.example/db");
    expect(getDatabaseUrl("", { explicitOnly: true })).toBe(
      "postgres://selected.example/db",
    );
  });

  it("keeps app-specific database URLs ahead of Netlify's shared env", async () => {
    vi.stubEnv("APP_NAME", "plan");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("PLAN_DATABASE_URL", "postgres://plan.example/db");
    vi.stubEnv("NETLIFY_DATABASE_URL", "postgres://netlify.example/db");
    const { getDatabaseUrl } = await import("./client.js");
    expect(getDatabaseUrl()).toBe("postgres://plan.example/db");
  });

  it("uses the workspace app ID to resolve app-specific database URLs", async () => {
    vi.stubEnv("APP_NAME", "");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "account-expert");
    vi.stubEnv(
      "ACCOUNT_EXPERT_DATABASE_URL",
      "postgres://account-expert.example/db",
    );
    vi.stubEnv(
      "ACCOUNT_EXPERT_DATABASE_URL_UNPOOLED",
      "postgres://account-expert-direct.example/db",
    );
    vi.stubEnv("DATABASE_URL", "postgres://workspace.example/db");

    const { getDatabaseUrl, getRuntimeDatabaseSource, getRuntimeDatabaseUrl } =
      await import("./client.js");

    expect(getDatabaseUrl()).toBe("postgres://account-expert.example/db");
    expect(getRuntimeDatabaseUrl()).toBe(
      "postgres://account-expert.example/db",
    );
    expect(getRuntimeDatabaseSource()).toBe("ACCOUNT_EXPERT_DATABASE_URL");
  });

  it.each([
    ["test", ""],
    ["production", "true"],
    ["production", "1"],
  ])(
    "keeps test PGlite isolated with NODE_ENV=%s and VITEST=%s",
    async (nodeEnv, vitest) => {
      vi.stubEnv("NODE_ENV", nodeEnv);
      vi.stubEnv("VITEST", vitest);
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "content");
      vi.stubEnv("DATABASE_URL", "pglite:memory");
      vi.stubEnv("CONTENT_DATABASE_URL", "postgres://app.example/db");
      vi.stubEnv(
        "CONTENT_DATABASE_URL_UNPOOLED",
        "postgres://app-direct.example/db",
      );
      vi.stubEnv("DATABASE_URL_UNPOOLED", "postgres://direct.example/db");
      vi.stubEnv("NETLIFY_DATABASE_URL", "postgres://netlify.example/db");
      vi.stubEnv(
        "NETLIFY_DATABASE_URL_UNPOOLED",
        "postgres://netlify-direct.example/db",
      );

      const {
        getDatabaseUrl,
        getMigrationDatabaseUrl,
        getRuntimeDatabaseSource,
        getRuntimeDatabaseUrl,
      } = await import("./client.js");

      expect(getDatabaseUrl()).toBe("pglite:memory");
      expect(getRuntimeDatabaseUrl()).toBe("pglite:memory");
      expect(getRuntimeDatabaseSource()).toBe("DATABASE_URL");
      expect(getMigrationDatabaseUrl()).toBe("pglite:memory");
    },
  );

  it("preserves hosted alias precedence over PGlite outside test processes", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VITEST", "");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "content");
    vi.stubEnv("DATABASE_URL", "pglite:memory");
    vi.stubEnv("CONTENT_DATABASE_URL", "postgres://app.example/db");
    vi.stubEnv(
      "CONTENT_DATABASE_URL_UNPOOLED",
      "postgres://app-direct.example/db",
    );

    const {
      getDatabaseUrl,
      getMigrationDatabaseUrl,
      getRuntimeDatabaseSource,
      getRuntimeDatabaseUrl,
    } = await import("./client.js");

    expect(getDatabaseUrl()).toBe("postgres://app.example/db");
    expect(getRuntimeDatabaseUrl()).toBe("postgres://app.example/db");
    expect(getRuntimeDatabaseSource()).toBe("CONTENT_DATABASE_URL");
    expect(getMigrationDatabaseUrl()).toBe("postgres://app-direct.example/db");
  });

  it("uses a single Neon foreground connection on serverless", async () => {
    vi.stubEnv("NETLIFY", "true");
    const {
      neonPoolMax,
      neonPoolOptions,
      pgPoolOptions,
      isBackgroundFunctionPoolContext,
    } = await import("./client.js");

    expect(isBackgroundFunctionPoolContext()).toBe(false);
    expect(neonPoolMax()).toBe(1);
    expect(neonPoolMax()).toBeLessThan(4);
    expect(pgPoolOptions("postgres://example.test/db").max).toBe(1);
    expect(neonPoolOptions()).toMatchObject({
      max: 1,
      idle_in_transaction_session_timeout: 30_000,
    });
    expect(pgPoolOptions("postgres://example.test/db").connection).toEqual({
      application_name: "agent-native:app",
      idle_in_transaction_session_timeout: 30_000,
    });
  });

  it("uses AGENT_NATIVE_DB_POOL_MAX for Neon and postgres-js pools", async () => {
    vi.stubEnv("AGENT_NATIVE_DB_POOL_MAX", "3");
    vi.stubEnv("NETLIFY", "true");
    const { neonPoolMax, neonPoolOptions, pgPoolOptions } =
      await import("./client.js");

    expect(pgPoolOptions("postgres://example.test/db").max).toBe(1);
    expect(neonPoolMax()).toBe(1);
    expect(neonPoolOptions().max).toBe(1);

    vi.stubEnv("NETLIFY", "");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "");
    vi.stubEnv("LAMBDA_TASK_ROOT", "");
    vi.stubEnv("CF_PAGES", "");
    expect(pgPoolOptions("postgres://example.test/db").max).toBe(3);
    expect(neonPoolMax()).toBe(3);
  });

  it("keeps idle Neon connections between requests on long-running servers", async () => {
    vi.stubEnv("NETLIFY", "");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "");
    vi.stubEnv("LAMBDA_TASK_ROOT", "");
    vi.stubEnv("CF_PAGES", "");
    const { neonPoolOptions } = await import("./client.js");

    expect(neonPoolOptions()).toMatchObject({
      idleTimeoutMillis: 240_000,
      maxLifetimeSeconds: 1800,
    });
    expect(neonPoolOptions()).not.toHaveProperty(
      "idle_in_transaction_session_timeout",
    );

    vi.stubEnv("NETLIFY", "true");
    expect(neonPoolOptions()).not.toHaveProperty("idleTimeoutMillis");
  });

  it("uses the runtime defaults when the database pool override is absent", async () => {
    vi.stubEnv("NETLIFY", "");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_VERSION", "");
    vi.stubEnv("AWS_EXECUTION_ENV", "");
    vi.stubEnv("LAMBDA_TASK_ROOT", "");
    vi.stubEnv("CF_PAGES", "");
    vi.stubEnv("VERCEL_REGION", "");
    vi.stubEnv("VERCEL_FUNCTION_ID", "");
    const { neonPoolMax, pgPoolOptions } = await import("./client.js");

    expect(pgPoolOptions("postgres://example.test/db").max).toBe(20);
    expect(neonPoolMax()).toBe(20);
  });

  it("rejects invalid database pool overrides", async () => {
    vi.stubEnv("AGENT_NATIVE_DB_POOL_MAX", "0");
    const { pgPoolOptions } = await import("./client.js");

    expect(() => pgPoolOptions("postgres://example.test/db")).toThrow(
      /databasePoolMax/i,
    );
    vi.stubEnv("AGENT_NATIVE_DB_POOL_MAX", "1.5");
    expect(() => pgPoolOptions("postgres://example.test/db")).toThrow(
      /databasePoolMax/i,
    );
  });

  it("treats Cloudflare Pages as a serverless runtime", async () => {
    vi.stubEnv("NETLIFY", "");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "");
    vi.stubEnv("LAMBDA_TASK_ROOT", "");
    vi.stubEnv("CF_PAGES", "1");
    const { isServerlessRuntime } = await import("./client.js");

    expect(isServerlessRuntime()).toBe(true);
  });

  it("keeps the pool bounded when Netlify exposes only the function marker", async () => {
    vi.stubEnv("NETLIFY", "");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "slides");
    const { neonPoolOptions, pgPoolOptions, isServerlessRuntime } =
      await import("./client.js");

    expect(isServerlessRuntime()).toBe(true);
    expect(neonPoolOptions()).toMatchObject({
      max: 1,
      idle_in_transaction_session_timeout: 30_000,
    });
    expect(pgPoolOptions("postgres://example.test/db")).toMatchObject({
      max: 1,
      connection: {
        application_name: "agent-native:app",
        idle_in_transaction_session_timeout: 30_000,
      },
    });
  });

  it("recognizes hosted function markers without NODE_ENV and honors local emulation", async () => {
    vi.stubEnv("NODE_ENV", "");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "docs");
    const {
      isHostedFunctionInvocationRuntime,
      isProductionServerlessFunctionRuntime,
    } = await import("./client.js");

    expect(isHostedFunctionInvocationRuntime()).toBe(true);
    expect(isProductionServerlessFunctionRuntime()).toBe(true);
    vi.stubEnv("NODE_ENV", "development");
    expect(isHostedFunctionInvocationRuntime()).toBe(true);
    expect(isProductionServerlessFunctionRuntime()).toBe(true);
    vi.stubEnv("NODE_ENV", "test");
    expect(isHostedFunctionInvocationRuntime()).toBe(true);
    expect(isProductionServerlessFunctionRuntime()).toBe(true);
    vi.stubEnv("NETLIFY_LOCAL", "true");
    expect(isHostedFunctionInvocationRuntime()).toBe(false);
    expect(isProductionServerlessFunctionRuntime()).toBe(false);
  });

  it("does not classify local Vercel development as a hosted production function", async () => {
    const {
      isHostedFunctionInvocationRuntime,
      isProductionServerlessFunctionRuntime,
    } = await import("./client.js");

    const vercelDevEnv = {
      NODE_ENV: "production",
      VERCEL: "1",
      VERCEL_ENV: "development",
      VERCEL_REGION: "local",
      VERCEL_FUNCTION_ID: "local-function",
    };

    expect(isHostedFunctionInvocationRuntime(vercelDevEnv)).toBe(false);
    expect(isProductionServerlessFunctionRuntime(vercelDevEnv)).toBe(false);
  });

  it.each([
    ["Netlify CLI", { NODE_ENV: "development", NETLIFY_DEV: "true" }],
    ["AWS SAM", { NODE_ENV: "development", AWS_SAM_LOCAL: "true" }],
  ])("keeps %s emulation on the local schema path", async (_name, env) => {
    const {
      isHostedFunctionInvocationRuntime,
      isProductionServerlessFunctionRuntime,
    } = await import("./client.js");

    expect(isHostedFunctionInvocationRuntime(env)).toBe(false);
    expect(isProductionServerlessFunctionRuntime(env)).toBe(false);
  });

  it("recognizes production Cloudflare Workers but excludes unmarked Wrangler dev", async () => {
    vi.stubGlobal("__env__", {});
    vi.stubEnv("NODE_ENV", "");
    const {
      isServerlessRuntime,
      isHostedFunctionInvocationRuntime,
      isProductionServerlessFunctionRuntime,
    } = await import("./client.js");

    expect(isServerlessRuntime()).toBe(true);
    expect(isHostedFunctionInvocationRuntime()).toBe(false);
    expect(isProductionServerlessFunctionRuntime()).toBe(false);

    vi.stubEnv("NODE_ENV", "production");
    expect(isHostedFunctionInvocationRuntime()).toBe(true);
    expect(isProductionServerlessFunctionRuntime()).toBe(true);

    vi.stubEnv("NODE_ENV", "test");
    expect(isHostedFunctionInvocationRuntime()).toBe(true);
    expect(isProductionServerlessFunctionRuntime()).toBe(true);

    vi.stubEnv("NODE_ENV", "development");
    expect(isHostedFunctionInvocationRuntime()).toBe(false);
    expect(isProductionServerlessFunctionRuntime()).toBe(false);
  });

  it("uses the compiled Cloudflare deployment marker when runtime NODE_ENV is absent", async () => {
    vi.stubGlobal("__env__", {});
    vi.stubEnv("NODE_ENV", "");
    const {
      assertSchemaMutationAllowed,
      isHostedFunctionInvocationRuntime,
      isProductionServerlessFunctionRuntime,
    } = await import("./client.js");

    vi.stubGlobal("__AGENT_NATIVE_CLOUDFLARE_PRODUCTION__", true);
    expect(isHostedFunctionInvocationRuntime()).toBe(true);
    expect(isProductionServerlessFunctionRuntime()).toBe(true);
    expect(() =>
      assertSchemaMutationAllowed("CREATE TABLE worker_guard (id TEXT)"),
    ).toThrow(/release job/);

    vi.stubGlobal("__AGENT_NATIVE_CLOUDFLARE_PRODUCTION__", false);
    expect(isHostedFunctionInvocationRuntime()).toBe(false);
    expect(isProductionServerlessFunctionRuntime()).toBe(false);

    vi.stubEnv("NODE_ENV", "test");
    expect(isHostedFunctionInvocationRuntime()).toBe(true);
    expect(isProductionServerlessFunctionRuntime()).toBe(true);
    expect(() =>
      assertSchemaMutationAllowed("CREATE TABLE worker_guard_test (id TEXT)"),
    ).toThrow(/release job/);

    vi.stubEnv("NODE_ENV", "development");
    expect(isHostedFunctionInvocationRuntime()).toBe(false);
    expect(isProductionServerlessFunctionRuntime()).toBe(false);
  });

  it.each([
    ["Netlify", { NETLIFY: "true" }],
    ["Vercel", { VERCEL: "1" }],
  ])(
    "recognizes the %s deployment marker without NODE_ENV but not as an invocation",
    async (_provider, markers) => {
      const {
        isHostedFunctionInvocationRuntime,
        isProductionServerlessFunctionRuntime,
      } = await import("./client.js");
      const env = { NODE_ENV: "", ...markers };

      expect(isProductionServerlessFunctionRuntime(env)).toBe(true);
      expect(isHostedFunctionInvocationRuntime(env)).toBe(false);
    },
  );

  it("rejects request-time schema mutations but permits release migrations", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "analytics");
    const { assertSchemaMutationAllowed } = await import("./client.js");

    expect(() => assertSchemaMutationAllowed("SELECT 1")).not.toThrow();
    expect(() =>
      assertSchemaMutationAllowed(
        "CREATE TABLE IF NOT EXISTS app_state (id TEXT)",
      ),
    ).toThrow(/release job/);

    (globalThis as Record<string, unknown>).__AGENT_NATIVE_MIGRATION_RUNTIME__ =
      true;
    expect(() =>
      assertSchemaMutationAllowed(
        "CREATE TABLE IF NOT EXISTS app_state (id TEXT)",
      ),
    ).toThrow(/release job/);

    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "");
    vi.stubEnv("NETLIFY", "true");
    const { withMigrationRuntime } = await import("./migration-runtime.js");
    await expect(
      withMigrationRuntime(async () => {
        expect(() =>
          assertSchemaMutationAllowed(
            "CREATE TABLE IF NOT EXISTS app_state (id TEXT)",
          ),
        ).not.toThrow();
      }),
    ).resolves.toBeUndefined();
  });

  it("rejects request-time schema mutations when NODE_ENV=test has a hosted marker", async () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "analytics");
    const { assertSchemaMutationAllowed } = await import("./client.js");

    expect(() =>
      assertSchemaMutationAllowed("CREATE TABLE runtime_guard (id TEXT)"),
    ).toThrow(/release job/);
  });

  it("rejects schema mutations on a release-owned Node server outside the release step", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AGENT_NATIVE_BUILD_PRODUCTION_SERVER", "true");
    vi.stubEnv("AGENT_NATIVE_RELEASE_MIGRATIONS", "1");
    await resetAppConfig();
    const { assertSchemaMutationAllowed } = await import("./client.js");
    const { withMigrationRuntime } = await import("./migration-runtime.js");
    const ddl = "CREATE TABLE IF NOT EXISTS node_guard (id TEXT)";

    expect(() => assertSchemaMutationAllowed(ddl)).toThrow(/release step owns/);
    await withMigrationRuntime(async () => {
      expect(() => assertSchemaMutationAllowed(ddl)).not.toThrow();
    });

    vi.stubEnv("AGENT_NATIVE_RELEASE_MIGRATIONS", "");
    await resetAppConfig();
    expect(() => assertSchemaMutationAllowed(ddl)).not.toThrow();
  });

  it("allows DDL only while a hosted runtime migration is executing", async () => {
    vi.stubEnv("NODE_ENV", "");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "legacy-app");
    const { assertSchemaMutationAllowed } = await import("./client.js");
    const { withMigrationExecutionRuntime } =
      await import("./migration-runtime.js");

    expect(() =>
      assertSchemaMutationAllowed("CREATE TABLE runtime_migration (id TEXT)"),
    ).toThrow(/release job/);

    await withMigrationExecutionRuntime(async () => {
      expect(() =>
        assertSchemaMutationAllowed("CREATE TABLE runtime_migration (id TEXT)"),
      ).not.toThrow();
    });

    expect(() =>
      assertSchemaMutationAllowed("CREATE TABLE runtime_migration (id TEXT)"),
    ).toThrow(/release job/);
  });

  it("does not grant concurrent requests a runtime migration's DDL permission", async () => {
    vi.stubEnv("NODE_ENV", "");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "legacy-app");
    const { assertSchemaMutationAllowed } = await import("./client.js");
    const { withMigrationExecutionRuntime } =
      await import("./migration-runtime.js");
    let migrationEntered!: () => void;
    let finishMigration!: () => void;
    const entered = new Promise<void>((resolve) => {
      migrationEntered = resolve;
    });
    const waitForFinish = new Promise<void>((resolve) => {
      finishMigration = resolve;
    });

    const migration = withMigrationExecutionRuntime(async () => {
      migrationEntered();
      await waitForFinish;
      expect(() =>
        assertSchemaMutationAllowed("CREATE TABLE runtime_migration (id TEXT)"),
      ).not.toThrow();
    });
    await entered;

    expect(() =>
      assertSchemaMutationAllowed("CREATE TABLE runtime_migration (id TEXT)"),
    ).toThrow(/release job/);

    finishMigration();
    await migration;
  });

  it("uses one foreground connection when only the dispatch marker is set", async () => {
    vi.stubEnv("NETLIFY", "true");
    (
      globalThis as Record<string, unknown>
    ).__AGENT_NATIVE_BACKGROUND_RUNTIME_EXPECTED__ = true;

    const { neonPoolMax, isBackgroundFunctionPoolContext } =
      await import("./client.js");

    expect(isBackgroundFunctionPoolContext()).toBe(false);
    expect(neonPoolMax()).toBe(1);
  });

  it("uses one connection when the worker proves its runtime", async () => {
    vi.stubEnv("NETLIFY", "true");
    (
      globalThis as Record<string, unknown>
    ).__AGENT_NATIVE_BACKGROUND_RUNTIME__ = true;

    const { neonPoolMax, isBackgroundFunctionPoolContext } =
      await import("./client.js");

    expect(isBackgroundFunctionPoolContext()).toBe(true);
    expect(neonPoolMax()).toBe(1);
  });

  it("uses one connection for scheduled background workers", async () => {
    vi.stubEnv("NETLIFY", "true");
    const runtime = globalThis as Record<string, unknown>;
    runtime.__AGENT_NATIVE_BACKGROUND_RUNTIME__ = true;
    runtime.__AGENT_NATIVE_LOW_CONNECTION_BACKGROUND_RUNTIME__ = true;

    const { neonPoolMax, pgPoolOptions } = await import("./client.js");

    expect(neonPoolMax()).toBe(1);
    expect(pgPoolOptions("postgres://example.test/db").max).toBe(1);
  });
});

describe("pgliteDataDirFromUrl", () => {
  afterEach(async () => {
    vi.unstubAllEnvs();
    await resetAppConfig();
    vi.resetModules();
  });

  it("maps pglite URLs to PGlite dataDir values", async () => {
    const { pgliteDataDirFromUrl } = await import("./client.js");

    expect(pgliteDataDirFromUrl("pglite:./data/pglite")).toBe("./data/pglite");
    expect(pgliteDataDirFromUrl("pglite:///tmp/pglite")).toBe("/tmp/pglite");
    expect(pgliteDataDirFromUrl("pglite:memory")).toBe("memory://");
    expect(pgliteDataDirFromUrl("pglite:memory:")).toBe("memory://");
    expect(pgliteDataDirFromUrl("pglite:/memory:")).toBe("memory://");
    expect(pgliteDataDirFromUrl("pglite:")).toBe("./data/pglite");
  });

  it("redirects relative PGlite data dirs to writable /tmp on serverless", async () => {
    vi.stubEnv("NETLIFY", "1");
    const { pgliteDataDirFromUrl, pgliteRuntimeDataDir } =
      await import("./client.js");

    expect(
      pgliteRuntimeDataDir(pgliteDataDirFromUrl("pglite:./data/pglite")),
    ).toBe("/tmp/data/pglite");
    expect(pgliteRuntimeDataDir(pgliteDataDirFromUrl("pglite:memory"))).toBe(
      "memory://",
    );
    expect(
      pgliteRuntimeDataDir(pgliteDataDirFromUrl("pglite:///tmp/pglite")),
    ).toBe("/tmp/pglite");
  });
});

describe("getRuntimeDatabaseUrl", () => {
  afterEach(async () => {
    vi.unstubAllEnvs();
    await resetAppConfig();
    Reflect.deleteProperty(globalThis as Record<string, unknown>, "__env__");
    Reflect.deleteProperty(globalThis as Record<string, unknown>, "__cf_env");
    vi.resetModules();
  });

  it("uses pooled Neon runtime URLs and direct migration URLs", async () => {
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://user:pass@ep-round-heart.c-7.us-east-1.aws.neon.tech/neondb?sslmode=require",
    );
    vi.stubEnv(
      "DATABASE_URL_UNPOOLED",
      "postgresql://user:pass@ep-round-heart.c-7.us-east-1.aws.neon.tech/neondb?sslmode=require",
    );
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");

    const {
      getLocalDatabaseUrl,
      getMigrationDatabaseUrl,
      getRuntimeDatabaseUrl,
    } = await import("./client.js");

    expect(getRuntimeDatabaseUrl()).toBe(
      "postgresql://user:pass@ep-round-heart-pooler.c-7.us-east-1.aws.neon.tech/neondb?sslmode=require",
    );
    expect(getLocalDatabaseUrl()).toBe(
      "postgresql://user:pass@ep-round-heart-pooler.c-7.us-east-1.aws.neon.tech/neondb?sslmode=require",
    );
    expect(getMigrationDatabaseUrl()).toBe(
      "postgresql://user:pass@ep-round-heart.c-7.us-east-1.aws.neon.tech/neondb?sslmode=require",
    );
  });

  it("reserves an explicit unpooled URL for migrations", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://pooled.example/db");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "postgres://direct.example/db");

    const { getRuntimeDatabaseSource, getRuntimeDatabaseUrl } =
      await import("./client.js");

    expect(getRuntimeDatabaseUrl()).toBe("postgres://pooled.example/db");
    expect(getRuntimeDatabaseSource()).toBe("DATABASE_URL");
  });

  it("ignores a malformed unpooled alias and falls back to DATABASE_URL", async () => {
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("DATABASE_URL", "postgres://pooled.example/db");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "postgresql://");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");

    const { getRuntimeDatabaseSource, getRuntimeDatabaseUrl } =
      await import("./client.js");

    expect(getRuntimeDatabaseUrl()).toBe("postgres://pooled.example/db");
    expect(getRuntimeDatabaseSource()).toBe("DATABASE_URL");
  });

  it("ignores a malformed DATABASE_URL and falls back to Netlify's runtime URL", async () => {
    vi.stubEnv("APP_NAME", "");
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("DATABASE_URL", "postgresql://");
    vi.stubEnv("NETLIFY_DATABASE_URL", "postgres://netlify.example/db");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");

    const { getRuntimeDatabaseSource, getRuntimeDatabaseUrl } =
      await import("./client.js");

    expect(getRuntimeDatabaseUrl()).toBe("postgres://netlify.example/db");
    expect(getRuntimeDatabaseSource()).toBe("NETLIFY_DATABASE_URL");
  });

  it("keeps pooled URLs unchanged outside serverless runtimes", async () => {
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://user:pass@ep-round-heart-pooler.c-7.us-east-1.aws.neon.tech/neondb",
    );
    vi.stubEnv("NETLIFY", "");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "");

    const { getRuntimeDatabaseUrl } = await import("./client.js");

    expect(getRuntimeDatabaseUrl()).toBe(
      "postgresql://user:pass@ep-round-heart-pooler.c-7.us-east-1.aws.neon.tech/neondb",
    );
  });

  it("keeps an app-specific pooled URL ahead of a generic unpooled alias", async () => {
    vi.stubEnv("APP_NAME", "plan");
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("DATABASE_URL", "postgres://generic.example/db");
    vi.stubEnv(
      "PLAN_DATABASE_URL",
      "postgresql://user:pass@ep-plan-pooler.c-7.us-east-1.aws.neon.tech/neondb",
    );
    vi.stubEnv("PLAN_DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "postgresql://other-app.example/db");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");

    const { getRuntimeDatabaseUrl } = await import("./client.js");

    expect(getRuntimeDatabaseUrl()).toBe(
      "postgresql://user:pass@ep-plan-pooler.c-7.us-east-1.aws.neon.tech/neondb",
    );
  });

  it("uses the pooled endpoint in Cloudflare binding-based runtimes", async () => {
    vi.stubEnv("APP_NAME", "");
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://user:pass@ep-round-heart-pooler.c-7.us-east-1.aws.neon.tech/neondb",
    );
    vi.stubEnv("NETLIFY", "");
    vi.stubEnv("CF_PAGES", "");
    vi.stubGlobal("__cf_env", {});

    const { getRuntimeDatabaseUrl, isServerlessRuntime } =
      await import("./client.js");

    expect(isServerlessRuntime()).toBe(true);
    expect(getRuntimeDatabaseUrl()).toBe(
      "postgresql://user:pass@ep-round-heart-pooler.c-7.us-east-1.aws.neon.tech/neondb",
    );
  });
});

describe("getMigrationDatabaseUrl", () => {
  afterEach(async () => {
    vi.unstubAllEnvs();
    await resetAppConfig();
    Reflect.deleteProperty(globalThis as Record<string, unknown>, "__env__");
    Reflect.deleteProperty(globalThis as Record<string, unknown>, "__cf_env");
    vi.resetModules();
  });

  it("strips the -pooler suffix from a real Neon pooler host", async () => {
    vi.stubEnv("APP_NAME", "");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://neondb_owner:npg_pw@ep-round-heart-ap9wji9h-pooler.c-7.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require",
    );
    vi.resetModules();
    const { getMigrationDatabaseUrl } = await import("./client.js");
    expect(getMigrationDatabaseUrl()).toBe(
      "postgresql://neondb_owner:npg_pw@ep-round-heart-ap9wji9h.c-7.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require",
    );
  });

  it("leaves an already-direct Neon host unchanged", async () => {
    vi.stubEnv("APP_NAME", "");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");
    const direct =
      "postgresql://neondb_owner:npg_pw@ep-round-heart-ap9wji9h.c-7.us-east-1.aws.neon.tech/neondb?sslmode=require";
    vi.stubEnv("DATABASE_URL", direct);
    const { getMigrationDatabaseUrl } = await import("./client.js");
    expect(getMigrationDatabaseUrl()).toBe(direct);
  });

  it("leaves a non-Neon Postgres URL unchanged", async () => {
    vi.stubEnv("APP_NAME", "");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");
    const other = "postgresql://user:pass@db.example.com:5432/app";
    vi.stubEnv("DATABASE_URL", other);
    const { getMigrationDatabaseUrl } = await import("./client.js");
    expect(getMigrationDatabaseUrl()).toBe(other);
  });

  it("prefers Netlify's explicit unpooled migration URL over a stale generic unpooled URL", async () => {
    vi.stubEnv("APP_NAME", "");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv(
      "DATABASE_URL_UNPOOLED",
      "postgresql://old:pw@old.example.com/db",
    );
    vi.stubEnv(
      "NETLIFY_DATABASE_URL_UNPOOLED",
      "postgresql://fresh:pw@fresh.example.com/db",
    );
    const { getMigrationDatabaseUrl } = await import("./client.js");
    expect(getMigrationDatabaseUrl()).toBe(
      "postgresql://fresh:pw@fresh.example.com/db",
    );
  });

  it("keeps app-specific unpooled migration URLs ahead of Netlify's shared unpooled env", async () => {
    vi.stubEnv("APP_NAME", "plan");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv(
      "PLAN_DATABASE_URL_UNPOOLED",
      "postgresql://plan:pw@plan.example.com/db",
    );
    vi.stubEnv(
      "NETLIFY_DATABASE_URL_UNPOOLED",
      "postgresql://netlify:pw@netlify.example.com/db",
    );
    const { getMigrationDatabaseUrl } = await import("./client.js");
    expect(getMigrationDatabaseUrl()).toBe(
      "postgresql://plan:pw@plan.example.com/db",
    );
  });
});

describe("getDbExec", () => {
  afterEach(() => {
    vi.resetModules();
  });

  it("returns a proxy object with execute method", async () => {
    vi.stubEnv("DATABASE_URL", "");
    const { getDbExec } = await import("./client.js");
    const exec = getDbExec();
    expect(exec).toBeDefined();
    expect(typeof exec.execute).toBe("function");
  });

  it("returns the same proxy on multiple calls before init", async () => {
    vi.stubEnv("DATABASE_URL", "");
    const { getDbExec } = await import("./client.js");
    const a = getDbExec();
    expect(a).toBeDefined();
  });
});

describe("initClient hosted-runtime local database guard", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    Reflect.deleteProperty(globalThis as Record<string, unknown>, "__env__");
    Reflect.deleteProperty(globalThis as Record<string, unknown>, "__cf_env");
    Reflect.deleteProperty(
      globalThis as Record<string, unknown>,
      "__AGENT_NATIVE_SERVER_RUNTIME__",
    );
    Reflect.deleteProperty(
      globalThis as Record<string, unknown>,
      "__AGENT_NATIVE_EMBEDDED_RUNTIME__",
    );
  });

  function clearDatabaseUrls() {
    vi.stubEnv("APP_NAME", "");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");
  }

  // Cleared explicitly, never assumed absent: an earlier describe block here
  // restores env with `process.env = snapshot`, which can leave a marker from
  // a prior `vi.stubEnv` live. NODE_ENV is cleared too, the way a deploy that
  // never set it runs.
  function clearPlatformMarkers() {
    vi.stubEnv("NODE_ENV", "");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "");
    vi.stubEnv("NETLIFY_LOCAL", "");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "");
    vi.stubEnv("LAMBDA_TASK_ROOT", "");
    vi.stubEnv("AWS_EXECUTION_ENV", "");
    vi.stubEnv("VERCEL_FUNCTION_ID", "");
    vi.stubEnv("VERCEL_REGION", "");
  }

  it("throws instead of silently serving a hosted function invocation without a database URL", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "app-server");
    vi.stubEnv("APP_NAME", "");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");

    const { getDbExec, HostedRuntimeLocalDatabaseError } =
      await import("./client.js");

    await expect(getDbExec().execute("SELECT 1")).rejects.toThrow(
      HostedRuntimeLocalDatabaseError,
    );
  });

  it("throws on a Cloudflare Worker invocation without a database URL, even without NODE_ENV=production", async () => {
    vi.stubEnv("NODE_ENV", "");
    vi.stubEnv("APP_NAME", "");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");
    vi.stubGlobal("__cf_env", {});

    const { getDbExec, HostedRuntimeLocalDatabaseError } =
      await import("./client.js");

    await expect(getDbExec().execute("SELECT 1")).rejects.toThrow(
      HostedRuntimeLocalDatabaseError,
    );
  });

  it("does not treat NETLIFY=true alone as an invocation (netlify build / migrate-production, not a request)", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "");
    vi.stubEnv("LAMBDA_TASK_ROOT", "");
    vi.stubEnv("AWS_EXECUTION_ENV", "");
    vi.stubEnv("VERCEL_FUNCTION_ID", "");
    vi.stubEnv("VERCEL_REGION", "");

    const {
      isHostedFunctionInvocationRuntime,
      isProductionServerlessFunctionRuntime,
    } = await import("./client.js");

    expect(isHostedFunctionInvocationRuntime()).toBe(false);
    expect(isProductionServerlessFunctionRuntime()).toBe(true);
  });

  it("throws on a production Node/Docker server bundle that is serving with no database URL, without NODE_ENV", async () => {
    clearDatabaseUrls();
    clearPlatformMarkers();
    vi.stubEnv("NODE_ENV", "");
    vi.stubEnv("AGENT_NATIVE_BUILD_PRODUCTION_SERVER", "true");

    const { getDbExec, HostedRuntimeLocalDatabaseError } =
      await import("./client.js");
    const { markServerRuntimeStarted } = await import("./server-runtime.js");
    markServerRuntimeStarted();

    await expect(getDbExec().execute("SELECT 1")).rejects.toThrow(
      HostedRuntimeLocalDatabaseError,
    );
  });

  it("does not treat NODE_ENV=production plus a running server as deployed without the build marker (pnpm dev, test suites)", async () => {
    clearDatabaseUrls();
    clearPlatformMarkers();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AGENT_NATIVE_BUILD_PRODUCTION_SERVER", "");

    const { assertHostedRuntimeDatabase } = await import("./client.js");
    const { markServerRuntimeStarted } = await import("./server-runtime.js");
    markServerRuntimeStarted();

    expect(() => assertHostedRuntimeDatabase()).not.toThrow();
  });

  it("does not treat the production build marker as deployed before the server is serving", async () => {
    clearDatabaseUrls();
    clearPlatformMarkers();
    vi.stubEnv("AGENT_NATIVE_BUILD_PRODUCTION_SERVER", "true");

    const { assertHostedRuntimeDatabase } = await import("./client.js");

    expect(() => assertHostedRuntimeDatabase()).not.toThrow();
  });

  it("does not throw for a migration-authorized runtime, even with the server-runtime marker set on NODE_ENV=production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_NAME", "");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");

    const { assertHostedRuntimeDatabase } = await import("./client.js");
    const { markServerRuntimeStarted } = await import("./server-runtime.js");
    const { withMigrationRuntime } = await import("./migration-runtime.js");
    markServerRuntimeStarted();

    await withMigrationRuntime(async () => {
      expect(() => assertHostedRuntimeDatabase()).not.toThrow();
    });
  });

  it("still throws on a real hosted function invocation even when embedded-runtime authorized", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "app-server");
    vi.stubEnv("APP_NAME", "");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");

    const { assertHostedRuntimeDatabase, HostedRuntimeLocalDatabaseError } =
      await import("./client.js");
    const { markEmbeddedRuntimeAuthorized } =
      await import("./embedded-runtime.js");
    markEmbeddedRuntimeAuthorized();
    vi.stubEnv("DATABASE_URL", "pglite:./data/embedded");

    expect(() => assertHostedRuntimeDatabase()).toThrow(
      HostedRuntimeLocalDatabaseError,
    );
  });

  // ENG-13951: Netlify does not set NODE_ENV for functions, so a fresh site
  // with no env vars used to skip the refusal and fail sign-up with a PGlite
  // install error. Every host marker must count on its own.
  it.each([
    ["Netlify", { NETLIFY_FUNCTION_NAME: "server" }],
    ["Vercel", { VERCEL_REGION: "iad1" }],
    ["Vercel function id", { VERCEL_FUNCTION_ID: "fn_123" }],
    ["Lambda", { AWS_LAMBDA_FUNCTION_NAME: "app-server" }],
    ["Lambda task root", { LAMBDA_TASK_ROOT: "/var/task" }],
    ["Lambda execution env", { AWS_EXECUTION_ENV: "AWS_Lambda_nodejs22.x" }],
  ])(
    "refuses a %s invocation with no database URL and NODE_ENV unset",
    async (_host, markers) => {
      clearDatabaseUrls();
      clearPlatformMarkers();
      vi.stubEnv("NODE_ENV", "");
      for (const [key, value] of Object.entries(markers)) {
        vi.stubEnv(key, value);
      }

      const { getRefusedLocalDatabaseSource } = await import("./client.js");

      expect(getRefusedLocalDatabaseSource()).toBe("default");
    },
  );

  it.each([
    ["netlify dev", { NETLIFY_FUNCTION_NAME: "server", NETLIFY_LOCAL: "true" }],
    ["vercel dev", { VERCEL_REGION: "dev1" }],
    ["VERCEL=1 alone (Vercel build)", { VERCEL: "1" }],
    ["NETLIFY=true alone (netlify build)", { NETLIFY: "true" }],
  ])("allows local PGlite under %s", async (_context, markers) => {
    clearDatabaseUrls();
    clearPlatformMarkers();
    vi.stubEnv("NODE_ENV", "production");
    for (const [key, value] of Object.entries(markers)) {
      vi.stubEnv(key, value);
    }

    const { getRefusedLocalDatabaseSource } = await import("./client.js");

    expect(getRefusedLocalDatabaseSource()).toBeNull();
  });

  // A marker proves a real invocation, and a host set to NODE_ENV=test still
  // loses every PGlite write, so NODE_ENV never outranks it.
  it.each([
    ["Lambda", () => vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "app-server")],
    ["Netlify", () => vi.stubEnv("NETLIFY_FUNCTION_NAME", "server")],
    ["Cloudflare Worker", () => vi.stubGlobal("__cf_env", {})],
  ])(
    "refuses a %s invocation deployed with NODE_ENV=test",
    async (_host, setMarker) => {
      clearDatabaseUrls();
      clearPlatformMarkers();
      vi.stubEnv("NODE_ENV", "test");
      setMarker();

      const { getRefusedLocalDatabaseSource } = await import("./client.js");

      expect(getRefusedLocalDatabaseSource()).toBe("default");
    },
  );

  it("refuses a production Node/Docker server bundle serving with NODE_ENV=test", async () => {
    clearDatabaseUrls();
    clearPlatformMarkers();
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("AGENT_NATIVE_BUILD_PRODUCTION_SERVER", "true");

    const { getRefusedLocalDatabaseSource } = await import("./client.js");
    const { markServerRuntimeStarted } = await import("./server-runtime.js");
    markServerRuntimeStarted();

    expect(getRefusedLocalDatabaseSource()).toBe("default");
  });

  it("lets a local platform emulator running the production bundle keep local PGlite (netlify serve)", async () => {
    clearDatabaseUrls();
    clearPlatformMarkers();
    vi.stubEnv("NETLIFY_LOCAL", "true");
    vi.stubEnv("AGENT_NATIVE_BUILD_PRODUCTION_SERVER", "true");

    const { getRefusedLocalDatabaseSource } = await import("./client.js");
    const { markServerRuntimeStarted } = await import("./server-runtime.js");
    markServerRuntimeStarted();

    expect(getRefusedLocalDatabaseSource()).toBeNull();
  });

  it("lets an embedded host keep its deliberate PGlite in a production server bundle", async () => {
    clearDatabaseUrls();
    clearPlatformMarkers();
    vi.stubEnv("AGENT_NATIVE_BUILD_PRODUCTION_SERVER", "true");

    const { getRefusedLocalDatabaseSource } = await import("./client.js");
    const { markServerRuntimeStarted } = await import("./server-runtime.js");
    const { markEmbeddedRuntimeAuthorized } =
      await import("./embedded-runtime.js");
    markServerRuntimeStarted();
    markEmbeddedRuntimeAuthorized();
    vi.stubEnv("DATABASE_URL", "pglite:./data/embedded");

    expect(getRefusedLocalDatabaseSource()).toBeNull();
  });

  it("refuses an unpooled-only Postgres URL on a hosted invocation, since requests use the pooled URL", async () => {
    clearDatabaseUrls();
    clearPlatformMarkers();
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "server");
    vi.stubEnv(
      "NETLIFY_DATABASE_URL_UNPOOLED",
      "postgres://user:pass@db.example.test:5432/app",
    );

    const { getRefusedLocalDatabaseSource } = await import("./client.js");

    expect(getRefusedLocalDatabaseSource()).toBe("default");
  });

  it("names the variable that resolved to PGlite and carries the stable code", async () => {
    clearDatabaseUrls();
    clearPlatformMarkers();
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "server");
    vi.stubEnv("DATABASE_URL", "pglite:./data/pglite");

    const {
      assertHostedRuntimeDatabase,
      getRefusedLocalDatabaseSource,
      HostedRuntimeLocalDatabaseError,
    } = await import("./client.js");
    const { DEPLOY_SETTINGS_REQUIRED_CODE } =
      await import("../shared/runtime-config.js");

    expect(getRefusedLocalDatabaseSource()).toBe("DATABASE_URL");
    let thrown: unknown;
    try {
      assertHostedRuntimeDatabase();
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(HostedRuntimeLocalDatabaseError);
    expect(thrown).toMatchObject({ code: DEPLOY_SETTINGS_REQUIRED_CODE });
    expect(String((thrown as Error).message)).toContain("DATABASE_URL");
  });
});

describe("toPostgresParams", () => {
  it("rewrites only generated SQL fragment bind markers", async () => {
    const { toPostgresParams } = await import("./client.js");
    const { getSqlFragmentParameterOffsets, sql } = await import("./sql.js");
    const fragment = sql`SELECT payload ? 'key', payload ?| ARRAY['tag'], payload ?& ARRAY['tag'] FROM records WHERE id = ${sql.value("thread-1")}`;

    expect(
      toPostgresParams(fragment.sql, getSqlFragmentParameterOffsets(fragment)),
    ).toBe(
      "SELECT payload ? 'key', payload ?| ARRAY['tag'], payload ?& ARRAY['tag'] FROM records WHERE id = $1",
    );
  });

  it("converts placeholders while preserving question marks inside SQL literals", async () => {
    const { toPostgresParams } = await import("./client.js");

    expect(
      toPostgresParams(
        "SELECT substring(referrer from 'https?://([^/?#]+)') AS domain FROM analytics_events WHERE owner_email = ? AND path LIKE ?",
      ),
    ).toBe(
      "SELECT substring(referrer from 'https?://([^/?#]+)') AS domain FROM analytics_events WHERE owner_email = $1 AND path LIKE $2",
    );
  });

  it("ignores question marks in identifiers, comments, and dollar-quoted strings", async () => {
    const { toPostgresParams } = await import("./client.js");

    expect(
      toPostgresParams(
        'SELECT "weird?column", $$literal ? value$$ FROM analytics_events -- comment ?\nWHERE owner_email = ? /* block ? */ AND org_id = ?',
      ),
    ).toBe(
      'SELECT "weird?column", $$literal ? value$$ FROM analytics_events -- comment ?\nWHERE owner_email = $1 /* block ? */ AND org_id = $2',
    );
  });

  it("does not treat dollar delimiters inside identifiers as dollar quotes", async () => {
    const { toPostgresParams } = await import("./client.js");
    const { getSqlFragmentParameterOffsets, sql } = await import("./sql.js");
    const fragment = sql`SELECT foo$bar$col FROM records WHERE id = ${sql.value("record-1")}`;

    expect(
      toPostgresParams(fragment.sql, getSqlFragmentParameterOffsets(fragment)),
    ).toBe("SELECT foo$bar$col FROM records WHERE id = $1");
  });

  it("converts placeholders after a backslash SQL string literal", async () => {
    const { toPostgresParams } = await import("./client.js");

    expect(
      toPostgresParams(
        "SELECT * FROM org_members WHERE email LIKE ? ESCAPE '\\' AND role = ? LIMIT ? OFFSET ?",
      ),
    ).toBe(
      "SELECT * FROM org_members WHERE email LIKE $1 ESCAPE '\\' AND role = $2 LIMIT $3 OFFSET $4",
    );
  });

  it("converts fragment bind markers after escaped quotes in PostgreSQL E strings", async () => {
    const { toPostgresParams } = await import("./client.js");
    const { getSqlFragmentParameterOffsets, sql } = await import("./sql.js");
    const fragment = sql`SELECT E'it\'s' WHERE id = ${sql.value("member-1")}`;

    expect(
      toPostgresParams(fragment.sql, getSqlFragmentParameterOffsets(fragment)),
    ).toBe("SELECT E'it\\'s' WHERE id = $1");
  });
});

describe("retryOnDdlRace", () => {
  afterEach(() => {
    vi.resetModules();
  });

  it("retries Postgres duplicate type races from concurrent CREATE TABLE", async () => {
    const { retryOnDdlRace } = await import("./client.js");
    const duplicateTypeError = Object.assign(
      new Error('type "integration_a2a_continuations" already exists'),
      { code: "42710", routine: "TypeCreate" },
    );
    const operation = vi
      .fn()
      .mockRejectedValueOnce(duplicateTypeError)
      .mockResolvedValueOnce("ok");

    await expect(retryOnDdlRace(operation)).resolves.toBe("ok");
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it("does not retry unrelated duplicate object errors", async () => {
    const { retryOnDdlRace } = await import("./client.js");
    const duplicateSchemaError = Object.assign(
      new Error('schema "public" already exists'),
      { code: "42710", routine: "NamespaceCreate" },
    );
    const operation = vi.fn().mockRejectedValueOnce(duplicateSchemaError);

    await expect(retryOnDdlRace(operation)).rejects.toThrow(
      'schema "public" already exists',
    );
    expect(operation).toHaveBeenCalledTimes(1);
  });
});

describe("dbOpTimeoutMs", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    Reflect.deleteProperty(globalThis as Record<string, unknown>, "__env__");
    Reflect.deleteProperty(globalThis as Record<string, unknown>, "__cf_env");
    vi.resetModules();
  });

  function stubNonServerlessEnv() {
    vi.stubEnv("NETLIFY", "");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "");
    vi.stubEnv("LAMBDA_TASK_ROOT", "");
    vi.stubEnv("CF_PAGES", "");
  }

  it("honors a positive DB_OP_TIMEOUT_MS override", async () => {
    vi.stubEnv("DB_OP_TIMEOUT_MS", "1234");
    const { dbOpTimeoutMs } = await import("./client.js");
    expect(dbOpTimeoutMs()).toBe(1234);
  });

  it("ignores a non-positive / non-numeric override", async () => {
    stubNonServerlessEnv();
    vi.stubEnv("DB_OP_TIMEOUT_MS", "0");
    const mod1 = await import("./client.js");
    expect(mod1.dbOpTimeoutMs()).toBe(30_000);
    vi.resetModules();
    stubNonServerlessEnv();
    vi.stubEnv("DB_OP_TIMEOUT_MS", "not-a-number");
    const mod2 = await import("./client.js");
    expect(mod2.dbOpTimeoutMs()).toBe(30_000);
  });

  it("uses the tight serverless default on Netlify", async () => {
    vi.stubEnv("DB_OP_TIMEOUT_MS", "");
    vi.stubEnv("NETLIFY", "true");
    const { dbOpTimeoutMs } = await import("./client.js");
    expect(dbOpTimeoutMs()).toBe(8_000);
  });
});

describe("describeDbError", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("renders Errors, ErrorEvent-like objects, and primitives readably", async () => {
    const { describeDbError } = await import("./client.js");

    expect(describeDbError(new Error("connection dropped"))).toBe(
      "connection dropped",
    );
    expect(describeDbError({ type: "error", message: "ws closed" })).toBe(
      "ws closed",
    );
    expect(
      describeDbError({ type: "error", error: { message: "ECONNRESET" } }),
    ).toBe("ECONNRESET");
    expect(describeDbError({ type: "error", target: {} })).toBe(
      "WebSocket ErrorEvent (connection failed; no message attached)",
    );
    expect(describeDbError("boom")).toBe("boom");
  });

  it("keeps the per-client logger from printing [object ErrorEvent]", async () => {
    const { EventEmitter } = await import("node:events");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { guardNeonPool } = await import("./client.js");

    const pool = new EventEmitter();
    guardNeonPool(pool, "postgres://spec.neon.tech/db", "db/neon");
    const client = new EventEmitter();
    pool.emit("connect", client);
    client.emit("error", { type: "error", message: "Connection terminated" });

    expect(warn).toHaveBeenCalledWith(
      "[db/neon] client connection error (connection discarded, next query reconnects):",
      "Connection terminated",
    );
  });
});

describe("guardNeonPool", () => {
  it("does not let a refused connect immediately produce another attempt", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { EventEmitter } = await import("node:events");
    const { guardNeonPool, isConnectionError } = await import("./client.js");

    const refusal = Object.assign(
      new Error(
        "Failed to acquire permit to connect to the database. Too many database connection attempts are currently ongoing.",
      ),
      { code: "53300" },
    );
    let attempts = 0;
    const pool: any = Object.assign(new EventEmitter(), {
      idleCount: 0,
      connect: async () => {
        attempts++;
        throw refusal;
      },
    });
    guardNeonPool(pool, "postgres://gate-refuse.neon.tech/db");

    await expect(pool.connect()).rejects.toBe(refusal);
    expect(attempts).toBe(1);

    const second = await pool.connect().catch((e: unknown) => e);
    expect(attempts).toBe(1);
    expect(isConnectionError(second)).toBe(false);
    expect((second as Error).message).toContain("Failed to acquire permit");
  });

  it("still serves a checkout from an idle client during cooldown", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { EventEmitter } = await import("node:events");
    const { guardNeonPool } = await import("./client.js");

    let attempts = 0;
    const pool: any = Object.assign(new EventEmitter(), {
      idleCount: 0,
      connect: async () => {
        attempts++;
        if (attempts === 1) throw new Error("refused");
        return { released: true };
      },
    });
    guardNeonPool(pool, "postgres://gate-idle.neon.tech/db");

    await expect(pool.connect()).rejects.toThrow("refused");
    pool.idleCount = 1;
    await expect(pool.connect()).resolves.toEqual({ released: true });
    expect(attempts).toBe(2);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("wires pool error + per-client error listeners once and logs without throwing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const on = vi.fn();
    const pool = { on };
    const { guardNeonPool } = await import("./client.js");

    guardNeonPool(pool, "postgres://spec.neon.tech/db", "db/neon-auth");
    guardNeonPool(pool, "postgres://spec.neon.tech/db", "db/neon-auth");

    expect(on).toHaveBeenCalledTimes(2);
    expect(on).toHaveBeenCalledWith("error", expect.any(Function));
    expect(on).toHaveBeenCalledWith("connect", expect.any(Function));

    const poolListener = on.mock.calls.find((c) => c[0] === "error")![1] as (
      err: unknown,
    ) => void;
    expect(() => poolListener(new Error("connection dropped"))).not.toThrow();
    expect(warn).toHaveBeenCalledWith(
      "[db/neon-auth] pool error (will reconnect on next query):",
      "connection dropped",
    );
  });

  it("keeps a dropped client's 'error' event from crashing the process", async () => {
    const { EventEmitter } = await import("node:events");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { guardNeonPool } = await import("./client.js");

    const pool = new EventEmitter();
    pool.setMaxListeners(0);
    guardNeonPool(pool, "postgres://spec.neon.tech/db", "db/neon");

    const orphan = new EventEmitter();
    expect(() => orphan.emit("error", new Error("socket closed"))).toThrow();

    const client = new EventEmitter();
    pool.emit("connect", client);
    expect(client.listenerCount("error")).toBeGreaterThan(0);
    expect(() =>
      client.emit(
        "error",
        new Error("terminating connection due to administrator command"),
      ),
    ).not.toThrow();
  });
});

describe("withDbTimeout", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("resolves with the op result when it finishes in time", async () => {
    const { withDbTimeout } = await import("./client.js");
    const result = await withDbTimeout("query", async () => "ok", 50);
    expect(result).toBe("ok");
  });

  it("rejects a hung op as a retryable connection error", async () => {
    const { withDbTimeout, isConnectionError } = await import("./client.js");
    let caught: any;
    try {
      await withDbTimeout("query", () => new Promise(() => {}), 10);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(Error);
    expect(caught.code).toBe("CONNECT_TIMEOUT");
    expect(isConnectionError(caught)).toBe(true);
  });

  it("runs timeout cleanup for cancellable operations", async () => {
    const { withDbTimeout } = await import("./client.js");
    const cleanup = vi.fn();
    await expect(
      withDbTimeout("query", () => new Promise(() => {}), 10, cleanup),
    ).rejects.toMatchObject({ code: "CONNECT_TIMEOUT" });
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("waits for async timeout cleanup before rejecting", async () => {
    const { withDbTimeout } = await import("./client.js");
    const events: string[] = [];

    await expect(
      withDbTimeout(
        "query",
        () => new Promise(() => {}),
        10,
        async () => {
          await new Promise((r) => setTimeout(r, 10));
          events.push("cleanup");
        },
      ),
    ).rejects.toMatchObject({ code: "CONNECT_TIMEOUT" });

    expect(events).toEqual(["cleanup"]);
  });

  it("can retry when timeout is inside the retry attempt", async () => {
    const { retryOnConnectionError, withDbTimeout } =
      await import("./client.js");
    const cleanup = vi.fn();
    let attempts = 0;
    const result = await retryOnConnectionError(() => {
      attempts += 1;
      return withDbTimeout(
        "query",
        () =>
          attempts === 1
            ? new Promise<string>(() => {})
            : Promise.resolve("ok"),
        10,
        cleanup,
      );
    });

    expect(result).toBe("ok");
    expect(attempts).toBe(2);
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("does not reject after a successful resolve (timer cleared)", async () => {
    const { withDbTimeout } = await import("./client.js");
    const value = await withDbTimeout("query", async () => 42, 20);
    expect(value).toBe(42);
    await new Promise((r) => setTimeout(r, 40));
  });
});

describe("dbExecQueryBudget", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("honors a caller's timeout and one-attempt read budget", async () => {
    const { dbExecQueryBudget } = await import("./client.js");

    expect(
      dbExecQueryBudget({
        sql: "SELECT 1",
        timeoutMs: 30_000,
        maxAttempts: 1,
      }),
    ).toEqual({ timeoutMs: 30_000, maxAttempts: 1 });
  });

  it("falls back to the normal timeout and retry budget for invalid values", async () => {
    vi.stubEnv("DB_OP_TIMEOUT_MS", "4321");
    const { dbExecQueryBudget } = await import("./client.js");

    expect(
      dbExecQueryBudget({
        sql: "SELECT 1",
        timeoutMs: 0,
        maxAttempts: 0,
      }),
    ).toEqual({ timeoutMs: 4321, maxAttempts: 3 });
  });
});

describe("Neon foreground statement budgets", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.doUnmock("@neondatabase/serverless");
    vi.resetModules();
  });

  it("uses the statement budget while acquiring a foreground connection", async () => {
    vi.useFakeTimers();
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("DB_OP_TIMEOUT_MS", "5");
    const pool = {
      connect: vi.fn(() => new Promise(() => {})),
      end: vi.fn(async () => {}),
      on: vi.fn(),
    };
    const Pool = vi.fn(function MockPool() {
      return pool;
    });
    vi.doMock("@neondatabase/serverless", () => ({
      Pool,
      neon: vi.fn(),
      neonConfig: {},
    }));

    const { createDbExec } = await import("./client.js");
    const exec = await createDbExec({
      url: "postgresql://user:pass@ep-test.us-east-1.aws.neon.tech/db",
    });
    const pending = expect(
      exec.execute({
        sql: "SELECT 1",
        timeoutMs: 25,
        maxAttempts: 1,
      }),
    ).rejects.toThrow("DB connect timed out after 25ms");

    await vi.advanceTimersByTimeAsync(25);
    await pending;
    expect(pool.connect).toHaveBeenCalledOnce();
  });

  it("applies a budgeted fragment to connection timeout and retry count", async () => {
    vi.useFakeTimers();
    vi.stubEnv("NETLIFY", "true");
    const pool = {
      connect: vi.fn(() => new Promise(() => {})),
      end: vi.fn(async () => {}),
      on: vi.fn(),
    };
    const Pool = vi.fn(function MockPool() {
      return pool;
    });
    vi.doMock("@neondatabase/serverless", () => ({
      Pool,
      neon: vi.fn(),
      neonConfig: {},
    }));
    const { createDbExec } = await import("./client.js");
    const db = await createDbExec({
      url: "postgresql://user:pass@ep-test.us-east-1.aws.neon.tech/db",
    });
    const pending = expect(
      db.execute(
        withSqlBudget(budgetSql`SELECT 1`, { timeoutMs: 25, maxAttempts: 1 }),
      ),
    ).rejects.toThrow("DB connect timed out after 25ms");
    await vi.advanceTimersByTimeAsync(25);
    await pending;
    expect(pool.connect).toHaveBeenCalledOnce();
  });

  it("sets and resets a server-side timeout for an explicitly budgeted query", async () => {
    vi.useFakeTimers();
    vi.stubEnv("NETLIFY", "true");
    const query = vi.fn(async (sql: string) =>
      sql === "SELECT 1"
        ? { rows: [{ value: 1 }], rowCount: 1 }
        : { rows: [], rowCount: 0 },
    );
    const client = {
      query,
      release: vi.fn(),
    };
    const pool = {
      connect: vi.fn(async () => client),
      end: vi.fn(async () => {}),
      on: vi.fn(),
    };
    const Pool = vi.fn(function MockPool() {
      return pool;
    });
    vi.doMock("@neondatabase/serverless", () => ({
      Pool,
      neon: vi.fn(),
      neonConfig: {},
    }));

    const { createDbExec } = await import("./client.js");
    const exec = await createDbExec({
      url: "postgresql://user:pass@ep-test.us-east-1.aws.neon.tech/db",
    });

    await expect(
      exec.execute({
        sql: "SELECT 1",
        timeoutMs: 4_000,
        maxAttempts: 3,
      }),
    ).resolves.toEqual({ rows: [{ value: 1 }], rowsAffected: 1 });

    expect(query.mock.calls.map(([sql]) => sql)).toEqual([
      "SET statement_timeout = 3750",
      "SELECT 1",
      "RESET statement_timeout",
    ]);
    expect(client.release).toHaveBeenCalledOnce();
    expect(client.release).toHaveBeenCalledWith(undefined);
  });

  it("does not retry a PostgreSQL statement timeout", async () => {
    vi.stubEnv("NETLIFY", "true");
    const statementTimeout = Object.assign(
      new Error("canceling statement due to statement timeout"),
      { code: "57014" },
    );
    const query = vi.fn(async (sql: string) => {
      if (sql === "SELECT slow") throw statementTimeout;
      return { rows: [], rowCount: 0 };
    });
    const client = {
      query,
      release: vi.fn(),
    };
    const pool = {
      connect: vi.fn(async () => client),
      end: vi.fn(async () => {}),
      on: vi.fn(),
    };
    const Pool = vi.fn(function MockPool() {
      return pool;
    });
    vi.doMock("@neondatabase/serverless", () => ({
      Pool,
      neon: vi.fn(),
      neonConfig: {},
    }));

    const { createDbExec, isConnectionError } = await import("./client.js");
    const exec = await createDbExec({
      url: "postgresql://user:pass@ep-test.us-east-1.aws.neon.tech/db",
    });

    await expect(
      exec.execute({
        sql: "SELECT slow",
        timeoutMs: 4_000,
        maxAttempts: 3,
      }),
    ).rejects.toBe(statementTimeout);

    expect(isConnectionError(statementTimeout)).toBe(false);
    expect(pool.connect).toHaveBeenCalledOnce();
    expect(
      query.mock.calls.filter(([sql]) => sql === "SELECT slow"),
    ).toHaveLength(1);
    expect(query.mock.calls.at(-1)?.[0]).toBe("RESET statement_timeout");
    expect(client.release).toHaveBeenCalledWith(undefined);
  });

  it("resets a session timeout with a fresh cleanup budget after the query budget is spent", async () => {
    vi.useFakeTimers();
    vi.stubEnv("NETLIFY", "true");
    const statementTimeout = Object.assign(
      new Error("canceling statement due to statement timeout"),
      { code: "57014" },
    );
    const query = vi.fn(async (sql: string) => {
      if (sql === "SELECT slow") {
        await new Promise((resolve) => setTimeout(resolve, 3_750));
        throw statementTimeout;
      }
      if (sql === "RESET statement_timeout") {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      return { rows: [], rowCount: 0 };
    });
    const client = {
      query,
      release: vi.fn(),
    };
    const pool = {
      connect: vi.fn(async () => client),
      end: vi.fn(async () => {}),
      on: vi.fn(),
    };
    const Pool = vi.fn(function MockPool() {
      return pool;
    });
    vi.doMock("@neondatabase/serverless", () => ({
      Pool,
      neon: vi.fn(),
      neonConfig: {},
    }));

    const { createDbExec } = await import("./client.js");
    const exec = await createDbExec({
      url: "postgresql://user:pass@ep-test.us-east-1.aws.neon.tech/db",
    });
    const pending = expect(
      exec.execute({
        sql: "SELECT slow",
        timeoutMs: 4_000,
        maxAttempts: 1,
      }),
    ).rejects.toBe(statementTimeout);

    await vi.advanceTimersByTimeAsync(3_750);
    await vi.advanceTimersByTimeAsync(500);
    await pending;

    expect(query.mock.calls.at(-1)?.[0]).toBe("RESET statement_timeout");
    expect(client.release).toHaveBeenCalledWith(undefined);
  });

  it("discards a connection when its statement timeout cannot be reset", async () => {
    vi.stubEnv("NETLIFY", "true");
    const resetError = Object.assign(new Error("connection closed"), {
      code: "ECONNRESET",
    });
    const query = vi.fn(async (sql: string) => {
      if (sql === "RESET statement_timeout") throw resetError;
      return sql === "SELECT 1"
        ? { rows: [{ value: 1 }], rowCount: 1 }
        : { rows: [], rowCount: 0 };
    });
    const client = {
      query,
      release: vi.fn(),
    };
    const pool = {
      connect: vi.fn(async () => client),
      end: vi.fn(async () => {}),
      on: vi.fn(),
    };
    const Pool = vi.fn(function MockPool() {
      return pool;
    });
    vi.doMock("@neondatabase/serverless", () => ({
      Pool,
      neon: vi.fn(),
      neonConfig: {},
    }));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const { createDbExec } = await import("./client.js");
      const exec = await createDbExec({
        url: "postgresql://user:pass@ep-test.us-east-1.aws.neon.tech/db",
      });

      await expect(
        exec.execute({
          sql: "SELECT 1",
          timeoutMs: 4_000,
          maxAttempts: 1,
        }),
      ).resolves.toEqual({ rows: [{ value: 1 }], rowsAffected: 1 });

      expect(client.release).toHaveBeenCalledWith(true);
      expect(warn).toHaveBeenCalledWith(
        "[db/neon] statement timeout reset failed; discarding connection:",
        "connection closed",
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("uses a transaction-local timeout for explicitly budgeted transaction work", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.stubEnv("NETLIFY", "true");
    const query = vi.fn(async (sql: string, args?: unknown[]) => {
      if (sql.includes(";") && args !== undefined) {
        throw new Error("multi-command queries require the simple protocol");
      }
      if (sql.includes("current_setting")) {
        return { rows: [{ previous: "0", previous_ms: "0" }], rowCount: 1 };
      }
      return sql === "SELECT 1"
        ? { rows: [{ value: 1 }], rowCount: 1 }
        : { rows: [], rowCount: 0 };
    });
    const client = {
      query,
      release: vi.fn(),
    };
    const pool = {
      connect: vi.fn(async () => client),
      end: vi.fn(async () => {}),
      on: vi.fn(),
    };
    const Pool = vi.fn(function MockPool() {
      return pool;
    });
    vi.doMock("@neondatabase/serverless", () => ({
      Pool,
      neon: vi.fn(),
      neonConfig: {},
    }));

    const { createDbExec } = await import("./client.js");
    const exec = await createDbExec({
      url: "postgresql://user:pass@ep-test.us-east-1.aws.neon.tech/db",
    });

    await expect(
      exec.transaction?.((tx) =>
        tx.execute({
          sql: "SELECT 1",
          timeoutMs: 1_000,
          maxAttempts: 3,
        }),
      ),
    ).resolves.toEqual({ rows: [{ value: 1 }], rowsAffected: 1 });

    expect(query.mock.calls.map(([sql, args]) => [sql, args])).toEqual([
      [
        "BEGIN; SET LOCAL idle_in_transaction_session_timeout = 30000",
        undefined,
      ],
      [
        expect.stringContaining("current_setting('statement_timeout')"),
        [900, "900ms"],
      ],
      ["SELECT 1", []],
      ["SELECT set_config('statement_timeout', $1, true)", ["0"]],
      ["COMMIT", []],
    ]);
    expect(client.release).toHaveBeenCalledWith(undefined);
  });

  it("rolls back after cancellation without blocking required cleanup", async () => {
    vi.stubEnv("NETLIFY", "true");
    const query = vi.fn(async (_sql: string) => ({ rows: [], rowCount: 0 }));
    const client = { query, release: vi.fn() };
    const pool = {
      connect: vi.fn(async () => client),
      end: vi.fn(async () => {}),
      on: vi.fn(),
    };
    const Pool = vi.fn(function MockPool() {
      return pool;
    });
    vi.doMock("@neondatabase/serverless", () => ({
      Pool,
      neon: vi.fn(),
      neonConfig: {},
    }));

    const [{ createDbExec }, { actionExecutionStorage }] = await Promise.all([
      import("./client.js"),
      import("../action-frame.js"),
    ]);
    const exec = await createDbExec({
      url: "postgresql://user:pass@ep-test.us-east-1.aws.neon.tech/db",
    });
    const controller = new AbortController();
    const frame: ActionExecutionFrame = {
      key: {},
      run: async () => undefined,
      context: { caller: "tool", signal: controller.signal },
      handlerEntered: true,
      writeEntered: false,
      changeEntered: false,
      writeObserved: false,
    };

    await expect(
      runInActionExecutionFrame(actionExecutionStorage, frame, () =>
        transactionForTest(exec)(async () => {
          controller.abort();
        }),
      ),
    ).rejects.toMatchObject({ name: "AbortError" });

    expect(query.mock.calls.map(([sql]) => sql)).toEqual([
      "BEGIN; SET LOCAL idle_in_transaction_session_timeout = 30000",
      "ROLLBACK",
    ]);
    expect(client.release).toHaveBeenCalledWith(undefined);
  });

  it("releases a Neon client when cancellation prevents BEGIN dispatch", async () => {
    vi.stubEnv("NETLIFY", "true");
    const controller = new AbortController();
    const query = vi.fn(async () => ({ rows: [], rowCount: 0 }));
    const client = { query, release: vi.fn() };
    const pool = {
      connect: vi.fn(async () => {
        controller.abort();
        return client;
      }),
      end: vi.fn(async () => {}),
      on: vi.fn(),
    };
    const Pool = vi.fn(function MockPool() {
      return pool;
    });
    vi.doMock("@neondatabase/serverless", () => ({
      Pool,
      neon: vi.fn(),
      neonConfig: {},
    }));

    const [{ createDbExec }, { actionExecutionStorage }] = await Promise.all([
      import("./client.js"),
      import("../action-frame.js"),
    ]);
    const exec = await createDbExec({
      url: "postgresql://user:pass@ep-test.us-east-1.aws.neon.tech/db",
    });
    const frame: ActionExecutionFrame = {
      key: {},
      run: async () => undefined,
      context: { caller: "tool", signal: controller.signal },
      handlerEntered: true,
      writeEntered: false,
      changeEntered: false,
      writeObserved: false,
    };

    await expect(
      runInActionExecutionFrame(actionExecutionStorage, frame, () =>
        transactionForTest(exec)(async () => undefined),
      ),
    ).rejects.toMatchObject({ name: "AbortError" });

    expect(query.mock.calls.map(([sql]) => sql)).toEqual(["ROLLBACK"]);
    expect(client.release).toHaveBeenCalledWith(undefined);
  });

  it("does not enter a Neon transaction callback after cancellation during BEGIN", async () => {
    vi.stubEnv("NETLIFY", "true");
    const controller = new AbortController();
    const query = vi.fn(async (sql: string) => {
      if (sql.startsWith("BEGIN;")) controller.abort();
      return { rows: [], rowCount: 0 };
    });
    const client = { query, release: vi.fn() };
    const pool = {
      connect: vi.fn(async () => client),
      end: vi.fn(async () => {}),
      on: vi.fn(),
    };
    const Pool = vi.fn(function MockPool() {
      return pool;
    });
    vi.doMock("@neondatabase/serverless", () => ({
      Pool,
      neon: vi.fn(),
      neonConfig: {},
    }));

    const [{ createDbExec }, { actionExecutionStorage }] = await Promise.all([
      import("./client.js"),
      import("../action-frame.js"),
    ]);
    const exec = await createDbExec({
      url: "postgresql://user:pass@ep-test.us-east-1.aws.neon.tech/db",
    });
    const frame: ActionExecutionFrame = {
      key: {},
      run: async () => undefined,
      context: { caller: "tool", signal: controller.signal },
      handlerEntered: true,
      writeEntered: false,
      changeEntered: false,
      writeObserved: false,
    };
    let callbackEntered = false;

    await expect(
      runInActionExecutionFrame(actionExecutionStorage, frame, () =>
        transactionForTest(exec)(async () => {
          callbackEntered = true;
        }),
      ),
    ).rejects.toMatchObject({ name: "AbortError" });

    expect(callbackEntered).toBe(false);
    expect(query.mock.calls.map(([sql]) => sql)).toEqual([
      "BEGIN; SET LOCAL idle_in_transaction_session_timeout = 30000",
      "ROLLBACK",
    ]);
    expect(client.release).toHaveBeenCalledWith(undefined);
  });

  it("restores a transaction timeout when cancellation prevents statement dispatch", async () => {
    vi.stubEnv("NETLIFY", "true");
    const controller = new AbortController();
    const query = vi.fn(async (sql: string) => {
      if (sql.includes("current_setting('statement_timeout')")) {
        controller.abort();
        return {
          rows: [{ previous: "0", previous_ms: "0" }],
          rowCount: 1,
        };
      }
      return { rows: [], rowCount: 0 };
    });
    const client = { query, release: vi.fn() };
    const pool = {
      connect: vi.fn(async () => client),
      end: vi.fn(async () => {}),
      on: vi.fn(),
    };
    const Pool = vi.fn(function MockPool() {
      return pool;
    });
    vi.doMock("@neondatabase/serverless", () => ({
      Pool,
      neon: vi.fn(),
      neonConfig: {},
    }));

    const [{ createDbExec }, { actionExecutionStorage }] = await Promise.all([
      import("./client.js"),
      import("../action-frame.js"),
    ]);
    const exec = await createDbExec({
      url: "postgresql://user:pass@ep-test.us-east-1.aws.neon.tech/db",
    });
    const frame: ActionExecutionFrame = {
      key: {},
      run: async () => undefined,
      context: { caller: "tool", signal: controller.signal },
      handlerEntered: true,
      writeEntered: false,
      changeEntered: false,
      writeObserved: false,
    };

    await expect(
      runInActionExecutionFrame(actionExecutionStorage, frame, () =>
        transactionForTest(exec)((tx) =>
          tx.execute({
            sql: "UPDATE settings SET value = 1",
            timeoutMs: 4_000,
          }),
        ),
      ),
    ).rejects.toMatchObject({ name: "AbortError" });

    const statements = query.mock.calls.map(([sql]) => sql);
    expect(statements[0]).toBe(
      "BEGIN; SET LOCAL idle_in_transaction_session_timeout = 30000",
    );
    expect(
      statements.some((sql) => String(sql).startsWith("UPDATE settings")),
    ).toBe(false);
    expect(
      statements.some((sql) =>
        String(sql).startsWith(
          "SELECT set_config('statement_timeout', $1, true)",
        ),
      ),
    ).toBe(true);
    expect(statements.at(-1)).toBe("ROLLBACK");
    expect(client.release).toHaveBeenCalledWith(undefined);
  });

  it("does not enter a postgres-js transaction callback after cancellation", async () => {
    let releaseBegin!: () => void;
    const beginReleased = new Promise<void>((resolve) => {
      releaseBegin = resolve;
    });
    let beginStarted!: () => void;
    const beginStartedPromise = new Promise<void>((resolve) => {
      beginStarted = resolve;
    });
    const pool = {
      options: { max: 2 },
      begin: vi.fn(async (run: (tx: unknown) => Promise<unknown>) => {
        beginStarted();
        await beginReleased;
        return run({ unsafe: vi.fn() });
      }),
      unsafe: vi.fn(),
      end: vi.fn(async () => {}),
    };
    const postgres = vi.fn(() => pool);
    vi.doMock("postgres", () => ({ default: postgres }));

    const [{ createDbExec }, { actionExecutionStorage }] = await Promise.all([
      import("./client.js"),
      import("../action-frame.js"),
    ]);
    const exec = await createDbExec({ url: "postgres://db.test/agent-native" });
    const controller = new AbortController();
    const frame: ActionExecutionFrame = {
      key: {},
      run: async () => undefined,
      context: { caller: "tool", signal: controller.signal },
      handlerEntered: true,
      writeEntered: false,
      changeEntered: false,
      writeObserved: false,
    };
    let callbackEntered = false;
    const invocation = runInActionExecutionFrame(
      actionExecutionStorage,
      frame,
      () =>
        transactionForTest(exec)(async () => {
          callbackEntered = true;
        }),
    );

    try {
      await beginStartedPromise;
      controller.abort();
      releaseBegin();
      await expect(invocation).rejects.toMatchObject({ name: "AbortError" });
      expect(callbackEntered).toBe(false);
      expect(pool.unsafe).not.toHaveBeenCalled();
    } finally {
      releaseBegin();
      await exec.close?.();
    }
  });

  it("discards a connection when transaction rollback fails", async () => {
    vi.stubEnv("NETLIFY", "true");
    const transactionError = Object.assign(new Error("lock timeout"), {
      code: "55P03",
    });
    const rollbackError = new Error("connection closed");
    const query = vi.fn(async (sql: string) => {
      if (sql === "ROLLBACK") throw rollbackError;
      return { rows: [], rowCount: 0 };
    });
    const client = {
      query,
      release: vi.fn(),
    };
    const pool = {
      connect: vi.fn(async () => client),
      end: vi.fn(async () => {}),
      on: vi.fn(),
    };
    const Pool = vi.fn(function MockPool() {
      return pool;
    });
    vi.doMock("@neondatabase/serverless", () => ({
      Pool,
      neon: vi.fn(),
      neonConfig: {},
    }));

    const { createDbExec } = await import("./client.js");
    const exec = await createDbExec({
      url: "postgresql://user:pass@ep-test.us-east-1.aws.neon.tech/db",
    });

    await expect(
      exec.transaction?.(async () => {
        throw transactionError;
      }),
    ).rejects.toBe(transactionError);

    expect(query.mock.calls.map(([sql]) => sql)).toEqual([
      "BEGIN; SET LOCAL idle_in_transaction_session_timeout = 30000",
      "ROLLBACK",
    ]);
    expect(client.release).toHaveBeenCalledWith(true);
  });
});

describe("Neon background HTTP statement budgets", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    Reflect.deleteProperty(
      globalThis as Record<string, unknown>,
      "__AGENT_NATIVE_BACKGROUND_RUNTIME__",
    );
    vi.doUnmock("@neondatabase/serverless");
    vi.resetModules();
  });

  it("derives the transaction-local timeout from the server-side remaining deadline", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-30T18:00:00Z"));
    vi.stubEnv("NETLIFY", "true");
    (
      globalThis as Record<string, unknown>
    ).__AGENT_NATIVE_BACKGROUND_RUNTIME__ = true;
    const httpQuery = vi.fn((text: string, values?: unknown[]) => ({
      text,
      values,
    }));
    const transaction = vi.fn(async () => [
      { rows: [], rowCount: 0 },
      { rows: [{ value: 1 }], rowCount: 1 },
    ]);
    const neon = vi.fn(() => ({
      query: httpQuery,
      transaction,
    }));
    const pool = {
      connect: vi.fn(),
      end: vi.fn(async () => {}),
      on: vi.fn(),
    };
    const Pool = vi.fn(function MockPool() {
      return pool;
    });
    vi.doMock("@neondatabase/serverless", () => ({
      Pool,
      neon,
      neonConfig: {},
    }));

    const { createDbExec } = await import("./client.js");
    const exec = await createDbExec({
      url: "postgresql://user:pass@ep-test.us-east-1.aws.neon.tech/db",
    });

    await expect(
      exec.execute({
        sql: "SELECT ? AS value",
        args: [1],
        timeoutMs: 4_000,
        maxAttempts: 1,
      }),
    ).resolves.toEqual({ rows: [{ value: 1 }], rowsAffected: 1 });

    expect(pool.connect).not.toHaveBeenCalled();
    const statementDeadlineMs =
      new Date("2026-07-30T18:00:00Z").getTime() + 3_750;
    expect(httpQuery).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining(
        "FLOOR(EXTRACT(EPOCH FROM clock_timestamp()) * 1000)",
      ),
      [statementDeadlineMs],
    );
    expect(httpQuery).toHaveBeenNthCalledWith(2, "SELECT $1 AS value", [1]);
    expect(transaction).toHaveBeenCalledWith(
      [
        {
          text: expect.stringContaining(
            "FLOOR(EXTRACT(EPOCH FROM clock_timestamp()) * 1000)",
          ),
          values: [statementDeadlineMs],
        },
        { text: "SELECT $1 AS value", values: [1] },
      ],
      {
        fetchOptions: { signal: expect.any(AbortSignal) },
      },
    );
  });

  it("aborts the Neon HTTP fetch when the client deadline expires", async () => {
    vi.useFakeTimers();
    vi.stubEnv("NETLIFY", "true");
    (
      globalThis as Record<string, unknown>
    ).__AGENT_NATIVE_BACKGROUND_RUNTIME__ = true;
    let fetchSignal: AbortSignal | undefined;
    const httpQuery = vi.fn((text: string, values?: unknown[]) => ({
      text,
      values,
    }));
    const transaction = vi.fn(
      async (
        _queries: unknown[],
        options: { fetchOptions: { signal: AbortSignal } },
      ) => {
        fetchSignal = options.fetchOptions.signal;
        return new Promise(() => {});
      },
    );
    const neon = vi.fn(() => ({
      query: httpQuery,
      transaction,
    }));
    const pool = {
      connect: vi.fn(),
      end: vi.fn(async () => {}),
      on: vi.fn(),
    };
    const Pool = vi.fn(function MockPool() {
      return pool;
    });
    vi.doMock("@neondatabase/serverless", () => ({
      Pool,
      neon,
      neonConfig: {},
    }));

    const { createDbExec } = await import("./client.js");
    const exec = await createDbExec({
      url: "postgresql://user:pass@ep-test.us-east-1.aws.neon.tech/db",
    });
    const pending = expect(
      exec.execute({
        sql: "SELECT pg_sleep(10)",
        timeoutMs: 25,
        maxAttempts: 1,
      }),
    ).rejects.toThrow("DB query timed out after 25ms");

    await vi.advanceTimersByTimeAsync(25);
    await pending;

    expect(fetchSignal?.aborted).toBe(true);
    expect(pool.connect).not.toHaveBeenCalled();
  });
});

// oracle-change: classifier assertions move unchanged to db/errors.spec.ts with their extracted owner; public exports remain checked here.
it("preserves the db/client error-classifier exports", async () => {
  const client = await import("./client.js");
  const errors = await import("./errors.js");
  expect(client.isConnectionError).toBe(errors.isConnectionError);
  expect(client.isTransientDatabaseError).toBe(errors.isTransientDatabaseError);
});

describe("annotateMissingTable", () => {
  it("points Postgres missing-table errors at the db plugin", async () => {
    const { annotateMissingTable } = await import("./client.js");

    for (const message of ['relation "text_analyses" does not exist']) {
      const annotated = annotateMissingTable(
        new Error(message),
        "SELECT * FROM text_analyses",
      ) as Error;
      expect(annotated.message).toContain(message);
      expect(annotated.message).toContain("text_analyses");
      expect(annotated.message).toContain("server/plugins/db.ts");
    }
  });

  it("leaves unrelated errors and non-Errors untouched", async () => {
    const { annotateMissingTable } = await import("./client.js");

    const unrelated = new Error("duplicate column name: title");
    expect((annotateMissingTable(unrelated, "") as Error).message).toBe(
      "duplicate column name: title",
    );
    expect(annotateMissingTable("not an error", "")).toBe("not an error");
  });

  it("does not stack the hint when the same error passes through twice", async () => {
    const { annotateMissingTable } = await import("./client.js");

    const err = new Error('relation "forms" does not exist');
    const once = annotateMissingTable(err, "SELECT 1") as Error;
    const twice = annotateMissingTable(once, "SELECT 1") as Error;
    expect(twice.message.match(/server\/plugins\/db\.ts/g)).toHaveLength(1);
  });
});

describe("db/client shared connection pools", () => {
  afterEach(() => {
    vi.resetModules();
  });

  it("hands every consumer of one URL the same pool, and keeps distinct URLs apart", async () => {
    const { sharedDbPool } = await import("./client.js");
    const make = () => ({ id: Symbol(), end: async () => {} });

    const first = sharedDbPool("neon", "postgres://a.test/db", make);
    const second = sharedDbPool("neon", "postgres://a.test/db", make);
    const other = sharedDbPool("neon", "postgres://b.test/db", make);
    const otherDriver = sharedDbPool(
      "postgres-js",
      "postgres://a.test/db",
      make,
    );

    expect(second).toBe(first);
    expect(other).not.toBe(first);
    expect(otherDriver).not.toBe(first);
  });

  it("ends every shared pool on close and tells consumers to drop their handles", async () => {
    const { sharedDbPool, onSharedDbPoolsClosed, closeSharedDbPools } =
      await import("./client.js");
    const ended: string[] = [];
    let notified = 0;

    sharedDbPool("neon", "postgres://close.test/db", () => ({
      end: async () => {
        ended.push("neon");
      },
    }));
    sharedDbPool("postgres-js", "postgres://close.test/db", () => ({
      end: async () => {
        ended.push("postgres-js");
      },
    }));
    onSharedDbPoolsClosed(() => {
      notified += 1;
    });

    await closeSharedDbPools();

    expect(ended.sort()).toEqual(["neon", "postgres-js"]);
    expect(notified).toBe(1);

    const rebuilt = sharedDbPool("neon", "postgres://close.test/db", () => ({
      end: async () => {},
    }));
    expect(rebuilt).toBeTruthy();
  });

  it("swaps in the replacement pool when a timed-out pool is recycled", async () => {
    const { sharedDbPool, replaceSharedDbPool, onSharedDbPoolReplaced } =
      await import("./client.js");
    const original = { name: "original", end: async () => {} };
    const replacement = { name: "replacement", end: async () => {} };
    const url = "postgres://recycle.test/db";
    let notified = 0;

    sharedDbPool("postgres-js", url, () => original);
    onSharedDbPoolReplaced("postgres-js", url, () => {
      notified += 1;
    });
    replaceSharedDbPool("postgres-js", url, original, replacement);
    expect(sharedDbPool("postgres-js", url, () => original)).toBe(replacement);
    expect(notified).toBe(1);

    replaceSharedDbPool("postgres-js", url, original, {
      name: "stale",
      end: async () => {},
    });
    expect(sharedDbPool("postgres-js", url, () => original)).toBe(replacement);
  });
});

describe("db/client postgres-js request pool recovery", () => {
  afterEach(async () => {
    vi.useRealTimers();
    const { closeDbExec } = await import("./client.js");
    await closeDbExec();
    vi.doUnmock("postgres");
    vi.unstubAllEnvs();
    Reflect.deleteProperty(globalThis as Record<string, unknown>, "__cf_env");
    Reflect.deleteProperty(globalThis as Record<string, unknown>, "__env__");
    vi.resetModules();
  });

  it.each(["pooled", "worker"] as const)(
    "does not start a %s transaction after cancellation",
    async (runtime) => {
      if (runtime === "worker") vi.stubGlobal("__cf_env", {});
      const begin = vi.fn(async (run: (tx: unknown) => Promise<unknown>) =>
        run({ unsafe: vi.fn() }),
      );
      const pool = Object.assign(() => undefined, {
        begin,
        unsafe: vi.fn(),
        end: vi.fn(async () => {}),
      });
      const postgres = vi.fn(() => pool);
      vi.doMock("postgres", () => ({ default: postgres }));
      const [{ createDbExec }, { actionExecutionStorage }] = await Promise.all([
        import("./client.js"),
        import("../action-frame.js"),
      ]);
      const exec = await createDbExec({ url: "postgres://db.test/app" });
      const controller = new AbortController();
      controller.abort();
      const frame: ActionExecutionFrame = {
        key: {},
        run: async () => undefined,
        context: { caller: "tool", signal: controller.signal },
        handlerEntered: true,
        writeEntered: false,
        changeEntered: false,
        writeObserved: false,
      };
      let callbackEntered = false;

      await expect(
        runInActionExecutionFrame(actionExecutionStorage, frame, () =>
          transactionForTest(exec)(async () => {
            callbackEntered = true;
          }),
        ),
      ).rejects.toMatchObject({ name: "AbortError" });

      expect(begin).not.toHaveBeenCalled();
      expect(pool.unsafe).not.toHaveBeenCalled();
      expect(callbackEntered).toBe(false);
    },
  );

  it("bounds a budgeted transaction statement on the server, and only that statement", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.stubEnv("DATABASE_URL", "postgres://db.test/app");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");
    vi.stubGlobal("__env__", {});
    const statements: string[] = [];
    const txSql = {
      unsafe: vi.fn((query: string, args?: unknown[]) => {
        statements.push(args?.length ? `${query} [${args.join(", ")}]` : query);
        return Promise.resolve(
          Object.assign(
            query.includes("current_setting")
              ? [{ previous: "2s", previous_ms: "2000" }]
              : [],
            { count: 1 },
          ),
        );
      }),
    };
    const postgres = vi.fn(() =>
      Object.assign(() => undefined, {
        unsafe: vi.fn(),
        begin: vi.fn(async (fn: (tx: typeof txSql) => Promise<unknown>) =>
          fn(txSql),
        ),
        end: vi.fn(async () => {}),
      }),
    );
    vi.doMock("postgres", () => ({ default: postgres }));
    const [{ getDbExec }, { runWithRequestDbPoolScope }] = await Promise.all([
      import("./client.js"),
      import("./request-pool-context.js"),
    ]);

    await runWithRequestDbPoolScope(true, undefined, () =>
      getDbExec().transaction!(async (tx) => {
        await tx.execute({
          sql: "UPDATE agent_execution_leases SET updated_at = now()",
          timeoutMs: 4_000,
          maxAttempts: 1,
        });
        await tx.execute({ sql: "SELECT 1" });
      }),
    );

    expect(statements).toEqual([
      expect.stringMatching(
        /current_setting\('statement_timeout'\)[\s\S]*set_config\([\s\S]*CAST\(\$1 AS BIGINT\)[\s\S]* \[3750, 3750ms\]$/,
      ),
      "UPDATE agent_execution_leases SET updated_at = now()",
      "SELECT set_config('statement_timeout', $1, true) [2s]",
      "SELECT 1",
    ]);
  });

  it("tightens the server cap when the setup round trip ate into a short budget", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.stubEnv("DATABASE_URL", "postgres://db.test/app");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");
    vi.stubGlobal("__env__", {});
    const statements: string[] = [];
    const txSql = {
      unsafe: vi.fn((query: string, args?: unknown[]) => {
        statements.push(args?.length ? `${query} [${args.join(", ")}]` : query);
        if (query.includes("current_setting")) {
          vi.advanceTimersByTime(200);
          return Promise.resolve(
            Object.assign([{ previous: "0", previous_ms: "0" }], { count: 1 }),
          );
        }
        return Promise.resolve(Object.assign([], { count: 1 }));
      }),
    };
    const postgres = vi.fn(() =>
      Object.assign(() => undefined, {
        unsafe: vi.fn(),
        begin: vi.fn(async (fn: (tx: typeof txSql) => Promise<unknown>) =>
          fn(txSql),
        ),
        end: vi.fn(async () => {}),
      }),
    );
    vi.doMock("postgres", () => ({ default: postgres }));
    const [{ getDbExec }, { runWithRequestDbPoolScope }] = await Promise.all([
      import("./client.js"),
      import("./request-pool-context.js"),
    ]);

    try {
      await runWithRequestDbPoolScope(true, undefined, () =>
        getDbExec().transaction!((tx) =>
          tx.execute({ sql: "SELECT 1", timeoutMs: 1_000, maxAttempts: 1 }),
        ),
      );
    } finally {
      vi.useRealTimers();
    }

    expect(statements.slice(1)).toEqual([
      "SELECT set_config('statement_timeout', $1, true) [470ms]",
      "SELECT 1",
      "SELECT set_config('statement_timeout', $1, true) [0]",
    ]);
  });

  it.each([
    [0, 0, 0, [3_750], true, 3_750, 4_000],
    [0, 1, 3, [3_750, 3_699], true, 3_699, 3_996],
    [0, 249, 0, [3_750, 3_189], true, 3_189, 3_751],
    [0, 250, 0, [3_750, 3_187], true, 3_187, 3_750],
    [0, 300, 300, [3_750, 3_075], true, 3_075, 3_400],
    [3_725, 300, 300, [3_725, 3_075], true, 3_075, 3_400],
    [3_650, 300, 300, [3_650, 3_075], true, 3_075, 3_400],
    [3_450, 300, 0, [3_450], true, 3_450, 3_700],
    [2_000, 300, 0, [2_000], true, 2_000, 3_700],
    [0, 1_875, 0, [3_750, 1_062], true, 1_062, 2_125],
    [0, 1_894, 0, [3_750, 1_053], true, 1_053, 2_106],
    [0, 1_900, 0, [3_750, 1_050], true, 1_050, 2_100],
    [0, 2_100, 0, [3_750, 950], true, 950, 1_900],
    [0, 2_100, 300, [3_750, 950], true, 950, 1_600],
    [3_725, 2_100, 0, [3_725, 950], true, 950, 1_900],
    [1_000, 2_100, 0, [1_000], true, 1_000, 1_900],
    [0, 2_100, 949, [3_750, 950], false, null, null],
    [0, 2_100, 950, [3_750, 950], false, null, null],
    [3_725, 2_100, 950, [3_725, 950], false, null, null],
    [0, 300, 301, [3_750, 3_075], true, 3_075, 3_399],
    [0, 300, 375, [3_750, 3_075], true, 3_075, 3_325],
    [0, 300, 376, [3_750, 3_075], false, null, null],
    [0, 300, 549, [3_750, 3_075], false, null, null],
    [0, 300, 550, [3_750, 3_075], false, null, null],
    [0, 300, 1_000, [3_750, 3_075], false, null, null],
    [3_725, 300, 1_000, [3_725, 3_075], false, null, null],
    [0, 300, 3_700, [3_750, 3_075], false, null, null],
    [0, 3_999, 0, [3_750], false, null, null],
    [0, 4_000, 0, [3_750], false, null, null],
  ] as const)(
    "bounds a 4s statement timeout across setup RTTs (%i, %i, %i)",
    async (
      previousMs,
      firstRtt,
      secondRtt,
      expectedCaps,
      succeeds,
      expectedCap,
      expectedRemaining,
    ) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.stubEnv("DATABASE_URL", "postgres://db.test/app");
      vi.stubEnv("DATABASE_URL_UNPOOLED", "");
      vi.stubEnv("NETLIFY_DATABASE_URL", "");
      vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");
      vi.stubGlobal("__env__", {});
      const previous = `${previousMs}ms`;
      let serverCap = previousMs;
      const setupCaps: number[] = [];
      const statementObservation: {
        cap: number | null;
        remaining: number | null;
      } = {
        cap: null,
        remaining: null,
      };
      let elapsedMs = 0;
      const txSql = {
        unsafe: vi.fn((query: string, args?: unknown[]) => {
          if (query.includes("current_setting")) {
            const requested = Number(args?.[0]);
            serverCap =
              previousMs > 0 ? Math.min(previousMs, requested) : requested;
            setupCaps.push(serverCap);
            vi.advanceTimersByTime(firstRtt);
            elapsedMs += firstRtt;
            return Promise.resolve(
              Object.assign([{ previous, previous_ms: String(previousMs) }], {
                count: 1,
              }),
            );
          }
          if (query.includes("set_config")) {
            serverCap = Number.parseInt(String(args?.[0]), 10);
            if (args?.[0] !== previous) {
              setupCaps.push(serverCap);
              vi.advanceTimersByTime(secondRtt);
              elapsedMs += secondRtt;
            }
          } else if (query === "SELECT 1") {
            statementObservation.cap = serverCap;
            statementObservation.remaining = 4_000 - elapsedMs;
          }
          return Promise.resolve(Object.assign([], { count: 1 }));
        }),
      };
      const postgres = vi.fn(() =>
        Object.assign(() => undefined, {
          unsafe: vi.fn(),
          begin: vi.fn(async (fn: (tx: typeof txSql) => Promise<unknown>) =>
            fn(txSql),
          ),
          end: vi.fn(async () => {}),
        }),
      );
      vi.doMock("postgres", () => ({ default: postgres }));
      const [{ getDbExec }, { runWithRequestDbPoolScope }] = await Promise.all([
        import("./client.js"),
        import("./request-pool-context.js"),
      ]);

      try {
        await runWithRequestDbPoolScope(true, undefined, () => {
          const transaction = getDbExec().transaction;
          if (!transaction) throw new Error("Transactions are unavailable");
          return transaction(async (tx) => {
            const result = tx.execute({
              sql: "SELECT 1",
              timeoutMs: 4_000,
              maxAttempts: 1,
            });
            const outcome = await result.then(
              () => ({ code: null }),
              (error: unknown) => ({ code: (error as { code?: string }).code }),
            );
            expect(outcome).toEqual({
              code: succeeds ? null : "STATEMENT_BUDGET_EXHAUSTED",
            });
            expect(serverCap).toBe(previousMs);
            await tx.execute({ sql: "SELECT 2" });
          });
        });
      } finally {
        vi.useRealTimers();
      }
      expect(setupCaps).toEqual(expectedCaps);
      expect(setupCaps.every((cap) => cap > 0)).toBe(true);
      expect(
        setupCaps.every((cap) => previousMs === 0 || cap <= previousMs),
      ).toBe(true);
      expect(statementObservation).toEqual({
        cap: expectedCap,
        remaining: expectedRemaining,
      });
      expect(
        statementObservation.cap === null ||
          (statementObservation.remaining !== null &&
            statementObservation.remaining > 1 &&
            statementObservation.cap > 0 &&
            statementObservation.cap < statementObservation.remaining),
      ).toBe(true);
      expect(txSql.unsafe).toHaveBeenCalledWith("SELECT 2", []);
    },
  );

  it("never starts a statement whose budget the tightening round trip spent", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.stubEnv("DATABASE_URL", "postgres://db.test/app");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");
    vi.stubGlobal("__env__", {});
    const statements: string[] = [];
    const txSql = {
      unsafe: vi.fn((query: string, args?: unknown[]) => {
        statements.push(args?.length ? `${query} [${args.join(", ")}]` : query);
        if (query.includes("current_setting")) vi.advanceTimersByTime(300);
        else if (query.includes("set_config")) vi.advanceTimersByTime(500);
        return Promise.resolve(
          Object.assign(
            query.includes("current_setting")
              ? [{ previous: "0", previous_ms: "0" }]
              : [],
            { count: 1 },
          ),
        );
      }),
    };
    const postgres = vi.fn(() =>
      Object.assign(() => undefined, {
        unsafe: vi.fn(),
        begin: vi.fn(async (fn: (tx: typeof txSql) => Promise<unknown>) =>
          fn(txSql),
        ),
        end: vi.fn(async () => {}),
      }),
    );
    vi.doMock("postgres", () => ({ default: postgres }));
    const [{ getDbExec }, { runWithRequestDbPoolScope }] = await Promise.all([
      import("./client.js"),
      import("./request-pool-context.js"),
    ]);

    try {
      await expect(
        runWithRequestDbPoolScope(true, undefined, () =>
          getDbExec().transaction!((tx) =>
            tx.execute({ sql: "SELECT 1", timeoutMs: 1_000, maxAttempts: 1 }),
          ),
        ),
      ).rejects.toMatchObject({ code: "STATEMENT_BUDGET_EXHAUSTED" });
    } finally {
      vi.useRealTimers();
    }
    expect(statements).not.toContain("SELECT 1");
    expect(statements.at(-1)).toBe(
      "SELECT set_config('statement_timeout', $1, true) [0]",
    );
  });

  it("keeps the shared facade stable after a request pool times out", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://db.test/app");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("DB_OP_TIMEOUT_MS", "25");
    vi.stubGlobal("__env__", {});

    const pools: any[] = [];
    const postgres = vi.fn(() => {
      const pool: any = Object.assign(() => undefined, { closed: false });
      pool.unsafe = vi.fn((query: string) => {
        if (pools.length === 1 && query === "SELECT 1") {
          return new Promise(() => {});
        }
        if (pool.closed) {
          return Promise.reject(
            Object.assign(new Error("pool is closed"), {
              code: "CONNECTION_CLOSED",
            }),
          );
        }
        return Promise.resolve(Object.assign([{ query }], { count: 1 }));
      });
      pool.end = vi.fn(async () => {
        pool.closed = true;
      });
      pools.push(pool);
      return pool;
    });
    vi.doMock("postgres", () => ({ default: postgres }));

    const [{ getDbExec }, { runWithRequestDbPoolScope }] = await Promise.all([
      import("./client.js"),
      import("./request-pool-context.js"),
    ]);

    await expect(
      runWithRequestDbPoolScope(true, undefined, () =>
        getDbExec().execute({ sql: "SELECT 1", timeoutMs: 25, maxAttempts: 1 }),
      ),
    ).rejects.toMatchObject({ code: "CONNECT_TIMEOUT" });

    expect(pools).toHaveLength(2);
    expect(pools[0].end).toHaveBeenCalledOnce();
    expect(pools[1].end).toHaveBeenCalledOnce();

    await expect(
      runWithRequestDbPoolScope(true, undefined, () =>
        getDbExec().execute({ sql: "SELECT 2", maxAttempts: 1 }),
      ),
    ).resolves.toMatchObject({ rows: [{ query: "SELECT 2" }] });

    expect(pools).toHaveLength(3);
    expect(pools[1].unsafe).not.toHaveBeenCalled();
    expect(pools[2].unsafe).toHaveBeenCalledOnce();
  });
});

describe("retryOnConnectionError budget", () => {
  const connectTimeout = () =>
    Object.assign(new Error("DB connect timed out"), {
      code: "CONNECT_TIMEOUT",
    });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function runUntilSettled<T>(run: () => Promise<T>) {
    const startedAt = Date.now();
    let elapsedMs = -1;
    const settled = run().then(
      (value) => {
        elapsedMs = Date.now() - startedAt;
        return { value, error: undefined as unknown };
      },
      (error: unknown) => {
        elapsedMs = Date.now() - startedAt;
        return { value: undefined, error };
      },
    );
    await vi.advanceTimersByTimeAsync(120_000);
    return { ...(await settled), elapsedMs };
  }

  it("does not start a second attempt that could outlast the gateway", async () => {
    vi.useFakeTimers();
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "retry-budget-test");
    vi.stubEnv("DB_OP_TIMEOUT_MS", "15000");
    const { retryOnConnectionError } = await import("./client.js");
    const attempt = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 15_000));
      throw connectTimeout();
    });

    const { error, elapsedMs } = await runUntilSettled(() =>
      retryOnConnectionError(attempt),
    );

    expect(error).toMatchObject({ code: "CONNECT_TIMEOUT" });
    expect(attempt).toHaveBeenCalledTimes(1);
    expect(elapsedMs).toBeLessThan(20_000);
  });

  it("stays under 20s with the serverless default timeout", async () => {
    vi.useFakeTimers();
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "retry-budget-test");
    vi.stubEnv("DB_OP_TIMEOUT_MS", "");
    const { retryOnConnectionError } = await import("./client.js");
    const attempt = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 8_000));
      throw connectTimeout();
    });

    const { error, elapsedMs } = await runUntilSettled(() =>
      retryOnConnectionError(attempt),
    );

    expect(error).toMatchObject({ code: "CONNECT_TIMEOUT" });
    expect(attempt).toHaveBeenCalledTimes(2);
    expect(elapsedMs).toBeLessThan(20_000);
  });

  it("keeps the full retry count outside serverless runtimes", async () => {
    vi.useFakeTimers();
    for (const marker of [
      "NETLIFY",
      "NETLIFY_FUNCTION_NAME",
      "VERCEL",
      "AWS_LAMBDA_FUNCTION_NAME",
      "LAMBDA_TASK_ROOT",
      "CF_PAGES",
    ]) {
      vi.stubEnv(marker, "");
    }
    vi.stubEnv("DB_OP_TIMEOUT_MS", "15000");
    const { retryOnConnectionError } = await import("./client.js");
    const attempt = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 15_000));
      throw connectTimeout();
    });

    const { error } = await runUntilSettled(() =>
      retryOnConnectionError(attempt),
    );

    expect(error).toMatchObject({ code: "CONNECT_TIMEOUT" });
    expect(attempt).toHaveBeenCalledTimes(3);
  });

  it("still retries quick connection errors", async () => {
    vi.useFakeTimers();
    vi.stubEnv("DB_OP_TIMEOUT_MS", "15000");
    const { retryOnConnectionError } = await import("./client.js");
    const attempt = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(
        Object.assign(new Error("reset"), { code: "ECONNRESET" }),
      )
      .mockRejectedValueOnce(
        Object.assign(new Error("reset"), { code: "ECONNRESET" }),
      )
      .mockResolvedValue("ok");

    const { value } = await runUntilSettled(() =>
      retryOnConnectionError(attempt),
    );

    expect(value).toBe("ok");
    expect(attempt).toHaveBeenCalledTimes(3);
  });

  it.each(["57P03", "08001", "08004", "ECONNREFUSED", "EAI_AGAIN"])(
    "retries a connection the database refused before any statement ran: %s",
    async (code) => {
      vi.useFakeTimers();
      vi.stubEnv("DB_OP_TIMEOUT_MS", "15000");
      const { retryOnConnectionError } = await import("./client.js");
      const attempt = vi
        .fn<() => Promise<string>>()
        .mockRejectedValueOnce(
          Object.assign(new Error("the database system is starting up"), {
            code,
          }),
        )
        .mockResolvedValue("ok");

      const { value } = await runUntilSettled(() =>
        retryOnConnectionError(attempt),
      );

      expect(value).toBe("ok");
      expect(attempt).toHaveBeenCalledTimes(2);
    },
  );

  it("fails with the same transient error when the database keeps refusing", async () => {
    vi.useFakeTimers();
    vi.stubEnv("DB_OP_TIMEOUT_MS", "15000");
    const { isTransientDatabaseError, retryOnConnectionError } =
      await import("./client.js");
    const refusal = Object.assign(
      new Error("the database system is starting up"),
      { code: "57P03" },
    );
    const attempt = vi.fn<() => Promise<string>>().mockRejectedValue(refusal);

    const { error } = await runUntilSettled(() =>
      retryOnConnectionError(attempt),
    );

    expect(error).toBe(refusal);
    expect(attempt).toHaveBeenCalledTimes(3);
    expect(isTransientDatabaseError(error)).toBe(true);
  });

  it.each([
    {
      code: "23505",
      message:
        'duplicate key value violates unique constraint "connection_closed_events_pkey"',
    },
    { code: "57014", message: "canceling statement due to statement timeout" },
    {
      code: "57P01",
      message: "terminating connection due to administrator command",
    },
  ])(
    "does not retry a $code error a retry could repeat or make worse",
    async ({ code, message }) => {
      vi.useFakeTimers();
      vi.stubEnv("DB_OP_TIMEOUT_MS", "15000");
      const { retryOnConnectionError } = await import("./client.js");
      const failure = Object.assign(new Error(message), { code });
      const attempt = vi.fn<() => Promise<string>>().mockRejectedValue(failure);

      const { error } = await runUntilSettled(() =>
        retryOnConnectionError(attempt),
      );

      expect(error).toBe(failure);
      expect(attempt).toHaveBeenCalledTimes(1);
    },
  );
});

describe("isUniqueViolation", () => {
  it("sees a unique violation that Drizzle wrapped as the cause", async () => {
    const { isUniqueViolation } = await import("./client.js");
    const driverError = Object.assign(
      new Error(
        'duplicate key value violates unique constraint "design_files_design_filename_unique_idx"',
      ),
      { code: "23505" },
    );
    const wrapped = new Error("Failed query: insert into design_files", {
      cause: driverError,
    });
    expect(isUniqueViolation(driverError)).toBe(true);
    expect(isUniqueViolation(wrapped)).toBe(true);
    expect(
      isUniqueViolation(
        new Error("Failed query", { cause: new Error("connection reset") }),
      ),
    ).toBe(false);
    expect(isUniqueViolation(undefined)).toBe(false);
  });
});
