import { EventEmitter } from "node:events";

import { AGENT_NATIVE_SUBMISSION_DEADLINES_CAPABILITY_ID } from "@agent-native/agentkit/protocol";
import { PGlite } from "@electric-sql/pglite";
import { createApp } from "h3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const lifecycle = vi.hoisted(() => ({
  bootstrap: Promise.resolve(),
  initPromises: [] as Promise<void>[],
  gatedPaths: [] as string[][],
  probes: [] as Promise<unknown>[],
  reap: vi.fn<() => Promise<unknown>>(),
  settingsEmitter: null as EventEmitter | null,
}));

vi.mock("./framework-request-handler.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./framework-request-handler.js")>();
  return {
    ...actual,
    awaitBootstrap: () => lifecycle.bootstrap,
    getH3App: (nitroApp: TestNitroApp) =>
      nitroApp.gate ? actual.getH3App(nitroApp.gate) : nitroApp.h3App,
    markDefaultPluginProvided: vi.fn(),
    trackPluginInit: (
      nitroApp: TestNitroApp,
      promise: Promise<void>,
      options?: { paths?: string[] },
    ) => {
      lifecycle.initPromises.push(promise);
      lifecycle.gatedPaths.push(options?.paths ?? []);
      if (nitroApp.gate) {
        actual.trackPluginInit(nitroApp.gate, promise, options);
      }
    },
  };
});

vi.mock("../deploy/route-discovery.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../deploy/route-discovery.js")>();
  return { ...actual, getMissingDefaultPlugins: vi.fn(async () => []) };
});

vi.mock("./auth.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./auth.js")>();
  return { ...actual, getSession: vi.fn(async () => null) };
});

vi.mock("../settings/store.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../settings/store.js")>();
  return {
    ...actual,
    deleteSetting: vi.fn(async () => false),
    getSetting: vi.fn(async () => null),
    getSettingsEmitter: () => lifecycle.settingsEmitter,
    putSetting: vi.fn(async () => {}),
  };
});

vi.mock("../agent/run-store.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../agent/run-store.js")>();
  return {
    ...actual,
    listUnclaimedBackgroundRunRows: vi.fn(async () => []),
    reapAllStaleRuns: () => lifecycle.reap(),
  };
});

vi.mock("../mcp-client/index.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../mcp-client/index.js")>();
  return {
    ...actual,
    buildMergedConfig: vi.fn(async () => null),
    startMcpConfigRefresh: () => {
      const markDirty = () => {};
      const emitter = lifecycle.settingsEmitter!;
      emitter.on("settings", markDirty);
      const timer = setInterval(() => {}, 5_000);
      return () => {
        clearInterval(timer);
        emitter.off("settings", markDirty);
      };
    },
  };
});

vi.mock("../jobs/scheduler.js", () => ({
  processRecurringJobs: vi.fn(async () => {}),
}));

vi.mock("../triggers/dispatcher.js", () => ({
  initTriggerDispatcher: vi.fn(async () => {}),
}));

vi.mock("../chat-threads/migrations.js", () => ({
  runChatThreadDataMigrations: vi.fn(async () => {}),
}));

vi.mock("./social-og-image.js", () => ({
  createAgentNativeOgImageHandler: () => () => new Response(),
}));

import { RECURRING_JOBS_SWEEP_PATH } from "../jobs/scheduler-dispatch.js";
import { createAgentChatPlugin as createRootAgentChatPlugin } from "../root-server-compat.js";
import { createAgentChatPlugin } from "./agent-chat-plugin.js";

interface TestNitroApp {
  h3App: ReturnType<typeof createApp>;
  /** When set, routes and startup waits go through the real readiness gate. */
  gate?: { h3: ReturnType<typeof createApp> };
}

interface TestHooks {
  hook(name: string, callback: () => void | Promise<void>): void;
  callHook(name: string): Promise<void>;
}

const openedApps: Array<{ hooks: TestHooks }> = [];

function createTestHooks(): TestHooks {
  const callbacks = new Map<string, Array<() => void | Promise<void>>>();
  return {
    hook(name, callback) {
      const registered = callbacks.get(name) ?? [];
      registered.push(callback);
      callbacks.set(name, registered);
    },
    async callHook(name) {
      await Promise.all(
        (callbacks.get(name) ?? []).map((callback) => callback()),
      );
    },
  };
}

function startGeneration() {
  const hooks = createTestHooks();
  const nitroApp = { h3App: createApp(), hooks };
  const plugin = createAgentChatPlugin({
    actions: () => ({}),
    a2aAgentDelegation: false,
    frameworkTools: "minimal",
    leanPrompt: true,
    mcp: { enabled: false },
  });
  plugin(nitroApp);
  openedApps.push(nitroApp);
  const initPromise = lifecycle.initPromises.at(-1);
  expect(initPromise).toBeDefined();
  return { initPromise: initPromise!, nitroApp };
}

async function initializeGeneration() {
  const generation = startGeneration();
  await generation.initPromise;
  return generation.nitroApp;
}

describe("agent chat plugin Nitro lifecycle", () => {
  let database: PGlite;
  let releaseTransactions: (() => void) | undefined;
  let transactionGate: Promise<void>;
  let pendingTransactions: number;
  let settledTransactions: number;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("AGENT_NATIVE_MCP_CONFIG_REFRESH_MS", "5000");
    lifecycle.bootstrap = Promise.resolve();
    lifecycle.initPromises.length = 0;
    lifecycle.gatedPaths.length = 0;
    lifecycle.probes.length = 0;
    lifecycle.settingsEmitter = new EventEmitter();
    database = new PGlite();
    pendingTransactions = 0;
    settledTransactions = 0;
    transactionGate = new Promise<void>((resolve) => {
      releaseTransactions = resolve;
    });
    lifecycle.reap.mockReset();
    lifecycle.reap.mockImplementation(() => {
      const probe = (async () => {
        pendingTransactions += 1;
        try {
          await database.transaction(async (tx) => {
            await transactionGate;
            await tx.query("SELECT 1 AS ok");
          });
        } finally {
          pendingTransactions -= 1;
          settledTransactions += 1;
        }
        return { scanned: 0, reaped: 0, failed: 0, truncated: false };
      })();
      lifecycle.probes.push(probe);
      return probe;
    });
  });

  afterEach(async () => {
    await Promise.all(openedApps.map((app) => app.hooks.callHook("close")));
    openedApps.length = 0;
    vi.clearAllTimers();
    releaseTransactions?.();
    await Promise.allSettled(lifecycle.probes);
    await database.close();
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  async function startFastSweep(): Promise<void> {
    await vi.advanceTimersByTimeAsync(10_000);
    await vi.waitFor(() => expect(lifecycle.reap).toHaveBeenCalled());
  }

  it("holds a scheduler's sweep request until initialization registers its handlers", async () => {
    await initializeGeneration();
    expect(lifecycle.gatedPaths.at(-1)).toContain(RECURRING_JOBS_SWEEP_PATH);
  });

  it.each([
    ["server", createAgentChatPlugin],
    ["root", createRootAgentChatPlugin],
  ])(
    "holds a WebMCP manifest request until the %s entry's agent chat has started",
    async (_entry, createPlugin) => {
      let releaseBootstrap!: () => void;
      lifecycle.bootstrap = new Promise<void>((resolve) => {
        releaseBootstrap = resolve;
      });
      const h3App = createApp();
      const nitroApp = {
        h3App,
        gate: { h3: h3App },
        hooks: createTestHooks(),
      };
      openedApps.push(nitroApp);
      void createPlugin({
        actions: () => ({
          "list-docs": {
            tool: {
              description: "List docs",
              parameters: { type: "object", properties: {} },
            },
            run: async () => "",
            http: false,
            requiresAuth: false,
            readOnly: true,
            publicAgent: { expose: true, readOnly: true, requiresAuth: false },
          },
        }),
        a2aAgentDelegation: false,
        frameworkTools: "minimal",
        leanPrompt: true,
        mcp: { enabled: false },
      })(nitroApp);

      let answered = false;
      const pending = Promise.resolve(
        h3App.fetch(
          new Request("http://example.test/_agent-native/webmcp/manifest"),
        ),
      ).then((response) => {
        answered = true;
        return response;
      });
      try {
        await vi.advanceTimersByTimeAsync(10);
        expect(answered).toBe(false);
      } finally {
        releaseBootstrap();
      }
      const response = await pending;
      expect(response.status).toBe(200);
      expect(await response.text()).toContain("list-docs");
    },
  );

  it("advertises server-enforced submission deadlines without caching", async () => {
    const nitroApp = await initializeGeneration();
    const response = await nitroApp.h3App.fetch(
      new Request("http://example.test/_agent-native/agent-chat/capabilities"),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({
      [AGENT_NATIVE_SUBMISSION_DEADLINES_CAPABILITY_ID]: true,
    });
  });

  it("keeps repeated init and close equivalent to one live generation", async () => {
    const fresh = await initializeGeneration();
    await startFastSweep();
    expect(pendingTransactions).toBe(1);
    expect(lifecycle.settingsEmitter!.listenerCount("settings")).toBe(0);

    releaseTransactions?.();
    await vi.waitFor(() => expect(settledTransactions).toBe(1));
    await fresh.hooks.callHook("close");
    await database.close();

    database = new PGlite();
    pendingTransactions = 0;
    settledTransactions = 0;
    transactionGate = new Promise<void>((resolve) => {
      releaseTransactions = resolve;
    });
    lifecycle.reap.mockClear();
    lifecycle.initPromises.length = 0;
    lifecycle.probes.length = 0;
    lifecycle.settingsEmitter = new EventEmitter();
    vi.clearAllTimers();

    for (let generation = 0; generation < 9; generation += 1) {
      const app = await initializeGeneration();
      await app.hooks.callHook("close");
    }
    const repeatedGeneration = await initializeGeneration();
    await startFastSweep();

    const repeatedLifecycle = {
      pendingTransactions,
      settingsListeners: lifecycle.settingsEmitter!.listenerCount("settings"),
    };

    releaseTransactions?.();
    await Promise.allSettled(lifecycle.probes);
    expect(settledTransactions).toBe(repeatedLifecycle.pendingTransactions);
    await expect(database.query("SELECT 1 AS ok")).resolves.toMatchObject({
      rows: [{ ok: 1 }],
    });

    expect(repeatedLifecycle).toEqual({
      pendingTransactions: 1,
      settingsListeners: 0,
    });
    await repeatedGeneration.hooks.callHook("close");
  });

  it("cleans resources registered after close races asynchronous initialization", async () => {
    let releaseBootstrap!: () => void;
    lifecycle.bootstrap = new Promise<void>((resolve) => {
      releaseBootstrap = resolve;
    });
    const generation = startGeneration();

    const close = generation.nitroApp.hooks.callHook("close");
    releaseBootstrap();
    await Promise.all([generation.initPromise, close]);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(lifecycle.reap).not.toHaveBeenCalled();
    expect(lifecycle.settingsEmitter!.listenerCount("settings")).toBe(0);
    await expect(database.query("SELECT 1 AS ok")).resolves.toMatchObject({
      rows: [{ ok: 1 }],
    });
  });
});
