import { createHash } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { connectionClientKey } from "./agent-connected.js";

const trackMock = vi.hoisted(() => vi.fn());
const connectionClaims = new Map<string, Record<string, unknown>>();
vi.mock("../tracking/registry.js", () => ({
  isTrackingSuppressed: () => false,
  track: trackMock,
  listTrackingProviders: () => ["agent-native-analytics"],
}));
vi.mock("../settings/store.js", () => ({
  mutateSetting: async (
    key: string,
    updater: (value: Record<string, unknown> | null) => Record<string, unknown>,
  ) => {
    const next = updater(connectionClaims.get(key) ?? null);
    connectionClaims.set(key, next);
    return next;
  },
}));
beforeEach(() => {
  trackMock.mockClear();
  connectionClaims.clear();
});
const trackedCalls = (matches: (name: string) => boolean) =>
  trackMock.mock.calls.filter(([name]) => matches(String(name)));
const agentConnectedCalls = () =>
  trackedCalls((name) => name === "agent_connected");
const authorizeFunnelCalls = () =>
  trackedCalls((name) => name.startsWith("$mcp_oauth_"));

const ssrfSafeFetchMock = vi.hoisted(() => vi.fn());

vi.mock("../extensions/url-safety.js", () => ({
  ssrfSafeFetch: ssrfSafeFetchMock,
}));

vi.mock("h3", () => ({
  getMethod: (event: any) => event.method ?? "GET",
  getHeader: (event: any, name: string) =>
    event.headers?.[name.toLowerCase()] ?? event.headers?.[name],
  getQuery: (event: any) => event.query ?? {},
  setResponseStatus: (event: any, status: number) => {
    event.status = status;
  },
}));

vi.mock("../server/h3-helpers.js", () => ({
  readBody: vi.fn(async (event: any) => event.body ?? {}),
}));

const getSessionMock = vi.fn();
const getConfiguredLoginHtmlMock = vi.fn(() => ({
  html: "<form>Sign in</form>",
  status: 200,
}));
type HostEvent = { headers?: Record<string, string> };
const isLoopbackRequestMock = vi.fn((event: HostEvent) =>
  /^(localhost|127\.|\[?::1\]?)(:|$)/i.test(event.headers?.host ?? ""),
);
vi.mock("../server/auth.js", () => ({
  getSession: (...a: any[]) => getSessionMock(...a),
  getConfiguredLoginHtml: (...a: any[]) => getConfiguredLoginHtmlMock(...a),
}));
vi.mock("../server/request-origin.js", async (importActual) => ({
  ...(await importActual<typeof import("../server/request-origin.js")>()),
  isSameOriginRequest: () => true,
}));
vi.mock("../server/loopback.js", () => ({
  isLoopbackRequest: (event: HostEvent) => isLoopbackRequestMock(event),
  isPublicDevContainer: () => false,
}));
vi.mock("../server/better-auth-instance.js", () => ({
  getAuthSecret: () => "mcp-oauth-test-secret",
}));

const getOrgDomainMock = vi.fn(async () => "builder.io");
const getActiveOrgSettingMock = vi.fn(
  async (): Promise<{ orgId: string | null } | null> => ({ orgId: "org_123" }),
);
const getOrgContextMock = vi.fn(
  async (): Promise<{ orgId: string | null }> => ({ orgId: null }),
);
const listOrgMembershipsForEventMock = vi.fn(async () => [
  {
    orgId: "org_123",
    orgName: "Builder",
    allowedDomain: "builder.io",
    role: "owner",
    identityAuthority: null,
    identityId: null,
  },
]);
vi.mock("../org/context.js", () => ({
  getOrgContext: (...args: any[]) => getOrgContextMock(...args),
  getOrgDomain: (...args: any[]) => getOrgDomainMock(...args),
  listOrgMembershipsForEvent: (...args: any[]) =>
    listOrgMembershipsForEventMock(...args),
  getActiveOrgSettingForEvent: (...args: any[]) =>
    getActiveOrgSettingMock(...args),
}));

const checkCredentialOrgMembershipMock = vi.fn(async () => "member");
vi.mock("./credential-membership.js", () => ({
  checkCredentialOrgMembership: (...args: any[]) =>
    checkCredentialOrgMembershipMock(...args),
}));

const clients = new Map<string, any>();
const codes = new Map<string, any>();
const refreshRows = new Map<string, any>();
const issuanceTx = { execute: vi.fn() };
let counter = 0;

vi.mock("./credential-issuance.js", () => {
  class McpCredentialIssuanceError extends Error {
    constructor(readonly reason: "not-member" | "unavailable") {
      super(reason);
    }
  }
  return {
    McpCredentialIssuanceError,
    withMcpCredentialIssuance: vi.fn(async (input, run) => {
      if (input.orgId) {
        const membership = await checkCredentialOrgMembershipMock({
          orgId: input.orgId,
          email: input.email,
          requestOrigin: input.requestOrigin,
        });
        if (membership !== "member")
          throw new McpCredentialIssuanceError(
            membership as "not-member" | "unavailable",
          );
      }
      const codeSnapshot = new Map(
        [...codes].map(([key, row]) => [key, { ...row }]),
      );
      const refreshSnapshot = new Map(
        [...refreshRows].map(([key, row]) => [key, { ...row }]),
      );
      try {
        return await run(issuanceTx);
      } catch (error) {
        codes.clear();
        refreshRows.clear();
        for (const [key, row] of codeSnapshot) codes.set(key, row);
        for (const [key, row] of refreshSnapshot) refreshRows.set(key, row);
        throw error;
      }
    }),
  };
});

vi.mock("./oauth-store.js", () => ({
  ensureOAuthTables: vi.fn(async () => {}),
  MCP_OAUTH_ACCESS_TOKEN_TTL: "30d",
  MCP_OAUTH_ACCESS_TOKEN_TTL_SECONDS: 30 * 86400,
  MCP_OAUTH_CODE_TTL_MS: 600_000,
  generateOpaqueToken: vi.fn(() => `opaque-${++counter}`),
  registerOAuthClient: vi.fn(async (params: any) => {
    const row = {
      clientId: `client-${++counter}`,
      clientName: params.clientName ?? null,
      redirectUris: params.redirectUris,
      grantTypes: params.grantTypes ?? ["authorization_code", "refresh_token"],
      responseTypes: params.responseTypes ?? ["code"],
      tokenEndpointAuthMethod: params.tokenEndpointAuthMethod ?? "none",
      applicationType: params.applicationType,
      createdAt: 1_700_000_000_000,
    };
    clients.set(row.clientId, row);
    return row;
  }),
  getOAuthClient: vi.fn(
    async (clientId: string) => clients.get(clientId) ?? null,
  ),
  createOAuthCode: vi.fn(async (params: any) => {
    const row = {
      code: `code-${++counter}`,
      ...params,
      issuedForEmail: params.ownerEmail,
      grantCreatedAtMs: params.grantCreatedAtMs,
      expiresAt: Date.now() + 600_000,
      consumedAt: null,
    };
    codes.set(row.code, row);
    return row;
  }),
  getOAuthCode: vi.fn(async (code: string) => {
    const row = codes.get(code);
    if (
      !row ||
      !row.issuedForEmail?.trim() ||
      row.issuedForEmail !== row.ownerEmail ||
      row.consumedAt ||
      row.expiresAt < Date.now()
    )
      return null;
    return { ...row };
  }),
  consumeOAuthCode: vi.fn(async (code: string, expectedOwnerEmail?: string) => {
    const row = codes.get(code);
    if (
      !row ||
      !row.issuedForEmail?.trim() ||
      row.issuedForEmail !== row.ownerEmail ||
      (expectedOwnerEmail !== undefined &&
        row.ownerEmail !== expectedOwnerEmail) ||
      row.consumedAt ||
      row.expiresAt < Date.now()
    )
      return null;
    row.consumedAt = Date.now();
    return { ...row };
  }),
  createOAuthRefreshToken: vi.fn(async (params: any) => {
    refreshRows.set(params.refreshToken, {
      id: `refresh-${++counter}`,
      tokenHash: params.refreshToken,
      ...params,
      issuedForEmail: params.ownerEmail,
      createdAt: Date.now(),
      expiresAt: null,
      revokedAt: null,
    });
  }),
  getOAuthRefreshToken: vi.fn(async (refreshToken: string) => {
    const row = refreshRows.get(refreshToken);
    if (
      !row ||
      !row.issuedForEmail?.trim() ||
      row.issuedForEmail !== row.ownerEmail ||
      row.revokedAt ||
      (row.expiresAt !== null && row.expiresAt < Date.now())
    )
      return null;
    return { ...row };
  }),
  touchOAuthRefreshToken: vi.fn(
    async (refreshToken: string, expectedOwnerEmail: string) => {
      const row = refreshRows.get(refreshToken);
      if (
        row &&
        row.issuedForEmail?.trim() &&
        row.issuedForEmail === expectedOwnerEmail &&
        row.ownerEmail === expectedOwnerEmail &&
        !row.revokedAt &&
        (row.expiresAt === null || row.expiresAt >= Date.now())
      ) {
        const now = Date.now();
        row.lastUsedAt = now;
        row.expiresAt = null;
        return "renewed";
      }
      return "invalid";
    },
  ),
  revokeOAuthRefreshToken: vi.fn(
    async (refreshToken: string, expectedOwnerEmail?: string) => {
      const row = refreshRows.get(refreshToken);
      if (
        row &&
        !row.revokedAt &&
        (expectedOwnerEmail === undefined ||
          (row.ownerEmail === expectedOwnerEmail &&
            row.issuedForEmail === expectedOwnerEmail))
      )
        row.revokedAt = Date.now();
    },
  ),
  rotateOAuthRefreshToken: vi.fn(
    async ({ oldRefreshToken, newRefreshToken }) => {
      const old = refreshRows.get(oldRefreshToken);
      if (
        !old ||
        !old.issuedForEmail?.trim() ||
        old.issuedForEmail !== old.ownerEmail ||
        old.revokedAt
      )
        return null;
      old.revokedAt = Date.now();
      const next = { ...old, tokenHash: newRefreshToken, revokedAt: null };
      refreshRows.set(newRefreshToken, next);
      return next;
    },
  ),
}));

const {
  buildMcpOAuthChallenge,
  handleMcpOAuth,
  handleMcpOAuthAuthorizationServerMetadata,
  handleMcpOAuthProtectedResourceMetadata,
  getMcpOAuthAudiences,
} = await import("./oauth-route.js");
const {
  MCP_DIRECTORY_ROUTE_PREFIX,
  MCP_LEGACY_ROUTE_PREFIX,
  MCP_PUBLIC_ROUTE_PREFIX,
} = await import("./route-paths.js");
const { verifyMcpOAuthAccessToken } = await import("./oauth-token.js");

function event(
  opts: {
    method?: string;
    headers?: Record<string, string>;
    query?: Record<string, string>;
    body?: Record<string, string> | string;
    pathname?: string;
  } = {},
) {
  return {
    method: opts.method ?? "GET",
    headers: {
      host: "mail.agent-native.com",
      "x-forwarded-proto": "https",
      ...(opts.headers ?? {}),
    },
    query: opts.query ?? {},
    body: opts.body ?? {},
    url: { pathname: opts.pathname ?? "" },
  } as any;
}

function challenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

async function openConsent(): Promise<string> {
  const client = await (
    await handleMcpOAuth(
      event({
        method: "POST",
        body: { redirect_uris: ["http://localhost:5555/callback"] } as any,
      }),
      "/register",
    )
  ).json();
  const consent = await handleMcpOAuth(
    event({
      query: {
        response_type: "code",
        client_id: client.client_id,
        redirect_uri: "http://localhost:5555/callback",
        resource: "https://mail.agent-native.com/mcp",
        code_challenge: challenge("v".repeat(50)),
        code_challenge_method: "S256",
      },
    }),
    "/authorize",
  );
  return consent.text();
}

describe("MCP OAuth route", () => {
  beforeEach(() => {
    clients.clear();
    codes.clear();
    refreshRows.clear();
    counter = 0;
    vi.clearAllMocks();
    ssrfSafeFetchMock.mockReset();
    process.env.A2A_SECRET = "test-oauth-secret";
    delete process.env.APP_BASE_PATH;
    delete process.env.APP_URL;
    delete process.env.VITE_APP_URL;
    delete process.env.BETTER_AUTH_URL;
    delete process.env.VITE_BETTER_AUTH_URL;
    delete process.env.WORKSPACE_OAUTH_ORIGIN;
    delete process.env.VITE_WORKSPACE_OAUTH_ORIGIN;
    getSessionMock.mockResolvedValue({
      email: "steve@example.com",
      orgId: "org_123",
    });
    listOrgMembershipsForEventMock.mockResolvedValue([
      {
        orgId: "org_123",
        orgName: "Builder",
        allowedDomain: "builder.io",
        role: "owner",
        identityAuthority: null,
        identityId: null,
      },
    ]);
  });

  it("records one OAuth connection across registration, reconnect, code replay and token refresh", async () => {
    const verifier = "v".repeat(50);
    const connect = async () => {
      const client = await (
        await handleMcpOAuth(
          event({
            method: "POST",
            body: {
              client_name: "Claude",
              redirect_uris: ["http://localhost:5555/callback"],
            } as any,
          }),
          "/register",
        )
      ).json();
      const params = {
        response_type: "code",
        client_id: client.client_id,
        redirect_uri: "http://localhost:5555/callback",
        resource: "https://mail.agent-native.com/mcp",
        code_challenge: challenge(verifier),
        code_challenge_method: "S256",
      };
      const consent = await handleMcpOAuth(
        event({ query: params, headers: { "x-country": "US" } }),
        "/authorize",
      );
      const consentToken = (await consent.text()).match(
        /name="consent_token" value="([^"]+)"/,
      )![1];
      const approved = await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            ...params,
            decision: "approve",
            consent_token: consentToken,
          },
        }),
        "/authorize",
      );
      const code = new URL(approved.headers.get("location")!).searchParams.get(
        "code",
      )!;
      const body = {
        grant_type: "authorization_code",
        client_id: client.client_id,
        redirect_uri: params.redirect_uri,
        code,
        code_verifier: verifier,
      };
      const token = await handleMcpOAuth(
        event({ method: "POST", body }),
        "/token",
        { appId: "agent-native-plan" },
      );
      expect(token.status).toBe(200);
      const replay = await handleMcpOAuth(
        event({ method: "POST", body }),
        "/token",
      );
      expect(replay.status).toBe(400);
      const tokens = await token.json();
      for (let i = 0; i < 2; i++) {
        const refreshed = await handleMcpOAuth(
          event({
            method: "POST",
            body: {
              grant_type: "refresh_token",
              client_id: client.client_id,
              refresh_token: tokens.refresh_token,
            },
          }),
          "/token",
        );
        expect(refreshed.status).toBe(200);
      }
    };
    await connect();
    await connect();
    expect(agentConnectedCalls()).toEqual([
      [
        "agent_connected",
        {
          email: "steve@example.com",
          app: "plan",
          client: "claude",
          connection_method: "oauth",
        },
        { userId: "steve@example.com" },
      ],
    ]);
    // The funnel events share the client key agent_connected reports.
    expect(
      new Set(authorizeFunnelCalls().map(([, props]) => props.$mcp_client_key)),
    ).toEqual(new Set(["claude"]));
  });

  describe("AUTH_DISABLED identity", () => {
    const verifier = "d".repeat(50);
    const LOCAL = { host: "localhost:3000" };

    async function authorizeParams(headers: Record<string, string> = {}) {
      const client = await (
        await handleMcpOAuth(
          event({
            method: "POST",
            headers,
            body: {
              redirect_uris: ["http://localhost:5555/callback"],
            } as unknown as Record<string, string>,
          }),
          "/register",
        )
      ).json();
      return {
        response_type: "code",
        client_id: client.client_id,
        redirect_uri: "http://localhost:5555/callback",
        resource: getMcpOAuthAudiences(event({ headers }))[0],
        code_challenge: challenge(verifier),
        code_challenge_method: "S256",
      };
    }

    async function connectOnLoopback() {
      const params = await authorizeParams(LOCAL);
      const consent = await handleMcpOAuth(
        event({ query: params, headers: LOCAL }),
        "/authorize",
      );
      expect(consent.status).toBe(200);
      const consentToken =
        /name="consent_token" value="([^"]+)"/.exec(
          await consent.text(),
        )?.[1] ?? "";
      expect(consentToken).not.toBe("");
      const approved = await handleMcpOAuth(
        event({
          method: "POST",
          headers: LOCAL,
          body: { ...params, decision: "approve", consent_token: consentToken },
        }),
        "/authorize",
      );
      const location = approved.headers.get("location") ?? "";
      expect(location).not.toBe("");
      const code = new URL(location).searchParams.get("code") ?? "";
      expect(code).not.toBe("");
      return { params, code };
    }

    beforeEach(() => {
      getSessionMock.mockResolvedValue({ email: "dev@local.test" });
    });

    it("refuses consent and approval off loopback", async () => {
      const params = await authorizeParams();
      const consent = await handleMcpOAuth(
        event({ query: params }),
        "/authorize",
      );
      expect(consent.status).toBe(403);
      expect(await consent.json()).toMatchObject({
        error: "access_denied",
        error_description: expect.stringMatching(/local development identity/),
      });

      const approve = await handleMcpOAuth(
        event({
          method: "POST",
          body: { ...params, decision: "approve", consent_token: "forged" },
        }),
        "/authorize",
      );
      expect(approve.status).toBe(403);
      expect(codes.size).toBe(0);
    });

    it("still completes consent and token exchange on loopback", async () => {
      const { params, code } = await connectOnLoopback();
      const token = await handleMcpOAuth(
        event({
          method: "POST",
          headers: LOCAL,
          body: {
            grant_type: "authorization_code",
            client_id: params.client_id,
            redirect_uri: params.redirect_uri,
            code,
            code_verifier: verifier,
          },
        }),
        "/token",
      );
      expect(token.status).toBe(200);
      const refreshed = await handleMcpOAuth(
        event({
          method: "POST",
          headers: LOCAL,
          body: {
            grant_type: "refresh_token",
            client_id: params.client_id,
            refresh_token: (await token.json()).refresh_token,
          },
        }),
        "/token",
      );
      expect(refreshed.status).toBe(200);
    });

    it("refuses to exchange or refresh a dev identity grant off loopback", async () => {
      const { params, code } = await connectOnLoopback();
      const codeBody = {
        grant_type: "authorization_code",
        client_id: params.client_id,
        redirect_uri: params.redirect_uri,
        code,
        code_verifier: verifier,
      };
      const hostedExchange = await handleMcpOAuth(
        event({ method: "POST", body: codeBody }),
        "/token",
      );
      expect(hostedExchange.status).toBe(400);
      expect(await hostedExchange.json()).toMatchObject({
        error: "invalid_grant",
      });

      const token = await handleMcpOAuth(
        event({ method: "POST", headers: LOCAL, body: codeBody }),
        "/token",
      );
      expect(token.status).toBe(200);
      const hostedRefresh = await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            grant_type: "refresh_token",
            client_id: params.client_id,
            refresh_token: (await token.json()).refresh_token,
          },
        }),
        "/token",
      );
      expect(hostedRefresh.status).toBe(400);
      expect(await hostedRefresh.json()).toMatchObject({
        error: "invalid_grant",
      });
    });
  });

  it("counts token-endpoint refusals by reason and client kind without the token", async () => {
    const response = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          grant_type: "refresh_token",
          client_id: "https://client.example.com/metadata.json",
          refresh_token: "secret-refresh-token-value",
        },
      }),
      "/token",
    );
    expect(response.status).toBe(400);
    const calls = trackedCalls((name) => name === "$mcp_token_grant");
    expect(calls).toHaveLength(1);
    expect(calls[0][1]).toMatchObject({
      $mcp_oauth_grant_type: "refresh_token",
      $mcp_oauth_outcome: "invalid_grant",
      $mcp_oauth_reason: "unknown_or_revoked_refresh_token",
      $mcp_client_kind: "cimd",
    });
    expect(JSON.stringify(trackMock.mock.calls)).not.toContain(
      "secret-refresh-token-value",
    );
  });

  it("does not record OAuth consent, invalid grants or failed issuance", async () => {
    await openConsent();
    expect(agentConnectedCalls()).toEqual([]);
    const response = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          grant_type: "authorization_code",
          client_id: "missing",
          redirect_uri: "http://localhost:5555/callback",
          code: "missing",
          code_verifier: "v".repeat(50),
        },
      }),
      "/token",
    );
    expect(response.status).toBe(400);
    expect(agentConnectedCalls()).toEqual([]);
  });

  it("serves protected-resource and authorization-server metadata", async () => {
    const protectedRes = handleMcpOAuthProtectedResourceMetadata(event());
    expect(protectedRes.status).toBe(200);
    await expect(protectedRes.json()).resolves.toMatchObject({
      resource: "https://mail.agent-native.com/mcp",
      authorization_servers: ["https://mail.agent-native.com"],
      scopes_supported: ["mcp:read", "mcp:write", "mcp:apps"],
    });
    expect(buildMcpOAuthChallenge(event())).toContain(
      'scope="mcp:read mcp:write mcp:apps"',
    );
    expect(buildMcpOAuthChallenge(event())).not.toContain("offline_access");

    const authRes = handleMcpOAuthAuthorizationServerMetadata(event());
    await expect(authRes.json()).resolves.toMatchObject({
      issuer: "https://mail.agent-native.com",
      authorization_endpoint:
        "https://mail.agent-native.com/mcp/oauth/authorize",
      token_endpoint: "https://mail.agent-native.com/mcp/oauth/token",
      registration_endpoint: "https://mail.agent-native.com/mcp/oauth/register",
      scopes_supported: expect.arrayContaining(["offline_access"]),
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      authorization_response_iss_parameter_supported: true,
      client_id_metadata_document_supported: true,
    });
  });

  it("names the resource on the MCP server's base path when both variables are set", async () => {
    vi.stubEnv("VITE_APP_BASE_PATH", "/dispatch");
    vi.stubEnv("APP_BASE_PATH", "/legacy");
    try {
      const protectedRes = handleMcpOAuthProtectedResourceMetadata(event());
      await expect(protectedRes.json()).resolves.toMatchObject({
        resource: "https://mail.agent-native.com/dispatch/mcp",
      });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("answers the RFC 9728 path-inserted URL of a mounted app's resource", async () => {
    vi.stubEnv("VITE_APP_BASE_PATH", "/dispatch");
    try {
      const pathForm = handleMcpOAuthProtectedResourceMetadata(
        event({
          pathname: "/.well-known/oauth-protected-resource/dispatch/mcp",
        }),
      );
      expect(pathForm.status).toBe(200);
      await expect(pathForm.json()).resolves.toMatchObject({
        resource: "https://mail.agent-native.com/dispatch/mcp",
        authorization_servers: ["https://mail.agent-native.com/dispatch"],
      });
      const otherApp = handleMcpOAuthProtectedResourceMetadata(
        event({ pathname: "/.well-known/oauth-protected-resource/mail/mcp" }),
      );
      expect(otherApp.status).toBe(404);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("prefers configured public URL over forwarded request headers for OAuth resource", async () => {
    process.env.APP_URL = "https://plan.agent-native.com";
    const protectedRes = handleMcpOAuthProtectedResourceMetadata(
      event({
        headers: {
          host: "internal.netlify.local",
          "x-forwarded-host": "preview-random.netlify.app",
          "x-forwarded-proto": "http",
        },
      }),
    );
    await expect(protectedRes.json()).resolves.toMatchObject({
      resource: "https://plan.agent-native.com/mcp",
      authorization_servers: ["https://plan.agent-native.com"],
    });

    const authRes = handleMcpOAuthAuthorizationServerMetadata(
      event({
        headers: {
          host: "internal.netlify.local",
          "x-forwarded-host": "preview-random.netlify.app",
          "x-forwarded-proto": "http",
        },
      }),
    );
    await expect(authRes.json()).resolves.toMatchObject({
      issuer: "https://plan.agent-native.com",
      token_endpoint: "https://plan.agent-native.com/mcp/oauth/token",
    });
  });

  it("publishes /mcp while accepting legacy OAuth resource audiences", () => {
    expect(getMcpOAuthAudiences(event())).toEqual([
      "https://mail.agent-native.com/mcp",
      "https://mail.agent-native.com/_agent-native/mcp",
    ]);
  });

  it("preserves the legacy resource identity during OAuth discovery", async () => {
    const protectedRes = handleMcpOAuthProtectedResourceMetadata(
      event({ query: { resource: MCP_LEGACY_ROUTE_PREFIX } }),
    );
    await expect(protectedRes.json()).resolves.toMatchObject({
      resource: `https://mail.agent-native.com${MCP_LEGACY_ROUTE_PREFIX}`,
      authorization_servers: ["https://mail.agent-native.com"],
    });
    expect(buildMcpOAuthChallenge(event(), MCP_LEGACY_ROUTE_PREFIX)).toContain(
      `resource_metadata="https://mail.agent-native.com/.well-known/oauth-protected-resource?resource=%2F_agent-native%2Fmcp"`,
    );
  });

  it("keeps the directory OAuth resource separate from the existing MCP route", async () => {
    expect(getMcpOAuthAudiences(event(), MCP_DIRECTORY_ROUTE_PREFIX)).toEqual([
      `https://mail.agent-native.com${MCP_DIRECTORY_ROUTE_PREFIX}`,
    ]);

    const protectedRes = handleMcpOAuthProtectedResourceMetadata(
      event({ query: { resource: MCP_DIRECTORY_ROUTE_PREFIX } }),
    );
    await expect(protectedRes.json()).resolves.toMatchObject({
      resource: `https://mail.agent-native.com${MCP_DIRECTORY_ROUTE_PREFIX}`,
      authorization_servers: ["https://mail.agent-native.com"],
    });
    expect(
      buildMcpOAuthChallenge(event(), MCP_DIRECTORY_ROUTE_PREFIX),
    ).toContain(
      `resource_metadata="https://mail.agent-native.com/.well-known/oauth-protected-resource?resource=${encodeURIComponent(MCP_DIRECTORY_ROUTE_PREFIX)}"`,
    );
    expect(getMcpOAuthAudiences(event())).toEqual([
      "https://mail.agent-native.com/mcp",
      "https://mail.agent-native.com/_agent-native/mcp",
    ]);

    const pathForm = handleMcpOAuthProtectedResourceMetadata(
      event({
        pathname: "/.well-known/oauth-protected-resource/mcp/directory",
      }),
    );
    await expect(pathForm.json()).resolves.toMatchObject({
      resource: "https://mail.agent-native.com/mcp/directory",
    });
    const mountedSuffix = handleMcpOAuthProtectedResourceMetadata(
      event({ pathname: MCP_DIRECTORY_ROUTE_PREFIX }),
    );
    await expect(mountedSuffix.json()).resolves.toMatchObject({
      resource: "https://mail.agent-native.com/mcp/directory",
    });
    const mismatchedPathForm = handleMcpOAuthProtectedResourceMetadata(
      event({
        pathname: "/mcp/directory",
        query: { resource: MCP_PUBLIC_ROUTE_PREFIX },
      }),
    );
    expect(mismatchedPathForm.status).toBe(404);
  });

  it("registers public OAuth clients with safe redirect URIs", async () => {
    const res = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          client_name: "Claude Code",
          redirect_uris: ["http://localhost:54545/callback"],
          token_endpoint_auth_method: "none",
        } as any,
      }),
      "/register",
    );
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toMatchObject({
      client_name: "Claude Code",
      redirect_uris: ["http://localhost:54545/callback"],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      application_type: "native",
    });
  });

  it("round-trips explicit OAuth application_type metadata", async () => {
    const response = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          application_type: "web",
          redirect_uris: ["https://client.example.com/callback"],
        } as any,
      }),
      "/register",
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      application_type: "web",
      redirect_uris: ["https://client.example.com/callback"],
    });
  });

  it("rejects unknown OAuth application_type metadata", async () => {
    const response = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          application_type: "desktop",
          redirect_uris: ["http://localhost:54545/callback"],
        } as any,
      }),
      "/register",
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_client_metadata",
    });
  });

  it("authorizes a Client ID Metadata Document client", async () => {
    const clientId = "https://claude.example.com/oauth/client.json";
    const redirectUri = "http://localhost:5555/callback";
    ssrfSafeFetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          client_id: clientId,
          client_name: "Claude",
          redirect_uris: [redirectUri],
          grant_types: [
            "authorization_code",
            "refresh_token",
            "urn:ietf:params:oauth:grant-type:jwt-bearer",
          ],
          response_types: ["code"],
          token_endpoint_auth_method: "none",
          application_type: "native",
        }),
        {
          headers: {
            "content-type": "application/json",
            "cache-control": "max-age=60",
          },
        },
      ),
    );
    const verifier = "v".repeat(50);
    const consent = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: clientId,
          redirect_uri: redirectUri,
          resource: "https://mail.agent-native.com/mcp",
          scope: "mcp:read",
          state: "state-cimd",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
      { appName: "Mail" },
    );

    expect(consent.status).toBe(200);
    const consentHtml = await consent.text();
    expect(consentHtml).toContain("Authorize Claude");
    const consentToken =
      consentHtml.match(/name="consent_token" value="([^"]+)"/)?.[1] ?? "";
    const authorize = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          decision: "approve",
          response_type: "code",
          client_id: clientId,
          redirect_uri: redirectUri,
          resource: "https://mail.agent-native.com/mcp",
          scope: "mcp:read",
          state: "state-cimd",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
          consent_token: consentToken,
        },
      }),
      "/authorize",
      { appName: "Mail" },
    );

    expect(authorize.status).toBe(302);
    expect(
      new URL(authorize.headers.get("location")!).searchParams.get("code"),
    ).toBeTruthy();
    expect(ssrfSafeFetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects a Client ID Metadata Document redirect mismatch", async () => {
    const clientId = "https://cursor.example.com/oauth/client.json";
    ssrfSafeFetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          client_id: clientId,
          client_name: "Cursor",
          redirect_uris: ["http://localhost:5555/expected"],
          token_endpoint_auth_method: "none",
        }),
        {
          headers: {
            "content-type": "application/json",
            "cache-control": "no-store",
          },
        },
      ),
    );

    const response = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: clientId,
          redirect_uri: "http://localhost:5555/different",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge("v".repeat(50)),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_client",
    });
  });

  it("authorizes a Client ID Metadata Document client on an ephemeral loopback port", async () => {
    const clientId = "https://claude.example.com/oauth/client.json";
    ssrfSafeFetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          client_id: clientId,
          client_name: "Claude",
          redirect_uris: [
            "http://localhost/callback",
            "http://127.0.0.1/callback",
          ],
          grant_types: ["authorization_code", "refresh_token"],
          response_types: ["code"],
          token_endpoint_auth_method: "none",
          application_type: "native",
        }),
        {
          headers: {
            "content-type": "application/json",
            "cache-control": "max-age=60",
          },
        },
      ),
    );

    const response = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: clientId,
          redirect_uri: "http://localhost:54263/callback",
          resource: "https://mail.agent-native.com/mcp",
          scope: "mcp:read",
          state: "state-loopback-port",
          code_challenge: challenge("v".repeat(50)),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
      { appName: "Mail" },
    );

    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toContain("Authorize Claude");
  });

  it("rejects an ephemeral loopback port for a registered web client", async () => {
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            application_type: "web",
            redirect_uris: ["http://localhost/callback"],
          } as any,
        }),
        "/register",
      )
    ).json();

    const response = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:54263/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge("v".repeat(50)),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_client",
    });
  });

  it.each([
    "http://localhost:54263/callback#fragment",
    "http://user@localhost:54263/callback",
  ])(
    "rejects a loopback redirect with disallowed URL components: %s",
    async (redirectUri) => {
      const clientId = "https://claude.example.com/oauth/client.json";
      ssrfSafeFetchMock.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            client_id: clientId,
            client_name: "Claude",
            redirect_uris: ["http://localhost/callback"],
            grant_types: ["authorization_code", "refresh_token"],
            response_types: ["code"],
            token_endpoint_auth_method: "none",
            application_type: "native",
          }),
          {
            headers: {
              "content-type": "application/json",
              "cache-control": "no-store",
            },
          },
        ),
      );

      const response = await handleMcpOAuth(
        event({
          query: {
            response_type: "code",
            client_id: clientId,
            redirect_uri: redirectUri,
            resource: "https://mail.agent-native.com/mcp",
            code_challenge: challenge("v".repeat(50)),
            code_challenge_method: "S256",
          },
        }),
        "/authorize",
      );

      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({
        error: "invalid_client",
      });
    },
  );

  it("rejects a non-loopback redirect that only differs by port", async () => {
    const clientId = "https://cursor.example.com/oauth/client.json";
    ssrfSafeFetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          client_id: clientId,
          client_name: "Cursor",
          redirect_uris: ["https://cursor.example.com/callback"],
          token_endpoint_auth_method: "none",
        }),
        {
          headers: {
            "content-type": "application/json",
            "cache-control": "no-store",
          },
        },
      ),
    );

    const response = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: clientId,
          redirect_uri: "https://cursor.example.com:8443/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge("v".repeat(50)),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_client",
    });
  });

  it("never falls back to DCR for a malformed URL client_id", async () => {
    const malformedUrlClientId = "http://client.example.com/oauth/client.json";
    clients.set(malformedUrlClientId, {
      clientId: malformedUrlClientId,
      clientName: "Unsafe fallback",
      redirectUris: ["http://localhost:5555/callback"],
    });

    const response = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: malformedUrlClientId,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge("v".repeat(50)),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_client",
    });
    expect(ssrfSafeFetchMock).not.toHaveBeenCalled();
  });

  it("allows IPv6 loopback redirect URIs during registration", async () => {
    const res = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          client_name: "IPv6 local client",
          redirect_uris: ["http://[::1]:54545/callback"],
          token_endpoint_auth_method: "none",
        } as any,
      }),
      "/register",
    );
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toMatchObject({
      redirect_uris: ["http://[::1]:54545/callback"],
    });
  });

  it("allows private-use IDE scheme redirect URIs during registration", async () => {
    const res = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          client_name: "Cursor",
          redirect_uris: [
            "cursor://anysphere.cursor-retrieval/mcp/oauth/callback",
          ],
          token_endpoint_auth_method: "none",
        } as any,
      }),
      "/register",
    );
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toMatchObject({
      redirect_uris: ["cursor://anysphere.cursor-retrieval/mcp/oauth/callback"],
    });
  });

  it("rejects script- and file-capable redirect schemes during registration", async () => {
    for (const uri of [
      "javascript:alert(1)",
      "data:text/html,evil",
      "file:///etc/passwd",
      "http://evil.example.com/callback",
    ]) {
      const res = await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            client_name: "Bad client",
            redirect_uris: [uri],
            token_endpoint_auth_method: "none",
          } as any,
        }),
        "/register",
      );
      expect(res.status).toBe(400);
      await expect(res.json()).resolves.toMatchObject({
        error: "invalid_client_metadata",
      });
    }
  });

  it("serves login HTML when authorize is opened without a browser session", async () => {
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            redirect_uris: ["http://localhost:5555/callback"],
          } as any,
        }),
        "/register",
      )
    ).json();
    getSessionMock.mockResolvedValueOnce(null);
    const res = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge("v".repeat(50)),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
      { appName: "Mail" },
    );
    expect(res.status).toBe(200);
    await expect(res.text()).resolves.toContain("Sign in");
  });

  describe("authorize funnel events", () => {
    const chatgptRedirect = "https://chatgpt.com/connector/oauth/abc123";
    const verifier = "v".repeat(50);

    async function openAuthorize(
      query: Record<string, string> = {},
      resource = "https://mail.agent-native.com/mcp/directory",
      connector = { name: "ChatGPT", redirect: chatgptRedirect },
      headers: Record<string, string> = { "x-country": "US" },
    ) {
      const client = await (
        await handleMcpOAuth(
          event({
            method: "POST",
            body: {
              client_name: connector.name,
              redirect_uris: [connector.redirect],
            } as any,
          }),
          "/register",
        )
      ).json();
      const params = {
        response_type: "code",
        client_id: client.client_id,
        redirect_uri: connector.redirect,
        resource,
        code_challenge: challenge(verifier),
        code_challenge_method: "S256",
        state: "secret-state",
        ...query,
      };
      const response = await handleMcpOAuth(
        event({ query: params, headers }),
        "/authorize",
        { appId: "agent-native-mail", appName: "Mail" },
      );
      return { response, params };
    }

    it("counts a signed-out open as an open and a login wall, tagged by client and route", async () => {
      getSessionMock.mockResolvedValueOnce(null);
      const { response } = await openAuthorize();

      expect(response.status).toBe(200);
      const tags = {
        $mcp_oauth_route: "directory",
        $mcp_app_id: "mail",
        $mcp_server_name: "Mail",
        $mcp_client_name: "ChatGPT",
        $mcp_client_key: connectionClientKey("ChatGPT"),
        $mcp_redirect_host: "chatgpt.com",
        $mcp_vendor_client: "openai",
        $mcp_vendor_source: "redirect_host",
      };
      expect(authorizeFunnelCalls()).toEqual([
        [
          "$mcp_oauth_authorize_opened",
          expect.objectContaining({ ...tags, $mcp_oauth_signed_in: false }),
          expect.objectContaining({
            anonymousId: expect.stringMatching(/^mcp_/),
            sessionId: expect.stringMatching(/^mcp_/),
          }),
        ],
        [
          "$mcp_oauth_login_wall_shown",
          expect.objectContaining(tags),
          expect.objectContaining({
            anonymousId: expect.stringMatching(/^mcp_/),
            sessionId: expect.stringMatching(/^mcp_/),
          }),
        ],
      ]);

      const openSource = authorizeFunnelCalls()[0][2] as {
        anonymousId: string;
        sessionId: string;
      };
      const wallSource = authorizeFunnelCalls()[1][2];
      expect(wallSource).toEqual(openSource);
      const cookies = response.headers.get("set-cookie") ?? "";
      expect(cookies).toContain("an_aid=");
      expect(cookies).toContain("an_sid=");
      expect(cookies).toContain("an_mcp_signup=");
      expect(cookies).toContain("HttpOnly");
      const mcpToken = cookies.match(/(?:^|,\s*)an_mcp_signup=([^;,]+)/)?.[1];
      const { decodeMcpSignupAttribution } =
        await import("../server/mcp-signup-attribution.js");
      expect(
        decodeMcpSignupAttribution(mcpToken, "mcp-oauth-test-secret"),
      ).toMatchObject({
        signupOrigin: "mcp_oauth",
        vendorHint: "openai",
        anonymousId: openSource.anonymousId,
        sessionId: openSource.sessionId,
        firstTouchPathAllowed: true,
      });
    });

    it("expires analytics identifiers without performance consent", async () => {
      getSessionMock.mockResolvedValueOnce(null);
      const { response } = await openAuthorize({}, undefined, undefined, {
        cookie: "an_consent=1.p0.t1; an_sid=old-session; an_aid=old-anonymous",
      });

      expect(response.status).toBe(200);
      expect(authorizeFunnelCalls()).toEqual([]);
      const cookies = response.headers.get("set-cookie") ?? "";
      expect(cookies).not.toContain("an_aid=mcp_");
      expect(cookies).toContain("an_aid=; path=/; max-age=0");
      expect(cookies).toContain("an_sid=; path=/; max-age=0");
      expect(cookies).not.toContain("an_sid=mcp_");
      const mcpToken = cookies.match(/(?:^|,\s*)an_mcp_signup=([^;,]+)/)?.[1];
      const { decodeMcpSignupAttribution } =
        await import("../server/mcp-signup-attribution.js");
      expect(
        decodeMcpSignupAttribution(mcpToken, "mcp-oauth-test-secret"),
      ).toMatchObject({ signupOrigin: "mcp_oauth", vendorHint: "openai" });
    });

    it("fails closed for analytics and attribution when the country is unknown", async () => {
      getSessionMock.mockResolvedValueOnce(null);
      const { response } = await openAuthorize({}, undefined, undefined, {});

      expect(response.status).toBe(200);
      expect(authorizeFunnelCalls()).toEqual([]);
      const cookies = response.headers.get("set-cookie") ?? "";
      expect(cookies).not.toContain("an_aid=mcp_");
      expect(cookies).not.toContain("an_sid=mcp_");
      const mcpToken = cookies.match(/(?:^|,\s*)an_mcp_signup=([^;,]+)/)?.[1];
      const { decodeMcpSignupAttribution } =
        await import("../server/mcp-signup-attribution.js");
      expect(
        decodeMcpSignupAttribution(mcpToken, "mcp-oauth-test-secret"),
      ).toMatchObject({
        signupOrigin: "mcp_oauth",
        firstTouchPathAllowed: false,
      });
      expect(
        decodeMcpSignupAttribution(mcpToken, "mcp-oauth-test-secret"),
      ).not.toHaveProperty("vendorHint");
      expect(
        decodeMcpSignupAttribution(mcpToken, "mcp-oauth-test-secret"),
      ).not.toHaveProperty("anonymousId");
      expect(
        decodeMcpSignupAttribution(mcpToken, "mcp-oauth-test-secret"),
      ).not.toHaveProperty("sessionId");
    });

    it("counts a signed-in open once, with the user, and not the consent POST", async () => {
      const resource = "https://mail.agent-native.com/mcp";
      const { response, params } = await openAuthorize({}, resource);
      const consentToken = (await response.text()).match(
        /name="consent_token" value="([^"]+)"/,
      )![1];
      await handleMcpOAuth(
        event({
          method: "POST",
          body: { ...params, decision: "approve", consent_token: consentToken },
        }),
        "/authorize",
        { appId: "agent-native-mail", appName: "Mail" },
      );

      expect(authorizeFunnelCalls()).toEqual([
        [
          "$mcp_oauth_authorize_opened",
          expect.objectContaining({
            $mcp_oauth_route: "mcp",
            $mcp_oauth_signed_in: true,
          }),
          expect.objectContaining({
            userId: "steve@example.com",
            anonymousId: expect.stringMatching(/^mcp_/),
            sessionId: expect.stringMatching(/^mcp_/),
          }),
        ],
      ]);
    });

    it("serves a new user's attempt as a signed-out open and wall, then a signed-in open", async () => {
      getSessionMock.mockResolvedValueOnce(null);
      await openAuthorize();
      // The browser returns to the authorize URL after sign-in, now with a session.
      await openAuthorize();

      expect(
        authorizeFunnelCalls().map(([name, props]) => [
          name,
          props.$mcp_oauth_signed_in,
        ]),
      ).toEqual([
        ["$mcp_oauth_authorize_opened", false],
        ["$mcp_oauth_login_wall_shown", undefined],
        ["$mcp_oauth_authorize_opened", true],
      ]);
    });

    it("counts nothing for a silent prompt=none check, which serves no page", async () => {
      getSessionMock.mockResolvedValueOnce(null);
      const { response } = await openAuthorize({ prompt: "none" });

      expect(response.headers.get("location")).toContain(
        "error=login_required",
      );
      expect(authorizeFunnelCalls()).toEqual([]);
    });

    it("counts nothing when no sign-in page is configured", async () => {
      getSessionMock.mockResolvedValueOnce(null);
      getConfiguredLoginHtmlMock.mockReturnValueOnce(undefined as never);
      const { response } = await openAuthorize();

      expect(response.status).toBe(401);
      expect(authorizeFunnelCalls()).toEqual([]);
    });

    it("counts nothing for the deploy's setup-required page", async () => {
      getSessionMock.mockResolvedValueOnce(null);
      getConfiguredLoginHtmlMock.mockReturnValueOnce({
        html: "<p>Setup required</p>",
        status: 503,
      });
      const { response } = await openAuthorize();

      expect(response.status).toBe(503);
      expect(authorizeFunnelCalls()).toEqual([]);
    });

    it("takes the vendor from a known redirect host when the client name says nothing", async () => {
      getSessionMock.mockResolvedValueOnce(null);
      await openAuthorize({}, undefined, {
        name: "Connector",
        redirect: chatgptRedirect,
      });

      expect(authorizeFunnelCalls()[0][1]).toMatchObject({
        $mcp_vendor_client: "openai",
        $mcp_vendor_source: "redirect_host",
      });
    });

    it("keeps the vendor the client name gives, as on tool events, and records that the host did not", async () => {
      getSessionMock.mockResolvedValueOnce(null);
      await openAuthorize({}, undefined, {
        name: "Cursor",
        redirect: chatgptRedirect,
      });

      expect(authorizeFunnelCalls()[0][1]).toMatchObject({
        $mcp_vendor_client: "cursor",
        $mcp_vendor_source: "client_name",
        $mcp_redirect_host: "chatgpt.com",
      });
    });

    it("does not credit a vendor to a look-alike redirect host", async () => {
      getSessionMock.mockResolvedValueOnce(null);
      await openAuthorize({}, undefined, {
        name: "Connector",
        redirect: "https://openai.evil.example/cb",
      });

      const props = authorizeFunnelCalls()[0][1];
      expect(props.$mcp_redirect_host).toBe("openai.evil.example");
      expect(props.$mcp_vendor_client).toBeUndefined();
      expect(props.$mcp_vendor_source).toBeUndefined();
    });

    it("records a vendor taken from a client-chosen name as coming from the name", async () => {
      getSessionMock.mockResolvedValueOnce(null);
      await openAuthorize({}, undefined, {
        name: "ChatGPT",
        redirect: "https://evil.example/cb",
      });

      expect(authorizeFunnelCalls()[0][1]).toMatchObject({
        $mcp_vendor_client: "openai",
        $mcp_vendor_source: "client_name",
      });
    });

    it("counts nothing when a signed-in visitor is redirected with an error", async () => {
      const { response } = await openAuthorize({ scope: "not-a-scope" });

      expect(response.headers.get("location")).toContain("error=invalid_scope");
      expect(authorizeFunnelCalls()).toEqual([]);
    });

    it("keeps PKCE, state, client id and the redirect path out of the events", async () => {
      getSessionMock.mockResolvedValueOnce(null);
      const { params } = await openAuthorize();

      expect(authorizeFunnelCalls()).toHaveLength(2);
      const recorded = JSON.stringify(authorizeFunnelCalls());
      for (const secret of [
        params.code_challenge,
        params.state,
        params.client_id,
        "/connector/oauth/abc123",
      ]) {
        expect(recorded).not.toContain(secret);
      }
    });

    it("still serves the login page when tracking throws", async () => {
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      trackMock.mockImplementationOnce(() => {
        throw new Error("analytics down");
      });
      trackMock.mockImplementationOnce(() => {
        throw new Error("analytics down");
      });
      getSessionMock.mockResolvedValueOnce(null);
      const { response } = await openAuthorize();

      expect(response.status).toBe(200);
      await expect(response.text()).resolves.toContain("Sign in");
      expect(logged).toHaveBeenCalled();
      logged.mockRestore();
    });
  });

  it.each([
    "https://mail.agent-native.com/mcp",
    "https://mail.agent-native.com/mcp/directory",
  ])(
    "preserves the protected resource through authorization-code exchange for %s",
    async (resource) => {
      const client = await (
        await handleMcpOAuth(
          event({
            method: "POST",
            body: {
              redirect_uris: ["http://localhost:5555/callback"],
            } as any,
          }),
          "/register",
        )
      ).json();
      const verifier = "v".repeat(50);
      const consent = await handleMcpOAuth(
        event({
          query: {
            response_type: "code",
            client_id: client.client_id,
            redirect_uri: "http://localhost:5555/callback",
            resource,
            scope: "mcp:read mcp:apps",
            state: "state-123",
            code_challenge: challenge(verifier),
            code_challenge_method: "S256",
          },
        }),
        "/authorize",
        { appName: "Mail" },
      );
      const consentHtml = await consent.text();
      const consentToken =
        consentHtml.match(/name="consent_token" value="([^"]+)"/)?.[1] ?? "";
      expect(consentToken).not.toBe("");
      const authorize = await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            decision: "approve",
            response_type: "code",
            client_id: client.client_id,
            redirect_uri: "http://localhost:5555/callback",
            resource,
            scope: "mcp:read mcp:apps",
            state: "state-123",
            code_challenge: challenge(verifier),
            code_challenge_method: "S256",
            consent_token: consentToken,
          },
        }),
        "/authorize",
        { appName: "Mail" },
      );
      expect(authorize.status).toBe(302);
      const location = authorize.headers.get("location")!;
      const code = new URL(location).searchParams.get("code")!;
      expect(location).toContain("state=state-123");
      expect(new URL(location).searchParams.get("iss")).toBe(
        "https://mail.agent-native.com",
      );

      const token = await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            grant_type: "authorization_code",
            client_id: client.client_id,
            redirect_uri: "http://localhost:5555/callback",
            code,
            code_verifier: verifier,
          },
        }),
        "/token",
      );
      expect(token.status).toBe(200);
      const body = await token.json();
      expect(body).toMatchObject({
        token_type: "Bearer",
        expires_in: 30 * 86400,
        scope: "mcp:read mcp:apps",
      });
      expect(body.refresh_token).toBeTruthy();
      await expect(
        verifyMcpOAuthAccessToken(body.access_token, resource),
      ).resolves.toMatchObject({
        userEmail: "steve@example.com",
        orgId: "org_123",
        orgDomain: "builder.io",
        scopes: ["mcp:read", "mcp:apps"],
        clientId: client.client_id,
      });
    },
  );

  it("honors the active organization when choosing the default", async () => {
    getActiveOrgSettingMock.mockResolvedValue({ orgId: "org_456" });
    listOrgMembershipsForEventMock.mockResolvedValue([
      {
        orgId: "org_123",
        orgName: "Builder",
        allowedDomain: "builder.io",
        role: "owner",
        identityAuthority: null,
        identityId: null,
      },
      {
        orgId: "org_456",
        orgName: "Acme",
        allowedDomain: "acme.example",
        role: "member",
        identityAuthority: null,
        identityId: null,
      },
    ]);
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            redirect_uris: ["http://localhost:5555/callback"],
          } as any,
        }),
        "/register",
      )
    ).json();
    const consent = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge("v".repeat(50)),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );
    expect(await consent.text()).toContain(
      '<option value="org_456" selected>Acme',
    );
  });

  it("gives an account without an organization its default one before offering the choice", async () => {
    getSessionMock.mockResolvedValue({ email: "new@example.com" });
    getActiveOrgSettingMock.mockResolvedValue(null);
    getOrgContextMock.mockResolvedValueOnce({ orgId: "org_new" });
    listOrgMembershipsForEventMock
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          orgId: "org_new",
          orgName: "New's workspace",
          allowedDomain: null,
          role: "owner",
          identityAuthority: null,
          identityId: null,
        },
      ]);

    const html = await openConsent();

    expect(html).toContain('value="org_new"');
    expect(html).not.toContain("Personal");
  });

  it("does not offer Personal to a member who picked it in the app", async () => {
    getActiveOrgSettingMock.mockResolvedValue({ orgId: null });
    getSessionMock.mockResolvedValue({ email: "steve@example.com" });
    listOrgMembershipsForEventMock.mockResolvedValue([
      {
        orgId: "org_123",
        orgName: "Builder",
        allowedDomain: "builder.io",
        role: "owner",
        identityAuthority: null,
        identityId: null,
      },
      {
        orgId: "org_456",
        orgName: "Acme",
        allowedDomain: "acme.example",
        role: "member",
        identityAuthority: null,
        identityId: null,
      },
    ]);

    const html = await openConsent();

    expect(html).not.toContain("Personal");
    expect(html).toContain('<option value="org_123" selected>Builder');
    expect(getOrgContextMock).not.toHaveBeenCalled();
  });

  it("lets multi-organization users choose the organization bound to the connection", async () => {
    listOrgMembershipsForEventMock.mockResolvedValue([
      {
        orgId: "org_123",
        orgName: "Builder",
        allowedDomain: "builder.io",
        role: "owner",
        identityAuthority: null,
        identityId: null,
      },
      {
        orgId: "org_456",
        orgName: "Acme",
        allowedDomain: "acme.example",
        role: "member",
        identityAuthority: null,
        identityId: null,
      },
    ]);
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            redirect_uris: ["http://localhost:5555/callback"],
          } as any,
        }),
        "/register",
      )
    ).json();
    const verifier = "v".repeat(50);
    const consent = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          scope: "mcp:read",
          state: "state-multi-org",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );
    const consentHtml = await consent.text();
    expect(consentHtml).toContain('value="org_456"');
    expect(consentHtml).toContain("<select");
    expect(consentHtml.indexOf("<form")).toBeLessThan(
      consentHtml.indexOf("<select"),
    );
    const consentToken =
      consentHtml.match(/name="consent_token" value="([^\"]+)"/)?.[1] ?? "";

    const authorize = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          decision: "approve",
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          scope: "mcp:read",
          state: "state-multi-org",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
          organization_id: "org_456",
          consent_token: consentToken,
        },
      }),
      "/authorize",
    );
    const code = new URL(authorize.headers.get("location")!).searchParams.get(
      "code",
    )!;
    expect(codes.get(code)).toMatchObject({
      orgId: "org_456",
      orgDomain: "builder.io",
    });
    expect(listOrgMembershipsForEventMock).toHaveBeenLastCalledWith(
      expect.anything(),
      "steve@example.com",
      "org_456",
    );
  });

  it("rejects an organization the user does not belong to", async () => {
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            redirect_uris: ["http://localhost:5555/callback"],
          } as any,
        }),
        "/register",
      )
    ).json();
    const verifier = "v".repeat(50);
    const consent = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );
    const consentToken =
      (await consent.text()).match(
        /name="consent_token" value="([^\"]+)"/,
      )?.[1] ?? "";
    const response = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          decision: "approve",
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
          organization_id: "org_not_owned",
          consent_token: consentToken,
        },
      }),
      "/authorize",
    );
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
    });
    expect(codes.size).toBe(0);
  });

  it("rejects forged Personal selection when organizations are available", async () => {
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            redirect_uris: ["http://localhost:5555/callback"],
          } as any,
        }),
        "/register",
      )
    ).json();
    const verifier = "v".repeat(50);
    const consent = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );
    const consentToken =
      (await consent.text()).match(
        /name="consent_token" value="([^\"]+)"/,
      )?.[1] ?? "";
    const response = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          decision: "approve",
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
          organization_id: "",
          consent_token: consentToken,
        },
      }),
      "/authorize",
    );
    await expect(response.json()).resolves.toMatchObject({
      error: "invalid_request",
    });
    expect(codes.size).toBe(0);
  });

  it("renders a friendly confirmation page (not a bare 302) for deep-link clients", async () => {
    const deepLink = "cursor://anysphere.cursor-retrieval/mcp/oauth/callback";
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            client_name: "Cursor",
            redirect_uris: [deepLink],
            token_endpoint_auth_method: "none",
          } as any,
        }),
        "/register",
      )
    ).json();
    const verifier = "v".repeat(50);
    const consent = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: deepLink,
          resource: "https://mail.agent-native.com/mcp",
          scope: "mcp:read mcp:apps",
          state: "state-xyz",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
      { appName: "Mail" },
    );
    const consentToken =
      (await consent.text()).match(
        /name="consent_token" value="([^"]+)"/,
      )?.[1] ?? "";
    const authorize = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          decision: "approve",
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: deepLink,
          resource: "https://mail.agent-native.com/mcp",
          scope: "mcp:read mcp:apps",
          state: "state-xyz",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
          consent_token: consentToken,
        },
      }),
      "/authorize",
      { appName: "Mail" },
    );
    expect(authorize.status).toBe(200);
    expect(authorize.headers.get("content-type")).toContain("text/html");
    const page = await authorize.text();
    expect(page).toContain("You're all set");
    expect(page).toContain("Open Cursor");
    const link = (
      page.match(/id="return-link" href="([^"]+)"/)?.[1] ?? ""
    ).replace(/&amp;/g, "&");
    expect(link).toContain("cursor://");
    const linkUrl = new URL(link);
    expect(linkUrl.searchParams.get("code")).toBeTruthy();
    expect(linkUrl.searchParams.get("state")).toBe("state-xyz");
    expect(linkUrl.searchParams.get("iss")).toBe(
      "https://mail.agent-native.com",
    );
  });

  it("preserves org_id in OAuth access tokens even when the org has no domain", async () => {
    getOrgDomainMock.mockResolvedValueOnce(undefined);
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            redirect_uris: ["http://localhost:5555/callback"],
          } as any,
        }),
        "/register",
      )
    ).json();
    const verifier = "v".repeat(50);
    const consent = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );
    const consentToken =
      (await consent.text()).match(
        /name="consent_token" value="([^"]+)"/,
      )?.[1] ?? "";
    const authorize = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          decision: "approve",
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
          consent_token: consentToken,
        },
      }),
      "/authorize",
    );
    const code = new URL(authorize.headers.get("location")!).searchParams.get(
      "code",
    )!;

    const token = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          grant_type: "authorization_code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          code,
          code_verifier: verifier,
        },
      }),
      "/token",
    );
    const body = await token.json();

    await expect(
      verifyMcpOAuthAccessToken(
        body.access_token,
        "https://mail.agent-native.com/mcp",
      ),
    ).resolves.toMatchObject({
      userEmail: "steve@example.com",
      orgId: "org_123",
      orgDomain: undefined,
      clientId: client.client_id,
    });
  });

  it("rejects invalid-only scope requests", async () => {
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            redirect_uris: ["http://localhost:5555/callback"],
          } as any,
        }),
        "/register",
      )
    ).json();
    const res = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          scope: "mcp:typo",
          code_challenge: challenge("v".repeat(50)),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );
    expect(res.status).toBe(302);
    const location = new URL(res.headers.get("location")!);
    expect(location.searchParams.get("error")).toBe("invalid_scope");
    expect(location.searchParams.get("iss")).toBe(
      "https://mail.agent-native.com",
    );
    expect(location.searchParams.get("code")).toBeNull();
  });

  it("accepts authorize POST origins for base-path deployments", async () => {
    process.env.APP_BASE_PATH = "/dispatch";
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            redirect_uris: ["http://localhost:5555/callback"],
          } as any,
        }),
        "/register",
      )
    ).json();
    const verifier = "v".repeat(50);
    const resource = "https://mail.agent-native.com/dispatch/mcp";
    const consent = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource,
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );
    const consentToken =
      (await consent.text()).match(
        /name="consent_token" value="([^"]+)"/,
      )?.[1] ?? "";
    expect(consentToken).not.toBe("");

    const authorize = await handleMcpOAuth(
      event({
        method: "POST",
        headers: { origin: "https://mail.agent-native.com" },
        body: {
          decision: "approve",
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource,
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
          consent_token: consentToken,
        },
      }),
      "/authorize",
    );
    expect(authorize.status).toBe(302);
    expect(
      new URL(authorize.headers.get("location")!).searchParams.get("code"),
    ).toBeTruthy();
  });

  it("reuses refresh tokens so parallel chats do not invalidate each other", async () => {
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            redirect_uris: ["http://localhost:5555/callback"],
          } as any,
        }),
        "/register",
      )
    ).json();
    const verifier = "v".repeat(50);
    const consent = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );
    const consentToken =
      (await consent.text()).match(
        /name="consent_token" value="([^"]+)"/,
      )?.[1] ?? "";
    expect(consentToken).not.toBe("");
    const authorize = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          decision: "approve",
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
          consent_token: consentToken,
        },
      }),
      "/authorize",
    );
    const code = new URL(authorize.headers.get("location")!).searchParams.get(
      "code",
    )!;
    const first = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            grant_type: "authorization_code",
            client_id: client.client_id,
            redirect_uri: "http://localhost:5555/callback",
            code,
            code_verifier: verifier,
          },
        }),
        "/token",
      )
    ).json();
    const second = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          grant_type: "refresh_token",
          client_id: client.client_id,
          refresh_token: first.refresh_token,
        },
      }),
      "/token",
    );
    expect(second.status).toBe(200);
    const body = await second.json();
    expect(body.refresh_token).toBe(first.refresh_token);
    await expect(
      verifyMcpOAuthAccessToken(
        body.access_token,
        "https://mail.agent-native.com/mcp",
      ),
    ).resolves.toMatchObject({
      userEmail: "steve@example.com",
      orgId: "org_123",
      orgDomain: "builder.io",
      clientId: client.client_id,
    });
    expect(refreshRows.get(first.refresh_token)?.revokedAt).toBeFalsy();
    expect(refreshRows.get(first.refresh_token)?.lastUsedAt).toBeTruthy();

    const parallel = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          grant_type: "refresh_token",
          client_id: client.client_id,
          refresh_token: first.refresh_token,
        },
      }),
      "/token",
    );
    expect(parallel.status).toBe(200);
    const parallelBody = await parallel.json();
    expect(parallelBody.refresh_token).toBe(first.refresh_token);
  });

  it("does not consume an authorization code when client_id mismatches", async () => {
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            redirect_uris: ["http://localhost:5555/callback"],
          } as any,
        }),
        "/register",
      )
    ).json();
    const verifier = "v".repeat(50);
    const consent = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );
    const consentToken =
      (await consent.text()).match(
        /name="consent_token" value="([^"]+)"/,
      )?.[1] ?? "";
    const authorize = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          decision: "approve",
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
          consent_token: consentToken,
        },
      }),
      "/authorize",
    );
    const code = new URL(authorize.headers.get("location")!).searchParams.get(
      "code",
    )!;

    const mismatch = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          grant_type: "authorization_code",
          client_id: "other-client",
          redirect_uri: "http://localhost:5555/callback",
          code,
          code_verifier: verifier,
        },
      }),
      "/token",
    );
    expect(mismatch.status).toBe(400);
    expect(codes.get(code)?.consumedAt).toBeFalsy();

    const retry = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          grant_type: "authorization_code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          code,
          code_verifier: verifier,
        },
      }),
      "/token",
    );
    expect(retry.status).toBe(200);
    expect(codes.get(code)?.consumedAt).toBeTruthy();
  });

  it("does not revoke a refresh token when client_id mismatches", async () => {
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            redirect_uris: ["http://localhost:5555/callback"],
          } as any,
        }),
        "/register",
      )
    ).json();
    const verifier = "v".repeat(50);
    const consent = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );
    const consentToken =
      (await consent.text()).match(
        /name="consent_token" value="([^"]+)"/,
      )?.[1] ?? "";
    const authorize = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          decision: "approve",
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
          consent_token: consentToken,
        },
      }),
      "/authorize",
    );
    const code = new URL(authorize.headers.get("location")!).searchParams.get(
      "code",
    )!;
    const first = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            grant_type: "authorization_code",
            client_id: client.client_id,
            redirect_uri: "http://localhost:5555/callback",
            code,
            code_verifier: verifier,
          },
        }),
        "/token",
      )
    ).json();

    const missingClientId = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          grant_type: "refresh_token",
          refresh_token: first.refresh_token,
        },
      }),
      "/token",
    );
    expect(missingClientId.status).toBe(400);
    expect(refreshRows.get(first.refresh_token)?.revokedAt).toBeFalsy();

    const mismatch = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          grant_type: "refresh_token",
          client_id: "other-client",
          refresh_token: first.refresh_token,
        },
      }),
      "/token",
    );
    expect(mismatch.status).toBe(400);
    expect(refreshRows.get(first.refresh_token)?.revokedAt).toBeFalsy();

    const retry = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          grant_type: "refresh_token",
          client_id: client.client_id,
          refresh_token: first.refresh_token,
        },
      }),
      "/token",
    );
    expect(retry.status).toBe(200);
  });

  it("expires_in in token response matches the access-token TTL (not hard-coded 3600)", async () => {
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: { redirect_uris: ["http://localhost:5555/callback"] } as any,
        }),
        "/register",
      )
    ).json();
    const verifier = "v".repeat(50);
    const consent = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );
    const consentToken =
      (await consent.text()).match(
        /name="consent_token" value="([^"]+)"/,
      )?.[1] ?? "";
    const authorize = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          decision: "approve",
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
          consent_token: consentToken,
        },
      }),
      "/authorize",
    );
    const code = new URL(authorize.headers.get("location")!).searchParams.get(
      "code",
    )!;
    const tokenRes = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          grant_type: "authorization_code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          code,
          code_verifier: verifier,
        },
      }),
      "/token",
    );
    const body = await tokenRes.json();
    expect(body.expires_in).toBe(30 * 86400);
    expect(body.expires_in).not.toBe(3600);
  });

  it("refresh grant expires_in also matches TTL (not hard-coded 3600)", async () => {
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: { redirect_uris: ["http://localhost:5555/callback"] } as any,
        }),
        "/register",
      )
    ).json();
    const verifier = "v".repeat(50);
    const consent = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );
    const consentToken =
      (await consent.text()).match(
        /name="consent_token" value="([^"]+)"/,
      )?.[1] ?? "";
    const authorize = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          decision: "approve",
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
          consent_token: consentToken,
        },
      }),
      "/authorize",
    );
    const code = new URL(authorize.headers.get("location")!).searchParams.get(
      "code",
    )!;
    const firstToken = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            grant_type: "authorization_code",
            client_id: client.client_id,
            redirect_uri: "http://localhost:5555/callback",
            code,
            code_verifier: verifier,
          },
        }),
        "/token",
      )
    ).json();

    const refreshRes = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          grant_type: "refresh_token",
          client_id: client.client_id,
          refresh_token: firstToken.refresh_token,
        },
      }),
      "/token",
    );
    const refreshBody = await refreshRes.json();
    expect(refreshBody.expires_in).toBe(30 * 86400);
    expect(refreshBody.expires_in).not.toBe(3600);
  });

  it("sliding refresh: touchOAuthRefreshToken extends expiry on each use", async () => {
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: { redirect_uris: ["http://localhost:5555/callback"] } as any,
        }),
        "/register",
      )
    ).json();
    const verifier = "v".repeat(50);
    const consent = await handleMcpOAuth(
      event({
        query: {
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
        },
      }),
      "/authorize",
    );
    const consentToken =
      (await consent.text()).match(
        /name="consent_token" value="([^"]+)"/,
      )?.[1] ?? "";
    const authorize = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          decision: "approve",
          response_type: "code",
          client_id: client.client_id,
          redirect_uri: "http://localhost:5555/callback",
          resource: "https://mail.agent-native.com/mcp",
          code_challenge: challenge(verifier),
          code_challenge_method: "S256",
          consent_token: consentToken,
        },
      }),
      "/authorize",
    );
    const code = new URL(authorize.headers.get("location")!).searchParams.get(
      "code",
    )!;
    const firstToken = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: {
            grant_type: "authorization_code",
            client_id: client.client_id,
            redirect_uri: "http://localhost:5555/callback",
            code,
            code_verifier: verifier,
          },
        }),
        "/token",
      )
    ).json();

    const rowBefore = refreshRows.get(firstToken.refresh_token);
    expect(rowBefore).toBeTruthy();
    expect(rowBefore.expiresAt).toBeNull();

    const laterTime = Date.now() + 1000;
    vi.spyOn(Date, "now").mockReturnValue(laterTime);
    await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          grant_type: "refresh_token",
          client_id: client.client_id,
          refresh_token: firstToken.refresh_token,
        },
      }),
      "/token",
    );

    const rowAfter = refreshRows.get(firstToken.refresh_token);
    expect(rowAfter.expiresAt).toBeNull();
    expect(rowAfter.lastUsedAt).toBe(laterTime);
  });
});

describe("MCP OAuth grant validation", () => {
  const verifier = "m".repeat(50);

  async function authorize(beforeApproval?: () => void) {
    const client = await (
      await handleMcpOAuth(
        event({
          method: "POST",
          body: { redirect_uris: ["http://localhost:5555/callback"] } as any,
        }),
        "/register",
      )
    ).json();
    const authorizeParams = {
      response_type: "code",
      client_id: client.client_id,
      redirect_uri: "http://localhost:5555/callback",
      resource: "https://mail.agent-native.com/mcp",
      code_challenge: challenge(verifier),
      code_challenge_method: "S256",
    };
    const consent = await handleMcpOAuth(
      event({ query: authorizeParams }),
      "/authorize",
    );
    const consentToken =
      (await consent.text()).match(
        /name="consent_token" value="([^"]+)"/,
      )?.[1] ?? "";
    beforeApproval?.();
    const authorize = await handleMcpOAuth(
      event({
        method: "POST",
        body: {
          ...authorizeParams,
          decision: "approve",
          consent_token: consentToken,
        },
      }),
      "/authorize",
    );
    return { clientId: client.client_id as string, response: authorize };
  }

  async function authorizedCode(): Promise<{ clientId: string; code: string }> {
    const { clientId, response } = await authorize();
    const code = new URL(response.headers.get("location")!).searchParams.get(
      "code",
    )!;
    return { clientId, code };
  }

  function exchange(clientId: string, code: string) {
    return handleMcpOAuth(
      event({
        method: "POST",
        body: {
          grant_type: "authorization_code",
          client_id: clientId,
          redirect_uri: "http://localhost:5555/callback",
          code,
          code_verifier: verifier,
        },
      }),
      "/token",
    );
  }

  function refresh(clientId: string, refreshToken: string) {
    return handleMcpOAuth(
      event({
        method: "POST",
        body: {
          grant_type: "refresh_token",
          client_id: clientId,
          refresh_token: refreshToken,
        },
      }),
      "/token",
    );
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    clients.clear();
    codes.clear();
    refreshRows.clear();
    vi.clearAllMocks();
    checkCredentialOrgMembershipMock.mockResolvedValue("member");
    process.env.A2A_SECRET = "test-oauth-secret";
    getSessionMock.mockResolvedValue({
      email: "steve@example.com",
      orgId: "org_123",
    });
    getActiveOrgSettingMock.mockResolvedValue({ orgId: "org_123" });
    getOrgContextMock.mockResolvedValue({ orgId: null });
    listOrgMembershipsForEventMock.mockResolvedValue([
      {
        orgId: "org_123",
        orgName: "Builder",
        allowedDomain: "builder.io",
        role: "owner",
        identityAuthority: null,
        identityId: null,
      },
    ]);
  });

  it("checks the grant's org and user at code exchange and refresh", async () => {
    const { clientId, code } = await authorizedCode();
    const issued = await (await exchange(clientId, code)).json();
    expect((await refresh(clientId, issued.refresh_token)).status).toBe(200);
    expect(checkCredentialOrgMembershipMock).toHaveBeenCalledTimes(3);
    for (const [call] of checkCredentialOrgMembershipMock.mock.calls as any[])
      expect(call).toEqual({
        orgId: "org_123",
        email: "steve@example.com",
        requestOrigin: "https://mail.agent-native.com",
      });
  });

  it("keeps the original grant anchor across code exchange and refresh after logout", async () => {
    const { clientId, code } = await authorizedCode();
    const grantCreatedAtMs = Date.now() - 120_000;
    codes.get(code).createdAt = grantCreatedAtMs;

    const firstResponse = await exchange(clientId, code);
    expect(firstResponse.status).toBe(200);
    const first = await firstResponse.json();
    const firstClaims = await verifyMcpOAuthAccessToken(
      first.access_token,
      "https://mail.agent-native.com/mcp",
    );
    expect(firstClaims?.grantCreatedAtMs).toBe(grantCreatedAtMs);
    expect(refreshRows.get(first.refresh_token)?.grantCreatedAtMs).toBe(
      grantCreatedAtMs,
    );

    const logoutAtMs = Date.now();
    const refreshedResponse = await refresh(clientId, first.refresh_token);
    expect(refreshedResponse.status).toBe(200);
    const refreshed = await refreshedResponse.json();
    const refreshedClaims = await verifyMcpOAuthAccessToken(
      refreshed.access_token,
      "https://mail.agent-native.com/mcp",
    );

    expect(refreshedClaims?.issuedAt).toBeGreaterThanOrEqual(
      Math.floor((logoutAtMs - 1000) / 1000),
    );
    expect(refreshedClaims?.issuedAt).toBeLessThanOrEqual(
      Math.floor((Date.now() + 1000) / 1000),
    );
    expect(refreshedClaims?.grantCreatedAtMs).toBe(grantCreatedAtMs);
    expect(refreshedClaims!.grantCreatedAtMs!).toBeLessThan(logoutAtMs);
    expect(refreshRows.get(first.refresh_token)?.grantCreatedAtMs).toBe(
      grantCreatedAtMs,
    );
  });

  it("keeps legacy grants usable for MCP when their persisted issue time is absent", async () => {
    const { clientId, code } = await authorizedCode();
    codes.get(code).createdAt = null;

    const response = await exchange(clientId, code);
    expect(response.status).toBe(200);
    const body = await response.json();
    const token = await verifyMcpOAuthAccessToken(
      body.access_token,
      "https://mail.agent-native.com/mcp",
    );
    expect(token).not.toBeNull();
    expect(token?.grantCreatedAtMs).toBeUndefined();
    expect(refreshRows.get(body.refresh_token)?.grantCreatedAtMs).toBeNull();
  });

  it("renews and signs refresh access inside the shared issuance transaction", async () => {
    const { clientId, code } = await authorizedCode();
    const issued = await (await exchange(clientId, code)).json();
    const issuance = await import("./credential-issuance.js");
    const token = await import("./oauth-token.js");
    const store = await import("./oauth-store.js");
    const runIssuance = vi
      .mocked(issuance.withMcpCredentialIssuance)
      .getMockImplementation()!;
    let insideTransaction = false;
    vi.mocked(issuance.withMcpCredentialIssuance).mockImplementationOnce(
      (input, run) =>
        runIssuance(input, async (tx) => {
          insideTransaction = true;
          try {
            return await run(tx);
          } finally {
            insideTransaction = false;
          }
        }),
    );
    const sign = token.signMcpOAuthAccessToken;
    const signContexts: boolean[] = [];
    vi.spyOn(token, "signMcpOAuthAccessToken").mockImplementation((params) => {
      signContexts.push(insideTransaction);
      return sign(params);
    });
    checkCredentialOrgMembershipMock.mockClear();

    expect((await refresh(clientId, issued.refresh_token)).status).toBe(200);
    expect(signContexts).toEqual([true]);
    expect(store.touchOAuthRefreshToken).toHaveBeenCalledWith(
      issued.refresh_token,
      "steve@example.com",
      issuanceTx,
    );
    expect(checkCredentialOrgMembershipMock).toHaveBeenCalledOnce();
    expect(
      vi.mocked(store.ensureOAuthTables).mock.invocationCallOrder.at(-1),
    ).toBeLessThan(
      vi
        .mocked(issuance.withMcpCredentialIssuance)
        .mock.invocationCallOrder.at(-1)!,
    );
  });

  it("keeps a rekeyed owner's grant when the previous owner's membership is denied", async () => {
    const { clientId, code } = await authorizedCode();
    const issued = await (await exchange(clientId, code)).json();
    checkCredentialOrgMembershipMock.mockImplementationOnce(async () => {
      const row = refreshRows.get(issued.refresh_token);
      row.ownerEmail = "renamed@example.test";
      row.issuedForEmail = row.ownerEmail;
      return "not-member";
    });
    const response = await refresh(clientId, issued.refresh_token);
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe("invalid_grant");
    expect(refreshRows.get(issued.refresh_token)).toMatchObject({
      ownerEmail: "renamed@example.test",
      issuedForEmail: "renamed@example.test",
      revokedAt: null,
    });
    const token = await import("./oauth-token.js");
    const sign = vi.spyOn(token, "signMcpOAuthAccessToken");
    expect((await refresh(clientId, issued.refresh_token)).status).toBe(200);
    expect(sign).toHaveBeenCalledWith(
      expect.objectContaining({ ownerEmail: "renamed@example.test" }),
    );
  });

  it("answers a retryable error when denied refresh cleanup cannot be confirmed", async () => {
    const { clientId, code } = await authorizedCode();
    const issued = await (await exchange(clientId, code)).json();
    checkCredentialOrgMembershipMock.mockResolvedValue("not-member");
    const store = await import("./oauth-store.js");
    vi.mocked(store.revokeOAuthRefreshToken).mockRejectedValueOnce(
      new Error("Synthetic revocation write failure"),
    );
    const token = await import("./oauth-token.js");
    const sign = vi.spyOn(token, "signMcpOAuthAccessToken");
    const failed = await refresh(clientId, issued.refresh_token);
    const body = await failed.json();
    expect(failed.status).toBe(503);
    expect(failed.headers.get("retry-after")).toBe("5");
    expect(body.error).toBe("temporarily_unavailable");
    expect(body.access_token).toBeUndefined();
    expect(sign).not.toHaveBeenCalled();
    expect(store.revokeOAuthRefreshToken).toHaveBeenCalledWith(
      issued.refresh_token,
      "steve@example.com",
    );
    expect(refreshRows.get(issued.refresh_token).revokedAt).toBeNull();
  });

  it("uses the issuance executor for consent, consumption, and refresh insertion", async () => {
    const { clientId, code } = await authorizedCode();
    expect((await exchange(clientId, code)).status).toBe(200);
    const store = await import("./oauth-store.js");
    const issuance = await import("./credential-issuance.js");

    expect(store.createOAuthCode).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerEmail: "steve@example.com",
        orgId: "org_123",
      }),
      issuanceTx,
    );
    expect(store.consumeOAuthCode).toHaveBeenCalledWith(
      code,
      "steve@example.com",
      issuanceTx,
    );
    expect(store.createOAuthRefreshToken).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerEmail: "steve@example.com",
        orgId: "org_123",
      }),
      issuanceTx,
    );
    expect(store.ensureOAuthTables).toHaveBeenCalledTimes(2);
    expect(
      vi.mocked(store.ensureOAuthTables).mock.invocationCallOrder[0],
    ).toBeLessThan(
      vi.mocked(issuance.withMcpCredentialIssuance).mock.invocationCallOrder[0],
    );
  });

  it("denies consent when membership is lost after the organization choices were read", async () => {
    const { response } = await authorize(() => {
      checkCredentialOrgMembershipMock.mockResolvedValueOnce("not-member");
    });
    expect(response.status).toBe(302);
    expect(
      new URL(response.headers.get("location")!).searchParams.get("error"),
    ).toBe("access_denied");
    expect(codes.size).toBe(0);
    expect(refreshRows.size).toBe(0);
  });

  it("answers a retryable 503 without a consent code when issuance is unavailable", async () => {
    const { response } = await authorize(() => {
      checkCredentialOrgMembershipMock.mockResolvedValueOnce("unavailable");
    });
    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("5");
    expect((await response.json()).error).toBe("temporarily_unavailable");
    expect(codes.size).toBe(0);
  });

  it.each(["insertion", "signing"])(
    "keeps the code redeemable and answers 503 when token %s fails",
    async (failure) => {
      const { clientId, code } = await authorizedCode();
      const store = await import("./oauth-store.js");
      const token = await import("./oauth-token.js");
      const sign = vi.spyOn(token, "signMcpOAuthAccessToken");
      if (failure === "insertion")
        vi.mocked(store.createOAuthRefreshToken).mockRejectedValueOnce(
          new Error("Synthetic insertion failure"),
        );
      else sign.mockRejectedValueOnce(new Error("Synthetic signing failure"));

      const failed = await exchange(clientId, code);
      const body = await failed.json();
      expect(failed.status).toBe(503);
      expect(failed.headers.get("retry-after")).toBe("5");
      expect(body.error).toBe("temporarily_unavailable");
      expect(body.access_token).toBeUndefined();
      expect(body.refresh_token).toBeUndefined();
      expect(codes.get(code).consumedAt).toBeNull();
      expect(refreshRows.size).toBe(0);
      if (failure === "insertion") expect(sign).not.toHaveBeenCalled();
      expect(agentConnectedCalls()).toEqual([]);

      const retried = await exchange(clientId, code);
      expect(retried.status).toBe(200);
      expect((await retried.json()).access_token).toBeTruthy();
      expect(refreshRows.size).toBe(1);
      expect(agentConnectedCalls()).toHaveLength(1);
    },
  );

  it.each(["ensureOAuthTables", "getOAuthCode"] as const)(
    "answers a retryable 503 and leaves the code untouched when %s fails",
    async (operation) => {
      const { clientId, code } = await authorizedCode();
      const store = await import("./oauth-store.js");
      vi.mocked(store[operation]).mockRejectedValueOnce(
        new Error("Synthetic lookup failure"),
      );
      const response = await exchange(clientId, code);
      expect(response.status).toBe(503);
      expect(response.headers.get("retry-after")).toBe("5");
      expect((await response.json()).error).toBe("temporarily_unavailable");
      expect(codes.get(code).consumedAt).toBeNull();
      expect(refreshRows.size).toBe(0);
      expect((await exchange(clientId, code)).status).toBe(200);
    },
  );

  it("refuses a refresh with invalid_grant and revokes the token once the user has left", async () => {
    const { clientId, code } = await authorizedCode();
    const issued = await (await exchange(clientId, code)).json();
    checkCredentialOrgMembershipMock.mockResolvedValue("not-member");

    const res = await refresh(clientId, issued.refresh_token);

    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("invalid_grant");
    expect(refreshRows.get(issued.refresh_token)?.revokedAt).toBeTruthy();
  });

  it("reports each token outcome with its reason, grant type and client kind", async () => {
    const { clientId, code } = await authorizedCode();
    const issued = await (await exchange(clientId, code)).json();
    const grants = () =>
      trackedCalls((name) => name === "$mcp_token_grant").map(
        ([, props]) => props,
      );
    expect(grants()).toEqual([
      expect.objectContaining({
        $mcp_oauth_grant_type: "authorization_code",
        $mcp_oauth_outcome: "success",
        $mcp_oauth_status: 200,
        $mcp_client_kind: "dcr",
      }),
    ]);
    expect(grants()[0]).not.toHaveProperty("$mcp_oauth_reason");

    checkCredentialOrgMembershipMock.mockResolvedValue("unavailable");
    await refresh(clientId, issued.refresh_token);
    checkCredentialOrgMembershipMock.mockResolvedValue("not-member");
    await refresh(clientId, issued.refresh_token);
    await refresh(clientId, "never-issued-refresh-token");
    await exchange(clientId, "never-issued-code");

    expect(grants().slice(1)).toEqual([
      expect.objectContaining({
        $mcp_oauth_grant_type: "refresh_token",
        $mcp_oauth_outcome: "server_error",
        $mcp_oauth_reason: "membership_unavailable",
        $mcp_oauth_status: 503,
      }),
      expect.objectContaining({
        $mcp_oauth_outcome: "invalid_grant",
        $mcp_oauth_reason: "not_a_member",
        $mcp_oauth_status: 400,
      }),
      expect.objectContaining({
        $mcp_oauth_outcome: "invalid_grant",
        $mcp_oauth_reason: "unknown_or_revoked_refresh_token",
      }),
      expect.objectContaining({
        $mcp_oauth_grant_type: "authorization_code",
        $mcp_oauth_outcome: "invalid_grant",
        $mcp_oauth_reason: "invalid_or_expired_code",
      }),
    ]);
  });

  it("answers a retryable 503 and leaves the refresh token untouched when membership cannot be checked", async () => {
    const { clientId, code } = await authorizedCode();
    const issued = await (await exchange(clientId, code)).json();
    const before = { ...refreshRows.get(issued.refresh_token) };
    checkCredentialOrgMembershipMock.mockResolvedValue("unavailable");

    const res = await refresh(clientId, issued.refresh_token);

    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("5");
    expect((await res.json()).error).toBe("temporarily_unavailable");
    expect(refreshRows.get(issued.refresh_token)).toEqual(before);
  });

  it("mints nothing when refresh renewal fails and lets the same token retry", async () => {
    const { clientId, code } = await authorizedCode();
    const issued = await (await exchange(clientId, code)).json();
    const before = { ...refreshRows.get(issued.refresh_token) };
    const store = await import("./oauth-store.js");
    vi.mocked(store.touchOAuthRefreshToken).mockRejectedValueOnce(
      new Error("Synthetic database write failure"),
    );
    const token = await import("./oauth-token.js");
    const sign = vi.spyOn(token, "signMcpOAuthAccessToken");

    const failed = await refresh(clientId, issued.refresh_token);
    const failedBody = await failed.json();

    expect(failed.status).toBe(503);
    expect(failed.headers.get("retry-after")).toBe("5");
    expect(failedBody.error).toBe("temporarily_unavailable");
    expect(failedBody.access_token).toBeUndefined();
    expect(sign).not.toHaveBeenCalled();
    expect(refreshRows.get(issued.refresh_token)).toEqual(before);

    const retried = await refresh(clientId, issued.refresh_token);
    expect(retried.status).toBe(200);
    const retriedBody = await retried.json();
    expect(retriedBody.refresh_token).toBe(issued.refresh_token);
    expect(retriedBody.access_token).toBeTruthy();
    expect(sign).toHaveBeenCalledTimes(1);
    expect(refreshRows.get(issued.refresh_token).expiresAt).toBeNull();
  });

  it.each(["revoked", "deleted", "transferred", "rekeyed"])(
    "mints nothing when the refresh token is %s between lookup and renewal",
    async (change) => {
      const { clientId, code } = await authorizedCode();
      const issued = await (await exchange(clientId, code)).json();
      checkCredentialOrgMembershipMock.mockImplementationOnce(async () => {
        const row = refreshRows.get(issued.refresh_token);
        if (change === "deleted") refreshRows.delete(issued.refresh_token);
        else if (change === "revoked") row.revokedAt = Date.now();
        else {
          row.ownerEmail = "renamed@example.test";
          if (change === "rekeyed") row.issuedForEmail = row.ownerEmail;
        }
        return "member";
      });
      const token = await import("./oauth-token.js");
      const sign = vi.spyOn(token, "signMcpOAuthAccessToken");
      const store = await import("./oauth-store.js");

      const response = await refresh(clientId, issued.refresh_token);
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body.error).toBe("invalid_grant");
      expect(body.access_token).toBeUndefined();
      expect(sign).not.toHaveBeenCalled();
      expect(store.touchOAuthRefreshToken).toHaveBeenCalledWith(
        issued.refresh_token,
        "steve@example.com",
        issuanceTx,
      );
    },
  );

  it("mints nothing when the code owner changes after membership validation", async () => {
    const { clientId, code } = await authorizedCode();
    checkCredentialOrgMembershipMock.mockImplementationOnce(async () => {
      const row = codes.get(code);
      row.ownerEmail = "renamed@example.test";
      row.issuedForEmail = row.ownerEmail;
      return "member";
    });
    const token = await import("./oauth-token.js");
    const sign = vi.spyOn(token, "signMcpOAuthAccessToken");

    const response = await exchange(clientId, code);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe("invalid_grant");
    expect(body.access_token).toBeUndefined();
    expect(sign).not.toHaveBeenCalled();
    expect(codes.get(code).consumedAt).toBeNull();
    expect(refreshRows.size).toBe(0);
  });

  it("refuses and consumes an authorization code once the user has left", async () => {
    const { clientId, code } = await authorizedCode();
    checkCredentialOrgMembershipMock.mockResolvedValue("not-member");

    const res = await exchange(clientId, code);

    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("invalid_grant");
    expect(codes.get(code)?.consumedAt).toBeTruthy();
    expect(refreshRows.size).toBe(0);
  });

  it("answers a retryable 503 without minting when refusal cannot consume the code", async () => {
    const { clientId, code } = await authorizedCode();
    checkCredentialOrgMembershipMock.mockResolvedValue("not-member");
    const store = await import("./oauth-store.js");
    vi.mocked(store.consumeOAuthCode).mockRejectedValueOnce(
      new Error("Synthetic refusal consumption failure"),
    );
    const token = await import("./oauth-token.js");
    const sign = vi.spyOn(token, "signMcpOAuthAccessToken");

    const failed = await exchange(clientId, code);
    const body = await failed.json();
    expect(failed.status).toBe(503);
    expect(failed.headers.get("retry-after")).toBe("5");
    expect(body.error).toBe("temporarily_unavailable");
    expect(body.access_token).toBeUndefined();
    expect(body.refresh_token).toBeUndefined();
    expect(sign).not.toHaveBeenCalled();
    expect(codes.get(code).consumedAt).toBeNull();
    expect(refreshRows.size).toBe(0);

    const retried = await exchange(clientId, code);
    expect(retried.status).toBe(400);
    expect((await retried.json()).error).toBe("invalid_grant");
    expect(codes.get(code).consumedAt).toBeTruthy();
    expect(sign).not.toHaveBeenCalled();
    expect(refreshRows.size).toBe(0);
  });

  it("keeps an authorization code redeemable when membership cannot be checked", async () => {
    const { clientId, code } = await authorizedCode();
    checkCredentialOrgMembershipMock.mockResolvedValueOnce("unavailable");

    const unavailable = await exchange(clientId, code);
    expect(unavailable.status).toBe(503);
    expect(codes.get(code)?.consumedAt).toBeFalsy();
    expect(refreshRows.size).toBe(0);

    expect((await exchange(clientId, code)).status).toBe(200);
  });
});
