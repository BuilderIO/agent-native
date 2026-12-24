import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sessionResolutionFailure } from "./session-resolution-errors.js";
import { verifyRealtimeSubscribeToken } from "./short-lived-token.js";

const mockGetSession = vi.hoisted(() => vi.fn());
const mockGetOrgContext = vi.hoisted(() => vi.fn());
const mockResolveProjectId = vi.hoisted(() => vi.fn());
const mockSameOrigin = vi.hoisted(() => vi.fn());
const mockRegisteredChannel = vi.hoisted(() => vi.fn());

vi.mock("h3", () => ({
  defineEventHandler: (h: any) => h,
  getMethod: (e: any) => e.method ?? "GET",
  setResponseStatus: (e: any, s: number) => {
    e.status = s;
  },
  setResponseHeader: (e: any, k: string, v: string) => {
    e.headers = e.headers ?? {};
    e.headers[k] = v;
  },
}));
vi.mock("./auth.js", () => ({ getSession: mockGetSession }));
vi.mock("../org/context.js", () => ({ getOrgContext: mockGetOrgContext }));
vi.mock("./builder-browser.js", () => ({
  resolveBuilderBranchProjectId: mockResolveProjectId,
}));
vi.mock("./request-origin.js", () => ({
  isSameOriginRequest: mockSameOrigin,
}));
vi.mock("./realtime-registration.js", () => ({
  resolveRegisteredRealtimeChannel: mockRegisteredChannel,
}));

const SECRET = "per-project-hmac-secret";

async function invoke(event: Record<string, unknown>) {
  const { createRealtimeTokenHandler } = await import("./realtime-token.js");
  const handler = createRealtimeTokenHandler() as any;
  const e = { headers: {} as Record<string, string>, ...event };
  const body = await handler(e);
  return { e, body };
}

describe("realtime-token mint endpoint", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.AGENT_NATIVE_REALTIME_HMAC_SECRET = SECRET;
    mockSameOrigin.mockReturnValue(true);
    mockGetSession.mockResolvedValue({ email: "alice@example.com" });
    mockGetOrgContext.mockResolvedValue({ orgId: "org-1" });
    mockResolveProjectId.mockResolvedValue("proj_scoped");
    mockRegisteredChannel.mockResolvedValue(null);
  });
  afterEach(() => {
    delete process.env.AGENT_NATIVE_REALTIME_HMAC_SECRET;
    vi.clearAllMocks();
  });

  it("mints an identity + project bound token via the async resolver", async () => {
    const { e, body } = await invoke({ method: "GET" });
    expect(mockResolveProjectId).toHaveBeenCalled();
    expect(body.token).toBeTruthy();
    expect(body.ttlSeconds).toBe(600);
    const verified = verifyRealtimeSubscribeToken(body.token, {
      projectId: "proj_scoped",
      key: SECRET,
    });
    expect(verified).toMatchObject({
      ok: true,
      projectId: "proj_scoped",
      owner: "alice@example.com",
      orgId: "org-1",
    });
  });

  it.each([
    { code: "57014", status: 503 },
    { code: "42501", status: 500 },
  ])(
    "preserves org lookup failure $code before scoped work",
    async ({ code, status }) => {
      const cause = Object.assign(new Error("Fake membership lookup failure"), {
        code,
      });
      const error = sessionResolutionFailure(cause);
      mockGetOrgContext.mockRejectedValue(error);

      await expect(invoke({ method: "GET" })).rejects.toBe(error);
      expect(error).toMatchObject({ statusCode: status, cause });
      expect(mockResolveProjectId).not.toHaveBeenCalled();
      expect(mockRegisteredChannel).not.toHaveBeenCalled();
    },
  );

  it("mints a Personal token rather than restoring a stale session org", async () => {
    mockGetSession.mockResolvedValue({
      email: "alice@example.com",
      orgId: "stale-org",
    });
    mockGetOrgContext.mockResolvedValue({ orgId: null });
    const { body } = await invoke({ method: "GET" });
    const verified = verifyRealtimeSubscribeToken(body.token, {
      projectId: "proj_scoped",
      key: SECRET,
    });
    expect(verified).toMatchObject({ ok: true, owner: "alice@example.com" });
    expect(verified).toHaveProperty("orgId", undefined);
  });

  it("marks every response uncacheable (private, no-store)", async () => {
    const ok = await invoke({ method: "GET" });
    expect(ok.e.headers["Cache-Control"]).toBe("private, no-store");
    mockGetSession.mockResolvedValueOnce(null);
    const unauth = await invoke({ method: "GET" });
    expect(unauth.e.status).toBe(401);
    expect(unauth.e.headers["Cache-Control"]).toBe("private, no-store");
  });

  it("404s (client falls back to local) when no project id resolves", async () => {
    mockResolveProjectId.mockResolvedValue("");
    const { e } = await invoke({ method: "GET" });
    expect(e.status).toBe(404);
  });

  it("mints on a self-registered channel when nothing was injected", async () => {
    mockResolveProjectId.mockResolvedValue("");
    delete process.env.AGENT_NATIVE_REALTIME_HMAC_SECRET;
    mockRegisteredChannel.mockResolvedValue({
      channelId: "rt_selfregistered",
      hmacSecret: "registered-secret",
    });

    const { e, body } = await invoke({ method: "GET" });
    expect(e.status).toBeUndefined();
    expect(
      verifyRealtimeSubscribeToken(body.token, {
        projectId: "rt_selfregistered",
        key: "registered-secret",
      }),
    ).toMatchObject({ ok: true, owner: "alice@example.com", orgId: "org-1" });
  });

  it("never self-registers for a pipeline app missing only its secret", async () => {
    delete process.env.AGENT_NATIVE_REALTIME_HMAC_SECRET;
    mockRegisteredChannel.mockResolvedValue({
      channelId: "rt_selfregistered",
      hmacSecret: "registered-secret",
    });
    const { e } = await invoke({ method: "GET" });
    expect(e.status).toBe(404);
    expect(mockRegisteredChannel).not.toHaveBeenCalled();
  });

  it("prefers the injected pipeline channel over a registered one", async () => {
    mockRegisteredChannel.mockResolvedValue({
      channelId: "rt_selfregistered",
      hmacSecret: "registered-secret",
    });
    const { body } = await invoke({ method: "GET" });
    expect(
      verifyRealtimeSubscribeToken(body.token, {
        projectId: "proj_scoped",
        key: SECRET,
      }),
    ).toMatchObject({ ok: true });
    expect(mockRegisteredChannel).not.toHaveBeenCalled();
  });

  it("404s when neither an injected nor a registered channel exists", async () => {
    mockResolveProjectId.mockResolvedValue("");
    delete process.env.AGENT_NATIVE_REALTIME_HMAC_SECRET;
    mockRegisteredChannel.mockResolvedValue(null);
    expect((await invoke({ method: "GET" })).e.status).toBe(404);
  });

  it("rejects cross-origin (403) and non-GET (405)", async () => {
    mockSameOrigin.mockReturnValue(false);
    expect((await invoke({ method: "GET" })).e.status).toBe(403);
    mockSameOrigin.mockReturnValue(true);
    expect((await invoke({ method: "POST" })).e.status).toBe(405);
  });

  it("stamps a 15-minute absolute ceiling the gateway cannot extend", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    try {
      const { body } = await invoke({ method: "GET" });
      const verified = verifyRealtimeSubscribeToken((body as any).token, {
        projectId: (await mockResolveProjectId()) as string,
        key: SECRET,
      });
      expect(verified).toMatchObject({
        ok: true,
        absExp: Math.floor(Date.now() / 1000) + 15 * 60,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuses gateway subscriptions when a custom delivery policy is registered", async () => {
    const { registerChangeDeliveryAccess } = await import("./poll.js");
    registerChangeDeliveryAccess("token-custom-ticket", async () => true);
    const { e, body } = await invoke({ method: "GET" });
    expect(e.status).toBe(404);
    expect(body).not.toHaveProperty("token");
    expect(mockResolveProjectId).not.toHaveBeenCalled();
  });
});
