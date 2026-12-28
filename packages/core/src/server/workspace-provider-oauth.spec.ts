import { mockEvent, type H3Event } from "h3";
import { afterEach, describe, expect, it, vi } from "vitest";

const resolveSecretMock = vi.hoisted(() => vi.fn());
const sigmaSecretMocks = vi.hoisted(() => ({
  readAppSecret: vi.fn(),
  readAppSecretMeta: vi.fn(),
  writeAppSecret: vi.fn(),
}));
const callbackMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getOrgContext: vi.fn(),
  saveOAuthTokens: vi.fn(),
  getOAuthTokens: vi.fn().mockResolvedValue(null),
  setOAuthDisplayName: vi.fn(),
  listWorkspaceConnections: vi.fn(),
  upsertWorkspaceConnection: vi.fn(),
  upsertWorkspaceConnectionGrant: vi.fn(),
}));

vi.mock("./credential-provider.js", () => ({
  resolveSecret: (...args: unknown[]) => resolveSecretMock(...args),
}));

vi.mock("../secrets/storage.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../secrets/storage.js")>();
  return {
    ...actual,
    readAppSecret: (...args: unknown[]) =>
      sigmaSecretMocks.readAppSecret(...args),
    readAppSecretMeta: (...args: unknown[]) =>
      sigmaSecretMocks.readAppSecretMeta(...args),
    writeAppSecret: (...args: unknown[]) =>
      sigmaSecretMocks.writeAppSecret(...args),
  };
});

vi.mock("./auth.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./auth.js")>();
  return {
    ...actual,
    getSession: (...args: unknown[]) => callbackMocks.getSession(...args),
  };
});

vi.mock("../org/context.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../org/context.js")>();
  return {
    ...actual,
    getOrgContext: (...args: unknown[]) => callbackMocks.getOrgContext(...args),
  };
});

vi.mock("../oauth-tokens/store.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../oauth-tokens/store.js")>();
  return {
    ...actual,
    saveOAuthTokens: (...args: unknown[]) =>
      callbackMocks.saveOAuthTokens(...args),
    getOAuthTokens: (...args: unknown[]) =>
      callbackMocks.getOAuthTokens(...args),
    setOAuthDisplayName: (...args: unknown[]) =>
      callbackMocks.setOAuthDisplayName(...args),
  };
});

vi.mock("../workspace-connections/store.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../workspace-connections/store.js")>();
  return {
    ...actual,
    listWorkspaceConnections: (...args: unknown[]) =>
      callbackMocks.listWorkspaceConnections(...args),
    upsertWorkspaceConnection: (...args: unknown[]) =>
      callbackMocks.upsertWorkspaceConnection(...args),
    upsertWorkspaceConnectionGrant: (...args: unknown[]) =>
      callbackMocks.upsertWorkspaceConnectionGrant(...args),
  };
});

import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import { getWorkspaceConnectionProvider } from "../connections/catalog.js";
import { OAUTH_ACCOUNT_ALREADY_LINKED_ERROR } from "../connections/oauth-callback-error.js";
import { OAuthAccountOwnedByOtherUserError } from "../oauth-tokens/store.js";
import { decryptSecretValue, encryptSecretValue } from "../secrets/crypto.js";
import { ForbiddenError } from "../sharing/errors.js";
import { decodeOAuthState, encodeOAuthState } from "./google-oauth.js";
import {
  SessionResolutionUnavailableError,
  SessionResolutionLookupError,
} from "./session-resolution-errors.js";
import {
  buildWorkspaceProviderAuthorizationUrl,
  canConnectWorkspaceProviderOAuth,
  exchangeWorkspaceProviderOAuthCode,
  hasWorkspaceProviderOAuthCredentials,
  isGoogleWorkspaceOAuthProvider,
  isWorkspaceProviderOAuthScope,
  isWorkspaceProviderOAuthFlowValid,
  workspaceProviderOAuthFlowInvalidReason,
  mergeWorkspaceOAuthValues,
  oauthFlowFailure,
  handleWorkspaceProviderOAuthStart,
  handleWorkspaceProviderOAuthCallback,
  resolveWorkspaceProviderIdentity,
  resolveWorkspaceProviderIdentities,
  resolveSalesforceOAuthLoginUrl,
  shouldUseRootGoogleOAuthCallback,
  salesforceOAuthEndpoint,
  scopedOAuthAccountId,
  tokenScopes,
  type WorkspaceProviderOAuthFlow,
} from "./workspace-provider-oauth.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  resetAppConfigForTests();
  resolveSecretMock.mockReset();
  sigmaSecretMocks.readAppSecret.mockReset();
  sigmaSecretMocks.readAppSecretMeta.mockReset();
  sigmaSecretMocks.writeAppSecret.mockReset();
  vi.clearAllMocks();
  callbackMocks.getOAuthTokens.mockReset().mockResolvedValue(null);
});

function sigmaStartEvent(apiBaseUrl: string): H3Event {
  const requestUrl = new URL(
    "https://example.test/_agent-native/connections/oauth/sigma/start",
  );
  requestUrl.searchParams.set("appId", "analytics");
  requestUrl.searchParams.set("scope", "user");
  requestUrl.searchParams.set("baseUrl", apiBaseUrl);
  return {
    req: new Request(requestUrl),
    res: { status: 200, headers: new Headers() },
  } as never;
}

function sigmaMetadataResponse(apiBaseUrl: string): Response {
  return new Response(
    JSON.stringify({
      issuer: `${apiBaseUrl}/`,
      authorization_endpoint: `${apiBaseUrl}/mcp/authorize`,
      token_endpoint: `${apiBaseUrl}/mcp/token`,
      registration_endpoint: `${apiBaseUrl}/mcp/register`,
      code_challenge_methods_supported: ["S256"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      response_types_supported: ["code"],
      scopes_supported: ["api:access"],
      token_endpoint_auth_methods_supported: ["none"],
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

describe("workspace provider OAuth", () => {
  it.each([
    {
      name: "unsigned-in",
      signedIn: false,
      orgId: null,
      role: null,
      status: 401,
    },
    { name: "Personal", signedIn: true, orgId: null, role: null, status: 403 },
    {
      name: "non-admin member",
      signedIn: true,
      orgId: "org-acme",
      role: "member",
      status: 403,
    },
  ])(
    "retains the normal $name refusal",
    async ({ signedIn, orgId, role, status }) => {
      const email = "requester@example.test";
      callbackMocks.getSession.mockResolvedValue(signedIn ? { email } : null);
      callbackMocks.getOrgContext.mockResolvedValue({ email, orgId, role });
      const event = mockEvent(
        new Request(
          "https://example.test/_agent-native/connections/oauth/jira/start?appId=brain&scope=organization",
        ),
      );
      await handleWorkspaceProviderOAuthStart(event, "jira");
      expect(event.res.status).toBe(status);
      expect(resolveSecretMock).not.toHaveBeenCalled();
      expect(callbackMocks.saveOAuthTokens).not.toHaveBeenCalled();
    },
  );

  it("refuses a callback for the shared AUTH_DISABLED identity before provider work", async () => {
    callbackMocks.getSession.mockResolvedValue({ email: "dev@local.test" });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const event = mockEvent(
      new Request(
        "https://example.test/_agent-native/connections/oauth/jira/callback?code=fake-code&state=fake-state",
      ),
    );
    await handleWorkspaceProviderOAuthCallback(event, "jira");
    expect(event.res.status).toBe(403);
    expect(callbackMocks.getOrgContext).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(callbackMocks.saveOAuthTokens).not.toHaveBeenCalled();
  });

  describe.each(["start", "callback"] as const)(
    "%s org resolution",
    (phase) => {
      it.each(["transient", "permanent", "forbidden"] as const)(
        "preserves %s failures before provider work",
        async (kind) => {
          vi.stubEnv("BETTER_AUTH_SECRET", "fake-oauth-test-encryption-key");
          const email = "requester@example.test";
          callbackMocks.getSession.mockResolvedValue({ email });
          const cause = Object.assign(
            new Error("fake private workspace lookup failure"),
            { code: "57014" },
          );
          const failure =
            kind === "transient"
              ? new SessionResolutionUnavailableError({ cause })
              : kind === "permanent"
                ? new SessionResolutionLookupError(cause)
                : new ForbiddenError();
          callbackMocks.getOrgContext.mockRejectedValue(failure);
          const fetchMock = vi.fn();
          vi.stubGlobal("fetch", fetchMock);
          const flow: WorkspaceProviderOAuthFlow = {
            provider: "jira",
            flowId: "fake-flow",
            verifier: "fake-verifier",
            redirectUri:
              "https://example.test/_agent-native/connections/oauth/jira/callback",
            owner: email,
            orgId: "org-acme",
            appId: "brain",
            scope: "organization",
            expiresAt: Date.now() + 60_000,
          };
          const state = encodeOAuthState({
            redirectUri: flow.redirectUri,
            owner: email,
            orgId: flow.orgId,
            app: flow.appId,
            scope: flow.scope,
            provider: flow.provider,
            flowId: flow.flowId,
          });
          const url =
            phase === "start"
              ? "https://example.test/_agent-native/connections/oauth/jira/start?appId=brain&scope=organization"
              : `${flow.redirectUri}?code=fake-code&state=${encodeURIComponent(state)}`;
          const cookie = `an_workspace_oauth_jira=${encodeURIComponent(encryptSecretValue(JSON.stringify(flow)))}`;
          const event = mockEvent(new Request(url, { headers: { cookie } }));
          const result =
            phase === "start"
              ? handleWorkspaceProviderOAuthStart(event, "jira")
              : handleWorkspaceProviderOAuthCallback(event, "jira");
          await expect(result).rejects.toBe(failure);
          expect(event.res.headers.getSetCookie()).toEqual([]);
          expect(resolveSecretMock).not.toHaveBeenCalled();
          expect(fetchMock).not.toHaveBeenCalled();
          expect(callbackMocks.saveOAuthTokens).not.toHaveBeenCalled();
          expect(
            callbackMocks.upsertWorkspaceConnection,
          ).not.toHaveBeenCalled();
          expect(
            callbackMocks.upsertWorkspaceConnectionGrant,
          ).not.toHaveBeenCalled();
        },
      );
    },
  );

  it.each(["zoom", "slack"] as const)(
    "sends the mounted callback to %s when the workspace relay is enabled",
    async (provider) => {
      const email = "requester@example.test";
      vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "true");
      vi.stubEnv("APP_BASE_PATH", "/brain-2");
      resolveSecretMock.mockResolvedValue("test-only-oauth-client-value");
      callbackMocks.listWorkspaceConnections.mockResolvedValue([]);
      callbackMocks.getSession.mockResolvedValue({ email });
      callbackMocks.getOrgContext.mockResolvedValue({
        orgId: "org-1",
        email,
        role: "member",
      });
      const url = new URL(
        `https://labs.example.test/brain-2/_agent-native/connections/oauth/${provider}/start?appId=brain-2&scope=user`,
      );
      const event = {
        url,
        path: url.pathname,
        context: { _mountedPathname: url.pathname },
        req: new Request(url, {
          headers: { host: url.host, "x-forwarded-proto": "https" },
        }),
        res: { status: 200, headers: new Headers() },
      } as never;

      const response = (await handleWorkspaceProviderOAuthStart(
        event,
        provider,
      )) as Response;

      expect(response.status).toBe(302);
      const location = response.headers.get("location");
      expect(location).toBeTruthy();
      if (!location) throw new Error("Missing authorization redirect");
      const authorizeUrl = new URL(location);
      expect(authorizeUrl.searchParams.get("redirect_uri")).toBe(
        `https://labs.example.test/brain-2/_agent-native/connections/oauth/${provider}/callback`,
      );
      const state = authorizeUrl.searchParams.get("state");
      expect(state).toBeTruthy();
      if (!state) throw new Error("Missing OAuth state");
      expect(decodeOAuthState(state).redirectUri).toBe(
        `https://labs.example.test/brain-2/_agent-native/connections/oauth/${provider}/callback`,
      );
    },
  );

  it("keeps the return URL in the encrypted OAuth flow cookie", async () => {
    const email = "requester@example.com";
    const returnUrl = "/dispatch/chat/thread-1?private=value#selected";
    vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
    resolveSecretMock.mockResolvedValue("test-only-oauth-client-value");
    callbackMocks.getSession.mockResolvedValue({ email });
    callbackMocks.getOrgContext.mockResolvedValue({
      orgId: "org-1",
      email,
      role: "member",
    });
    const requestUrl = new URL(
      "https://example.test/_agent-native/connections/oauth/notion/start",
    );
    requestUrl.searchParams.set("appId", "dispatch");
    requestUrl.searchParams.set("scope", "user");
    requestUrl.searchParams.set("return", returnUrl);
    const event = {
      req: new Request(requestUrl),
      res: { status: 200, headers: new Headers() },
    } as never;

    const result = await handleWorkspaceProviderOAuthStart(event, "notion");

    expect(result).toBeInstanceOf(Response);
    const response = result as Response;
    const authorizationUrl = new URL(response.headers.get("Location")!);
    const encodedState = authorizationUrl.searchParams.get("state")!;
    const statePayload = JSON.parse(
      Buffer.from(encodedState.split(".")[0]!, "base64url").toString("utf8"),
    );
    expect(statePayload).not.toHaveProperty("r2");
    expect(encodedState).not.toContain("private=value");

    const flowCookie = response.headers
      .getSetCookie()
      .find((cookie) => cookie.startsWith("an_workspace_oauth_notion_"));
    expect(flowCookie).toBeDefined();
    const encryptedFlow = decodeURIComponent(
      flowCookie!.split(";", 1)[0]!.split("=", 2)[1]!,
    );
    expect(JSON.parse(decryptSecretValue(encryptedFlow))).toMatchObject({
      returnUrl,
    });
  });

  it.each([
    {
      name: "a complete integration pair",
      secrets: {
        GITHUB_INTEGRATION_CLIENT_ID: "integration-client",
        GITHUB_INTEGRATION_CLIENT_SECRET: "integration-secret",
        GITHUB_CLIENT_ID: "sign-in-client",
        GITHUB_CLIENT_SECRET: "sign-in-secret",
      },
      clientId: "integration-client",
    },
    {
      name: "the sign-in pair when the integration pair is incomplete",
      secrets: {
        GITHUB_INTEGRATION_CLIENT_ID: "integration-client",
        GITHUB_CLIENT_ID: "sign-in-client",
        GITHUB_CLIENT_SECRET: "sign-in-secret",
      },
      clientId: "sign-in-client",
    },
  ])("starts GitHub OAuth with $name", async ({ secrets, clientId }) => {
    const email = "requester@example.com";
    vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
    const secretValues = new Map(Object.entries(secrets));
    resolveSecretMock.mockImplementation(
      async (key: string) => secretValues.get(key) ?? null,
    );
    callbackMocks.getSession.mockResolvedValue({ email });
    callbackMocks.getOrgContext.mockResolvedValue({
      orgId: "org-1",
      email,
      role: "member",
    });
    const requestUrl = new URL(
      "https://example.test/_agent-native/connections/oauth/github/start",
    );
    requestUrl.searchParams.set("appId", "content");
    requestUrl.searchParams.set("scope", "user");
    const event = {
      req: new Request(requestUrl),
      res: { status: 200, headers: new Headers() },
    } as never;

    const result = await handleWorkspaceProviderOAuthStart(event, "github");

    expect(result).toBeInstanceOf(Response);
    const location = (result as Response).headers.get("Location");
    expect(location).toEqual(expect.any(String));
    expect(new URL(location ?? "").searchParams.get("client_id")).toBe(
      clientId,
    );
  });

  it("binds a start without an appId to the current app so its callback grants that app", async () => {
    const email = "requester@example.com";
    defineAppConfig({ app: { id: "content-test-app" } });
    vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
    resolveSecretMock.mockResolvedValue("test-only-oauth-client-value");
    callbackMocks.getSession.mockResolvedValue({ email });
    callbackMocks.getOrgContext.mockResolvedValue({
      orgId: "org-1",
      email,
      role: "member",
    });
    const startUrl = new URL(
      "https://example.test/_agent-native/connections/oauth/notion/start",
    );
    startUrl.searchParams.set("scope", "user");

    const started = await handleWorkspaceProviderOAuthStart(
      {
        req: new Request(startUrl),
        res: { status: 200, headers: new Headers() },
      } as never,
      "notion",
    );

    expect(started).toBeInstanceOf(Response);
    const startResponse = started as Response;
    const state = new URL(
      startResponse.headers.get("Location")!,
    ).searchParams.get("state")!;
    expect(decodeOAuthState(state).app).toBe("content-test-app");
    const flowCookie = startResponse.headers
      .getSetCookie()
      .find((cookie) =>
        cookie.startsWith(
          `an_workspace_oauth_notion_${decodeOAuthState(state).flowId}=`,
        ),
      )!
      .split(";", 1)[0]!;
    const flow = JSON.parse(
      decryptSecretValue(decodeURIComponent(flowCookie.split("=", 2)[1]!)),
    ) as WorkspaceProviderOAuthFlow;
    expect(flow.appId).toBe("content-test-app");

    callbackMocks.listWorkspaceConnections.mockResolvedValue([]);
    callbackMocks.upsertWorkspaceConnection.mockResolvedValue({
      id: "notion-connection-1",
    } as never);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "notion-access-token",
            owner: { user: { id: "notion-user-1", person: { email } } },
          }),
          { status: 200 },
        ),
      ),
    );
    const callbackUrl = new URL(flow.redirectUri);
    callbackUrl.searchParams.set("code", "notion-code");
    callbackUrl.searchParams.set("state", state);

    await handleWorkspaceProviderOAuthCallback(
      {
        req: new Request(callbackUrl, { headers: { cookie: flowCookie } }),
        res: { status: 200, headers: new Headers() },
      } as never,
      "notion",
    );

    expect(callbackMocks.upsertWorkspaceConnectionGrant).toHaveBeenCalledWith(
      expect.objectContaining({
        connectionId: "notion-connection-1",
        appId: "content-test-app",
        provider: "notion",
      }),
    );
  });

  it("rejects an OAuth start when no app id can be resolved", async () => {
    defineAppConfig({ app: {} });
    callbackMocks.getSession.mockResolvedValue({
      email: "requester@example.com",
    });
    const startUrl = new URL(
      "https://example.test/_agent-native/connections/oauth/notion/start",
    );
    startUrl.searchParams.set("scope", "user");

    const result = await handleWorkspaceProviderOAuthStart(
      {
        req: new Request(startUrl),
        res: { status: 200, headers: new Headers() },
      } as never,
      "notion",
    );

    expect(result).toMatchObject({
      error: "OAuth start requires an app id.",
    });
    expect(callbackMocks.getOrgContext).not.toHaveBeenCalled();
  });

  it("allows organization owners and admins to connect shared OAuth accounts", () => {
    expect(canConnectWorkspaceProviderOAuth("org-1", "owner")).toBe(true);
    expect(canConnectWorkspaceProviderOAuth("org-1", "admin")).toBe(true);
    expect(canConnectWorkspaceProviderOAuth("org-1", "member")).toBe(false);
    expect(canConnectWorkspaceProviderOAuth("org-1", null)).toBe(false);
    expect(canConnectWorkspaceProviderOAuth(null, null)).toBe(false);
  });

  it("recognizes personal and shared connection scopes", () => {
    expect(isWorkspaceProviderOAuthScope("user")).toBe(true);
    expect(isWorkspaceProviderOAuthScope("organization")).toBe(true);
    expect(isWorkspaceProviderOAuthScope("app")).toBe(true);
    expect(isWorkspaceProviderOAuthScope("workspace")).toBe(false);
    expect(isGoogleWorkspaceOAuthProvider("gmail")).toBe(true);
    expect(isGoogleWorkspaceOAuthProvider("google_calendar")).toBe(true);
    expect(isGoogleWorkspaceOAuthProvider("bigquery")).toBe(true);
    expect(isGoogleWorkspaceOAuthProvider("figma")).toBe(false);
  });

  it("uses the root Google callback for every managed provider", () => {
    vi.stubEnv("APP_BASE_PATH", "/calendar");
    vi.stubEnv("VITE_APP_BASE_PATH", "/calendar");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "");
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "");
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE_APP_ID", "");

    for (const provider of [
      "gmail",
      "google_calendar",
      "bigquery",
      "google_docs",
      "google_drive",
      "google_sheets",
      "google_slides",
    ] as const) {
      expect(shouldUseRootGoogleOAuthCallback(provider)).toBe(true);
    }
    expect(shouldUseRootGoogleOAuthCallback("figma")).toBe(false);
  });

  it("requires both managed OAuth client credentials", async () => {
    resolveSecretMock.mockImplementation(async (key: string) =>
      key === "GOOGLE_CLIENT_ID" ? "google-client" : null,
    );
    await expect(hasWorkspaceProviderOAuthCredentials("gmail")).resolves.toBe(
      false,
    );

    resolveSecretMock.mockResolvedValue("google-secret");
    await expect(hasWorkspaceProviderOAuthCredentials("gmail")).resolves.toBe(
      true,
    );
  });

  it("registers a reusable per-user Sigma OAuth client for the chosen region", async () => {
    const email = "requester@example.com";
    const apiBaseUrl = "https://api.eu.aws.sigmacomputing.com";
    defineAppConfig({ app: { id: "analytics", workspaceId: "analytics" } });
    vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
    callbackMocks.getSession.mockResolvedValue({ email });
    callbackMocks.getOrgContext.mockResolvedValue({
      orgId: "org-1",
      email,
      role: "member",
    });
    sigmaSecretMocks.readAppSecret.mockResolvedValue(null);
    sigmaSecretMocks.readAppSecretMeta.mockResolvedValue(null);
    sigmaSecretMocks.writeAppSecret.mockResolvedValue(
      "sigma-client-secret-row",
    );
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/.well-known/oauth-authorization-server")) {
        return new Response(
          JSON.stringify({
            issuer: `${apiBaseUrl}/`,
            authorization_endpoint: `${apiBaseUrl}/mcp/authorize`,
            token_endpoint: `${apiBaseUrl}/mcp/token`,
            registration_endpoint: `${apiBaseUrl}/mcp/register`,
            code_challenge_methods_supported: ["S256"],
            grant_types_supported: ["authorization_code", "refresh_token"],
            response_types_supported: ["code"],
            scopes_supported: ["api:access"],
            token_endpoint_auth_methods_supported: ["none"],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          client_id: "sigma-dynamic-client",
          token_endpoint_auth_method: "none",
        }),
        { status: 201, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    const requestUrl = new URL(
      "https://example.test/_agent-native/connections/oauth/sigma/start",
    );
    requestUrl.searchParams.set("appId", "analytics");
    requestUrl.searchParams.set("scope", "user");
    requestUrl.searchParams.set("return", "/dashboards?openSigma=1");
    requestUrl.searchParams.set("baseUrl", apiBaseUrl);
    const event = {
      req: new Request(requestUrl),
      res: { status: 200, headers: new Headers() },
    } as never;

    const result = await handleWorkspaceProviderOAuthStart(event, "sigma");

    expect(result).toBeInstanceOf(Response);
    const response = result as Response;
    const authorizationUrl = new URL(response.headers.get("Location")!);
    expect(authorizationUrl.origin + authorizationUrl.pathname).toBe(
      `${apiBaseUrl}/mcp/authorize`,
    );
    expect(authorizationUrl.searchParams.get("scope")).toBe("api:access");
    expect(authorizationUrl.searchParams.get("resource")).toBe(
      `${apiBaseUrl}/v2`,
    );
    expect(authorizationUrl.searchParams.get("code_challenge_method")).toBe(
      "S256",
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sigmaSecretMocks.writeAppSecret).toHaveBeenCalledWith(
      expect.objectContaining({
        key: "SIGMA_OAUTH_CLIENT_REGISTRATIONS",
        scope: "user",
        scopeId: email,
      }),
    );
    const flowCookie = response.headers
      .getSetCookie()
      .find((cookie) => cookie.startsWith("an_workspace_oauth_sigma_"));
    const encryptedFlow = decodeURIComponent(
      flowCookie!.split(";", 1)[0]!.split("=", 2)[1]!,
    );
    expect(JSON.parse(decryptSecretValue(encryptedFlow))).toMatchObject({
      sigmaApiBaseUrl: apiBaseUrl,
      sigmaOAuthClientId: "sigma-dynamic-client",
      sigmaTokenUrl: `${apiBaseUrl}/mcp/token`,
    });
  });

  it.each([
    { registrationStatus: 201, shouldPersist: true },
    { registrationStatus: 503, shouldPersist: false },
  ])(
    "recovers an unreadable Sigma OAuth registration cache only after DCR succeeds ($registrationStatus)",
    async ({ registrationStatus, shouldPersist }) => {
      const email = "requester@example.com";
      const apiBaseUrl = "https://api.eu.aws.sigmacomputing.com";
      defineAppConfig({ app: { id: "analytics", workspaceId: "analytics" } });
      vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
      callbackMocks.getSession.mockResolvedValue({ email });
      callbackMocks.getOrgContext.mockResolvedValue({
        orgId: "org-1",
        email,
        role: "member",
      });
      sigmaSecretMocks.readAppSecret.mockResolvedValue(null);
      sigmaSecretMocks.readAppSecretMeta.mockResolvedValue({
        key: "SIGMA_OAUTH_CLIENT_REGISTRATIONS",
        scope: "user",
        scopeId: email,
        last4: "",
        description:
          "Sigma OAuth client registration for Analytics connections.",
        urlAllowlist: null,
        createdAt: 1,
        updatedAt: 1,
      });
      const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(String(input));
        if (url.pathname === "/.well-known/oauth-authorization-server") {
          return sigmaMetadataResponse(apiBaseUrl);
        }
        return new Response(
          JSON.stringify({
            client_id: "sigma-repaired-client",
            token_endpoint_auth_method: "none",
          }),
          {
            status: registrationStatus,
            headers: { "content-type": "application/json" },
          },
        );
      });
      vi.stubGlobal("fetch", fetchMock);

      const result = await handleWorkspaceProviderOAuthStart(
        sigmaStartEvent(apiBaseUrl),
        "sigma",
      );

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(sigmaSecretMocks.writeAppSecret).toHaveBeenCalledTimes(
        shouldPersist ? 1 : 0,
      );
      if (shouldPersist) {
        expect(result).toBeInstanceOf(Response);
        const savedValue =
          sigmaSecretMocks.writeAppSecret.mock.calls[0]?.[0]?.value;
        const savedRegistrations = JSON.parse(savedValue);
        expect(Object.keys(savedRegistrations)).toHaveLength(1);
        expect(Object.values(savedRegistrations)).toEqual([
          expect.objectContaining({
            clientId: "sigma-repaired-client",
            tokenEndpointAuthMethod: "none",
          }),
        ]);
      } else {
        expect(result).toMatchObject({
          error: "Sigma OAuth client registration failed (503).",
        });
      }
    },
  );

  it("preserves distinct Sigma OAuth registrations created concurrently for one user", async () => {
    const email = "requester@example.com";
    const apiBaseUrls = [
      "https://aws-api.sigmacomputing.com",
      "https://api.eu.aws.sigmacomputing.com",
    ];
    defineAppConfig({ app: { id: "analytics", workspaceId: "analytics" } });
    vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
    callbackMocks.getSession.mockResolvedValue({ email });
    callbackMocks.getOrgContext.mockResolvedValue({
      orgId: "org-1",
      email,
      role: "member",
    });
    let savedValue: string | null = null;
    sigmaSecretMocks.readAppSecret.mockImplementation(async () =>
      savedValue ? { value: savedValue, last4: "", updatedAt: 1 } : null,
    );
    sigmaSecretMocks.readAppSecretMeta.mockImplementation(async () =>
      savedValue
        ? {
            key: "SIGMA_OAUTH_CLIENT_REGISTRATIONS",
            scope: "user",
            scopeId: email,
            last4: "",
            description:
              "Sigma OAuth client registration for Analytics connections.",
            urlAllowlist: null,
            createdAt: 1,
            updatedAt: 1,
          }
        : null,
    );
    sigmaSecretMocks.writeAppSecret.mockImplementation(async ({ value }) => {
      savedValue = value;
      return "sigma-client-secret-row";
    });
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      const apiBaseUrl = url.origin;
      if (url.pathname === "/.well-known/oauth-authorization-server") {
        return sigmaMetadataResponse(apiBaseUrl);
      }
      return new Response(
        JSON.stringify({
          client_id: `sigma-client-${url.hostname}`,
          token_endpoint_auth_method: "none",
        }),
        { status: 201, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const results = await Promise.all([
      handleWorkspaceProviderOAuthStart(
        sigmaStartEvent(apiBaseUrls[0]!),
        "sigma",
      ),
      handleWorkspaceProviderOAuthStart(
        sigmaStartEvent(apiBaseUrls[1]!),
        "sigma",
      ),
      handleWorkspaceProviderOAuthStart(
        sigmaStartEvent(apiBaseUrls[0]!),
        "sigma",
      ),
    ]);

    expect(results.every((result) => result instanceof Response)).toBe(true);
    expect(
      fetchMock.mock.calls.filter(([input]) =>
        String(input).endsWith("/mcp/register"),
      ),
    ).toHaveLength(2);
    expect(sigmaSecretMocks.writeAppSecret).toHaveBeenCalledTimes(2);
    expect(Object.values(JSON.parse(savedValue!))).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          clientId: "sigma-client-aws-api.sigmacomputing.com",
        }),
        expect.objectContaining({
          clientId: "sigma-client-api.eu.aws.sigmacomputing.com",
        }),
      ]),
    );
  });

  it("keeps Sigma OAuth discovery limited to supported API regions", async () => {
    defineAppConfig({ app: { id: "analytics", workspaceId: "analytics" } });
    callbackMocks.getSession.mockResolvedValue({
      email: "requester@example.com",
    });
    callbackMocks.getOrgContext.mockResolvedValue({
      orgId: "org-1",
      email: "requester@example.com",
      role: "member",
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const requestUrl = new URL(
      "https://example.test/_agent-native/connections/oauth/sigma/start",
    );
    requestUrl.searchParams.set("appId", "analytics");
    requestUrl.searchParams.set("scope", "user");
    requestUrl.searchParams.set("baseUrl", "https://tenant.sigmacomputing.com");
    const event = {
      req: new Request(requestUrl),
      res: { status: 200, headers: new Headers() },
    } as never;

    const result = await handleWorkspaceProviderOAuthStart(event, "sigma");

    expect(result).toMatchObject({
      error: "Choose a supported Sigma API region.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sigmaSecretMocks.writeAppSecret).not.toHaveBeenCalled();
  });

  it("rejects a Sigma OAuth app id that differs from the current app", async () => {
    const email = "requester@example.com";
    defineAppConfig({ app: { id: "analytics", workspaceId: "analytics" } });
    callbackMocks.getSession.mockResolvedValue({ email });
    const requestUrl = new URL(
      "https://example.test/_agent-native/connections/oauth/sigma/start",
    );
    requestUrl.searchParams.set("appId", "dispatch");
    requestUrl.searchParams.set("scope", "user");
    const event = {
      req: new Request(requestUrl),
      res: { status: 200, headers: new Headers() },
    } as never;

    const result = await handleWorkspaceProviderOAuthStart(event, "sigma");

    expect(result).toMatchObject({
      error: "This Sigma OAuth request does not match the current app.",
    });
    expect(callbackMocks.getOrgContext).not.toHaveBeenCalled();
    expect(sigmaSecretMocks.writeAppSecret).not.toHaveBeenCalled();
  });

  it("limits a personal Sigma OAuth connection to its granting app", async () => {
    const email = "requester@example.com";
    const apiBaseUrl = "https://api.eu.aws.sigmacomputing.com";
    defineAppConfig({ app: { id: "analytics", workspaceId: "analytics" } });
    const redirectUri =
      "https://example.test/_agent-native/connections/oauth/sigma/callback";
    const flow: WorkspaceProviderOAuthFlow = {
      provider: "sigma",
      flowId: "sigma-callback-flow-1",
      verifier: "sigma-verifier-1",
      redirectUri,
      owner: email,
      orgId: "org-1",
      appId: "analytics",
      scope: "user",
      returnUrl: "/dashboards?openSigma=1",
      sigmaApiBaseUrl: apiBaseUrl,
      sigmaAuthorizationUrl: `${apiBaseUrl}/mcp/authorize`,
      sigmaTokenUrl: `${apiBaseUrl}/mcp/token`,
      sigmaOAuthClientId: "sigma-dynamic-client",
      sigmaTokenEndpointAuthMethod: "none",
      expiresAt: Date.now() + 60_000,
    };
    vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
    callbackMocks.getSession.mockResolvedValue({ email });
    callbackMocks.getOrgContext.mockResolvedValue({
      orgId: "org-1",
      email,
      role: "member",
    });
    callbackMocks.listWorkspaceConnections.mockResolvedValue([]);
    callbackMocks.upsertWorkspaceConnection.mockResolvedValue({
      id: "sigma-connection-1",
    } as never);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "sigma-access-token",
            refresh_token: "sigma-refresh-token",
            expires_in: 3600,
            scope: "api:access",
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            userId: "sigma-user-1",
            organizationId: "sigma-org-1",
            email,
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    const state = encodeOAuthState({
      redirectUri,
      owner: email,
      orgId: "org-1",
      app: "analytics",
      scope: "user",
      provider: "sigma",
      flowId: flow.flowId,
    });
    const callbackUrl = new URL(redirectUri);
    callbackUrl.searchParams.set("code", "sigma-code");
    callbackUrl.searchParams.set("state", state);
    const event = {
      req: new Request(callbackUrl, {
        headers: {
          cookie: `an_workspace_oauth_sigma=${encodeURIComponent(
            encryptSecretValue(JSON.stringify(flow)),
          )}`,
        },
      }),
      res: { status: 200, headers: new Headers() },
    } as never;

    const result = await handleWorkspaceProviderOAuthCallback(event, "sigma");

    expect(result).toBeInstanceOf(Response);
    const returnUrl = new URL((result as Response).headers.get("Location")!);
    expect(returnUrl.pathname).toBe("/dashboards");
    expect(returnUrl.searchParams.get("openSigma")).toBe("1");
    expect(returnUrl.searchParams.get("sigmaConnectionId")).toBe(
      "sigma-connection-1",
    );
    expect(callbackMocks.upsertWorkspaceConnection).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "sigma",
        accountId: scopedOAuthAccountId(
          "sigma",
          email,
          "sigma-org-1:sigma-user-1",
        ),
        allowedApps: ["analytics"],
        allowedUsers: [email],
        config: expect.objectContaining({
          workspaceConnectionScope: "user",
        }),
      }),
    );
    expect(callbackMocks.upsertWorkspaceConnectionGrant).toHaveBeenCalledWith(
      expect.objectContaining({
        connectionId: "sigma-connection-1",
        appId: "analytics",
        provider: "sigma",
        config: expect.objectContaining({
          workspaceConnectionScope: "user",
        }),
      }),
    );
  });

  it("records the scopes HubSpot granted on a personal connection", async () => {
    const email = "requester@example.com";
    defineAppConfig({ app: { id: "crm", workspaceId: "crm" } });
    const redirectUri =
      "https://example.test/_agent-native/connections/oauth/hubspot/callback";
    const flow: WorkspaceProviderOAuthFlow = {
      provider: "hubspot",
      flowId: "hubspot-callback-flow-1",
      verifier: "unused-verifier",
      redirectUri,
      owner: email,
      orgId: "org-1",
      appId: "crm",
      scope: "user",
      expiresAt: Date.now() + 60_000,
    };
    const grantedScopes = [
      "oauth",
      "crm.objects.contacts.read",
      "crm.objects.deals.write",
      "crm.objects.notes.write",
    ];
    vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
    resolveSecretMock.mockImplementation(async (key: string) =>
      key.endsWith("_CLIENT_ID")
        ? "hubspot-client"
        : key.endsWith("_CLIENT_SECRET")
          ? "hubspot-secret"
          : null,
    );
    callbackMocks.getSession.mockResolvedValue({ email });
    callbackMocks.getOrgContext.mockResolvedValue({
      orgId: "org-1",
      email,
      role: "member",
    });
    callbackMocks.listWorkspaceConnections.mockResolvedValue([]);
    callbackMocks.upsertWorkspaceConnection.mockResolvedValue({
      id: "hubspot-connection-1",
    } as never);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "hubspot-access-token",
            refresh_token: "hubspot-refresh-token",
            expires_in: 1800,
            hub_id: 12345,
            user_id: 678,
            scopes: grantedScopes,
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            hub_id: 12345,
            user_id: 678,
            hub_domain: "example.hubspot.com",
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    const state = encodeOAuthState({
      redirectUri,
      owner: email,
      orgId: "org-1",
      app: "crm",
      scope: "user",
      provider: "hubspot",
      flowId: flow.flowId,
    });
    const callbackUrl = new URL(redirectUri);
    callbackUrl.searchParams.set("code", "hubspot-code");
    callbackUrl.searchParams.set("state", state);
    const event = {
      req: new Request(callbackUrl, {
        headers: {
          cookie: `an_workspace_oauth_hubspot=${encodeURIComponent(
            encryptSecretValue(JSON.stringify(flow)),
          )}`,
        },
      }),
      res: { status: 200, headers: new Headers() },
    } as never;

    const result = await handleWorkspaceProviderOAuthCallback(event, "hubspot");

    expect(result).toBeInstanceOf(Response);
    expect(callbackMocks.upsertWorkspaceConnection).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "hubspot",
        allowedUsers: [email],
        scopes: grantedScopes,
      }),
    );
    expect(callbackMocks.upsertWorkspaceConnectionGrant).toHaveBeenCalledWith(
      expect.objectContaining({
        connectionId: "hubspot-connection-1",
        provider: "hubspot",
        scopes: grantedScopes,
      }),
    );
  });

  it.each([
    {
      existingAllowedApps: ["analytics"],
      expectedAllowedApps: ["analytics", "analytics-secondary"],
    },
    { existingAllowedApps: [], expectedAllowedApps: [] },
  ])(
    "preserves existing app access when reconnecting the same Sigma identity",
    async ({ existingAllowedApps, expectedAllowedApps }) => {
      const email = "requester@example.com";
      const apiBaseUrl = "https://api.eu.aws.sigmacomputing.com";
      const accountId = scopedOAuthAccountId(
        "sigma",
        email,
        "sigma-org-1:sigma-user-1",
      );
      defineAppConfig({
        app: { id: "analytics-secondary", workspaceId: "analytics-secondary" },
      });
      const redirectUri =
        "https://example.test/_agent-native/connections/oauth/sigma/callback";
      const flow: WorkspaceProviderOAuthFlow = {
        provider: "sigma",
        flowId: "sigma-callback-flow-secondary-app",
        verifier: "sigma-verifier-secondary-app",
        redirectUri,
        owner: email,
        orgId: "org-1",
        appId: "analytics-secondary",
        scope: "user",
        sigmaApiBaseUrl: apiBaseUrl,
        sigmaAuthorizationUrl: `${apiBaseUrl}/mcp/authorize`,
        sigmaTokenUrl: `${apiBaseUrl}/mcp/token`,
        sigmaOAuthClientId: "sigma-dynamic-client",
        sigmaTokenEndpointAuthMethod: "none",
        expiresAt: Date.now() + 60_000,
      };
      vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
      callbackMocks.getSession.mockResolvedValue({ email });
      callbackMocks.getOrgContext.mockResolvedValue({
        orgId: "org-1",
        email,
        role: "member",
      });
      callbackMocks.listWorkspaceConnections.mockResolvedValue([
        {
          id: "sigma-connection-existing",
          provider: "sigma",
          accountId,
          allowedUsers: [email],
          allowedApps: existingAllowedApps,
          scopes: ["api:access"],
          config: { credentialMode: "oauth" },
        },
      ]);
      callbackMocks.upsertWorkspaceConnection.mockResolvedValue({
        id: "sigma-connection-existing",
      } as never);
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValueOnce(
            new Response(
              JSON.stringify({
                access_token: "sigma-access-token",
                refresh_token: "sigma-refresh-token",
                expires_in: 3600,
                scope: "api:access",
              }),
              { status: 200 },
            ),
          )
          .mockResolvedValueOnce(
            new Response(
              JSON.stringify({
                userId: "sigma-user-1",
                organizationId: "sigma-org-1",
                email,
              }),
              { status: 200 },
            ),
          ),
      );
      const state = encodeOAuthState({
        redirectUri,
        owner: email,
        orgId: "org-1",
        app: "analytics-secondary",
        scope: "user",
        provider: "sigma",
        flowId: flow.flowId,
      });
      const callbackUrl = new URL(redirectUri);
      callbackUrl.searchParams.set("code", "sigma-code");
      callbackUrl.searchParams.set("state", state);
      const event = {
        req: new Request(callbackUrl, {
          headers: {
            cookie: `an_workspace_oauth_sigma=${encodeURIComponent(
              encryptSecretValue(JSON.stringify(flow)),
            )}`,
          },
        }),
        res: { status: 200, headers: new Headers() },
      } as never;

      await handleWorkspaceProviderOAuthCallback(event, "sigma");

      expect(callbackMocks.upsertWorkspaceConnection).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "sigma-connection-existing",
          accountId,
          allowedApps: expectedAllowedApps,
          allowedUsers: [email],
        }),
      );
      expect(callbackMocks.upsertWorkspaceConnectionGrant).toHaveBeenCalledWith(
        expect.objectContaining({
          connectionId: "sigma-connection-existing",
          appId: "analytics-secondary",
          provider: "sigma",
        }),
      );
    },
  );

  it("rejects a Sigma OAuth callback bound to another app", async () => {
    const email = "requester@example.com";
    const redirectUri =
      "https://example.test/_agent-native/connections/oauth/sigma/callback";
    defineAppConfig({ app: { id: "analytics", workspaceId: "analytics" } });
    vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
    callbackMocks.getSession.mockResolvedValue({ email });
    const flow: WorkspaceProviderOAuthFlow = {
      provider: "sigma",
      flowId: "sigma-callback-flow-2",
      verifier: "sigma-verifier-2",
      redirectUri,
      owner: email,
      orgId: "org-1",
      appId: "dispatch",
      scope: "user",
      sigmaApiBaseUrl: "https://api.eu.aws.sigmacomputing.com",
      sigmaAuthorizationUrl:
        "https://api.eu.aws.sigmacomputing.com/mcp/authorize",
      sigmaTokenUrl: "https://api.eu.aws.sigmacomputing.com/mcp/token",
      sigmaOAuthClientId: "sigma-dynamic-client",
      sigmaTokenEndpointAuthMethod: "none",
      expiresAt: Date.now() + 60_000,
    };
    const state = encodeOAuthState({
      redirectUri,
      owner: email,
      orgId: "org-1",
      app: "dispatch",
      scope: "user",
      provider: "sigma",
      flowId: flow.flowId,
    });
    const callbackUrl = new URL(redirectUri);
    callbackUrl.searchParams.set("code", "sigma-code");
    callbackUrl.searchParams.set("state", state);
    const event = {
      req: new Request(callbackUrl, {
        headers: {
          cookie: `an_workspace_oauth_sigma=${encodeURIComponent(
            encryptSecretValue(JSON.stringify(flow)),
          )}`,
        },
      }),
      res: { status: 200, headers: new Headers() },
    } as never;

    const result = await handleWorkspaceProviderOAuthCallback(event, "sigma");

    expect(result).toMatchObject({
      error: "This Sigma OAuth request does not match the current app.",
    });
    expect(callbackMocks.getOrgContext).not.toHaveBeenCalled();
    expect(callbackMocks.upsertWorkspaceConnection).not.toHaveBeenCalled();
  });

  it("keeps portal and site OAuth token keys owner-scoped", () => {
    expect(scopedOAuthAccountId("hubspot", "ada@example.com", "12345")).toBe(
      "12345::0ea25af177e09e3cb26331b4",
    );
    expect(scopedOAuthAccountId("hubspot", "ada@example.com", "12345")).toBe(
      scopedOAuthAccountId("hubspot", "ada@example.com", "12345"),
    );
    expect(
      scopedOAuthAccountId("hubspot", "grace@example.com", "12345"),
    ).not.toBe(scopedOAuthAccountId("hubspot", "ada@example.com", "12345"));
    expect(
      scopedOAuthAccountId("salesforce", "ada@example.com", "00Dexample"),
    ).not.toBe("00Dexample");
    expect(scopedOAuthAccountId("figma", "ada@example.com", "figma-1")).toBe(
      "figma-1",
    );
  });

  it("preserves prior app grants and scopes across sequential connects", () => {
    expect(
      mergeWorkspaceOAuthValues(["slides", "design"], ["assets", "slides"]),
    ).toEqual(["slides", "design", "assets"]);
    expect(
      mergeWorkspaceOAuthValues(
        ["file_content:read"],
        ["projects:read", "file_content:read"],
      ),
    ).toEqual(["file_content:read", "projects:read"]);
  });

  it("binds callback state to the original user, organization, app, provider, and expiry", () => {
    const flow: WorkspaceProviderOAuthFlow = {
      provider: "figma",
      flowId: "flow-1",
      verifier: "verifier",
      redirectUri: "https://app.example.com/callback",
      owner: "owner@example.com",
      orgId: "org-1",
      appId: "creative-context",
      scope: "organization",
      expiresAt: 2_000,
    };
    const state = {
      redirectUri: flow.redirectUri,
      owner: flow.owner,
      orgId: flow.orgId,
      app: flow.appId,
      scope: flow.scope,
      flowId: flow.flowId,
      provider: undefined,
    };
    const valid = {
      flow,
      state,
      provider: "figma" as const,
      sessionEmail: flow.owner,
      sessionOrgId: flow.orgId,
      now: 1_000,
    };

    expect(isWorkspaceProviderOAuthFlowValid(valid)).toBe(true);
    expect(
      isWorkspaceProviderOAuthFlowValid({
        ...valid,
        state: { ...state, provider: "google_drive" },
      }),
    ).toBe(false);
    expect(
      isWorkspaceProviderOAuthFlowValid({
        ...valid,
        sessionOrgId: "org-switched",
      }),
    ).toBe(false);
    expect(
      isWorkspaceProviderOAuthFlowValid({
        ...valid,
        sessionEmail: "different-user@example.com",
      }),
    ).toBe(false);
    expect(
      isWorkspaceProviderOAuthFlowValid({
        ...valid,
        state: { ...state, orgId: "org-tampered" },
      }),
    ).toBe(false);
    expect(
      isWorkspaceProviderOAuthFlowValid({
        ...valid,
        state: { ...state, flowId: "tampered" },
      }),
    ).toBe(false);
    expect(isWorkspaceProviderOAuthFlowValid({ ...valid, now: 2_001 })).toBe(
      false,
    );
    expect(
      workspaceProviderOAuthFlowInvalidReason({ ...valid, now: 2_001 }),
    ).toBe("flow expired");
    expect(
      workspaceProviderOAuthFlowInvalidReason({
        ...valid,
        state: { ...state, flowId: undefined },
      }),
    ).toBe("state is missing, malformed, or has an invalid signature");
    expect(
      workspaceProviderOAuthFlowInvalidReason({
        ...valid,
        state: { ...state, flowId: "another-flow" },
      }),
    ).toBe("state does not match the OAuth flow");
    expect(
      workspaceProviderOAuthFlowInvalidReason({
        ...valid,
        flow: { ...flow, expiresAt: Number.NaN },
      }),
    ).toBe("flow expiry is invalid");
    expect(
      workspaceProviderOAuthFlowInvalidReason({
        ...valid,
        flow: { ...flow, expiresAt: Number.POSITIVE_INFINITY },
      }),
    ).toBe("flow expiry is invalid");
  });

  it("preserves the provider in signed callback state", () => {
    const state = encodeOAuthState({
      redirectUri: "https://app.example.com/_agent-native/google/callback",
      app: "dispatch",
      scope: "user",
      flowId: "flow-1",
      provider: "google_slides",
      oauthTargetId: "calendar-account-1",
    });

    expect(decodeOAuthState(state, "")).toMatchObject({
      app: "dispatch",
      scope: "user",
      flowId: "flow-1",
      provider: "google_slides",
      oauthTargetId: "calendar-account-1",
    });
  });

  it("accepts explicit BigQuery read-only scopes without changing the default", () => {
    const provider = getWorkspaceConnectionProvider("bigquery");
    if (!provider) throw new Error("BigQuery OAuth provider is missing");
    const base = {
      provider,
      clientId: "test-client",
      redirectUri: "https://example.test/_agent-native/google/callback",
      state: "test-state",
      challenge: "test-challenge",
    };
    const readOnly = [
      "openid",
      "email",
      "profile",
      "https://www.googleapis.com/auth/bigquery.readonly",
      "https://www.googleapis.com/auth/cloud-platform.read-only",
    ];
    const requested = new URL(
      buildWorkspaceProviderAuthorizationUrl({
        ...base,
        requestedScopes: readOnly,
      }),
    );
    expect(requested.searchParams.get("scope")?.split(" ")).toEqual(
      expect.arrayContaining(readOnly),
    );
    expect(requested.searchParams.get("scope")?.split(" ")).not.toContain(
      "https://www.googleapis.com/auth/bigquery",
    );
    expect(requested.searchParams.get("access_type")).toBe("offline");
    const defaultRequest = new URL(
      buildWorkspaceProviderAuthorizationUrl(base),
    );
    expect(defaultRequest.searchParams.get("scope")?.split(" ")).toContain(
      "https://www.googleapis.com/auth/bigquery",
    );
    expect(defaultRequest.searchParams.get("scope")?.split(" ")).not.toContain(
      readOnly[3],
    );
  });

  it("builds a PKCE-bound Figma authorization request with the catalog scopes", () => {
    const provider = getWorkspaceConnectionProvider("figma")!;
    const url = new URL(
      buildWorkspaceProviderAuthorizationUrl({
        provider,
        clientId: "figma-client",
        redirectUri:
          "https://app.example.com/_agent-native/connections/oauth/figma/callback",
        state: "signed-state",
        challenge: "pkce-challenge",
      }),
    );

    expect(url.origin + url.pathname).toBe("https://www.figma.com/oauth");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: "figma-client",
      response_type: "code",
      state: "signed-state",
      code_challenge: "pkce-challenge",
      code_challenge_method: "S256",
    });
    expect(url.searchParams.get("scope")?.split(" ")).toEqual(
      expect.arrayContaining([
        "current_user:read",
        "file_content:read",
        "file_metadata:read",
        "projects:read",
      ]),
    );
  });

  it("requests a user-owned Notion authorization grant", () => {
    const provider = getWorkspaceConnectionProvider("notion")!;
    const url = new URL(
      buildWorkspaceProviderAuthorizationUrl({
        provider,
        clientId: "notion-client",
        redirectUri:
          "https://app.example.com/_agent-native/connections/oauth/notion/callback",
        state: "signed-state",
        challenge: "pkce-challenge",
      }),
    );

    expect(url.origin + url.pathname).toBe(
      "https://api.notion.com/v1/oauth/authorize",
    );
    expect(url.searchParams.get("owner")).toBe("user");
    expect(url.searchParams.has("code_challenge")).toBe(false);
  });

  it("lets the HubSpot app's own configuration decide the granted scopes", () => {
    const provider = getWorkspaceConnectionProvider("hubspot")!;
    const url = new URL(
      buildWorkspaceProviderAuthorizationUrl({
        provider,
        clientId: "hubspot-client",
        redirectUri:
          "https://app.example.com/_agent-native/connections/oauth/hubspot/callback",
        state: "signed-state",
        challenge: "unused-challenge",
      }),
    );

    expect(url.origin + url.pathname).toBe(
      "https://app.hubspot.com/oauth/authorize",
    );
    expect(url.searchParams.has("scope")).toBe(false);
  });

  it("reads granted scopes from a scope string or a scopes array", () => {
    expect(tokenScopes({ scope: "api refresh_token" }, ["fallback"])).toEqual([
      "api",
      "refresh_token",
    ]);
    expect(
      tokenScopes({ scopes: ["oauth", "crm.objects.deals.write", 7] }, []),
    ).toEqual(["oauth", "crm.objects.deals.write"]);
    expect(tokenScopes({ scopes: [] }, ["fallback"])).toEqual(["fallback"]);
    expect(tokenScopes({}, [])).toEqual([]);
  });

  it("builds a GitHub authorization request from shared catalog metadata", () => {
    const provider = getWorkspaceConnectionProvider("github")!;
    const url = new URL(
      buildWorkspaceProviderAuthorizationUrl({
        provider,
        clientId: "github-client",
        redirectUri:
          "https://app.example.com/_agent-native/connections/oauth/github/callback",
        state: "signed-state",
        challenge: "unused-challenge",
      }),
    );

    expect(url.origin + url.pathname).toBe(
      "https://github.com/login/oauth/authorize",
    );
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: "github-client",
      response_type: "code",
      state: "signed-state",
      allow_signup: "true",
    });
    expect(url.searchParams.get("scope")?.split(" ")).toEqual(
      expect.arrayContaining(["repo", "read:org", "read:user", "user:email"]),
    );
  });

  it("builds an Atlassian 3LO authorization request for Jira Cloud", () => {
    const provider = getWorkspaceConnectionProvider("jira")!;
    const url = new URL(
      buildWorkspaceProviderAuthorizationUrl({
        provider,
        clientId: "jira-client",
        redirectUri:
          "https://app.example.com/_agent-native/connections/oauth/jira/callback",
        state: "signed-state",
        challenge: "unused-challenge",
      }),
    );

    expect(url.origin + url.pathname).toBe(
      "https://auth.atlassian.com/authorize",
    );
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      audience: "api.atlassian.com",
      client_id: "jira-client",
      prompt: "consent",
      response_type: "code",
      state: "signed-state",
    });
    expect(url.searchParams.get("scope")?.split(" ")).toEqual(
      expect.arrayContaining([
        "read:jira-work",
        "read:jira-user",
        "offline_access",
      ]),
    );
  });

  it("builds a Salesforce authorization request with CRM and refresh scopes", () => {
    const provider = getWorkspaceConnectionProvider("salesforce")!;
    const url = new URL(
      buildWorkspaceProviderAuthorizationUrl({
        provider,
        clientId: "salesforce-client",
        redirectUri:
          "https://app.example.com/_agent-native/connections/oauth/salesforce/callback",
        state: "signed-state",
        challenge: "unused-challenge",
      }),
    );

    expect(url.origin + url.pathname).toBe(
      "https://login.salesforce.com/services/oauth2/authorize",
    );
    expect(url.searchParams.get("scope")?.split(" ")).toEqual(
      expect.arrayContaining(["api", "refresh_token", "id"]),
    );
  });

  it("uses validated production and sandbox Salesforce OAuth endpoints", () => {
    expect(resolveSalesforceOAuthLoginUrl()).toBe(
      "https://login.salesforce.com",
    );
    expect(resolveSalesforceOAuthLoginUrl("sandbox")).toBe(
      "https://test.salesforce.com",
    );
    expect(resolveSalesforceOAuthLoginUrl("staging")).toBeNull();
    expect(
      salesforceOAuthEndpoint("https://test.salesforce.com", "authorize"),
    ).toBe("https://test.salesforce.com/services/oauth2/authorize");
    expect(() =>
      salesforceOAuthEndpoint("https://evil.example.test", "token"),
    ).toThrow("Invalid Salesforce OAuth login URL.");
  });

  it.each([
    ["a plain connect", undefined, false],
    ["a reconnect of a named account", "other@example.com", true],
  ])(
    "sends login_hint only when the account is named (%s)",
    async (_name, targetAccountEmail, hinted) => {
      const email = "requester@example.com";
      vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
      resolveSecretMock.mockResolvedValue("test-only-oauth-client-value");
      callbackMocks.getSession.mockResolvedValue({ email });
      callbackMocks.getOrgContext.mockResolvedValue({
        orgId: "org-1",
        email,
        role: "member",
      });
      const requestUrl = new URL(
        "https://example.test/_agent-native/connections/oauth/google_calendar/start",
      );
      requestUrl.searchParams.set("appId", "calendar");
      requestUrl.searchParams.set("scope", "user");
      if (targetAccountEmail) {
        requestUrl.searchParams.set("targetAccountEmail", targetAccountEmail);
      }
      const event = {
        req: new Request(requestUrl),
        res: { status: 200, headers: new Headers() },
      } as never;

      const response = (await handleWorkspaceProviderOAuthStart(
        event,
        "google_calendar",
      )) as Response;

      const authorizationUrl = new URL(response.headers.get("Location")!);
      expect(authorizationUrl.searchParams.get("prompt")).toBe(
        "consent select_account",
      );
      expect(authorizationUrl.searchParams.get("login_hint")).toBe(
        hinted ? targetAccountEmail! : null,
      );
    },
  );

  it("isolates offline consent to Picker-selected Drive files", () => {
    const provider = getWorkspaceConnectionProvider("google_drive")!;
    const url = new URL(
      buildWorkspaceProviderAuthorizationUrl({
        provider,
        clientId: "google-client",
        redirectUri:
          "https://app.example.com/_agent-native/connections/oauth/google_drive/callback",
        state: "signed-state",
        challenge: "unused-challenge",
      }),
    );

    expect(url.origin + url.pathname).toBe(
      "https://accounts.google.com/o/oauth2/v2/auth",
    );
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("include_granted_scopes")).toBe("true");
    expect(url.searchParams.get("prompt")).toBe("consent select_account");
    expect(url.searchParams.get("scope")?.split(" ")).toEqual(
      expect.arrayContaining([
        "openid",
        "email",
        "profile",
        "https://www.googleapis.com/auth/drive.file",
      ]),
    );
  });

  it("isolates Google Sheets consent and requests only file-level access", async () => {
    const email = "requester@example.com";
    vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
    resolveSecretMock.mockResolvedValue("test-only-oauth-client-value");
    callbackMocks.getSession.mockResolvedValue({ email });
    callbackMocks.getOrgContext.mockResolvedValue({
      orgId: "org-1",
      email,
      role: "member",
    });
    const requestUrl = new URL(
      "https://example.test/_agent-native/connections/oauth/google_sheets/start",
    );
    requestUrl.searchParams.set("appId", "analytics");
    requestUrl.searchParams.set("scope", "user");
    const event = {
      req: new Request(requestUrl),
      res: { status: 200, headers: new Headers() },
    } as never;

    const result = await handleWorkspaceProviderOAuthStart(
      event,
      "google_sheets",
    );

    expect(result).toBeInstanceOf(Response);
    const authorizationUrl = new URL(
      (result as Response).headers.get("Location")!,
    );
    expect(authorizationUrl.searchParams.get("include_granted_scopes")).toBe(
      "false",
    );
    expect(authorizationUrl.searchParams.get("scope")?.split(" ")).toEqual([
      "openid",
      "email",
      "profile",
      "https://www.googleapis.com/auth/drive.file",
    ]);
  });

  it.each([
    ["https://www.googleapis.com/auth/gmail.modify"],
    ["openid", "email", "https://www.googleapis.com/auth/gmail.modify"],
  ])(
    "requests the Gmail API and required identity scopes, preserving earlier grants (%j)",
    async (...requestedScopes) => {
      const email = "requester@example.com";
      const optionalScopes = [
        "https://www.googleapis.com/auth/contacts.readonly",
      ];
      vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
      resolveSecretMock.mockResolvedValue("test-only-oauth-client-value");
      callbackMocks.getSession.mockResolvedValue({ email });
      callbackMocks.getOrgContext.mockResolvedValue({
        orgId: "org-1",
        email,
        role: "owner",
      });
      const requestUrl = new URL(
        "https://example.test/_agent-native/connections/oauth/gmail/start",
      );
      requestUrl.searchParams.set("appId", "mail-test-app");
      requestUrl.searchParams.set("scope", "app");
      requestUrl.searchParams.set("requestedScopes", requestedScopes.join(" "));
      requestUrl.searchParams.set("optionalScopes", optionalScopes.join(" "));
      const event = {
        req: new Request(requestUrl),
        res: { status: 200, headers: new Headers() },
      } as never;

      const result = await handleWorkspaceProviderOAuthStart(event, "gmail");

      expect(result).toBeInstanceOf(Response);
      const response = result as Response;
      const authorizationUrl = new URL(response.headers.get("Location")!);
      expect(authorizationUrl.searchParams.get("include_granted_scopes")).toBe(
        "true",
      );
      expect(authorizationUrl.searchParams.get("scope")?.split(" ")).toEqual([
        ...new Set(["openid", "email", ...requestedScopes, ...optionalScopes]),
      ]);
      const flowCookie = response.headers
        .getSetCookie()
        .find((cookie) => cookie.startsWith("an_workspace_oauth_gmail_"));
      expect(flowCookie).toBeDefined();
      const secondEvent = {
        req: new Request(requestUrl),
        res: { status: 200, headers: new Headers() },
      } as never;
      const secondResult = await handleWorkspaceProviderOAuthStart(
        secondEvent,
        "gmail",
      );
      const secondCookie = (secondResult as Response).headers
        .getSetCookie()
        .find((cookie) => cookie.startsWith("an_workspace_oauth_gmail_"));
      expect(secondCookie?.split("=", 1)[0]).not.toBe(
        flowCookie!.split("=", 1)[0],
      );
      const encryptedFlow = decodeURIComponent(
        flowCookie!.split(";", 1)[0]!.split("=", 2)[1]!,
      );
      expect(JSON.parse(decryptSecretValue(encryptedFlow))).toMatchObject({
        requestedScopes,
        optionalScopes,
      });
    },
  );

  it.each([
    "openid https://www.googleapis.com/auth/calendar.readonly",
    "openid openid",
  ])(
    "rejects an unsupported or repeated requested scope: %s",
    async (scopes) => {
      const email = "requester@example.com";
      callbackMocks.getSession.mockResolvedValue({ email });
      callbackMocks.getOrgContext.mockResolvedValue({
        orgId: "org-1",
        email,
        role: "owner",
      });
      const requestUrl = new URL(
        "https://example.test/_agent-native/connections/oauth/gmail/start",
      );
      requestUrl.searchParams.set("appId", "mail-test-app");
      requestUrl.searchParams.set("scope", "app");
      requestUrl.searchParams.set("requestedScopes", scopes);
      const event = {
        req: new Request(requestUrl),
        res: { status: 200, headers: new Headers() },
      } as never;

      const result = await handleWorkspaceProviderOAuthStart(event, "gmail");

      expect(result).toMatchObject({
        error: "Requested OAuth scopes are invalid or unsupported.",
      });
      expect(resolveSecretMock).not.toHaveBeenCalled();
    },
  );

  it.each([
    {
      provider: "gmail",
      appId: "mail-test-app",
      status: 400,
      error: "invalid_grant",
    },
    {
      provider: "notion",
      appId: "content-test-app",
      status: 401,
      error: "invalid_client",
    },
  ] as const)(
    "renders a reconnect error when $provider rejects the token exchange",
    async ({ provider, appId, status, error }) => {
      const email = "qa-user@example.test";
      defineAppConfig({ app: { id: appId } });
      vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
      resolveSecretMock.mockResolvedValue("test-only-oauth-client-value");
      callbackMocks.getSession.mockResolvedValue({ email });
      callbackMocks.getOrgContext.mockResolvedValue({
        email,
        orgId: "org-1",
        role: "owner",
      });
      const start = await handleWorkspaceProviderOAuthStart(
        {
          req: new Request(
            `https://example.test/_agent-native/connections/oauth/${provider}/start?appId=${appId}&scope=user`,
          ),
          res: { status: 200, headers: new Headers() },
        } as never,
        provider,
      );
      if (!(start instanceof Response)) throw new Error(JSON.stringify(start));
      const authorization = new URL(start.headers.get("Location") ?? "");
      const callback = new URL(
        authorization.searchParams.get("redirect_uri") ?? "",
      );
      callback.searchParams.set("code", "rejected-test-code");
      callback.searchParams.set(
        "state",
        authorization.searchParams.get("state") ?? "",
      );
      const cookie = start.headers
        .getSetCookie()
        .map((value) => value.split(";", 1)[0])
        .join("; ");
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            Response.json(
              { error, error_description: "private provider diagnostic" },
              { status },
            ),
          ),
      );

      const result = await handleWorkspaceProviderOAuthCallback(
        {
          req: new Request(callback, {
            headers: { cookie, accept: "text/html" },
          }),
          res: { status: 200, headers: new Headers() },
        } as never,
        provider,
      );

      if (!(result instanceof Response))
        throw new Error(JSON.stringify(result));
      expect(result.status).toBe(400);
      const html = await result.text();
      expect(html).toContain("Start the connection again.");
      expect(html).toContain(`(${status})`);
      expect(html).not.toContain("private provider diagnostic");
      expect(callbackMocks.saveOAuthTokens).not.toHaveBeenCalled();
    },
  );

  it("rejects a stored flow whose requested scopes no longer match the catalog", async () => {
    const email = "requester@example.com";
    const flow = {
      provider: "gmail",
      flowId: "gmail-flow-invalid-scopes",
      verifier: "gmail-verifier",
      redirectUri: "https://example.test/_agent-native/google/callback",
      owner: email,
      orgId: "org-1",
      appId: "mail-test-app",
      scope: "app",
      requestedScopes: ["https://www.googleapis.com/auth/calendar.readonly"],
      expiresAt: Date.now() + 60_000,
    } satisfies WorkspaceProviderOAuthFlow;
    vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
    callbackMocks.getSession.mockResolvedValue({ email });
    const callbackUrl = new URL(flow.redirectUri);
    callbackUrl.searchParams.set("code", "test-code");
    callbackUrl.searchParams.set(
      "state",
      encodeOAuthState({
        redirectUri: flow.redirectUri,
        owner: email,
        orgId: flow.orgId,
        app: flow.appId,
        scope: flow.scope,
        provider: "gmail",
        flowId: flow.flowId,
      }),
    );
    const event = {
      req: new Request(callbackUrl, {
        headers: {
          cookie: `an_workspace_oauth_gmail_${flow.flowId}=${encodeURIComponent(
            encryptSecretValue(JSON.stringify(flow)),
          )}`,
        },
      }),
      res: { status: 200, headers: new Headers() },
    } as never;

    const result = await handleWorkspaceProviderOAuthCallback(event, "gmail");

    expect(result).toMatchObject({
      error: "OAuth flow cookie has invalid requested scopes.",
    });
    expect(callbackMocks.getOrgContext).not.toHaveBeenCalled();
  });

  // oracle-change: RFC 6749 omission confirms the requested grant and does not establish revocation of earlier account access.
  it.each([[], ["https://www.googleapis.com/auth/calendar.readonly"]])(
    "retains requested and earlier grants when Google omits token scope (%j)",
    async (...previousScopes) => {
      const email = "requester@example.com";
      const redirectUri = "https://example.test/_agent-native/google/callback";
      const requestedScopes = [
        "openid",
        "email",
        "https://www.googleapis.com/auth/gmail.modify",
      ];
      const flow: WorkspaceProviderOAuthFlow = {
        provider: "gmail",
        flowId: "gmail-flow-scope-fallback",
        verifier: "gmail-verifier",
        redirectUri,
        owner: email,
        orgId: "org-1",
        appId: "mail-test-app",
        scope: "user",
        requestedScopes,
        expiresAt: Date.now() + 60_000,
      };
      vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
      resolveSecretMock.mockResolvedValue("test-only-oauth-client-value");
      callbackMocks.getSession.mockResolvedValue({ email });
      callbackMocks.getOrgContext.mockResolvedValue({
        orgId: "org-1",
        email,
        role: "owner",
      });
      callbackMocks.listWorkspaceConnections.mockResolvedValue([]);
      callbackMocks.getOAuthTokens.mockResolvedValue({
        scope: previousScopes.join(" "),
      });
      callbackMocks.upsertWorkspaceConnection.mockResolvedValue({
        id: "gmail-connection-1",
      } as never);
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              access_token: "gmail-access-token",
              refresh_token: "gmail-refresh-token",
              expires_in: 3600,
            }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ email }), { status: 200 }),
        );
      vi.stubGlobal("fetch", fetchMock);
      const state = encodeOAuthState({
        redirectUri,
        owner: email,
        orgId: "org-1",
        app: "mail-test-app",
        scope: "user",
        provider: "gmail",
        flowId: flow.flowId,
      });
      const callbackUrl = new URL(redirectUri);
      callbackUrl.searchParams.set("code", "gmail-code");
      callbackUrl.searchParams.set("state", state);
      const event = {
        req: new Request(callbackUrl, {
          headers: {
            cookie: `an_workspace_oauth_gmail=${encodeURIComponent(
              encryptSecretValue(JSON.stringify(flow)),
            )}`,
          },
        }),
        res: { status: 200, headers: new Headers() },
      } as never;

      await handleWorkspaceProviderOAuthCallback(event, "gmail");

      const [connection] =
        callbackMocks.upsertWorkspaceConnection.mock.calls[0]!;
      expect(connection.scopes).toEqual(requestedScopes);
      expect(connection.status).toBe("connected");
      expect(callbackMocks.getOAuthTokens).toHaveBeenCalledWith(
        "google",
        email,
        email,
      );
      expect(callbackMocks.listWorkspaceConnections).toHaveBeenCalledTimes(1);
      expect(callbackMocks.saveOAuthTokens).toHaveBeenCalledWith(
        "google",
        email,
        expect.objectContaining({
          scope: [...requestedScopes, ...previousScopes].join(" "),
        }),
        email,
      );
    },
  );

  it("keeps the Google account chooser and preselects the signed-in identity", () => {
    const provider = getWorkspaceConnectionProvider("google_calendar")!;
    const url = new URL(
      buildWorkspaceProviderAuthorizationUrl({
        provider,
        clientId: "google-client",
        redirectUri:
          "https://beta.calendar.agent-native.com/_agent-native/connections/oauth/google_calendar/callback",
        state: "signed-state",
        challenge: "unused-challenge",
        loginHint: "work@example.com",
      }),
    );

    expect(url.searchParams.get("include_granted_scopes")).toBe("true");
    expect(url.searchParams.get("prompt")).toBe("consent select_account");
    expect(url.searchParams.get("login_hint")).toBe("work@example.com");
  });

  it("can isolate a Calendar consent request from previously granted Google scopes", () => {
    const provider = getWorkspaceConnectionProvider("google_calendar")!;
    const url = new URL(
      buildWorkspaceProviderAuthorizationUrl({
        provider,
        clientId: "google-client",
        redirectUri: "http://localhost:3000/_agent-native/google/callback",
        state: "signed-state",
        challenge: "unused-challenge",
        includeGrantedScopes: false,
      }),
    );

    expect(url.searchParams.get("include_granted_scopes")).toBe("false");
    expect(url.searchParams.get("scope")?.split(" ")).toEqual([
      "openid",
      "email",
      "profile",
      "https://www.googleapis.com/auth/calendar.readonly",
      "https://www.googleapis.com/auth/calendar.events",
    ]);
  });

  it("omits login_hint when no signed-in identity is available", () => {
    const provider = getWorkspaceConnectionProvider("google_calendar")!;
    const url = new URL(
      buildWorkspaceProviderAuthorizationUrl({
        provider,
        clientId: "google-client",
        redirectUri:
          "https://beta.calendar.agent-native.com/_agent-native/connections/oauth/google_calendar/callback",
        state: "signed-state",
        challenge: "unused-challenge",
      }),
    );

    expect(url.searchParams.has("login_hint")).toBe(false);
    expect(url.searchParams.get("prompt")).toBe("consent select_account");
  });

  it("exchanges Figma codes at the current token endpoint without exposing credentials", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(init?.headers).toMatchObject({
        "Content-Type": "application/x-www-form-urlencoded",
      });
      expect(String(init?.body)).toContain("code_verifier=verifier");
      return new Response(
        JSON.stringify({ access_token: "figma-token", expires_in: 3600 }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const provider = getWorkspaceConnectionProvider("figma")!;
    const tokens = await exchangeWorkspaceProviderOAuthCode({
      providerId: "figma",
      provider,
      clientId: "figma-client",
      clientSecret: "figma-secret",
      code: "code",
      verifier: "verifier",
      redirectUri: "https://app.example.com/callback",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.figma.com/v1/oauth/token",
      expect.any(Object),
    );
    expect(tokens).toMatchObject({
      access_token: "figma-token",
      expiry_date: expect.any(Number),
    });
  });

  it("uses Notion's JSON token exchange and reports only a generic failure", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(init?.headers).toMatchObject({
        Accept: "application/json",
        "Content-Type": "application/json",
      });
      expect(JSON.parse(String(init?.body))).toMatchObject({
        grant_type: "authorization_code",
      });
      expect(JSON.parse(String(init?.body))).not.toHaveProperty(
        "code_verifier",
      );
      return new Response(JSON.stringify({ error: "secret provider detail" }), {
        status: 401,
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const provider = getWorkspaceConnectionProvider("notion")!;
    const exchange = exchangeWorkspaceProviderOAuthCode({
      providerId: "notion",
      provider,
      clientId: "notion-client",
      clientSecret: "notion-secret",
      code: "code",
      verifier: "verifier",
      redirectUri: "https://app.example.com/callback",
    });

    await expect(exchange).rejects.toThrow(
      "Notion OAuth token exchange failed (401).",
    );
    await expect(exchange).rejects.not.toThrow("secret provider detail");
  });

  it("exchanges GitHub authorization codes with bounded JSON responses", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(init?.headers).toMatchObject({
        Accept: "application/json",
        "Content-Type": "application/json",
      });
      expect(JSON.parse(String(init?.body))).toMatchObject({
        client_id: "github-client",
        client_secret: "github-secret",
        code: "code",
        redirect_uri: "https://app.example.com/callback",
      });
      return new Response(JSON.stringify({ access_token: "github-token" }), {
        status: 200,
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const provider = getWorkspaceConnectionProvider("github")!;
    await expect(
      exchangeWorkspaceProviderOAuthCode({
        providerId: "github",
        provider,
        clientId: "github-client",
        clientSecret: "github-secret",
        code: "code",
        verifier: "unused-verifier",
        redirectUri: "https://app.example.com/callback",
      }),
    ).resolves.toMatchObject({ access_token: "github-token" });
  });

  it("exchanges Jira authorization codes as JSON and discovers every accessible site", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/oauth/token")) {
        expect(init?.headers).toMatchObject({
          "Content-Type": "application/json",
        });
        expect(JSON.parse(String(init?.body))).toMatchObject({
          grant_type: "authorization_code",
          client_id: "jira-client",
        });
        return new Response(
          JSON.stringify({ access_token: "jira-token", expires_in: 3600 }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify([
          {
            id: "cloud-1",
            name: "One",
            url: "https://one.atlassian.net",
            scopes: ["read:jira-work"],
          },
          {
            id: "cloud-2",
            name: "Two",
            url: "https://two.atlassian.net",
            scopes: ["read:jira-user"],
          },
        ]),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const provider = getWorkspaceConnectionProvider("jira")!;
    const tokens = await exchangeWorkspaceProviderOAuthCode({
      providerId: "jira",
      provider,
      clientId: "jira-client",
      clientSecret: "jira-secret",
      code: "code",
      verifier: "verifier",
      redirectUri: "https://app.example.com/callback",
    });
    expect(tokens).toMatchObject({
      access_token: "jira-token",
      expiry_date: expect.any(Number),
    });

    const identities = await resolveWorkspaceProviderIdentities("jira", tokens);
    expect(identities).toEqual([
      expect.objectContaining({
        accountId: "cloud-1",
        label: "One",
        config: expect.objectContaining({
          atlassianApiBaseUrl: "https://api.atlassian.com/ex/jira/cloud-1",
        }),
      }),
      expect.objectContaining({ accountId: "cloud-2", label: "Two" }),
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.atlassian.com/oauth/token/accessible-resources",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer jira-token",
        }),
      }),
    );
  });

  it("exchanges HubSpot authorization codes as a form-encoded request", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(init?.headers).toMatchObject({
        "Content-Type": "application/x-www-form-urlencoded",
      });
      const body = new URLSearchParams(String(init?.body));
      expect(body.get("client_id")).toBe("hubspot-client");
      expect(body.get("client_secret")).toBe("hubspot-secret");
      expect(body.get("grant_type")).toBe("authorization_code");
      return new Response(
        JSON.stringify({
          access_token: "hubspot-token",
          refresh_token: "hubspot-refresh",
          expires_in: 1800,
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const provider = getWorkspaceConnectionProvider("hubspot")!;
    await expect(
      exchangeWorkspaceProviderOAuthCode({
        providerId: "hubspot",
        provider,
        clientId: "hubspot-client",
        clientSecret: "hubspot-secret",
        code: "code",
        verifier: "unused-verifier",
        redirectUri: "https://app.example.com/callback",
      }),
    ).resolves.toMatchObject({
      access_token: "hubspot-token",
      refresh_token: "hubspot-refresh",
      expiry_date: expect.any(Number),
    });
  });

  it("exchanges Salesforce authorization codes as a form-encoded request", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(init?.headers).toMatchObject({
        "Content-Type": "application/x-www-form-urlencoded",
      });
      const body = new URLSearchParams(String(init?.body));
      expect(body.get("client_id")).toBe("salesforce-client");
      expect(body.get("client_secret")).toBe("salesforce-secret");
      expect(body.get("grant_type")).toBe("authorization_code");
      return new Response(
        JSON.stringify({
          access_token: "salesforce-token",
          refresh_token: "salesforce-refresh",
          expires_in: 7200,
          instance_url: "https://acme.my.salesforce.com",
          id: "https://login.salesforce.com/id/00Dexample/005example",
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const provider = getWorkspaceConnectionProvider("salesforce")!;
    await expect(
      exchangeWorkspaceProviderOAuthCode({
        providerId: "salesforce",
        provider,
        clientId: "salesforce-client",
        clientSecret: "salesforce-secret",
        code: "code",
        verifier: "unused-verifier",
        redirectUri: "https://app.example.com/callback",
      }),
    ).resolves.toMatchObject({
      access_token: "salesforce-token",
      refresh_token: "salesforce-refresh",
      expiry_date: expect.any(Number),
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://login.salesforce.com/services/oauth2/token",
      expect.any(Object),
    );
  });

  it("exchanges Salesforce sandbox authorization codes at the sandbox issuer", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ access_token: "salesforce-token" }), {
          status: 200,
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await exchangeWorkspaceProviderOAuthCode({
      providerId: "salesforce",
      provider: getWorkspaceConnectionProvider("salesforce")!,
      clientId: "salesforce-client",
      clientSecret: "salesforce-secret",
      code: "code",
      verifier: "unused-verifier",
      redirectUri: "https://app.example.com/callback",
      tokenUrl: salesforceOAuthEndpoint("https://test.salesforce.com", "token"),
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://test.salesforce.com/services/oauth2/token",
      expect.any(Object),
    );
  });

  it("exchanges Sentry authorization codes with PKCE", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(init?.headers).toMatchObject({
        "Content-Type": "application/x-www-form-urlencoded",
      });
      const body = new URLSearchParams(String(init?.body));
      expect(body.get("client_id")).toBe("sentry-client");
      expect(body.get("client_secret")).toBe("sentry-secret");
      expect(body.get("code_verifier")).toBe("verifier");
      return new Response(
        JSON.stringify({
          access_token: "sentry-token",
          refresh_token: "sentry-refresh",
          expires_in: 2_592_000,
          user: { id: "sentry-user", email: "dev@example.com" },
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const provider = getWorkspaceConnectionProvider("sentry")!;
    await expect(
      exchangeWorkspaceProviderOAuthCode({
        providerId: "sentry",
        provider,
        clientId: "sentry-client",
        clientSecret: "sentry-secret",
        code: "code",
        verifier: "verifier",
        redirectUri: "https://app.example.com/callback",
      }),
    ).resolves.toMatchObject({
      access_token: "sentry-token",
      refresh_token: "sentry-refresh",
      expiry_date: expect.any(Number),
    });
  });

  it("exchanges Google authorization codes as a confidential web client", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(init?.headers).toMatchObject({
        "Content-Type": "application/x-www-form-urlencoded",
      });
      expect(init?.headers).not.toHaveProperty("Authorization");
      const body = new URLSearchParams(String(init?.body));
      expect(body.get("client_id")).toBe("google-client");
      expect(body.get("client_secret")).toBe("google-secret");
      return new Response(
        JSON.stringify({
          access_token: "google-access",
          refresh_token: "google-refresh",
          expires_in: 3600,
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    const provider = getWorkspaceConnectionProvider("google_drive")!;

    const tokens = await exchangeWorkspaceProviderOAuthCode({
      providerId: "google_drive",
      provider,
      clientId: "google-client",
      clientSecret: "google-secret",
      code: "code",
      verifier: "unused-verifier",
      redirectUri: "https://app.example.com/callback",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://oauth2.googleapis.com/token",
      expect.any(Object),
    );
    expect(tokens).toMatchObject({
      access_token: "google-access",
      refresh_token: "google-refresh",
      expiry_date: expect.any(Number),
    });
  });

  it("resolves Google account identity through the bounded OpenID userinfo endpoint", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            sub: "google-sub-1",
            email: "designer@example.com",
            name: "Designer",
          }),
          { status: 200 },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      resolveWorkspaceProviderIdentity("google_drive", {
        access_token: "google-access",
      }),
    ).resolves.toEqual({
      accountId: "designer@example.com",
      label: "designer@example.com",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://openidconnect.googleapis.com/v1/userinfo",
      expect.objectContaining({
        headers: { Authorization: "Bearer google-access" },
      }),
    );
  });

  it("resolves GitHub account identity without exposing the access token", async () => {
    const fetchMock = vi.fn(
      async (_url: string, init?: RequestInit) =>
        new Response(JSON.stringify({ login: "octocat", name: "Octo Cat" }), {
          status: 200,
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      resolveWorkspaceProviderIdentity("github", {
        access_token: "github-access",
      }),
    ).resolves.toEqual({ accountId: "octocat", label: "Octo Cat" });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/user",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer github-access",
        }),
      }),
    );
  });

  it("rejects oversized provider responses before parsing them", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("{}", {
            status: 200,
            headers: { "content-length": String(300 * 1024) },
          }),
      ),
    );
    const provider = getWorkspaceConnectionProvider("figma")!;

    await expect(
      exchangeWorkspaceProviderOAuthCode({
        providerId: "figma",
        provider,
        clientId: "figma-client",
        clientSecret: "figma-secret",
        code: "code",
        verifier: "verifier",
        redirectUri: "https://app.example.com/callback",
      }),
    ).rejects.toThrow("Figma OAuth response exceeded the size limit.");
  });
});

it("resolves HubSpot portal identity through the token metadata endpoint", async () => {
  const fetchMock = vi.fn(
    async (_url: string, init?: RequestInit) =>
      new Response(
        JSON.stringify({ hub_id: 12345, hub_domain: "example.hubspot.com" }),
        { status: 200 },
      ),
  );
  vi.stubGlobal("fetch", fetchMock);

  await expect(
    resolveWorkspaceProviderIdentity("hubspot", {
      access_token: "hubspot-access",
    }),
  ).resolves.toEqual({
    accountId: "12345",
    label: "example.hubspot.com",
  });
  expect(fetchMock).toHaveBeenCalledWith(
    "https://api.hubapi.com/oauth/v1/access-tokens/hubspot-access",
    expect.objectContaining({
      headers: { Accept: "application/json" },
    }),
  );
});

it("records a Salesforce organization and validated instance metadata", async () => {
  await expect(
    resolveWorkspaceProviderIdentity("salesforce", {
      access_token: "salesforce-access",
      instance_url: "https://acme.my.salesforce.com",
      id: "https://login.salesforce.com/id/00Dexample/005example",
    }),
  ).resolves.toEqual({
    accountId: "00Dexample",
    label: "acme.my.salesforce.com",
    config: {
      salesforceInstanceUrl: "https://acme.my.salesforce.com",
      salesforceIdentityUrl:
        "https://login.salesforce.com/id/00Dexample/005example",
      salesforceOrganizationId: "00Dexample",
    },
  });

  await expect(
    resolveWorkspaceProviderIdentity("salesforce", {
      access_token: "salesforce-access",
      instance_url: "https://internal.example.test",
      id: "https://login.salesforce.com/id/00Dexample/005example",
    }),
  ).rejects.toThrow(
    "Salesforce OAuth response did not identify the connected organization.",
  );

  await expect(
    resolveWorkspaceProviderIdentity("salesforce", {
      access_token: "salesforce-access",
      instance_url: "https://acme.my.salesforce.com:8443",
      id: "https://login.salesforce.com/id/00Dexample/005example",
    }),
  ).rejects.toThrow(
    "Salesforce OAuth response did not identify the connected organization.",
  );
});

it("resolves Sentry account identity through the authenticated user endpoint", async () => {
  const fetchMock = vi.fn(
    async (_url: string, init?: RequestInit) =>
      new Response(
        JSON.stringify({ id: "sentry-user", email: "dev@example.com" }),
        { status: 200 },
      ),
  );
  vi.stubGlobal("fetch", fetchMock);

  await expect(
    resolveWorkspaceProviderIdentity("sentry", {
      access_token: "sentry-access",
    }),
  ).resolves.toEqual({
    accountId: "sentry-user",
    label: "dev@example.com",
  });
  expect(fetchMock).toHaveBeenCalledWith(
    "https://sentry.io/api/0/users/me/",
    expect.objectContaining({
      headers: {
        Accept: "application/json",
        Authorization: "Bearer sentry-access",
      },
    }),
  );
});

it("uses current Jira OAuth scopes and includes token-level scopes", async () => {
  const email = "requester@example.com";
  const redirectUri =
    "https://example.test/_agent-native/connections/oauth/jira/callback";
  const flow = {
    provider: "jira",
    flowId: "jira-flow-1",
    verifier: "jira-verifier-1",
    redirectUri,
    owner: email,
    orgId: "org-1",
    appId: "brain",
    scope: "user",
    expiresAt: Date.now() + 60_000,
  } as const;
  vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
  resolveSecretMock.mockResolvedValue("test-only-oauth-client-value");
  callbackMocks.getSession.mockResolvedValue({ email });
  callbackMocks.getOrgContext.mockResolvedValue({
    orgId: "org-1",
    email,
    role: "owner",
  });
  callbackMocks.listWorkspaceConnections.mockResolvedValue([
    {
      id: "jira-connection-1",
      accountId: scopedOAuthAccountId("jira", email, "cloud-1"),
      allowedUsers: [email],
      scopes: ["read:jira-work", "read:jira-user", "old:revoked-scope"],
    },
  ]);
  callbackMocks.upsertWorkspaceConnection.mockResolvedValue({
    id: "jira-connection-1",
  } as never);
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          access_token: "jira-access-token",
          refresh_token: "jira-refresh-token",
          expires_in: 3600,
          scope: "read:jira-work read:jira-user offline_access",
        }),
        { status: 200 },
      ),
    )
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          {
            id: "cloud-1",
            name: "Example site",
            url: "https://example.atlassian.net",
            scopes: ["read:jira-work", "read:jira-user"],
          },
        ]),
        { status: 200 },
      ),
    );
  vi.stubGlobal("fetch", fetchMock);

  const state = encodeOAuthState({
    redirectUri,
    owner: email,
    orgId: "org-1",
    app: "brain",
    scope: "user",
    provider: "jira",
    flowId: flow.flowId,
  });
  const callbackUrl = new URL(redirectUri);
  callbackUrl.searchParams.set("code", "jira-code");
  callbackUrl.searchParams.set("state", state);
  const event = {
    req: new Request(callbackUrl, {
      headers: {
        cookie: `an_workspace_oauth_jira=${encodeURIComponent(
          encryptSecretValue(JSON.stringify(flow)),
        )}`,
      },
    }),
    res: { status: 200, headers: new Headers() },
  } as never;

  await handleWorkspaceProviderOAuthCallback(event, "jira");

  expect(callbackMocks.upsertWorkspaceConnection).toHaveBeenCalledWith(
    expect.objectContaining({ provider: "jira" }),
  );
  const [upsertedConnection] =
    callbackMocks.upsertWorkspaceConnection.mock.calls[0] ?? [];
  expect(upsertedConnection.scopes).toEqual(
    expect.arrayContaining([
      "read:jira-work",
      "read:jira-user",
      "offline_access",
    ]),
  );
  expect(upsertedConnection.scopes).not.toContain("old:revoked-scope");
});

describe("oauthFlowFailure", () => {
  const event = (accept?: string) =>
    ({
      req: new Request("https://example.test/start", {
        headers: accept ? { accept } : {},
      }),
      res: { status: 200, headers: new Headers() },
    }) as never;

  it("renders an error page for a browser navigation", async () => {
    const result = oauthFlowFailure(
      event("text/html,application/xhtml+xml"),
      503,
      "Google Drive OAuth client credentials are not configured.",
    );
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).status).toBe(503);
    const body = await (result as Response).text();
    expect(body).toContain("Google Drive OAuth client credentials");
    expect(body).toContain("<!DOCTYPE html>");
  });

  it("keeps returning JSON to a programmatic caller", () => {
    const result = oauthFlowFailure(event("application/json"), 400, "nope");
    expect(result).toEqual({ error: "nope" });
  });

  it("treats a request with no Accept header as programmatic", () => {
    expect(oauthFlowFailure(event(), 400, "nope")).toEqual({ error: "nope" });
  });

  it("escapes the message rather than trusting it as markup", async () => {
    const result = oauthFlowFailure(
      event("text/html"),
      400,
      "<img src=x onerror=alert(1)>",
    );
    const body = await (result as Response).text();
    expect(body).not.toContain("<img src=x");
    expect(body).toContain("&lt;img");
  });

  it("renders a Google account ownership conflict as a safe callback page", async () => {
    const email = "requester@example.com";
    const redirectUri = "https://example.test/_agent-native/google/callback";
    const flow = {
      provider: "google_drive",
      flowId: "flow-1",
      verifier: "verifier-1",
      redirectUri,
      owner: email,
      orgId: "org-1",
      appId: "slides",
      scope: "user",
      expiresAt: Date.now() + 60_000,
    } as const;
    vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
    const state = encodeOAuthState({
      redirectUri,
      owner: email,
      orgId: "org-1",
      app: "slides",
      scope: "user",
      provider: "google_drive",
      flowId: flow.flowId,
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: "test-access-token" }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            email: "linked-owner@example.com",
            sub: "account-1",
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    resolveSecretMock.mockResolvedValue("test-only-oauth-client-value");
    callbackMocks.getSession.mockResolvedValue({ email });
    callbackMocks.getOrgContext.mockResolvedValue({
      orgId: "org-1",
      email,
    });
    callbackMocks.listWorkspaceConnections.mockResolvedValue([]);
    callbackMocks.saveOAuthTokens.mockRejectedValue(
      new OAuthAccountOwnedByOtherUserError({
        provider: "google_drive",
        accountId: "private-account-id",
        existingOwner: "linked-owner@example.com",
        attemptedOwner: email,
      }),
    );

    const callbackUrl = new URL(redirectUri);
    callbackUrl.searchParams.set("code", "test-code");
    callbackUrl.searchParams.set("state", state);
    const event = {
      req: new Request(callbackUrl, {
        headers: {
          accept: "text/html",
          cookie: `an_workspace_oauth_google_drive=${encodeURIComponent(
            encryptSecretValue(JSON.stringify(flow)),
          )}`,
        },
      }),
      res: { status: 200, headers: new Headers() },
    } as never;

    const result = await handleWorkspaceProviderOAuthCallback(
      event,
      "google_drive",
    );

    expect(result).toBeInstanceOf(Response);
    expect((result as Response).status).toBe(409);
    const body = await (result as Response).text();
    expect(body).toContain("already linked to another user");
    expect(body).not.toContain("private-account-id");
    expect(body).not.toContain("linked-owner@example.com");
    expect(body).not.toContain(email);
    expect(callbackMocks.saveOAuthTokens).toHaveBeenCalledOnce();
    expect(callbackMocks.setOAuthDisplayName).not.toHaveBeenCalled();
    expect(callbackMocks.upsertWorkspaceConnection).not.toHaveBeenCalled();
    expect(callbackMocks.upsertWorkspaceConnectionGrant).not.toHaveBeenCalled();
  });
  describe("account ownership conflict return", () => {
    async function runConflict(options: {
      accept: string;
      returnUrl?: string;
    }) {
      const email = "requester@example.com";
      const redirectUri = "https://example.test/_agent-native/google/callback";
      const flow = {
        provider: "google_drive",
        flowId: "flow-return",
        verifier: "verifier-1",
        redirectUri,
        owner: email,
        orgId: "org-1",
        appId: "slides",
        scope: "user",
        ...(options.returnUrl ? { returnUrl: options.returnUrl } : {}),
        expiresAt: Date.now() + 60_000,
      };
      vi.stubEnv("BETTER_AUTH_SECRET", "test-only-oauth-secret");
      const state = encodeOAuthState({
        redirectUri,
        owner: email,
        orgId: "org-1",
        app: "slides",
        scope: "user",
        provider: "google_drive",
        flowId: flow.flowId,
      });
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValueOnce(
            new Response(
              JSON.stringify({ access_token: "test-access-token" }),
              {
                status: 200,
              },
            ),
          )
          .mockResolvedValueOnce(
            new Response(
              JSON.stringify({
                email: "linked-owner@example.com",
                sub: "account-1",
              }),
              { status: 200 },
            ),
          ),
      );
      resolveSecretMock.mockResolvedValue("test-only-oauth-client-value");
      callbackMocks.getSession.mockResolvedValue({ email });
      callbackMocks.getOrgContext.mockResolvedValue({ orgId: "org-1", email });
      callbackMocks.listWorkspaceConnections.mockResolvedValue([]);
      callbackMocks.saveOAuthTokens.mockRejectedValue(
        new OAuthAccountOwnedByOtherUserError({
          provider: "google_drive",
          accountId: "private-account-id",
          existingOwner: "someone-else@example.com",
          attemptedOwner: email,
        }),
      );
      const callbackUrl = new URL(redirectUri);
      callbackUrl.searchParams.set("code", "test-code");
      callbackUrl.searchParams.set("state", state);
      const event = {
        req: new Request(callbackUrl, {
          headers: {
            accept: options.accept,
            cookie: `an_workspace_oauth_google_drive=${encodeURIComponent(
              encryptSecretValue(JSON.stringify(flow)),
            )}`,
          },
        }),
        res: { status: 200, headers: new Headers() },
      } as never;
      return handleWorkspaceProviderOAuthCallback(event, "google_drive");
    }

    it("redirects HTML callers back to the in-app return URL with the error and account", async () => {
      const result = await runConflict({
        accept: "text/html",
        returnUrl: "/settings/integrations?tab=mail",
      });
      expect(result).toBeInstanceOf(Response);
      const response = result as Response;
      expect(response.status).toBe(302);
      const location = new URL(response.headers.get("location") ?? "");
      expect(location.pathname).toBe("/settings/integrations");
      expect(location.searchParams.get("tab")).toBe("mail");
      expect(location.searchParams.get("oauth_error")).toBe(
        OAUTH_ACCOUNT_ALREADY_LINKED_ERROR,
      );
      expect(location.searchParams.get("oauth_account")).toBe(
        "linked-owner@example.com",
      );
      expect(callbackMocks.upsertWorkspaceConnection).not.toHaveBeenCalled();
    });

    it("keeps the JSON error body for non-HTML callers", async () => {
      const result = await runConflict({
        accept: "application/json",
        returnUrl: "/settings/integrations",
      });
      expect(result).toEqual({
        error: expect.stringContaining("already linked to another user"),
      });
    });

    it("falls back to the error page linking to the app root, not login", async () => {
      const result = await runConflict({ accept: "text/html" });
      expect(result).toBeInstanceOf(Response);
      const response = result as Response;
      expect(response.status).toBe(409);
      const body = await response.text();
      expect(body).toContain('href="/"');
      expect(body).not.toContain("Back to login");
    });
  });
});
