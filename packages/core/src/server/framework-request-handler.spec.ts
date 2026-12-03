import { createApp, createError, readBody } from "h3";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fail } from "../action.js";
import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import { isServerRuntimeStarted } from "../db/server-runtime.js";
import { getMissingDefaultPlugins } from "../deploy/route-discovery.js";
import { createTrackingEventScope } from "../observability/tracing.js";
import { ForbiddenError } from "../sharing/errors.js";
import { createOpenAiAppsChallengeHandler } from "./core-routes-plugin.js";
import { CredentialStoreUnavailableError } from "./credential-provider.js";
import {
  awaitFrameworkBootstrapForEvent,
  awaitFrameworkReadyWithinDeadline,
  BUILDER_SIGNUP_EXPERIMENT_PATH,
  markFrameworkRoutesReadyBeforeBootstrap,
  getH3App,
  installDevConnectionCloseHook,
  markDefaultPluginProvided,
  trackPluginInit,
} from "./framework-request-handler.js";
import { PublicServerError } from "./public-server-error.js";
import {
  getRequestContext,
  getRequestUserEmail,
  hasRequestContext,
  runWithRequestContext,
} from "./request-context.js";
import { SessionResolutionUnavailableError } from "./session-resolution-errors.js";

vi.mock("../deploy/route-discovery.js", () => ({
  getMissingDefaultPlugins: vi.fn(async () => []),
}));

function createNitroApp() {
  return { h3: { "~middleware": [] as any[] } };
}

async function dispatch(
  nitroApp: any,
  pathname: string,
  onEvent?: (event: any) => void,
) {
  const url = new URL(`http://example.test${pathname}`);
  const event = {
    method: "GET",
    url,
    path: pathname,
    context: {},
    req: new Request(url, { method: "GET" }),
    res: { status: 200, headers: new Headers() },
  };
  onEvent?.(event);
  let index = 0;
  const next = async (): Promise<unknown> => {
    const middleware = nitroApp.h3["~middleware"][index++];
    if (!middleware) return { fellThrough: true };
    return middleware(event, next);
  };
  return next();
}

async function dispatchViaGeneratedMiddleware(nitroApp: any, pathname: string) {
  const url = new URL(`http://example.test${pathname}`);
  const event = {
    method: "GET",
    url,
    path: pathname,
    context: {},
    req: new Request(url, { method: "GET" }),
  };
  const route = {
    data: {
      handler: () => ({ fellThrough: true }),
    },
  };
  const middleware = nitroApp.h3["~getMiddleware"](event, route);
  let index = 0;
  const next = async (): Promise<unknown> => {
    const handler = middleware[index++];
    if (!handler) return route.data.handler();
    return handler(event, next);
  };
  return next();
}

describe("framework request handler", () => {
  afterEach(() => {
    delete process.env.APP_BASE_PATH;
    delete process.env.VITE_APP_BASE_PATH;
    delete process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX;
    delete process.env.AGENT_NATIVE_ROUTE_READY_TIMEOUT_MS;
    delete process.env.AGENT_NATIVE_DISABLED_PLUGINS;
    resetAppConfigForTests();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    delete (globalThis as Record<string, unknown>)
      .__AGENT_NATIVE_SERVER_RUNTIME__;
  });

  it("installs the dev database close hook once per Nitro app", () => {
    vi.stubEnv("NODE_ENV", "development");
    const hook = vi.fn();
    const nitroApp = {
      ...createNitroApp(),
      hooks: { hook },
    };

    getH3App(nitroApp);
    getH3App(nitroApp);

    expect(hook).toHaveBeenCalledWith("close", expect.any(Function));
    expect(hook.mock.calls.filter(([name]) => name === "close")).toHaveLength(
      1,
    );
  });

  it("dispatches a large action catalog without nesting one H3 middleware per path", async () => {
    const h3 = createApp();
    const app = getH3App({ h3 });
    const prefixes = [
      "/_agent-native/actions",
      "/_agent-native/webmcp/actions",
      "/mcp/tool",
    ];
    for (const prefix of prefixes) {
      for (let index = 0; index < 1_000; index++) {
        app.use(`${prefix}/action-${index}`, () => ({ prefix, index }));
      }
    }

    expect(h3["~middleware"].length).toBeLessThan(100);
    const response = await h3.fetch(
      new Request("http://example.test/_agent-native/actions/action-365"),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      prefix: "/_agent-native/actions",
      index: 365,
    });
    const last = await h3.fetch(
      new Request("http://example.test/mcp/tool/action-999"),
    );
    expect(last.status).toBe(200);
    expect(await last.json()).toEqual({ prefix: "/mcp/tool", index: 999 });
    const unmatched = await h3.fetch(new Request("http://example.test/home"));
    expect(unmatched.status).toBe(404);
  });

  it("marks server-runtime duty started on the first getH3App() call for a nitroApp", () => {
    expect(isServerRuntimeStarted()).toBe(false);

    const nitroApp = createNitroApp();
    getH3App(nitroApp);

    expect(isServerRuntimeStarted()).toBe(true);
  });

  it("runs a hand-written /api route inside an identity-free RequestContext", async () => {
    vi.stubEnv("AGENT_USER_EMAIL", "deploy-admin@example.com");
    const nitroApp = createNitroApp();
    getH3App(nitroApp);

    let sawContext: boolean | undefined;
    let sawEmail: string | undefined = "unset";
    nitroApp.h3["~middleware"].push((_event: any, next: () => unknown) => {
      sawContext = hasRequestContext();
      sawEmail = getRequestUserEmail();
      return next();
    });

    await dispatch(nitroApp, "/api/coach/users/someone@example.com");

    expect(sawContext).toBe(true);
    expect(sawEmail).toBeUndefined();
    vi.unstubAllEnvs();
  });

  it("scopes shared database pools to each Cloudflare H3 request", async () => {
    const workerGlobal = globalThis as typeof globalThis & {
      __env__?: unknown;
    };
    const previousEnvironment = Object.getOwnPropertyDescriptor(
      workerGlobal,
      "__env__",
    );
    workerGlobal.__env__ = {};
    try {
      const { sharedDbPool } = await import("../db/client.js");
      const nitroApp = createNitroApp();
      getH3App(nitroApp);

      const pools: Array<{
        query: () => Promise<void>;
        end: () => Promise<void>;
      }> = [];
      const pool = sharedDbPool(
        "framework-request-test",
        "postgres://db.test/app",
        () => {
          const created = {
            query: vi.fn(async () => {}),
            end: vi.fn(async () => {}),
          };
          pools.push(created);
          return created;
        },
      );
      nitroApp.h3["~middleware"].push(
        async (_event: any, next: () => unknown) => {
          await pool.query();
          return next();
        },
      );

      await dispatch(nitroApp, "/api/pool-scope");

      expect(pools).toHaveLength(1);
      expect(pools[0]?.query).toHaveBeenCalledOnce();
      expect(pools[0]?.end).toHaveBeenCalledOnce();
    } finally {
      if (previousEnvironment) {
        Object.defineProperty(workerGlobal, "__env__", previousEnvironment);
      } else {
        delete workerGlobal.__env__;
      }
    }
  });

  it("lets a handler's own request context shadow the boundary store", async () => {
    const nitroApp = createNitroApp();
    getH3App(nitroApp);

    let sawEmail: string | undefined;
    nitroApp.h3["~middleware"].push((_event: any, next: () => unknown) =>
      runWithRequestContext({ userEmail: "alice@example.com" }, () => {
        sawEmail = getRequestUserEmail();
        return next();
      }),
    );

    await dispatch(nitroApp, "/api/coach/users");
    expect(sawEmail).toBe("alice@example.com");
  });

  it("installs a fresh tracking scope for nested requests", async () => {
    const nitroApp = createNitroApp();
    getH3App(nitroApp);

    let nestedScope: unknown;
    nitroApp.h3["~middleware"].push((_event: any, next: () => unknown) => {
      nestedScope = getRequestContext()?.trackingScope;
      return next();
    });

    const parentScope = createTrackingEventScope();
    await runWithRequestContext({ trackingScope: parentScope }, () =>
      dispatch(nitroApp, "/api/nested"),
    );

    expect(nestedScope).toBeDefined();
    expect(nestedScope).not.toBe(parentScope);
  });

  it("dispatches bare framework routes with a mount-relative pathname", async () => {
    const nitroApp = createNitroApp();
    getH3App(nitroApp).use("/_agent-native/extensions", (event: any) => ({
      mountPrefix: event.context._mountPrefix,
      mountedPathname: event.context._mountedPathname,
      pathname: event.url.pathname,
    }));

    await expect(
      dispatch(nitroApp, "/_agent-native/extensions/extension-1/render"),
    ).resolves.toEqual({
      mountPrefix: "/_agent-native/extensions",
      mountedPathname: "/_agent-native/extensions/extension-1/render",
      pathname: "/extension-1/render",
    });
  });

  it("does not log or write a 500 response for client-aborted framework routes", async () => {
    const nitroApp = createNitroApp();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const debugSpy = vi.spyOn(console, "debug").mockImplementation(() => {});
    getH3App(nitroApp).use("/_agent-native/poll", () => {
      const error = new Error("aborted") as Error & { code?: string };
      error.code = "ECONNRESET";
      throw error;
    });

    await expect(dispatch(nitroApp, "/_agent-native/poll")).resolves.toBe(
      undefined,
    );

    expect(errorSpy).not.toHaveBeenCalled();
    expect(debugSpy).toHaveBeenCalledWith(
      "[agent-native] GET /_agent-native/poll aborted by client: aborted",
    );
  });

  it("writes a JSON error for a route that throws after reading the body", async () => {
    const nitroApp = createNitroApp();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const debugSpy = vi.spyOn(console, "debug").mockImplementation(() => {});
    getH3App(nitroApp).use("/_agent-native/org/invitations", async (event) => {
      const body = await readBody<{ email?: string }>(event);
      if (!body?.email) {
        throw createError({ statusCode: 400, message: "Email is required" });
      }
      return { ok: true };
    });

    let event: any;
    const result = await dispatch(
      nitroApp,
      "/_agent-native/org/invitations",
      (e) => {
        event = e;
        e.method = "POST";
        e.req = new Request(e.url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: e.url.origin,
            "sec-fetch-site": "same-origin",
          },
          body: JSON.stringify({ email: "" }),
        });
        // A Node IncomingMessage is destroyed once its body is fully read,
        // while the client is still connected and waiting for this response.
        e.node = { req: { destroyed: true }, res: { destroyed: false } };
      },
    );

    expect(result).toEqual({ error: "Email is required" });
    expect(event.res.status).toBe(400);
    expect(event.res.headers.get("content-type")).toBe("application/json");
    expect(debugSpy).not.toHaveBeenCalled();
  });

  it("keeps a thrown error's code in the JSON error", async () => {
    const nitroApp = createNitroApp();
    vi.spyOn(console, "error").mockImplementation(() => {});
    getH3App(nitroApp).use("/_agent-native/agent-chat", () => {
      throw createError({
        statusCode: 403,
        statusMessage: "Use Builder.io or a provider API key before chatting.",
        data: { code: "AGENT_CHAT_AI_SETUP_REQUIRED" },
      });
    });

    let event: any;
    const result = await dispatch(
      nitroApp,
      "/_agent-native/agent-chat",
      (e) => {
        event = e;
      },
    );

    expect(result).toEqual({
      error: "Use Builder.io or a provider API key before chatting.",
      code: "AGENT_CHAT_AI_SETUP_REQUIRED",
    });
    expect(event.res.status).toBe(403);
  });

  it("keeps an action refusal's errorCode and details in the JSON error", async () => {
    const nitroApp = createNitroApp();
    vi.spyOn(console, "error").mockImplementation(() => {});
    getH3App(nitroApp).use("/_agent-native/agent-chat", () => {
      fail("Daily credit limit reached.", {
        errorCode: "an_studio_limit_reached",
        statusCode: 429,
        details: { kind: "daily" },
      });
    });

    const result = await dispatch(nitroApp, "/_agent-native/agent-chat");

    expect(result).toEqual({
      error: "Daily credit limit reached.",
      errorCode: "an_studio_limit_reached",
      details: { kind: "daily" },
    });
  });

  it.each([
    {
      name: "unclassified",
      statusCode: undefined,
      unhandled: false,
      retry: null,
    },
    {
      name: "typed unavailable",
      statusCode: 503,
      unhandled: false,
      retry: "5",
    },
    { name: "rate limited", statusCode: 429, unhandled: false, retry: "5" },
    {
      name: "authentication challenge",
      statusCode: 401,
      unhandled: false,
      retry: null,
    },
    {
      name: "redacted unavailable",
      statusCode: 503,
      unhandled: true,
      retry: null,
    },
  ])(
    "filters error response headers for $name",
    async ({ statusCode, unhandled, retry }) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const app = createNitroApp();
      const error = Object.assign(new Error("Internal server error"), {
        ...(statusCode === undefined ? {} : { statusCode }),
        unhandled,
        headers: {
          "Retry-After": "5",
          "WWW-Authenticate": 'Bearer realm="test"',
          "Set-Cookie": "fake-session=untrusted",
          "Content-Length": "999999",
          "Content-Encoding": "gzip",
          "X-Private-Diagnostic": "private-diagnostic",
        },
      });
      getH3App(app).use("/_agent-native/header-probe", () => {
        throw error;
      });
      let headers: Headers | undefined;
      const body = await dispatch(
        app,
        "/_agent-native/header-probe",
        (event) => {
          headers = event.res.headers;
        },
      );
      expect(body).toEqual({ error: "Internal server error" });
      expect(headers?.get("retry-after")).toBe(retry);
      expect(headers?.get("www-authenticate")).toBe(
        statusCode === 401 ? 'Bearer realm="test"' : null,
      );
      expect(headers?.get("content-type")).toBe("application/json");
      for (const key of [
        "set-cookie",
        "content-length",
        "content-encoding",
        "x-private-diagnostic",
      ]) {
        expect(headers?.get(key)).toBeNull();
      }
    },
  );

  it.each([500, 502, 503])(
    "redacts a declared %s diagnostic without losing its status and code",
    async (statusCode) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const app = createNitroApp();
      const diagnostic = "fake private route diagnostic";
      const error = createError({
        statusCode,
        message: diagnostic,
        data: { code: "FAKE_BACKEND_FAILURE" },
      });
      getH3App(app).use("/_agent-native/declared-failure", () => {
        throw error;
      });
      let response: { status: number; headers: Headers } | undefined;

      const result = await dispatch(
        app,
        "/_agent-native/declared-failure",
        (e: { res: { status: number; headers: Headers } }) => {
          response = e.res;
        },
      );

      expect(response?.status).toBe(statusCode);
      expect(result).toEqual({
        error: "Internal server error",
        code: "FAKE_BACKEND_FAILURE",
      });
      expect(JSON.stringify(result)).not.toContain(diagnostic);
    },
  );

  it("retains the safe typed session-unavailable message and retry header", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const cause = new Error("fake private session diagnostic");
    const failure = new SessionResolutionUnavailableError({ cause });
    const app = createNitroApp();
    getH3App(app).use("/_agent-native/safe-session-failure", () => {
      throw failure;
    });
    let response: { status: number; headers: Headers } | undefined;

    const result = await dispatch(
      app,
      "/_agent-native/safe-session-failure",
      (e: { res: { status: number; headers: Headers } }) => {
        response = e.res;
      },
    );

    expect(response?.status).toBe(503);
    expect(response?.headers.get("retry-after")).toBe("5");
    expect(result).toEqual({ error: "Session unavailable" });
    expect(failure.cause).toBe(cause);
    expect(JSON.stringify(result)).not.toContain(cause.message);
  });

  it("uses an explicitly public error's safe text instead of later diagnostics", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const cause = new Error("fake private original diagnostic");
    const error = Object.assign(
      new PublicServerError("Safe retry instruction", { cause }),
      { statusCode: 503, message: "fake private replacement diagnostic" },
    );
    const app = createNitroApp();
    getH3App(app).use("/_agent-native/explicit-public-error", () => {
      throw error;
    });

    const result = await dispatch(app, "/_agent-native/explicit-public-error");

    expect(result).toEqual({ error: "Safe retry instruction" });
    expect(error.cause).toBe(cause);
    expect(JSON.stringify(result)).not.toContain(cause.message);
    expect(JSON.stringify(result)).not.toContain(error.message);
  });

  it.each(["healthy", "store", "unexpected", "forbidden"])(
    "preserves the %s HTTP boundary",
    async (kind) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const cause = Object.assign(new Error("private database diagnostic"), {
        code: "57014",
      });
      const unavailable = new CredentialStoreUnavailableError(cause);
      const app = createNitroApp();
      getH3App(app).use("/_agent-native/availability-probe", () => {
        if (kind === "store") throw unavailable;
        if (kind === "unexpected") throw cause;
        if (kind === "forbidden") throw new ForbiddenError();
        return { ok: true };
      });
      let event: any;
      const result = await dispatch(
        app,
        "/_agent-native/availability-probe",
        (e) => {
          event = e;
        },
      );
      expect(event.res.status).toBe(
        { healthy: 200, store: 503, unexpected: 500, forbidden: 403 }[kind],
      );
      expect(result).toEqual(
        kind === "healthy"
          ? { ok: true }
          : kind === "store"
            ? {
                error: unavailable.message,
                code: "credential_store_unavailable",
              }
            : {
                error:
                  kind === "forbidden" ? "Forbidden" : "Internal server error",
              },
      );
      expect(event.res.headers.get("retry-after")).toBe(
        kind === "store" ? "5" : null,
      );
      expect(JSON.stringify(result)).not.toContain(cause.message);
      expect(unavailable.cause).toBe(cause);
    },
  );

  it("treats a closed response as a client abort", async () => {
    const nitroApp = createNitroApp();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "debug").mockImplementation(() => {});
    getH3App(nitroApp).use("/_agent-native/org/members", () => {
      throw createError({ statusCode: 500, message: "offboarding failed" });
    });

    await expect(
      dispatch(nitroApp, "/_agent-native/org/members/a%40example.com", (e) => {
        e.node = { req: { destroyed: true }, res: { destroyed: true } };
      }),
    ).resolves.toBe(undefined);

    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("keeps dynamic framework middleware visible to Nitro generated dispatchers", async () => {
    const nitroApp = createNitroApp();
    nitroApp.h3["~getMiddleware"] = () => [];

    getH3App(nitroApp).use("/_agent-native/ping", (event: any) => ({
      mountPrefix: event.context._mountPrefix,
      pathname: event.url.pathname,
    }));

    await expect(
      dispatchViaGeneratedMiddleware(nitroApp, "/_agent-native/ping"),
    ).resolves.toEqual({
      mountPrefix: "/_agent-native/ping",
      pathname: "/",
    });
  });

  it("rewraps the generated dispatcher if Nitro replaces it later", async () => {
    const nitroApp = createNitroApp();
    nitroApp.h3["~getMiddleware"] = () => [];

    getH3App(nitroApp).use("/_agent-native/ping", () => ({ ok: "first" }));

    await expect(
      dispatchViaGeneratedMiddleware(nitroApp, "/_agent-native/ping"),
    ).resolves.toEqual({ ok: "first" });

    nitroApp.h3["~getMiddleware"] = () => [];
    getH3App(nitroApp).use("/_agent-native/builder/status", () => ({
      ok: "second",
    }));

    await expect(
      dispatchViaGeneratedMiddleware(nitroApp, "/_agent-native/builder/status"),
    ).resolves.toEqual({ ok: "second" });
  });

  it("dispatches with a mount-relative event.path for legacy handlers", async () => {
    const nitroApp = createNitroApp();
    getH3App(nitroApp).use("/_agent-native/resources", (event: any) => ({
      pathname: event.url.pathname,
      path: event.path,
    }));

    await expect(
      dispatch(nitroApp, "/_agent-native/resources/doc-1?raw=1"),
    ).resolves.toEqual({
      pathname: "/doc-1",
      path: "/doc-1?raw=1",
    });
  });

  it("restores event.path before falling through to downstream middleware", async () => {
    const nitroApp = createNitroApp();
    getH3App(nitroApp).use("/_agent-native/resources", () => undefined);
    getH3App(nitroApp).use((event: any) => ({
      pathname: event.url.pathname,
      path: event.path,
    }));

    await expect(
      dispatch(nitroApp, "/_agent-native/resources/doc-1?raw=1"),
    ).resolves.toEqual({
      pathname: "/_agent-native/resources/doc-1",
      path: "/_agent-native/resources/doc-1?raw=1",
    });
  });

  it("dispatches a public framework prefix onto the internal mount", async () => {
    process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX =
      "/_platform";
    const nitroApp = createNitroApp();
    getH3App(nitroApp).use("/_agent-native/resources", (event: any) => ({
      mountPrefix: event.context._mountPrefix,
      mountedPathname: event.context._mountedPathname,
      publicPathname: event.context._frameworkPublicPathname,
      pathname: event.url.pathname,
      path: event.path,
      search: event.url.search,
    }));

    await expect(
      dispatch(nitroApp, "/_platform/resources/tree?scope=org"),
    ).resolves.toEqual({
      mountPrefix: "/_agent-native/resources",
      mountedPathname: "/_agent-native/resources/tree",
      publicPathname: "/_platform/resources/tree",
      pathname: "/tree",
      path: "/tree?scope=org",
      search: "?scope=org",
    });
  });

  it("composes the public prefix with APP_BASE_PATH", async () => {
    process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX =
      "/_platform";
    process.env.APP_BASE_PATH = "/docs";
    const nitroApp = createNitroApp();
    getH3App(nitroApp).use("/_agent-native/resources", (event: any) => ({
      mountPrefix: event.context._mountPrefix,
      pathname: event.url.pathname,
    }));

    await expect(
      dispatch(nitroApp, "/docs/_platform/resources/tree"),
    ).resolves.toEqual({
      mountPrefix: "/docs/_agent-native/resources",
      pathname: "/tree",
    });
  });

  it("retires the internal prefix once a public one is configured", async () => {
    process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX =
      "/_platform";
    const nitroApp = createNitroApp();
    const handler = vi.fn(() => ({ served: true }));
    getH3App(nitroApp).use("/_agent-native/resources", handler);

    let status: number | undefined;
    const body = await dispatch(
      nitroApp,
      "/_agent-native/resources/tree",
      (event) => {
        Object.defineProperty(event.res, "status", {
          set(value: number) {
            status = value;
          },
          get() {
            return status ?? 200;
          },
        });
      },
    );
    expect(body).toEqual({ error: "Not found" });
    expect(status).toBe(404);
    expect(handler).not.toHaveBeenCalled();
  });

  it("leaves a similar public prefix and app routes alone", async () => {
    process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX =
      "/_platform";
    const nitroApp = createNitroApp();
    const handler = vi.fn(() => ({ served: true }));
    getH3App(nitroApp).use("/_agent-native/resources", handler);

    await expect(
      dispatch(nitroApp, "/_platform-extra/resources/tree"),
    ).resolves.toEqual({ fellThrough: true });
    await expect(dispatch(nitroApp, "/api/resources")).resolves.toEqual({
      fellThrough: true,
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it("refuses a malformed deployment prefix at boot", () => {
    process.env.AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX = "/api";
    expect(() => getH3App(createNitroApp())).toThrow(/reserved namespace/);
  });

  it("dispatches framework routes under APP_BASE_PATH", async () => {
    process.env.APP_BASE_PATH = "/docs";
    const nitroApp = createNitroApp();
    getH3App(nitroApp).use("/_agent-native/resources", (event: any) => ({
      mountPrefix: event.context._mountPrefix,
      mountedPathname: event.context._mountedPathname,
      pathname: event.url.pathname,
      path: event.path,
    }));

    await expect(
      dispatch(nitroApp, "/docs/_agent-native/resources/tree"),
    ).resolves.toEqual({
      mountPrefix: "/docs/_agent-native/resources",
      mountedPathname: "/docs/_agent-native/resources/tree",
      pathname: "/tree",
      path: "/tree",
    });
  });

  it("dispatches well-known routes under APP_BASE_PATH", async () => {
    process.env.APP_BASE_PATH = "/starter";
    const nitroApp = createNitroApp();
    getH3App(nitroApp).use("/.well-known/agent-card.json", (event: any) => ({
      mountPrefix: event.context._mountPrefix,
      mountedPathname: event.context._mountedPathname,
      pathname: event.url.pathname,
      path: event.path,
    }));

    await expect(
      dispatch(nitroApp, "/starter/.well-known/agent-card.json"),
    ).resolves.toEqual({
      mountPrefix: "/starter/.well-known/agent-card.json",
      mountedPathname: "/starter/.well-known/agent-card.json",
      pathname: "/",
      path: "/",
    });
  });

  it("does not serve the OpenAI challenge token on a suffix path", async () => {
    const nitroApp = createNitroApp();
    const path = "/.well-known/openai-apps-challenge";
    let challengeEvent: any;
    getH3App(nitroApp).use(
      path,
      createOpenAiAppsChallengeHandler(() => "challenge-token"),
    );

    const result = await dispatch(nitroApp, `${path}/extra`, (event) => {
      challengeEvent = event;
    });

    expect(result).toBe("");
    expect(challengeEvent.res.status).toBe(404);
  });

  it("dispatches the public MCP alias under APP_BASE_PATH", async () => {
    process.env.APP_BASE_PATH = "/starter";
    const nitroApp = createNitroApp();
    getH3App(nitroApp).use("/mcp", (event: any) => ({
      mountPrefix: event.context._mountPrefix,
      mountedPathname: event.context._mountedPathname,
      pathname: event.url.pathname,
      path: event.path,
    }));

    await expect(dispatch(nitroApp, "/starter/mcp")).resolves.toEqual({
      mountPrefix: "/starter/mcp",
      mountedPathname: "/starter/mcp",
      pathname: "/",
      path: "/",
    });
  });

  it("waits for default plugin bootstrap before app-scoped well-known routes fall through", async () => {
    process.env.APP_BASE_PATH = "/starter";
    let release!: () => void;
    const ready = new Promise<void>((resolve) => {
      release = resolve;
    });
    const nitroApp = createNitroApp();
    vi.mocked(getMissingDefaultPlugins).mockImplementationOnce(async () => {
      await ready;
      getH3App(nitroApp).use("/.well-known/agent-card.json", () => ({
        ok: true,
      }));
      return [];
    });

    getH3App(nitroApp);
    const pending = dispatch(nitroApp, "/starter/.well-known/agent-card.json");
    await Promise.resolve();

    release();

    await expect(pending).resolves.toEqual({ ok: true });
  });

  it("waits for default plugin bootstrap before the root route falls through", async () => {
    let release!: () => void;
    const bootstrap = new Promise<void>((resolve) => {
      release = resolve;
    });
    const nitroApp = createNitroApp();
    vi.mocked(getMissingDefaultPlugins).mockImplementationOnce(async () => {
      await bootstrap;
      getH3App(nitroApp).use("/", () => ({ ok: true }));
      return [];
    });

    getH3App(nitroApp);
    let settled = false;
    const pending = dispatch(nitroApp, "/").then((result) => {
      settled = true;
      return result;
    });
    await Promise.resolve();
    await Promise.resolve();

    expect(settled).toBe(false);
    release();

    await expect(pending).resolves.toEqual({ ok: true });
  });

  it("waits for default plugin bootstrap before an app-scoped root route falls through", async () => {
    process.env.APP_BASE_PATH = "/docs";
    let release!: () => void;
    const bootstrap = new Promise<void>((resolve) => {
      release = resolve;
    });
    const nitroApp = createNitroApp();
    vi.mocked(getMissingDefaultPlugins).mockImplementationOnce(async () => {
      await bootstrap;
      getH3App(nitroApp).use("/", () => ({ ok: true }));
      return [];
    });

    getH3App(nitroApp);
    let settled = false;
    const pending = dispatch(nitroApp, "/docs").then((result) => {
      settled = true;
      return result;
    });
    await Promise.resolve();
    await Promise.resolve();

    expect(settled).toBe(false);
    release();

    await expect(pending).resolves.toEqual({ ok: true });
  });

  it("waits for default plugin bootstrap before a trailing-slash app root falls through", async () => {
    process.env.APP_BASE_PATH = "/docs";
    let release!: () => void;
    const bootstrap = new Promise<void>((resolve) => {
      release = resolve;
    });
    const nitroApp = createNitroApp();
    vi.mocked(getMissingDefaultPlugins).mockImplementationOnce(async () => {
      await bootstrap;
      getH3App(nitroApp).use("/", () => ({ ok: true }));
      return [];
    });

    getH3App(nitroApp);
    let settled = false;
    const pending = dispatch(nitroApp, "/docs/").then((result) => {
      settled = true;
      return result;
    });
    await Promise.resolve();
    await Promise.resolve();

    expect(settled).toBe(false);
    release();

    await expect(pending).resolves.toEqual({ ok: true });
  });

  it("does not treat an app-scoped child route as the root route", async () => {
    process.env.APP_BASE_PATH = "/docs";
    const nitroApp = createNitroApp();
    getH3App(nitroApp).use("/", () => ({ root: true }));

    await expect(
      dispatch(nitroApp, "/docs/_agent-native/resources"),
    ).resolves.toEqual({ fellThrough: true });
  });

  it("holds framework requests before already-registered middleware runs", async () => {
    let release!: () => void;
    let pluginsReady = false;
    const ready = new Promise<void>((resolve) => {
      release = () => {
        pluginsReady = true;
        resolve();
      };
    });
    const observedPluginReadiness: boolean[] = [];
    const nitroApp = createNitroApp();
    nitroApp.h3["~middleware"].push(async (_event: any, next: any) => {
      observedPluginReadiness.push(pluginsReady);
      return next();
    });
    vi.mocked(getMissingDefaultPlugins).mockImplementationOnce(async () => {
      await ready;
      getH3App(nitroApp).use("/_agent-native/mcp", () => ({
        ok: true,
      }));
      return [];
    });

    getH3App(nitroApp);
    const pending = dispatch(nitroApp, "/_agent-native/mcp");
    await Promise.resolve();
    await Promise.resolve();

    expect(observedPluginReadiness).toEqual([]);
    release();

    await expect(pending).resolves.toEqual({ ok: true });
    expect(observedPluginReadiness).toEqual([true]);
  });

  it("does not auto-mount a default plugin slot marked as provided at runtime", async () => {
    const nitroApp = createNitroApp();
    markDefaultPluginProvided(nitroApp, "agent-chat");
    vi.mocked(getMissingDefaultPlugins).mockResolvedValueOnce(["agent-chat"]);

    getH3App(nitroApp);

    await expect(
      dispatch(nitroApp, "/.well-known/agent-card.json"),
    ).resolves.toEqual({ fellThrough: true });
  });

  it("waits for async plugin registration before discovering missing defaults", async () => {
    const nitroApp = createNitroApp();
    vi.mocked(getMissingDefaultPlugins).mockResolvedValueOnce(["agent-chat"]);

    getH3App(nitroApp);
    await Promise.resolve();
    markDefaultPluginProvided(nitroApp, "agent-chat");

    await expect(
      dispatch(nitroApp, "/.well-known/agent-card.json"),
    ).resolves.toEqual({ fellThrough: true });
  });

  it("does not auto-mount a default plugin slot refused by plugins.disabled", async () => {
    process.env.AGENT_NATIVE_DISABLED_PLUGINS = "agent-chat";
    resetAppConfigForTests();
    const nitroApp = createNitroApp();
    vi.mocked(getMissingDefaultPlugins).mockResolvedValueOnce(["agent-chat"]);

    getH3App(nitroApp);

    await expect(
      dispatch(nitroApp, "/.well-known/agent-card.json"),
    ).resolves.toEqual({ fellThrough: true });
  });

  it("honours a plugins.disabled set by a server plugin that runs after bootstrap starts", async () => {
    const nitroApp = createNitroApp();
    vi.mocked(getMissingDefaultPlugins).mockResolvedValueOnce(["agent-chat"]);

    getH3App(nitroApp);
    defineAppConfig({ plugins: { disabled: ["agent-chat"] } });

    await expect(
      dispatch(nitroApp, "/.well-known/agent-card.json"),
    ).resolves.toEqual({ fellThrough: true });
  });

  it("surfaces an unknown plugins.disabled slot instead of dropping every default plugin", () => {
    process.env.AGENT_NATIVE_DISABLED_PLUGINS = "agent-chatt";
    resetAppConfigForTests();

    expect(() => getH3App(createNitroApp())).toThrow(/"disabled"/);
  });

  it("does not block unrelated framework routes on route-scoped plugin init", async () => {
    const nitroApp = createNitroApp();
    let release!: () => void;
    const ready = new Promise<void>((resolve) => {
      release = resolve;
    });

    getH3App(nitroApp).use("/_agent-native/auth/session", () => ({
      ok: true,
    }));
    trackPluginInit(nitroApp, ready, {
      paths: ["/_agent-native/agent-chat"],
    });

    await expect(
      dispatch(nitroApp, "/_agent-native/auth/session"),
    ).resolves.toEqual({ ok: true });

    release();
  });

  it("dispatches an explicitly early route while default bootstrap is pending", async () => {
    const nitroApp = createNitroApp();
    let release!: () => void;
    const bootstrap = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.mocked(getMissingDefaultPlugins).mockImplementationOnce(async () => {
      await bootstrap;
      return [];
    });

    markFrameworkRoutesReadyBeforeBootstrap(nitroApp, [
      "/_agent-native/sign-in",
    ]);
    getH3App(nitroApp).use("/_agent-native/sign-in", () => ({ ok: true }));

    await expect(dispatch(nitroApp, "/_agent-native/sign-in")).resolves.toEqual(
      { ok: true },
    );

    release();
  });

  it("dispatches /_agent-native/embed/start without waiting for default bootstrap", async () => {
    const nitroApp = createNitroApp();
    let release!: () => void;
    const bootstrap = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.mocked(getMissingDefaultPlugins).mockImplementationOnce(async () => {
      await bootstrap;
      return [];
    });

    markFrameworkRoutesReadyBeforeBootstrap(nitroApp, [
      "/_agent-native/embed/start",
    ]);
    getH3App(nitroApp).use("/_agent-native/embed/start", () => ({
      ok: true,
    }));

    await expect(
      dispatch(nitroApp, "/_agent-native/embed/start"),
    ).resolves.toEqual({ ok: true });

    release();
  });

  it("dispatches /_agent-native/auth/session without waiting for default bootstrap", async () => {
    const nitroApp = createNitroApp();
    let release!: () => void;
    const bootstrap = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.mocked(getMissingDefaultPlugins).mockImplementationOnce(async () => {
      await bootstrap;
      return [];
    });

    markFrameworkRoutesReadyBeforeBootstrap(nitroApp, ["/_agent-native/auth"]);
    getH3App(nitroApp).use("/_agent-native/auth/session", () => ({
      ok: true,
    }));

    await expect(
      dispatch(nitroApp, "/_agent-native/auth/session"),
    ).resolves.toEqual({ ok: true });

    release();
  });

  it("waits for default bootstrap on /_agent-native/auth/builder-signup-experiment when only /_agent-native/auth is marked early", async () => {
    const nitroApp = createNitroApp();
    let release!: () => void;
    const bootstrap = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.mocked(getMissingDefaultPlugins).mockImplementationOnce(async () => {
      await bootstrap;
      getH3App(nitroApp).use(BUILDER_SIGNUP_EXPERIMENT_PATH, () => ({
        status: "assigned",
      }));
      return [];
    });

    markFrameworkRoutesReadyBeforeBootstrap(nitroApp, ["/_agent-native/auth"]);
    getH3App(nitroApp);

    let settled = false;
    const pending = dispatch(nitroApp, BUILDER_SIGNUP_EXPERIMENT_PATH).then(
      (value) => {
        settled = true;
        return value;
      },
    );
    await Promise.resolve();
    await Promise.resolve();
    expect(settled).toBe(false);

    release();
    await expect(pending).resolves.toEqual({ status: "assigned" });
  });

  it("dispatches /_agent-native/auth/builder-signup-experiment early only when explicitly marked ready", async () => {
    const nitroApp = createNitroApp();
    let release!: () => void;
    const bootstrap = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.mocked(getMissingDefaultPlugins).mockImplementationOnce(async () => {
      await bootstrap;
      return [];
    });

    markFrameworkRoutesReadyBeforeBootstrap(nitroApp, [
      "/_agent-native/auth",
      BUILDER_SIGNUP_EXPERIMENT_PATH,
    ]);
    getH3App(nitroApp).use(BUILDER_SIGNUP_EXPERIMENT_PATH, () => ({
      status: "assigned",
    }));

    await expect(
      dispatch(nitroApp, BUILDER_SIGNUP_EXPERIMENT_PATH),
    ).resolves.toEqual({ status: "assigned" });

    release();
  });

  it("awaits deferred default bootstrap via awaitFrameworkBootstrapForEvent", async () => {
    const nitroApp = createNitroApp();
    let release!: () => void;
    const bootstrap = new Promise<void>((resolve) => {
      release = resolve;
    });
    let bootstrapped = false;
    vi.mocked(getMissingDefaultPlugins).mockImplementationOnce(async () => {
      await bootstrap;
      bootstrapped = true;
      return [];
    });

    markFrameworkRoutesReadyBeforeBootstrap(nitroApp, ["/_agent-native/auth"]);
    getH3App(nitroApp).use("/_agent-native/auth/callback", async (event) => {
      await awaitFrameworkBootstrapForEvent(event);
      return { bootstrapped };
    });

    let settled = false;
    const pending = dispatch(nitroApp, "/_agent-native/auth/callback").then(
      (value) => {
        settled = true;
        return value;
      },
    );
    await Promise.resolve();
    await Promise.resolve();
    expect(settled).toBe(false);

    release();
    await expect(pending).resolves.toEqual({ bootstrapped: true });
  });

  it("still dispatches other auth paths before bootstrap when only the auth prefix is marked early", async () => {
    const nitroApp = createNitroApp();
    let release!: () => void;
    const bootstrap = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.mocked(getMissingDefaultPlugins).mockImplementationOnce(async () => {
      await bootstrap;
      return [];
    });

    markFrameworkRoutesReadyBeforeBootstrap(nitroApp, ["/_agent-native/auth"]);
    getH3App(nitroApp).use("/_agent-native/auth/session", () => ({
      early: true,
    }));

    await expect(
      dispatch(nitroApp, "/_agent-native/auth/session"),
    ).resolves.toEqual({ early: true });

    release();
  });

  describe("framework ready deadline", () => {
    it("resolves once the awaited promise resolves", async () => {
      vi.stubEnv("AGENT_NATIVE_ROUTE_READY_TIMEOUT_MS", "50");
      await expect(
        awaitFrameworkReadyWithinDeadline(Promise.resolve("ready")),
      ).resolves.toBeUndefined();
    });

    it("rejects when the promise rejects instead of reporting ready", async () => {
      await expect(
        awaitFrameworkReadyWithinDeadline(
          Promise.reject(new Error("bootstrap failed")),
        ),
      ).rejects.toThrow("bootstrap failed");
    });

    it("throws after the configured deadline when the promise never settles", async () => {
      vi.useFakeTimers();
      try {
        vi.stubEnv("AGENT_NATIVE_ROUTE_READY_TIMEOUT_MS", "40");
        const outcome = awaitFrameworkReadyWithinDeadline(
          new Promise<void>(() => {}),
        ).then(
          () => "resolved",
          (error: Error) => error.message,
        );
        await vi.advanceTimersByTimeAsync(39);
        let settled = false;
        void outcome.then(() => {
          settled = true;
        });
        await vi.advanceTimersByTimeAsync(0);
        expect(settled).toBe(false);
        await vi.advanceTimersByTimeAsync(1);
        await expect(outcome).resolves.toBe(
          "Framework routes did not become ready",
        );
      } finally {
        vi.useRealTimers();
      }
    });

    it.each(["", "abc", "0", "-5"])(
      "falls back to the 25 second deadline for an invalid setting %j",
      async (value) => {
        vi.useFakeTimers();
        try {
          vi.stubEnv("AGENT_NATIVE_ROUTE_READY_TIMEOUT_MS", value);
          const outcome = awaitFrameworkReadyWithinDeadline(
            new Promise<void>(() => {}),
          ).then(
            () => "resolved",
            (error: Error) => error.message,
          );
          let settled = false;
          void outcome.then(() => {
            settled = true;
          });
          await vi.advanceTimersByTimeAsync(24_999);
          expect(settled).toBe(false);
          await vi.advanceTimersByTimeAsync(1);
          await expect(outcome).resolves.toBe(
            "Framework routes did not become ready",
          );
        } finally {
          vi.useRealTimers();
        }
      },
    );

    it("fails a request-scoped bootstrap wait that never completes", async () => {
      vi.useFakeTimers();
      try {
        vi.stubEnv("AGENT_NATIVE_ROUTE_READY_TIMEOUT_MS", "30");
        const nitroApp = createNitroApp();
        vi.mocked(getMissingDefaultPlugins).mockImplementationOnce(
          () => new Promise<string[]>(() => {}),
        );
        markFrameworkRoutesReadyBeforeBootstrap(nitroApp, [
          "/_agent-native/auth",
        ]);
        getH3App(nitroApp).use(
          "/_agent-native/auth/callback",
          async (event) => {
            try {
              await awaitFrameworkBootstrapForEvent(event);
              return { ready: true };
            } catch (error) {
              return { error: (error as Error).message };
            }
          },
        );
        const pending = dispatch(nitroApp, "/_agent-native/auth/callback");
        await vi.advanceTimersByTimeAsync(30);
        await expect(pending).resolves.toEqual({
          error: "Framework routes did not become ready",
        });
      } finally {
        vi.useRealTimers();
      }
    });

    it("does not wait when the event has no framework app", async () => {
      await expect(
        awaitFrameworkBootstrapForEvent({
          context: {},
        } as unknown as Parameters<typeof awaitFrameworkBootstrapForEvent>[0]),
      ).resolves.toBeUndefined();
    });
  });

  it("does not wait for unscoped plugin initialization on an early route", async () => {
    const nitroApp = createNitroApp();
    let release!: () => void;
    const ready = new Promise<void>((resolve) => {
      release = resolve;
    });

    markFrameworkRoutesReadyBeforeBootstrap(nitroApp, [
      "/_agent-native/sign-in",
    ]);
    getH3App(nitroApp).use("/_agent-native/sign-in", () => ({ ok: true }));
    trackPluginInit(nitroApp, ready);

    await expect(dispatch(nitroApp, "/_agent-native/sign-in")).resolves.toEqual(
      { ok: true },
    );

    release();
  });

  it.each(["/sign-in", "/login", "/signup"])(
    "does not wait for unscoped plugin initialization on canonical auth route %s",
    async (path) => {
      const nitroApp = createNitroApp();
      let release!: () => void;
      const ready = new Promise<void>((resolve) => {
        release = resolve;
      });

      markFrameworkRoutesReadyBeforeBootstrap(nitroApp, [path]);
      getH3App(nitroApp).use(path, () => ({ ok: true }));
      trackPluginInit(nitroApp, ready);

      await expect(dispatch(nitroApp, path)).resolves.toEqual({ ok: true });

      release();
    },
  );

  it("does not wait for an excluded route in a broad plugin readiness entry", async () => {
    const nitroApp = createNitroApp();
    let release!: () => void;
    const ready = new Promise<void>((resolve) => {
      release = resolve;
    });

    getH3App(nitroApp).use("/_agent-native/sign-in", () => ({ ok: true }));
    trackPluginInit(nitroApp, ready, {
      paths: ["/_agent-native"],
      excludedPaths: ["/_agent-native/sign-in"],
    });

    await expect(dispatch(nitroApp, "/_agent-native/sign-in")).resolves.toEqual(
      { ok: true },
    );

    release();
  });

  it("does not hold the static speculation-rules route on plugin bootstrap", async () => {
    const nitroApp = createNitroApp();
    process.env.AGENT_NATIVE_ROUTE_READY_TIMEOUT_MS = "10";
    getH3App(nitroApp).use("/_agent-native/speculation-rules.json", () => ({
      prefetch: [],
      prerender: [],
    }));
    trackPluginInit(nitroApp, new Promise<void>(() => {}), {
      paths: ["/_agent-native"],
    });

    await expect(
      dispatch(nitroApp, "/_agent-native/speculation-rules.json"),
    ).resolves.toEqual({ prefetch: [], prerender: [] });
  });

  it("waits for matching route-scoped plugin init", async () => {
    const nitroApp = createNitroApp();
    let release!: () => void;
    const ready = new Promise<void>((resolve) => {
      release = resolve;
    });
    let settled = false;

    getH3App(nitroApp).use("/_agent-native/agent-chat", () => ({
      ok: true,
    }));
    trackPluginInit(nitroApp, ready, {
      paths: ["/_agent-native/agent-chat"],
    });

    const pending = dispatch(nitroApp, "/_agent-native/agent-chat").then(
      (result) => {
        settled = true;
        return result;
      },
    );
    await Promise.resolve();
    await Promise.resolve();

    expect(settled).toBe(false);
    release();

    await expect(pending).resolves.toEqual({ ok: true });
  });

  it("keeps any request open until pending plugin init settles", async () => {
    const requestHooks: Array<(event: any) => unknown> = [];
    const nitroApp = {
      ...createNitroApp(),
      hooks: {
        hook(name: string, handler: (event: any) => unknown) {
          if (name === "request") requestHooks.push(handler);
        },
      },
    };
    let release!: () => void;
    const ready = new Promise<void>((resolve) => {
      release = resolve;
    });
    trackPluginInit(nitroApp, ready, {
      paths: ["/_agent-native/agent-chat"],
    });

    const requestFor = (pathname: string) => {
      const url = new URL(`http://example.test${pathname}`);
      const req = Object.assign(new Request(url), { waitUntil: vi.fn() });
      return {
        url,
        context: {},
        req,
        res: { status: 200, headers: new Headers(), errHeaders: new Headers() },
      };
    };
    const runRequestHooks = async (event: any) => {
      for (const hook of requestHooks) await hook(event);
    };

    const pageLoad = requestFor("/");
    await runRequestHooks(pageLoad);
    expect(pageLoad.req.waitUntil).toHaveBeenCalledTimes(1);
    let held = true;
    void pageLoad.req.waitUntil.mock.calls[0]![0].then(() => {
      held = false;
    });
    await Promise.resolve();
    expect(held).toBe(true);

    release();
    await vi.waitFor(() => expect(held).toBe(false));

    const later = requestFor("/");
    await runRequestHooks(later);
    expect(later.req.waitUntil).not.toHaveBeenCalled();
  });

  it("answers with a retryable 503 when plugin init outlives the ready deadline", async () => {
    const nitroApp = createNitroApp();
    process.env.AGENT_NATIVE_ROUTE_READY_TIMEOUT_MS = "10";

    trackPluginInit(nitroApp, new Promise<void>(() => {}), {
      paths: ["/_agent-native/agent-chat"],
    });

    const event: any = {};
    await expect(
      dispatch(nitroApp, "/_agent-native/agent-chat", (e) => {
        Object.assign(event, e);
      }),
    ).resolves.toEqual({
      error: "agent-native routes are still initializing",
    });
    expect(event.res.status).toBe(503);
    expect(event.res.headers.get("retry-after")).toBe("5");
  });

  it("installs the readiness gate when async plugin init is tracked first", async () => {
    const nitroApp = createNitroApp();
    let release!: () => void;
    const ready = new Promise<void>((resolve) => {
      release = () => {
        getH3App(nitroApp).use("/_agent-native/agent-chat", () => ({
          ok: true,
        }));
        resolve();
      };
    });
    let settled = false;

    trackPluginInit(nitroApp, ready, {
      paths: ["/_agent-native/agent-chat"],
    });

    const pending = dispatch(nitroApp, "/_agent-native/agent-chat").then(
      (result) => {
        settled = true;
        return result;
      },
    );
    await Promise.resolve();
    await Promise.resolve();

    expect(settled).toBe(false);
    release();

    await expect(pending).resolves.toEqual({ ok: true });
  });

  it("returns a retryable 503 instead of a bare 404 when tracked plugin init fails", async () => {
    const nitroApp = createNitroApp();
    let fail!: (err: Error) => void;
    const ready = new Promise<void>((_resolve, reject) => {
      fail = reject;
    });
    trackPluginInit(nitroApp, ready, {
      paths: ["/_agent-native/mcp"],
    });

    fail(new Error("db unreachable"));
    await Promise.resolve();
    await Promise.resolve();

    const result = await dispatch(nitroApp, "/_agent-native/mcp");

    expect(result).not.toEqual({ fellThrough: true });
    expect(JSON.stringify(result)).toContain("initializing or unavailable");
  });

  function createHookableNitroApp() {
    const requestHooks: Array<(event: any) => unknown> = [];
    return {
      h3: { "~middleware": [] as any[] },
      hooks: {
        hook: (name: string, fn: (event: any) => unknown) => {
          if (name === "request") requestHooks.push(fn);
        },
      },
      __requestHooks: requestHooks,
    };
  }

  async function dispatchProductionOrder(
    nitroApp: any,
    pathname: string,
    opts: { runRequestHooks: boolean },
  ) {
    const url = new URL(`http://example.test${pathname}`);
    const event = {
      method: "GET",
      url,
      path: pathname,
      context: {},
      req: new Request(url, { method: "GET" }),
      res: { status: 200, headers: new Headers() },
    };
    if (opts.runRequestHooks) {
      for (const fn of nitroApp.__requestHooks) await fn(event);
    }
    const snapshot = [...nitroApp.h3["~middleware"]];
    let index = 0;
    const next = async (): Promise<unknown> => {
      const mw = snapshot[index++];
      if (!mw) return { fellThrough: true };
      return mw(event, next);
    };
    return next();
  }

  it("(bug) middleware-only gate falls through to 404 when the route registers after the snapshot", async () => {
    const nitroApp = createHookableNitroApp();
    let registerRoute!: () => void;
    const ready = new Promise<void>((resolve) => {
      registerRoute = () => {
        getH3App(nitroApp).use(
          "/_agent-native/actions/update-visual-plan",
          () => ({ ok: true }),
        );
        resolve();
      };
    });
    trackPluginInit(nitroApp, ready, { paths: ["/_agent-native/actions"] });

    const pending = dispatchProductionOrder(
      nitroApp,
      "/_agent-native/actions/update-visual-plan",
      { runRequestHooks: false },
    );
    await Promise.resolve();
    registerRoute();

    await expect(pending).resolves.toEqual({ fellThrough: true });
  });

  it("delivers a route registered during async init by waiting in the request hook (before the snapshot)", async () => {
    const nitroApp = createHookableNitroApp();
    let registerRoute!: () => void;
    const ready = new Promise<void>((resolve) => {
      registerRoute = () => {
        getH3App(nitroApp).use(
          "/_agent-native/actions/update-visual-plan",
          () => ({ ok: true }),
        );
        resolve();
      };
    });
    trackPluginInit(nitroApp, ready, { paths: ["/_agent-native/actions"] });

    const pending = dispatchProductionOrder(
      nitroApp,
      "/_agent-native/actions/update-visual-plan",
      { runRequestHooks: true },
    );
    await Promise.resolve();
    registerRoute();

    await expect(pending).resolves.toEqual({ ok: true });
  });

  it.each([
    {
      trackedPath: "/.well-known/agent-card.json",
      requestPath: "/.well-known/agent-card.json",
    },
    {
      trackedPath: "/_agent-native/a2a",
      requestPath: "/_agent-native/a2a/processor",
    },
  ])(
    "delivers $requestPath when its agent-chat route registers during async init",
    async ({ trackedPath, requestPath }) => {
      const nitroApp = createHookableNitroApp();
      let registerRoute!: () => void;
      const ready = new Promise<void>((resolve) => {
        registerRoute = () => {
          getH3App(nitroApp).use(trackedPath, () => ({ ok: true }));
          resolve();
        };
      });
      trackPluginInit(nitroApp, ready, { paths: [trackedPath] });

      const pending = dispatchProductionOrder(nitroApp, requestPath, {
        runRequestHooks: true,
      });
      await Promise.resolve();
      registerRoute();

      await expect(pending).resolves.toEqual({ ok: true });
    },
  );

  it.each([
    {
      trackedPath: "/.well-known/agent-card.json",
      requestPath: "/.well-known/agent-card.json",
    },
    {
      trackedPath: "/_agent-native/a2a",
      requestPath: "/_agent-native/a2a/processor",
    },
  ])(
    "returns a retryable 503 when $requestPath initialization fails",
    async ({ trackedPath, requestPath }) => {
      const nitroApp = createNitroApp();
      let fail!: (err: Error) => void;
      const ready = new Promise<void>((_resolve, reject) => {
        fail = reject;
      });
      trackPluginInit(nitroApp, ready, { paths: [trackedPath] });

      fail(new Error("db unreachable"));
      await Promise.resolve();
      await Promise.resolve();

      let response: any;
      const result = await dispatch(nitroApp, requestPath, (event) => {
        response = event.res;
      });

      expect(response.status).toBe(503);
      expect(JSON.stringify(result)).toContain("initializing or unavailable");
    },
  );

  it("does not treat similar non-prefixed paths as framework routes", async () => {
    process.env.APP_BASE_PATH = "/docs";
    const nitroApp = createNitroApp();
    getH3App(nitroApp).use("/_agent-native/extensions", () => ({
      matched: true,
    }));

    await expect(
      dispatch(nitroApp, "/docs-extra/_agent-native/extensions"),
    ).resolves.toEqual({ fellThrough: true });
  });
});

describe("installDevConnectionCloseHook", () => {
  function hookedApp() {
    const hooks: Array<(event: any) => void> = [];
    const app = {
      hooks: { hook: vi.fn((_name: string, fn: any) => hooks.push(fn)) },
    };
    const run = () => {
      const event = {
        res: { headers: new Headers(), errHeaders: new Headers() },
      };
      for (const hook of hooks) hook(event);
      return event;
    };
    return { app, run };
  }

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("closes every response connection in Vite dev", () => {
    vi.stubEnv("NODE_ENV", "development");
    const { app, run } = hookedApp();
    installDevConnectionCloseHook(app);
    installDevConnectionCloseHook(app);
    expect(app.hooks.hook).toHaveBeenCalledOnce();
    const event = run();
    expect(event.res.headers.get("connection")).toBe("close");
    expect(event.res.errHeaders.get("connection")).toBe("close");
  });

  it("leaves production and test connections alone", () => {
    for (const env of ["production", "test"]) {
      vi.stubEnv("NODE_ENV", env);
      const { app } = hookedApp();
      installDevConnectionCloseHook(app);
      expect(app.hooks.hook).not.toHaveBeenCalled();
    }
  });
});
