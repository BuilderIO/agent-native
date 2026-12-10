import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("../db/ddl-guard.js", () => ({
  ensureColumnExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExistsConcurrently: vi.fn().mockResolvedValue(undefined),
  ensureTableExists: vi.fn().mockResolvedValue(undefined),
}));

function createMockEvent(path: string, headers: Record<string, string>) {
  const requestHeaders = new Headers({ host: "localhost:3000", ...headers });
  return {
    req: {
      method: "OPTIONS",
      url: `http://localhost:3000${path}`,
      headers: requestHeaders,
    },
    url: new URL(`http://localhost:3000${path}`),
    res: { headers: new Headers(), status: 200 },
    node: {
      req: {
        method: "OPTIONS",
        url: path,
        headers: { host: "localhost:3000", ...headers },
        socket: { remoteAddress: "127.0.0.1" },
      },
      res: { setHeader: vi.fn(), getHeader: vi.fn(), appendHeader: vi.fn() },
    },
    headers: requestHeaders,
    context: {},
    path,
  };
}

describe("auth CORS preflight", () => {
  let autoMountAuth: typeof import("./auth.js").autoMountAuth;

  beforeAll(async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ACCESS_TOKEN", "my-secret");
    vi.stubEnv("CORS_ALLOWED_ORIGINS", "https://content-ui.example.test");
    ({ autoMountAuth } = await import("./auth.js"));
  }, 60_000);

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  it("allows the UI locale header in configured frontend preflights", async () => {
    const app = { use: vi.fn<(handler: unknown) => void>() };
    await autoMountAuth(app as unknown as Parameters<typeof autoMountAuth>[0]);
    const guard = app.use.mock.calls
      .map((call) => call[0])
      .find((arg) => typeof arg === "function") as (
      event: ReturnType<typeof createMockEvent>,
    ) => Promise<unknown>;

    const event = createMockEvent("/_agent-native/actions/update-document", {
      origin: "https://content-ui.example.test",
      "access-control-request-method": "POST",
      "access-control-request-headers": "content-type",
    });

    expect(await guard(event)).toBe("");
    expect(event.res.status).toBe(204);
    expect(
      event.res.headers.get("access-control-allow-headers")?.split(","),
    ).toContain("X-User-Locale");
  });
});
