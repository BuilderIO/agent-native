import { mockEvent, type H3Event } from "h3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const resolveSecretPairsMock = vi.hoisted(() => vi.fn());
const CredentialStoreUnavailableErrorMock = vi.hoisted(
  () =>
    class CredentialStoreUnavailableErrorMock extends Error {
      readonly errorCode = "credential_store_unavailable";
      readonly retryable = true;
    },
);
const McpOAuthRegistrationUnsupportedErrorMock = vi.hoisted(
  () =>
    class McpOAuthRegistrationUnsupportedErrorMock extends Error {
      readonly issuer?: string;
      readonly authorizationServerUrl?: string;

      constructor(details: {
        issuer?: string;
        authorizationServerUrl?: string;
      }) {
        super("MCP OAuth dynamic client registration is unsupported");
        this.name = "McpOAuthRegistrationUnsupportedError";
        this.issuer = details.issuer;
        this.authorizationServerUrl = details.authorizationServerUrl;
      }
    },
);

vi.mock("../server/credential-provider.js", () => ({
  CredentialStoreUnavailableError: CredentialStoreUnavailableErrorMock,
  resolveSecretPairs: resolveSecretPairsMock,
}));

const callbackMocks = vi.hoisted(() => ({
  addOAuthRemoteServer: vi.fn(),
  finishMcpOAuthAuthorization: vi.fn(),
  getH3App: vi.fn(),
  getOrgContext: vi.fn(),
  getSession: vi.fn(),
  listRemoteServers: vi.fn(),
  readMcpOAuthCredentials: vi.fn(),
  replaceOAuthRemoteServer: vi.fn(),
  resolveMcpOAuthAuthorizationServerDiscovery: vi.fn(),
  resolveMcpOAuthAuthorizationServerUrl: vi.fn(),
  startMcpOAuthAuthorization: vi.fn(),
  validateMcpOAuthCallbackIssuer: vi.fn(),
}));

afterEach(() => resolveSecretPairsMock.mockReset());

vi.mock("../server/auth.js", () => ({
  getSession: callbackMocks.getSession,
  safeReturnPath: (value: string) => value,
}));

vi.mock("../org/context.js", () => ({
  getOrgContext: callbackMocks.getOrgContext,
}));

vi.mock("../server/framework-request-handler.js", () => ({
  getH3App: callbackMocks.getH3App,
}));

vi.mock("./oauth-client.js", () => ({
  finishMcpOAuthAuthorization: callbackMocks.finishMcpOAuthAuthorization,
  isGoogleWorkspaceMcpServer: () => false,
  McpOAuthRegistrationUnsupportedError:
    McpOAuthRegistrationUnsupportedErrorMock,
  readMcpOAuthCredentials: callbackMocks.readMcpOAuthCredentials,
  resolveMcpOAuthAuthorizationServerDiscovery:
    callbackMocks.resolveMcpOAuthAuthorizationServerDiscovery,
  resolveMcpOAuthAuthorizationServerUrl:
    callbackMocks.resolveMcpOAuthAuthorizationServerUrl,
  startMcpOAuthAuthorization: callbackMocks.startMcpOAuthAuthorization,
  validateMcpOAuthCallbackIssuer: callbackMocks.validateMcpOAuthCallbackIssuer,
}));

vi.mock("./remote-store.js", () => ({
  addOAuthRemoteServer: callbackMocks.addOAuthRemoteServer,
  listRemoteServers: callbackMocks.listRemoteServers,
  normalizeServerName: (value: string) => value.trim(),
  replaceOAuthRemoteServer: callbackMocks.replaceOAuthRemoteServer,
  validateRemoteUrl: (value: string) => {
    try {
      return { ok: true, url: new URL(value) };
    } catch {
      return { ok: false, error: "MCP server URL is invalid." };
    }
  },
}));

import { resetAppConfigForTests } from "../app-config/store.js";
import {
  DEFAULT_MCP_INTEGRATIONS,
  mcpUrlRequiresOrganizationScope,
} from "../client/resources/mcp-integration-catalog.js";
import { CredentialStoreUnavailableError } from "../server/credential-provider.js";
import {
  SessionResolutionUnavailableError,
  SessionResolutionLookupError,
} from "../server/session-resolution-errors.js";
import { ForbiddenError } from "../sharing/errors.js";
import { McpOAuthRegistrationUnsupportedError } from "./oauth-client.js";
import {
  bindMcpOAuthAuthorizationScope,
  clearMcpOAuthFlowCookies,
  isValidMcpOAuthFlow,
  mcpOAuthStartFailureResponse,
  readMcpOAuthFlowCookie,
  redirectWithStagedCookies,
  resolveMcpOAuthStartError,
  resolveMcpOAuthScope,
  describeMcpOAuthScopeViolation,
  resolveTrustedMcpOAuthAuthorizationScope,
  resolveManagedMcpOAuthClient,
  resolveMcpOAuthReturnPath,
  mountMcpOAuthRoutes,
  setMcpOAuthFlowCookie,
  stripMcpOAuthAppBasePath,
  wantsHtmlResponse,
  type McpOAuthFlow,
} from "./oauth-routes.js";

describe("trusted MCP OAuth authorization scopes", () => {
  it("pins Builder Publish to its read-only scope", () => {
    expect(
      resolveTrustedMcpOAuthAuthorizationScope(
        new URL("https://mcp.builder.io/mcp/publish"),
      ),
    ).toBe("mcp:publish:read");
    expect(
      resolveTrustedMcpOAuthAuthorizationScope(
        new URL("https://mcp.builder.io/mcp/publish/"),
      ),
    ).toBe("mcp:publish:read");
    expect(
      resolveTrustedMcpOAuthAuthorizationScope(
        new URL("https://mcp.builder.io/mcp/fusion"),
      ),
    ).toBeUndefined();
  });

  it("requires Builder Publish connections to use organization scope", () => {
    const serverUrl = new URL("https://mcp.builder.io/mcp/publish");

    expect(resolveMcpOAuthScope(serverUrl, "user")).toEqual({
      ok: false,
      violation: "organization-scope-required",
    });
    expect(resolveMcpOAuthScope(serverUrl, undefined)).toEqual({
      ok: false,
      violation: "organization-scope-required",
    });
    expect(resolveMcpOAuthScope(serverUrl, "org")).toEqual({
      ok: true,
      scope: "org",
    });
  });

  it("explains each violated scope constraint in its own direction", () => {
    const orgOnly = describeMcpOAuthScopeViolation(
      "organization-scope-required",
    );
    const personalOnly = describeMcpOAuthScopeViolation(
      "personal-scope-required",
    );

    expect(orgOnly).not.toBe(personalOnly);
    expect(orgOnly).toMatch(/set up for your workspace/i);
    expect(orgOnly).toMatch(/owner or admin/i);
    expect(orgOnly).not.toMatch(/personal connection/i);
    expect(personalOnly).toMatch(/personal connection/i);
    expect(personalOnly).not.toMatch(/set up for your workspace/i);

    for (const message of [orgOnly, personalOnly]) {
      expect(message).not.toMatch(/managed mcp oauth/i);
      expect(message).not.toMatch(/scope/i);
    }
  });

  it("records the trusted read scope when the token response omits scope", () => {
    const credentials = {
      serverUrl: "https://mcp.builder.io/mcp/publish",
      clientInformation: { client_id: "builder-client" },
      tokens: { access_token: "builder-token" },
    };

    expect(
      bindMcpOAuthAuthorizationScope(
        { authorizationScope: "mcp:publish:read" },
        credentials,
      ).tokens.scope,
    ).toBe("mcp:publish:read");
  });
});

const baseFlow: McpOAuthFlow = {
  name: "linear",
  url: "https://mcp.example.com/mcp",
  scope: "user",
  scopeId: "alice@example.com",
  owner: "alice@example.com",
  redirectUri:
    "https://app.example.com/_agent-native/mcp/servers/oauth/callback",
  state: "<STATE>",
  codeVerifier: "<CODE_VERIFIER>",
  clientInformation: { client_id: "mcp-client-test" },
  expiresAt: Date.now() + 60_000,
};

const persistedServer = {
  id: "mcp-linear",
  name: "linear",
  url: baseFlow.url,
  createdAt: Date.now(),
};

describe("MCP OAuth callback flow validation", () => {
  beforeEach(() => {
    vi.stubEnv("BETTER_AUTH_SECRET", "oauth-routes-test-secret");
    callbackMocks.addOAuthRemoteServer.mockReset();
    callbackMocks.finishMcpOAuthAuthorization.mockReset();
    callbackMocks.getH3App.mockReset();
    callbackMocks.getOrgContext.mockReset().mockResolvedValue(null);
    callbackMocks.getSession
      .mockReset()
      .mockResolvedValue({ email: "alice@example.com" });
    callbackMocks.listRemoteServers.mockReset();
    callbackMocks.readMcpOAuthCredentials.mockReset();
    callbackMocks.replaceOAuthRemoteServer.mockReset();
    callbackMocks.resolveMcpOAuthAuthorizationServerDiscovery.mockReset();
    callbackMocks.resolveMcpOAuthAuthorizationServerUrl.mockReset();
    callbackMocks.startMcpOAuthAuthorization.mockReset();
    callbackMocks.validateMcpOAuthCallbackIssuer.mockReset();
    callbackMocks.finishMcpOAuthAuthorization.mockResolvedValue({
      credentials: {
        serverUrl: baseFlow.url,
        clientInformation: baseFlow.clientInformation,
        tokens: { access_token: "access-token", token_type: "bearer" },
      },
    });
    callbackMocks.addOAuthRemoteServer.mockResolvedValue({
      ok: true,
      server: persistedServer,
    });
  });

  describe.each(["start", "callback"] as const)(
    "%s identity failures",
    (phase) => {
      describe.each(["session", "org"] as const)("%s lookup", (boundary) => {
        it.each(["transient", "permanent", "forbidden"] as const)(
          "preserves %s failures before OAuth work",
          async (kind) => {
            const cause = Object.assign(
              new Error("fake private OAuth membership failure"),
              { code: "57014" },
            );
            const failure =
              kind === "transient"
                ? new SessionResolutionUnavailableError({ cause })
                : kind === "permanent"
                  ? new SessionResolutionLookupError(cause)
                  : new ForbiddenError();
            const routes: Array<{ handler: (event: H3Event) => unknown }> = [];
            callbackMocks.getH3App.mockReturnValue({
              use: (_base: string, handler: (event: H3Event) => unknown) =>
                routes.push({ handler }),
            });
            callbackMocks.getSession.mockResolvedValue({
              email: "alice@example.com",
            });
            callbackMocks.getOrgContext.mockResolvedValue({
              email: "alice@example.com",
              orgId: "org-acme",
              role: "owner",
            });
            callbackMocks[
              boundary === "session" ? "getSession" : "getOrgContext"
            ].mockRejectedValue(failure);
            const flow: McpOAuthFlow = {
              ...baseFlow,
              scope: "org",
              scopeId: "org-acme",
              orgId: "org-acme",
              expiresAt: Date.now() + 60_000,
            };
            const writeEvent = mockEvent(
              new Request("https://app.example.com/start"),
            );
            setMcpOAuthFlowCookie(writeEvent, flow, false);
            const cookie = writeEvent.res.headers
              .getSetCookie()
              .map((value) => value.split(";", 1)[0])
              .join("; ");
            const url =
              phase === "start"
                ? "https://app.example.com/start?name=linear&url=https%3A%2F%2Fmcp.example.com%2Fmcp&scope=org"
                : `https://app.example.com/callback?state=${encodeURIComponent(flow.state)}&code=fake-code`;
            const event = mockEvent(new Request(url, { headers: { cookie } }));
            const reconfigure = vi.fn(async () => true);
            mountMcpOAuthRoutes({}, { reconfigure });
            const handler = routes[0]?.handler;
            if (!handler) throw new Error("Missing OAuth test route");
            await expect(Promise.resolve(handler(event))).rejects.toBe(failure);
            expect(event.res.headers.getSetCookie()).toEqual([]);
            expect(
              callbackMocks.startMcpOAuthAuthorization,
            ).not.toHaveBeenCalled();
            expect(
              callbackMocks.finishMcpOAuthAuthorization,
            ).not.toHaveBeenCalled();
            expect(callbackMocks.addOAuthRemoteServer).not.toHaveBeenCalled();
            expect(
              callbackMocks.replaceOAuthRemoteServer,
            ).not.toHaveBeenCalled();
            expect(reconfigure).not.toHaveBeenCalled();
            if (
              phase === "callback" &&
              boundary === "org" &&
              kind === "transient"
            ) {
              callbackMocks.getOrgContext.mockResolvedValue({
                email: "alice@example.com",
                orgId: "org-acme",
                role: "owner",
              });
              const retry = mockEvent(
                new Request(url, { headers: { cookie } }),
              );
              const result = await handler(retry);
              expect(result).toBeInstanceOf(Response);
              expect(
                callbackMocks.finishMcpOAuthAuthorization,
              ).toHaveBeenCalledTimes(1);
              expect(callbackMocks.addOAuthRemoteServer).toHaveBeenCalledWith(
                "org",
                "org-acme",
                expect.objectContaining({ name: flow.name, url: flow.url }),
              );
              expect(reconfigure).toHaveBeenCalledTimes(1);
            }
          },
        );
      });
    },
  );

  it("rejects anonymous OAuth starts before org lookup or MCP work", async () => {
    const routes: Array<{ handler: (event: H3Event) => unknown }> = [];
    callbackMocks.getH3App.mockReturnValue({
      use: (_base: string, handler: (event: H3Event) => unknown) => {
        routes.push({ handler });
      },
    });
    callbackMocks.getSession.mockResolvedValue({
      email: "anon-visitor@agent-native.com",
    });
    const reconfigure = vi.fn();
    mountMcpOAuthRoutes({}, { reconfigure });

    const event = mockEvent(
      new Request(
        "https://app.example.com/start?name=linear&url=https%3A%2F%2Fmcp.example.com%2Fmcp",
      ),
    );
    await routes[0]!.handler(event);

    expect(event.res.status).toBe(401);
    expect(callbackMocks.getOrgContext).not.toHaveBeenCalled();
    expect(callbackMocks.startMcpOAuthAuthorization).not.toHaveBeenCalled();
    expect(reconfigure).not.toHaveBeenCalled();
  });

  it("rejects anonymous OAuth callbacks before resolving or persisting credentials", async () => {
    callbackMocks.getSession.mockResolvedValue({
      email: "anon-visitor@agent-native.com",
    });
    const reconfigure = vi.fn(async () => true);
    const { event } = await invokeCallback(baseFlow, {}, reconfigure);

    expect(event.res.status).toBe(401);
    expect(callbackMocks.getOrgContext).not.toHaveBeenCalled();
    expect(callbackMocks.finishMcpOAuthAuthorization).not.toHaveBeenCalled();
    expect(callbackMocks.addOAuthRemoteServer).not.toHaveBeenCalled();
    expect(callbackMocks.replaceOAuthRemoteServer).not.toHaveBeenCalled();
    expect(reconfigure).not.toHaveBeenCalled();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("passes an OAuth metadata hint through the start route", async () => {
    const routes: Array<{ handler: (event: H3Event) => unknown }> = [];
    callbackMocks.getH3App.mockReturnValue({
      use: (_base: string, handler: (event: H3Event) => unknown) => {
        routes.push({ handler });
      },
    });
    callbackMocks.resolveMcpOAuthAuthorizationServerDiscovery.mockResolvedValue(
      {
        authorizationServerUrl: "https://auth.example.com/tenant",
        authorizationServerMetadata: {
          issuer: "https://auth.example.com/tenant",
          authorization_endpoint: "https://auth.example.com/authorize",
          token_endpoint: "https://auth.example.com/token",
          registration_endpoint: "https://auth.example.com/register",
        },
      },
    );
    callbackMocks.startMcpOAuthAuthorization.mockResolvedValue({
      authorizationUrl: new URL("https://auth.example.com/authorize"),
      codeVerifier: "<CODE_VERIFIER>",
      state: "<STATE>",
      clientInformation: { client_id: "mcp-client" },
    });
    mountMcpOAuthRoutes({}, { reconfigure: vi.fn() });

    const event = mockEvent(
      new Request(
        "https://app.example.com/start?name=linear&url=https%3A%2F%2Fmcp.example.com%2Fmcp&oauthMetadataUrl=https%3A%2F%2Fauth.example.com%2F.well-known%2Fcustom",
      ),
    );
    await routes[0]!.handler(event);

    expect(
      callbackMocks.resolveMcpOAuthAuthorizationServerDiscovery,
    ).toHaveBeenCalledWith("https://auth.example.com/.well-known/custom");
    expect(callbackMocks.startMcpOAuthAuthorization).toHaveBeenCalledWith(
      expect.objectContaining({
        discoveryState: {
          authorizationServerUrl: "https://auth.example.com/tenant",
          authorizationServerMetadata: {
            issuer: "https://auth.example.com/tenant",
            authorization_endpoint: "https://auth.example.com/authorize",
            token_endpoint: "https://auth.example.com/token",
            registration_endpoint: "https://auth.example.com/register",
          },
        },
      }),
    );
  });

  it("continues Gong org OAuth through dynamic registration without Manual credentials", async () => {
    const routes: Array<{ handler: (event: H3Event) => unknown }> = [];
    callbackMocks.getH3App.mockReturnValue({
      use: (_base: string, handler: (event: H3Event) => unknown) => {
        routes.push({ handler });
      },
    });
    callbackMocks.getOrgContext.mockResolvedValue({
      orgId: "org-acme",
      role: "owner",
    });
    callbackMocks.startMcpOAuthAuthorization.mockResolvedValue({
      authorizationUrl: new URL("https://app.gong.io/oauth2/authorize"),
      codeVerifier: "<CODE_VERIFIER>",
      state: "<STATE>",
      clientInformation: { client_id: "gong-dynamic-client" },
    });
    resolveSecretPairsMock.mockReset().mockImplementation(async () => null);
    mountMcpOAuthRoutes({}, { reconfigure: vi.fn() });

    const result = await routes[0]!.handler(
      mockEvent(
        new Request(
          "https://app.example.com/start?name=Gong&url=https%3A%2F%2Fmcp.gong.io%2Fmcp&scope=org&orgId=org-acme",
        ),
      ),
    );

    expect(result).toBeInstanceOf(Response);
    expect((result as Response).status).toBe(302);
    expect(callbackMocks.startMcpOAuthAuthorization).toHaveBeenCalledWith(
      expect.objectContaining({
        serverUrl: "https://mcp.gong.io/mcp",
      }),
    );
  });

  describe("workspace callback URIs", () => {
    async function startWorkspaceOAuth(
      serverUrl: string,
      extraQuery = "",
      acceptHtml = false,
      acceptLanguage?: string,
    ) {
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      const routes: Array<{ handler: (event: H3Event) => unknown }> = [];
      callbackMocks.getH3App.mockReturnValue({
        use: (_base: string, handler: (event: H3Event) => unknown) => {
          routes.push({ handler });
        },
      });
      callbackMocks.startMcpOAuthAuthorization.mockResolvedValue({
        authorizationUrl: new URL("https://auth.example.com/authorize"),
        codeVerifier: "<CODE_VERIFIER>",
        state: "<STATE>",
        clientInformation: { client_id: "mcp-client" },
      });
      mountMcpOAuthRoutes({}, { reconfigure: vi.fn() });
      // h3 strips the mount prefix; the original path stays on the context.
      const event = mockEvent(
        new Request(
          `https://app.example.com/start?name=remote&url=${encodeURIComponent(serverUrl)}&scope=user${extraQuery}`,
          {
            headers: {
              host: "app.example.com",
              "x-forwarded-proto": "https",
              ...(acceptHtml ? { accept: "text/html" } : {}),
              ...(acceptLanguage ? { "accept-language": acceptLanguage } : {}),
            },
          },
        ),
      );
      event.context._mountedPathname =
        "/dispatch/_agent-native/mcp/servers/oauth/start";
      const result = await routes[0]!.handler(event);
      const redirectUrl =
        callbackMocks.startMcpOAuthAuthorization.mock.calls[0]?.[0]
          ?.redirectUrl;
      return { event, result, redirectUrl };
    }

    it("keeps dynamically registered clients on the starting app's mount", async () => {
      const { result, redirectUrl } = await startWorkspaceOAuth(
        "https://mcp.granola.ai/mcp",
      );

      expect((result as Response).status).toBe(302);
      expect(redirectUrl).toBe(
        "https://app.example.com/dispatch/_agent-native/mcp/servers/oauth/callback",
      );
    });

    it("rejects a supplied root callback for a dynamically registered client", async () => {
      const { event } = await startWorkspaceOAuth(
        "https://mcp.granola.ai/mcp",
        `&redirect_uri=${encodeURIComponent("https://app.example.com/_agent-native/mcp/servers/oauth/callback")}`,
      );

      expect(event.res.status).toBe(400);
      expect(callbackMocks.startMcpOAuthAuthorization).not.toHaveBeenCalled();
    });

    it("keeps pre-registered managed clients on the shared root callback", async () => {
      resolveSecretPairsMock.mockResolvedValue([
        "hubspot-id",
        "hubspot-secret",
      ]);

      const { result, redirectUrl } = await startWorkspaceOAuth(
        "https://mcp.hubspot.com/",
      );

      expect((result as Response).status).toBe(302);
      expect(redirectUrl).toBe(
        "https://app.example.com/_agent-native/mcp/servers/oauth/callback",
      );
    });

    it("returns to the integration that started OAuth when HubSpot setup is missing", async () => {
      resolveSecretPairsMock.mockResolvedValue(null);

      const { result } = await startWorkspaceOAuth(
        "https://mcp.hubspot.com/",
        `&return=${encodeURIComponent("/dispatch/settings/integrations?tab=mcp")}`,
        true,
        "fr-FR",
      );

      expect((result as Response).status).toBe(400);
      const html = await (result as Response).text();
      expect(html).toContain('href="/dispatch/settings/integrations?tab=mcp"');
      expect(html).toContain("Retour à l’application");
      expect(callbackMocks.startMcpOAuthAuthorization).not.toHaveBeenCalled();
    });

    it("uses a mount-aware integrations fallback when the return path is missing", async () => {
      resolveSecretPairsMock.mockResolvedValue(null);

      const { result } = await startWorkspaceOAuth(
        "https://mcp.hubspot.com/",
        "",
        true,
      );

      const html = await (result as Response).text();
      expect(html).toContain('href="/dispatch/settings/integrations"');
      expect(callbackMocks.startMcpOAuthAuthorization).not.toHaveBeenCalled();
    });

    it("uses the app mount when an optional managed client falls back to dynamic registration", async () => {
      resolveSecretPairsMock.mockResolvedValue(null);

      const { redirectUrl } = await startWorkspaceOAuth(
        "https://mcp.gong.io/mcp",
      );

      expect(redirectUrl).toBe(
        "https://app.example.com/dispatch/_agent-native/mcp/servers/oauth/callback",
      );
    });
  });

  it("reuses the authorization server from a saved OAuth grant", async () => {
    const routes: Array<{ handler: (event: H3Event) => unknown }> = [];
    callbackMocks.getH3App.mockReturnValue({
      use: (_base: string, handler: (event: H3Event) => unknown) => {
        routes.push({ handler });
      },
    });
    callbackMocks.listRemoteServers.mockResolvedValue([
      { ...persistedServer, oauthSecretKey: "mcp_oauth:stored" },
    ]);
    callbackMocks.readMcpOAuthCredentials.mockResolvedValue({
      discoveryState: {
        authorizationServerUrl: "https://auth.example.com/tenant",
      },
    });
    callbackMocks.startMcpOAuthAuthorization.mockResolvedValue({
      authorizationUrl: new URL("https://auth.example.com/authorize"),
      codeVerifier: "<CODE_VERIFIER>",
      state: "<STATE>",
      clientInformation: { client_id: "mcp-client" },
    });
    mountMcpOAuthRoutes({}, { reconfigure: vi.fn() });

    const event = mockEvent(
      new Request(
        "https://app.example.com/start?serverId=mcp-linear&scope=user",
      ),
    );
    await routes[0]!.handler(event);

    expect(callbackMocks.readMcpOAuthCredentials).toHaveBeenCalledWith({
      key: "mcp_oauth:stored",
      scope: "user",
      scopeId: "alice@example.com",
      serverUrl: baseFlow.url,
    });
    expect(callbackMocks.startMcpOAuthAuthorization).toHaveBeenCalledWith(
      expect.objectContaining({
        discoveryState: {
          authorizationServerUrl: "https://auth.example.com/tenant",
        },
      }),
    );
  });

  it("returns to integrations when OAuth saved credentials do not connect", () => {
    expect(resolveMcpOAuthReturnPath(false, { ...baseFlow })).toBe(
      "/settings/integrations",
    );
  });

  it("preserves a supplied return route after a successful OAuth connection", () => {
    expect(
      resolveMcpOAuthReturnPath(true, {
        ...baseFlow,
        returnUrl: "/chat?thread=meeting-actions",
      }),
    ).toBe("/chat?thread=meeting-actions");
    expect(resolveMcpOAuthReturnPath(true, { ...baseFlow })).toBe(
      "/settings/integrations?connected=mcp-linear",
    );
  });

  it("preserves the connection completion page for popup OAuth flows", () => {
    expect(
      resolveMcpOAuthReturnPath(true, {
        ...baseFlow,
        returnUrl:
          "/_agent-native/oauth/popup?complete=workspace-connection&resume=8d1bd7cf-419e-4ff0-8545-19dedb819154",
      }),
    ).toBe(
      "/_agent-native/oauth/popup?complete=workspace-connection&resume=8d1bd7cf-419e-4ff0-8545-19dedb819154",
    );
  });

  it("carries staged cookies on native redirects", () => {
    const event = {
      res: { headers: new Headers() },
    } as unknown as H3Event;
    event.res.headers.append(
      "set-cookie",
      "an_mcp_oauth_flow=encrypted-flow; Path=/; HttpOnly",
    );

    const response = redirectWithStagedCookies(
      event,
      "https://mcp-auth.example.com/oauth/authorize",
    );

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://mcp-auth.example.com/oauth/authorize",
    );
    expect(response.headers.get("set-cookie")).toContain(
      "an_mcp_oauth_flow=encrypted-flow",
    );
  });

  it("round-trips large flow state in browser-safe cookie chunks", () => {
    const flow = {
      ...baseFlow,
      discoveryState: {
        authorizationServerUrl: "https://mcp-auth.example.com",
        authorizationServerMetadata: {
          issuer: "https://mcp-auth.example.com",
          authorization_endpoint:
            "https://mcp-auth.example.com/oauth2/authorize",
          token_endpoint: "https://mcp-auth.example.com/oauth2/token",
          registration_endpoint: "https://mcp-auth.example.com/oauth2/register",
          scopes_supported: Array.from(
            { length: 160 },
            (_, index) => `scope-${index}`,
          ),
        },
      },
    } satisfies McpOAuthFlow;
    const writeEvent = mockEvent(new Request("http://app.example.com"));

    setMcpOAuthFlowCookie(writeEvent, flow, false);

    const setCookies = writeEvent.res.headers.getSetCookie();
    expect(setCookies.length).toBeGreaterThan(1);
    expect(
      setCookies.every((cookie) => Buffer.byteLength(cookie) < 4_096),
    ).toBe(true);

    const readEvent = eventWithCookies(setCookies);
    expect(readMcpOAuthFlowCookie(readEvent)).toEqual(flow);
  });

  it("continues to read the legacy single-cookie flow format", () => {
    const writeEvent = mockEvent(new Request("http://app.example.com"));
    setMcpOAuthFlowCookie(writeEvent, baseFlow, false);
    const setCookies = writeEvent.res.headers.getSetCookie();

    expect(setCookies).toHaveLength(1);
    expect(readMcpOAuthFlowCookie(eventWithCookies(setCookies))).toEqual(
      baseFlow,
    );
  });

  it("rejects an invalid chunk marker instead of reading a flow", () => {
    const event = mockEvent(
      new Request("http://app.example.com", {
        headers: { cookie: "an_mcp_oauth_flow=__chunked__1" },
      }),
    );

    expect(readMcpOAuthFlowCookie(event)).toBeNull();
  });

  it("rejects flow state that exceeds the bounded chunk count", () => {
    const event = mockEvent(new Request("http://app.example.com"));

    expect(() =>
      setMcpOAuthFlowCookie(
        event,
        { ...baseFlow, description: "x".repeat(12_000) },
        false,
      ),
    ).toThrow("MCP OAuth flow state exceeds the cookie size limit.");
    expect(event.res.headers.getSetCookie()).toHaveLength(0);
  });

  it("deletes the primary flow cookie and every bounded chunk", () => {
    const event = mockEvent(new Request("http://app.example.com"));

    clearMcpOAuthFlowCookies(event);

    const deletedCookies = event.res.headers.getSetCookie();
    expect(deletedCookies).toHaveLength(9);
    expect(deletedCookies.map(cookieName)).toEqual([
      "an_mcp_oauth_flow",
      "an_mcp_oauth_flow.1",
      "an_mcp_oauth_flow.2",
      "an_mcp_oauth_flow.3",
      "an_mcp_oauth_flow.4",
      "an_mcp_oauth_flow.5",
      "an_mcp_oauth_flow.6",
      "an_mcp_oauth_flow.7",
      "an_mcp_oauth_flow.8",
    ]);
    expect(deletedCookies.every((cookie) => cookie.includes("Max-Age=0"))).toBe(
      true,
    );
  });

  it("binds a user flow to the initiating user without requiring an org", () => {
    expect(
      isValidMcpOAuthFlow(baseFlow, "alice@example.com", undefined, "<STATE>"),
    ).toBe(true);
    expect(
      isValidMcpOAuthFlow(baseFlow, "bob@example.com", undefined, "<STATE>"),
    ).toBe(false);
    expect(
      isValidMcpOAuthFlow(
        baseFlow,
        "alice@example.com",
        "org-other",
        "<STATE>",
      ),
    ).toBe(true);
    expect(
      isValidMcpOAuthFlow(
        { ...baseFlow, orgId: "org-acme" },
        "alice@example.com",
        "org-acme",
        "<STATE>",
      ),
    ).toBe(false);
  });

  it("binds an organization flow to the initiating organization", () => {
    const orgFlow: McpOAuthFlow = {
      ...baseFlow,
      scope: "org",
      scopeId: "org-acme",
      orgId: "org-acme",
    };

    expect(
      isValidMcpOAuthFlow(orgFlow, "alice@example.com", "org-acme", "<STATE>"),
    ).toBe(true);
    expect(
      isValidMcpOAuthFlow(orgFlow, "alice@example.com", "org-other", "<STATE>"),
    ).toBe(false);
  });

  it("rejects expired or replayed state", () => {
    expect(
      isValidMcpOAuthFlow(
        { ...baseFlow, expiresAt: Date.now() - 1 },
        "alice@example.com",
        undefined,
        "<STATE>",
      ),
    ).toBe(false);
    expect(
      isValidMcpOAuthFlow(
        baseFlow,
        "alice@example.com",
        undefined,
        "<OTHER_STATE>",
      ),
    ).toBe(false);
  });

  it("accepts the shared Google callback for workspace MCP OAuth", () => {
    expect(
      isValidMcpOAuthFlow(
        {
          ...baseFlow,
          redirectUri: "https://app.example.com/_agent-native/google/callback",
        },
        "alice@example.com",
        undefined,
        "<STATE>",
      ),
    ).toBe(true);
  });
});

describe("managed MCP OAuth clients", () => {
  it("strips the mounted app path before getAppUrl prefixes it", () => {
    expect(
      stripMcpOAuthAppBasePath(
        "/workspace/settings/integrations?connected=mcp-linear",
        "/workspace",
      ),
    ).toBe("/settings/integrations?connected=mcp-linear");
    expect(
      stripMcpOAuthAppBasePath("/settings/integrations", "/workspace"),
    ).toBe("/settings/integrations");
    expect(
      stripMcpOAuthAppBasePath("/workspace?connected=1", "/workspace"),
    ).toBe("/?connected=1");
    expect(stripMcpOAuthAppBasePath("/workspace#tab", "/workspace")).toBe(
      "/#tab",
    );
  });

  it("rejects organization scope for managed MCP OAuth servers", () => {
    expect(
      resolveMcpOAuthScope(new URL("https://mcp.hubspot.com"), "org"),
    ).toEqual({ ok: false, violation: "personal-scope-required" });
    expect(
      resolveMcpOAuthScope(new URL("https://mcp.hubspot.com"), "org", {
        allowManagedOrgReconnect: true,
      }),
    ).toEqual({ ok: true, scope: "org" });
    expect(
      resolveMcpOAuthScope(new URL("https://drivemcp.googleapis.com"), "org", {
        allowManagedOrgReconnect: true,
      }),
    ).toEqual({ ok: true, scope: "org" });
    expect(
      resolveMcpOAuthScope(new URL("https://mcp.hubspot.com"), "user"),
    ).toEqual({ ok: true, scope: "user" });
    expect(
      resolveMcpOAuthScope(new URL("https://mcp.example.com"), "org"),
    ).toEqual({ ok: true, scope: "org" });
  });

  it("allows Gong OAuth at personal or organization scope", () => {
    const serverUrl = new URL("https://mcp.gong.io/mcp");

    expect(resolveMcpOAuthScope(serverUrl, "user")).toEqual({
      ok: true,
      scope: "user",
    });
    expect(resolveMcpOAuthScope(serverUrl, "org")).toEqual({
      ok: true,
      scope: "org",
    });
  });

  it("matches the server org-only rule for hand-entered Builder Publish URLs", () => {
    for (const raw of [
      "https://mcp.builder.io/mcp/publish",
      "https://mcp.builder.io/mcp/publish/",
    ]) {
      expect(mcpUrlRequiresOrganizationScope(raw)).toBe(true);
      expect(resolveMcpOAuthScope(new URL(raw), "user").ok).toBe(false);
    }
    for (const raw of [
      "https://mcp.builder.io/mcp/fusion",
      "https://mcp.builder.io/mcp/publish?x=1",
      "https://mcp.builder.io/mcp/publish#frag",
      "https://mcp.example.com/mcp",
    ]) {
      expect(mcpUrlRequiresOrganizationScope(raw)).toBe(false);
      expect(resolveMcpOAuthScope(new URL(raw), "user")).toEqual({
        ok: true,
        scope: "user",
      });
    }
    for (const raw of ["https://mcp.hubspot.com", "not-a-url"]) {
      expect(mcpUrlRequiresOrganizationScope(raw)).toBe(false);
    }
  });

  it("keeps every catalog scope flag in step with what the server enforces", () => {
    for (const integration of DEFAULT_MCP_INTEGRATIONS) {
      if (integration.authMode !== "oauth" || !integration.url) continue;
      const serverUrl = new URL(integration.url);

      expect({
        id: integration.id,
        organizationScopeOnly: integration.organizationScopeOnly === true,
      }).toEqual({
        id: integration.id,
        organizationScopeOnly: !resolveMcpOAuthScope(serverUrl, "user").ok,
      });

      expect({
        id: integration.id,
        urlRequiresOrg: mcpUrlRequiresOrganizationScope(integration.url),
      }).toEqual({
        id: integration.id,
        urlRequiresOrg: !resolveMcpOAuthScope(serverUrl, "user").ok,
      });

      expect({
        id: integration.id,
        managedOAuth: integration.managedOAuth === true,
      }).toEqual({
        id: integration.id,
        managedOAuth: !resolveMcpOAuthScope(serverUrl, "org").ok,
      });
    }
  });

  it("resolves the workspace HubSpot client without exposing its secret to the browser", async () => {
    resolveSecretPairsMock.mockImplementation(
      async ([[clientIdKey, clientSecretKey]]) =>
        clientIdKey === "HUBSPOT_MCP_CLIENT_ID" &&
        clientSecretKey === "HUBSPOT_MCP_CLIENT_SECRET"
          ? ["hubspot-client-id", "hubspot-client-secret"]
          : null,
    );

    await expect(
      resolveManagedMcpOAuthClient(new URL("https://mcp.hubspot.com")),
    ).resolves.toEqual({
      client_id: "hubspot-client-id",
      client_secret: "hubspot-client-secret",
      token_endpoint_auth_method: "client_secret_post",
    });
  });

  it("resolves workspace credentials for a Manual Gong integration", async () => {
    resolveSecretPairsMock.mockImplementation(
      async ([[clientIdKey, clientSecretKey]]) =>
        clientIdKey === "GONG_MCP_CLIENT_ID" &&
        clientSecretKey === "GONG_MCP_CLIENT_SECRET"
          ? ["gong-client-id", "gong-client-secret"]
          : null,
    );

    await expect(
      resolveManagedMcpOAuthClient(new URL("https://mcp.gong.io/mcp")),
    ).resolves.toEqual({
      client_id: "gong-client-id",
      client_secret: "gong-client-secret",
      token_endpoint_auth_method: "client_secret_post",
    });
    expect(resolveSecretPairsMock).toHaveBeenCalledWith(
      [["GONG_MCP_CLIENT_ID", "GONG_MCP_CLIENT_SECRET"]],
      { allowUserScope: false, preferWorkspaceScope: true },
    );
  });

  it("resolves the shared Google client for official Workspace MCP servers", async () => {
    resolveSecretPairsMock.mockImplementation(
      async ([[clientIdKey, clientSecretKey]]) =>
        clientIdKey === "GOOGLE_CLIENT_ID" &&
        clientSecretKey === "GOOGLE_CLIENT_SECRET"
          ? ["google-client-id", "google-client-secret"]
          : null,
    );

    for (const origin of [
      "https://gmailmcp.googleapis.com",
      "https://drivemcp.googleapis.com",
      "https://docsmcp.googleapis.com",
      "https://sheetsmcp.googleapis.com",
      "https://slidesmcp.googleapis.com",
      "https://calendarmcp.googleapis.com",
      "https://chatmcp.googleapis.com",
      "https://people.googleapis.com",
      "https://workspacemcp.googleapis.com",
    ]) {
      await expect(
        resolveManagedMcpOAuthClient(new URL(`${origin}/mcp/v1`)),
      ).resolves.toEqual({
        client_id: "google-client-id",
        client_secret: "google-client-secret",
        token_endpoint_auth_method: "client_secret_post",
      });
      expect(resolveMcpOAuthScope(new URL(origin), "org")).toEqual({
        ok: false,
        violation: "personal-scope-required",
      });
    }
    expect(resolveSecretPairsMock).toHaveBeenLastCalledWith(
      [["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]],
      { allowUserScope: false, preferWorkspaceScope: true },
    );
  });

  it("does not resolve a managed client for an unrelated MCP server", async () => {
    resolveSecretPairsMock.mockReset();

    await expect(
      resolveManagedMcpOAuthClient(new URL("https://mcp.example.com")),
    ).resolves.toBeUndefined();
    expect(resolveSecretPairsMock).not.toHaveBeenCalled();
  });
});

describe("MCP OAuth start failures", () => {
  it("preserves credential-store outages as retryable service errors", () => {
    const result = resolveMcpOAuthStartError(
      new CredentialStoreUnavailableError("database timeout"),
    );

    expect(result).toEqual({
      status: 503,
      body: {
        error: "database timeout",
        errorCode: "credential_store_unavailable",
        retryable: true,
      },
    });
  });

  it("keeps remote OAuth failures as client errors", () => {
    expect(resolveMcpOAuthStartError(new Error("discovery failed"))).toEqual({
      status: 400,
      body: {
        error:
          "This MCP server could not start OAuth. Check that the server URL is correct, then try again.",
        errorCode: "oauth_start_failed",
      },
    });
  });

  // GitHub's authorization server advertises no registration_endpoint, so the
  // generic message told users to retry a flow that can never succeed.
  it("names the authorization server that cannot register a client", () => {
    const failure = resolveMcpOAuthStartError(
      new McpOAuthRegistrationUnsupportedError({
        issuer: "https://github.com/login/oauth",
        authorizationServerUrl: "https://github.com/login/oauth",
      }),
    );

    expect(failure.status).toBe(400);
    expect(failure.body.errorCode).toBe(
      "oauth_dynamic_registration_unsupported",
    );
    expect(failure.body.retryable).toBe(false);
    expect(failure.body.error).toContain("github.com/login/oauth");
    expect(failure.body.error).toContain("Authorization: Bearer <token>");
  });

  it("falls back to the authorization server URL when no issuer was published", () => {
    const failure = resolveMcpOAuthStartError(
      new McpOAuthRegistrationUnsupportedError({
        authorizationServerUrl: "https://auth.example.com/tenant/",
      }),
    );

    expect(failure.body.error).toContain("auth.example.com/tenant");
  });

  it("still describes the failure when discovery named no server at all", () => {
    const failure = resolveMcpOAuthStartError(
      new McpOAuthRegistrationUnsupportedError({}),
    );

    expect(failure.body.errorCode).toBe(
      "oauth_dynamic_registration_unsupported",
    );
    expect(failure.body.error).toContain("sign-in provider");
  });
});

describe("MCP OAuth start failure rendering", () => {
  const htmlEvent = () =>
    mockEvent(
      new Request(
        "http://app.example.com/_agent-native/mcp/servers/oauth/start",
        {
          headers: { accept: "text/html,application/xhtml+xml" },
        },
      ),
    );
  const jsonEvent = () =>
    mockEvent(
      new Request(
        "http://app.example.com/_agent-native/mcp/servers/oauth/start",
        {
          headers: { accept: "application/json" },
        },
      ),
    );

  it("recognizes a browser navigation from its Accept header", () => {
    expect(wantsHtmlResponse(htmlEvent())).toBe(true);
    expect(wantsHtmlResponse(jsonEvent())).toBe(false);
  });

  it("renders an HTML page for the popup instead of the raw JSON body", async () => {
    const response = mcpOAuthStartFailureResponse(htmlEvent(), {
      status: 400,
      body: { error: "GitHub cannot register a client.", errorCode: "x" },
    });

    expect(response).toBeInstanceOf(Response);
    const html = await (response as Response).text();
    expect((response as Response).status).toBe(400);
    expect((response as Response).headers.get("content-type")).toContain(
      "text/html",
    );
    expect(html).toContain("GitHub cannot register a client.");
    expect(html).not.toContain('{"error"');
  });

  it("escapes the message it renders", async () => {
    const response = mcpOAuthStartFailureResponse(htmlEvent(), {
      status: 400,
      body: { error: "<img src=x onerror=alert(1)>" },
    });

    const html = await (response as Response).text();
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img");
  });

  it("carries the staged flow-cookie deletion onto the HTML page", async () => {
    const event = htmlEvent();
    clearMcpOAuthFlowCookies(event);
    const staged = event.res.headers.getSetCookie();
    expect(staged.length).toBeGreaterThan(0);

    const response = mcpOAuthStartFailureResponse(event, {
      status: 400,
      body: { error: "MCP OAuth state is invalid or expired." },
    }) as Response;

    expect(response.headers.getSetCookie()).toEqual(staged);
    expect(response.headers.get("content-type")).toContain("text/html");
    await expect(response.text()).resolves.toContain(
      "MCP OAuth state is invalid or expired.",
    );
  });

  it("keeps the JSON body for non-browser callers", () => {
    const event = jsonEvent();
    const response = mcpOAuthStartFailureResponse(event, {
      status: 503,
      body: { error: "store down", errorCode: "credential_store_unavailable" },
    });

    expect(response).toEqual({
      error: "store down",
      errorCode: "credential_store_unavailable",
    });
    expect(event.res.status).toBe(503);
  });
});

function eventWithCookies(setCookies: string[]): H3Event {
  const cookieHeader = setCookies
    .map((cookie) => cookie.split(";", 1)[0])
    .join("; ");
  return mockEvent(
    new Request("http://app.example.com", {
      headers: { cookie: cookieHeader },
    }),
  );
}

async function invokeCallback(
  flow: McpOAuthFlow,
  query: { state?: string; code?: string; error?: string },
  reconfigure: () => Promise<boolean>,
): Promise<{ result: unknown; event: H3Event }> {
  const writeEvent = mockEvent(
    new Request(
      "https://app.example.com/_agent-native/mcp/servers/oauth/start",
    ),
  );
  setMcpOAuthFlowCookie(writeEvent, flow, false);
  const cookie = writeEvent.res.headers
    .getSetCookie()
    .map((value) => value.split(";", 1)[0])
    .join("; ");
  const params = new URLSearchParams({
    state: query.state ?? flow.state,
    ...(query.code === undefined ? { code: "authorization-code" } : {}),
    ...(query.code === undefined ? {} : { code: query.code }),
    ...(query.error === undefined ? {} : { error: query.error }),
  });
  const event = mockEvent(
    new Request(`https://app.example.com/callback?${params.toString()}`, {
      headers: { cookie },
    }),
  );
  const routes: Array<{ handler: (event: H3Event) => unknown }> = [];
  callbackMocks.getH3App.mockReturnValue({
    use: (_base: string, handler: (event: H3Event) => unknown) => {
      routes.push({ handler });
    },
  });
  mountMcpOAuthRoutes({}, { reconfigure });
  return { result: await routes[0]!.handler(event), event };
}

function cookieName(setCookie: string): string {
  return setCookie.slice(0, setCookie.indexOf("="));
}

describe("MCP OAuth relay for framed apps", () => {
  const RELAY = "https://relay.example.test/oauth/relay";
  const RELAY_CALLBACK = `${RELAY}/callback`;
  const relayFlow: McpOAuthFlow = {
    ...baseFlow,
    redirectUri: RELAY_CALLBACK,
    state: "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
  };

  function mountRoutes(reconfigure = vi.fn(async () => true)) {
    const routes: Array<(event: H3Event) => unknown> = [];
    callbackMocks.getH3App.mockReturnValue({
      use: (_base: string, handler: (event: H3Event) => unknown) => {
        routes.push(handler);
      },
    });
    mountMcpOAuthRoutes({}, { reconfigure });
    const handler = routes[0];
    if (!handler) throw new Error("Missing OAuth test route");
    return handler;
  }

  function flowCookie(flow: McpOAuthFlow, crossSite: boolean): string {
    const writeEvent = mockEvent(new Request("https://app.example.com/start"));
    setMcpOAuthFlowCookie(writeEvent, flow, true, { crossSite });
    return writeEvent.res.headers
      .getSetCookie()
      .map((value) => value.split(";", 1)[0])
      .join("; ");
  }

  function redeemRequest(
    flow: McpOAuthFlow,
    headers: Record<string, string>,
    body: Record<string, string> = {
      state: flow.state,
      code: "authorization-code",
    },
  ): H3Event {
    return mockEvent(
      new Request("https://app.example.com/callback", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: flowCookie(flow, true),
          ...headers,
        },
        body: JSON.stringify(body),
      }),
    );
  }

  beforeEach(() => {
    vi.stubEnv("BETTER_AUTH_SECRET", "oauth-routes-test-secret");
    resetAppConfigForTests();
    callbackMocks.getH3App.mockReset();
    callbackMocks.getOrgContext.mockReset().mockResolvedValue(null);
    callbackMocks.getSession
      .mockReset()
      .mockResolvedValue({ email: "alice@example.com" });
    callbackMocks.startMcpOAuthAuthorization.mockReset().mockResolvedValue({
      authorizationUrl: new URL("https://auth.example.com/authorize"),
      codeVerifier: "<CODE_VERIFIER>",
      state: relayFlow.state,
      clientInformation: { client_id: "mcp-dynamic-client" },
    });
    callbackMocks.finishMcpOAuthAuthorization.mockReset().mockResolvedValue({
      credentials: {
        serverUrl: baseFlow.url,
        clientInformation: baseFlow.clientInformation,
        tokens: { access_token: "access-token", token_type: "bearer" },
      },
    });
    callbackMocks.addOAuthRemoteServer
      .mockReset()
      .mockResolvedValue({ ok: true, server: persistedServer });
    callbackMocks.validateMcpOAuthCallbackIssuer.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetAppConfigForTests();
  });

  const START_URL =
    "https://app.example.com/start?name=linear&url=https%3A%2F%2Fmcp.example.com%2Fmcp";

  it("keeps the app-origin redirect when no relay is configured", async () => {
    const handler = mountRoutes();
    const result = await handler(mockEvent(new Request(START_URL)));

    expect((result as Response).status).toBe(302);
    expect(callbackMocks.startMcpOAuthAuthorization).toHaveBeenCalledWith(
      expect.objectContaining({
        redirectUrl: expect.stringMatching(
          /\/_agent-native\/mcp\/servers\/oauth\/callback$/,
        ),
      }),
    );
  });

  it("refuses a relay start the deployment has no relay for", async () => {
    const handler = mountRoutes();
    const event = mockEvent(new Request(`${START_URL}&oauthRelay=1`));
    await handler(event);

    expect(event.res.status).toBe(400);
    expect(callbackMocks.startMcpOAuthAuthorization).not.toHaveBeenCalled();
  });

  it("starts a relay flow as JSON with the relay callback and a cross-site cookie", async () => {
    vi.stubEnv("AGENT_NATIVE_OAUTH_RELAY_URL", RELAY);
    resetAppConfigForTests();
    const handler = mountRoutes();
    const event = mockEvent(new Request(`${START_URL}&oauthRelay=1`));
    const result = await handler(event);

    expect(result).toEqual({
      authorizationUrl: "https://auth.example.com/authorize",
      state: relayFlow.state,
    });
    expect(callbackMocks.startMcpOAuthAuthorization).toHaveBeenCalledWith(
      expect.objectContaining({ redirectUrl: RELAY_CALLBACK }),
    );
    const cookies = event.res.headers.getSetCookie();
    expect(cookies.length).toBeGreaterThan(0);
    for (const cookie of cookies) {
      expect(cookie).toMatch(/SameSite=None/i);
      expect(cookie).toMatch(/Partitioned/i);
    }
  });

  it("rejects a cross-origin relay redeem before any token exchange", async () => {
    vi.stubEnv("AGENT_NATIVE_OAUTH_RELAY_URL", RELAY);
    resetAppConfigForTests();
    const handler = mountRoutes();
    const event = redeemRequest(relayFlow, { "sec-fetch-site": "cross-site" });
    await handler(event);

    expect(event.res.status).toBe(403);
    expect(callbackMocks.finishMcpOAuthAuthorization).not.toHaveBeenCalled();
  });

  it("rejects a redeem whose Origin is another host when fetch metadata is absent", async () => {
    vi.stubEnv("AGENT_NATIVE_OAUTH_RELAY_URL", RELAY);
    resetAppConfigForTests();
    const handler = mountRoutes();
    const event = redeemRequest(relayFlow, {
      origin: "https://attacker.example.test",
    });
    await handler(event);

    expect(event.res.status).toBe(403);
    expect(callbackMocks.finishMcpOAuthAuthorization).not.toHaveBeenCalled();
  });

  it("redeems a same-origin relay result with the relay redirect URI", async () => {
    vi.stubEnv("AGENT_NATIVE_OAUTH_RELAY_URL", RELAY);
    resetAppConfigForTests();
    const reconfigure = vi.fn(async () => true);
    const handler = mountRoutes(reconfigure);
    const result = await handler(
      redeemRequest(relayFlow, { "sec-fetch-site": "same-origin" }),
    );

    expect(result).toEqual({ ok: true, connected: true });
    expect(callbackMocks.finishMcpOAuthAuthorization).toHaveBeenCalledWith(
      expect.objectContaining({
        redirectUrl: RELAY_CALLBACK,
        authorizationCode: "authorization-code",
        codeVerifier: "<CODE_VERIFIER>",
      }),
    );
    expect(reconfigure).toHaveBeenCalledTimes(1);
  });

  it("refuses to redeem a flow that was started on the app callback", async () => {
    vi.stubEnv("AGENT_NATIVE_OAUTH_RELAY_URL", RELAY);
    resetAppConfigForTests();
    const handler = mountRoutes();
    const appFlow = { ...relayFlow, redirectUri: baseFlow.redirectUri };
    const event = redeemRequest(appFlow, { "sec-fetch-site": "same-origin" });
    await handler(event);

    expect(event.res.status).toBe(400);
    expect(callbackMocks.finishMcpOAuthAuthorization).not.toHaveBeenCalled();
  });

  it("refuses to finish a relay flow through the GET callback", async () => {
    vi.stubEnv("AGENT_NATIVE_OAUTH_RELAY_URL", RELAY);
    resetAppConfigForTests();
    const handler = mountRoutes();
    const event = mockEvent(
      new Request(
        `https://app.example.com/callback?state=${relayFlow.state}&code=authorization-code`,
        { headers: { cookie: flowCookie(relayFlow, false) } },
      ),
    );
    await handler(event);

    expect(event.res.status).toBe(400);
    expect(callbackMocks.finishMcpOAuthAuthorization).not.toHaveBeenCalled();
  });

  it("refuses a relay redeem with a state that does not match the flow", async () => {
    vi.stubEnv("AGENT_NATIVE_OAUTH_RELAY_URL", RELAY);
    resetAppConfigForTests();
    const handler = mountRoutes();
    const event = redeemRequest(
      relayFlow,
      { "sec-fetch-site": "same-origin" },
      {
        state: "00000000-0000-4000-8000-000000000000",
        code: "authorization-code",
      },
    );
    await handler(event);

    expect(event.res.status).toBe(400);
    expect(callbackMocks.finishMcpOAuthAuthorization).not.toHaveBeenCalled();
  });
});
