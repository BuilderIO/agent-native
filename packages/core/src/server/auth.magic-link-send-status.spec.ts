import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../db/ddl-guard.js", () => ({
  ensureColumnExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExistsConcurrently: vi.fn().mockResolvedValue(undefined),
  ensureTableExists: vi.fn().mockResolvedValue(undefined),
}));

function createJsonPostEvent(
  path: string,
  body: unknown,
): { res: { status: number } } & Record<string, unknown> {
  const request = new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const headers = Object.fromEntries(request.headers.entries());
  return {
    req: request,
    url: new URL(request.url),
    headers: request.headers,
    res: { headers: new Headers(), status: 200 },
    node: {
      req: {
        headers: { host: "localhost", ...headers },
        url: path,
        method: "POST",
      },
      res: { setHeader: vi.fn(), getHeader: vi.fn(), appendHeader: vi.fn() },
    },
    context: {},
    path,
    _cookies: {},
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("magic-link send failures", () => {
  it("reports unexpected failures as 500, expected ones as 400, and coded refusals keep their status", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("RESEND_API_KEY", "resend-example-key");
    let failure: Error = new Error("Email provider rejected the send");
    const signInMagicLink = vi.fn(async () => {
      throw failure;
    });
    vi.doMock("./better-auth-instance.js", () => ({
      getBetterAuth: vi.fn(async () => ({
        handler: vi.fn(async () => new Response("{}")),
        api: {
          getSession: vi.fn(async () => null),
          signInEmail: vi.fn(),
          signInMagicLink,
          signUpEmail: vi.fn(),
          signOut: vi.fn(),
        },
      })),
      getBetterAuthSync: vi.fn(() => undefined),
    }));
    vi.doMock("../db/client.js", () => ({
      getEnclosingTransactionDbExec: () => undefined,
      getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
      isLocalDatabase: () => true,
      retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      describeDbError: (error: unknown) => String(error),
    }));

    const { autoMountAuth } = await import("./auth.js");
    const app = { use: vi.fn() };
    await autoMountAuth(app);
    const handler = app.use.mock.calls.find(
      (call) => call[0] === "/_agent-native/auth/magic-link",
    )?.[1];
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const send = async (error: Error) => {
      failure = error;
      const event = createJsonPostEvent("/_agent-native/auth/magic-link", {
        email: "owner@example.com",
      });
      await handler(event);
      return event.res.status;
    };

    expect(await send(new Error("Email provider rejected the send"))).toBe(500);
    expect(consoleError).toHaveBeenCalledWith(
      "[auth] magic-link send failed:",
      new Error("Email provider rejected the send"),
    );
    expect(await send(new Error("Invalid email address"))).toBe(400);
    expect(
      await send(
        Object.assign(new Error("Deploy is missing settings"), {
          code: "DEPLOY_SETTINGS_REQUIRED",
        }),
      ),
    ).toBe(503);
  });
});
