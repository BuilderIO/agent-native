import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { build, createServer, resolveConfig } from "vite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { parseChangelog } from "../changelog/parse.js";
import { DEV_SERVER_RECOVERY_EXIT_CODE } from "../cli/process.js";
import { devActionDiscoveryFilePath } from "../server/dev-action-discovery.js";
import { signEmbedSessionToken } from "../server/embed-session.js";
import { getMissingCoreOptionalPeers } from "../shared/optional-peer-ssr.js";
import { readAgentNativeBuildConfigMarker } from "./agent-native-config-loader.js";
import {
  _debounceNitroFullReloadHotUpdate,
  _clientOptionalPeerStubPlugin,
  _devActionBridgeOrigin,
  _devActionBridgePlugin,
  _findCorePackageRoot,
  _getClientDedupe,
  _getDefaultOptimizeDeps,
  _devServerStartupBanner,
  _getReactRouterAliases,
  _installReactRouterVirtualInvalidationMirror,
  _mirrorReactRouterVirtualInvalidation,
  _nitroDevEnvironmentClosePlugin,
  _nitroModuleGraphSignature,
  _resolveNitroSsrServiceEntry,
  _nitroStartupGate,
  _nitroStartupRecovery,
  _persistent5xxRecovery,
  agentNative,
  agentNativeStateFsDeny,
  defaultViteWatchIgnored,
  defineConfig,
  isFrameworkDynamicDevPath,
  isFrameworkDevPath,
  stripMountedDevApiPath,
} from "./client.js";
import {
  callHookHandler,
  callPluginHook,
  hookIdFilter,
} from "./plugin-hook.test-helpers.js";

const mockWriteDevActionDiscoveryFile = vi.hoisted(() => vi.fn());
const mockHashDatabaseKey = vi.hoisted(() =>
  vi.fn((url: string) => `hash:${url}`),
);
const mockResolveEmbedSessionTokenForOrigin = vi.hoisted(() => vi.fn());

vi.mock("../server/dev-action-bridge.js", () => ({
  hashDatabaseKey: (...args: unknown[]) => mockHashDatabaseKey(...args),
  removeDevActionDiscoveryFile: vi.fn(),
  writeDevActionDiscoveryFile: (...args: unknown[]) =>
    mockWriteDevActionDiscoveryFile(...args),
}));

vi.mock("../server/embed-session.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../server/embed-session.js")>();
  return {
    ...actual,
    resolveEmbedSessionTokenForOrigin: (...args: unknown[]) =>
      mockResolveEmbedSessionTokenForOrigin(...args),
  };
});

function nitroStartupRecoveryMiddlewares(): unknown[] {
  const middlewares: unknown[] = [];
  const afterNitro = _nitroStartupRecovery().configureServer?.({
    config: { base: "/" },
    middlewares: {
      use: vi.fn((middleware: unknown) => middlewares.push(middleware)),
    },
  } as never);
  if (typeof afterNitro === "function") afterNitro();
  return middlewares;
}

/**
 * The repository root, found by walking up to `pnpm-workspace.yaml` rather
 * than a fixed number of levels, so a copy of Core such as the mutation
 * test's sandbox (`packages/core/.stryker-tmp/sandbox-*`) still finds
 * `templates/`.
 */
function repositoryRoot(): string {
  let directory = import.meta.dirname;
  while (!fs.existsSync(path.join(directory, "pnpm-workspace.yaml"))) {
    const parent = path.dirname(directory);
    if (parent === directory) throw new Error("no pnpm-workspace.yaml above");
    directory = parent;
  }
  return directory;
}

describe("Nitro dev server lifecycle", () => {
  // Without a Nitro environment, a restart or close the lifecycle plugin lets
  // through goes straight to Vite's own.
  function lifecycleServer() {
    const vite = {
      close: vi.fn(async () => {}),
      listen: vi.fn(async () => {}),
      restart: vi.fn(async () => {}),
    };
    const server = {
      ...vite,
      config: { inlineConfig: {}, logger: { warn: vi.fn(), error: vi.fn() } },
      environments: {},
    };
    _nitroDevEnvironmentClosePlugin().configureServer?.(server as never);
    return { server, vite };
  }

  it("restarts through Vite while the server is open", async () => {
    const { server, vite } = lifecycleServer();

    await server.restart();

    expect(vite.restart).toHaveBeenCalledOnce();
  });

  it("does not restart a server an explicit close is shutting down", async () => {
    const { server, vite } = lifecycleServer();

    const closing = server.close();
    await server.restart();
    await closing;

    expect(vite.restart).not.toHaveBeenCalled();
    expect(vite.close).toHaveBeenCalledOnce();
  });
});

describe("Nitro dev database lifecycle requests", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function nitroWorkerServer() {
    const pluginListeners = new Map<string, Set<(payload?: unknown) => void>>();
    const emit = (event: string, data?: unknown) => {
      for (const listener of [...(pluginListeners.get(event) ?? [])]) {
        listener(data);
      }
    };
    let workerListeners: Map<string, (data?: unknown) => void> | undefined;
    const held: Array<() => void> = [];
    const requests: Array<{
      event: string;
      requestId?: string;
      delivered: boolean;
    }> = [];
    const worker = {
      acknowledge: true,
      load() {
        const reply = (event: string) => (data?: unknown) => {
          const requestId =
            typeof data === "object" &&
            data !== null &&
            "requestId" in data &&
            typeof data.requestId === "string"
              ? data.requestId
              : undefined;
          if (requestId === undefined) return;
          const acknowledge = () =>
            queueMicrotask(() => emit(event, { requestId }));
          if (worker.acknowledge) acknowledge();
          else held.push(acknowledge);
        };
        workerListeners = new Map([
          [
            "agent-native:dev-database-close",
            reply("agent-native:dev-database-closed"),
          ],
          [
            "agent-native:dev-database-resume",
            reply("agent-native:dev-database-resumed"),
          ],
          [
            "agent-native:dev-database-ready-check",
            () => worker.announceReady(),
          ],
        ]);
        worker.announceReady();
      },
      announceReady() {
        queueMicrotask(() => emit("agent-native:dev-database-ready"));
      },
      releaseHeld() {
        for (const acknowledge of held.splice(0)) acknowledge();
      },
    };
    const hot = {
      on(event: string, listener: (payload?: unknown) => void) {
        const listeners = pluginListeners.get(event) ?? new Set();
        listeners.add(listener);
        pluginListeners.set(event, listeners);
      },
      off(event: string, listener: (payload?: unknown) => void) {
        pluginListeners.get(event)?.delete(listener);
      },
      send(payload: {
        type?: string;
        event: string;
        data?: { requestId?: string };
      }) {
        const listener =
          payload.type === "custom"
            ? workerListeners?.get(payload.event)
            : undefined;
        requests.push({
          event: payload.event,
          ...(payload.data?.requestId === undefined
            ? {}
            : { requestId: payload.data.requestId }),
          delivered: listener !== undefined,
        });
        listener?.(payload.data);
      },
    };
    const vite = {
      close: vi.fn(async () => {}),
      listen: vi.fn(async () => {}),
      restart: vi.fn(async () => {}),
    };
    const logger = { warn: vi.fn(), error: vi.fn() };
    const server = {
      ...vite,
      config: { inlineConfig: {}, logger },
      environments: {
        nitro: { devServer: { closed: false, ready: true }, hot },
      },
    };
    _nitroDevEnvironmentClosePlugin().configureServer?.(server as never);
    const closeRequests = () =>
      requests.filter(
        (request) => request.event === "agent-native:dev-database-close",
      );
    const pluginListenerCount = () =>
      [...pluginListeners.values()].reduce(
        (total, listeners) => total + listeners.size,
        0,
      );
    return {
      closeRequests,
      hot,
      logger,
      pluginListenerCount,
      requests,
      server,
      vite,
      worker,
    };
  }

  it("holds a restart's cleanup request until the new worker's listeners are ready", async () => {
    vi.useFakeTimers();
    const { closeRequests, logger, requests, server, vite, worker } =
      nitroWorkerServer();

    const restarting = server.restart();
    await vi.advanceTimersByTimeAsync(0);

    expect(requests).toEqual([
      { event: "agent-native:dev-database-ready-check", delivered: false },
    ]);
    expect(vite.restart).not.toHaveBeenCalled();

    worker.load();
    await restarting;

    expect(closeRequests()).toEqual([
      {
        event: "agent-native:dev-database-close",
        requestId: expect.any(String),
        delivered: true,
      },
    ]);
    expect(logger.warn).not.toHaveBeenCalled();
    expect(vite.restart).toHaveBeenCalledOnce();
  });

  it("gets a ready worker's acknowledgement to its first request", async () => {
    vi.useFakeTimers();
    const { logger, pluginListenerCount, requests, server, vite, worker } =
      nitroWorkerServer();
    worker.load();
    await vi.advanceTimersByTimeAsync(0);

    await server.close();

    expect(pluginListenerCount()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);

    expect(requests).toEqual([
      { event: "agent-native:dev-database-ready-check", delivered: true },
      {
        event: "agent-native:dev-database-close",
        requestId: expect.any(String),
        delivered: true,
      },
    ]);
    expect(logger.warn).not.toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
    expect(vite.close).toHaveBeenCalledOnce();
  });

  it("gives a worker that becomes ready late the full acknowledgement wait", async () => {
    vi.useFakeTimers();
    const { closeRequests, logger, server, vite, worker } = nitroWorkerServer();
    worker.acknowledge = false;

    const closing = server.close();
    await vi.advanceTimersByTimeAsync(4_000);
    worker.load();
    await vi.advanceTimersByTimeAsync(4_000);
    worker.releaseHeld();
    await closing;

    expect(closeRequests()).toHaveLength(1);
    expect(logger.warn).not.toHaveBeenCalled();
    expect(vite.close).toHaveBeenCalledOnce();
  });

  it("sends its request once when the worker reports ready again before acknowledging", async () => {
    vi.useFakeTimers();
    const { closeRequests, server, worker } = nitroWorkerServer();
    worker.load();
    await vi.advanceTimersByTimeAsync(0);
    worker.acknowledge = false;

    const closing = server.close();
    await vi.advanceTimersByTimeAsync(0);
    worker.announceReady();
    await vi.advanceTimersByTimeAsync(0);
    worker.releaseHeld();
    await closing;

    expect(closeRequests()).toHaveLength(1);
  });

  it("sends one request to a worker that becomes ready after an attempt timed out", async () => {
    vi.useFakeTimers();
    const { closeRequests, logger, server, worker } = nitroWorkerServer();

    const closing = server.close();
    await vi.advanceTimersByTimeAsync(5_000);
    worker.load();
    await closing;

    expect(logger.warn).toHaveBeenCalledOnce();
    expect(closeRequests()).toHaveLength(1);
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("gives up on a worker that never becomes ready after the bounded attempts", async () => {
    vi.useFakeTimers();
    const { closeRequests, logger, requests, server, vite } =
      nitroWorkerServer();

    const closing = server.close();
    await vi.advanceTimersByTimeAsync(15_000);
    await closing;

    expect(logger.warn.mock.calls.map(([message]) => message)).toEqual(
      Array.from({ length: 3 }, () =>
        expect.stringContaining(
          "did not report database cleanup listeners ready",
        ),
      ),
    );
    expect(logger.error).toHaveBeenCalledOnce();
    expect(logger.error.mock.calls[0]?.[0]).toContain(
      "not acknowledged after 3 attempts",
    );
    expect(requests).toHaveLength(3);
    expect(closeRequests()).toEqual([]);
    expect(vite.close).toHaveBeenCalledOnce();
  });

  it("gives up on a ready worker that never acknowledges, naming the missing acknowledgement", async () => {
    vi.useFakeTimers();
    const { closeRequests, logger, server, vite, worker } = nitroWorkerServer();
    worker.load();
    await vi.advanceTimersByTimeAsync(0);
    worker.acknowledge = false;

    const closing = server.close();
    await vi.advanceTimersByTimeAsync(15_000);
    await closing;

    expect(logger.warn.mock.calls.map(([message]) => message)).toEqual(
      Array.from({ length: 3 }, () =>
        expect.stringContaining("did not acknowledge database cleanup"),
      ),
    );
    expect(logger.error).toHaveBeenCalledOnce();
    const sent = closeRequests();
    expect(sent).toHaveLength(3);
    expect(new Set(sent.map((request) => request.requestId)).size).toBe(1);
    expect(vite.close).toHaveBeenCalledOnce();
  });

  it("reports a hot channel that cannot send without waiting for a timeout", async () => {
    vi.useFakeTimers();
    const { hot, logger, pluginListenerCount, server, vite } =
      nitroWorkerServer();
    hot.send = () => {
      throw new Error("worker channel closed");
    };

    const closing = server.close();
    await vi.advanceTimersByTimeAsync(0);

    expect(pluginListenerCount()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);

    expect(logger.warn).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledOnce();
    expect(logger.error.mock.calls[0]?.[0]).toContain("worker channel closed");
    await closing;
    expect(vite.close).toHaveBeenCalledOnce();
  });
});

describe("Nitro dev startup recovery", () => {
  it("requires a continuous 5xx streak before restarting after a long idle", () => {
    let time = 0;
    let middleware:
      | ((req: unknown, res: unknown, next: () => void) => void)
      | undefined;
    const exit = vi.fn();
    _persistent5xxRecovery({
      enabled: true,
      now: () => time,
      exit,
    }).configureServer?.({
      middlewares: {
        use: vi.fn((handler) => {
          middleware = handler;
        }),
      },
    } as never);

    const request = { headers: { accept: "text/html" }, method: "GET" };
    const next = vi.fn();
    const response = (statusCode: number) => {
      const res = Object.assign(new EventEmitter(), { statusCode });
      middleware?.(request, res, next);
      res.emit("finish");
    };

    response(200);
    time = 100_000;
    response(503);
    expect(exit).not.toHaveBeenCalled();

    time = 100_001;
    response(200);
    expect(exit).not.toHaveBeenCalled();

    time = 200_000;
    response(503);
    time = 275_000;
    response(503);
    expect(exit).not.toHaveBeenCalled();

    time = 275_001;
    response(503);
    expect(exit).toHaveBeenCalledWith(DEV_SERVER_RECOVERY_EXIT_CODE);
    expect(next).toHaveBeenCalledTimes(6);
  });

  it("finds the fetchable Nitro SSR wrapper before React Router's virtual build", () => {
    const rootDir = path.join(repositoryRoot(), "templates/chat");

    expect(_resolveNitroSsrServiceEntry(rootDir)).toBe(
      path.join(rootDir, "ssr-entry.ts"),
    );
    expect(
      _resolveNitroSsrServiceEntry(path.join(rootDir, "app")),
    ).toBeUndefined();
  });

  it("waits for Nitro's module graph to become stable", () => {
    const dependency = {
      id: "/app/server.ts",
      transformResult: null,
    };
    const entry = {
      id: "/node_modules/nitro/dist/runtime/internal/vite/dev-entry.mjs",
      transformResult: { code: "entry" },
    };
    const environment = {
      moduleGraph: {
        idToModuleMap: new Map([
          [entry.id, entry],
          [dependency.id, dependency],
        ]),
      },
    };

    expect(_nitroModuleGraphSignature(environment)).toBe("2:1:0");
    dependency.transformResult = { code: "server" };
    expect(_nitroModuleGraphSignature(environment)).toBe("2:2:0");

    let time = 0;
    let middleware:
      | ((req: unknown, res: unknown, next: () => void) => void)
      | undefined;
    _nitroStartupGate({ now: () => time, settleMs: 100 }).configureServer?.({
      environments: { nitro: environment },
      middlewares: {
        use: vi.fn((handler) => {
          middleware = handler;
        }),
      },
    } as never);
    const request = { headers: { accept: "text/html" }, method: "GET" };
    const firstResponse = {
      end: vi.fn(),
      setHeader: vi.fn(),
      statusCode: 200,
    };
    const next = vi.fn();

    middleware?.(request, firstResponse, next);
    expect(firstResponse.statusCode).toBe(503);
    expect(next).not.toHaveBeenCalled();

    time = 50;
    middleware?.(
      request,
      { end: vi.fn(), setHeader: vi.fn(), statusCode: 200 },
      next,
    );
    expect(next).not.toHaveBeenCalled();

    time = 150;
    middleware?.(
      request,
      { end: vi.fn(), setHeader: vi.fn(), statusCode: 200 },
      next,
    );
    expect(next).toHaveBeenCalledOnce();
  });

  it("settles readiness before the first document request", () => {
    vi.useFakeTimers();
    try {
      const entry = {
        id: "/node_modules/nitro/dist/runtime/internal/vite/dev-entry.mjs",
        transformResult: { code: "entry" },
      };
      const environment = {
        moduleGraph: { idToModuleMap: new Map([[entry.id, entry]]) },
      };
      let time = 0;
      let middleware:
        | ((req: unknown, res: unknown, next: () => void) => void)
        | undefined;
      _nitroStartupGate({ now: () => time, settleMs: 100 }).configureServer?.({
        environments: { nitro: environment },
        middlewares: {
          use: vi.fn((handler) => {
            middleware = handler;
          }),
        },
      } as never);

      time = 150;
      vi.advanceTimersByTime(100);

      const next = vi.fn();
      middleware?.(
        { headers: { accept: "text/html" }, method: "GET" },
        { end: vi.fn(), setHeader: vi.fn(), statusCode: 200 },
        next,
      );
      expect(next).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it("turns a transient document error into a quiet retry page", () => {
    const middleware = nitroStartupRecoveryMiddlewares()[2] as (
      error: unknown,
      req: unknown,
      res: unknown,
      next: (error?: unknown) => void,
    ) => void;

    const error = Object.assign(
      new Error('Vite environment "nitro" is unavailable'),
      { name: "NitroViteError", status: 503 },
    );
    const res = {
      end: vi.fn(),
      headersSent: false,
      setHeader: vi.fn(),
      statusCode: 200,
    };
    const next = vi.fn();
    middleware(
      error,
      { headers: { accept: "text/html" }, method: "GET" },
      res,
      next,
    );

    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(503);
    expect(res.setHeader).toHaveBeenCalledWith("retry-after", "1");
    const html = res.end.mock.calls[0]?.[0] as string;
    expect(html).toContain("Waiting for the dev server");
    expect(html).toContain("first boot can take a couple of minutes");
    expect(html).toContain("res.status !== 503");
    expect(html).toContain("fetch(location.href");
    expect(html).not.toContain("sessionStorage");
    expect(html).not.toContain("Refresh when it is ready");
    expect(html).not.toContain('http-equiv="refresh"');
  });

  it("preserves genuine Nitro errors and non-document requests", () => {
    const middleware = nitroStartupRecoveryMiddlewares()[2] as (
      error: unknown,
      req: unknown,
      res: unknown,
      next: (error?: unknown) => void,
    ) => void;

    const error = Object.assign(
      new Error('Vite environment "nitro" is unavailable'),
      { name: "NitroViteError", status: 503 },
    );
    const next = vi.fn();
    middleware(
      error,
      { headers: { accept: "application/json" }, method: "GET" },
      { headersSent: false },
      next,
    );
    expect(next).toHaveBeenCalledWith(error);

    const importError = new Error("broken import");
    middleware(
      importError,
      { headers: { accept: "text/html" }, method: "GET" },
      { headersSent: false },
      next,
    );
    expect(next).toHaveBeenLastCalledWith(importError);
  });

  it("logs framework errors and handles resets before disconnect flags update", () => {
    const [requestIdHandler, errorHandler] = nitroStartupRecoveryMiddlewares();
    const assignRequestId = requestIdHandler as (
      req: { url: string; method: string; agentNativeRequestId?: string },
      res: unknown,
      next: () => void,
    ) => void;
    const logError = errorHandler as (
      error: unknown,
      req: {
        url: string;
        method: string;
        agentNativeRequestId?: string;
        aborted?: boolean;
        destroyed?: boolean;
        socket?: { destroyed?: boolean };
      },
      res: { destroyed?: boolean; writableEnded?: boolean },
      next: (error?: unknown) => void,
    ) => void;
    const request = {
      url: "/_agent-native/application-state?keys=ignored",
      method: "GET",
      aborted: false,
      destroyed: false,
      socket: { destroyed: false },
    };
    const nextRequest = vi.fn();
    assignRequestId(request, {}, nextRequest);
    expect(request.agentNativeRequestId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(nextRequest).toHaveBeenCalledOnce();

    const error = new Error("escaped route failure");
    const nextError = vi.fn();
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      logError(error, request, {}, nextError);
      expect(errorLog).toHaveBeenCalledWith(
        expect.stringContaining(`request_id=${request.agentNativeRequestId}`),
        error,
      );
      expect(errorLog).toHaveBeenCalledWith(
        expect.stringContaining(
          "method=GET path=/_agent-native/application-state",
        ),
        error,
      );
      expect(nextError).toHaveBeenCalledWith(error);

      errorLog.mockClear();
      nextError.mockClear();
      const activeReset = Object.assign(new Error("write ECONNRESET"), {
        code: "ECONNRESET",
        syscall: "write",
      });
      logError(activeReset, request, {}, nextError);
      expect(errorLog).toHaveBeenCalledWith(
        expect.stringContaining("request_destroyed=false"),
        activeReset,
      );
      expect(nextError).toHaveBeenCalledWith(activeReset);

      errorLog.mockClear();
      nextError.mockClear();
      const upstreamReadReset = Object.assign(new Error("read ECONNRESET"), {
        code: "ECONNRESET",
        syscall: "read",
      });
      const waitingResponse = { destroyed: false, destroy: vi.fn() };
      logError(upstreamReadReset, request, waitingResponse, nextError);
      expect(errorLog).toHaveBeenCalledWith(
        expect.stringContaining("socket_destroyed=false"),
        upstreamReadReset,
      );
      expect(nextError).toHaveBeenCalledWith(upstreamReadReset);
      expect(waitingResponse.destroy).not.toHaveBeenCalled();

      errorLog.mockClear();
      nextError.mockClear();
      const resetClientRequest = { ...request, socket: { destroyed: true } };
      const orphanedResponse = { destroyed: false, destroy: vi.fn() };
      logError(
        upstreamReadReset,
        resetClientRequest,
        orphanedResponse,
        nextError,
      );
      expect(errorLog).not.toHaveBeenCalled();
      expect(nextError).not.toHaveBeenCalled();
      expect(orphanedResponse.destroy).toHaveBeenCalledOnce();

      errorLog.mockClear();
      nextError.mockClear();
      const abortedRequest = {
        ...request,
        aborted: true,
        destroyed: true,
        socket: { destroyed: true },
      };
      const reset = Object.assign(new Error("read ECONNRESET"), {
        code: "ECONNRESET",
      });
      logError(reset, abortedRequest, { destroyed: true }, nextError);
      expect(errorLog).not.toHaveBeenCalled();
      expect(nextError).not.toHaveBeenCalled();
    } finally {
      errorLog.mockRestore();
    }
  });

  it("registers the startup gate before Nitro and recovery after it", () => {
    const plugins = flatPlugins(defineConfig().plugins);
    const startupGateIndex = plugins.findIndex(
      (plugin) => plugin.name === "agent-native-nitro-startup-gate",
    );
    const recoveryIndex = plugins.findIndex(
      (plugin) => plugin.name === "agent-native-nitro-startup-recovery",
    );
    const nitroIndex = plugins.findIndex(
      (plugin) => plugin.name === "nitro:main",
    );

    expect(startupGateIndex).toBeGreaterThanOrEqual(0);
    expect(startupGateIndex).toBeLessThan(nitroIndex);
    expect(plugins[startupGateIndex]?.enforce).toBe("pre");
    expect(recoveryIndex).toBeGreaterThan(nitroIndex);
    expect(plugins[recoveryIndex]?.enforce).toBeUndefined();
    expect(plugins[nitroIndex]?.configureServer?.order).toBeUndefined();
  });
});

describe("client optional peer stubs", () => {
  it("stubs only absent optional client packages and throws typed errors on use", () => {
    const cwd = fs.mkdtempSync(
      path.join(os.tmpdir(), "core-vite-optional-peer-"),
    );
    try {
      fs.writeFileSync(
        path.join(cwd, "package.json"),
        JSON.stringify({ name: "external-app", dependencies: {} }),
      );
      const plugin = _clientOptionalPeerStubPlugin(cwd);
      const id = callPluginHook(plugin?.resolveId, undefined, "@rrweb/record");
      expect(id).toBe("\0agent-native-client-optional-peer-stub:@rrweb/record");
      expect(callPluginHook(plugin?.load, undefined, String(id))).toContain(
        'new OptionalPeerDependencyError("@rrweb/record")',
      );
      expect(
        callPluginHook(
          plugin?.load,
          undefined,
          "\0agent-native-client-optional-peer-stub:mermaid",
        ),
      ).toContain("export default mermaid;");
      expect(hookIdFilter(plugin?.resolveId).test("@rrweb/record/x")).toBe(
        true,
      );
      for (const other of ["react", "@rrweb/recorder", "./@rrweb/record"]) {
        expect(hookIdFilter(plugin?.resolveId).test(other), other).toBe(false);
        expect(callHookHandler(plugin?.resolveId, undefined, other)).toBe(null);
      }
      expect(hookIdFilter(plugin?.load).test("/app/root.tsx")).toBe(false);
      expect(callHookHandler(plugin?.load, undefined, "/app/root.tsx")).toBe(
        null,
      );

      fs.writeFileSync(
        path.join(cwd, "package.json"),
        JSON.stringify({
          name: "external-app",
          dependencies: { "@rrweb/record": "^2.1.0" },
        }),
      );
      const presentPlugin = _clientOptionalPeerStubPlugin(cwd);
      expect(
        callPluginHook(presentPlugin?.resolveId, undefined, "@rrweb/record"),
      ).toBe(null);

      fs.writeFileSync(
        path.join(cwd, "package.json"),
        JSON.stringify({
          name: "external-app",
          optionalDependencies: { "@rrweb/record": "^2.1.0" },
        }),
      );
      const optionalPlugin = _clientOptionalPeerStubPlugin(cwd);
      expect(
        callPluginHook(optionalPlugin?.resolveId, undefined, "@rrweb/record"),
      ).toBe(null);
    } finally {
      fs.rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("leaves linkedom/worker available to external Core consumers", async () => {
    const cwd = fs.mkdtempSync(
      path.join(os.tmpdir(), "core-vite-linkedom-consumer-"),
    );
    try {
      const corePackagePath = path.resolve(
        import.meta.dirname,
        "../../package.json",
      );
      const corePackage = JSON.parse(fs.readFileSync(corePackagePath, "utf-8"));
      expect(corePackage.dependencies?.linkedom).toBeTruthy();
      await expect(import("linkedom/worker")).resolves.toHaveProperty(
        "parseHTML",
      );

      fs.writeFileSync(
        path.join(cwd, "package.json"),
        JSON.stringify({
          name: "external-app",
          dependencies: { "@agent-native/core": "^0.0.0" },
        }),
      );
      const plugin = _clientOptionalPeerStubPlugin(cwd);
      expect(
        callPluginHook(plugin?.resolveId, undefined, "linkedom/worker"),
      ).toBe(null);
    } finally {
      fs.rmSync(cwd, { recursive: true, force: true });
    }
  });
});

const AGENTKIT_NESTED_PACKAGES = [
  "ajv",
  "lowlight",
  "highlight.js",
  "@assistant-ui/react",
  "assistant-stream",
  "secure-json-parse",
  "react-markdown",
  "void-elements",
  "unified",
  "extend",
  "hast-util-to-jsx-runtime",
  "style-to-js",
  "remark-parse",
  "mdast-util-from-markdown",
  "micromark",
  "debug",
  "recharts",
  "decimal.js-light",
  "eventemitter3",
  "react-is",
  "@tiptap/react",
  "use-sync-external-store",
  "tiptap-markdown",
  "markdown-it-task-lists",
];

function installStubPackages(root: string, names: readonly string[]): void {
  for (const name of names) {
    const dir = path.join(root, "node_modules", ...name.split("/"));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name }));
    if (name === "@agent-native/toolkit") {
      fs.writeFileSync(
        path.join(dir, "migration-manifest.json"),
        JSON.stringify({ sinceVersion: "0.198.0", moves: {} }),
      );
    }
  }
}

function findPlugin(name: string) {
  const plugins = (defineConfig().plugins ?? [])
    .flat()
    .filter(Boolean) as any[];
  const plugin = plugins.find((p) => p?.name === name);
  expect(plugin).toBeDefined();
  return plugin;
}

function flatPlugins(plugins: any[] | undefined): any[] {
  return (plugins ?? []).flat().filter(Boolean) as any[];
}

describe("dev action bridge origin", () => {
  beforeEach(() => {
    vi.stubEnv("DATABASE_URL", undefined);
    mockWriteDevActionDiscoveryFile.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // The recorded origin must BE the URL Vite prints: the browser cookie jar
  // keys on the exact host label, so a second derivation of the bind address
  // is how localhost vs 127.0.0.1 split-brain bugs happen.
  it("derives the origin from the printed Local URL, not from the bind address", () => {
    expect(
      _devActionBridgeOrigin({
        local: ["http://localhost:8082/"],
        network: [],
      }),
    ).toBe("http://localhost:8082");
  });

  it("preserves https and bracketed IPv6 from the printed URL", () => {
    expect(
      _devActionBridgeOrigin({
        local: ["https://localhost:8083/"],
        network: [],
      }),
    ).toBe("https://localhost:8083");
    expect(
      _devActionBridgeOrigin({ local: ["http://[::1]:8084/"], network: [] }),
    ).toBe("http://[::1]:8084");
  });

  it("has no origin when Vite printed none", () => {
    expect(_devActionBridgeOrigin(null)).toBeUndefined();
    expect(_devActionBridgeOrigin({ local: [], network: [] })).toBeUndefined();
  });

  function listeningHandlerFor(server: unknown): {
    configuredServer: any;
    listening: () => void;
  } {
    const listening: Array<() => void> = [];
    const configuredServer = {
      httpServer: {
        once: (event: string, handler: () => void) => {
          if (event === "listening") listening.push(handler);
        },
        address: () => ({ address: "::", port: 8082 }),
      },
      ...server,
    } as any;
    _devActionBridgePlugin().configureServer?.(configuredServer);
    expect(listening).toHaveLength(1);
    return { configuredServer, listening: listening[0]! };
  }

  it("records the printed origin in the discovery file when the server listens", () => {
    const server = {
      resolvedUrls: null as null | { local: string[]; network: string[] },
      config: { logger: { warn: vi.fn() } },
    };
    const { configuredServer, listening } = listeningHandlerFor(server);
    configuredServer.resolvedUrls = {
      local: ["http://localhost:8082/"],
      network: [],
    };
    listening();
    expect(mockWriteDevActionDiscoveryFile).toHaveBeenCalledWith(
      expect.any(String),
      "http://localhost:8082",
      "hash:pglite:./data/pglite",
    );
  });

  it("skips the discovery file loudly instead of guessing a label when nothing was printed", () => {
    const warn = vi.fn();
    listeningHandlerFor({
      resolvedUrls: null,
      config: { logger: { warn } },
    }).listening();
    expect(mockWriteDevActionDiscoveryFile).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe("design system theme plugin", () => {
  it("emits normalized build-time CSS from a virtual module", async () => {
    const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), "an-theme-app-"));
    fs.writeFileSync(path.join(appRoot, "package.json"), "{}");
    const toolkitRoot = path.join(repositoryRoot(), "packages/toolkit");
    const toolkitLink = path.join(
      appRoot,
      "node_modules/@agent-native/toolkit",
    );
    fs.mkdirSync(path.dirname(toolkitLink), { recursive: true });
    fs.symlinkSync(toolkitRoot, toolkitLink, "dir");

    const cwd = vi.spyOn(process, "cwd").mockReturnValue(appRoot);
    try {
      const plugins = flatPlugins(
        defineConfig({
          designSystemTheme: {
            colors: {
              light: {
                primary: "oklch(60% 0.2 250)",
                background: "white",
              },
              dark: { background: "#101010" },
            },
          },
        }).plugins,
      );
      const plugin = plugins.find(
        (candidate) => candidate.name === "agent-native-design-system-theme",
      );

      expect(plugin).toBeDefined();
      await plugin.configResolved?.({} as never);
      const resolved = await callPluginHook(
        plugin.resolveId,
        undefined,
        "virtual:agent-native-theme.css",
      );
      const css = await callPluginHook(
        plugin.load,
        undefined,
        String(resolved),
      );
      expect(css).toContain("--primary:");
      expect(css).toContain("--background: 0 0% 6.275%");
      for (const other of ["react", "virtual:agent-native-theme.css.map"]) {
        expect(hookIdFilter(plugin.resolveId).test(other), other).toBe(false);
        expect(callHookHandler(plugin.resolveId, undefined, other)).toBe(
          undefined,
        );
      }
      for (const other of ["virtual:agent-native-theme.css", "/app/a.css"]) {
        expect(hookIdFilter(plugin.load).test(other), other).toBe(false);
        expect(callHookHandler(plugin.load, undefined, other)).toBe(undefined);
      }
      expect(await plugin.transformIndexHtml()).toEqual([
        expect.objectContaining({
          tag: "style",
          children: css,
          injectTo: "head",
        }),
      ]);
    } finally {
      cwd.mockRestore();
      fs.rmSync(appRoot, { recursive: true, force: true });
    }
  });

  it("does not add theme CSS when a theme is not configured", () => {
    const plugins = flatPlugins(defineConfig().plugins);
    expect(
      plugins.some(
        (candidate) => candidate.name === "agent-native-design-system-theme",
      ),
    ).toBe(false);
  });
});

describe("dev server startup banner", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  interface FakeDevServer {
    root: string;
    base?: string;
    https?: boolean;
    configuredPort?: number;
    resolvedUrls?: { local: string[]; network: string[] } | null;
    address?: { address: string; port: number } | null;
  }

  function captureBannerLines(
    fake: FakeDevServer,
    afterConfigure?: (server: unknown) => void,
  ): string[] {
    const lines: string[] = [];
    const logSpy = vi
      .spyOn(console, "log")
      .mockImplementation((line) => lines.push(String(line)));
    try {
      const httpServer = new EventEmitter();
      (httpServer as any).address = () =>
        fake.address ?? { address: "127.0.0.1", port: 47131 };
      const server = {
        httpServer,
        config: {
          root: fake.root,
          base: fake.base ?? "/",
          server: { port: fake.configuredPort ?? 47131, https: fake.https },
        },
        resolvedUrls: fake.resolvedUrls ?? { local: [], network: [] },
      };
      _devServerStartupBanner().configureServer(server as any);
      afterConfigure?.(server);
      httpServer.emit("listening");
    } finally {
      logSpy.mockRestore();
    }
    return lines;
  }

  function withTempAppRoot(run: (appRoot: string) => void): void {
    const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), "dev-banner-"));
    fs.writeFileSync(
      path.join(appRoot, "package.json"),
      JSON.stringify({ name: "fixture-app" }),
    );
    try {
      run(appRoot);
    } finally {
      fs.rmSync(appRoot, { recursive: true, force: true });
    }
  }

  it("uses Vite's resolved URL verbatim, including https and base", () => {
    withTempAppRoot((appRoot) => {
      const lines = captureBannerLines({
        root: appRoot,
        resolvedUrls: { local: ["https://localhost:47131/docs/"], network: [] },
      });
      expect(lines).toEqual([
        `[agent-native] fixture-app listening on https://localhost:47131/docs/ (root: ${appRoot})`,
      ]);
    });
  });

  it("builds an https URL with bracketed IPv6 and base when resolvedUrls is empty", () => {
    withTempAppRoot((appRoot) => {
      const lines = captureBannerLines({
        root: appRoot,
        https: true,
        base: "/docs/",
        resolvedUrls: { local: [], network: [] },
        address: { address: "::1", port: 47131 },
      });
      expect(lines).toEqual([
        `[agent-native] fixture-app listening on https://[::1]:47131/docs/ (root: ${appRoot})`,
      ]);
    });
  });

  it("says so explicitly when the configured port lost the bind", () => {
    withTempAppRoot((appRoot) => {
      const lines = captureBannerLines({
        root: appRoot,
        configuredPort: 47131,
        resolvedUrls: { local: ["http://localhost:47132/"], network: [] },
        address: { address: "::1", port: 47132 },
      });
      expect(lines).toEqual([
        `[agent-native] fixture-app listening on http://localhost:47132/ (root: ${appRoot})`,
        "[agent-native] Port 47131 was in use; listening on 47132 instead — the URL above is the real one.",
      ]);
    });
  });

  it("stays quiet when the configured port won", () => {
    withTempAppRoot((appRoot) => {
      const lines = captureBannerLines({
        root: appRoot,
        configuredPort: 47131,
        resolvedUrls: { local: ["http://localhost:47131/"], network: [] },
      });
      expect(lines).toHaveLength(1);
    });
  });

  it("defers to the workspace gateway's own diagnostics", () => {
    withTempAppRoot((appRoot) => {
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      const lines = captureBannerLines({
        root: appRoot,
        resolvedUrls: { local: ["http://localhost:47131/"], network: [] },
      });
      expect(lines).toEqual([]);
    });
  });
  it("compares against the port configured before Vite rewrites it at listen", () => {
    withTempAppRoot((appRoot) => {
      const lines = captureBannerLines(
        {
          root: appRoot,
          configuredPort: 47131,
          resolvedUrls: { local: ["http://localhost:47132/"], network: [] },
          address: { address: "::1", port: 47132 },
        },
        (server) => {
          (
            server as { config: { server: { port: number } } }
          ).config.server.port = 47132;
        },
      );
      expect(lines[1]).toBe(
        "[agent-native] Port 47131 was in use; listening on 47132 instead — the URL above is the real one.",
      );
    });
  });
});

describe("dev server mounted path helpers", () => {
  const previousSecret = process.env.OAUTH_STATE_SECRET;

  beforeEach(() => {
    mockResolveEmbedSessionTokenForOrigin.mockReset();
  });

  afterEach(() => {
    if (previousSecret === undefined) {
      delete process.env.OAUTH_STATE_SECRET;
    } else {
      process.env.OAUTH_STATE_SECRET = previousSecret;
    }
  });

  it("strips mounted API paths including the /api index route", () => {
    expect(stripMountedDevApiPath("/docs/api/events", "/docs/")).toBe(
      "/api/events",
    );
    expect(stripMountedDevApiPath("/docs/api?ping=1", "/docs/")).toBe(
      "/api?ping=1",
    );
  });

  it("does not strip lookalike paths", () => {
    expect(stripMountedDevApiPath("/docs/apis/events", "/docs/")).toBe(
      "/docs/apis/events",
    );
    expect(stripMountedDevApiPath("/docs-extra/api/events", "/docs/")).toBe(
      "/docs-extra/api/events",
    );
  });

  it("recognizes framework paths with and without the mounted base", () => {
    expect(isFrameworkDevPath("/_agent-native/ping", "/docs/")).toBe(true);
    expect(isFrameworkDevPath("/docs/_agent-native/ping", "/docs/")).toBe(true);
    expect(isFrameworkDevPath("/docs/_agent-native", "/docs/")).toBe(true);
    expect(isFrameworkDevPath("/docs-extra/_agent-native/ping", "/docs/")).toBe(
      false,
    );
  });

  it("treats framework and well-known paths as dynamic for the dev forwarder", () => {
    expect(
      isFrameworkDynamicDevPath("/_agent-native/speculation-rules.json", "/"),
    ).toBe(true);
    expect(
      isFrameworkDynamicDevPath(
        "/docs/_agent-native/speculation-rules.json",
        "/docs/",
      ),
    ).toBe(true);
    expect(
      isFrameworkDynamicDevPath("/docs/.well-known/agent-card.json", "/docs/"),
    ).toBe(true);
    expect(isFrameworkDynamicDevPath("/assets/logo.png", "/")).toBe(false);
    expect(isFrameworkDynamicDevPath("/favicon.ico", "/")).toBe(false);
  });

  it("forces Nitro's dev classifier to treat framework assets as dynamic without changing API content negotiation", () => {
    const plugin = findPlugin("agent-native-framework-dev-dynamic-forwarder");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
    };
    plugin.configureServer(server as any);
    expect(typeof middleware).toBe("function");

    const request: any = {
      url: "/_agent-native/speculation-rules.json",
      headers: { accept: "application/json" },
    };
    const next = vi.fn();
    middleware?.(request, {}, next);
    expect(request.headers.accept).toBe("application/json");
    expect(request.headers["sec-fetch-dest"]).toBe("empty");
    expect(next).toHaveBeenCalledOnce();

    const assetRequest: any = {
      url: "/assets/logo.png",
      headers: { accept: "image/png" },
    };
    middleware?.(assetRequest, {}, vi.fn());
    expect(assetRequest.headers.accept).toBe("image/png");
  });

  it("normalizes the browser's real speculation-rules auto-fetch destination", () => {
    const plugin = findPlugin("agent-native-framework-dev-dynamic-forwarder");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
    };
    plugin.configureServer(server as any);

    const request: any = {
      url: "/_agent-native/speculation-rules.json",
      headers: {
        accept: "application/speculationrules+json",
        "sec-fetch-dest": "speculationrules",
      },
    };
    const next = vi.fn();
    middleware?.(request, {}, next);
    expect(request.headers["sec-fetch-dest"]).toBe("empty");
    expect(next).toHaveBeenCalledOnce();
  });

  it("preserves document and iframe destinations for embed-start", () => {
    const plugin = findPlugin("agent-native-framework-dev-dynamic-forwarder");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
    };
    plugin.configureServer(server as any);

    for (const destination of ["document", "iframe"]) {
      const request: any = {
        url: "/_agent-native/embed/start",
        headers: {
          accept: "text/html",
          "sec-fetch-dest": destination,
        },
      };
      const next = vi.fn();

      middleware?.(request, {}, next);

      expect(request.headers["sec-fetch-dest"]).toBe(destination);
      expect(next).toHaveBeenCalledOnce();
    }
  });

  it("serves base-prefixed Vite module requests for embed sessions", async () => {
    process.env.OAUTH_STATE_SECRET = "vite-embed-test-secret";
    mockResolveEmbedSessionTokenForOrigin.mockResolvedValue({});
    const plugin = findPlugin("agent-native-base-redirect-guard");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/assets/", publicDir: "/tmp/no-public" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
      pluginContainer: {
        load: vi.fn(async (id: string) => ({
          code: `window.__loaded = ${JSON.stringify(id)};`,
        })),
      },
      transformRequest: vi.fn(async (url: string) => ({
        code: `export const url = ${JSON.stringify(url)};`,
      })),
    };

    plugin.configureServer(server);
    const token = signEmbedSessionToken({
      ownerEmail: "owner@example.com",
      targetPath: "/picker?mediaType=image",
      audienceHost: "http://beta.calendar.agent-native.com",
      ttlSeconds: 60,
    });
    const req = {
      method: "GET",
      url:
        `/assets/@id/__x00__virtual:react-router/browser-manifest` +
        `?__an_embed_token=${token}&__an_mcp_chat_bridge=1`,
      headers: { host: "beta.calendar.agent-native.com" },
      socket: { remoteAddress: "203.0.113.20" },
    };
    const res = {
      headersSent: false,
      statusCode: 0,
      setHeader: vi.fn(),
      end: vi.fn(() => {
        res.headersSent = true;
      }),
    };
    const next = vi.fn();

    middleware!(req, res, next);
    await vi.waitFor(() => expect(res.end).toHaveBeenCalledOnce());

    expect(next).not.toHaveBeenCalled();
    expect(mockResolveEmbedSessionTokenForOrigin).toHaveBeenCalledWith(
      token,
      "http://beta.calendar.agent-native.com",
    );
    expect(server.transformRequest).toHaveBeenCalledWith(
      "\0virtual:react-router/browser-manifest",
    );
    expect(server.pluginContainer.load).not.toHaveBeenCalled();
    expect(res.setHeader).toHaveBeenCalledWith(
      "content-type",
      "text/javascript",
    );
    expect(res.end).toHaveBeenCalledWith(
      'export const url = "\\u0000virtual:react-router/browser-manifest";',
    );
  });

  it("lets direct mounted static assets reach Vite's normal handler", () => {
    process.env.OAUTH_STATE_SECRET = "vite-embed-test-secret";
    const plugin = findPlugin("agent-native-base-redirect-guard");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/assets/", publicDir: "/tmp/no-public" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
      transformRequest: vi.fn(),
    };

    plugin.configureServer(server);
    const token = signEmbedSessionToken({
      ownerEmail: "owner@example.com",
      targetPath: "/picker?mediaType=image",
      ttlSeconds: 60,
    });
    const next = vi.fn();

    middleware!(
      {
        method: "GET",
        url: `/assets/app/global.css?__an_embed_token=${token}`,
        headers: {},
      },
      { setHeader: vi.fn() },
      next,
    );

    expect(server.transformRequest).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledOnce();
  });

  it("lets direct text assets reach Vite without a fetch destination", () => {
    process.env.OAUTH_STATE_SECRET = "vite-embed-test-secret";
    const plugin = findPlugin("agent-native-base-redirect-guard");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/assets/", publicDir: "/tmp/no-public" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
      transformRequest: vi.fn(),
    };

    plugin.configureServer(server);
    const token = signEmbedSessionToken({
      ownerEmail: "owner@example.com",
      targetPath: "/picker?mediaType=image",
      ttlSeconds: 60,
    });
    const next = vi.fn();

    middleware!(
      {
        method: "GET",
        url: `/assets/app/robots.txt?__an_embed_token=${token}`,
        headers: { "sec-fetch-dest": "empty" },
      },
      { setHeader: vi.fn() },
      next,
    );

    expect(server.transformRequest).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledOnce();
  });

  it("keeps Vite module queries for mounted static files", async () => {
    process.env.OAUTH_STATE_SECRET = "vite-embed-test-secret";
    mockResolveEmbedSessionTokenForOrigin.mockResolvedValue({});
    const plugin = findPlugin("agent-native-base-redirect-guard");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/assets/", publicDir: "/tmp/no-public" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
      transformRequest: vi.fn(async (url: string) => ({
        code: `export default ${JSON.stringify(url)};`,
      })),
    };

    plugin.configureServer(server);
    const token = signEmbedSessionToken({
      ownerEmail: "owner@example.com",
      targetPath: "/picker?mediaType=image",
      audienceHost: "http://beta.calendar.agent-native.com",
      ttlSeconds: 60,
    });
    const res = {
      headersSent: false,
      statusCode: 0,
      setHeader: vi.fn(),
      end: vi.fn(() => {
        res.headersSent = true;
      }),
    };
    const next = vi.fn();

    middleware!(
      {
        method: "GET",
        url: `/assets/app/global.css?url&__an_embed_token=${token}`,
        headers: { host: "beta.calendar.agent-native.com" },
        socket: { remoteAddress: "203.0.113.20" },
      },
      res,
      next,
    );
    await vi.waitFor(() => expect(res.end).toHaveBeenCalledOnce());

    expect(next).not.toHaveBeenCalled();
    expect(server.transformRequest).toHaveBeenCalledWith("/app/global.css?url");
    expect(res.setHeader).toHaveBeenCalledWith(
      "content-type",
      "text/javascript",
    );
  });

  it("does not serve a mounted module when its token audience does not match the host", async () => {
    mockResolveEmbedSessionTokenForOrigin.mockResolvedValue(null);
    const plugin = findPlugin("agent-native-base-redirect-guard");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/assets/", publicDir: "/tmp/no-public" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
      transformRequest: vi.fn(),
    };
    plugin.configureServer(server);
    const token = signEmbedSessionToken({
      ownerEmail: "owner@example.com",
      targetPath: "/picker?mediaType=image",
      audienceHost: "http://beta.calendar.agent-native.com",
      ttlSeconds: 60,
    });
    const req = {
      method: "GET",
      url: `/assets/@id/__x00__virtual:react-router/browser-manifest?__an_embed_token=${token}`,
      headers: { host: "other.example.com" },
      socket: { remoteAddress: "203.0.113.20" },
    };
    const res = { headersSent: false, setHeader: vi.fn(), end: vi.fn() };
    const next = vi.fn();

    middleware!(req, res, next);
    await vi.waitFor(() => expect(next).toHaveBeenCalledOnce());

    expect(mockResolveEmbedSessionTokenForOrigin).toHaveBeenCalledWith(
      token,
      "http://other.example.com",
    );
    expect(server.transformRequest).not.toHaveBeenCalled();
    expect(res.end).not.toHaveBeenCalled();
  });

  it("does not serve a mounted module for a revoked embed identity", async () => {
    mockResolveEmbedSessionTokenForOrigin.mockResolvedValue(null);
    const plugin = findPlugin("agent-native-base-redirect-guard");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/assets/", publicDir: "/tmp/no-public" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
      transformRequest: vi.fn(),
    };
    plugin.configureServer(server);
    const token = signEmbedSessionToken({
      ownerEmail: "owner@example.com",
      targetPath: "/picker?mediaType=image",
      audienceHost: "http://beta.calendar.agent-native.com",
      ttlSeconds: 60,
    });
    const req = {
      method: "GET",
      url: "/assets/@id/__x00__virtual:react-router/browser-manifest",
      headers: {
        host: "beta.calendar.agent-native.com",
        cookie: `an_embed_session=${encodeURIComponent(token)}`,
      },
      socket: { remoteAddress: "203.0.113.20" },
    };
    const res = { headersSent: false, setHeader: vi.fn(), end: vi.fn() };
    const next = vi.fn();

    middleware!(req, res, next);
    await vi.waitFor(() => expect(next).toHaveBeenCalledOnce());

    expect(mockResolveEmbedSessionTokenForOrigin).toHaveBeenCalledWith(
      token,
      "http://beta.calendar.agent-native.com",
    );
    expect(server.transformRequest).not.toHaveBeenCalled();
    expect(res.end).not.toHaveBeenCalled();
  });

  it("passes embed validation failures to Vite's error handling", async () => {
    const failure = new Error("revocation lookup failed");
    mockResolveEmbedSessionTokenForOrigin.mockRejectedValue(failure);
    const plugin = findPlugin("agent-native-base-redirect-guard");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/assets/", publicDir: "/tmp/no-public" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
      transformRequest: vi.fn(),
    };
    plugin.configureServer(server);
    const token = signEmbedSessionToken({
      ownerEmail: "owner@example.com",
      targetPath: "/picker?mediaType=image",
      audienceHost: "http://beta.calendar.agent-native.com",
      ttlSeconds: 60,
    });
    const req = {
      method: "GET",
      url: `/assets/@id/__x00__virtual:react-router/browser-manifest?__an_embed_token=${token}`,
      headers: { host: "beta.calendar.agent-native.com" },
      socket: { remoteAddress: "203.0.113.20" },
    };
    const res = { headersSent: false, setHeader: vi.fn(), end: vi.fn() };
    const next = vi.fn();

    middleware!(req, res, next);
    await vi.waitFor(() => expect(next).toHaveBeenCalledWith(failure));

    expect(server.transformRequest).not.toHaveBeenCalled();
    expect(res.end).not.toHaveBeenCalled();
  });

  it("serves absolute React Router browser manifests to external MCP embeds", async () => {
    const plugin = findPlugin("agent-native-base-redirect-guard");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/", publicDir: "/tmp/no-public" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
      pluginContainer: {
        load: vi.fn(async () => ({
          code:
            "window.__reactRouterManifest={" +
            "'url':'/@id/__x00__virtual:react-router/browser-manifest'," +
            "'entry':{'module':'/app/entry.client.tsx'}," +
            "'hmr':{'runtime':'/@id/__x00__virtual:react-router/inject-hmr-runtime'}," +
            "'routes':{'root':{'module':'/app/root.tsx'}}" +
            "};",
        })),
      },
      transformRequest: vi.fn(),
    };

    plugin.configureServer(server);
    const req = {
      method: "GET",
      url: "/@id/__x00__virtual:react-router/browser-manifest",
      headers: {
        origin: "http://127.0.0.1:9310",
        host: "assets-local.trycloudflare.com",
        "x-forwarded-proto": "https",
      },
    };
    const res = {
      headersSent: false,
      statusCode: 0,
      setHeader: vi.fn(),
      end: vi.fn(() => {
        res.headersSent = true;
      }),
    };
    const next = vi.fn();

    middleware!(req, res, next);
    await vi.waitFor(() => expect(res.end).toHaveBeenCalledOnce());

    expect(next).not.toHaveBeenCalled();
    expect(server.pluginContainer.load).toHaveBeenCalledWith(
      "\0virtual:react-router/browser-manifest",
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      "content-type",
      "text/javascript",
    );
    expect(String(res.end.mock.calls[0][0])).toContain(
      '"https://assets-local.trycloudflare.com/app/entry.client.tsx"',
    );
    expect(String(res.end.mock.calls[0][0])).toContain(
      '"https://assets-local.trycloudflare.com/@id/__x00__virtual:react-router/browser-manifest"',
    );
  });

  it("leaves the browser manifest relative for same-origin requests behind a Host-rewriting proxy", () => {
    const plugin = findPlugin("agent-native-base-redirect-guard");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/", publicDir: "/tmp/no-public" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
      pluginContainer: { load: vi.fn() },
      transformRequest: vi.fn(),
    };

    plugin.configureServer(server);
    const res = { headersSent: false, setHeader: vi.fn(), end: vi.fn() };
    const next = vi.fn();
    middleware!(
      {
        method: "GET",
        url: "/@id/__x00__virtual:react-router/browser-manifest",
        headers: {
          origin: "https://abc123-development.builderio.xyz",
          host: "localhost:8080",
          "sec-fetch-site": "same-origin",
        },
      },
      res,
      next,
    );

    expect(server.pluginContainer.load).not.toHaveBeenCalled();
    expect(res.end).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledOnce();
  });

  it("does not serve base-prefixed Vite modules without embed auth", async () => {
    const plugin = findPlugin("agent-native-base-redirect-guard");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/assets/", publicDir: "/tmp/no-public" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
      transformRequest: vi.fn(),
    };

    plugin.configureServer(server);
    const next = vi.fn();
    middleware!(
      {
        method: "GET",
        url: "/assets/@id/__x00__virtual:react-router/browser-manifest",
        headers: {},
      },
      { setHeader: vi.fn() },
      next,
    );
    await vi.waitFor(() => expect(next).toHaveBeenCalledOnce());

    expect(server.transformRequest).not.toHaveBeenCalled();
  });

  it("strips the mounted base off API paths for media Sec-Fetch-Dest requests", () => {
    const plugin = findPlugin("agent-native-base-redirect-guard");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/assets/", publicDir: "/tmp/no-public" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
    };

    plugin.configureServer(server);

    for (const dest of ["image", "video", "audio", "track"]) {
      const req = {
        method: "GET",
        url: "/assets/api/assets/asset-1/content?variant=thumb",
        headers: { "sec-fetch-dest": dest },
      };
      const next = vi.fn();

      middleware!(req, { setHeader: vi.fn() }, next);

      expect(req.url).toBe("/api/assets/asset-1/content?variant=thumb");
      expect(next).toHaveBeenCalledOnce();
    }
  });

  it("still strips document/empty/absent Sec-Fetch-Dest API requests", () => {
    const plugin = findPlugin("agent-native-base-redirect-guard");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/clips/", publicDir: "/tmp/no-public" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
    };

    plugin.configureServer(server);

    for (const headers of [
      { "sec-fetch-dest": "document" },
      { "sec-fetch-dest": "empty" },
      {},
    ]) {
      const req = {
        method: "GET",
        url: "/clips/api/video/recording-1",
        headers,
      };
      const next = vi.fn();

      middleware!(req, { setHeader: vi.fn() }, next);

      expect(req.url).toBe("/api/video/recording-1");
      expect(next).toHaveBeenCalledOnce();
    }
  });

  it("never strips non-API mounted paths regardless of Sec-Fetch-Dest", () => {
    const plugin = findPlugin("agent-native-base-redirect-guard");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/clips/", publicDir: "/tmp/no-public" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
    };

    plugin.configureServer(server);

    for (const dest of ["image", "video", "document", "empty"]) {
      const req = {
        method: "GET",
        url: "/clips/recordings/recording-1/poster.png",
        headers: { "sec-fetch-dest": dest },
      };
      const next = vi.fn();

      middleware!(req, { setHeader: vi.fn() }, next);

      expect(req.url).toBe("/clips/recordings/recording-1/poster.png");
      expect(next).toHaveBeenCalledOnce();
    }
  });
});

describe("Vite optimized dependency recovery", () => {
  it("injects browser recovery hooks before module scripts load", () => {
    const plugin = findPlugin("agent-native-auto-reload-optimize-dep");
    const tags = plugin.transformIndexHtml();
    const script = tags?.[0]?.children ?? "";

    expect(tags?.[0]?.injectTo).toBe("head-prepend");
    expect(script).toContain("__agentNativeViteDevRecoveryInstalled");
    expect(script).toContain("MIN_RELOAD_INTERVAL_MS = 2000");
    expect(script).toContain('"vite:beforeFullReload"');
    expect(script).toContain("vite:preloadError");
    expect(script).toContain("PerformanceObserver");
    expect(script).toContain("Outdated Optimize Dep");
  });

  it("asks the Vite client to reload when Vite returns an outdated optimized dep 504", () => {
    const plugin = findPlugin("agent-native-full-reload-optimize-dep-504");
    let middleware: Function | null = null;
    const server = {
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
      ws: { send: vi.fn() },
      config: { logger: { info: vi.fn() } },
    };

    plugin.configureServer(server);
    expect(middleware).toBeTypeOf("function");

    const req = { url: "/node_modules/.vite/deps/react.js?v=stale" };
    const originalEnd = vi.fn();
    const res = {
      statusCode: 504,
      statusMessage: "Outdated Optimize Dep",
      end: originalEnd,
    };
    const next = vi.fn();

    middleware!(req, res, next);
    res.end();

    expect(next).toHaveBeenCalledOnce();
    expect(server.ws.send).toHaveBeenCalledWith({ type: "full-reload" });
    expect(server.config.logger.info).toHaveBeenCalledOnce();
    expect(originalEnd).toHaveBeenCalledOnce();
  });

  it("spaces out and caps repeated optimized dep reloads", () => {
    vi.useFakeTimers();
    try {
      const plugin = findPlugin("agent-native-full-reload-optimize-dep-504");
      let middleware: Function | null = null;
      const server = {
        middlewares: {
          use: vi.fn((fn: Function) => {
            middleware = fn;
          }),
        },
        ws: { send: vi.fn() },
        config: { logger: { info: vi.fn() } },
      };

      plugin.configureServer(server);
      const next = vi.fn();
      const sendFailure = () => {
        const res = {
          statusCode: 504,
          statusMessage: "Outdated Optimize Dep",
          end: vi.fn(),
        };
        middleware!(
          { url: "/node_modules/.vite/deps/react.js?v=stale" },
          res,
          next,
        );
        res.end();
      };

      sendFailure();
      expect(server.ws.send).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(1_999);
      sendFailure();
      expect(server.ws.send).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(1);
      sendFailure();
      expect(server.ws.send).toHaveBeenCalledTimes(2);

      vi.advanceTimersByTime(4_000);
      sendFailure();
      expect(server.ws.send).toHaveBeenCalledTimes(3);

      vi.advanceTimersByTime(2_000);
      sendFailure();
      expect(server.ws.send).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("route warmup config", () => {
  it("compiles the app compatibility epoch and deploy build id into client and server bundles", () => {
    const previousDeployId = process.env.DEPLOY_ID;
    process.env.DEPLOY_ID = "deploy-123";
    try {
      const config = defineConfig({
        clientCompatibilityVersion: " content-spaces-v1 ",
      });

      expect(config.define?.__AGENT_NATIVE_BUILD_ID__).toBe(
        JSON.stringify("deploy-123"),
      );
      expect(config.define?.__AGENT_NATIVE_CLIENT_COMPATIBILITY_VERSION__).toBe(
        JSON.stringify("content-spaces-v1"),
      );
      const packageVersions = JSON.parse(
        String(config.define?.__AGENT_NATIVE_PACKAGE_VERSIONS__),
      );
      expect(packageVersions).toEqual(
        expect.objectContaining({
          "@agent-native/core": expect.any(String),
        }),
      );
    } finally {
      if (previousDeployId === undefined) delete process.env.DEPLOY_ID;
      else process.env.DEPLOY_ID = previousDeployId;
    }
  });

  it("defines the build's commit apart from its deploy id", () => {
    const commit = "A".repeat(40);
    vi.stubEnv("DEPLOY_ID", "665f1c2e9b1d4a0008a1b2c3");
    vi.stubEnv("AGENT_NATIVE_BUILD_ID", commit);

    try {
      const config = defineConfig();
      expect(config.define?.__AGENT_NATIVE_BUILD_ID__).toBe(
        JSON.stringify("665f1c2e9b1d4a0008a1b2c3"),
      );
      expect(config.define?.__AGENT_NATIVE_COMMIT_SHA__).toBe(
        JSON.stringify(commit.toLowerCase()),
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("defines no commit when the build id is not a full commit", () => {
    vi.stubEnv("AGENT_NATIVE_BUILD_SHA", "");
    vi.stubEnv("AGENT_NATIVE_BUILD_ID", "665f1c2e9b1d4a0008a1b2c3");
    vi.stubEnv("COMMIT_REF", "");
    vi.stubEnv("NETLIFY_COMMIT_REF", "");
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "");
    vi.stubEnv("CF_PAGES_COMMIT_SHA", "");

    try {
      expect(defineConfig().define?.__AGENT_NATIVE_COMMIT_SHA__).toBe(
        JSON.stringify(""),
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("uses the shared build id precedence for the client bundle", () => {
    vi.stubEnv("DEPLOY_ID", "");
    vi.stubEnv("AGENT_NATIVE_BUILD_ID", " agent-build-123 ");
    vi.stubEnv("COMMIT_REF", "commit-auth-client-123");
    vi.stubEnv("NETLIFY_COMMIT_REF", "netlify-auth-client-123");

    try {
      const config = defineConfig();
      expect(config.define?.__AGENT_NATIVE_BUILD_ID__).toBe(
        JSON.stringify("agent-build-123"),
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("lets an app carry its own build id and commit instead of the build's", () => {
    vi.stubEnv("DEPLOY_ID", "workspace-build");
    vi.stubEnv("AGENT_NATIVE_BUILD_SHA", "a".repeat(40));
    const pinned = "B".repeat(40);

    try {
      const config = defineConfig({
        buildId: ` ${pinned} `,
        commitSha: pinned,
      });
      expect(config.define?.__AGENT_NATIVE_BUILD_ID__).toBe(
        JSON.stringify(pinned),
      );
      expect(config.define?.__AGENT_NATIVE_COMMIT_SHA__).toBe(
        JSON.stringify(pinned.toLowerCase()),
      );

      const buildIdOnly = defineConfig({ buildId: "mount-build" });
      expect(buildIdOnly.define?.__AGENT_NATIVE_BUILD_ID__).toBe(
        JSON.stringify("mount-build"),
      );
      expect(buildIdOnly.define?.__AGENT_NATIVE_COMMIT_SHA__).toBe(
        JSON.stringify("a".repeat(40)),
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("refuses a blank build id or a partial commit instead of falling back", () => {
    expect(() => defineConfig({ buildId: "  " })).toThrow(/buildId/);
    expect(() => defineConfig({ commitSha: "abc123" })).toThrow(
      /full 40-character commit SHA/,
    );
  });

  it("enables viewport React Router route warmup by default", () => {
    const config = defineConfig();
    const routeWarmup = JSON.parse(
      String(config.define?.__AGENT_NATIVE_ROUTE_WARMUP_CONFIG__),
    );

    expect(routeWarmup).toEqual({
      strategy: "viewport",
      data: true,
      modules: true,
      selector: 'a[data-an-prefetch="render"][href]',
      maxConcurrent: 8,
    });
  });

  it("applies workspace cache keys after router environment hooks in resolved config", async () => {
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
    try {
      const plugin = flatPlugins(agentNative()).find(
        (p) => p?.name === "agent-native-rolldown-input-fix",
      )!;
      const config = await resolveConfig(
        {
          configFile: false,
          envFile: false,
          plugins: [
            plugin,
            {
              name: "router-environment-fixture",
              configEnvironment(name, environment) {
                if (name === "client") {
                  return {
                    build: {
                      rollupOptions: {
                        output: [
                          {
                            entryFileNames: () =>
                              "assets/home-client-loader-[hash].js",
                          },
                        ],
                      },
                    },
                  };
                }
              },
            },
          ],
        },
        "build",
      );
      const output = config.environments.client.build.rolldownOptions.output;
      expect(Array.isArray(output)).toBe(true);
      expect((output as any)[0].entryFileNames({})).toBe(
        "assets/home-client-loader-[hash:16].js",
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("preserves router entry suffixes while retiring its default cache keys", () => {
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
    try {
      const plugin = flatPlugins(agentNative()).find(
        (p) => p?.name === "agent-native-rolldown-input-fix",
      );
      const config = {
        build: {
          rolldownOptions: {
            output: {
              entryFileNames: ({ name }: { name: string }) =>
                `assets/${name}-client-loader-[hash].js`,
            },
          },
        },
      };
      (plugin!.configEnvironment as Function)("client", config);
      expect(
        config.build.rolldownOptions.output.entryFileNames({ name: "home" }),
      ).toBe("assets/home-client-loader-[hash:16].js");
      const ssr = {
        build: { rolldownOptions: { output: { entryFileNames: "server.js" } } },
      };
      (plugin!.configEnvironment as Function)("ssr", ssr);
      expect(ssr.build.rolldownOptions.output.entryFileNames).toBe("server.js");
      const legacy = {
        build: {
          rollupOptions: {
            output: { entryFileNames: "assets/legacy-[hash:8].js" },
          },
        },
      };
      (plugin!.configEnvironment as Function)("client", legacy);
      expect(
        (
          legacy.build.rollupOptions.output
            .entryFileNames as unknown as Function
        )({}),
      ).toBe("assets/legacy-[hash:16].js");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("gives workspace modules fresh app-local cache keys after shared redirects", () => {
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
    try {
      const config = defineConfig();
      expect(config.build?.rolldownOptions?.output).toMatchObject({
        entryFileNames: "assets/[name]-[hash:16].js",
        chunkFileNames: "assets/[name]-[hash:16].js",
        assetFileNames: "assets/[name]-[hash:16][extname]",
      });
    } finally {
      vi.unstubAllEnvs();
    }
    expect(defineConfig().build?.rolldownOptions?.output).toBeUndefined();
  });

  it("enables viewport warmup for workspace child apps by default while respecting overrides", () => {
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
    try {
      const config = defineConfig();
      const warmup = JSON.parse(
        String(config.define?.__AGENT_NATIVE_ROUTE_WARMUP_CONFIG__),
      );
      expect(warmup).toMatchObject({
        strategy: "viewport",
        data: true,
        modules: true,
      });
      const explicit = defineConfig({ routeWarmup: "intent" });
      expect(
        JSON.parse(
          String(explicit.define?.__AGENT_NATIVE_ROUTE_WARMUP_CONFIG__),
        ).strategy,
      ).toBe("intent");
      const disabled = defineConfig({ routeWarmup: false });
      expect(
        JSON.parse(
          String(disabled.define?.__AGENT_NATIVE_ROUTE_WARMUP_CONFIG__),
        ).strategy,
      ).toBe("off");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("allows apps to choose a route warmup strategy in one Vite config place", () => {
    const config = defineConfig({
      routeWarmup: { strategy: "render", maxConcurrent: 8 },
      define: { __APP_DEFINE__: JSON.stringify("ok") },
    });
    const routeWarmup = JSON.parse(
      String(config.define?.__AGENT_NATIVE_ROUTE_WARMUP_CONFIG__),
    );

    expect(routeWarmup.strategy).toBe("render");
    expect(routeWarmup.maxConcurrent).toBe(8);
    expect(routeWarmup.data).toBe(true);
    expect(routeWarmup.modules).toBe(true);
    expect(config.define?.__APP_DEFINE__).toBe(JSON.stringify("ok"));
  });

  it("does not let app define options override the framework route warmup config", () => {
    const config = defineConfig({
      routeWarmup: { strategy: "viewport" },
      define: {
        __AGENT_NATIVE_ROUTE_WARMUP_CONFIG__: JSON.stringify({
          strategy: "off",
        }),
      },
    });
    const routeWarmup = JSON.parse(
      String(config.define?.__AGENT_NATIVE_ROUTE_WARMUP_CONFIG__),
    );

    expect(routeWarmup.strategy).toBe("viewport");
  });

  it("exposes the build-time GA measurement id for SSR bundles", () => {
    const previous = process.env.GA_MEASUREMENT_ID;
    process.env.GA_MEASUREMENT_ID = "  G-UNITTEST123  ";

    try {
      const config = defineConfig();

      expect(config.define?.__AGENT_NATIVE_BUILD_GA_MEASUREMENT_ID__).toBe(
        JSON.stringify("G-UNITTEST123"),
      );
      expect(
        config.define?.["process.env.AGENT_NATIVE_BUILD_GA_MEASUREMENT_ID"],
      ).toBe(JSON.stringify("G-UNITTEST123"));
    } finally {
      if (previous === undefined) {
        delete process.env.GA_MEASUREMENT_ID;
      } else {
        process.env.GA_MEASUREMENT_ID = previous;
      }
    }
  });

  it("embeds release migration ownership into the server bundle", () => {
    const previous = process.env.AGENT_NATIVE_RELEASE_MIGRATIONS;
    const previousBetaOwner = process.env.AGENT_NATIVE_BETA_SCHEMA_OWNER;
    process.env.AGENT_NATIVE_RELEASE_MIGRATIONS = " 1 ";
    process.env.AGENT_NATIVE_BETA_SCHEMA_OWNER = " production ";

    try {
      const config = defineConfig();

      expect(
        config.define?.["process.env.AGENT_NATIVE_RELEASE_MIGRATIONS"],
      ).toBe(JSON.stringify("1"));
      expect(
        config.define?.["process.env.AGENT_NATIVE_BETA_SCHEMA_OWNER"],
      ).toBe(JSON.stringify("production"));
    } finally {
      if (previous === undefined) {
        delete process.env.AGENT_NATIVE_RELEASE_MIGRATIONS;
      } else {
        process.env.AGENT_NATIVE_RELEASE_MIGRATIONS = previous;
      }
      if (previousBetaOwner === undefined) {
        delete process.env.AGENT_NATIVE_BETA_SCHEMA_OWNER;
      } else {
        process.env.AGENT_NATIVE_BETA_SCHEMA_OWNER = previousBetaOwner;
      }
    }
  });

  it("embeds the configured deployment lane into the server bundle", () => {
    const config = defineConfig({
      agentNativeConfig: { deployment: { environment: "beta" } },
    });

    expect(
      config.define?.["process.env.AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT"],
    ).toBe(JSON.stringify("beta"));
  });

  it("exposes the build-time GTM container id for SSR bundles", () => {
    const previous = process.env.GTM_CONTAINER_ID;
    process.env.GTM_CONTAINER_ID = "  gtm-UNITTEST123  ";

    try {
      const config = defineConfig();

      expect(config.define?.__AGENT_NATIVE_BUILD_GTM_CONTAINER_ID__).toBe(
        JSON.stringify("gtm-UNITTEST123"),
      );
      expect(
        config.define?.["process.env.AGENT_NATIVE_BUILD_GTM_CONTAINER_ID"],
      ).toBe(JSON.stringify("gtm-UNITTEST123"));
    } finally {
      if (previous === undefined) {
        delete process.env.GTM_CONTAINER_ID;
      } else {
        process.env.GTM_CONTAINER_ID = previous;
      }
    }
  });
});

describe("agent-native app config", () => {
  it("lets JSON config fragments from environment paths override typed config", () => {
    const previousRuntime = process.env.AGENT_NATIVE_CONFIG_RUNTIME;
    const previousAuth = process.env.AGENT_NATIVE_CONFIG_RUNTIME_AUTH_ENABLED;
    const previousLocales =
      process.env.AGENT_NATIVE_CONFIG_TRANSLATIONS_LOCALES;
    const previousHarness = process.env.AGENT_NATIVE_CONFIG_HARNESS_RUNTIMES;
    process.env.AGENT_NATIVE_CONFIG_RUNTIME = JSON.stringify({
      auth: { enabled: false },
      database: { required: false },
      environment: { required: ["PUBLIC_API_ORIGIN"] },
    });
    process.env.AGENT_NATIVE_CONFIG_RUNTIME_AUTH_ENABLED = "false";
    process.env.AGENT_NATIVE_CONFIG_TRANSLATIONS_LOCALES = JSON.stringify([
      "en-US",
      "es-ES",
    ]);
    process.env.AGENT_NATIVE_CONFIG_HARNESS_RUNTIMES = JSON.stringify([
      "codex",
    ]);

    try {
      const config = defineConfig({
        agentNativeConfig: {
          runtime: {
            auth: { enabled: true },
            environment: { required: ["NOTION_API_KEY"] },
          },
          translations: { locales: ["fr-FR"] },
          harness: { runtimes: ["claude-code", "codex"] },
        },
      });

      expect(
        JSON.parse(String(config.define?.__AGENT_NATIVE_APP_CONFIG__)),
      ).toMatchObject({
        runtime: {
          auth: { enabled: false },
          database: { required: false },
          environment: { required: ["PUBLIC_API_ORIGIN"] },
        },
        translations: { locales: ["en-US", "es-ES"] },
        harness: { runtimes: ["codex"] },
      });
    } finally {
      if (previousRuntime === undefined) {
        delete process.env.AGENT_NATIVE_CONFIG_RUNTIME;
      } else {
        process.env.AGENT_NATIVE_CONFIG_RUNTIME = previousRuntime;
      }
      if (previousAuth === undefined) {
        delete process.env.AGENT_NATIVE_CONFIG_RUNTIME_AUTH_ENABLED;
      } else {
        process.env.AGENT_NATIVE_CONFIG_RUNTIME_AUTH_ENABLED = previousAuth;
      }
      if (previousLocales === undefined) {
        delete process.env.AGENT_NATIVE_CONFIG_TRANSLATIONS_LOCALES;
      } else {
        process.env.AGENT_NATIVE_CONFIG_TRANSLATIONS_LOCALES = previousLocales;
      }
      if (previousHarness === undefined) {
        delete process.env.AGENT_NATIVE_CONFIG_HARNESS_RUNTIMES;
      } else {
        process.env.AGENT_NATIVE_CONFIG_HARNESS_RUNTIMES = previousHarness;
      }
    }
  });

  it("keeps workspace config before app JSON in the Vite client path", async () => {
    const previousCwd = process.cwd();
    const workspaceRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "an-workspace-config-"),
    );
    const appDir = path.join(workspaceRoot, "apps", "mail");
    fs.mkdirSync(appDir, { recursive: true });
    fs.writeFileSync(
      path.join(workspaceRoot, "package.json"),
      JSON.stringify({
        name: "workspace",
        "agent-native": { workspaceCore: "@workspace/shared" },
      }),
    );
    fs.writeFileSync(
      path.join(workspaceRoot, "agent-native.config.ts"),
      `export default {
  runtime: { auth: { enabled: false } },
};\n`,
    );
    fs.writeFileSync(
      path.join(appDir, "agent-native.json"),
      JSON.stringify({ runtime: { auth: { enabled: true } } }),
    );

    try {
      process.chdir(appDir);
      const configPlugin = flatPlugins(agentNative()).find(
        (plugin) => plugin?.name === "agent-native-config",
      );
      const config = (await configPlugin.config(
        {},
        { command: "serve", mode: "development" },
      )) as any;

      expect(
        JSON.parse(String(config.define.__AGENT_NATIVE_APP_CONFIG__)),
      ).toMatchObject({
        runtime: { auth: { enabled: true } },
      });
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("serializes the resolved onboarding mode into the client config", () => {
    const config = defineConfig({
      agentNativeConfig: {
        version: 1,
        onboarding: {
          firstRun: {
            development: "connect",
            production: "connect-and-integrations",
          },
        },
      },
    });

    expect(
      JSON.parse(String(config.define?.__AGENT_NATIVE_APP_CONFIG__)),
    ).toEqual({
      version: 1,
      onboarding: { firstRun: "connect" },
      deployment: { environment: "local" },
    });
  });

  it("evaluates a typed config factory for the Vite command and mode", async () => {
    const plugins = flatPlugins(
      agentNative({
        agentNativeConfig: ({ isBuild }) => ({
          version: 1,
          onboarding: {
            firstRun: isBuild ? "connect-and-integrations" : "connect",
          },
        }),
      }),
    );
    const configPlugin = plugins.find((p) => p?.name === "agent-native-config");
    const config = (await configPlugin.config(
      {},
      { command: "build", mode: "production" },
    )) as any;

    expect(
      JSON.parse(String(config.define.__AGENT_NATIVE_APP_CONFIG__)),
    ).toEqual({
      version: 1,
      onboarding: { firstRun: "connect-and-integrations" },
    });
  });

  it("embeds the server's first-run mode from the client's config, Vite mode and env files", async () => {
    const previousCwd = process.cwd();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-first-run-"));
    fs.writeFileSync(
      path.join(tmpDir, "agent-native.json"),
      JSON.stringify({ onboarding: { firstRun: "off" } }),
    );
    const key = "process.env.AGENT_NATIVE_BUILD_FIRST_RUN_ONBOARDING";
    const configFor = async (
      options: Parameters<typeof agentNative>[0],
      mode: string,
    ) => {
      const configPlugin = flatPlugins(agentNative(options)).find(
        (plugin) => plugin?.name === "agent-native-config",
      );
      return (await configPlugin.config({}, { command: "build", mode })) as any;
    };

    try {
      process.chdir(tmpDir);

      const staged = await configFor(
        {
          agentNativeConfig: {
            version: 1,
            onboarding: { firstRun: { staging: "connect", production: "off" } },
          },
        },
        "staging",
      );
      expect(staged.nitro.replace[key]).toBe(JSON.stringify("connect"));
      expect(staged.define[key]).toBe(JSON.stringify("connect"));
      expect(readAgentNativeBuildConfigMarker(tmpDir)?.firstRunOnboarding).toBe(
        "connect",
      );

      fs.writeFileSync(
        path.join(tmpDir, ".env.production"),
        "VITE_AGENT_NATIVE_FIRST_RUN_ONBOARDING=true\n",
      );
      const fromEnvFile = await configFor({}, "production");
      expect(fromEnvFile.nitro.replace[key]).toBe(JSON.stringify("connect"));
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("embeds the server's hosted harness setting from the resolved app config", async () => {
    const previousCwd = process.cwd();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-harness-"));
    const key = "process.env.AGENT_NATIVE_BUILD_HARNESS";
    const configFor = async (
      options: Parameters<typeof agentNative>[0],
      mode: string,
    ) => {
      const configPlugin = flatPlugins(agentNative(options)).find(
        (plugin) => plugin?.name === "agent-native-config",
      );
      return (await configPlugin.config({}, { command: "build", mode })) as any;
    };

    try {
      process.chdir(tmpDir);

      const configured = await configFor(
        { agentNativeConfig: { version: 1, harness: true } },
        "production",
      );
      expect(configured.nitro.replace[key]).toBe(JSON.stringify("true"));
      expect(configured.define[key]).toBe(JSON.stringify("true"));
      expect(readAgentNativeBuildConfigMarker(tmpDir)?.harness).toBe("true");

      const unconfigured = await configFor({}, "production");
      expect(unconfigured.nitro.replace[key]).toBe(JSON.stringify("null"));
      expect(readAgentNativeBuildConfigMarker(tmpDir)?.harness).toBe("null");
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("loads an agent-native.config.ts from the app root", async () => {
    const previousCwd = process.cwd();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-app-config-"));
    fs.writeFileSync(
      path.join(tmpDir, "agent-native.config.ts"),
      `export default ({ command }) => ({
  version: 1,
  onboarding: {
    firstRun: command === "serve" ? "connect" : "connect-and-integrations",
  },
});\n`,
    );

    try {
      process.chdir(tmpDir);
      const plugins = flatPlugins(agentNative());
      const configPlugin = plugins.find(
        (plugin) => plugin?.name === "agent-native-config",
      );
      const config = (await configPlugin.config(
        {},
        { command: "serve", mode: "development" },
      )) as any;

      expect(
        JSON.parse(String(config.define.__AGENT_NATIVE_APP_CONFIG__)),
      ).toEqual({
        version: 1,
        onboarding: { firstRun: "connect" },
        deployment: { environment: "local" },
      });
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("loads an agent-native.config.ts through the legacy defineConfig wrapper", async () => {
    const previousCwd = process.cwd();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-legacy-config-"));
    fs.writeFileSync(
      path.join(tmpDir, "agent-native.config.ts"),
      `export default ({ command }) => ({
  version: 1,
  onboarding: {
    firstRun: command === "serve" ? "connect" : "connect-and-integrations",
  },
});\n`,
    );

    try {
      process.chdir(tmpDir);
      const config = defineConfig();
      const configPlugin = flatPlugins(config.plugins).find(
        (plugin) => plugin?.name === "agent-native-config",
      );
      const resolved = (await configPlugin.config(
        {},
        { command: "serve", mode: "development" },
      )) as any;

      expect(
        JSON.parse(String(resolved.define.__AGENT_NATIVE_APP_CONFIG__)),
      ).toEqual({
        version: 1,
        onboarding: { firstRun: "connect" },
        deployment: { environment: "local" },
      });
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("prefers agent-native.config.ts when both typed filename aliases exist", async () => {
    const previousCwd = process.cwd();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-primary-config-"));
    fs.writeFileSync(
      path.join(tmpDir, "agent-native.ts"),
      `export default {
  onboarding: { firstRun: "connect" },
};\n`,
    );
    fs.writeFileSync(
      path.join(tmpDir, "agent-native.config.ts"),
      `export default {
  onboarding: { firstRun: "off" },
};\n`,
    );

    try {
      process.chdir(tmpDir);
      const configPlugin = flatPlugins(agentNative()).find(
        (plugin) => plugin?.name === "agent-native-config",
      );
      const config = (await configPlugin.config(
        {},
        { command: "serve", mode: "development" },
      )) as any;

      expect(
        JSON.parse(String(config.define.__AGENT_NATIVE_APP_CONFIG__)),
      ).toMatchObject({
        onboarding: { firstRun: "off" },
      });
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("loads agent-native.ts and deep-merges it with JSON defaults", async () => {
    const previousCwd = process.cwd();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-bare-config-"));
    fs.writeFileSync(
      path.join(tmpDir, "agent-native.json"),
      JSON.stringify({
        version: 1,
        runtime: {
          auth: { enabled: true },
          environment: { required: ["NOTION_API_KEY"] },
        },
      }),
    );
    fs.writeFileSync(
      path.join(tmpDir, "agent-native.ts"),
      `export default ({ isBuild }) => ({
  runtime: {
    database: { required: isBuild },
    environment: { required: ["GOOGLE_CLIENT_ID"] },
  },
});\n`,
    );

    try {
      process.chdir(tmpDir);
      const plugins = flatPlugins(agentNative());
      const configPlugin = plugins.find(
        (plugin) => plugin?.name === "agent-native-config",
      );
      const config = (await configPlugin.config(
        {},
        { command: "serve", mode: "development" },
      )) as any;

      expect(
        JSON.parse(String(config.define.__AGENT_NATIVE_APP_CONFIG__)),
      ).toEqual({
        version: 1,
        runtime: {
          auth: { enabled: true },
          database: { required: false },
          environment: {
            required: ["NOTION_API_KEY", "GOOGLE_CLIENT_ID"],
          },
        },
        deployment: { environment: "local" },
      });
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("uses Vite production env files for build diagnostics", async () => {
    const previousCwd = process.cwd();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-env-config-"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    fs.writeFileSync(
      path.join(tmpDir, "agent-native.json"),
      JSON.stringify({
        runtime: {
          auth: { enabled: false },
          database: { required: false },
          environment: { required: ["NOTION_API_KEY"] },
        },
      }),
    );
    fs.writeFileSync(
      path.join(tmpDir, ".env.production"),
      'NOTION_API_KEY=local-test\nAGENT_NATIVE_CONFIG_TRANSLATIONS_LOCALES=["en-US","es-ES"]\n',
    );

    try {
      process.chdir(tmpDir);
      const configPlugin = flatPlugins(agentNative()).find(
        (plugin) => plugin?.name === "agent-native-config",
      );
      const config = (await configPlugin.config(
        {},
        { command: "build", mode: "production" },
      )) as any;

      expect(warn).not.toHaveBeenCalled();
      expect(
        JSON.parse(String(config.define.__AGENT_NATIVE_APP_CONFIG__)),
      ).toMatchObject({
        translations: { locales: ["en-US", "es-ES"] },
      });
    } finally {
      warn.mockRestore();
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  // oracle-change: the AGENT_NATIVE_TYPEGEN skip is gone because typecheck's
  // typegen no longer loads this plugin; the production warning still fires.
  it("warns about production configuration errors during a production build", async () => {
    const previousCwd = process.cwd();
    const tmpDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "an-production-config-"),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    fs.writeFileSync(
      path.join(tmpDir, "agent-native.json"),
      JSON.stringify({
        runtime: { auth: { enabled: true }, database: { required: true } },
      }),
    );

    try {
      process.chdir(tmpDir);
      const configPlugin = flatPlugins(agentNative()).find(
        (plugin) => plugin?.name === "agent-native-config",
      );
      await configPlugin.config({}, { command: "build", mode: "production" });
      expect(warn).toHaveBeenCalledOnce();
      expect(warn.mock.calls[0][0]).toContain(
        "https://www.agent-native.com/docs/deployment",
      );
    } finally {
      warn.mockRestore();
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("loads agent-native.json defaults from the app root", async () => {
    const previousCwd = process.cwd();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-json-config-"));
    fs.writeFileSync(
      path.join(tmpDir, "agent-native.json"),
      JSON.stringify({
        version: 1,
        onboarding: {
          firstRun: {
            development: "off",
            production: "connect-and-integrations",
          },
        },
      }),
    );

    try {
      process.chdir(tmpDir);
      const plugins = flatPlugins(agentNative());
      const configPlugin = plugins.find(
        (plugin) => plugin?.name === "agent-native-config",
      );
      const config = (await configPlugin.config(
        {},
        { command: "build", mode: "production" },
      )) as any;

      expect(
        JSON.parse(String(config.define.__AGENT_NATIVE_APP_CONFIG__)),
      ).toEqual({
        version: 1,
        onboarding: { firstRun: "connect-and-integrations" },
      });
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe("MCP integrations config", () => {
  it("exposes the configured app identity to synchronous client behavior", () => {
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", " assigned-workspace-app ");
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE_APP_ID", "vite-workspace-app");
    vi.stubEnv("AGENT_NATIVE_APP_ID", " configured-app ");
    vi.stubEnv("APP_ID", "fallback-app");
    vi.stubEnv("AGENT_APP", "legacy-app");
    vi.stubEnv("npm_package_name", "package-app");

    try {
      const config = defineConfig();

      expect(config.define?.__AGENT_NATIVE_APP_ID__).toBe(
        JSON.stringify("assigned-workspace-app"),
      );
      expect(config.define?.__AGENT_NATIVE_WORKSPACE_APP_ID__).toBe(
        JSON.stringify("assigned-workspace-app"),
      );

      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", undefined);
      const viteWorkspaceId = defineConfig();
      expect(viteWorkspaceId.define?.__AGENT_NATIVE_APP_ID__).toBe(
        JSON.stringify("vite-workspace-app"),
      );
      expect(viteWorkspaceId.define?.__AGENT_NATIVE_WORKSPACE_APP_ID__).toBe(
        JSON.stringify("vite-workspace-app"),
      );

      vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE_APP_ID", undefined);
      const configuredId = defineConfig();
      expect(configuredId.define?.__AGENT_NATIVE_APP_ID__).toBe(
        JSON.stringify("configured-app"),
      );
      expect(configuredId.define?.__AGENT_NATIVE_WORKSPACE_APP_ID__).toBe(
        JSON.stringify(""),
      );

      vi.stubEnv("AGENT_NATIVE_APP_ID", undefined);
      vi.stubEnv("APP_ID", undefined);
      vi.stubEnv("AGENT_APP", undefined);
      const packageFallback = defineConfig();
      expect(packageFallback.define?.__AGENT_NATIVE_APP_ID__).toBe(
        JSON.stringify("package-app"),
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("exposes the active template to shared client capabilities", () => {
    const previous = process.env.AGENT_NATIVE_TEMPLATE;
    process.env.AGENT_NATIVE_TEMPLATE = " Design ";

    try {
      const config = defineConfig();

      expect(config.define?.__AGENT_NATIVE_TEMPLATE__).toBe(
        JSON.stringify("design"),
      );
    } finally {
      if (previous === undefined) {
        delete process.env.AGENT_NATIVE_TEMPLATE;
      } else {
        process.env.AGENT_NATIVE_TEMPLATE = previous;
      }
    }
  });

  it("exposes default MCP integration catalog settings", () => {
    const config = defineConfig();
    const mcpIntegrations = JSON.parse(
      String(config.define?.__AGENT_NATIVE_MCP_INTEGRATIONS_CONFIG__),
    );

    expect(mcpIntegrations).toEqual({
      enabled: true,
      custom: true,
      defaults: { enabled: true, exclude: [] },
    });
  });

  it("lets products disable or filter default MCP integration presets", () => {
    const config = defineConfig({
      mcpIntegrations: {
        defaults: { include: ["context7", "sentry"], exclude: ["sentry"] },
        custom: false,
      },
    });
    const mcpIntegrations = JSON.parse(
      String(config.define?.__AGENT_NATIVE_MCP_INTEGRATIONS_CONFIG__),
    );

    expect(mcpIntegrations).toEqual({
      enabled: true,
      custom: false,
      defaults: {
        enabled: true,
        include: ["context7", "sentry"],
        exclude: ["sentry"],
      },
    });
  });

  it("lets products hide the whole MCP integrations entry", () => {
    const config = defineConfig({ mcpIntegrations: false });
    const mcpIntegrations = JSON.parse(
      String(config.define?.__AGENT_NATIVE_MCP_INTEGRATIONS_CONFIG__),
    );

    expect(mcpIntegrations.enabled).toBe(false);
    expect(mcpIntegrations.custom).toBe(false);
    expect(mcpIntegrations.defaults.enabled).toBe(false);
  });
});

describe("agentNative Vite plugin preset", () => {
  it("returns a Vite preset with framework plugins and a config hook", () => {
    const plugins = flatPlugins(agentNative({ ssrStubs: ["yjs"] }));
    const pluginNames = plugins.map((p) => p?.name);

    expect(pluginNames[0]).toBe("agent-native-config");
    expect(pluginNames).toContain("agent-native-ssr-stub-heavy-libs");
    expect(pluginNames).toContain("agent-native-app-changelog-raw");
    expect(pluginNames).toContain("agent-native-action-types");
    expect(pluginNames).toContain("agent-native-agents-bundle");
    expect(pluginNames).toContain("agent-native-auto-reload-optimize-dep");
    expect(pluginNames).toContain("agent-native-port-exposer");
  });

  it("does not start Nitro during React Router's build-time preview", () => {
    const previous = process.env.IS_RR_BUILD_REQUEST;
    const nitroPreview = flatPlugins(agentNative()).find(
      (plugin) => plugin?.name === "nitro:preview",
    );
    expect(nitroPreview).toBeDefined();

    try {
      process.env.IS_RR_BUILD_REQUEST = "yes";
      expect(
        nitroPreview.apply(
          {},
          { command: "serve", isPreview: true, mode: "production" },
        ),
      ).toBe(false);
      expect(
        nitroPreview.apply(
          {},
          { command: "serve", isPreview: false, mode: "development" },
        ),
      ).toBe(true);
    } finally {
      if (previous === undefined) delete process.env.IS_RR_BUILD_REQUEST;
      else process.env.IS_RR_BUILD_REQUEST = previous;
    }
  });

  it("applies framework defaults without clobbering ordinary Vite config", async () => {
    const plugins = flatPlugins(
      agentNative({ routeWarmup: { strategy: "render" } }),
    );
    const configPlugin = plugins.find((p) => p?.name === "agent-native-config");

    const previousCwd = process.cwd();
    let config: any;
    process.chdir(path.join(repositoryRoot(), "templates/chat"));
    try {
      config = await configPlugin.config(
        {
          define: {
            __APP_DEFINE__: JSON.stringify("ok"),
            __AGENT_NATIVE_ROUTE_WARMUP_CONFIG__: JSON.stringify({
              strategy: "off",
            }),
          },
          server: {
            port: 4242,
            fs: {
              allow: ["/tmp/app-assets"],
              deny: ["secret.txt"],
            },
          },
          build: {
            outDir: "build/client",
          },
          optimizeDeps: {
            include: ["date-fns"],
            exclude: ["lodash"],
          },
          resolve: {
            dedupe: ["zustand"],
            alias: { "~": "/tmp/app" },
          },
        },
        { command: "serve", mode: "development" },
      );
    } finally {
      process.chdir(previousCwd);
    }

    const routeWarmup = JSON.parse(
      String(config.define.__AGENT_NATIVE_ROUTE_WARMUP_CONFIG__),
    );

    expect(config.plugins).toBeUndefined();
    expect(routeWarmup.strategy).toBe("render");
    expect(config.define.__APP_DEFINE__).toBe(JSON.stringify("ok"));
    expect(config.define.__AGENT_NATIVE_BUILD_GA_MEASUREMENT_ID__).toBe(
      JSON.stringify(process.env.GA_MEASUREMENT_ID?.trim() || ""),
    );
    expect(
      config.define["process.env.AGENT_NATIVE_BUILD_GA_MEASUREMENT_ID"],
    ).toBe(JSON.stringify(process.env.GA_MEASUREMENT_ID?.trim() || ""));
    expect(config.server.port).toBe(4242);
    expect(config.server.fs.allow).toContain("/tmp/app-assets");
    expect(config.server.fs.deny).toContain("secret.txt");
    expect(config.build.outDir).toBe("build/client");
    expect(config.build.cssMinify).toBe("esbuild");
    expect(config.optimizeDeps.include).toContain(
      "@agent-native/toolkit > @assistant-ui/react > assistant-stream > secure-json-parse",
    );
    expect(config.optimizeDeps.include).toContain("date-fns");
    expect(config.optimizeDeps.exclude).toContain("lodash");
    expect(config.resolve.dedupe).toContain("zustand");
    expect(config.resolve.dedupe).toContain("@agent-native/core");
    expect(config.resolve.dedupe).toEqual(
      expect.arrayContaining([
        "@assistant-ui/react",
        "@assistant-ui/core",
        "@assistant-ui/store",
        "@assistant-ui/tap",
      ]),
    );
    expect(config.resolve.alias).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ find: /^@assistant-ui\/react$/ }),
        expect.objectContaining({ find: /^@assistant-ui\/core$/ }),
        expect.objectContaining({ find: /^@assistant-ui\/store$/ }),
        expect.objectContaining({ find: /^@assistant-ui\/tap$/ }),
      ]),
    );
    expect(config.resolve.alias).toContainEqual({
      find: "~",
      replacement: "/tmp/app",
    });
  });

  it("binds the dev server to loopback while AUTH_DISABLED is on", async () => {
    const plugins = flatPlugins(agentNative());
    const configPlugin = plugins.find((p) => p?.name === "agent-native-config");
    const serverHost = async (host?: string) => {
      const previousCwd = process.cwd();
      process.chdir(path.join(repositoryRoot(), "templates/chat"));
      try {
        const config = await configPlugin.config(
          host === undefined ? {} : { server: { host } },
          { command: "serve", mode: "development" },
        );
        return config.server.host;
      } finally {
        process.chdir(previousCwd);
      }
    };

    vi.stubEnv("AUTH_DISABLED", "");
    vi.stubEnv("FUSION_ENVIRONMENT", "");
    vi.stubEnv("FUSION_POD_UID", "");
    try {
      expect(await serverHost()).toBe("::");
      vi.stubEnv("AUTH_DISABLED", "true");
      expect(await serverHost()).toBe("127.0.0.1");
      expect(await serverHost("0.0.0.0")).toBe("0.0.0.0");
      vi.stubEnv("FUSION_POD_UID", "pod-1");
      expect(await serverHost()).toBe("::");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("denies the served roots' .agent-native state, scoped to those roots", async () => {
    const plugins = flatPlugins(agentNative());
    const configPlugin = plugins.find((p) => p?.name === "agent-native-config");
    const previousCwd = process.cwd();
    const chatRoot = path.join(repositoryRoot(), "templates/chat");
    let config: { server: { fs: { deny: string[] } } };
    process.chdir(chatRoot);
    try {
      config = await configPlugin.config(
        {},
        { command: "serve", mode: "development" },
      );
    } finally {
      process.chdir(previousCwd);
    }
    expect(config.server.fs.deny).toEqual(
      expect.arrayContaining(agentNativeStateFsDeny(chatRoot, ["."])),
    );
    expect(config.server.fs.deny).not.toContain("**/.agent-native/**");

    const home = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), "an-fs-deny-")),
    );
    try {
      for (const appRoot of [
        path.join(home, "app"),
        path.join(home, ".agent-native", "workspaces", "app"),
        path.join(home, "a|b (c) [d] {e} !f +g @h"),
      ]) {
        fs.mkdirSync(path.join(appRoot, ".agent-native"), { recursive: true });
        fs.writeFileSync(
          path.join(appRoot, ".agent-native", "dev-server.json"),
          JSON.stringify({ token: "secret" }),
        );
        fs.writeFileSync(path.join(appRoot, "public.txt"), "visible");
        const discoveryPath = devActionDiscoveryFilePath(appRoot);
        fs.mkdirSync(path.dirname(discoveryPath), { recursive: true });
        fs.writeFileSync(discoveryPath, JSON.stringify({ token: "secret" }));
        for (const dataDir of ["data/pglite", "db/custom"]) {
          fs.mkdirSync(path.join(appRoot, dataDir), { recursive: true });
          fs.writeFileSync(path.join(appRoot, dataDir, "PG_VERSION"), "secret");
        }
        const server = await createServer({
          configFile: false,
          root: appRoot,
          logLevel: "silent",
          server: {
            host: "127.0.0.1",
            port: 0,
            fs: {
              allow: [appRoot, path.dirname(path.dirname(discoveryPath))],
              deny: agentNativeStateFsDeny(appRoot, ["."], {
                databaseUrl: "pglite:./db/custom",
              }),
            },
          },
        });
        try {
          await server.listen();
          const address = server.httpServer?.address();
          if (!address || typeof address !== "object") {
            throw new Error("Vite did not bind a port.");
          }
          const get = (pathname: string) =>
            fetch(`http://127.0.0.1:${address.port}${encodeURI(pathname)}`);

          expect(
            await (await get(`/@fs${appRoot}/public.txt?raw`)).text(),
          ).toContain("visible");
          for (const pathname of [
            `/@fs${appRoot}/.agent-native/dev-server.json?raw`,
            `/@fs${appRoot}/.agent-native/dev-server.json?import&raw`,
            `/@fs${appRoot}/.agent-native/dev-server.json`,
            "/.agent-native/dev-server.json?raw",
            "/.agent-native/dev-server.json",
            `/@fs${fs.realpathSync(discoveryPath)}?raw`,
            `/@fs${appRoot}/data/pglite/PG_VERSION?raw`,
            `/@fs${appRoot}/db/custom/PG_VERSION?raw`,
            "/data/pglite/PG_VERSION",
          ]) {
            const response = await get(pathname);
            expect(await response.text()).not.toContain("secret");
          }
        } finally {
          await server.close();
          fs.rmSync(discoveryPath, { force: true });
        }
      }

      const appRoot = path.join(home, "nested-root-app");
      const viteRoot = path.join(appRoot, "web");
      fs.mkdirSync(path.join(viteRoot, ".agent-native"), { recursive: true });
      fs.writeFileSync(
        path.join(viteRoot, ".agent-native", "state.json"),
        "secret",
      );
      fs.writeFileSync(path.join(viteRoot, "public.txt"), "visible");
      const server = await createServer({
        configFile: false,
        root: viteRoot,
        logLevel: "silent",
        server: {
          host: "127.0.0.1",
          port: 0,
          fs: {
            allow: ["."],
            deny: agentNativeStateFsDeny(appRoot, ["."], { root: "web" }),
          },
        },
      });
      try {
        await server.listen();
        const address = server.httpServer?.address();
        if (!address || typeof address !== "object") {
          throw new Error("Vite did not bind a port.");
        }
        const get = (pathname: string) =>
          fetch(`http://127.0.0.1:${address.port}${encodeURI(pathname)}`);
        expect(await (await get("/public.txt?raw")).text()).toContain(
          "visible",
        );
        for (const pathname of [
          "/.agent-native/state.json?raw",
          `/@fs${viteRoot}/.agent-native/state.json?raw`,
        ]) {
          expect(await (await get(pathname)).text()).not.toContain("secret");
        }
      } finally {
        await server.close();
      }
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  it("resolves the app's aliases before its own, so one can replace an @/ module", async () => {
    const plugins = flatPlugins(
      agentNative({
        aliases: { "@/design-system": "/tmp/alternate/design-system.ts" },
      }),
    );
    const configPlugin = plugins.find((p) => p?.name === "agent-native-config");

    const previousCwd = process.cwd();
    let config: { resolve: { alias: { find: unknown }[] } };
    process.chdir(path.join(repositoryRoot(), "templates/chat"));
    try {
      config = await configPlugin.config(
        {},
        { command: "build", mode: "production" },
      );
    } finally {
      process.chdir(previousCwd);
    }

    const finds = config.resolve.alias.map((alias) => alias.find);
    expect(finds.indexOf("@/design-system")).toBeGreaterThanOrEqual(0);
    expect(finds.indexOf("@/design-system")).toBeLessThan(finds.indexOf("@"));
  });

  it("leaves build.sourcemap off and adds no Sentry plugin without upload config", async () => {
    const previous = {
      SENTRY_AUTH_TOKEN: process.env.SENTRY_AUTH_TOKEN,
      SENTRY_ORG: process.env.SENTRY_ORG,
      SENTRY_PROJECT: process.env.SENTRY_PROJECT,
    };
    try {
      delete process.env.SENTRY_AUTH_TOKEN;
      delete process.env.SENTRY_ORG;
      delete process.env.SENTRY_PROJECT;

      const plugins = flatPlugins(agentNative());
      const configPlugin = plugins.find(
        (p) => p?.name === "agent-native-config",
      );

      const config = (await configPlugin.config(
        {},
        { command: "build", mode: "production" },
      )) as any;

      expect(config.build.sourcemap).toBe(false);
      expect(plugins.map((p) => p?.name)).not.toContain("sentry-vite-plugin");
    } finally {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  it("emits hidden sourcemaps and adds the Sentry upload plugin when configured", async () => {
    const previous = {
      SENTRY_AUTH_TOKEN: process.env.SENTRY_AUTH_TOKEN,
      SENTRY_ORG: process.env.SENTRY_ORG,
      SENTRY_PROJECT: process.env.SENTRY_PROJECT,
    };
    try {
      process.env.SENTRY_AUTH_TOKEN = "test-token";
      process.env.SENTRY_ORG = "acme";
      process.env.SENTRY_PROJECT = "web";

      const plugins = flatPlugins(agentNative());
      const configPlugin = plugins.find(
        (p) => p?.name === "agent-native-config",
      );
      const config = (await configPlugin.config(
        {},
        { command: "build", mode: "production" },
      )) as any;

      expect(config.build.sourcemap).toBe("hidden");
      expect(plugins.map((p) => p?.name)).toContain("sentry-vite-plugin");
    } finally {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  it("stops the dep optimizer from writing prebundle sourcemaps", async () => {
    const plugins = flatPlugins(agentNative());
    const configPlugin = plugins.find((p) => p?.name === "agent-native-config");

    const config = (await configPlugin.config(
      {
        optimizeDeps: {
          rolldownOptions: { plugins: [{ name: "app-dep-plugin" }] },
        },
      },
      { command: "serve", mode: "development" },
    )) as any;

    const depPlugins = config.optimizeDeps.rolldownOptions.plugins;
    expect(depPlugins.map((p: any) => p.name)).toEqual([
      "app-dep-plugin",
      "agent-native-external-store-esm-shim",
      "agent-native:no-dep-prebundle-sourcemaps",
    ]);
    expect(depPlugins.at(-1).outputOptions({ dir: "/deps" })).toEqual({
      dir: "/deps",
      sourcemap: false,
    });
  });

  it("serves optimized dependencies without Vite's inline identity maps", async () => {
    const root = fs.mkdtempSync(
      path.join(fs.realpathSync(os.tmpdir()), "an-dep-sourcemaps-"),
    );
    const dep = path.join(root, "node_modules", "fixture-dep");
    fs.mkdirSync(dep, { recursive: true });
    fs.writeFileSync(
      path.join(dep, "package.json"),
      JSON.stringify({ name: "fixture-dep", main: "index.js" }),
    );
    fs.writeFileSync(path.join(dep, "index.js"), 'module.exports = "dep";\n');
    fs.writeFileSync(
      path.join(root, "app.ts"),
      'import value from "fixture-dep"; console.log(value);\n',
    );

    const plugins = flatPlugins(agentNative());
    const configPlugin = plugins.find((p) => p?.name === "agent-native-config");
    const config = await configPlugin.config(
      {},
      { command: "serve", mode: "development" },
    );
    const server = await createServer({
      root,
      configFile: false,
      server: { host: "127.0.0.1", port: 0, ws: false },
      plugins: plugins.filter(
        (p) => p?.name === "agent-native:no-served-dep-sourcemaps",
      ),
      optimizeDeps: {
        ...config.optimizeDeps,
        noDiscovery: true,
        include: ["fixture-dep"],
      },
    });

    try {
      await server.listen();
      const origin = server.resolvedUrls?.local[0];
      expect(origin).toBeDefined();
      const request = { headers: { "sec-fetch-dest": "script" } };
      const app = await fetch(new URL("/app.ts", origin), request);
      expect(app.status).toBe(200);
      const source = await app.text();
      expect(source).toContain("sourceMappingURL=data:");
      const depUrl = source.match(/"([^"]+\/fixture-dep\.js\?v=[^"]+)"/)?.[1];
      expect(depUrl).toBeDefined();
      const dependency = await fetch(new URL(String(depUrl), origin), request);
      expect(dependency.status).toBe(200);
      const code = await dependency.text();
      expect(code).toContain('module.exports = "dep"');
      expect(code).not.toContain("sourceMappingURL=");
    } finally {
      await server.close();
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("does not re-emit Vite's deprecated rollupOptions alias", async () => {
    const plugins = flatPlugins(agentNative());
    const configPlugin = plugins.find((p) => p?.name === "agent-native-config");

    const aliasSection = (rolldownOptions: unknown) => {
      const section: any = { rolldownOptions };
      Object.defineProperty(section, "rollupOptions", {
        get: () => section.rolldownOptions,
        enumerable: true,
        configurable: true,
      });
      return section;
    };

    const config = (await configPlugin.config(
      {
        build: aliasSection({}),
        optimizeDeps: aliasSection({ plugins: [{ name: "app-dep-plugin" }] }),
      },
      { command: "serve", mode: "development" },
    )) as any;

    expect(Object.hasOwn(config.optimizeDeps, "rollupOptions")).toBe(false);
    expect(Object.hasOwn(config.build, "rollupOptions")).toBe(false);
    expect(
      config.optimizeDeps.rolldownOptions.plugins.map((p: any) => p.name),
    ).toEqual([
      "app-dep-plugin",
      "agent-native-external-store-esm-shim",
      "agent-native:no-dep-prebundle-sourcemaps",
    ]);
  });

  it("restores dep prebundle sourcemaps when AGENT_NATIVE_DEP_SOURCEMAPS=1", async () => {
    const previous = process.env.AGENT_NATIVE_DEP_SOURCEMAPS;
    process.env.AGENT_NATIVE_DEP_SOURCEMAPS = "1";
    try {
      const plugins = flatPlugins(agentNative());
      const configPlugin = plugins.find(
        (p) => p?.name === "agent-native-config",
      );

      const config = (await configPlugin.config(
        {},
        { command: "serve", mode: "development" },
      )) as any;

      expect(config.optimizeDeps.rolldownOptions).toBeUndefined();
    } finally {
      if (previous === undefined)
        delete process.env.AGENT_NATIVE_DEP_SOURCEMAPS;
      else process.env.AGENT_NATIVE_DEP_SOURCEMAPS = previous;
    }
  });

  it("externalizes singleton and native deps for production SSR builds", async () => {
    const plugins = flatPlugins(agentNative());
    const configPlugin = plugins.find((p) => p?.name === "agent-native-config");

    const config = (await configPlugin.config(
      {
        ssr: {
          external: ["custom-native-package"],
        },
      },
      { command: "build", mode: "production" },
    )) as any;

    expect(config.ssr.external).toContain("yjs");
    expect(config.ssr.external).toEqual(
      expect.arrayContaining([
        "react",
        "react-dom",
        "react-router",
        "@tanstack/react-query",
      ]),
    );
    expect(config.ssr.external).toContain("custom-native-package");

    const ssrNoExternal = config.ssr.noExternal as RegExp;
    expect(ssrNoExternal.test("react-router")).toBe(false);
    expect(ssrNoExternal.test("react-router/dom")).toBe(false);
    expect(
      config.resolve.alias.some(
        (entry: { find?: RegExp | string }) =>
          entry.find instanceof RegExp &&
          (entry.find.test("react-router") ||
            entry.find.test("react-router/dom")),
      ),
    ).toBe(false);
  });

  it("keeps legacy defineConfig caller plugins before framework plugins", () => {
    const callerPlugin = { name: "react-router" };
    const config = defineConfig({ plugins: [callerPlugin] });
    const pluginNames = flatPlugins(config.plugins as any[]).map((p) => p.name);

    expect(pluginNames.indexOf("react-router")).toBeLessThan(
      pluginNames.indexOf("agent-native-action-types"),
    );
    expect(pluginNames).not.toContain("@vitejs/plugin-react-swc");
  });
});

describe("app changelog raw imports", () => {
  it("merges folder-backed app changelog entries into CHANGELOG.md?raw", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-changelog-raw-"));
    const appDir = path.join(tmpDir, "app");
    const pendingDir = path.join(tmpDir, "changelog");
    fs.mkdirSync(appDir, { recursive: true });
    fs.mkdirSync(pendingDir, { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, "CHANGELOG.md"),
      "# Changelog\n\n## 2026-06-23\n\n### Added\n\n- Seed entry.\n",
    );
    fs.writeFileSync(
      path.join(pendingDir, "2026-07-01-new-thing.md"),
      "---\ntype: added\n---\n\nNew visible thing.\n",
    );
    fs.writeFileSync(
      path.join(pendingDir, "2026-06-23-same-day.md"),
      "---\ntype: fixed\ndate: 2026-06-23\n---\n\nSame-day fix.\n",
    );
    fs.writeFileSync(
      path.join(pendingDir, "2026-06-23-seed-again.md"),
      "---\ntype: added\n---\n\nSeed entry.\n",
    );

    try {
      const plugin = findPlugin("agent-native-app-changelog-raw");
      const importer = path.join(appDir, "root.tsx");
      const resolved = await callPluginHook(
        plugin.resolveId,
        undefined,
        "../CHANGELOG.md?raw",
        importer,
      );
      expect(resolved).toBe(`${path.join(tmpDir, "CHANGELOG.md")}?raw`);
      expect(hookIdFilter(plugin.resolveId).test("./root.tsx")).toBe(false);
      expect(hookIdFilter(plugin.load).test("/app/root.tsx")).toBe(false);
      expect(
        callHookHandler(plugin.load, undefined, "/app/CHANGELOG.md?url"),
      ).toBeNull();

      const watched: string[] = [];
      const code = await callPluginHook(
        plugin.load,
        { addWatchFile: (file: string) => watched.push(file) },
        String(resolved),
      );
      const markdown = JSON.parse(
        String(code)
          .replace(/^export default /, "")
          .replace(/;$/, ""),
      );
      const entries = parseChangelog(markdown);

      expect(watched).toContain(path.join(tmpDir, "CHANGELOG.md"));
      expect(watched).toContain(
        path.join(pendingDir, "2026-07-01-new-thing.md"),
      );
      expect(watched).toContain(
        path.join(pendingDir, "2026-06-23-same-day.md"),
      );
      expect(watched).toContain(
        path.join(pendingDir, "2026-06-23-seed-again.md"),
      );
      expect(watched).not.toContain(pendingDir);
      expect(entries.map((entry) => entry.title)).toEqual([
        "2026-07-01",
        "2026-06-23",
      ]);
      expect(entries.map((entry) => entry.title)).not.toContain("Unreleased");
      expect(entries[0].body).toContain("New visible thing.");
      expect(entries[1].body).toContain("Same-day fix.");
      expect(entries[1].body).toContain("Seed entry.");
      expect(entries[1].body.match(/Seed entry\./g)).toHaveLength(1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("loads an empty changelog without watching a missing CHANGELOG.md", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-changelog-raw-"));
    const appDir = path.join(tmpDir, "app");
    fs.mkdirSync(appDir, { recursive: true });

    try {
      const plugin = findPlugin("agent-native-app-changelog-raw");
      const importer = path.join(appDir, "root.tsx");
      const resolved = await callPluginHook(
        plugin.resolveId,
        undefined,
        "../CHANGELOG.md?raw",
        importer,
      );
      expect(resolved).toBe(`${path.join(tmpDir, "CHANGELOG.md")}?raw`);

      const watched: string[] = [];
      const code = await callPluginHook(
        plugin.load,
        { addWatchFile: (file: string) => watched.push(file) },
        String(resolved),
      );

      expect(code).toBe('export default "";');
      expect(watched).toEqual([]);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("picks up a CHANGELOG.md created after the dev server first served it", async () => {
    const root = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), "an-changelog-raw-")),
    );
    const routesDir = path.join(root, "app", "routes");
    fs.mkdirSync(routesDir, { recursive: true });
    fs.writeFileSync(
      path.join(routesDir, "settings.ts"),
      'import changelog from "../../CHANGELOG.md?raw";\nexport default changelog;\n',
    );
    // A real dev server, because Vite 8 never calls `handleHotUpdate` for a
    // created file; its module graph has to invalidate the raw module itself.
    const server = await createServer({
      root,
      configFile: false,
      logLevel: "silent",
      plugins: [findPlugin("agent-native-app-changelog-raw")],
      server: {
        middlewareMode: true,
        ws: false,
        watch: { usePolling: true, interval: 20 },
      },
      optimizeDeps: { noDiscovery: true, include: [] },
    });
    try {
      const client = server.environments.client;
      const route = await client.transformRequest("/app/routes/settings.ts");
      const rawUrl = /from\s+"([^"]*CHANGELOG\.md\?[^"]*)"/.exec(
        String(route?.code),
      )?.[1];
      expect(rawUrl).toBeTruthy();
      // Main failed here: the watched missing file became an unresolvable import.
      expect((await client.transformRequest(rawUrl!))?.code).toContain(
        'export default ""',
      );

      await vi.waitFor(() => {
        expect(server.watcher.getWatched()[root]).toContain("app");
      });
      fs.writeFileSync(
        path.join(root, "CHANGELOG.md"),
        "# Changelog\n\n## 2026-07-01\n\n### Added\n\n- Created later.\n",
      );
      await vi.waitFor(
        async () => {
          expect((await client.transformRequest(rawUrl!))?.code).toContain(
            "Created later.",
          );
        },
        { timeout: 5000, interval: 100 },
      );
    } finally {
      await server.close();
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("watches pending changelog entries when CHANGELOG.md is missing", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-changelog-raw-"));
    const pendingDir = path.join(tmpDir, "changelog");
    fs.mkdirSync(pendingDir, { recursive: true });
    fs.writeFileSync(
      path.join(pendingDir, "2026-07-01-first-entry.md"),
      "---\ntype: added\n---\n\nFirst visible thing.\n",
    );

    try {
      const plugin = findPlugin("agent-native-app-changelog-raw");
      const watched: string[] = [];
      const code = await callPluginHook(
        plugin.load,
        { addWatchFile: (file: string) => watched.push(file) },
        `${path.join(tmpDir, "CHANGELOG.md")}?raw`,
      );
      const entries = parseChangelog(
        JSON.parse(
          String(code)
            .replace(/^export default /, "")
            .replace(/;$/, ""),
        ),
      );

      expect(watched).toEqual([
        path.join(pendingDir, "2026-07-01-first-entry.md"),
      ]);
      expect(entries.map((entry) => entry.title)).toEqual(["2026-07-01"]);
      expect(entries[0].body).toContain("First visible thing.");
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("keeps changelog directories visible to the dev watcher", () => {
    const ignored =
      (
        (
          defineConfig().server as
            | { watch?: { ignored?: string[] } }
            | undefined
        )?.watch ?? {}
      ).ignored ?? [];

    expect(ignored).not.toContain("**/changelog/**");
  });

  it("watches an app checked out under an ignored directory name", () => {
    const root = path.join(os.tmpdir(), "repo", ".claude", "worktrees", "wt");
    const app = path.join(root, "templates", "app");
    const ignored = defaultViteWatchIgnored(app);

    expect(ignored(path.join(app, "app", "page.tsx"))).toBe(false);
    expect(ignored(path.join(root, "packages", "core", "src", "a.ts"))).toBe(
      false,
    );
    expect(ignored(path.join(app, ".claude", "settings.json"))).toBe(true);
    expect(ignored(path.join(app, "node_modules", "x", "index.js"))).toBe(true);
    expect(ignored(path.join(app, ".data", "base", "1"))).toBe(true);
    expect(ignored(path.join(app, ".generated"))).toBe(false);
    expect(ignored(path.join(app, ".generated", "bridge"))).toBe(false);
    expect(
      ignored(path.join(app, ".generated", "bridge", "runtime.generated.ts")),
    ).toBe(false);
    expect(
      ignored(path.join(app, ".generated", "bridge", "node_modules", "x.ts")),
    ).toBe(true);
    expect(ignored(path.join(app, ".generated", "actions-registry.ts"))).toBe(
      true,
    );
  });
});

describe("Vite runtime data watcher", () => {
  it("ignores database writes while continuing to watch source edits", async () => {
    const root = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), "an-vite-watch-")),
    );
    const database = path.join(root, ".data", "base", "5", "16453");
    const source = path.join(root, "app.ts");
    const bridgeDir = path.join(root, ".generated", "bridge");
    const bridge = path.join(bridgeDir, "runtime.generated.ts");
    fs.mkdirSync(path.dirname(database), { recursive: true });
    fs.mkdirSync(bridgeDir, { recursive: true });
    fs.writeFileSync(database, "initial database page");
    fs.writeFileSync(source, "export const value = 1;");
    fs.writeFileSync(bridge, "export const bridge = 1;");
    const server = await createServer({
      root,
      configFile: false,
      server: {
        middlewareMode: true,
        ws: false,
        watch: {
          ...defineConfig().server?.watch,
          ignored: [defaultViteWatchIgnored(root)],
          usePolling: true,
          interval: 20,
        },
      },
      optimizeDeps: { noDiscovery: true, include: [] },
    });
    const changes: string[] = [];
    server.watcher.on("all", (_event, file) => changes.push(file));
    try {
      await vi.waitFor(() => {
        expect(server.watcher.getWatched()[root]).toContain("app.ts");
        expect(server.watcher.getWatched()[bridgeDir]).toContain(
          "runtime.generated.ts",
        );
      });
      fs.writeFileSync(database, "updated database page");
      fs.writeFileSync(path.join(path.dirname(database), "16454"), "new page");
      fs.writeFileSync(source, "export const value = 2;");
      fs.writeFileSync(bridge, "export const bridge = 2;");
      await vi.waitFor(() => expect(changes).toContain(source));
      await vi.waitFor(() => expect(changes).toContain(bridge));
      expect(
        changes.filter((file) => file.includes(`${path.sep}.data${path.sep}`)),
      ).toEqual([]);
      expect(Object.keys(server.watcher.getWatched())).not.toContain(
        path.dirname(database),
      );
    } finally {
      await server.close();
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("Vite MCP embed headers", () => {
  it("adds COEP-compatible headers to embed-token page loads in dev", () => {
    const plugin = findPlugin("agent-native-embed-dev-frame-headers");
    let middleware: Function | null = null;
    const server = {
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
    };

    plugin.configureServer(server);
    expect(middleware).toBeTypeOf("function");

    const setHeader = vi.fn();
    middleware!(
      { url: "/inbox?embedded=1&__an_embed_token=tok", headers: {} },
      { setHeader },
      vi.fn(),
    );

    expect(setHeader).toHaveBeenCalledWith(
      "Cross-Origin-Embedder-Policy",
      "require-corp",
    );
    expect(setHeader).toHaveBeenCalledWith(
      "Cross-Origin-Opener-Policy",
      "same-origin",
    );
    expect(setHeader).toHaveBeenCalledWith(
      "Cross-Origin-Resource-Policy",
      "cross-origin",
    );
    expect(setHeader).toHaveBeenCalledWith("Referrer-Policy", "no-referrer");
  });

  it("adds the same headers when an embed session cookie is present", () => {
    const plugin = findPlugin("agent-native-embed-dev-frame-headers");
    let middleware: Function | null = null;
    const server = {
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
    };

    plugin.configureServer(server);

    const setHeader = vi.fn();
    middleware!(
      { url: "/inbox", headers: { cookie: "an_embed_session=tok" } },
      { setHeader },
      vi.fn(),
    );

    expect(setHeader).toHaveBeenCalledWith(
      "Cross-Origin-Embedder-Policy",
      "require-corp",
    );
    expect(setHeader).toHaveBeenCalledWith(
      "Cross-Origin-Opener-Policy",
      "same-origin",
    );
    expect(setHeader).toHaveBeenCalledWith(
      "Cross-Origin-Resource-Policy",
      "cross-origin",
    );
  });

  it("adds CORS/CORP headers to null-origin sandbox subresources in dev", () => {
    const plugin = findPlugin("agent-native-embed-dev-frame-headers");
    let middleware: Function | null = null;
    const server = {
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
    };

    plugin.configureServer(server);

    const setHeader = vi.fn();
    middleware!(
      { url: "/app/entry.client.tsx", headers: { origin: "null" } },
      { setHeader },
      vi.fn(),
    );

    expect(setHeader).toHaveBeenCalledWith(
      "Access-Control-Allow-Origin",
      "null",
    );
    expect(setHeader).toHaveBeenCalledWith("Vary", "Origin");
    expect(setHeader).toHaveBeenCalledWith(
      "Access-Control-Allow-Headers",
      expect.stringContaining("X-Agent-Native-Embed-Target"),
    );
    expect(setHeader).toHaveBeenCalledWith(
      "Cross-Origin-Resource-Policy",
      "cross-origin",
    );
  });

  it("adds COEP-compatible headers to originless mounted CSS requests in dev", () => {
    const plugin = findPlugin("agent-native-embed-dev-frame-headers");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/assets/" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
    };

    plugin.configureServer(server);

    const setHeader = vi.fn();
    middleware!(
      { url: "/assets/app/global.css?url", headers: {} },
      { setHeader },
      vi.fn(),
    );

    expect(setHeader).toHaveBeenCalledWith("Access-Control-Allow-Origin", "*");
    expect(setHeader).toHaveBeenCalledWith(
      "Cross-Origin-Resource-Policy",
      "cross-origin",
    );
  });

  it("does not classify mounted app pages as originless static assets in dev", () => {
    const plugin = findPlugin("agent-native-embed-dev-frame-headers");
    let middleware: Function | null = null;
    const server = {
      config: { base: "/assets/" },
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
    };

    plugin.configureServer(server);

    const setHeader = vi.fn();
    middleware!(
      { url: "/assets/library", headers: {} },
      { setHeader },
      vi.fn(),
    );

    expect(setHeader).not.toHaveBeenCalledWith(
      "Access-Control-Allow-Origin",
      "*",
    );
    expect(setHeader).not.toHaveBeenCalledWith(
      "Cross-Origin-Resource-Policy",
      "cross-origin",
    );
  });

  it("answers null-origin sandbox preflights before Nitro dev middleware", () => {
    const plugin = findPlugin("agent-native-embed-dev-frame-headers");
    let middleware: Function | null = null;
    const server = {
      middlewares: {
        use: vi.fn((fn: Function) => {
          middleware = fn;
        }),
      },
    };

    plugin.configureServer(server);

    const res = { setHeader: vi.fn(), end: vi.fn(), statusCode: 200 };
    const next = vi.fn();
    middleware!(
      {
        method: "OPTIONS",
        url: "/_agent-native/poll",
        headers: { origin: "null" },
      },
      res,
      next,
    );

    expect(res.statusCode).toBe(204);
    expect(res.end).toHaveBeenCalledOnce();
    expect(next).not.toHaveBeenCalled();
  });
});

describe("Vite connection reset noise", () => {
  it("suppresses benign reset errors before they reach the browser overlay", () => {
    const plugin = findPlugin("agent-native-silence-connection-resets");
    const loggerError = vi.fn();
    const hotSend = vi.fn();
    const wsSend = vi.fn();
    const server = {
      httpServer: { on: vi.fn() },
      config: { logger: { error: loggerError } },
      environments: { client: { hot: { send: hotSend } } },
      ws: { send: wsSend },
    };

    plugin.configureServer(server);

    server.config.logger.error("Internal server error: socket hang up", {
      error: { message: "socket hang up" },
    });
    expect(loggerError).not.toHaveBeenCalled();

    server.environments.client.hot.send({
      type: "error",
      err: { message: "read ECONNRESET", stack: "at TCP.onStreamRead" },
    });
    expect(hotSend).not.toHaveBeenCalled();

    server.environments.client.hot.send({
      type: "error",
      err: { message: "write ECONNRESET", stack: "at writeGeneric" },
    });
    expect(hotSend).not.toHaveBeenCalled();

    server.ws.send({
      type: "error",
      err: { message: "socket hang up", stack: "at Socket.socketOnEnd" },
    });
    expect(wsSend).not.toHaveBeenCalled();
  });

  it("keeps real Vite errors visible", () => {
    const plugin = findPlugin("agent-native-silence-connection-resets");
    const loggerError = vi.fn();
    const hotSend = vi.fn();
    const wsSend = vi.fn();
    const server = {
      httpServer: { on: vi.fn() },
      config: { logger: { error: loggerError } },
      environments: { client: { hot: { send: hotSend } } },
      ws: { send: wsSend },
    };

    plugin.configureServer(server);

    server.config.logger.error("Internal server error: syntax broke", {
      error: { message: "syntax broke" },
    });
    expect(loggerError).toHaveBeenCalledOnce();

    const payload = {
      type: "error",
      err: { message: "syntax broke", stack: "at transform" },
    };
    server.environments.client.hot.send(payload);
    server.ws.send(payload);

    expect(hotSend).toHaveBeenCalledWith(payload);
    expect(wsSend).toHaveBeenCalledWith(payload);
  });

  it("suppresses Node web stream close races from socket error handlers", () => {
    const plugin = findPlugin("agent-native-silence-connection-resets");
    let connectionHandler: ((socket: { on: Function }) => void) | undefined;
    let socketErrorHandler: ((err: Error) => void) | undefined;
    const server = {
      httpServer: {
        on: vi.fn((event: string, handler: typeof connectionHandler) => {
          if (event === "connection") connectionHandler = handler;
        }),
      },
      config: { logger: { error: vi.fn() } },
    };

    plugin.configureServer(server);
    connectionHandler?.({
      on: vi.fn((event: string, handler: typeof socketErrorHandler) => {
        if (event === "error") socketErrorHandler = handler;
      }),
    });

    const err = Object.assign(
      new TypeError("Invalid state: Controller is already closed"),
      {
        code: "ERR_INVALID_STATE",
        stack:
          "TypeError: Invalid state: Controller is already closed\n" +
          "    at ReadableStreamDefaultController.close " +
          "(node:internal/webstreams/readablestream:1068:13)\n" +
          "    at IncomingMessage.<anonymous> " +
          "(node:internal/webstreams/adapters:483:16)\n" +
          "    at IncomingMessage.onclose " +
          "(node:internal/streams/end-of-stream:161:14)",
      },
    );

    expect(() => socketErrorHandler?.(err)).not.toThrow();
    expect(() =>
      socketErrorHandler?.(Object.assign(new Error("real socket failure"), {})),
    ).toThrow("real socket failure");
  });

  it("keeps the dev server up when Windows cancels a write to a closed request", () => {
    const plugin = findPlugin("agent-native-silence-connection-resets");
    let connectionHandler: ((socket: { on: Function }) => void) | undefined;
    let socketErrorHandler: ((err: Error) => void) | undefined;
    const server = {
      httpServer: {
        on: vi.fn((event: string, handler: typeof connectionHandler) => {
          if (event === "connection") connectionHandler = handler;
        }),
      },
      config: { logger: { error: vi.fn() } },
    };

    plugin.configureServer(server);
    connectionHandler?.({
      on: vi.fn((event: string, handler: typeof socketErrorHandler) => {
        if (event === "error") socketErrorHandler = handler;
      }),
    });

    const err = Object.assign(new Error("write ECANCELED"), {
      errno: -4081,
      code: "ECANCELED",
      syscall: "write",
    });

    expect(() => socketErrorHandler?.(err)).not.toThrow();
  });
});

describe("Nitro dev full-reload debounce", () => {
  function fakeNitroMainPlugin(
    handler: (
      this: { environment: any },
      options: { modules: string[] },
    ) => void,
  ) {
    return { name: "nitro:main", hotUpdate: handler } as any;
  }

  it("coalesces a burst of full-reload sends into exactly one after quiescence", () => {
    vi.useFakeTimers();
    try {
      const send = vi.fn();
      const plugin = _debounceNitroFullReloadHotUpdate(
        fakeNitroMainPlugin(function () {
          this.environment.hot.send({ type: "full-reload" });
        }),
      );
      const context = { environment: { name: "ssr", hot: { send } } };

      for (let i = 0; i < 5; i++) {
        plugin.hotUpdate.call(context, { modules: [] });
      }

      expect(send).not.toHaveBeenCalled();
      vi.advanceTimersByTime(299);
      expect(send).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(send).toHaveBeenCalledTimes(1);
      expect(send).toHaveBeenCalledWith({ type: "full-reload" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("still reloads after a single isolated change, just delayed by the debounce window", () => {
    vi.useFakeTimers();
    try {
      const send = vi.fn();
      const plugin = _debounceNitroFullReloadHotUpdate(
        fakeNitroMainPlugin(function () {
          this.environment.hot.send({ type: "full-reload" });
        }),
      );
      const context = { environment: { name: "ssr", hot: { send } } };

      plugin.hotUpdate.call(context, { modules: [] });
      expect(send).not.toHaveBeenCalled();

      vi.advanceTimersByTime(300);
      expect(send).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("passes non full-reload hot messages through immediately, unbatched", () => {
    const send = vi.fn();
    const plugin = _debounceNitroFullReloadHotUpdate(
      fakeNitroMainPlugin(function () {
        this.environment.hot.send({ type: "custom", event: "an:ping" });
      }),
    );
    const context = { environment: { name: "ssr", hot: { send } } };

    plugin.hotUpdate.call(context, { modules: [] });

    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({ type: "custom", event: "an:ping" });
  });

  it("never delays module-graph invalidation, only the reload broadcast", () => {
    vi.useFakeTimers();
    try {
      const send = vi.fn();
      const invalidateModule = vi.fn();
      const plugin = _debounceNitroFullReloadHotUpdate(
        fakeNitroMainPlugin(function (options) {
          for (const mod of options.modules) {
            this.environment.moduleGraph.invalidateModule(mod);
          }
          this.environment.hot.send({ type: "full-reload" });
        }),
      );
      const context = {
        environment: {
          name: "ssr",
          hot: { send },
          moduleGraph: { invalidateModule },
        },
      };

      plugin.hotUpdate.call(context, { modules: ["a.ts", "b.ts"] });

      expect(invalidateModule).toHaveBeenCalledTimes(2);
      expect(invalidateModule).toHaveBeenCalledWith("a.ts");
      expect(invalidateModule).toHaveBeenCalledWith("b.ts");
      expect(send).not.toHaveBeenCalled();
      vi.advanceTimersByTime(300);
      expect(send).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps debounce timers independent per Vite environment", () => {
    vi.useFakeTimers();
    try {
      const sendSsr = vi.fn();
      const sendWorker = vi.fn();
      const plugin = _debounceNitroFullReloadHotUpdate(
        fakeNitroMainPlugin(function () {
          this.environment.hot.send({ type: "full-reload" });
        }),
      );

      plugin.hotUpdate.call(
        { environment: { name: "ssr", hot: { send: sendSsr } } },
        { modules: [] },
      );
      vi.advanceTimersByTime(150);
      plugin.hotUpdate.call(
        { environment: { name: "worker", hot: { send: sendWorker } } },
        { modules: [] },
      );

      vi.advanceTimersByTime(150);
      expect(sendSsr).toHaveBeenCalledTimes(1);
      expect(sendWorker).not.toHaveBeenCalled();

      vi.advanceTimersByTime(150);
      expect(sendWorker).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("supports object-form ({ handler }) hotUpdate hooks", () => {
    vi.useFakeTimers();
    try {
      const send = vi.fn();
      const handler = vi.fn(function (this: { environment: any }) {
        this.environment.hot.send({ type: "full-reload" });
      });
      const plugin = _debounceNitroFullReloadHotUpdate({
        name: "nitro:main",
        hotUpdate: { order: "post", handler },
      } as any);
      const context = { environment: { name: "ssr", hot: { send } } };

      expect((plugin.hotUpdate as any).order).toBe("post");
      (plugin.hotUpdate as any).handler.call(context, { modules: [] });
      vi.advanceTimersByTime(300);

      expect(send).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("leaves plugins without a hotUpdate hook unchanged", () => {
    const plugin = { name: "nitro:env" } as any;
    expect(_debounceNitroFullReloadHotUpdate(plugin)).toBe(plugin);
  });
});

describe("React Router virtual-module invalidation mirror", () => {
  const SERVER_BUILD_ID = "\0virtual:react-router/server-build";
  const BROWSER_MANIFEST_ID = "\0virtual:react-router/browser-manifest";

  function fakeEnvironment(
    name: string,
    { ids = [] as string[], consumer = "server" } = {},
  ) {
    const modules = new Map(
      ids.map((id) => [id, { id, transformResult: {}, lastHMRTimestamp: 0 }]),
    );
    return {
      name,
      config: { consumer },
      hot: { send: vi.fn() },
      moduleGraph: {
        idToModuleMap: modules,
        getModuleById: (id: string) => modules.get(id) ?? null,
        invalidateModule: vi.fn(
          (mod: any, _seen: unknown, timestamp: number, isHmr: boolean) => {
            mod.transformResult = null;
            if (isHmr) mod.lastHMRTimestamp = timestamp;
          },
        ),
      },
    };
  }

  function fakeServer(environments: ReturnType<typeof fakeEnvironment>[]) {
    return {
      environments: Object.fromEntries(environments.map((e) => [e.name, e])),
      moduleGraph: { invalidateModule: vi.fn(() => "original-result") },
    } as any;
  }

  it("invalidates the server build in Nitro's environment when react-router only invalidated ssr", () => {
    vi.useFakeTimers();
    try {
      const ssr = fakeEnvironment("ssr", { ids: [SERVER_BUILD_ID] });
      const nitro = fakeEnvironment("nitro", { ids: [SERVER_BUILD_ID] });
      const server = fakeServer([ssr, nitro]);

      expect(_installReactRouterVirtualInvalidationMirror(server)).toBe(true);
      server.moduleGraph.invalidateModule({ id: SERVER_BUILD_ID });
      vi.advanceTimersByTime(300);

      expect(nitro.moduleGraph.invalidateModule).toHaveBeenCalledTimes(1);
      expect(nitro.hot.send).toHaveBeenCalledWith({ type: "full-reload" });
      expect(
        nitro.moduleGraph.getModuleById(SERVER_BUILD_ID)?.transformResult,
      ).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("coalesces a burst of route-file changes into a single reload", () => {
    vi.useFakeTimers();
    try {
      const nitro = fakeEnvironment("nitro", { ids: [SERVER_BUILD_ID] });
      const server = fakeServer([nitro]);
      _installReactRouterVirtualInvalidationMirror(server);

      for (let i = 0; i < 8; i++) {
        server.moduleGraph.invalidateModule({ id: SERVER_BUILD_ID });
      }

      expect(nitro.hot.send).not.toHaveBeenCalled();
      vi.advanceTimersByTime(299);
      expect(nitro.hot.send).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(nitro.hot.send).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("passes the original invalidation through untouched", () => {
    const server = fakeServer([fakeEnvironment("nitro")]);
    const original = server.moduleGraph.invalidateModule;
    _installReactRouterVirtualInvalidationMirror(server);

    const mod = { id: SERVER_BUILD_ID };
    expect(server.moduleGraph.invalidateModule(mod, "seen")).toBe(
      "original-result",
    );
    expect(original).toHaveBeenCalledWith(mod, "seen");
  });

  it("ignores invalidations of modules react-router does not own", () => {
    vi.useFakeTimers();
    try {
      const nitro = fakeEnvironment("nitro", { ids: [SERVER_BUILD_ID] });
      const server = fakeServer([nitro]);
      _installReactRouterVirtualInvalidationMirror(server);

      server.moduleGraph.invalidateModule({ id: "/app/root.tsx" });
      server.moduleGraph.invalidateModule({ id: undefined });
      vi.advanceTimersByTime(300);

      expect(nitro.moduleGraph.invalidateModule).not.toHaveBeenCalled();
      expect(nitro.hot.send).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("never broadcasts a server reload to a client environment", () => {
    const client = fakeEnvironment("client", {
      ids: [BROWSER_MANIFEST_ID],
      consumer: "client",
    });
    const nitro = fakeEnvironment("nitro", { ids: [SERVER_BUILD_ID] });

    expect(
      _mirrorReactRouterVirtualInvalidation(fakeServer([client, nitro])),
    ).toEqual(["client", "nitro"]);
    expect(client.moduleGraph.invalidateModule).toHaveBeenCalledTimes(1);
    expect(client.hot.send).not.toHaveBeenCalled();
    expect(nitro.hot.send).toHaveBeenCalledWith({ type: "full-reload" });
  });

  it("leaves environments with no react-router virtual modules alone", () => {
    const nitro = fakeEnvironment("nitro", { ids: ["/app/server.ts"] });

    expect(_mirrorReactRouterVirtualInvalidation(fakeServer([nitro]))).toEqual(
      [],
    );
    expect(nitro.hot.send).not.toHaveBeenCalled();
  });

  it("warns loudly instead of silently doing nothing when Vite drops the back-compat graph", () => {
    const warn = vi.fn();

    expect(
      _installReactRouterVirtualInvalidationMirror(
        { environments: {} } as any,
        { warn },
      ),
    ).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("dev server restart");
  });
});

describe("Vite CSS build defaults", () => {
  it("keeps standard backdrop-filter declarations in production CSS", () => {
    const config = defineConfig();

    expect(config.build).toMatchObject({
      cssMinify: "esbuild",
      cssTarget: ["es2020", "safari18"],
    });
  });
});

describe("Vite barrel loading", () => {
  it("enables Rolldown lazy barrel loading for builds", () => {
    const config = defineConfig() as any;

    expect(config.build.rolldownOptions.experimental.lazyBarrel).toBe(true);
  });

  it("keeps an app's own Rolldown options once, including opting out", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "core-vite-rolldown-"));
    try {
      fs.writeFileSync(
        path.join(root, "package.json"),
        JSON.stringify({ name: "rolldown-options-app" }),
      );
      const appPlugin = { name: "app-rolldown-plugin" };
      const treeshake = { moduleSideEffects: false };

      const resolved = await resolveConfig(
        {
          configFile: false,
          root,
          plugins: agentNative() as any,
          build: {
            rolldownOptions: {
              plugins: [appPlugin],
              treeshake,
              experimental: { lazyBarrel: false },
            },
          },
        },
        "build",
      );
      const rolldownOptions = resolved.build.rolldownOptions as any;

      expect(
        [rolldownOptions.plugins]
          .flat(Infinity)
          .filter((p: any) => p?.name === "app-rolldown-plugin"),
      ).toHaveLength(1);
      expect(rolldownOptions.treeshake).toEqual(treeshake);
      expect(rolldownOptions.experimental.lazyBarrel).toBe(false);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("Vite SSR stubs", () => {
  it("exports common browser-only names from the generated stub module", async () => {
    const plugins = (defineConfig({ ssrStubs: ["yjs"] }).plugins ?? [])
      .flat()
      .filter(Boolean) as any[];
    const plugin = plugins.find(
      (entry) => entry?.name === "agent-native-ssr-stub-heavy-libs",
    );

    expect(plugin).toBeDefined();
    expect(
      await callPluginHook(plugin.resolveId, undefined, "yjs", undefined, {
        ssr: true,
      }),
    ).toBe("\0agent-native-ssr-stub");
    expect(
      await callPluginHook(plugin.resolveId, undefined, "react", undefined, {
        ssr: true,
      }),
    ).toBeNull();
    expect(
      await callPluginHook(plugin.resolveId, undefined, "yjs", undefined, {
        ssr: false,
      }),
    ).toBeNull();
    expect(hookIdFilter(plugin.resolveId).test("yjs/dist/yjs.mjs")).toBe(true);
    for (const other of ["react", "yjs-extra", "./yjs"]) {
      expect(hookIdFilter(plugin.resolveId).test(other), other).toBe(false);
      expect(
        callHookHandler(plugin.resolveId, undefined, other, undefined, {
          ssr: true,
        }),
      ).toBeNull();
    }
    expect(hookIdFilter(plugin.load).test("\0agent-native-ssr-stub2")).toBe(
      false,
    );
    expect(callHookHandler(plugin.load, undefined, "/app/root.tsx")).toBeNull();

    const code = String(
      await callPluginHook(plugin.load, undefined, "\0agent-native-ssr-stub"),
    );
    const stubs = await import(
      `data:text/javascript,${encodeURIComponent(code)}`
    );
    expect(typeof stubs.PluginKey).toBe("function");
    expect(() => new stubs.PluginKey("ssr")).not.toThrow();
    const called = stubs.default("ssr");
    expect(typeof called).toBe("function");
    expect(() => called.chain("ssr")).not.toThrow();
    expect(typeof called.then).toBe("function");
    expect(typeof called.then(() => undefined)).toBe("function");
    expect(await called).toBe("");
    expect(() => new called.PluginKey("ssr")).not.toThrow();
    expect(code).toContain("export const Doc = stub;");
    expect(code).toContain("export const Map = stub;");
    expect(code).toContain("export const encodeStateVector = stub;");
    expect(code).toContain("export const encodeStateAsUpdate = stub;");
    expect(code).toContain("export const mergeUpdates = stub;");
    expect(code).toContain("export const Item = stub;");
    expect(code).toContain("export const ContentType = stub;");
    expect(code).toContain("export const Text = stub;");
    expect(code).toContain("export const XmlElement = stub;");
    expect(code).toContain("export const UndoManager = stub;");
    expect(code).toContain("export const ySyncPluginKey = stub;");
    expect(code).toContain("export const EditorContent = stub;");
    expect(code).toContain("export const createNodeFromContent = stub;");
    expect(code).toContain("export const DOMSerializer = stub;");
    expect(code).toContain("export const Slice = stub;");
    expect(code).toContain("export const Transform = stub;");
    expect(code).toContain("export const getSchema = stub;");
    expect(code).toContain("export const format = stub;");
    expect(code).toContain("export const InputRule = stub;");
    expect(code).toContain("export const isNodeEmpty = stub;");
    expect(code).toContain("export const markInputRule = stub;");
    expect(code).toContain("export const markPasteRule = stub;");
    expect(code).toContain("export const useAuiState = stub;");
    expect(code).toContain("export const useMessagePartReasoning = stub;");
    expect(code).toContain("export const useMessagePartRuntime = stub;");
  });

  it("stubs optional enterprise auth adapters when build flags are off", () => {
    vi.stubEnv("AUTH_SSO", "");
    vi.stubEnv("AUTH_SCIM", "");
    const plugin = agentNative().find(
      (entry) => entry.name === "agent-native-enterprise-auth-adapter-stub",
    ) as any;

    expect(plugin).toBeDefined();
    expect(
      callPluginHook(plugin.resolveId, undefined, "@better-auth/sso"),
    ).toBe("\0agent-native-enterprise-auth-adapter-stub:@better-auth/sso");
    expect(
      callPluginHook(plugin.resolveId, undefined, "@better-auth/scim"),
    ).toBe("\0agent-native-enterprise-auth-adapter-stub:@better-auth/scim");
    expect(
      callPluginHook(plugin.resolveId, undefined, "@better-auth/core"),
    ).toBeNull();
    for (const other of ["@better-auth/ssox", "react", "@better-auth/core"]) {
      expect(hookIdFilter(plugin.resolveId).test(other), other).toBe(false);
      expect(callHookHandler(plugin.resolveId, undefined, other)).toBeNull();
    }
    const stubId =
      "\0agent-native-enterprise-auth-adapter-stub:@better-auth/sso";
    expect(callPluginHook(plugin.load, undefined, stubId)).toBe(
      "export const sso = undefined; export const scim = undefined;",
    );
    expect(hookIdFilter(plugin.load).test("/app/root.tsx")).toBe(false);
    expect(callHookHandler(plugin.load, undefined, "/app/root.tsx")).toBeNull();
    vi.unstubAllEnvs();
  });
});

describe("Vite SSR optional dependencies", () => {
  it("externalizes missing optional Core peers but keeps app runtime peers", async () => {
    const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), "an-ssr-peers-"));
    const coreRoot = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../..",
    );
    const otelRoot = path.join(appRoot, "node_modules/@agent-native/otel");
    const apiRoot = path.join(otelRoot, "node_modules/@opentelemetry/api");
    fs.mkdirSync(apiRoot, { recursive: true });
    fs.writeFileSync(
      path.join(appRoot, "package.json"),
      JSON.stringify({
        name: "ssr-peers-app",
        dependencies: {
          "@agent-native/core": pathToFileURL(coreRoot).href,
          "@agent-native/otel": "workspace:*",
        },
      }),
    );
    fs.writeFileSync(
      path.join(otelRoot, "package.json"),
      JSON.stringify({
        name: "@agent-native/otel",
        peerDependencies: { "@opentelemetry/api": "^1.9.1" },
      }),
    );
    fs.writeFileSync(
      path.join(apiRoot, "package.json"),
      JSON.stringify({ name: "@opentelemetry/api", version: "1.9.1" }),
    );

    const cwd = vi.spyOn(process, "cwd").mockReturnValue(appRoot);
    try {
      const configPlugin = flatPlugins(agentNative()).find(
        (plugin) => plugin.name === "agent-native-config",
      ) as any;
      const config = await configPlugin.config(
        { root: appRoot, plugins: [] },
        { command: "build", mode: "production", isSsrBuild: true },
      );

      expect(config.ssr.external).toContain("prettier");
      // oracle-change: xlsx is now a bundled ingestion parser, so an installed copy is bundled rather than left external
      expect(config.ssr.external).not.toContain("xlsx");
      expect(config.ssr.external).toContain("@sentry/node");
      expect(config.ssr.external).not.toContain("@opentelemetry/api");
      expect(config.build.rolldownOptions.external).toContain("prettier");
      const entryPath = path.join(appRoot, "entry.ts");
      fs.writeFileSync(
        entryPath,
        'import { format } from "prettier"; export const result = format("x");\n',
      );
      await build({
        configFile: false,
        logLevel: "silent",
        root: appRoot,
        ssr: { external: config.ssr.external as string[] },
        build: {
          emptyOutDir: true,
          outDir: path.join(appRoot, "dist"),
          rolldownOptions: config.build.rolldownOptions,
          ssr: entryPath,
        },
      });
      const distPath = path.join(appRoot, "dist");
      const collectOutputFiles = (directory: string): string[] =>
        fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
          const entryPath = path.join(directory, entry.name);
          return entry.isDirectory()
            ? collectOutputFiles(entryPath)
            : /\.(?:mjs|js)$/u.test(entry.name)
              ? [entryPath]
              : [];
        });
      const outputFiles = collectOutputFiles(distPath);
      expect(outputFiles).toHaveLength(1);
      expect(fs.readFileSync(outputFiles[0]!, "utf8")).toMatch(
        /from ["']prettier["']/u,
      );
      const missingPeers = getMissingCoreOptionalPeers(appRoot);
      expect(missingPeers).toContain("prettier");
      expect(missingPeers).toContain("@sentry/node");
      expect(missingPeers).not.toContain("@opentelemetry/api");
      for (const peer of [
        "fast-xml-parser",
        "jszip",
        "mammoth",
        "officeparser",
        "pdf-parse",
        "pdfjs-dist",
        "xlsx",
      ]) {
        expect(missingPeers).not.toContain(peer);
      }
    } finally {
      cwd.mockRestore();
      fs.rmSync(appRoot, { recursive: true, force: true });
    }
  });

  it("reads optional peers from a published Core package without source files", () => {
    const appRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "an-published-core-"),
    );
    const coreRoot = path.join(appRoot, "node_modules/@agent-native/core");
    fs.mkdirSync(coreRoot, { recursive: true });
    fs.writeFileSync(
      path.join(appRoot, "package.json"),
      JSON.stringify({
        name: "published-core-app",
        dependencies: { "@agent-native/core": "0.208.0" },
      }),
    );
    fs.writeFileSync(
      path.join(coreRoot, "package.json"),
      JSON.stringify({
        name: "@agent-native/core",
        peerDependenciesMeta: { prettier: { optional: true } },
      }),
    );

    try {
      expect(fs.existsSync(path.join(coreRoot, "src/index.ts"))).toBe(false);
      expect(getMissingCoreOptionalPeers(appRoot)).toContain("prettier");
    } finally {
      fs.rmSync(appRoot, { recursive: true, force: true });
    }
  });

  it("resolves relative file Core dependencies from the application", () => {
    const workspaceRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "an-file-core-"),
    );
    const appRoot = path.join(workspaceRoot, "apps/demo");
    const coreRoot = path.join(workspaceRoot, "packages/core");
    fs.mkdirSync(appRoot, { recursive: true });
    fs.mkdirSync(coreRoot, { recursive: true });
    fs.writeFileSync(
      path.join(appRoot, "package.json"),
      JSON.stringify({
        name: "relative-file-core-app",
        dependencies: { "@agent-native/core": "file:../../packages/core" },
      }),
    );
    fs.writeFileSync(
      path.join(coreRoot, "package.json"),
      JSON.stringify({
        name: "@agent-native/core",
        peerDependenciesMeta: { prettier: { optional: true } },
      }),
    );

    try {
      expect(getMissingCoreOptionalPeers(appRoot)).toContain("prettier");
    } finally {
      fs.rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("does not treat workspace Core dev peers as application runtime dependencies", () => {
    const workspaceRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "an-workspace-core-peers-"),
    );
    const appRoot = path.join(workspaceRoot, "apps/demo");
    const coreRoot = path.join(workspaceRoot, "packages/core");
    const linkedCoreRoot = path.join(
      appRoot,
      "node_modules/@agent-native/core",
    );
    fs.mkdirSync(path.dirname(linkedCoreRoot), { recursive: true });
    fs.mkdirSync(path.join(coreRoot, "node_modules/prettier"), {
      recursive: true,
    });
    fs.writeFileSync(
      path.join(appRoot, "package.json"),
      JSON.stringify({
        name: "workspace-core-peer-app",
        dependencies: { "@agent-native/core": "workspace:*" },
      }),
    );
    fs.writeFileSync(
      path.join(coreRoot, "package.json"),
      JSON.stringify({
        name: "@agent-native/core",
        peerDependencies: { prettier: "^3" },
        peerDependenciesMeta: { prettier: { optional: true } },
      }),
    );
    fs.writeFileSync(
      path.join(coreRoot, "node_modules/prettier/package.json"),
      JSON.stringify({ name: "prettier", version: "3.8.3" }),
    );
    fs.symlinkSync(coreRoot, linkedCoreRoot, "dir");

    try {
      expect(getMissingCoreOptionalPeers(appRoot)).toContain("prettier");

      fs.mkdirSync(path.join(appRoot, "node_modules/prettier"), {
        recursive: true,
      });
      fs.writeFileSync(
        path.join(appRoot, "node_modules/prettier/package.json"),
        JSON.stringify({ name: "prettier", version: "3.8.3" }),
      );
      const appPackage = JSON.parse(
        fs.readFileSync(path.join(appRoot, "package.json"), "utf8"),
      );
      appPackage.dependencies.prettier = "^3";
      fs.writeFileSync(
        path.join(appRoot, "package.json"),
        JSON.stringify(appPackage),
      );

      expect(getMissingCoreOptionalPeers(appRoot)).not.toContain("prettier");
    } finally {
      fs.rmSync(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("ignores nested peers that Core cannot resolve", () => {
    const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), "an-nested-peer-"));
    const coreRoot = path.join(appRoot, "node_modules/@agent-native/core");
    const otelRoot = path.join(appRoot, "node_modules/@agent-native/otel");
    const nestedApiRoot = path.join(
      otelRoot,
      "node_modules/@opentelemetry/api",
    );
    fs.mkdirSync(coreRoot, { recursive: true });
    fs.mkdirSync(nestedApiRoot, { recursive: true });
    fs.writeFileSync(
      path.join(appRoot, "package.json"),
      JSON.stringify({
        name: "nested-peer-app",
        dependencies: {
          "@agent-native/core": "0.208.0",
          "@agent-native/otel": "0.1.0",
        },
      }),
    );
    fs.writeFileSync(
      path.join(coreRoot, "package.json"),
      JSON.stringify({
        name: "@agent-native/core",
        peerDependenciesMeta: {
          "@opentelemetry/api": { optional: true },
        },
      }),
    );
    fs.writeFileSync(
      path.join(otelRoot, "package.json"),
      JSON.stringify({
        name: "@agent-native/otel",
        peerDependencies: { "@opentelemetry/api": "^1.9.1" },
      }),
    );
    fs.writeFileSync(
      path.join(nestedApiRoot, "package.json"),
      JSON.stringify({ name: "@opentelemetry/api", version: "1.9.1" }),
    );

    try {
      expect(getMissingCoreOptionalPeers(appRoot)).toContain(
        "@opentelemetry/api",
      );

      const hoistedApiRoot = path.join(
        appRoot,
        "node_modules/@opentelemetry/api",
      );
      fs.mkdirSync(hoistedApiRoot, { recursive: true });
      fs.writeFileSync(
        path.join(hoistedApiRoot, "package.json"),
        JSON.stringify({ name: "@opentelemetry/api", version: "1.9.1" }),
      );
      expect(getMissingCoreOptionalPeers(appRoot)).not.toContain(
        "@opentelemetry/api",
      );
    } finally {
      fs.rmSync(appRoot, { recursive: true, force: true });
    }
  });

  it("keeps missing optional peers out of browser externals and applies client stubs", async () => {
    const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), "an-client-peers-"));
    const coreRoot = path.join(appRoot, "node_modules/@agent-native/core");
    const optionalPeerPath = path.join(
      coreRoot,
      "dist/shared/optional-peer.js",
    );
    fs.mkdirSync(path.dirname(optionalPeerPath), { recursive: true });
    fs.writeFileSync(
      path.join(appRoot, "package.json"),
      JSON.stringify({
        name: "client-peers-app",
        dependencies: { "@agent-native/core": "0.208.0" },
      }),
    );
    fs.writeFileSync(
      path.join(coreRoot, "package.json"),
      JSON.stringify({
        name: "@agent-native/core",
        main: "./dist/index.js",
        exports: {
          ".": "./dist/index.js",
          "./shared/optional-peer": "./dist/shared/optional-peer.js",
        },
        peerDependenciesMeta: { "@sentry/browser": { optional: true } },
      }),
    );
    fs.writeFileSync(path.join(coreRoot, "dist/index.js"), "export {};\n");
    fs.writeFileSync(
      optionalPeerPath,
      "export class OptionalPeerDependencyError extends Error {}\n",
    );
    const entryPath = path.join(appRoot, "entry.ts");
    fs.writeFileSync(
      entryPath,
      'import { captureException } from "@sentry/browser"; captureException(new Error("expected"));\n',
    );

    const cwd = vi.spyOn(process, "cwd").mockReturnValue(appRoot);
    try {
      const plugins = flatPlugins(agentNative()) as any[];
      const configPlugin = plugins.find(
        (plugin) => plugin.name === "agent-native-config",
      );
      const clientStubPlugin = plugins.find(
        (plugin) => plugin.name === "agent-native-client-optional-peer-stub",
      );
      const clientConfig = await configPlugin.config(
        { root: appRoot, plugins: [] },
        { command: "build", mode: "development", isSsrBuild: false },
      );
      const ssrConfig = await configPlugin.config(
        { root: appRoot, plugins: [] },
        { command: "build", mode: "development", isSsrBuild: true },
      );

      expect(ssrConfig.build.rolldownOptions.external).toContain(
        "@sentry/browser",
      );
      expect(clientConfig.build.rolldownOptions.external).not.toContain(
        "@sentry/browser",
      );
      expect(
        callPluginHook(
          clientStubPlugin.resolveId,
          undefined,
          "@sentry/browser",
        ),
      ).toBe("\0agent-native-client-optional-peer-stub:@sentry/browser");
      const buildResult: any = await build({
        configFile: false,
        logLevel: "silent",
        plugins: [clientStubPlugin],
        root: appRoot,
        build: {
          emptyOutDir: true,
          minify: false,
          outDir: path.join(appRoot, "dist"),
          rolldownOptions: {
            ...clientConfig.build.rolldownOptions,
            input: entryPath,
          },
        },
      });
      const output = (Array.isArray(buildResult) ? buildResult : [buildResult])
        .flatMap(({ output }) => output)
        .filter((chunk: any) => chunk.type === "chunk")
        .map((chunk: any) => chunk.code)
        .join("\n");
      expect(output).toContain(
        'new OptionalPeerDependencyError("@sentry/browser")',
      );
      expect(output).not.toMatch(/from ["']@sentry\/browser["']/u);
    } finally {
      cwd.mockRestore();
      fs.rmSync(appRoot, { recursive: true, force: true });
    }
  });

  it("keeps the browser-only Tabler icon loader out of SSR chunks", async () => {
    const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), "an-tabler-ssr-"));
    const coreRoot = path.join(repositoryRoot(), "packages/core");
    fs.writeFileSync(
      path.join(appRoot, "package.json"),
      JSON.stringify({
        name: "tabler-ssr-app",
        dependencies: {
          "@agent-native/core": pathToFileURL(coreRoot).href,
        },
      }),
    );

    const cwd = vi.spyOn(process, "cwd").mockReturnValue(appRoot);
    try {
      const plugin = flatPlugins(agentNative()).find(
        (entry) =>
          entry.name === "agent-native-toolkit-tabler-chunk-loaders-ssr",
      ) as any;
      const toolkitRoot = path.resolve(coreRoot, "../toolkit");
      const importer = path.join(toolkitRoot, "src/icons/catalog.ts");
      const stubId = "\0agent-native-toolkit-tabler-chunk-loaders-ssr";

      expect(plugin).toBeDefined();
      expect(
        await callPluginHook(
          plugin.resolveId,
          undefined,
          "./tabler-chunk-loaders.js",
          importer,
          {
            ssr: true,
          },
        ),
      ).toBe(stubId);
      expect(
        await callPluginHook(
          plugin.resolveId,
          undefined,
          "./tabler-chunk-loaders.js",
          importer,
          {
            ssr: false,
          },
        ),
      ).toBeNull();
      const ssr = { ssr: true };
      const loaders = "./tabler-chunk-loaders.js";
      expect(
        callHookHandler(
          plugin.resolveId,
          undefined,
          loaders,
          `${importer}?v=1`,
          ssr,
        ),
      ).toBe(stubId);
      for (const [id, from] of [
        ["./tabler-chunks/a.js", importer],
        [loaders, path.join(toolkitRoot, "src/icons/ResourceIcon.tsx")],
        [loaders, path.join(toolkitRoot, "src/icons/missing.ts")],
        [loaders, undefined],
      ] as const) {
        expect(
          callHookHandler(plugin.resolveId, undefined, id, from, ssr),
        ).toBeNull();
      }
      for (const other of [
        "./tabler-chunks/a.js",
        "../tabler-chunk-loaders.js",
      ]) {
        expect(hookIdFilter(plugin.resolveId).test(other), other).toBe(false);
      }
      expect(hookIdFilter(plugin.load).test(`${stubId}2`)).toBe(false);
      expect(callHookHandler(plugin.load, undefined, "/app/a.ts")).toBeNull();
      const stub = await import(
        `data:text/javascript,${encodeURIComponent(String(await callPluginHook(plugin.load, undefined, stubId)))}`
      );
      expect(() => stub.default()).toThrow(
        "Tabler icons are available only in the browser",
      );
    } finally {
      cwd.mockRestore();
      fs.rmSync(appRoot, { recursive: true, force: true });
    }
  });

  it("stubs the Tabler icon loader in published Toolkit packages", async () => {
    const appRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "an-published-toolkit-ssr-"),
    );
    const toolkitRoot = path.join(
      appRoot,
      "node_modules/@agent-native/toolkit",
    );
    const catalogPath = path.join(toolkitRoot, "dist/icons/catalog.js");
    installStubPackages(appRoot, ["@agent-native/toolkit"]);
    fs.mkdirSync(path.dirname(catalogPath), { recursive: true });
    fs.writeFileSync(
      path.join(appRoot, "package.json"),
      JSON.stringify({ name: "published-toolkit-app" }),
    );
    fs.writeFileSync(
      path.join(toolkitRoot, "package.json"),
      JSON.stringify({
        name: "@agent-native/toolkit",
        main: "./dist/index.js",
      }),
    );
    fs.writeFileSync(path.join(toolkitRoot, "dist/index.js"), "export {};\n");
    fs.writeFileSync(
      catalogPath,
      'export { default } from "./tabler-chunk-loaders.js";\n',
    );

    const cwd = vi.spyOn(process, "cwd").mockReturnValue(appRoot);
    try {
      const plugin = flatPlugins(agentNative()).find(
        (entry) =>
          entry.name === "agent-native-toolkit-tabler-chunk-loaders-ssr",
      ) as any;
      const stubId = "\0agent-native-toolkit-tabler-chunk-loaders-ssr";

      expect(plugin).toBeDefined();
      expect(
        await callPluginHook(
          plugin.resolveId,
          undefined,
          "./tabler-chunk-loaders.js",
          catalogPath,
          {
            ssr: true,
          },
        ),
      ).toBe(stubId);
      expect(
        await callPluginHook(
          plugin.resolveId,
          undefined,
          "./tabler-chunk-loaders.js",
          catalogPath,
          {
            ssr: false,
          },
        ),
      ).toBeNull();
      const stub = await import(
        `data:text/javascript,${encodeURIComponent(String(await callPluginHook(plugin.load, undefined, stubId)))}`
      );
      expect(() => stub.default()).toThrow(
        "Tabler icons are available only in the browser",
      );
    } finally {
      cwd.mockRestore();
      fs.rmSync(appRoot, { recursive: true, force: true });
    }
  });
});

describe("external store client compatibility", () => {
  it("replaces CommonJS shims with ESM modules in the client and server graphs", async () => {
    const plugin = agentNative().find(
      (entry) => entry.name === "agent-native-external-store-esm-shim",
    ) as any;

    expect(plugin).toBeDefined();
    const directEntry = await callPluginHook(
      plugin.resolveId,
      undefined,
      "use-sync-external-store/with-selector.js",
      undefined,
      { ssr: false },
    );
    const shimEntry = await callPluginHook(
      plugin.resolveId,
      undefined,
      "use-sync-external-store/shim/with-selector.js",
      undefined,
      { ssr: false },
    );
    expect(directEntry).toMatch(/external-store-shim\.(?:ts|js)$/);
    expect(shimEntry).toBe(directEntry);
    for (const specifier of [
      "use-sync-external-store",
      "use-sync-external-store/shim",
      "use-sync-external-store/shim/index.js",
      "use-sync-external-store/with-selector",
      "use-sync-external-store/with-selector.js",
      "use-sync-external-store/shim/with-selector",
    ]) {
      expect(
        await callPluginHook(
          plugin.resolveId,
          undefined,
          specifier,
          undefined,
          {
            ssr: false,
          },
        ),
        specifier,
      ).toBe(directEntry);
    }
    expect(
      callHookHandler(
        plugin.resolveId,
        undefined,
        "use-sync-external-store/package.json",
        undefined,
        { ssr: false },
      ),
    ).toBeNull();
    for (const other of ["use-sync-external-storex", "react"]) {
      expect(hookIdFilter(plugin.resolveId).test(other), other).toBe(false);
    }
    expect(
      await callPluginHook(
        plugin.resolveId,
        undefined,
        "use-sync-external-store/shim/with-selector.js",
        undefined,
        { ssr: true },
      ),
    ).toBe(directEntry); // oracle-change: server rendering must share the ESM shim so Base UI stores use the app React copy
  });
});

describe("local-core dev aliases and router dedupe", () => {
  it("dedupes react-router when the app depends on react-router", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-vite-dedupe-"));
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        dependencies: { "react-router": "^8.0.1" },
      }),
    );

    const dedupe = _getClientDedupe(tmpDir);
    expect(dedupe).toContain("react-router");
    expect(dedupe).toContain("react-router/dom");

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("dedupes sonner when the app depends on it", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-vite-dedupe-"));
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({ dependencies: { sonner: "^2.0.7" } }),
    );

    expect(_getClientDedupe(tmpDir)).toContain("sonner");

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("lets toolkit keep its pinned Tabler copy when the app declares another", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-vite-dedupe-"));
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        dependencies: {
          "@tabler/icons-react": "^3.46.0",
          "@tanstack/react-query": "^5.101.2",
        },
      }),
    );

    const dedupe = _getClientDedupe(tmpDir);
    expect(dedupe).toContain("@tanstack/react-query");
    expect(dedupe).not.toContain("@tabler/icons-react");

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("pre-optimizes core client deps when core is source-aliased", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-vite-optimize-"));
    const coreRoot = path.join(repositoryRoot(), "packages/core");
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        dependencies: {
          "@agent-native/core": pathToFileURL(coreRoot).href,
          "@agent-native/toolkit": "workspace:*",
          html2canvas: "^1.4.1",
          "react-dom": "^19.2.7",
          "react-router": "^8.0.1",
        },
      }),
    );

    const deps = _getDefaultOptimizeDeps(tmpDir);
    expect(deps).not.toContain("@agent-native/core/client");
    expect(deps).not.toContain("@agent-native/core/client/agent-chat");
    expect(deps).not.toContain("@agent-native/core/client/changelog");
    expect(deps).not.toContain("@agent-native/core/client/dev-overlay");
    expect(deps).not.toContain("@agent-native/core/client/feature-flags");
    expect(deps).not.toContain("@agent-native/core/client/hooks");
    expect(deps).not.toContain("@agent-native/core/client/host");
    expect(deps).not.toContain("@agent-native/core/client/i18n");
    expect(deps).not.toContain("@agent-native/core/client/integrations");
    expect(deps).not.toContain("@agent-native/core/client/navigation");
    expect(deps).not.toContain(
      "@agent-native/core/client/route-chunk-recovery",
    );
    expect(deps).not.toContain("@agent-native/core/client/settings");
    expect(deps).not.toContain("@agent-native/core/client/ui");
    expect(deps).not.toContain("@agent-native/core/client/uploads");
    expect(deps).not.toContain("@agent-native/core/client/widgets");
    expect(deps).toContain("@agent-native/toolkit > @assistant-ui/react");
    expect(deps).not.toContain("@agent-native/core > @assistant-ui/react");
    expect(deps).toContain("@agent-native/toolkit > @codemirror/lang-sql");
    expect(deps).not.toContain("@agent-native/core > @codemirror/lang-sql");
    expect(deps).not.toContain("@agent-native/core > @sentry/browser");
    expect(deps).not.toContain(
      "@agent-native/toolkit > @shadcn/react/message-scroller",
    );
    expect(deps).not.toContain("@agent-native/core > @tiptap/react");
    expect(deps).not.toContain("@agent-native/core > @radix-ui/react-dialog");
    expect(deps).not.toContain(
      "@agent-native/core > @radix-ui/react-dropdown-menu",
    );
    expect(deps).not.toContain(
      "@agent-native/core > @radix-ui/react-hover-card",
    );
    expect(deps).toContain("@agent-native/toolkit > @uiw/react-codemirror");
    expect(deps).not.toContain("@agent-native/core > @uiw/react-codemirror");
    expect(deps).toContain("@agent-native/toolkit > @xterm/xterm");
    expect(deps).not.toContain("@agent-native/core > @xterm/xterm");
    expect(deps).toContain("@agent-native/toolkit > i18next");
    expect(deps).not.toContain("@agent-native/core > i18next");
    expect(deps).toContain("@agent-native/toolkit > react-i18next");
    expect(deps).not.toContain("@agent-native/core > react-i18next");
    expect(deps).toContain("@agent-native/toolkit > shiki/core");
    expect(deps).toContain("html2canvas");
    expect(deps).not.toContain("@agent-native/core > html2canvas");
    expect(deps).toEqual(
      expect.arrayContaining([
        "@agent-native/core > mdast-util-from-markdown",
        "@agent-native/core > mdast-util-gfm",
        "@agent-native/core > micromark-extension-gfm",
      ]),
    );
    expect(deps).toContain("react-dom/server");
    expect(deps).toContain("react-router");
    expect(deps).not.toContain("@agent-native/core > react-router");
    expect(deps).toContain(
      "@agent-native/toolkit > lowlight > highlight.js/lib/core",
    );
    expect(deps).toContain("@agent-native/toolkit > highlight.js/lib/core");
    expect(deps).toContain(
      "@agent-native/toolkit > @tiptap/react > use-sync-external-store/shim/index.js",
    );
    expect(deps).toContain(
      "@agent-native/toolkit > @tiptap/react > use-sync-external-store/shim/with-selector.js",
    );
    expect(deps).toContain(
      "@agent-native/toolkit > tiptap-markdown > markdown-it-task-lists",
    );

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("discovers focused client subpaths on demand for published consumers", () => {
    const tmpDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "an-vite-optimize-i18n-"),
    );
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        dependencies: {
          "@agent-native/core": "^0.88.0",
          "@agent-native/toolkit": "^0.4.0",
        },
      }),
    );

    const deps = _getDefaultOptimizeDeps(tmpDir);
    expect(deps).toContain("@agent-native/core");
    expect(deps).not.toContain("@agent-native/core/client");
    expect(deps).not.toContain("@agent-native/core/client/agent-chat");
    expect(deps).not.toContain("@agent-native/core/client/composer");
    expect(deps).not.toContain("@agent-native/core/client/hooks");
    expect(deps).not.toContain("@agent-native/core/client/widgets");
    expect(deps).not.toContain("@agent-native/toolkit/collab-ui");
    expect(deps).not.toContain("@agent-native/toolkit/editor");

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("prebundles standalone Chat entries without crawling unrelated surfaces", () => {
    const previousCwd = process.cwd();
    const tmpDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "an-vite-agentkit-esm-"),
    );
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        dependencies: {
          "@agent-native/agentkit": "^0.1.0",
          "@agent-native/agentkit-react": "^0.1.0",
          "@agent-native/core": "^0.176.0",
          "@agent-native/toolkit": "^0.19.0",
          "@radix-ui/react-dialog": "^1.2.7",
          "@radix-ui/react-hover-card": "^1.2.7",
          "@radix-ui/react-popover": "^1.2.7",
          "@radix-ui/react-slot": "^1.2.3",
          "@radix-ui/react-tooltip": "^1.2.7",
          "@tanstack/react-query": "^5.99.2",
          "@tabler/icons-react": "^3.34.0",
          "class-variance-authority": "^0.7.1",
          clsx: "^2.1.1",
          "next-themes": "^0.4.6",
          react: "^19.2.0",
          "react-dom": "^19.2.0",
          recharts: "^3.9.2",
          "react-router": "^8.1.0",
          sonner: "^2.0.8",
          "tailwind-merge": "^3.6.0",
          "use-sync-external-store": "^1.6.0",
          zustand: "^5.0.15",
        },
      }),
    );
    const corePackageDir = path.join(
      tmpDir,
      "node_modules",
      "@agent-native",
      "core",
    );
    fs.mkdirSync(corePackageDir, { recursive: true });
    fs.writeFileSync(
      path.join(corePackageDir, "package.json"),
      JSON.stringify({
        name: "@agent-native/core",
        main: "index.js",
        dependencies: { "cron-parser": "^5.5.0", ajv: "^8.20.0" },
      }),
    );
    fs.writeFileSync(path.join(corePackageDir, "index.js"), "export {};\n");
    installStubPackages(tmpDir, [
      "@agent-native/toolkit",
      ...AGENTKIT_NESTED_PACKAGES,
    ]);

    try {
      process.chdir(tmpDir);
      const config = defineConfig();
      const exclude =
        (config.optimizeDeps as { exclude?: string[] } | undefined)?.exclude ??
        [];
      const include =
        (config.optimizeDeps as { include?: string[] } | undefined)?.include ??
        [];

      expect(exclude).not.toContain("@agent-native/agentkit");
      expect(exclude).not.toContain("@agent-native/agentkit-react");
      expect(exclude).not.toContain("@agent-native/core");
      expect(exclude).not.toContain("@agent-native/toolkit");
      expect(include).not.toContain("@agent-native/agentkit");
      expect(include).not.toContain("@agent-native/core");
      expect(include).not.toContain("@agent-native/toolkit/clipboard");
      expect(include).not.toContain(
        "@agent-native/toolkit/streaming-text-smoothing",
      );
      expect(config.optimizeDeps?.noDiscovery).toBe(true);
      expect(exclude).not.toContain("@radix-ui/react-tooltip");
      expect(include).not.toContain("@agent-native/toolkit/app/agentkit");
      expect(include).not.toContain("@agent-native/toolkit/composer");
      expect(include).not.toContain(
        "@agent-native/toolkit/editor/SharedRichEditor",
      );
      expect(include).not.toContain("@agent-native/core");
      expect(include).not.toContain("@excalidraw/excalidraw");
      expect(include).not.toContain("mermaid");
      expect(include).toEqual(
        expect.arrayContaining([
          "@agent-native/toolkit/app/agentkit/react/components",
          "@agent-native/toolkit/app/agentkit/react/context",
          "@agent-native/toolkit/app/agentkit/react/root",
          "@agent-native/toolkit/app/chat",
          "@agent-native/toolkit/app/chat/agentkit-chat/index",
          "@agent-native/core/client/agent-native-icon",
          "@agent-native/core/client/agentkit-chat/composer",
          "@agent-native/core/client/agentkit-chat/connections",
          "@agent-native/core/client/agentkit-chat/questions",
          "@agent-native/core/client/agentkit-chat/rail",
          "@agent-native/core/client/agentkit-chat/suggestions",
          "@agent-native/core/client/agentkit-chat/transport",
          "@agent-native/core/client/analytics",
          "@agent-native/core/client/api-path",
          "@agent-native/core/client/error-boundary",
          "@agent-native/core/client/hooks",
          "@agent-native/core/client/i18n",
          "@agent-native/core/client/navigation",
          "@agent-native/core/client/org-switcher",
          "@agent-native/core/client/route-chunk-recovery",
          "@agent-native/core/client/theme",
          "@agent-native/toolkit/agentkit",
          "@agent-native/toolkit/app-shell",
          "@agent-native/toolkit/app-shell/header-actions",
          "@agent-native/toolkit/chat-history/ChatHistoryList",
          "@agent-native/toolkit/composer/runtime-adapters",
          "@agent-native/toolkit/provider",
          "@agent-native/toolkit/ui/button",
          "@agent-native/toolkit/ui/hover-card",
          "@agent-native/toolkit/ui/sheet",
          "@agent-native/toolkit/ui/sonner",
          "@agent-native/toolkit/ui/tooltip",
          "@agent-native/core/jobs/cron",
          "@agent-native/core > ajv",
          "@agent-native/core > ajv/dist/2020.js",
          "@agent-native/toolkit > lowlight > highlight.js/lib/core",
          "@agent-native/toolkit > highlight.js/lib/core",
          "@agent-native/toolkit > highlight.js/lib/languages/bash",
          "@agent-native/toolkit > highlight.js/lib/languages/css",
          "@agent-native/toolkit > highlight.js/lib/languages/javascript",
          "@agent-native/toolkit > highlight.js/lib/languages/json",
          "@agent-native/toolkit > highlight.js/lib/languages/markdown",
          "@agent-native/toolkit > highlight.js/lib/languages/python",
          "@agent-native/toolkit > highlight.js/lib/languages/sql",
          "@agent-native/toolkit > highlight.js/lib/languages/typescript",
          "@agent-native/toolkit > highlight.js/lib/languages/xml",
          "@agent-native/toolkit > highlight.js/lib/languages/yaml",
          "@tanstack/react-query",
          "next-themes",
          "react-router",
          "react-router/dom",
          "@radix-ui/react-tooltip",
          "@radix-ui/react-dialog",
          "@radix-ui/react-hover-card",
          "@radix-ui/react-popover",
          "@radix-ui/react-slot",
          "@tabler/icons-react",
          "class-variance-authority",
          "sonner",
          "react",
          "react-dom",
          "react-dom/client",
          "react-dom/server",
          "@agent-native/toolkit > @assistant-ui/react",
          "@agent-native/toolkit > @assistant-ui/react > assistant-stream > secure-json-parse",
          "@agent-native/toolkit > react-markdown > void-elements",
          "@agent-native/toolkit > react-markdown > unified > extend",
          "@agent-native/toolkit > react-markdown > hast-util-to-jsx-runtime > style-to-js",
          "@agent-native/toolkit > react-markdown > remark-parse > mdast-util-from-markdown > micromark > debug",
          "@agent-native/toolkit > recharts > decimal.js-light",
          "@agent-native/toolkit > recharts > eventemitter3",
          "@agent-native/toolkit > recharts > react-is",
          "clsx",
          "tailwind-merge",
          "zustand",
          "zustand/shallow",
          "@agent-native/toolkit > @tiptap/react > use-sync-external-store/shim/with-selector.js",
          "@agent-native/toolkit > tiptap-markdown > markdown-it-task-lists",
        ]),
      );
      expect(include).not.toEqual(expect.arrayContaining(["recharts"]));
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("drops nested Chat prebundle entries the installed tree cannot resolve", () => {
    const previousCwd = process.cwd();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-vite-npm-tree-"));
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        dependencies: {
          "@agent-native/agentkit": "^0.1.0",
          "@agent-native/agentkit-react": "^0.1.0",
          "@agent-native/core": "^0.176.0",
          "@agent-native/toolkit": "^0.19.0",
          react: "^19.2.0",
        },
      }),
    );
    installStubPackages(tmpDir, [
      "@agent-native/core",
      "@agent-native/toolkit",
      ...AGENTKIT_NESTED_PACKAGES.filter((name) => name !== "style-to-js"),
      "style-to-object",
    ]);

    try {
      process.chdir(tmpDir);
      const include =
        (defineConfig().optimizeDeps as { include?: string[] } | undefined)
          ?.include ?? [];

      expect(include).not.toContain(
        "@agent-native/toolkit > react-markdown > hast-util-to-jsx-runtime > style-to-js",
      );
      expect(include).toContain(
        "@agent-native/toolkit > react-markdown > unified > extend",
      );
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("excludes and aliases the i18n subpath when local core source is active", () => {
    const previousCwd = process.cwd();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-vite-i18n-src-"));
    const appDir = path.join(tmpDir, "templates", "dispatch");
    const coreSrcDir = path.join(tmpDir, "packages", "core", "src");
    fs.mkdirSync(path.join(coreSrcDir, "client"), { recursive: true });
    fs.mkdirSync(appDir, { recursive: true });
    fs.writeFileSync(path.join(appDir, "package.json"), "{}");
    fs.writeFileSync(path.join(coreSrcDir, "index.ts"), "export {};\n");
    fs.writeFileSync(path.join(coreSrcDir, "client", "i18n.tsx"), "\n");

    try {
      process.chdir(appDir);
      const config = defineConfig();
      const exclude =
        (config.optimizeDeps as { exclude?: string[] } | undefined)?.exclude ??
        [];
      const aliases =
        (
          config.resolve as {
            alias?: Array<{ find: string | RegExp; replacement: string }>;
          }
        )?.alias ?? [];

      expect(exclude).toContain("@agent-native/core/client/i18n");
      expect(
        aliases.some(
          (alias) =>
            (alias.find instanceof RegExp
              ? alias.find.test("@agent-native/core/client/i18n")
              : alias.find === "@agent-native/core/client/i18n") &&
            alias.replacement
              .replace(/\\/g, "/")
              .endsWith("src/client/i18n.tsx"),
        ),
      ).toBe(true);
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("excludes and aliases every source client domain subpath", () => {
    const previousCwd = process.cwd();
    const tmpDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "an-vite-client-domains-src-"),
    );
    const appDir = path.join(tmpDir, "templates", "dispatch");
    const coreSrcDir = path.join(tmpDir, "packages", "core", "src");
    const clientDomains = {
      "@agent-native/core/client/agent-chat": "client/agent-chat/index.ts",
      "@agent-native/core/client/analytics": "client/analytics/index.ts",
      "@agent-native/core/client/automation": "client/automation/index.ts",
      "@agent-native/core/client/changelog": "client/changelog/index.ts",
      "@agent-native/core/client/dev-overlay": "client/dev-overlay/index.ts",
      "@agent-native/core/client/editor": "client/tombstone/editor.ts",
      "@agent-native/core/client/feature-flags":
        "client/feature-flags/index.ts",
      "@agent-native/core/client/rich-markdown-editor":
        "client/tombstone/rich-markdown-editor.ts",
      "@agent-native/core/client/components/ui/dialog":
        "client/tombstone/ui-dialog.ts",
      "@agent-native/core/client/components/AgentPresenceChip":
        "client/tombstone/agent-presence-chip.ts",
      "@agent-native/core/client/visual-style-controls":
        "client/tombstone/visual-style-controls.ts",
      "@agent-native/core/client/hooks": "client/hooks/index.ts",
      "@agent-native/core/client/host": "client/host/index.ts",
      "@agent-native/core/client/integrations": "client/integrations/index.ts",
      "@agent-native/core/client/navigation": "client/navigation/index.ts",
      "@agent-native/core/client/route-chunk-recovery":
        "client/route-chunk-recovery/index.ts",
      "@agent-native/core/client/ui": "client/ui/index.ts",
      "@agent-native/core/client/uploads": "client/uploads/index.ts",
      "@agent-native/core/client/widgets": "client/widgets/index.ts",
    };
    fs.mkdirSync(appDir, { recursive: true });
    fs.mkdirSync(coreSrcDir, { recursive: true });
    fs.writeFileSync(path.join(appDir, "package.json"), "{}");
    fs.writeFileSync(path.join(coreSrcDir, "index.ts"), "export {};\n");

    try {
      process.chdir(appDir);
      const config = defineConfig();
      const exclude =
        (config.optimizeDeps as { exclude?: string[] } | undefined)?.exclude ??
        [];
      const aliases =
        (
          config.resolve as {
            alias?: Array<{ find: RegExp; replacement: string }>;
          }
        )?.alias ?? [];

      for (const [specifier, sourcePath] of Object.entries(clientDomains)) {
        expect(exclude).toContain(specifier);
        expect(
          aliases.some(
            (alias) =>
              alias.find.test(specifier) &&
              alias.replacement.endsWith(path.join("src", sourcePath)),
          ),
        ).toBe(true);
      }
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("aliases resolvable Core package exports to their source modules", () => {
    const previousCwd = process.cwd();
    const tmpDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "an-vite-core-export-aliases-"),
    );
    const appDir = path.join(tmpDir, "templates", "chat");
    const coreRoot = path.join(tmpDir, "packages", "core");
    const coreSrcDir = path.join(coreRoot, "src");
    const exports = {
      ".": {
        browser: "./dist/index.browser.js",
        default: "./dist/index.js",
      },
      "./client/use-session": "./dist/client/use-session.js",
      "./client/use-after-paint": "./dist/client/use-after-paint.js",
      "./shared/ssr-session-bootstrap":
        "./dist/shared/ssr-session-bootstrap.js",
      "./client/chat": "./dist/client/tombstone/chat.js",
      "./client/settings": "./dist/client/tombstone/settings.js",
      "./client/observability": "./dist/client/tombstone/observability.js",
      "./client/db-admin": "./dist/client/tombstone/db-admin.js",
      "./client/agentkit-chat": "./dist/client/tombstone/agentkit-chat.js",
      "./client/org-switcher": "./dist/client/tombstone/org-switcher.js",
      "./client/team-page": "./dist/client/tombstone/team-page.js",
      "./blocks": "./dist/client/tombstone/blocks.js",
    };
    const sourceModules = {
      "index.ts": "export {};\n",
      "index.browser.ts": "export {};\n",
      "client/use-session.ts": "export {};\n",
      "client/use-after-paint.ts": "export {};\n",
      "shared/ssr-session-bootstrap.ts": "export {};\n",
      "client/tombstone/chat.ts": "export {};\n",
      "client/tombstone/settings.ts": "export {};\n",
      "client/tombstone/observability.ts": "export {};\n",
      "client/tombstone/db-admin.ts": "export {};\n",
      "client/tombstone/agentkit-chat.ts": "export {};\n",
      "client/tombstone/org-switcher.ts": "export {};\n",
      "client/tombstone/team-page.ts": "export {};\n",
      "client/tombstone/blocks.ts": "export {};\n",
    };
    fs.mkdirSync(appDir, { recursive: true });
    fs.mkdirSync(coreSrcDir, { recursive: true });
    fs.writeFileSync(path.join(appDir, "package.json"), "{}");
    fs.writeFileSync(
      path.join(coreRoot, "package.json"),
      JSON.stringify({ exports }),
    );
    for (const [relativePath, contents] of Object.entries(sourceModules)) {
      const sourcePath = path.join(coreSrcDir, relativePath);
      fs.mkdirSync(path.dirname(sourcePath), { recursive: true });
      fs.writeFileSync(sourcePath, contents);
    }

    try {
      process.chdir(appDir);
      const config = defineConfig();
      const exclude =
        (config.optimizeDeps as { exclude?: string[] } | undefined)?.exclude ??
        [];
      const aliases =
        (
          config.resolve as {
            alias?: Array<{ find: RegExp; replacement: string }>;
          }
        )?.alias ?? [];

      for (const [specifier, relativePath] of [
        ["@agent-native/core", "index.browser.ts"],
        ["@agent-native/core/client/use-session", "client/use-session.ts"],
        [
          "@agent-native/core/client/use-after-paint",
          "client/use-after-paint.ts",
        ],
        [
          "@agent-native/core/shared/ssr-session-bootstrap",
          "shared/ssr-session-bootstrap.ts",
        ],
        ["@agent-native/core/client/chat", "client/tombstone/chat.ts"],
        ["@agent-native/core/client/settings", "client/tombstone/settings.ts"],
        [
          "@agent-native/core/client/observability",
          "client/tombstone/observability.ts",
        ],
        ["@agent-native/core/client/db-admin", "client/tombstone/db-admin.ts"],
        [
          "@agent-native/core/client/agentkit-chat",
          "client/tombstone/agentkit-chat.ts",
        ],
        [
          "@agent-native/core/client/org-switcher",
          "client/tombstone/org-switcher.ts",
        ],
        [
          "@agent-native/core/client/team-page",
          "client/tombstone/team-page.ts",
        ],
        ["@agent-native/core/blocks", "client/tombstone/blocks.ts"],
      ]) {
        expect(exclude).toContain(specifier);
        expect(
          aliases.some(
            (alias) =>
              alias.find.test(specifier) &&
              alias.replacement.endsWith(path.join("src", relativePath)),
          ),
        ).toBe(true);
      }
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("does not pre-optimize packages that are only optional core peers", () => {
    const tmpDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "an-vite-optimize-peer-"),
    );
    const fakeCore = fs.mkdtempSync(
      path.join(os.tmpdir(), "an-vite-fake-core-"),
    );
    fs.mkdirSync(path.join(fakeCore, "src"));
    fs.writeFileSync(path.join(fakeCore, "src/index.ts"), "export {};\n");
    fs.writeFileSync(
      path.join(fakeCore, "package.json"),
      JSON.stringify({
        name: "@agent-native/core",
        peerDependencies: {
          sonner: "^2.0.0",
        },
        peerDependenciesMeta: {
          sonner: { optional: true },
        },
      }),
    );
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        dependencies: {
          "@agent-native/core": pathToFileURL(fakeCore).href,
        },
      }),
    );

    const deps = _getDefaultOptimizeDeps(tmpDir);
    expect(deps).not.toContain("sonner");

    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(fakeCore, { recursive: true, force: true });
  });

  it("keeps react-router inside the dev SSR graph so dedupe applies", () => {
    const previousCwd = process.cwd();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-vite-ssr-"));
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        dependencies: {
          "react-router": "^8.0.1",
        },
      }),
    );

    try {
      process.chdir(tmpDir);
      const ssr = defineConfig().ssr as {
        noExternal?: unknown[];
        external?: string[];
      };
      const noExternal = ssr.noExternal ?? [];
      const external = ssr.external ?? [];
      const coreNoExternal = noExternal.find(
        (entry) =>
          entry instanceof RegExp &&
          entry.test("@agent-native/core/client/hooks") &&
          !entry.test("@agent-native/core-extra"),
      );
      const toolkitNoExternal = noExternal.find(
        (entry) =>
          entry instanceof RegExp &&
          entry.test("@agent-native/toolkit/app/chat") &&
          !entry.test("@agent-native/toolkit-extra"),
      );
      const routerNoExternal = noExternal.find(
        (entry) =>
          entry instanceof RegExp &&
          entry.test("react-router") &&
          entry.test("react-router/dom") &&
          !entry.test("react-router-extra"),
      );

      expect(coreNoExternal).toBeDefined();
      expect(toolkitNoExternal).toBeDefined();
      expect(routerNoExternal).toBeDefined();
      expect(external).not.toContain("react-router");
      expect(external).not.toContain("react-router/dom");
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("allows workspace-root node_modules for monorepo template assets", () => {
    const previousCwd = process.cwd();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-vite-fs-allow-"));
    const appDir = path.join(tmpDir, "templates", "forms");
    const nodeModulesDir = path.join(tmpDir, "node_modules");
    const coreDir = path.join(tmpDir, "packages", "core");
    const toolkitDir = path.join(tmpDir, "packages", "toolkit");
    fs.mkdirSync(appDir, { recursive: true });
    fs.mkdirSync(nodeModulesDir, { recursive: true });
    fs.mkdirSync(coreDir, { recursive: true });
    fs.mkdirSync(toolkitDir, { recursive: true });
    fs.writeFileSync(path.join(coreDir, "package.json"), "{}");
    fs.writeFileSync(path.join(toolkitDir, "package.json"), "{}");

    try {
      process.chdir(appDir);
      const config = defineConfig();
      const fsAllow =
        (config.server as { fs?: { allow?: string[] } } | undefined)?.fs
          ?.allow ?? [];

      expect(fsAllow).toContain(
        fs.realpathSync(path.join(tmpDir, "packages", "core")),
      );
      expect(fsAllow).toContain(
        fs.realpathSync(path.join(tmpDir, "packages", "toolkit")),
      );
      expect(fsAllow).toContain(fs.realpathSync(nodeModulesDir));
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("resolves file:@agent-native/core to a package root with src/index.ts", () => {
    const coreRoot = path.resolve(import.meta.dirname, "../..");
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-vite-core-root-"));
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        dependencies: {
          "@agent-native/core": pathToFileURL(coreRoot).href,
        },
      }),
    );

    expect(_findCorePackageRoot(tmpDir)).toBe(coreRoot);

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("does not treat a published core package with source files as a local checkout", () => {
    const tmpDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "an-vite-published-core-"),
    );
    const installedCore = path.join(
      tmpDir,
      "node_modules",
      "@agent-native",
      "core",
    );
    const installedToolkit = path.join(
      tmpDir,
      "node_modules",
      "@agent-native",
      "toolkit",
    );
    fs.mkdirSync(path.join(installedCore, "src"), { recursive: true });
    fs.mkdirSync(path.join(installedCore, "dist"), { recursive: true });
    fs.mkdirSync(path.join(installedToolkit, "src"), { recursive: true });
    fs.mkdirSync(path.join(installedToolkit, "dist"), { recursive: true });
    fs.writeFileSync(path.join(installedCore, "src/index.ts"), "export {};\n");
    fs.writeFileSync(path.join(installedCore, "dist/index.js"), "export {};\n");
    fs.writeFileSync(
      path.join(installedToolkit, "src/index.ts"),
      "export {};\n",
    );
    fs.writeFileSync(
      path.join(installedToolkit, "dist/index.js"),
      "export {};\n",
    );
    fs.writeFileSync(
      path.join(installedCore, "package.json"),
      JSON.stringify({
        name: "@agent-native/core",
        main: "dist/index.js",
        devDependencies: {
          "@excalidraw/excalidraw": "0.18.1",
          mermaid: "11.15.0",
        },
      }),
    );
    fs.writeFileSync(
      path.join(installedToolkit, "package.json"),
      JSON.stringify({
        name: "@agent-native/toolkit",
        main: "dist/index.js",
        dependencies: {
          "@assistant-ui/react": "0.12.28",
          "@assistant-ui/react-markdown": "0.12.11",
          "@assistant-ui/store": "0.2.13",
          "@assistant-ui/tap": "0.5.16",
          "highlight.js": "11.11.1",
          lowlight: "3.3.0",
          "react-markdown": "10.1.0",
          recharts: "3.9.2",
        },
        peerDependencies: {
          mermaid: ">=11",
          "@xterm/xterm": ">=6",
        },
        peerDependenciesMeta: {
          mermaid: { optional: true },
          "@xterm/xterm": { optional: true },
        },
      }),
    );
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        dependencies: {
          "@agent-native/core": "^0.196.0",
          "@agent-native/toolkit": "^0.1.0",
        },
      }),
    );

    expect(_findCorePackageRoot(tmpDir)).toBe(fs.realpathSync(installedCore));
    expect(_getDefaultOptimizeDeps(tmpDir)).toContain("@agent-native/core");
    expect(_getDefaultOptimizeDeps(tmpDir)).toContain(
      "@agent-native/toolkit > @assistant-ui/react",
    );
    expect(_getDefaultOptimizeDeps(tmpDir)).toContain(
      "@agent-native/toolkit > @assistant-ui/react-markdown",
    );
    expect(_getDefaultOptimizeDeps(tmpDir)).toContain(
      "@agent-native/toolkit > @assistant-ui/store",
    );
    expect(_getDefaultOptimizeDeps(tmpDir)).toContain(
      "@agent-native/toolkit > @assistant-ui/tap",
    );
    expect(_getDefaultOptimizeDeps(tmpDir)).toContain(
      "@agent-native/toolkit > lowlight > highlight.js/lib/core",
    );
    expect(_getDefaultOptimizeDeps(tmpDir)).toContain(
      "@agent-native/toolkit > highlight.js/lib/core",
    );
    expect(_getDefaultOptimizeDeps(tmpDir)).toContain(
      "@agent-native/toolkit > highlight.js/lib/languages/javascript",
    );
    expect(_getDefaultOptimizeDeps(tmpDir)).toContain(
      "@agent-native/toolkit > react-markdown",
    );
    expect(_getDefaultOptimizeDeps(tmpDir)).toContain(
      "@agent-native/toolkit > recharts",
    );
    expect(_getDefaultOptimizeDeps(tmpDir)).not.toContain(
      "@agent-native/core > @assistant-ui/react",
    );
    expect(_getDefaultOptimizeDeps(tmpDir)).not.toContain(
      "@agent-native/core > @excalidraw/excalidraw",
    );
    expect(_getDefaultOptimizeDeps(tmpDir)).not.toContain(
      "@agent-native/core > mermaid",
    );
    expect(_getDefaultOptimizeDeps(tmpDir)).not.toContain(
      "@agent-native/toolkit > mermaid",
    );
    expect(_getDefaultOptimizeDeps(tmpDir)).not.toContain(
      "@agent-native/toolkit > @xterm/xterm",
    );

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("aliases file:@agent-native/toolkit conditional exports to source", () => {
    const previousCwd = process.cwd();
    const toolkitRoot = path.join(repositoryRoot(), "packages/toolkit");
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "an-vite-toolkit-"));
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        dependencies: {
          "@agent-native/toolkit": pathToFileURL(toolkitRoot).href,
        },
      }),
    );

    try {
      process.chdir(tmpDir);
      const aliases =
        (
          defineConfig().resolve as {
            alias?: Array<{ find: RegExp; replacement: string }>;
          }
        )?.alias ?? [];
      const collabAlias = aliases.find((alias) =>
        alias.find.test("@agent-native/toolkit/collab-ui"),
      );
      const buttonAlias = aliases.find((alias) =>
        alias.find.test("@agent-native/toolkit/ui/button"),
      );

      expect(collabAlias?.replacement).toBe(
        path.join(toolkitRoot, "src/collab-ui/index.ts"),
      );
      expect(buttonAlias?.replacement).toBe(
        path.join(toolkitRoot, "src/ui/$1"),
      );
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("source-aliases workspace package dependencies during app builds", () => {
    const previousCwd = process.cwd();
    const workspaceRoot = repositoryRoot();
    const agentkitRoot = path.join(workspaceRoot, "packages/agentkit");
    const toolkitRoot = path.join(workspaceRoot, "packages/toolkit");
    const tmpDir = fs.mkdtempSync(
      path.join(workspaceRoot, ".tmp-an-vite-workspace-"),
    );
    const appDir = path.join(tmpDir, "test-app");
    fs.mkdirSync(appDir, { recursive: true });
    fs.writeFileSync(
      path.join(appDir, "package.json"),
      JSON.stringify({
        dependencies: {
          "@agent-native/agentkit": "workspace:*",
          "@agent-native/pinpoint": "workspace:*",
          "@agent-native/toolkit": "workspace:*",
        },
      }),
    );

    try {
      process.chdir(appDir);
      const config = defineConfig();
      const aliases =
        (
          config.resolve as {
            alias?: Array<{ find: RegExp; replacement: string }>;
          }
        )?.alias ?? [];
      const exclude =
        (config.optimizeDeps as { exclude?: string[] } | undefined)?.exclude ??
        [];

      const popoverAlias = aliases.find((alias) =>
        alias.find instanceof RegExp
          ? alias.find.test("@agent-native/toolkit/ui/popover")
          : alias.find === "@agent-native/toolkit/ui/popover",
      );

      expect(popoverAlias?.replacement).toBe(
        path.join(toolkitRoot, "src/ui/$1"),
      );
      const agentkitStylesAlias = aliases.find((alias) =>
        alias.find instanceof RegExp
          ? alias.find.test(
              "@agent-native/toolkit/app/agentkit/react/styles.css",
            )
          : alias.find ===
            "@agent-native/toolkit/app/agentkit/react/styles.css",
      );
      expect(agentkitStylesAlias?.replacement).toBe(
        path.join(toolkitRoot, "src/app/$1.css"),
      );
      const protocolAlias = aliases.find((alias) =>
        alias.find instanceof RegExp
          ? alias.find.test("@agent-native/agentkit/protocol")
          : alias.find === "@agent-native/agentkit/protocol",
      );
      expect(protocolAlias?.replacement).toBe(
        path.join(agentkitRoot, "src/protocol/index.ts"),
      );
      expect(exclude).toEqual(
        expect.arrayContaining([
          "@agent-native/agentkit",
          "@agent-native/toolkit",
        ]),
      );
      expect(exclude).not.toContain("@agent-native/pinpoint");
      expect(
        aliases.some((alias) =>
          alias.find instanceof RegExp
            ? alias.find.test("@agent-native/pinpoint/react")
            : alias.find === "@agent-native/pinpoint/react",
        ),
      ).toBe(false);
    } finally {
      process.chdir(previousCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("aliases react-router to the consuming app install", () => {
    const coreRoot = path.resolve(import.meta.dirname, "../..");
    const aliases = _getReactRouterAliases(coreRoot);
    expect(aliases).toHaveLength(2);
    expect(aliases[0]?.find.test("react-router/dom")).toBe(true);
    expect(fs.existsSync(aliases[0]!.replacement)).toBe(true);
    expect(aliases[1]?.find.test("react-router")).toBe(true);
    expect(fs.existsSync(aliases[1]!.replacement)).toBe(true);
  });
});
