import { afterEach, describe, expect, it, vi } from "vitest";

const mockExecute = vi.fn();

vi.mock("../db/ddl-guard.js", () => ({
  ensureColumnExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExistsConcurrently: vi.fn().mockResolvedValue(undefined),
  ensureTableExists: vi.fn().mockResolvedValue(undefined),
}));

describe("legacy-cookie session resolution", () => {
  afterEach(() => {
    vi.doUnmock("./better-auth-instance.js");
    vi.doUnmock("../db/client.js");
    vi.doUnmock("../db/store-registry.js");
    vi.doUnmock("../db/widen-columns.js");
    vi.doUnmock("./legacy-auth-migration.js");
    vi.doUnmock("../org/context.js");
    vi.resetModules();
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it("retries a legacy-cookie lookup after a transient database query timeout", async () => {
    vi.stubEnv("NODE_ENV", "production");
    delete process.env.ACCESS_TOKEN;
    delete process.env.ACCESS_TOKENS;
    delete process.env.AUTH_DISABLED;

    const betterAuth = { api: { getSession: vi.fn(async () => null) } };
    vi.doMock("./better-auth-instance.js", () => ({
      getBetterAuth: vi.fn(async () => betterAuth),
      getBetterAuthSync: vi.fn(() => betterAuth),
    }));
    vi.doMock("../db/store-registry.js", () => ({
      defineStore: vi.fn(() => ({
        ready: vi.fn().mockResolvedValue(undefined),
        reset: vi.fn(),
      })),
    }));
    vi.doMock("../db/widen-columns.js", () => ({
      widenIntColumnsToBigInt: vi.fn().mockResolvedValue(undefined),
    }));
    vi.doMock("../db/client.js", () => ({
      getDbExec: () => ({ execute: mockExecute }),
      isLocalDatabase: () => true,
      retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      describeDbError: (error: unknown) => String(error),
    }));
    vi.doMock("./legacy-auth-migration.js", () => ({
      resolveCanonicalUserForLegacySession: vi.fn(async () => null),
    }));
    vi.doMock("../org/context.js", () => ({
      resolveOrgIdForEmailViaEvent: vi.fn(async () => null),
    }));

    let sessionReads = 0;
    mockExecute.mockImplementation(async (query: string | { sql: string }) => {
      const sql = typeof query === "string" ? query : query.sql;
      if (sql.includes("FROM sessions WHERE token")) {
        sessionReads += 1;
        if (sessionReads === 1) {
          throw new Error(
            "DB query timed out after 1ms (connection terminated)",
          );
        }
        return {
          rows: [{ email: "person@example.com", created_at: Date.now() }],
        };
      }
      if (sql.startsWith("SELECT id, email, name, image, email_verified")) {
        return {
          rows: [
            {
              id: "user-1",
              email: "person@example.com",
              name: "Person",
              image: null,
              email_verified: true,
            },
          ],
        };
      }
      return { rows: [] };
    });

    const { getSession, isSessionResolutionUnavailable } =
      await import("./auth.js");
    const headers = new Headers({ cookie: "an_session=legacy-token" });
    const event = {
      req: { method: "GET", url: "http://localhost/", headers },
      url: new URL("http://localhost/"),
      res: { headers: new Headers(), status: 200 },
      node: {
        req: {
          method: "GET",
          url: "/",
          headers: Object.fromEntries(headers.entries()),
        },
        res: { setHeader: vi.fn(), getHeader: vi.fn(), appendHeader: vi.fn() },
      },
      headers,
      context: {},
      path: "/",
    } as any;

    const session = await getSession(event);

    expect(session?.email).toBe("person@example.com");
    expect(sessionReads).toBe(2);
    expect(isSessionResolutionUnavailable(event)).toBe(false);
  });
});
