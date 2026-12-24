import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("h3", () => ({
  createError: ({
    statusCode,
    statusMessage,
  }: {
    statusCode: number;
    statusMessage: string;
  }) => Object.assign(new Error(statusMessage), { statusCode }),
  defineEventHandler: (handler: any) => handler,
  getHeader: (event: any, name: string) =>
    event.headers?.get?.(name) ??
    event.headers?.[name] ??
    event.headers?.[name.toLowerCase()] ??
    event.node?.req?.headers?.[name] ??
    event.node?.req?.headers?.[name.toLowerCase()],
  getMethod: (event: any) => event.method ?? "GET",
}));

const getSession = vi.hoisted(() => vi.fn());
const getConfiguredLoginHtml = vi.hoisted(() => vi.fn());

vi.mock("./auth.js", () => ({
  getSession: (...a: any[]) => getSession(...a),
  getConfiguredLoginHtml: (...a: any[]) => getConfiguredLoginHtml(...a),
  redirectWithStagedCookies: (event: any, location: string, status = 302) => {
    const headers = new Headers({ Location: location });
    const staged = event.res?.headers?.getSetCookie?.() ?? [];
    for (const cookie of staged) headers.append("set-cookie", cookie);
    const referrerPolicy = event.res?.headers?.get?.("Referrer-Policy");
    if (referrerPolicy) headers.set("Referrer-Policy", referrerPolicy);
    return new Response("", { status, headers });
  },
}));

const appStatePut = vi.hoisted(() => vi.fn());
const appStateGet = vi.hoisted(() => vi.fn());

vi.mock("../application-state/store.js", () => ({
  appStatePut: (...a: any[]) => appStatePut(...a),
  appStateGet: (...a: any[]) => appStateGet(...a),
}));

const getOrgContext = vi.hoisted(() =>
  vi.fn(
    async (_event?: unknown): Promise<{ orgId: string | null }> => ({
      orgId: null,
    }),
  ),
);
const hasForbiddenOrgScope = vi.hoisted(() =>
  vi.fn((_event?: unknown) => false),
);
const hasOrgScopeResolutionUnavailable = vi.hoisted(() =>
  vi.fn((_event?: unknown) => false),
);

vi.mock("../org/context.js", () => ({
  getOrgContext: (event: unknown) => getOrgContext(event),
  getOrgScopeResolutionError: () => undefined,
  hasForbiddenOrgScope: (event: unknown) => hasForbiddenOrgScope(event),
  hasOrgScopeResolutionUnavailable: (event: unknown) =>
    hasOrgScopeResolutionUnavailable(event),
}));

const requestHasEmbedAuthMarker = vi.hoisted(() => vi.fn());

vi.mock("./embed-session.js", () => ({
  requestHasEmbedAuthMarker: (...a: any[]) => requestHasEmbedAuthMarker(...a),
}));

import { scopeAppStateSessionId } from "../application-state/session-id.js";
import {
  MCP_APP_CHAT_BRIDGE_QUERY_PARAM,
  EMBED_MODE_QUERY_PARAM,
  EMBED_TOKEN_QUERY_PARAM,
} from "../shared/embed-auth.js";
import { createOpenRouteHandler } from "./open-route.js";

const TAB_ID = "00000000-0000-4000-8000-000000000001";

function fakeEvent(
  url: string,
  method = "GET",
  opts: {
    stagedSetCookies?: string[];
    stagedReferrerPolicy?: string;
  } = {},
) {
  const responseHeaders = new Headers();
  for (const cookie of opts.stagedSetCookies ?? []) {
    responseHeaders.append("set-cookie", cookie);
  }
  if (opts.stagedReferrerPolicy) {
    responseHeaders.set("Referrer-Policy", opts.stagedReferrerPolicy);
  }
  return {
    method,
    node: { req: { url } },
    path: url,
    ...(opts.stagedSetCookies || opts.stagedReferrerPolicy
      ? { res: { headers: responseHeaders } }
      : {}),
  } as any;
}

describe("createOpenRouteHandler", () => {
  beforeEach(() => {
    delete process.env.APP_BASE_PATH;
    delete process.env.VITE_APP_BASE_PATH;
    getSession.mockReset();
    getConfiguredLoginHtml.mockReset();
    appStatePut.mockReset();
    appStatePut.mockResolvedValue(undefined);
    appStateGet.mockReset();
    appStateGet.mockResolvedValue(null);
    getOrgContext.mockReset();
    getOrgContext.mockResolvedValue({ orgId: null });
    hasForbiddenOrgScope.mockReset();
    hasForbiddenOrgScope.mockReturnValue(false);
    hasOrgScopeResolutionUnavailable.mockReset();
    hasOrgScopeResolutionUnavailable.mockReturnValue(false);
    requestHasEmbedAuthMarker.mockReset();
    requestHasEmbedAuthMarker.mockReturnValue(false);
    vi.spyOn(globalThis.crypto, "randomUUID").mockReturnValue(TAB_ID);
  });

  afterEach(() => {
    delete process.env.APP_BASE_PATH;
    delete process.env.VITE_APP_BASE_PATH;
    vi.restoreAllMocks();
  });

  it("authenticated GET writes the navigate command for a new tab under the session email and 302s to /<view> naming that tab", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent(
        "/_agent-native/open?app=mail&view=inbox&threadId=abc123&agentSidebar=closed",
      ),
    );

    expect(appStatePut).toHaveBeenCalledTimes(1);
    const [sessionId, key, payload, options] = appStatePut.mock.calls[0];
    expect(sessionId).toBe(scopeAppStateSessionId("user@example.com", null));
    expect(key).toBe(`navigate:${TAB_ID}`);
    expect(payload).toEqual({ threadId: "abc123", view: "inbox" });
    expect(options).toEqual({ requestSource: "deep-link" });

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      `/inbox?agentSidebar=closed&agentNativeTab=${TAB_ID}`,
    );
  });

  it("carries a Set-Cookie staged during getSession() (e.g. `_session` promotion) onto the 302 response instead of dropping it", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent(
        "/_agent-native/open?app=design&view=editor&designId=design_1&to=%2Fdesign%2Fdesign_1&_session=some-token",
        "GET",
        {
          stagedSetCookies: [
            "an_session=some-token; Path=/; HttpOnly; SameSite=Lax",
          ],
        },
      ),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("set-cookie")).toContain("an_session=some-token");
  });

  it("carries the no-referrer policy staged with a promoted query session onto the redirect", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent(
        "/_agent-native/open?app=design&view=editor&designId=design_1&to=%2Fdesign%2Fdesign_1&_session=some-token",
        "GET",
        {
          stagedSetCookies: [
            "an_session=some-token; Path=/; HttpOnly; SameSite=Lax",
          ],
          stagedReferrerPolicy: "no-referrer",
        },
      ),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Referrer-Policy")).toBe("no-referrer");
  });

  it("never persists a `_session` bridge token into the navigate application-state payload", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent(
        "/_agent-native/open?app=design&view=editor&designId=design_1&to=%2Fdesign%2Fdesign_1&_session=super-secret-token",
      ),
    );

    expect(appStatePut).toHaveBeenCalledTimes(1);
    const [, , payload] = appStatePut.mock.calls[0];
    expect(payload).not.toHaveProperty("_session");
    expect(JSON.stringify(payload)).not.toContain("super-secret-token");

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).not.toContain("super-secret-token");
  });

  it("a forged/unknown `_session` value grants nothing: still unauthenticated with no app-state write", async () => {
    getSession.mockResolvedValue(null);
    getConfiguredLoginHtml.mockReturnValue({
      html: "<html>login</html>",
      status: 200,
    });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent(
        "/_agent-native/open?app=design&view=editor&designId=design_1&to=%2Fdesign%2Fdesign_1&_session=guessed-or-stale",
      ),
    );

    expect(res.status).toBe(200);
    expect(await res.text()).toBe("<html>login</html>");
    expect(appStatePut).not.toHaveBeenCalled();
  });

  it("unauthenticated returns the configured login HTML with status 200 and no app-state write", async () => {
    getSession.mockResolvedValue(null);
    getConfiguredLoginHtml.mockReturnValue({
      html: "<html>login</html>",
      status: 200,
    });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent("/_agent-native/open?view=inbox"),
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/html");
    expect(await res.text()).toBe("<html>login</html>");
    expect(appStatePut).not.toHaveBeenCalled();
  });

  it("passes through the setup page's 503 while sign-in cannot work", async () => {
    getSession.mockResolvedValue(null);
    getConfiguredLoginHtml.mockReturnValue({
      html: "<html>setup</html>",
      status: 503,
    });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent("/_agent-native/open?view=inbox"),
    );

    expect(res.status).toBe(503);
    expect(await res.text()).toBe("<html>setup</html>");
    expect(appStatePut).not.toHaveBeenCalled();
  });

  it("unauthenticated may redirect to an app-allowed public open target without app-state writes", async () => {
    getSession.mockResolvedValue(null);
    getConfiguredLoginHtml.mockReturnValue({
      html: "<html>login</html>",
      status: 200,
    });
    const handler = createOpenRouteHandler({
      allowUnauthenticatedOpen: ({ target }) =>
        target.split(/[?#]/, 1)[0]?.startsWith("/design/") ?? false,
    });

    const res: Response = await handler(
      fakeEvent(
        "/_agent-native/open?app=design&view=editor&to=%2Fdesign%2Fdesign_123%3FeditorView%3Doverview&designId=design_123&editorView=overview",
      ),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      "/design/design_123?editorView=overview&agentSidebar=closed",
    );
    expect(appStatePut).not.toHaveBeenCalled();
  });

  it("unauthenticated still gets login HTML when the app does not allow the resolved open target", async () => {
    getSession.mockResolvedValue(null);
    getConfiguredLoginHtml.mockReturnValue({
      html: "<html>login</html>",
      status: 200,
    });
    const handler = createOpenRouteHandler({
      allowUnauthenticatedOpen: ({ target }) =>
        target.split(/[?#]/, 1)[0]?.startsWith("/design/") ?? false,
    });

    const res: Response = await handler(
      fakeEvent("/_agent-native/open?app=design&view=editor"),
    );

    expect(res.status).toBe(200);
    expect(await res.text()).toBe("<html>login</html>");
    expect(appStatePut).not.toHaveBeenCalled();
  });

  it("redirects a HEAD request without writing a command no page will read", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent(
        "/_agent-native/open?app=mail&view=inbox&threadId=abc123",
        "HEAD",
      ),
    );

    expect(appStatePut).not.toHaveBeenCalled();
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe("/inbox?agentSidebar=closed");
  });

  it("rejects non-GET methods with 405", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent("/_agent-native/open?view=inbox", "POST"),
    );

    expect(res.status).toBe(405);
    expect(appStatePut).not.toHaveBeenCalled();
  });

  it("open-redirect guard rejects scheme-relative // host in `to` and falls back to /<view>", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent("/_agent-native/open?view=inbox&to=%2F%2Fevil.com"),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      `/inbox?agentSidebar=closed&agentNativeTab=${TAB_ID}`,
    );
  });

  it("open-redirect guard rejects an absolute `to` URL and falls back to /<view>", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent(
        "/_agent-native/open?view=dashboard&to=https%3A%2F%2Fevil.com%2Fx",
      ),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      `/dashboard?agentSidebar=closed&agentNativeTab=${TAB_ID}`,
    );
  });

  it("open-redirect guard rejects a control-char `to` and, with no view, falls back to /", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent("/_agent-native/open?to=%2Ffoo%01bar"),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      `/?agentSidebar=closed&agentNativeTab=${TAB_ID}`,
    );
  });

  it("open-redirect guard rejects an auth entry path as `to` so a deep link cannot land on a login form", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent("/_agent-native/open?to=%2F_agent-native%2Fsign-in"),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      `/?agentSidebar=closed&agentNativeTab=${TAB_ID}`,
    );
  });

  it("forwards f_* filter params onto the redirect Location", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent(
        "/_agent-native/open?view=dashboard&f_range=30d&f_team=growth&dashboardId=d1",
      ),
    );

    expect(res.status).toBe(302);
    const loc = res.headers.get("Location")!;
    expect(loc.startsWith("/dashboard?")).toBe(true);
    const sp = new URL(loc, "http://x.invalid").searchParams;
    expect(sp.get("f_range")).toBe("30d");
    expect(sp.get("f_team")).toBe("growth");
    expect(sp.get("agentSidebar")).toBe("closed");
    expect(sp.has("dashboardId")).toBe(false);

    const [, , payload] = appStatePut.mock.calls[0];
    expect(payload).toMatchObject({
      view: "dashboard",
      dashboardId: "d1",
      f_range: "30d",
      f_team: "growth",
    });
  });

  it("preserves embed launch params through the redirect but not navigate payload", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent(
        `/_agent-native/open?view=inbox&threadId=t1&${EMBED_MODE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=tok_123&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1`,
      ),
    );

    expect(res.status).toBe(302);
    const loc = res.headers.get("Location")!;
    const sp = new URL(loc, "http://x.invalid").searchParams;
    expect(sp.get(EMBED_MODE_QUERY_PARAM)).toBe("1");
    expect(sp.get(EMBED_TOKEN_QUERY_PARAM)).toBe("tok_123");
    expect(sp.get(MCP_APP_CHAT_BRIDGE_QUERY_PARAM)).toBe("1");

    const [, , payload] = appStatePut.mock.calls[0];
    expect(payload).toEqual({ threadId: "t1", view: "inbox" });
  });

  it("adds MCP embed CORS headers to embed-auth open redirects", async () => {
    requestHasEmbedAuthMarker.mockReturnValue(true);
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler({
      ...fakeEvent(
        `/_agent-native/open?view=inbox&threadId=t1&${EMBED_MODE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=tok_123`,
      ),
      headers: new Headers({
        origin: "https://520ba469ac5783c72c33d79bea940871.claudemcpcontent.com",
      }),
    } as any);

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toContain("/inbox?");
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(
      "https://520ba469ac5783c72c33d79bea940871.claudemcpcontent.com",
    );
    expect(res.headers.get("Access-Control-Expose-Headers")).toBe("Location");
    expect(res.headers.get("Cross-Origin-Resource-Policy")).toBe(
      "cross-origin",
    );
    expect(res.headers.get("Referrer-Policy")).toBe("no-referrer");
  });

  it("parses the original browser URL when mounted under the framework route", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler({
      method: "GET",
      path: "/",
      node: { req: { url: "/" } },
      context: { _mountedPathname: "/_agent-native/open" },
      url: {
        search: `?view=inbox&threadId=t1&${EMBED_MODE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=tok_123&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1`,
      },
    } as any);

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      `/inbox?${EMBED_MODE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=tok_123&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1&agentSidebar=closed&agentNativeTab=${TAB_ID}`,
    );

    const [, , payload] = appStatePut.mock.calls[0];
    expect(payload).toEqual({ threadId: "t1", view: "inbox" });
  });

  it("preserves APP_BASE_PATH when redirecting mounted app routes", async () => {
    process.env.APP_BASE_PATH = "/mail";
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent("/mail/_agent-native/open?view=inbox&threadId=t1"),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      `/mail/inbox?agentSidebar=closed&agentNativeTab=${TAB_ID}`,
    );
  });

  it("does not duplicate APP_BASE_PATH when a safe to param is already mounted", async () => {
    process.env.APP_BASE_PATH = "/mail";
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent(
        "/mail/_agent-native/open?view=inbox&to=%2Fmail%2Finbox%2Fabc123",
      ),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      `/mail/inbox/abc123?agentSidebar=closed&agentNativeTab=${TAB_ID}`,
    );
  });

  it("honors a safe same-origin relative `to` override", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent("/_agent-native/open?view=inbox&to=%2Finbox%2Fabc123"),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      `/inbox/abc123?agentSidebar=closed&agentNativeTab=${TAB_ID}`,
    );
  });

  it("queues the resolved editor path so consuming navigate cannot replace it with the view root", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler({
      resolveOpenPath: ({ params }) => `/documents/${params.id}?pane=reply`,
    });
    await handler(fakeEvent("/_agent-native/open?view=documents&id=doc-1"));
    expect(appStatePut.mock.calls[0]?.[2]).toEqual({
      view: "documents",
      id: "doc-1",
      path: "/documents/doc-1?pane=reply",
    });
  });

  it("uses the validated explicit path instead of a conflicting path query parameter", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    await createOpenRouteHandler()(
      fakeEvent(
        "/_agent-native/open?view=documents&to=%2Fdocuments%2Fdoc-1%3Fpane%3Dcompose&path=%2Fother",
      ),
    );
    expect(appStatePut.mock.calls[0]?.[2]).toEqual({
      view: "documents",
      path: "/documents/doc-1?pane=compose",
    });
  });

  it("omits an unvalidated path query when no explicit destination resolves", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    await createOpenRouteHandler()(
      fakeEvent(
        "/_agent-native/open?view=inbox&to=https%3A%2F%2Fexample.invalid&path=%2Funvalidated",
      ),
    );
    expect(appStatePut.mock.calls[0]?.[2]).toEqual({ view: "inbox" });
  });

  it("uses resolveOpenPath when provided and `to` is absent", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler({
      resolveOpenPath: ({ params }) =>
        params.threadId ? `/email/${params.threadId}` : null,
    });

    const res: Response = await handler(
      fakeEvent("/_agent-native/open?view=inbox&threadId=t9"),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      `/email/t9?agentSidebar=closed&agentNativeTab=${TAB_ID}`,
    );
  });

  it("ignores a tab ID supplied in the link and names the route's own", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent(
        "/_agent-native/open?view=inbox&threadId=t1&agentNativeTab=attacker-tab",
      ),
    );

    const [, key, payload] = appStatePut.mock.calls[0];
    expect(key).toBe(`navigate:${TAB_ID}`);
    expect(payload).toEqual({ threadId: "t1", view: "inbox" });
    const sp = new URL(res.headers.get("Location")!, "http://x.invalid")
      .searchParams;
    expect(sp.getAll("agentNativeTab")).toEqual([TAB_ID]);
  });

  it("names no tab when the navigate write fails, so the page keeps its own ID", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    appStatePut.mockRejectedValue(new Error("db down"));
    const handler = createOpenRouteHandler();

    const res: Response = await handler(
      fakeEvent("/_agent-native/open?view=inbox&threadId=t1"),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe("/inbox?agentSidebar=closed");
  });

  it("writes the navigate command under the active org's app-state session", async () => {
    getSession.mockResolvedValue({ email: "user@example.com" });
    const handler = createOpenRouteHandler();

    for (const orgId of ["org-a", "org-b"]) {
      getOrgContext.mockResolvedValue({ orgId });
      await handler(fakeEvent("/_agent-native/open?view=inbox"));
    }

    expect(appStatePut.mock.calls.map((call) => call[0])).toEqual([
      scopeAppStateSessionId("user@example.com", "org-a"),
      scopeAppStateSessionId("user@example.com", "org-b"),
    ]);
  });

  it.each([
    ["forbidden", hasForbiddenOrgScope, 403],
    ["unavailable", hasOrgScopeResolutionUnavailable, 503],
  ])(
    "does not redirect when org scope is %s",
    async (_label, predicate, statusCode) => {
      getSession.mockResolvedValue({ email: "user@example.com" });
      predicate.mockReturnValue(true);
      const handler = createOpenRouteHandler();

      await expect(
        handler(fakeEvent("/_agent-native/open?view=inbox")),
      ).rejects.toMatchObject({ statusCode });
      expect(appStatePut).not.toHaveBeenCalled();
    },
  );
});
