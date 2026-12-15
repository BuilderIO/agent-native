import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  SYNTHETIC_TRAFFIC_BETA_E2E,
  SYNTHETIC_TRAFFIC_HEADER,
} from "../shared/test-traffic.js";
import { runWithRequestContext } from "./request-context.js";
import {
  fireInternalDispatch,
  resolveDeploymentBaseUrl,
  resolveSelfDispatchBaseUrl,
  SelfDispatchHttpError,
  SelfDispatchNetworkError,
  UnsignedHandoffRefusedError,
} from "./self-dispatch.js";

describe("fireInternalDispatch", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.stubEnv("A2A_SECRET", "test-secret");
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("uses the Agent-Native dev port when retrying outside a request", () => {
    const keys = [
      "DEPLOY_PRIME_URL",
      "DEPLOY_URL",
      "URL",
      "APP_URL",
      "VITE_APP_URL",
      "BETTER_AUTH_URL",
      "VITE_BETTER_AUTH_URL",
      "PORT",
    ] as const;
    const previous = Object.fromEntries(
      keys.map((key) => [key, process.env[key]]),
    );
    for (const key of keys) delete process.env[key];

    try {
      expect(resolveSelfDispatchBaseUrl()).toBe("http://localhost:3000");
    } finally {
      for (const key of keys) {
        const value = previous[key];
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  it("uses HTTP for a loopback dev host behind an HTTPS tunnel", () => {
    const keys = [
      "DEPLOY_PRIME_URL",
      "DEPLOY_URL",
      "URL",
      "APP_URL",
      "VITE_APP_URL",
      "BETTER_AUTH_URL",
      "VITE_BETTER_AUTH_URL",
    ] as const;
    const previous = Object.fromEntries(
      keys.map((key) => [key, process.env[key]]),
    );
    for (const key of keys) delete process.env[key];

    try {
      expect(
        resolveSelfDispatchBaseUrl({
          node: {
            req: {
              headers: {
                host: "127.0.0.1:8092",
                "x-forwarded-proto": "https",
              },
            },
          },
        }),
      ).toBe("http://127.0.0.1:8092");
    } finally {
      for (const key of keys) {
        const value = previous[key];
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  it("rejects quickly returned non-2xx processor responses", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      status: 503,
      statusText: "Service Unavailable",
      text: async () =>
        "Agent Teams processor not configured - set A2A_SECRET on this deployment.",
    })) as unknown as typeof fetch;

    await expect(
      fireInternalDispatch({
        baseUrl: "https://slides.example.test",
        path: "/_agent-native/agent-teams/_process-run",
        taskId: "task-1",
        settleMs: 1000,
      }),
    ).rejects.toThrow(
      "Self-dispatch to /_agent-native/agent-teams/_process-run returned HTTP 503 Service Unavailable",
    );
    expect(errorSpy).toHaveBeenCalledWith(
      "[self-dispatch] dispatch to /_agent-native/agent-teams/_process-run " +
        "(base https://slides.example.test) failed:",
      expect.any(Error),
    );
  });

  it("dispatches /.netlify/functions/* to the HOST ROOT (strips the app base path)", async () => {
    const previous = process.env.APP_BASE_PATH;
    process.env.APP_BASE_PATH = "/starter";
    let calledUrl = "";
    globalThis.fetch = vi.fn(async (url: string) => {
      calledUrl = url;
      return {
        ok: true,
        status: 202,
        statusText: "Accepted",
        text: async () => "",
      };
    }) as unknown as typeof fetch;

    try {
      await fireInternalDispatch({
        baseUrl: "https://workspace.example.test/starter",
        path: "/.netlify/functions/starter-agent-background",
        taskId: "task-1",
        settleMs: 1000,
      });
    } finally {
      if (previous === undefined)
        Reflect.deleteProperty(process.env, "APP_BASE_PATH");
      else process.env.APP_BASE_PATH = previous;
    }

    expect(calledUrl).toBe(
      "https://workspace.example.test/.netlify/functions/starter-agent-background",
    );
  });

  it("carries the synthetic marker into a background handoff", async () => {
    let requestHeaders: HeadersInit | undefined;
    globalThis.fetch = vi.fn(async (_url: string, init?: RequestInit) => {
      requestHeaders = init?.headers;
      return {
        ok: true,
        status: 202,
        statusText: "Accepted",
        text: async () => "",
      };
    }) as unknown as typeof fetch;

    await runWithRequestContext({ isSyntheticTraffic: true }, () =>
      fireInternalDispatch({
        baseUrl: "https://slides.example.test",
        path: "/.netlify/functions/server-agent-background",
        taskId: "task-synthetic",
        awaitResponse: true,
      }),
    );

    expect(new Headers(requestHeaders).get(SYNTHETIC_TRAFFIC_HEADER)).toBe(
      SYNTHETIC_TRAFFIC_BETA_E2E,
    );
  });

  it("prefers the current deploy URL over a stable app URL", async () => {
    const keys = [
      "DEPLOY_PRIME_URL",
      "DEPLOY_URL",
      "URL",
      "APP_URL",
      "BETTER_AUTH_URL",
    ] as const;
    const previous = Object.fromEntries(
      keys.map((key) => [key, process.env[key]]),
    );
    let calledUrl = "";
    globalThis.fetch = vi.fn(async (url: string) => {
      calledUrl = url;
      return {
        ok: true,
        status: 202,
        statusText: "Accepted",
        text: async () => "",
      };
    }) as unknown as typeof fetch;

    try {
      process.env.DEPLOY_PRIME_URL =
        "https://deploy-preview-42--analytics.netlify.app";
      process.env.DEPLOY_URL = "https://42--analytics.netlify.app";
      process.env.URL = "https://analytics.netlify.app";
      process.env.APP_URL = "https://analytics.agent-native.com";
      delete process.env.BETTER_AUTH_URL;

      expect(resolveSelfDispatchBaseUrl()).toBe(
        "https://deploy-preview-42--analytics.netlify.app",
      );
      await fireInternalDispatch({
        path: "/.netlify/functions/server-agent-background",
        taskId: "task-deploy-affinity",
      });
    } finally {
      for (const key of keys) {
        const value = previous[key];
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }

    expect(calledUrl).toBe(
      "https://deploy-preview-42--analytics.netlify.app/.netlify/functions/server-agent-background",
    );
  });

  it("keeps the app base path for non-function (framework-route) dispatches", async () => {
    const previous = process.env.APP_BASE_PATH;
    process.env.APP_BASE_PATH = "/starter";
    let calledUrl = "";
    globalThis.fetch = vi.fn(async (url: string) => {
      calledUrl = url;
      return { ok: true, status: 200, statusText: "OK", text: async () => "" };
    }) as unknown as typeof fetch;

    try {
      await fireInternalDispatch({
        baseUrl: "https://workspace.example.test/starter",
        path: "/_agent-native/agent-chat/_process-run",
        taskId: "task-1",
        settleMs: 1000,
      });
    } finally {
      if (previous === undefined)
        Reflect.deleteProperty(process.env, "APP_BASE_PATH");
      else process.env.APP_BASE_PATH = previous;
    }

    expect(calledUrl).toBe(
      "https://workspace.example.test/starter/_agent-native/agent-chat/_process-run",
    );
  });

  it("does not wait for long-running processor responses", async () => {
    globalThis.fetch = vi.fn(
      () =>
        new Promise((resolve) => {
          setTimeout(
            () =>
              resolve({
                ok: true,
                status: 200,
                statusText: "OK",
                text: async () => "",
              }),
            50,
          );
        }),
    ) as unknown as typeof fetch;

    await expect(
      fireInternalDispatch({
        baseUrl: "https://slides.example.test",
        path: "/_agent-native/agent-teams/_process-run",
        taskId: "task-1",
        settleMs: 1,
      }),
    ).resolves.toBeUndefined();
  });

  describe("awaitResponse", () => {
    it("resolves once the target confirms receipt with a 2xx", async () => {
      globalThis.fetch = vi.fn(async () => ({
        ok: true,
        status: 202,
        statusText: "Accepted",
        text: async () => "",
      })) as unknown as typeof fetch;

      await expect(
        fireInternalDispatch({
          baseUrl: "https://slides.example.test",
          path: "/_agent-native/agent-chat/_process-run",
          taskId: "task-await-ok",
          awaitResponse: true,
        }),
      ).resolves.toBeUndefined();
    });

    it("throws on a non-2xx response instead of racing the settle timer", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      globalThis.fetch = vi.fn(async () => ({
        ok: false,
        status: 500,
        statusText: "Internal Server Error",
        text: async () => "boom",
      })) as unknown as typeof fetch;

      await expect(
        fireInternalDispatch({
          baseUrl: "https://slides.example.test",
          path: "/_agent-native/agent-chat/_process-run",
          taskId: "task-await-500",
          awaitResponse: true,
        }),
      ).rejects.toThrow(
        "Self-dispatch to /_agent-native/agent-chat/_process-run returned HTTP 500 Internal Server Error",
      );
      errorSpy.mockRestore();
    });

    describe("typed HTTP errors", () => {
      function throttledResponse(headers: Record<string, string>) {
        return {
          ok: false,
          status: 429,
          statusText: "Too Many Requests",
          headers: new Headers(headers),
          text: async () => "slow down",
        };
      }

      async function dispatchAndCatch(): Promise<unknown> {
        try {
          await fireInternalDispatch({
            baseUrl: "https://slides.example.test",
            path: "/_agent-native/agent-chat/_process-run",
            taskId: "task-await-429",
            awaitResponse: true,
          });
        } catch (err) {
          return err;
        }
        throw new Error("fireInternalDispatch resolved");
      }

      it("carries httpStatus and a Retry-After in seconds, keeping the message", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        globalThis.fetch = vi.fn(async () =>
          throttledResponse({ "Retry-After": "7" }),
        ) as unknown as typeof fetch;

        const err = await dispatchAndCatch();

        expect(err).toBeInstanceOf(SelfDispatchHttpError);
        expect(err).toMatchObject({ httpStatus: 429, retryAfterMs: 7_000 });
        expect((err as Error).message).toBe(
          "Self-dispatch to /_agent-native/agent-chat/_process-run returned HTTP 429 Too Many Requests: slow down",
        );
      });

      it("parses a Retry-After HTTP-date relative to now", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        vi.useFakeTimers({
          now: Date.UTC(2026, 9, 14, 12, 0, 0),
          toFake: ["Date"],
        });
        globalThis.fetch = vi.fn(async () =>
          throttledResponse({ "Retry-After": "Wed, 14 Oct 2026 12:00:30 GMT" }),
        ) as unknown as typeof fetch;

        try {
          const err = await dispatchAndCatch();
          expect(err).toMatchObject({ httpStatus: 429, retryAfterMs: 30_000 });
        } finally {
          vi.useRealTimers();
        }
      });

      it("leaves retryAfterMs undefined when the header is absent or unparsable", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        for (const headers of [{}, { "Retry-After": "soon" }]) {
          globalThis.fetch = vi.fn(async () =>
            throttledResponse(headers),
          ) as unknown as typeof fetch;

          const err = await dispatchAndCatch();

          expect(err).toBeInstanceOf(SelfDispatchHttpError);
          expect((err as SelfDispatchHttpError).httpStatus).toBe(429);
          expect((err as SelfDispatchHttpError).retryAfterMs).toBeUndefined();
        }
      });
    });

    it("throws when the fetch itself rejects (network error)", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      globalThis.fetch = vi.fn(async () => {
        throw new Error("network unreachable");
      }) as unknown as typeof fetch;

      await expect(
        fireInternalDispatch({
          baseUrl: "https://slides.example.test",
          path: "/_agent-native/agent-chat/_process-run",
          taskId: "task-await-network-fail",
          awaitResponse: true,
        }),
      ).rejects.toThrow("network unreachable");
      errorSpy.mockRestore();
    });

    it("names the target and the socket code when the connection is refused", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      // What undici throws: an opaque "fetch failed" with the code one level down.
      const refused = new TypeError("fetch failed", {
        cause: Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:3000"), {
          code: "ECONNREFUSED",
        }),
      });
      globalThis.fetch = vi.fn(async () => {
        throw refused;
      }) as unknown as typeof fetch;

      const err = await fireInternalDispatch({
        baseUrl: "http://localhost:3000/base?token=not-a-secret",
        path: "/_agent-native/agent-chat/_process-run",
        taskId: "task-await-refused",
        awaitResponse: true,
      }).catch((error: unknown) => error);

      expect(err).toBeInstanceOf(SelfDispatchNetworkError);
      expect(err).toMatchObject({
        target: "http://localhost:3000",
        causeCode: "ECONNREFUSED",
        cause: refused,
      });
      expect((err as Error).message).toBe(
        "Self-dispatch to /_agent-native/agent-chat/_process-run at http://localhost:3000 failed: fetch failed (ECONNREFUSED)",
      );
      errorSpy.mockRestore();
    });

    it("reads the code from a dual-stack refusal and names a timeout", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const dispatch = () =>
        fireInternalDispatch({
          baseUrl: "https://slides.example.test",
          path: "/_agent-native/agent-chat/_process-run",
          taskId: "task-await-codes",
          awaitResponse: true,
        }).catch((error: unknown) => error as SelfDispatchNetworkError);

      globalThis.fetch = vi.fn(async () => {
        throw new TypeError("fetch failed", {
          cause: Object.assign(new AggregateError([]), {
            errors: [{ code: "ECONNREFUSED" }, { code: "ENETUNREACH" }],
          }),
        });
      }) as unknown as typeof fetch;
      expect((await dispatch()).causeCode).toBe("ECONNREFUSED");

      globalThis.fetch = vi.fn(async () => {
        throw new DOMException("The operation timed out.", "TimeoutError");
      }) as unknown as typeof fetch;
      expect((await dispatch()).causeCode).toBe("TimeoutError");
      errorSpy.mockRestore();
    });

    it("names the target on a non-2xx answer too", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      globalThis.fetch = vi.fn(async () => ({
        ok: false,
        status: 401,
        statusText: "Unauthorized",
        text: async () => "",
      })) as unknown as typeof fetch;

      const err = await fireInternalDispatch({
        baseUrl: "https://slides.example.test",
        path: "/_agent-native/agent-chat/_process-run",
        taskId: "task-await-401",
        awaitResponse: true,
      }).catch((error: unknown) => error);

      expect(err).toBeInstanceOf(SelfDispatchHttpError);
      expect(err).toMatchObject({
        httpStatus: 401,
        target: "https://slides.example.test",
      });
      errorSpy.mockRestore();
    });

    it("bounds the wait with an AbortSignal derived from responseTimeoutMs", async () => {
      let sawSignal: AbortSignal | undefined;
      globalThis.fetch = vi.fn(async (_url: string, init?: RequestInit) => {
        sawSignal = init?.signal ?? undefined;
        return {
          ok: true,
          status: 200,
          statusText: "OK",
          text: async () => "",
        };
      }) as unknown as typeof fetch;

      await fireInternalDispatch({
        baseUrl: "https://slides.example.test",
        path: "/_agent-native/agent-chat/_process-run",
        taskId: "task-await-timeout-signal",
        awaitResponse: true,
        responseTimeoutMs: 5_000,
      });

      expect(sawSignal).toBeInstanceOf(AbortSignal);
    });

    it("regression: WITHOUT awaitResponse, a slow non-2xx response after the settle window does not throw or reject the call", async () => {
      // Old behavior must be preserved for every other caller: the settle race
      // resolves once the dispatch has had time to leave the process, and a
      // late-arriving error response (after settleMs) must not surface as a
      // rejection — the caller has already moved on.
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      let rejectUnhandled: (() => void) | undefined;
      const unhandledGuard = new Promise<void>((_resolve, reject) => {
        rejectUnhandled = () =>
          reject(new Error("unhandled rejection surfaced"));
      });
      const onUnhandledRejection = () => rejectUnhandled?.();
      process.on("unhandledRejection", onUnhandledRejection);

      globalThis.fetch = vi.fn(
        () =>
          new Promise((resolve) => {
            setTimeout(
              () =>
                resolve({
                  ok: false,
                  status: 503,
                  statusText: "Service Unavailable",
                  text: async () => "late failure",
                }),
              50,
            );
          }),
      ) as unknown as typeof fetch;

      await expect(
        fireInternalDispatch({
          baseUrl: "https://slides.example.test",
          path: "/_agent-native/agent-chat/_process-run",
          taskId: "task-no-await-late-failure",
          settleMs: 1,
          // awaitResponse intentionally omitted.
        }),
      ).resolves.toBeUndefined();

      await new Promise((resolve) => setTimeout(resolve, 80));
      process.off("unhandledRejection", onUnhandledRejection);
      await Promise.race([unhandledGuard, Promise.resolve()]);
      errorSpy.mockRestore();
    });
  });

  it("fails closed before fetch when a shared production handoff cannot be signed", async () => {
    const previous = {
      NODE_ENV: process.env.NODE_ENV,
      DATABASE_URL: process.env.DATABASE_URL,
      A2A_SECRET: process.env.A2A_SECRET,
    };
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      process.env.NODE_ENV = "production";
      process.env.DATABASE_URL = "postgres://shared.example.test/app";
      delete process.env.A2A_SECRET;

      await expect(
        fireInternalDispatch({
          baseUrl: "https://analytics.example.test",
          path: "/.netlify/functions/server-agent-background",
          taskId: "task-missing-secret",
        }),
      ).rejects.toThrow(/Cannot sign processor handoff.*A2A_SECRET/);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      if (previous.NODE_ENV === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previous.NODE_ENV;
      if (previous.DATABASE_URL === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = previous.DATABASE_URL;
      if (previous.A2A_SECRET === undefined) delete process.env.A2A_SECRET;
      else process.env.A2A_SECRET = previous.A2A_SECRET;
    }
  });
});

describe("fireInternalDispatch without A2A_SECRET in local development", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("A2A_SECRET", "");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("FUSION_POD_UID", "");
    vi.stubEnv("FUSION_ENVIRONMENT", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("refuses an unsigned handoff to a host other than loopback before fetch", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const dispatch = fireInternalDispatch({
      baseUrl: "https://abc.tunnel.example",
      path: "/_agent-native/agent-chat/_process-run",
      taskId: "task-remote",
    });

    await expect(dispatch).rejects.toBeInstanceOf(UnsignedHandoffRefusedError);
    await expect(dispatch).rejects.toThrow(
      "Self-dispatch to /_agent-native/agent-chat/_process-run at https://abc.tunnel.example refused",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends an unsigned handoff to a loopback target", async () => {
    const fetchMock = vi.fn(async () => new Response("ok"));
    vi.stubGlobal("fetch", fetchMock);

    await fireInternalDispatch({
      baseUrl: "http://localhost:8080",
      path: "/_agent-native/agent-chat/_process-run",
      taskId: "task-local",
      awaitResponse: true,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8080/_agent-native/agent-chat/_process-run",
      expect.objectContaining({
        headers: expect.not.objectContaining({
          Authorization: expect.anything(),
        }),
      }),
    );
  });
});

describe("resolveSelfDispatchBaseUrl with AGENT_NATIVE_SELF_DISPATCH_URL", () => {
  const originalFetch = globalThis.fetch;

  function stubPlatformUrls() {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv(
      "DEPLOY_PRIME_URL",
      "https://deploy-preview-7--app.example.test",
    );
    vi.stubEnv("DEPLOY_URL", "https://7--app.example.test");
    vi.stubEnv("URL", "https://app.example.test");
    vi.stubEnv("APP_URL", "https://app.example.com");
    vi.stubEnv("APP_BASE_PATH", "");
  }

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  it("wins over every platform and app URL", () => {
    stubPlatformUrls();
    vi.stubEnv("AGENT_NATIVE_SELF_DISPATCH_URL", "http://127.0.0.1:8080/");

    expect(resolveSelfDispatchBaseUrl()).toBe("http://127.0.0.1:8080");
  });

  it("is enough on its own in production", () => {
    for (const key of [
      "DEPLOY_PRIME_URL",
      "DEPLOY_URL",
      "URL",
      "APP_URL",
      "VITE_APP_URL",
      "BETTER_AUTH_URL",
      "VITE_BETTER_AUTH_URL",
      "APP_BASE_PATH",
    ]) {
      vi.stubEnv(key, "");
    }
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AGENT_NATIVE_SELF_DISPATCH_URL", "http://127.0.0.1:8080");

    expect(resolveSelfDispatchBaseUrl()).toBe("http://127.0.0.1:8080");
  });

  it("gets the configured app base path", async () => {
    stubPlatformUrls();
    vi.stubEnv("APP_BASE_PATH", "/starter");
    vi.stubEnv("A2A_SECRET", "test-secret");
    vi.stubEnv("AGENT_NATIVE_SELF_DISPATCH_URL", "http://127.0.0.1:8080");
    let calledUrl = "";
    globalThis.fetch = vi.fn(async (url: string) => {
      calledUrl = url;
      return { ok: true, status: 200, statusText: "OK", text: async () => "" };
    }) as unknown as typeof fetch;

    expect(resolveSelfDispatchBaseUrl()).toBe("http://127.0.0.1:8080/starter");
    await fireInternalDispatch({
      path: "/_agent-native/agent-chat/_process-run",
      taskId: "task-loopback",
      settleMs: 1000,
    });
    expect(calledUrl).toBe(
      "http://127.0.0.1:8080/starter/_agent-native/agent-chat/_process-run",
    );
  });

  it("rejects a value that is not an absolute http(s) URL", () => {
    stubPlatformUrls();
    for (const value of ["127.0.0.1:8080", "localhost:3000", "ftp://host"]) {
      vi.stubEnv("AGENT_NATIVE_SELF_DISPATCH_URL", value);
      expect(() => resolveSelfDispatchBaseUrl()).toThrow(
        /AGENT_NATIVE_SELF_DISPATCH_URL must be an absolute http\(s\) URL/,
      );
    }
  });

  it("keeps today's order when unset or blank", () => {
    stubPlatformUrls();
    for (const value of ["", "   "]) {
      vi.stubEnv("AGENT_NATIVE_SELF_DISPATCH_URL", value);
      expect(resolveSelfDispatchBaseUrl()).toBe(
        "https://deploy-preview-7--app.example.test",
      );
    }
  });

  it("is ignored by resolveDeploymentBaseUrl, which outside callers use", () => {
    stubPlatformUrls();
    vi.stubEnv("AGENT_NATIVE_SELF_DISPATCH_URL", "http://127.0.0.1:8080");

    expect(resolveDeploymentBaseUrl()).toBe(
      "https://deploy-preview-7--app.example.test",
    );
  });
});

describe("resolveSelfDispatchBaseUrl inside a request", () => {
  const keys = [
    "DEPLOY_PRIME_URL",
    "DEPLOY_URL",
    "URL",
    "APP_URL",
    "VITE_APP_URL",
    "BETTER_AUTH_URL",
    "VITE_BETTER_AUTH_URL",
    "AGENT_NATIVE_SELF_DISPATCH_URL",
    "PORT",
  ] as const;
  const previous = Object.fromEntries(
    keys.map((key) => [key, process.env[key]]),
  );

  beforeEach(() => {
    for (const key of keys) delete process.env[key];
  });

  afterEach(() => {
    for (const key of keys) {
      const value = previous[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it("reaches the dev server at the origin the request was served on, with no inbound event", () => {
    // An agent turn and a CLI call forwarded to the dev server both look like
    // this: no event to read a host from, and Vite is not on port 3000.
    expect(
      runWithRequestContext(
        { userEmail: "a@example.test", requestOrigin: "http://localhost:8080" },
        () => resolveSelfDispatchBaseUrl(),
      ),
    ).toBe("http://localhost:8080");
  });

  it("still prefers the inbound host over the request origin", () => {
    expect(
      runWithRequestContext(
        { userEmail: "a@example.test", requestOrigin: "http://localhost:8080" },
        () =>
          resolveSelfDispatchBaseUrl({
            node: { req: { headers: { host: "127.0.0.1:8092" } } },
          }),
      ),
    ).toBe("http://127.0.0.1:8092");
  });

  it("never replaces a configured deployment URL", () => {
    process.env.DEPLOY_PRIME_URL = "https://deploy-preview-7--app.example.test";

    expect(
      runWithRequestContext(
        { userEmail: "a@example.test", requestOrigin: "http://localhost:8080" },
        () => resolveSelfDispatchBaseUrl(),
      ),
    ).toBe("https://deploy-preview-7--app.example.test");
  });
});

describe("resolveDeploymentBaseUrl on Vercel", () => {
  const clearedKeys = [
    "DEPLOY_PRIME_URL",
    "DEPLOY_URL",
    "URL",
    "APP_URL",
    "VITE_APP_URL",
    "BETTER_AUTH_URL",
    "VITE_BETTER_AUTH_URL",
    "AGENT_NATIVE_SELF_DISPATCH_URL",
    "APP_BASE_PATH",
    "VERCEL_BRANCH_URL",
    "VERCEL_PROJECT_PRODUCTION_URL",
    "VERCEL_URL",
    "AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT",
    "VITE_APP_BASE_PATH",
    "BRANCH",
    "CONTEXT",
    "NETLIFY_CONTEXT",
    "AGENT_NATIVE_BUILD_DEPLOY_CONTEXT",
  ];

  beforeEach(() => {
    for (const key of clearedKeys) vi.stubEnv(key, "");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "1");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses the production alias when APP_URL is unset", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "app.example.com");
    vi.stubEnv("VERCEL_URL", "app-abc123.vercel.app");

    expect(resolveDeploymentBaseUrl()).toBe("https://app.example.com");
    expect(resolveSelfDispatchBaseUrl()).toBe("https://app.example.com");
  });

  it("uses this deployment's own URL on a preview", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "app.example.com");
    vi.stubEnv("VERCEL_URL", "app-abc123.vercel.app");

    expect(resolveDeploymentBaseUrl()).toBe("https://app-abc123.vercel.app");
  });

  it("keeps a preview on its own deployment URL even when APP_URL is set", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_URL", "app-abc123.vercel.app");
    vi.stubEnv("APP_URL", "https://app.example.com");

    expect(resolveDeploymentBaseUrl()).toBe("https://app-abc123.vercel.app");
    expect(resolveSelfDispatchBaseUrl()).toBe("https://app-abc123.vercel.app");
  });

  it("keeps a preview off the production alias when the deployment environment says production", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT", "production");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "app.example.com");
    vi.stubEnv("VERCEL_URL", "app-abc123.vercel.app");

    expect(resolveDeploymentBaseUrl()).toBe("https://app-abc123.vercel.app");
    expect(resolveSelfDispatchBaseUrl()).toBe("https://app-abc123.vercel.app");
  });

  it("keeps the configured app URL ahead of the Vercel variables in production", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_URL", "app-abc123.vercel.app");
    vi.stubEnv("APP_URL", "https://custom.example.org");

    expect(resolveDeploymentBaseUrl()).toBe("https://custom.example.org");
  });

  it("gets the configured app base path", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_URL", "app-abc123.vercel.app");
    vi.stubEnv("APP_BASE_PATH", "/starter");

    expect(resolveDeploymentBaseUrl()).toBe(
      "https://app-abc123.vercel.app/starter",
    );
  });

  it("still throws in production when no URL is known at all", () => {
    expect(() => resolveDeploymentBaseUrl()).toThrow(/Self-dispatch requires/);
  });
});

describe("fireInternalDispatch behind Vercel Deployment Protection", () => {
  const clearedKeys = [
    "DEPLOY_PRIME_URL",
    "DEPLOY_URL",
    "URL",
    "APP_URL",
    "VITE_APP_URL",
    "BETTER_AUTH_URL",
    "VITE_BETTER_AUTH_URL",
    "AGENT_NATIVE_SELF_DISPATCH_URL",
    "APP_BASE_PATH",
    "VERCEL_BRANCH_URL",
    "VERCEL_PROJECT_PRODUCTION_URL",
    "VERCEL_AUTOMATION_BYPASS_SECRET",
    "AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT",
    "VITE_APP_BASE_PATH",
    "BRANCH",
    "CONTEXT",
    "NETLIFY_CONTEXT",
    "AGENT_NATIVE_BUILD_DEPLOY_CONTEXT",
  ];
  let requestUrl: string | undefined;
  let requestInit: RequestInit | undefined;

  beforeEach(() => {
    for (const key of clearedKeys) vi.stubEnv(key, "");
    vi.stubEnv("A2A_SECRET", "test-secret");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_URL", "app-abc123.vercel.app");
    vi.stubEnv("APP_URL", "https://app.example.com");
    requestUrl = undefined;
    requestInit = undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        requestUrl = url;
        requestInit = init;
        return new Response("", { status: 202 });
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("sends the bypass secret to the preview's own URL without following redirects", async () => {
    vi.stubEnv("VERCEL_AUTOMATION_BYPASS_SECRET", "test-vercel-bypass");

    await fireInternalDispatch({
      path: "/_agent-native/agent-chat/_process-run",
      taskId: "task-protected",
      awaitResponse: true,
    });

    expect(requestUrl).toBe(
      "https://app-abc123.vercel.app/_agent-native/agent-chat/_process-run",
    );
    expect(
      new Headers(requestInit?.headers).get("x-vercel-protection-bypass"),
    ).toBe("test-vercel-bypass");
    expect(requestInit?.redirect).toBe("manual");
  });

  it("sends the bypass secret to the preview's branch URL when Vercel gives no deployment URL", async () => {
    vi.stubEnv("VERCEL_AUTOMATION_BYPASS_SECRET", "test-vercel-bypass");
    vi.stubEnv("VERCEL_URL", "");
    vi.stubEnv("VERCEL_BRANCH_URL", "app-git-feature.vercel.app");

    await fireInternalDispatch({
      path: "/_agent-native/agent-chat/_process-run",
      taskId: "task-branch",
      awaitResponse: true,
    });

    expect(requestUrl).toBe(
      "https://app-git-feature.vercel.app/_agent-native/agent-chat/_process-run",
    );
    expect(
      new Headers(requestInit?.headers).get("x-vercel-protection-bypass"),
    ).toBe("test-vercel-bypass");
  });

  it("sends no bypass header when no bypass secret is set", async () => {
    await fireInternalDispatch({
      path: "/_agent-native/agent-chat/_process-run",
      taskId: "task-unprotected",
      awaitResponse: true,
    });

    expect(requestUrl).toBe(
      "https://app-abc123.vercel.app/_agent-native/agent-chat/_process-run",
    );
    expect(
      new Headers(requestInit?.headers).has("x-vercel-protection-bypass"),
    ).toBe(false);
    expect(requestInit?.redirect).toBeUndefined();
  });

  it("replays one same-origin redirect with the bypass secret", async () => {
    vi.stubEnv("VERCEL_AUTOMATION_BYPASS_SECRET", "test-vercel-bypass");
    const fetchMock = vi.fn(async (url: string) =>
      url.endsWith("/")
        ? new Response("", { status: 202 })
        : new Response(null, {
            status: 308,
            headers: { location: "/_agent-native/agent-chat/_process-run/" },
          }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await fireInternalDispatch({
      path: "/_agent-native/agent-chat/_process-run",
      taskId: "task-redirected",
      awaitResponse: true,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[1] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe(
      "https://app-abc123.vercel.app/_agent-native/agent-chat/_process-run/",
    );
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toMatchObject({
      taskId: "task-redirected",
    });
    expect(new Headers(init.headers).get("x-vercel-protection-bypass")).toBe(
      "test-vercel-bypass",
    );
  });

  it("follows a cross-origin redirect without the bypass secret or the handoff token", async () => {
    vi.stubEnv("VERCEL_AUTOMATION_BYPASS_SECRET", "test-vercel-bypass");
    const redirect = new Response("moved", {
      status: 308,
      headers: {
        location:
          "https://www.example.net/_agent-native/agent-chat/_process-run",
      },
    });
    const fetchMock = vi.fn(async (url: string) =>
      url.startsWith("https://www.example.net/")
        ? new Response("unsigned", { status: 401 })
        : redirect,
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fireInternalDispatch({
        path: "/_agent-native/agent-chat/_process-run",
        taskId: "task-cross-origin",
        awaitResponse: true,
      }),
    ).rejects.toMatchObject({
      name: "SelfDispatchHttpError",
      httpStatus: 401,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(redirect.bodyUsed).toBe(true);
    const [firstUrl, firstInit] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(firstUrl).toBe(
      "https://app-abc123.vercel.app/_agent-native/agent-chat/_process-run",
    );
    const firstHeaders = new Headers(firstInit.headers);
    expect(firstHeaders.get("x-vercel-protection-bypass")).toBe(
      "test-vercel-bypass",
    );
    expect(firstHeaders.get("authorization")).toMatch(/^Bearer \S+/);
    expect(firstInit.redirect).toBe("manual");
    const [url, init] = fetchMock.mock.calls[1] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe(
      "https://www.example.net/_agent-native/agent-chat/_process-run",
    );
    const headers = new Headers(init.headers);
    expect(headers.has("x-vercel-protection-bypass")).toBe(false);
    expect(headers.has("authorization")).toBe(false);
    expect(headers.get("content-type")).toBe("application/json");
    expect(init.method).toBe("POST");
    expect(init.redirect).toBe("follow");
    expect(JSON.parse(String(init.body))).toMatchObject({
      taskId: "task-cross-origin",
    });
  });

  it("does not follow a redirect to a non-HTTP location", async () => {
    vi.stubEnv("VERCEL_AUTOMATION_BYPASS_SECRET", "test-vercel-bypass");
    const fetchMock = vi.fn(
      async () =>
        new Response(null, {
          status: 307,
          headers: { location: "data:text/plain,ok" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fireInternalDispatch({
        path: "/_agent-native/agent-chat/_process-run",
        taskId: "task-data-redirect",
        awaitResponse: true,
      }),
    ).rejects.toMatchObject({
      name: "SelfDispatchHttpError",
      httpStatus: 307,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("keeps the bypass secret off a dispatch target on another origin", async () => {
    vi.stubEnv("VERCEL_AUTOMATION_BYPASS_SECRET", "test-vercel-bypass");

    await fireInternalDispatch({
      baseUrl: "https://elsewhere.example.net",
      path: "/_agent-native/agent-chat/_process-run",
      taskId: "task-elsewhere",
      awaitResponse: true,
    });

    expect(requestUrl).toBe(
      "https://elsewhere.example.net/_agent-native/agent-chat/_process-run",
    );
    expect(
      new Headers(requestInit?.headers).has("x-vercel-protection-bypass"),
    ).toBe(false);
  });
});
