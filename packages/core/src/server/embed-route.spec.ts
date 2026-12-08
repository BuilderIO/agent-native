import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createMcpDirectoryWidgetReadCapability,
  createMcpDirectoryWidgetWriteCapability,
} from "../shared/embed-auth.js";

const setResponseHeader = vi.hoisted(() => vi.fn());

vi.mock("h3", async (importOriginal) => ({
  ...(await importOriginal<typeof import("h3")>()),
  createError: (input: { statusCode: number; statusMessage: string }) =>
    Object.assign(new Error(input.statusMessage), input),
  defineEventHandler: (handler: any) => handler,
  getHeader: (event: any, name: string) =>
    event.headers?.[name] ?? event.headers?.[name.toLowerCase()],
  getMethod: (event: any) => event.method ?? "GET",
  getQuery: (event: any) => event.query ?? {},
  getRequestHeader: (event: any, name: string) =>
    event.headers?.[name.toLowerCase()] ?? event.headers?.[name],
  getRequestIP: (event: any) => event.ip,
  getRequestURL: (event: any) =>
    new URL(
      event.url ?? "https://" + (event.headers?.host ?? "app.test") + "/",
    ),
  setResponseHeader: (...a: any[]) => setResponseHeader(...a),
}));

const consumeEmbedSessionTicket = vi.hoisted(() => vi.fn());
const setEmbedSessionCookie = vi.hoisted(() => vi.fn());
const signEmbedSessionToken = vi.hoisted(() => vi.fn(() => "signed-token"));

vi.mock("./embed-session.js", () => ({
  consumeEmbedSessionTicket: (...a: any[]) => consumeEmbedSessionTicket(...a),
  isEmbedCapabilityScope: (scope?: string) =>
    scope?.startsWith("capability:") ?? false,
  normalizeEmbedTargetPath: (path: string | null | undefined) => path ?? null,
  setEmbedSessionCookie: (...a: any[]) => setEmbedSessionCookie(...a),
  signEmbedSessionToken: (...a: any[]) => signEmbedSessionToken(...a),
}));

const embedTicketFromHandoff = vi.hoisted(() => vi.fn());

vi.mock("./embed-handoff.js", () => ({
  EMBED_HANDOFF_QUERY_PARAM: "handoff",
  embedTicketFromHandoff: (...a: any[]) => embedTicketFromHandoff(...a),
}));

import { createEmbedStartRouteHandler } from "./embed-route.js";

function fakeEvent(
  method: string,
  query: Record<string, string> = {},
  headers: Record<string, string> = {},
) {
  return {
    req: {
      headers: new Headers({
        host: "app.test",
        "x-forwarded-proto": "https",
        ...headers,
      }),
    },
    method,
    ip: "127.0.0.1",
    query,
    headers: {
      host: "app.test",
      "x-forwarded-proto": "https",
      ...headers,
    },
    res: {
      headers: {
        getSetCookie: () => [],
      },
    },
  } as any;
}

describe("createEmbedStartRouteHandler", () => {
  beforeEach(() => {
    consumeEmbedSessionTicket.mockReset();
    setEmbedSessionCookie.mockReset();
    signEmbedSessionToken.mockReset();
    signEmbedSessionToken.mockReturnValue("signed-token");
    setResponseHeader.mockReset();
    embedTicketFromHandoff.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("does not consume one-time embed tickets for HEAD probes", async () => {
    const handler = createEmbedStartRouteHandler();

    const res: Response = await handler(
      fakeEvent("HEAD", { ticket: "ticket-123" }),
    );

    expect(res.status).toBe(204);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(res.headers.get("Cross-Origin-Embedder-Policy")).toBe(
      "require-corp",
    );
    expect(res.headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
    expect(res.headers.get("Cross-Origin-Resource-Policy")).toBe(
      "cross-origin",
    );
    expect(setResponseHeader).toHaveBeenCalledWith(
      expect.anything(),
      "Cross-Origin-Embedder-Policy",
      "require-corp",
    );
    expect(setResponseHeader).toHaveBeenCalledWith(
      expect.anything(),
      "Cross-Origin-Opener-Policy",
      "same-origin",
    );
    expect(setResponseHeader).toHaveBeenCalledWith(
      expect.anything(),
      "Cross-Origin-Resource-Policy",
      "cross-origin",
    );
    expect(consumeEmbedSessionTicket).not.toHaveBeenCalled();
    expect(setEmbedSessionCookie).not.toHaveBeenCalled();
  });

  it.each(["127.0.0.1", "203.0.113.20"])(
    "consumes valid tickets from a trusted proxy or public platform URL (%s)",
    async (ip) => {
      if (ip !== "127.0.0.1")
        vi.stubEnv(
          "WORKSPACE_GATEWAY_URL",
          "https://beta.calendar.agent-native.com",
        );
      consumeEmbedSessionTicket.mockResolvedValue({
        ownerEmail: "steve@example.com",
        orgId: "builder",
        targetPath: "/inbox",
        scope: "full",
        expiresAt: Date.now() + 60_000,
        ticketCreatedAtMs: Date.now() - 1,
      });

      const handler = createEmbedStartRouteHandler();

      const event = fakeEvent(
        "GET",
        { ticket: "ticket-123" },
        {
          host: "internal.gateway:3000",
          "x-forwarded-host": "beta.calendar.agent-native.com",
        },
      );
      event.ip = ip;
      if (ip !== "127.0.0.1") {
        event.url =
          "https://beta.calendar.agent-native.com/_agent-native/embed/start";
      }
      const res: Response = await handler(event);

      expect(consumeEmbedSessionTicket).toHaveBeenCalledWith(
        "ticket-123",
        expect.objectContaining({
          audienceHost: "https://beta.calendar.agent-native.com",
          expectedOwnerEmail: null,
        }),
      );
      expect(setEmbedSessionCookie).toHaveBeenCalledTimes(1);
      expect(signEmbedSessionToken).toHaveBeenCalledWith({
        ownerEmail: "steve@example.com",
        orgId: "builder",
        targetPath: "/inbox",
        audienceHost: "https://beta.calendar.agent-native.com",
        scope: "full",
        ticketCreatedAtMs: expect.any(Number),
      });
      expect(res.status).toBe(302);
      expect(res.headers.get("Location")).toBe(
        "/inbox?embedded=1&__an_embed_token=signed-token&agentSidebar=closed",
      );
      expect(res.headers.get("Cross-Origin-Embedder-Policy")).toBe(
        "require-corp",
      );
      expect(res.headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
      expect(res.headers.get("Cross-Origin-Resource-Policy")).toBe(
        "cross-origin",
      );
      expect(setResponseHeader).toHaveBeenCalledWith(
        expect.anything(),
        "Cross-Origin-Embedder-Policy",
        "require-corp",
      );
      expect(setResponseHeader).toHaveBeenCalledWith(
        expect.anything(),
        "Cross-Origin-Opener-Policy",
        "same-origin",
      );
      expect(setResponseHeader).toHaveBeenCalledWith(
        expect.anything(),
        "Cross-Origin-Resource-Policy",
        "cross-origin",
      );
    },
  );

  it.each([
    { "x-forwarded-host": "mail.test/path" },
    { "x-forwarded-host": "", "x-forwarded-proto": "https" },
    { "x-forwarded-proto": "javascript" },
  ])(
    "refuses malformed forwarded authority before consuming a ticket: %j",
    async (headers) => {
      const handler = createEmbedStartRouteHandler();
      await expect(
        handler(fakeEvent("GET", { ticket: "ticket-123" }, headers)),
      ).rejects.toMatchObject({ statusCode: 400 });
      expect(consumeEmbedSessionTicket).not.toHaveBeenCalled();
      expect(signEmbedSessionToken).not.toHaveBeenCalled();
    },
  );

  it("redeems a sibling app handoff as a locally minted ticket", async () => {
    embedTicketFromHandoff.mockResolvedValue("local-ticket");
    consumeEmbedSessionTicket.mockResolvedValue({
      ownerEmail: "steve@example.com",
      targetPath: "/inbox",
      scope: null,
      expiresAt: Date.now() + 60_000,
    });

    const res: Response = await createEmbedStartRouteHandler()(
      fakeEvent("GET", { handoff: "signed-handoff" }),
    );

    expect(res.status).toBe(302);
    expect(embedTicketFromHandoff).toHaveBeenCalledWith(
      expect.anything(),
      "signed-handoff",
    );
    expect(consumeEmbedSessionTicket).toHaveBeenCalledWith(
      "local-ticket",
      expect.anything(),
    );
    expect(setEmbedSessionCookie).toHaveBeenCalled();
  });

  it("answers a refused handoff with the expired-session page", async () => {
    embedTicketFromHandoff.mockResolvedValue(null);

    const res: Response = await createEmbedStartRouteHandler()(
      fakeEvent("GET", { handoff: "replayed-handoff" }),
    );

    expect(res.status).toBe(401);
    expect(consumeEmbedSessionTicket).not.toHaveBeenCalled();
    expect(setEmbedSessionCookie).not.toHaveBeenCalled();
  });

  it("prefers a ticket over a handoff on the same start URL", async () => {
    consumeEmbedSessionTicket.mockResolvedValue(null);

    await createEmbedStartRouteHandler()(
      fakeEvent("GET", { ticket: "ticket-123", handoff: "signed-handoff" }),
    );

    expect(embedTicketFromHandoff).not.toHaveBeenCalled();
  });

  it("returns a refreshable expired-session page for stale embed tickets", async () => {
    consumeEmbedSessionTicket.mockResolvedValue(null);

    const handler = createEmbedStartRouteHandler();

    const res: Response = await handler(
      fakeEvent("GET", { ticket: "expired-ticket" }),
    );
    const html = await res.text();

    expect(res.status).toBe(401);
    expect(res.headers.get("Content-Type")).toContain("text/html");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(html).toContain("Embedded app session expired");
    expect(html).toContain("agentNative.embedSessionExpired");
    expect(html).toContain("embedStartUrl: window.location.href");
    expect(html).toContain('id="retry"');
    expect(html).not.toContain("Invalid or expired embed session");
  });

  it("logs a redacted target consume outcome and HTTP status", async () => {
    vi.stubEnv("AGENT_NATIVE_APP_ID", "");
    vi.stubEnv("APP_ID", "");
    consumeEmbedSessionTicket.mockImplementationOnce(
      (_ticket: string, options: any) => {
        options.onResult({
          outcome: "org-mismatch",
          ticketKey: "ticket-key",
          ticketRowFound: true,
          consumed: false,
          expired: false,
          expectedOwnerKey: null,
          ticketOwnerKey: null,
          expectedOrgKey: "expected-org",
          ticketOrgKey: "ticket-org",
        });
        return null;
      },
    );
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const handler = createEmbedStartRouteHandler();

    const res: Response = await handler(
      fakeEvent(
        "GET",
        { ticket: "raw-ticket-value" },
        { host: "content.agent-native.com", "x-forwarded-proto": "https" },
      ),
    );

    expect(res.status).toBe(401);
    expect(info).toHaveBeenCalledWith(
      "[agent-native] workspace embed consume",
      expect.objectContaining({
        targetAppId: "content",
        targetOrigin: "https://content.agent-native.com",
        ticketKey: "ticket-key",
        outcome: "org-mismatch",
        ticketRowFound: true,
        consumed: false,
        expired: false,
        expectedOwnerKey: null,
        ticketOwnerKey: null,
        expectedOrgKey: "expected-org",
        ticketOrgKey: "ticket-org",
        responseStatus: 401,
      }),
    );
    expect(JSON.stringify(info.mock.calls)).not.toContain("raw-ticket-value");
  });

  it("bounds capability token lifetime to the remaining one-time ticket lifetime", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-29T12:00:00Z"));
    consumeEmbedSessionTicket.mockResolvedValue({
      ownerEmail: "steve@example.com",
      targetPath: "/visual-edit/design_1",
      scope: "capability:visual-edit:design:design_1",
      expiresAt: Date.now() + 45_900,
    });

    try {
      const handler = createEmbedStartRouteHandler();
      const res: Response = await handler(
        fakeEvent("GET", { ticket: "ticket-123" }),
      );

      expect(res.status).toBe(302);
      expect(signEmbedSessionToken).toHaveBeenCalledWith({
        ownerEmail: "steve@example.com",
        orgId: undefined,
        targetPath: "/visual-edit/design_1",
        audienceHost: "https://app.test",
        scope: "capability:visual-edit:design:design_1",
        ttlSeconds: 45,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("redeems a signed-out local workspace handoff without creating an account session", async () => {
    const localWorkspacePrincipal =
      "workspace+0123456789abcdef01234567@local.visual-edit.agent-native.invalid";
    consumeEmbedSessionTicket.mockResolvedValue({
      ownerEmail: localWorkspacePrincipal,
      targetPath: "/visual-edit/design_1",
      scope: "capability:visual-edit:design:design_1",
      expiresAt: Date.now() + 60_000,
    });
    const getExistingSession = vi.fn(async () => null);
    const handler = createEmbedStartRouteHandler({ getExistingSession });

    const res: Response = await handler(
      fakeEvent("GET", { ticket: "signed-out-local-ticket" }),
    );

    expect(getExistingSession).toHaveBeenCalledOnce();
    expect(consumeEmbedSessionTicket).toHaveBeenCalledWith(
      "signed-out-local-ticket",
      expect.objectContaining({ expectedOwnerEmail: null }),
    );
    expect(signEmbedSessionToken).toHaveBeenCalledWith({
      ownerEmail: localWorkspacePrincipal,
      orgId: undefined,
      targetPath: "/visual-edit/design_1",
      audienceHost: "https://app.test",
      scope: "capability:visual-edit:design:design_1",
      ttlSeconds: expect.any(Number),
    });
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      "/visual-edit/design_1?embedded=1&__an_embed_token=signed-token&agentSidebar=closed",
    );
  });

  it("binds an existing target session by email, not its app-local org id", async () => {
    consumeEmbedSessionTicket.mockResolvedValue({
      ownerEmail: "owner@example.com",
      orgId: "parent-org",
      targetPath: "/inbox",
      scope: "minimal",
      expiresAt: Date.now() + 60_000,
    });
    const getExistingSession = vi.fn(async () => ({
      email: "owner@example.com",
      orgId: "target-app-org",
    }));
    const handler = createEmbedStartRouteHandler({ getExistingSession });

    const res: Response = await handler(
      fakeEvent("GET", { ticket: "ticket-123" }),
    );

    expect(consumeEmbedSessionTicket).toHaveBeenCalledWith(
      "ticket-123",
      expect.objectContaining({ expectedOwnerEmail: "owner@example.com" }),
    );
    expect(consumeEmbedSessionTicket.mock.calls[0][1]).not.toHaveProperty(
      "expectedOrgId",
    );
    expect(res.status).toBe(302);
  });

  it("lets signed-in collaborators redeem resource-scoped visual-edit tickets", async () => {
    consumeEmbedSessionTicket.mockResolvedValue({
      ownerEmail: "owner@example.com",
      orgId: "owner-org",
      targetPath: "/visual-edit/design_1",
      scope: "capability:visual-edit:design:design_1",
      expiresAt: Date.now() + 60_000,
    });
    const handler = createEmbedStartRouteHandler({
      getExistingSession: async () => ({
        email: "collaborator@example.com",
        orgId: "collaborator-org",
      }),
    });

    const res: Response = await handler(
      fakeEvent("GET", { ticket: "collaborator-ticket" }),
    );

    expect(consumeEmbedSessionTicket).toHaveBeenCalledWith(
      "collaborator-ticket",
      expect.objectContaining({
        expectedOwnerEmail: "collaborator@example.com",
        allowCapabilityIdentityMismatch: true,
      }),
    );
    expect(res.status).toBe(302);
  });

  it("keeps a different existing identity from adopting the ticket", async () => {
    consumeEmbedSessionTicket.mockImplementationOnce(
      (_ticket: string, options: any) => {
        options.onResult({
          outcome: "identity-mismatch",
          ticketKey: "ticket-key",
          ticketRowFound: true,
          consumed: false,
          expired: false,
          expectedOwnerKey: "existing-owner",
          ticketOwnerKey: "ticket-owner",
          expectedOrgKey: null,
          ticketOrgKey: "ticket-org",
        });
        return null;
      },
    );
    const handler = createEmbedStartRouteHandler({
      getExistingSession: async () => ({
        email: "existing@example.com",
        orgId: "target-app-org",
      }),
    });

    const res: Response = await handler(
      fakeEvent("GET", { ticket: "ticket-123" }),
    );

    expect(res.status).toBe(401);
    expect(signEmbedSessionToken).not.toHaveBeenCalled();
  });

  it("rejects a second redemption of the same one-time ticket", async () => {
    consumeEmbedSessionTicket
      .mockResolvedValueOnce({
        ownerEmail: "steve@example.com",
        targetPath: "/visual-edit/design_1",
        scope: "capability:visual-edit:design:design_1",
        expiresAt: Date.now() + 60_000,
      })
      .mockResolvedValueOnce(null);
    const handler = createEmbedStartRouteHandler();

    const first: Response = await handler(
      fakeEvent("GET", { ticket: "ticket-123" }),
    );
    const second: Response = await handler(
      fakeEvent("GET", { ticket: "ticket-123" }),
    );

    expect(first.status).toBe(302);
    expect(second.status).toBe(401);
    expect(signEmbedSessionToken).toHaveBeenCalledTimes(1);
  });

  it("allows Claude MCP content frames to fetch embed start redirects", async () => {
    consumeEmbedSessionTicket.mockResolvedValue({
      ownerEmail: "steve@example.com",
      orgId: "builder",
      targetPath: "/inbox",
      scope: "full",
      expiresAt: Date.now() + 60_000,
    });

    const handler = createEmbedStartRouteHandler();

    const res: Response = await handler(
      fakeEvent(
        "GET",
        { ticket: "ticket-123" },
        {
          origin:
            "https://520ba469ac5783c72c33d79bea940871.claudemcpcontent.com",
        },
      ),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(
      "https://520ba469ac5783c72c33d79bea940871.claudemcpcontent.com",
    );
    expect(res.headers.get("Access-Control-Expose-Headers")).toBe("Location");
    expect(res.headers.get("Access-Control-Allow-Credentials")).toBeNull();
  });

  it.each([
    "https://520ba469ac5783c72c33d79bea940871.claudemcpcontent.com",
    "https://claude.ai",
    "https://design.agent-native.com",
    "https://shakira-professor-conscious-frederick-trycloudflare-com.web-sandbox.oaiusercontent.com",
  ])(
    "returns the signed app route directly for %s transplant fetches",
    async (origin) => {
      consumeEmbedSessionTicket.mockResolvedValue({
        ownerEmail: "steve@example.com",
        orgId: "builder",
        targetPath: "/inbox",
        scope: "full",
        expiresAt: Date.now() + 60_000,
      });

      const handler = createEmbedStartRouteHandler();

      const res: Response = await handler(
        fakeEvent(
          "GET",
          { ticket: "ticket-123", __an_mcp_chat_bridge: "1" },
          {
            accept: "application/json",
            origin,
            "sec-fetch-dest": "iframe",
            "x-agent-native-embed-transplant": "1",
          },
        ),
      );

      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Type")).toContain("application/json");
      expect(res.headers.get("Access-Control-Allow-Origin")).toBe(origin);
      expect(res.headers.get("Access-Control-Allow-Headers")).toContain(
        "X-Agent-Native-Embed-Transplant",
      );
      await expect(res.json()).resolves.toEqual({
        location:
          "/inbox?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1&agentSidebar=closed",
      });
    },
  );

  it("does not expose a transplant location to a JSON fetch without document context", async () => {
    consumeEmbedSessionTicket.mockResolvedValue({
      ownerEmail: "steve@example.com",
      orgId: "builder",
      targetPath: "/inbox",
      scope: "full",
      expiresAt: Date.now() + 60_000,
    });

    const handler = createEmbedStartRouteHandler();

    const res: Response = await handler(
      fakeEvent(
        "GET",
        { ticket: "ticket-123" },
        {
          accept: "application/json",
          origin: "https://design.agent-native.com",
          "x-agent-native-embed-transplant": "1",
        },
      ),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Content-Type")).not.toContain("application/json");
  });

  it("allows opaque sandboxed MCP app frames to fetch embed start redirects", async () => {
    consumeEmbedSessionTicket.mockResolvedValue({
      ownerEmail: "steve@example.com",
      orgId: "builder",
      targetPath: "/inbox",
      scope: "full",
      expiresAt: Date.now() + 60_000,
    });

    const handler = createEmbedStartRouteHandler();

    const res: Response = await handler(
      fakeEvent("GET", { ticket: "ticket-123" }, { origin: "null" }),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("null");
    expect(res.headers.get("Access-Control-Expose-Headers")).toBe("Location");
    expect(res.headers.get("Access-Control-Allow-Credentials")).toBeNull();
  });

  it("does not expose a transplant location to opaque origins", async () => {
    consumeEmbedSessionTicket.mockResolvedValue({
      ownerEmail: "steve@example.com",
      orgId: "builder",
      targetPath: "/inbox",
      scope: "full",
      expiresAt: Date.now() + 60_000,
    });

    const handler = createEmbedStartRouteHandler();
    const res: Response = await handler(
      fakeEvent(
        "GET",
        { ticket: "ticket-123" },
        {
          accept: "application/json",
          origin: "null",
          "sec-fetch-dest": "iframe",
          "x-agent-native-embed-transplant": "1",
        },
      ),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Content-Type")).not.toContain("application/json");
  });

  it("does not let an unrecognized renewal query bypass transplant checks", async () => {
    consumeEmbedSessionTicket.mockResolvedValue({
      ownerEmail: "steve@example.com",
      orgId: "builder",
      targetPath: "/design/d1",
      scope: "capability:mcp-directory-widget-write:%7B%22version%22%3A1%7D",
      expiresAt: Date.now() + 60_000,
      ticketCreatedAtMs: Date.now(),
      sessionId: "a".repeat(64),
    });

    const handler = createEmbedStartRouteHandler();
    const res: Response = await handler(
      fakeEvent(
        "GET",
        { ticket: "renewal-ticket", __an_embed_renewal: "1" },
        { origin: "null" },
      ),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Content-Type")).not.toContain("application/json");
    expect(res.headers.get("Location")).toContain("/design/d1?");
  });

  it("preserves the MCP chat bridge flag on the signed app route", async () => {
    consumeEmbedSessionTicket.mockResolvedValue({
      ownerEmail: "steve@example.com",
      orgId: "builder",
      targetPath: "/inbox",
      scope: "full",
      expiresAt: Date.now() + 60_000,
    });

    const handler = createEmbedStartRouteHandler();

    const res: Response = await handler(
      fakeEvent("GET", {
        ticket: "ticket-123",
        __an_mcp_chat_bridge: "1",
      }),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      "/inbox?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1&agentSidebar=closed",
    );
  });

  it("does not expose directory widget scope in the embed URL", async () => {
    const scope = createMcpDirectoryWidgetReadCapability({
      appId: "content",
      resourceUri: "ui://content/shell-v69",
      resourceIds: { documentId: "doc-1" },
      actionArguments: { "get-document": { id: "doc-1" } },
    });
    expect(scope).toBeDefined();
    consumeEmbedSessionTicket.mockResolvedValue({
      ownerEmail: "reviewer@example.test",
      orgId: "org-widget",
      targetPath: "/page/doc-1",
      scope,
      expiresAt: Date.now() + 60_000,
      ticketCreatedAtMs: Date.now(),
    });

    const handler = createEmbedStartRouteHandler();
    const res: Response = await handler(
      fakeEvent("GET", { ticket: "directory-ticket" }),
    );

    expect(res.status).toBe(302);
    // The widget flag rides along even when the start URL lacked it: a
    // directory capability only exists for a widget frame.
    expect(res.headers.get("Location")).toBe(
      "/page/doc-1?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1&agentSidebar=closed",
    );
    expect(res.headers.get("Location")).not.toContain("capability");
  });

  it("binds write-widget session revocation to the original ticket timestamp", async () => {
    const ticketCreatedAtMs = Date.now() - 500;
    const scope = createMcpDirectoryWidgetWriteCapability({
      appId: "content",
      resourceUri: "ui://content/shell-v69",
      resourceIds: { documentId: "doc-1" },
      userEmail: "reviewer@example.test",
      expiresAtMs: Date.now() + 60_000,
      readActionArguments: { "get-document": { id: "doc-1" } },
      writeActionArguments: { "update-document": { id: "doc-1" } },
    });
    expect(scope).toBeDefined();
    consumeEmbedSessionTicket.mockResolvedValue({
      ownerEmail: "reviewer@example.test",
      orgId: "org-widget",
      targetPath: "/page/doc-1",
      scope,
      expiresAt: Date.now() + 60_000,
      ticketCreatedAtMs,
      sessionId: "b".repeat(64),
    });

    const handler = createEmbedStartRouteHandler();
    const res: Response = await handler(
      fakeEvent("GET", { ticket: "directory-write-ticket" }),
    );

    expect(res.status).toBe(302);
    expect(signEmbedSessionToken).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerEmail: "reviewer@example.test",
        scope,
        ticketCreatedAtMs,
      }),
    );
  });

  it("strips an untrusted directory widget marker from embed targets", async () => {
    consumeEmbedSessionTicket.mockResolvedValue({
      ownerEmail: "writer@example.test",
      targetPath: "/page/doc-1?__an_mcp_directory_widget=1",
      scope: "full",
      expiresAt: Date.now() + 60_000,
      ticketCreatedAtMs: Date.now(),
    });

    const handler = createEmbedStartRouteHandler();
    const res: Response = await handler(
      fakeEvent("GET", { ticket: "normal-ticket" }),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      "/page/doc-1?embedded=1&__an_embed_token=signed-token&agentSidebar=closed",
    );
  });

  it("routes authenticated root embed targets directly to the app home path", async () => {
    consumeEmbedSessionTicket.mockResolvedValue({
      ownerEmail: "steve@example.com",
      orgId: "builder",
      targetPath: "/?tab=recent#top",
      scope: "full",
      expiresAt: Date.now() + 60_000,
    });

    const handler = createEmbedStartRouteHandler();
    const res: Response = await handler(
      fakeEvent(
        "GET",
        { ticket: "root-ticket", __an_mcp_chat_bridge: "1" },
        {
          origin:
            "https://520ba469ac5783c72c33d79bea940871.claudemcpcontent.com",
          "sec-fetch-dest": "iframe",
          "x-agent-native-embed-transplant": "1",
        },
      ),
    );

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      location:
        "/home?tab=recent&embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1&agentSidebar=closed#top",
    });
  });

  it("routes mounted app root embed targets to the mounted home path", async () => {
    process.env.APP_BASE_PATH = "/design";
    try {
      consumeEmbedSessionTicket.mockResolvedValue({
        ownerEmail: "steve@example.com",
        orgId: "builder",
        targetPath: "/design",
        scope: "full",
        expiresAt: Date.now() + 60_000,
      });

      const handler = createEmbedStartRouteHandler();
      const res: Response = await handler(
        fakeEvent("GET", { ticket: "mounted-root-ticket" }),
      );

      expect(res.status).toBe(302);
      expect(res.headers.get("Location")).toBe(
        "/design/home?embedded=1&__an_embed_token=signed-token&agentSidebar=closed",
      );
    } finally {
      delete process.env.APP_BASE_PATH;
    }
  });
});
