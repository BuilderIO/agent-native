import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../db/ddl-guard.js", () => ({
  ensureColumnExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExistsConcurrently: vi.fn().mockResolvedValue(undefined),
  ensureTableExists: vi.fn().mockResolvedValue(undefined),
}));

const signInEmail = vi.hoisted(() =>
  vi.fn(async () => ({ token: "attacker-session-token" })),
);

function loginEvent(headers: Record<string, string>, body: URLSearchParams) {
  const url = "https://app.example.test/_agent-native/auth/login";
  const request = new Request(url, {
    method: "POST",
    headers: {
      host: "app.example.test",
      "content-type": "application/x-www-form-urlencoded",
      "x-forwarded-proto": "https",
      ...headers,
    },
    body: body.toString(),
  });
  const requestHeaders = Object.fromEntries(request.headers.entries());
  return {
    req: request,
    url: new URL(url),
    res: { headers: new Headers(), status: 200 },
    node: {
      req: {
        headers: requestHeaders,
        url: "/_agent-native/auth/login",
        method: "POST",
      },
      res: {
        statusCode: 200,
        setHeader: vi.fn(),
        getHeader: vi.fn(),
        appendHeader: vi.fn(),
      },
    },
    headers: request.headers,
    context: {},
    path: "/_agent-native/auth/login",
  };
}

async function mountLoginHandler({
  fallback = false,
}: { fallback?: boolean } = {}) {
  vi.resetModules();
  vi.doMock("./better-auth-instance.js", () => ({
    getBetterAuth: vi.fn(async () => ({
      handler: vi.fn(async () => new Response("{}")),
      api: {
        getSession: vi.fn(async () => null),
        signInEmail,
        signUpEmail: vi.fn(),
        signOut: vi.fn(),
      },
    })),
    getBetterAuthSync: vi.fn(() => undefined),
  }));
  const dbExec = {
    execute: vi.fn(async () => ({ rows: [] })),
    transaction: async (
      run: (tx: { execute: () => Promise<{ rows: never[] }> }) => unknown,
    ) => run({ execute: async () => ({ rows: [] }) }),
  };
  vi.doMock("../db/client.js", () => ({
    getEnclosingTransactionDbExec: () => undefined,
    getDbExec: () => dbExec,
    getRefusedLocalDatabaseSource: () => null,
    isLocalDatabase: () => true,
    retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
    describeDbError: (error: unknown) => String(error),
  }));
  vi.doMock("../org/context.js", () => ({
    resolveOrgIdForEmailViaEvent: vi.fn(async () => null),
  }));
  if (fallback) {
    const ddlGuard = await import("../db/ddl-guard.js");
    vi.mocked(ddlGuard.ensureTableExists).mockRejectedValueOnce(
      new Error("DB unavailable during startup"),
    );
  }

  const { autoMountAuth } = await import("./auth.js");
  const handlers = new Map<string, (event: unknown) => unknown>();
  await autoMountAuth({
    use: (path: string, handler: (event: unknown) => unknown) => {
      handlers.set(path, handler);
    },
  } as unknown as Parameters<typeof autoMountAuth>[0]);
  const login = handlers.get("/_agent-native/auth/login");
  if (!login) throw new Error("Login route was not mounted");
  return login;
}

describe("password login request origin", () => {
  beforeEach(() => {
    signInEmail.mockClear();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ACCESS_TOKEN", "");
    vi.stubEnv("ACCESS_TOKENS", "");
    vi.stubEnv("AUTH_DISABLED", "");
  });

  afterEach(() => {
    vi.doUnmock("./better-auth-instance.js");
    vi.doUnmock("../db/client.js");
    vi.doUnmock("../org/context.js");
    vi.unstubAllEnvs();
  });

  it("rejects a cross-site form login that would mint a session for the attacker account", async () => {
    const login = await mountLoginHandler();
    const event = loginEvent(
      {
        origin: "https://attacker.example",
        "sec-fetch-site": "cross-site",
      },
      new URLSearchParams({
        email: "attacker@example.test",
        password: "attacker-password",
      }),
    );

    const result = await login(event);

    expect(event.res.status).toBe(403);
    expect(result).toEqual({ error: "Cross-origin sign-in is not allowed." });
    expect(signInEmail).not.toHaveBeenCalled();
    expect(event.res.headers.get("set-cookie")).toBeNull();
  });

  it("rejects cross-origin form login on the fallback login route", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const login = await mountLoginHandler({ fallback: true });
      const crossOrigin = loginEvent(
        {
          origin: "https://attacker.example",
          "sec-fetch-site": "cross-site",
        },
        new URLSearchParams({
          email: "attacker@example.test",
          password: "attacker-password",
        }),
      );
      const blocked = await login(crossOrigin);

      expect(crossOrigin.res.status).toBe(403);
      expect(blocked).toEqual({
        error: "Cross-origin sign-in is not allowed.",
      });
      expect(signInEmail).not.toHaveBeenCalled();
      expect(crossOrigin.res.headers.get("set-cookie")).toBeNull();

      const sameOrigin = loginEvent(
        {
          origin: "https://app.example.test",
          "sec-fetch-site": "same-origin",
        },
        new URLSearchParams({
          email: "owner@example.test",
          password: "owner-password",
        }),
      );
      const allowed = await login(sameOrigin);

      expect(sameOrigin.res.status).not.toBe(403);
      expect(allowed).not.toEqual({
        error: "Cross-origin sign-in is not allowed.",
      });
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("keeps accepting same-origin form login", async () => {
    const login = await mountLoginHandler();
    const event = loginEvent(
      {
        origin: "https://app.example.test",
        "sec-fetch-site": "same-origin",
      },
      new URLSearchParams({
        email: "owner@example.test",
        password: "owner-password",
      }),
    );

    const result = await login(event);

    expect(result).toEqual({ ok: true });
    expect(signInEmail).toHaveBeenCalledOnce();
    expect(event.res.headers.get("set-cookie")).toContain(
      "attacker-session-token",
    );
  });

  it("keeps accepting the trusted native desktop origin", async () => {
    const login = await mountLoginHandler();
    const event = loginEvent(
      {
        origin: "tauri://localhost",
        "sec-fetch-site": "cross-site",
      },
      new URLSearchParams({
        email: "owner@example.test",
        password: "owner-password",
      }),
    );

    const result = await login(event);

    expect(result).toMatchObject({ ok: true });
    expect(signInEmail).toHaveBeenCalledOnce();
    expect(event.res.headers.get("set-cookie")).toContain(
      "attacker-session-token",
    );
  });
});
