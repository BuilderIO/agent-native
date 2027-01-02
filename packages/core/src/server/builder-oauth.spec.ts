import { createHash } from "node:crypto";

import { OAuthError, OAuthErrorCode } from "@modelcontextprotocol/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const startMock = vi.hoisted(() => vi.fn());
const finishMock = vi.hoisted(() => vi.fn());
const readMock = vi.hoisted(() => vi.fn());
const saveMock = vi.hoisted(() => vi.fn());
const revokeMock = vi.hoisted(() => vi.fn());
const getAccessTokenMock = vi.hoisted(() => vi.fn());
const getConnectionStateMock = vi.hoisted(() => vi.fn());
const resolveAccessStateMock = vi.hoisted(() => vi.fn());
const markReconnectMock = vi.hoisted(() => vi.fn());
const validateIssuerMock = vi.hoisted(() => vi.fn());
const getRawTokensMock = vi.hoisted(() => vi.fn());
const listOwnersMock = vi.hoisted(() => vi.fn());
const resolveOrgMock = vi.hoisted(() => vi.fn());
const {
  MockMcpOAuthReauthorizationRequiredError,
  MockMcpOAuthRefreshUnavailableError,
} = vi.hoisted(() => ({
  MockMcpOAuthReauthorizationRequiredError: class extends Error {},
  MockMcpOAuthRefreshUnavailableError: class extends Error {},
}));

vi.mock("../mcp-client/oauth-client.js", () => ({
  startMcpOAuthAuthorization: startMock,
  finishMcpOAuthAuthorization: finishMock,
  readMcpOAuthCredentials: readMock,
  saveMcpOAuthCredentials: saveMock,
  revokeMcpOAuthCredentials: revokeMock,
  getMcpOAuthAccessToken: getAccessTokenMock,
  getMcpOAuthConnectionState: getConnectionStateMock,
  resolveMcpOAuthCredentialAccess: resolveAccessStateMock,
  McpOAuthReauthorizationRequiredError:
    MockMcpOAuthReauthorizationRequiredError,
  McpOAuthRefreshUnavailableError: MockMcpOAuthRefreshUnavailableError,
  markMcpOAuthReconnectRequired: markReconnectMock,
  validateMcpOAuthCallbackIssuer: validateIssuerMock,
}));

vi.mock("../oauth-tokens/store.js", () => ({
  getOAuthTokens: getRawTokensMock,
  listOAuthTokenOwners: listOwnersMock,
}));

vi.mock("../org/context.js", () => ({
  resolveOrgIdForEmail: resolveOrgMock,
}));

const isRestrictedMock = vi.hoisted(() => vi.fn(async () => false));
const readRoleMock = vi.hoisted(() =>
  vi.fn(async (): Promise<string | null> => "member"),
);

const userSettings = vi.hoisted(
  () => new Map<string, Record<string, unknown>>(),
);
const readUserSettingMock = vi.hoisted(() => vi.fn());
vi.mock("../settings/user-settings.js", () => ({
  getUserSettingEntry: readUserSettingMock,
  mutateUserSetting: async (
    email: string,
    key: string,
    updater: (
      current: Record<string, unknown> | null,
    ) => Record<string, unknown>,
  ) => {
    const next = updater(userSettings.get(`${email}|${key}`) ?? null);
    userSettings.set(`${email}|${key}`, next);
    return next;
  },
}));

vi.mock("./personal-provider-key-policy.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("./personal-provider-key-policy.js")
  >()),
  isPersonalProviderKeyUseRestricted: isRestrictedMock,
  readOrgMemberRole: readRoleMock,
}));

import {
  McpOAuthReauthorizationRequiredError,
  McpOAuthRefreshUnavailableError,
} from "../mcp-client/oauth-client.js";
import {
  BUILDER_OAUTH_ISSUER,
  BUILDER_OAUTH_RESOURCE,
  BUILDER_OAUTH_SCOPE,
  BUILDER_OAUTH_SCOPES,
  canRoleConnectPersonalBuilder,
  deleteBuilderOAuthSession,
  exchangeBuilderOAuthAuthorization,
  finishBuilderOAuthAuthorization,
  getBuilderOAuthConnectionScope,
  getBuilderOAuthGrants,
  getBuilderOAuthStoredScope,
  getBuilderOAuthSession,
  hasBuilderOAuthSession,
  hasOwnStoredBuilderOAuthGrantForUse,
  hasStoredBuilderOAuthGrant,
  hasStoredBuilderOAuthGrantForUse,
  listUsersWithStoredBuilderOAuthGrant,
  markBuilderOAuthReconnectRequired,
  resolveBuilderOAuthRequestAccess,
  resolveBuilderOAuthRequestAccessState,
  saveBuilderOAuthCredentials,
  startBuilderOAuthAuthorization,
} from "./builder-oauth.js";
import {
  BUILDER_CONNECTION_CHOICE,
  writeCredentialChoice,
} from "./credential-read-order.js";

beforeEach(() => {
  userSettings.clear();
  readUserSettingMock.mockImplementation(async (email: string, key: string) => {
    const value = userSettings.get(`${email}|${key}`);
    return value === undefined ? { found: false } : { found: true, value };
  });
});

const ownerEmail = "alice@example.com";
const DEFAULT_ORG = "org-default";

const BASE_KEY = "builder-general-resource-v1";
function perOrgKey(orgId: string): string {
  const digest = createHash("sha256").update(orgId).digest("hex");
  return `${BASE_KEY}:o:${digest}`;
}

function perUserKey(email: string): string {
  const digest = createHash("sha256")
    .update(email.trim().toLowerCase())
    .digest("hex");
  return `${BASE_KEY}:u:${digest}`;
}

function credentials(overrides: Record<string, unknown> = {}) {
  return {
    serverUrl: BUILDER_OAUTH_RESOURCE,
    clientInformation: {
      client_id: "<CLIENT_ID_EXAMPLE>",
      issuer: BUILDER_OAUTH_ISSUER,
    },
    discoveryState: {
      authorizationServerUrl: BUILDER_OAUTH_ISSUER,
      authorizationServerMetadata: { issuer: BUILDER_OAUTH_ISSUER },
      resourceMetadata: {
        resource: BUILDER_OAUTH_RESOURCE,
      },
    },
    tokens: {
      access_token: "<ACCESS_TOKEN_EXAMPLE>",
      refresh_token: "<REFRESH_TOKEN_EXAMPLE>",
      scope: BUILDER_OAUTH_SCOPE,
      issuer: BUILDER_OAUTH_ISSUER,
    },
    tokenExpiresAt: Date.now() + 3_600_000,
    ...overrides,
  };
}

// Every save stamps when the grant was connected, so status can tell a fresh
// reconnect from the grant that was already there.
function savedCredentials(
  finished: ReturnType<typeof credentials>,
  connectedBy?: string,
) {
  return {
    ...finished,
    connectedAt: expect.any(Number),
    ...(connectedBy ? { connectedBy } : {}),
  };
}

beforeEach(() => {
  startMock.mockReset();
  finishMock.mockReset();
  readMock.mockReset();
  saveMock.mockReset();
  revokeMock.mockReset();
  getAccessTokenMock.mockReset();
  getConnectionStateMock.mockReset();
  getConnectionStateMock.mockResolvedValue({ kind: "missing" });
  resolveAccessStateMock.mockReset();
  resolveAccessStateMock.mockResolvedValue({
    state: { kind: "missing" },
    accessToken: null,
  });
  markReconnectMock.mockReset();
  markReconnectMock.mockResolvedValue(true);
  validateIssuerMock.mockReset();
  getRawTokensMock.mockReset();
  getRawTokensMock.mockResolvedValue(null);
  resolveOrgMock.mockReset();
  resolveOrgMock.mockResolvedValue(DEFAULT_ORG);
  isRestrictedMock.mockReset();
  isRestrictedMock.mockResolvedValue(false);
  readRoleMock.mockReset();
  readRoleMock.mockResolvedValue("member");
});

describe("own stored Builder OAuth grants", () => {
  it("recognizes a newly saved organization grant only for its signer", async () => {
    await saveBuilderOAuthCredentials({
      ownerEmail: "Alice@Example.com",
      orgId: DEFAULT_ORG,
      scope: "org",
      credentials: credentials(),
    });
    const saved = saveMock.mock.lastCall?.[0];
    getConnectionStateMock.mockImplementation(async ({ key }) =>
      key === saved?.key
        ? { kind: "connected", credential: saved.credentials }
        : { kind: "missing" },
    );

    await expect(
      hasOwnStoredBuilderOAuthGrantForUse(ownerEmail, DEFAULT_ORG),
    ).resolves.toBe(true);
    await expect(
      hasOwnStoredBuilderOAuthGrantForUse("bob@example.com", DEFAULT_ORG),
    ).resolves.toBe(false);
  });

  it("recognizes a connected personal grant only while it is allowed in the organization", async () => {
    getConnectionStateMock.mockImplementation(async ({ key }) =>
      key === perUserKey(ownerEmail)
        ? { kind: "connected", credential: credentials() }
        : { kind: "missing" },
    );

    await expect(
      hasOwnStoredBuilderOAuthGrantForUse(ownerEmail, DEFAULT_ORG),
    ).resolves.toBe(true);
    isRestrictedMock.mockResolvedValue(true);
    await expect(
      hasOwnStoredBuilderOAuthGrantForUse(ownerEmail, DEFAULT_ORG),
    ).resolves.toBe(false);
    expect(getAccessTokenMock).not.toHaveBeenCalled();
  });

  it("counts an expired grant only when it refreshes", async () => {
    getConnectionStateMock.mockImplementation(async ({ key }) =>
      key === perUserKey(ownerEmail)
        ? { kind: "expired", credential: credentials({ tokenExpiresAt: 1 }) }
        : { kind: "missing" },
    );

    getAccessTokenMock.mockResolvedValueOnce("refreshed-token");
    await expect(
      hasOwnStoredBuilderOAuthGrantForUse(ownerEmail, DEFAULT_ORG),
    ).resolves.toBe(true);
    getAccessTokenMock.mockResolvedValueOnce(null);
    await expect(
      hasOwnStoredBuilderOAuthGrantForUse(ownerEmail, DEFAULT_ORG),
    ).resolves.toBe(false);
    getAccessTokenMock.mockRejectedValueOnce(
      new McpOAuthRefreshUnavailableError(),
    );
    await expect(
      hasOwnStoredBuilderOAuthGrantForUse(ownerEmail, DEFAULT_ORG),
    ).rejects.toBeInstanceOf(McpOAuthRefreshUnavailableError);
  });

  it("does not count a grant that needs reconnecting", async () => {
    getConnectionStateMock.mockImplementation(async ({ key }) =>
      key === perUserKey(ownerEmail)
        ? { kind: "reconnect_required", credential: credentials() }
        : { kind: "missing" },
    );

    await expect(
      hasOwnStoredBuilderOAuthGrantForUse(ownerEmail, DEFAULT_ORG),
    ).resolves.toBe(false);
    expect(getAccessTokenMock).not.toHaveBeenCalled();
  });

  it("distinguishes an unreadable grant from an absent grant", async () => {
    getConnectionStateMock.mockResolvedValueOnce({
      kind: "malformed",
      reason: "unreadable",
    });
    await expect(
      hasOwnStoredBuilderOAuthGrantForUse(ownerEmail, null),
    ).rejects.toThrow("The stored Builder OAuth grant could not be read.");
    await expect(
      hasOwnStoredBuilderOAuthGrantForUse(ownerEmail, null),
    ).resolves.toBe(false);
  });
});

describe("Builder hosted user OAuth", () => {
  it("uses the exact fixed Builder contract and requests every Builder scope up front", () => {
    expect({
      issuer: BUILDER_OAUTH_ISSUER,
      resource: BUILDER_OAUTH_RESOURCE,
      scopes: BUILDER_OAUTH_SCOPES,
    }).toEqual({
      issuer: "https://mcp.builder.io",
      resource: "https://api.builder.io",
      scopes: [
        "builder:ai:invoke",
        "builder:agents:run",
        "builder:browser:connect",
        "builder:assets:write",
        "builder:content:read",
        "builder:content:write",
        "builder:projects:read",
        "builder:projects:write",
        "builder:designsystem:read",
        "builder:designsystem:write",
      ],
    });
    expect(BUILDER_OAUTH_SCOPES.join(" ")).not.toContain("offline_access");
  });

  it("starts public PKCE authorization with Builder's fixed resource and scope", async () => {
    startMock.mockResolvedValue({
      authorizationUrl: new URL("https://mcp.builder.io/oauth/authorize"),
      codeVerifier: "<PKCE_VERIFIER_EXAMPLE>",
      clientInformation: { client_id: "<CLIENT_ID_EXAMPLE>" },
      discoveryState: { authorizationServerUrl: BUILDER_OAUTH_ISSUER },
    });

    await expect(
      startBuilderOAuthAuthorization({
        ownerEmail,
        redirectUri: "https://app.example.com/_agent-native/builder/callback",
        state: "<STATE_EXAMPLE>",
      }),
    ).resolves.toEqual({
      authorizationUrl: "https://mcp.builder.io/oauth/authorize",
      pending: {
        codeVerifier: "<PKCE_VERIFIER_EXAMPLE>",
        clientInformation: { client_id: "<CLIENT_ID_EXAMPLE>" },
        discoveryState: { authorizationServerUrl: BUILDER_OAUTH_ISSUER },
        redirectUri: "https://app.example.com/_agent-native/builder/callback",
      },
    });
    expect(startMock).toHaveBeenCalledWith({
      serverUrl: BUILDER_OAUTH_RESOURCE,
      redirectUrl: "https://app.example.com/_agent-native/builder/callback",
      state: "<STATE_EXAMPLE>",
      scope: BUILDER_OAUTH_SCOPES.join(" "),
      resourceMetadataUrl:
        "https://mcp.builder.io/.well-known/oauth-protected-resource/api",
    });
  });

  it.each([
    [
      "BUILDER_APP_HOST",
      "  https://beta.builder.io/  ",
      "https://beta.builder.io",
    ],
    [
      "BUILDER_PUBLIC_APP_HOST",
      "https://qa.builder.io",
      "https://qa.builder.io",
    ],
    [
      "BUILDER_APP_URL",
      "https://beta.builder.io/app",
      "https://beta.builder.io",
    ],
    ["BUILDER_ORIGIN", "https://builder.io", "https://builder.io"],
  ])(
    "appends allowlisted app_origin from %s on Builder OAuth authorize URLs",
    async (envKey, envValue, expectedOrigin) => {
      vi.stubEnv(envKey, envValue);
      try {
        startMock.mockResolvedValue({
          authorizationUrl: new URL(
            "https://mcp.builder.io/oauth/authorize?client_id=test",
          ),
          codeVerifier: "<PKCE_VERIFIER_EXAMPLE>",
          clientInformation: { client_id: "<CLIENT_ID_EXAMPLE>" },
          discoveryState: { authorizationServerUrl: BUILDER_OAUTH_ISSUER },
        });

        const started = await startBuilderOAuthAuthorization({
          ownerEmail,
          redirectUri: "https://app.example.com/_agent-native/builder/callback",
          state: "<STATE_EXAMPLE>",
        });

        const url = new URL(started.authorizationUrl);
        expect(url.searchParams.get("client_id")).toBe("test");
        expect(url.searchParams.get("app_origin")).toBe(expectedOrigin);
      } finally {
        vi.unstubAllEnvs();
      }
    },
  );

  it.each(["https://evil.example.com", "not-a-valid-url", "   "])(
    "ignores unallowlisted or malformed Builder app origin %j when starting OAuth",
    async (envValue) => {
      vi.stubEnv("BUILDER_APP_HOST", envValue);
      try {
        startMock.mockResolvedValue({
          authorizationUrl: new URL("https://mcp.builder.io/oauth/authorize"),
          codeVerifier: "<PKCE_VERIFIER_EXAMPLE>",
          clientInformation: { client_id: "<CLIENT_ID_EXAMPLE>" },
          discoveryState: { authorizationServerUrl: BUILDER_OAUTH_ISSUER },
        });

        const started = await startBuilderOAuthAuthorization({
          ownerEmail,
          redirectUri: "https://app.example.com/_agent-native/builder/callback",
          state: "<STATE_EXAMPLE>",
        });

        expect(
          new URL(started.authorizationUrl).searchParams.has("app_origin"),
        ).toBe(false);
      } finally {
        vi.unstubAllEnvs();
      }
    },
  );

  it("separates PKCE exchange from credential persistence", async () => {
    const finished = credentials();
    finishMock.mockResolvedValue({ credentials: finished });

    const exchanged = await exchangeBuilderOAuthAuthorization({
      ownerEmail,
      code: "<AUTHORIZATION_CODE_EXAMPLE>",
      iss: BUILDER_OAUTH_ISSUER,
      pending: {
        codeVerifier: "<PKCE_VERIFIER_EXAMPLE>",
        clientInformation: { client_id: "<CLIENT_ID_EXAMPLE>" },
        discoveryState: finished.discoveryState,
        redirectUri: "https://app.example.com/_agent-native/builder/callback",
      },
    });

    expect(exchanged).toEqual(finished);
    expect(saveMock).not.toHaveBeenCalled();

    await saveBuilderOAuthCredentials({
      ownerEmail,
      orgId: DEFAULT_ORG,
      role: "owner",
      credentials: exchanged,
    });
    expect(saveMock).toHaveBeenCalledWith({
      key: perOrgKey(DEFAULT_ORG),
      scope: "org",
      scopeId: DEFAULT_ORG,
      serverUrl: BUILDER_OAUTH_RESOURCE,
      credentials: savedCredentials(finished, ownerEmail),
    });
  });

  it("replaces an expired stored grant with a new OAuth result without authorizing the old grant", async () => {
    const previous = credentials({ expiresAt: 1, reconnectRequired: true });
    readMock.mockResolvedValue(previous);
    getAccessTokenMock.mockRejectedValue(new Error("Previous grant expired"));
    const fresh = credentials();
    await saveBuilderOAuthCredentials({
      ownerEmail: "qa@example.com",
      orgId: DEFAULT_ORG,
      role: "owner",
      credentials: fresh,
    });
    expect(saveMock).toHaveBeenCalledWith(
      expect.objectContaining({
        credentials: savedCredentials(fresh, "qa@example.com"),
      }),
    );
    expect(getAccessTokenMock).not.toHaveBeenCalled();
    expect(readMock).not.toHaveBeenCalled();
  });

  it("stores a completed grant in the explicit normalized user custody slot", async () => {
    const finished = credentials();
    finishMock.mockResolvedValue({ credentials: finished });

    await finishBuilderOAuthAuthorization({
      ownerEmail: "Alice@Example.com ",
      code: "<AUTHORIZATION_CODE_EXAMPLE>",
      iss: BUILDER_OAUTH_ISSUER,
      pending: {
        codeVerifier: "<PKCE_VERIFIER_EXAMPLE>",
        clientInformation: { client_id: "<CLIENT_ID_EXAMPLE>" },
        discoveryState: finished.discoveryState,
        redirectUri: "https://app.example.com/_agent-native/builder/callback",
      },
    });

    expect(saveMock).toHaveBeenCalledWith({
      key: perUserKey(ownerEmail),
      scope: "user",
      scopeId: ownerEmail,
      serverUrl: BUILDER_OAUTH_RESOURCE,
      credentials: savedCredentials(finished),
    });
    expect(validateIssuerMock).toHaveBeenCalledWith(
      finished.discoveryState,
      BUILDER_OAUTH_ISSUER,
    );
    expect(finishMock).toHaveBeenCalledWith(
      expect.objectContaining({ iss: BUILDER_OAUTH_ISSUER }),
    );
  });

  it("records the requested scopes when the token response omits them", async () => {
    const finished = credentials({
      tokens: {
        access_token: "<ACCESS_TOKEN_EXAMPLE>",
        issuer: BUILDER_OAUTH_ISSUER,
      },
    });
    finishMock.mockResolvedValue({ credentials: finished });

    await finishBuilderOAuthAuthorization({
      ownerEmail,
      code: "<AUTHORIZATION_CODE_EXAMPLE>",
      iss: BUILDER_OAUTH_ISSUER,
      pending: {
        codeVerifier: "<PKCE_VERIFIER_EXAMPLE>",
        clientInformation: { client_id: "<CLIENT_ID_EXAMPLE>" },
        discoveryState: finished.discoveryState,
        redirectUri: "https://app.example.com/_agent-native/builder/callback",
      },
    });

    expect(saveMock).toHaveBeenCalledWith(
      expect.objectContaining({
        credentials: expect.objectContaining({
          tokens: expect.objectContaining({
            scope: BUILDER_OAUTH_SCOPES.join(" "),
          }),
        }),
      }),
    );
  });

  it("leaves a declared scope claim untouched", async () => {
    const finished = credentials({
      tokens: {
        access_token: "<ACCESS_TOKEN_EXAMPLE>",
        scope: BUILDER_OAUTH_SCOPE,
        issuer: BUILDER_OAUTH_ISSUER,
      },
    });
    finishMock.mockResolvedValue({ credentials: finished });

    await finishBuilderOAuthAuthorization({
      ownerEmail,
      code: "<AUTHORIZATION_CODE_EXAMPLE>",
      iss: BUILDER_OAUTH_ISSUER,
      pending: {
        codeVerifier: "<PKCE_VERIFIER_EXAMPLE>",
        clientInformation: { client_id: "<CLIENT_ID_EXAMPLE>" },
        discoveryState: finished.discoveryState,
        redirectUri: "https://app.example.com/_agent-native/builder/callback",
      },
    });

    expect(saveMock).toHaveBeenCalledWith(
      expect.objectContaining({ credentials: savedCredentials(finished) }),
    );
  });

  it("does not accept a completed exchange bound to another resource", async () => {
    const finished = credentials({
      serverUrl: "https://unrelated.example.com",
    });
    finishMock.mockResolvedValue({ credentials: finished });
    await expect(
      finishBuilderOAuthAuthorization({
        ownerEmail,
        code: "<AUTHORIZATION_CODE_EXAMPLE>",
        pending: {
          codeVerifier: "<PKCE_VERIFIER_EXAMPLE>",
          clientInformation: { client_id: "<CLIENT_ID_EXAMPLE>" },
          discoveryState: finished.discoveryState,
          redirectUri: "https://app.example.com/_agent-native/builder/callback",
        },
      }),
    ).rejects.toThrow("another resource");
    expect(saveMock).not.toHaveBeenCalled();
  });

  it("rejects a callback issuer mismatch before exchanging the code", async () => {
    const finished = credentials();
    validateIssuerMock.mockImplementation(() => {
      throw new Error("issuer mismatch");
    });

    await expect(
      finishBuilderOAuthAuthorization({
        ownerEmail,
        code: "<AUTHORIZATION_CODE_EXAMPLE>",
        iss: "https://unrelated.example.com",
        pending: {
          codeVerifier: "<PKCE_VERIFIER_EXAMPLE>",
          clientInformation: { client_id: "<CLIENT_ID_EXAMPLE>" },
          discoveryState: finished.discoveryState,
          redirectUri: "https://app.example.com/_agent-native/builder/callback",
        },
      }),
    ).rejects.toThrow("issuer mismatch");
    expect(finishMock).not.toHaveBeenCalled();
  });

  it("keys token-store lookups by the caller's org", async () => {
    resolveOrgMock.mockResolvedValue("org-acme");
    getRawTokensMock.mockResolvedValue(null);
    await hasBuilderOAuthSession("Bob@Example.com");
    expect(getRawTokensMock).toHaveBeenCalledWith(
      "mcp",
      perOrgKey("org-acme"),
      "org:org-acme",
    );
  });

  it("does not fall back to the active org when the caller has no org", async () => {
    resolveOrgMock.mockResolvedValue("org-acme");

    await expect(hasBuilderOAuthSession(ownerEmail, null)).resolves.toBe(false);
    expect(getRawTokensMock).toHaveBeenCalledTimes(1);
    expect(getRawTokensMock).toHaveBeenCalledWith(
      "mcp",
      perUserKey(ownerEmail),
      "user:alice@example.com",
    );
  });

  it("does not treat an unreadable empty token bundle as OAuth custody", async () => {
    resolveOrgMock.mockResolvedValue("org-acme");
    getRawTokensMock.mockImplementation(
      async (_provider: string, _key: string, owner: string) =>
        owner === "org:org-acme" ? {} : null,
    );

    await expect(hasBuilderOAuthSession(ownerEmail)).resolves.toBe(false);
    await expect(hasStoredBuilderOAuthGrantForUse(ownerEmail)).resolves.toBe(
      true,
    );
  });

  it("finds no stored grant when no token row exists", async () => {
    resolveOrgMock.mockResolvedValue("org-acme");
    getRawTokensMock.mockResolvedValue(null);

    await expect(hasStoredBuilderOAuthGrantForUse(ownerEmail)).resolves.toBe(
      false,
    );
  });

  it("does not treat a non-record token bundle as OAuth custody", async () => {
    resolveOrgMock.mockResolvedValue("org-acme");
    getRawTokensMock.mockResolvedValue("not-a-token-bundle");

    await expect(hasBuilderOAuthSession(ownerEmail)).resolves.toBe(false);
  });

  it("shares one org-scoped credential across members of the same org", async () => {
    resolveOrgMock.mockResolvedValue("org-acme");
    getRawTokensMock.mockImplementation(
      async (_provider: string, _key: string, owner: string) =>
        owner === "org:org-acme" ? {} : null,
    );
    getAccessTokenMock.mockResolvedValue("<ACCESS_TOKEN_EXAMPLE>");
    readMock.mockResolvedValue(credentials());

    await getBuilderOAuthSession("alice@example.com");
    await getBuilderOAuthSession("bob@example.com");

    const keys = getAccessTokenMock.mock.calls.map((c) => c[0].key);
    expect(keys).toEqual([perOrgKey("org-acme"), perOrgKey("org-acme")]);
    expect(getAccessTokenMock).toHaveBeenCalledWith(
      expect.objectContaining({ scope: "org", scopeId: "org-acme" }),
    );
  });

  it("stores a completed grant under the org scope when the connector has an org", async () => {
    resolveOrgMock.mockResolvedValue("org-acme");
    const finished = credentials();
    finishMock.mockResolvedValue({ credentials: finished });

    await finishBuilderOAuthAuthorization({
      ownerEmail,
      role: "owner",
      code: "<AUTHORIZATION_CODE_EXAMPLE>",
      iss: BUILDER_OAUTH_ISSUER,
      pending: {
        codeVerifier: "<PKCE_VERIFIER_EXAMPLE>",
        clientInformation: { client_id: "<CLIENT_ID_EXAMPLE>" },
        discoveryState: finished.discoveryState,
        redirectUri: "https://app.example.com/_agent-native/builder/callback",
      },
    });

    expect(saveMock).toHaveBeenCalledWith({
      key: perOrgKey("org-acme"),
      scope: "org",
      scopeId: "org-acme",
      serverUrl: BUILDER_OAUTH_RESOURCE,
      credentials: savedCredentials(finished, ownerEmail),
    });
  });

  it("keeps member OAuth credentials in personal custody", async () => {
    const finished = credentials();
    finishMock.mockResolvedValue({ credentials: finished });

    await finishBuilderOAuthAuthorization({
      ownerEmail,
      orgId: "org-acme",
      role: "member",
      code: "<AUTHORIZATION_CODE_EXAMPLE>",
      iss: BUILDER_OAUTH_ISSUER,
      pending: {
        codeVerifier: "<PKCE_VERIFIER_EXAMPLE>",
        clientInformation: { client_id: "<CLIENT_ID_EXAMPLE>" },
        discoveryState: finished.discoveryState,
        redirectUri: "https://app.example.com/_agent-native/builder/callback",
      },
    });

    expect(saveMock).toHaveBeenCalledWith(
      expect.objectContaining({
        key: perUserKey(ownerEmail),
        scope: "user",
        scopeId: ownerEmail,
      }),
    );
  });

  it("stores under the org captured at start, not the active org at callback", async () => {
    resolveOrgMock.mockResolvedValue("org-switched");
    const finished = credentials();
    finishMock.mockResolvedValue({ credentials: finished });

    await finishBuilderOAuthAuthorization({
      ownerEmail,
      orgId: "org-started",
      role: "owner",
      code: "<AUTHORIZATION_CODE_EXAMPLE>",
      iss: BUILDER_OAUTH_ISSUER,
      pending: {
        codeVerifier: "<PKCE_VERIFIER_EXAMPLE>",
        clientInformation: { client_id: "<CLIENT_ID_EXAMPLE>" },
        discoveryState: finished.discoveryState,
        redirectUri: "https://app.example.com/_agent-native/builder/callback",
      },
    });

    expect(saveMock).toHaveBeenCalledWith({
      key: perOrgKey("org-started"),
      scope: "org",
      scopeId: "org-started",
      serverUrl: BUILDER_OAUTH_RESOURCE,
      credentials: savedCredentials(finished, ownerEmail),
    });
    expect(resolveOrgMock).not.toHaveBeenCalled();
  });

  it("reports the requesting user's email even when the token is org-scoped", async () => {
    resolveOrgMock.mockResolvedValue("org-acme");
    getRawTokensMock.mockImplementation(
      async (_provider: string, _key: string, owner: string) =>
        owner === "org:org-acme" ? {} : null,
    );
    getAccessTokenMock.mockResolvedValue("<ACCESS_TOKEN_EXAMPLE>");
    readMock.mockResolvedValue(credentials());

    await expect(
      resolveBuilderOAuthRequestAccess({
        ownerEmail: "Bob@Example.com",
        requiredScope: BUILDER_OAUTH_SCOPE,
      }),
    ).resolves.toMatchObject({ ownerEmail: "bob@example.com" });
  });

  it("reports no custody from the same access resolution used for dispatch", async () => {
    await expect(
      resolveBuilderOAuthRequestAccessState({
        ownerEmail,
        requiredScope: BUILDER_OAUTH_SCOPE,
        orgId: null,
      }),
    ).resolves.toEqual({ kind: "not_connected" });
    expect(resolveAccessStateMock).toHaveBeenCalledTimes(1);
    expect(resolveAccessStateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: "user",
        scopeId: ownerEmail,
        serverUrl: BUILDER_OAUTH_RESOURCE,
      }),
    );
  });

  it("keeps malformed stored custody fail-closed", async () => {
    resolveAccessStateMock.mockResolvedValue({
      state: {
        kind: "malformed",
        revision: 1,
        legacyRevision: 0,
        reason: "structure",
      },
      accessToken: null,
    });

    await expect(
      resolveBuilderOAuthRequestAccessState({
        ownerEmail,
        requiredScope: BUILDER_OAUTH_SCOPE,
        orgId: null,
      }),
    ).resolves.toEqual({ kind: "unusable" });
  });

  it("reports stored custody this key cannot open as unreadable, not as an expired sign-in", async () => {
    resolveAccessStateMock.mockResolvedValue({
      state: {
        kind: "malformed",
        revision: 1,
        legacyRevision: 0,
        reason: "unreadable",
      },
      accessToken: null,
    });

    await expect(
      resolveBuilderOAuthRequestAccessState({
        ownerEmail,
        requiredScope: BUILDER_OAUTH_SCOPE,
        orgId: null,
      }),
    ).resolves.toEqual({ kind: "unreadable" });
  });

  it("asks to reconnect when one grant is unreadable and another one needs reconnecting", async () => {
    resolveAccessStateMock.mockImplementation(
      async (options: { scope: "user" | "org" }) =>
        options.scope === "user"
          ? {
              state: {
                kind: "malformed",
                revision: 1,
                legacyRevision: 0,
                reason: "unreadable",
              },
              accessToken: null,
            }
          : {
              state: {
                kind: "reconnect_required",
                credential: credentials(),
                revision: 2,
                legacyRevision: 0,
              },
              accessToken: null,
            },
    );

    await expect(
      resolveBuilderOAuthRequestAccessState({
        ownerEmail,
        requiredScope: BUILDER_OAUTH_SCOPE,
        orgId: DEFAULT_ORG,
      }),
    ).resolves.toEqual({ kind: "unusable" });
  });

  it("runs on a readable grant when another one cannot be read", async () => {
    resolveAccessStateMock.mockImplementation(
      async (options: { scope: "user" | "org" }) =>
        options.scope === "user"
          ? {
              state: {
                kind: "malformed",
                revision: 1,
                legacyRevision: 0,
                reason: "unreadable",
              },
              accessToken: null,
            }
          : {
              state: { kind: "connected", credential: credentials() },
              accessToken: "<ACCESS_TOKEN_EXAMPLE>",
            },
    );

    await expect(
      resolveBuilderOAuthRequestAccessState({
        ownerEmail,
        requiredScope: BUILDER_OAUTH_SCOPE,
        orgId: DEFAULT_ORG,
      }),
    ).resolves.toMatchObject({
      kind: "available",
      access: { scope: "org" },
    });
  });

  it("returns usable access and scope from one credential resolution", async () => {
    resolveAccessStateMock.mockResolvedValue({
      state: { kind: "connected", credential: credentials() },
      accessToken: "<ACCESS_TOKEN_EXAMPLE>",
    });

    await expect(
      resolveBuilderOAuthRequestAccessState({
        ownerEmail: "Alice@Example.com",
        requiredScope: BUILDER_OAUTH_SCOPE,
        orgId: null,
      }),
    ).resolves.toMatchObject({
      kind: "available",
      access: {
        accessToken: "<ACCESS_TOKEN_EXAMPLE>",
        ownerEmail,
        scope: "user",
        scopes: [BUILDER_OAUTH_SCOPE],
      },
    });
    expect(resolveAccessStateMock).toHaveBeenCalledTimes(1);
  });

  it("passes a forced refresh through to the MCP OAuth credential boundary", async () => {
    resolveAccessStateMock.mockResolvedValue({
      state: { kind: "connected", credential: credentials() },
      accessToken: "<ACCESS_TOKEN_EXAMPLE>",
    });

    await expect(
      resolveBuilderOAuthRequestAccessState({
        ownerEmail,
        requiredScope: BUILDER_OAUTH_SCOPE,
        orgId: null,
        forceRefresh: true,
      }),
    ).resolves.toMatchObject({ kind: "available" });

    expect(resolveAccessStateMock).toHaveBeenCalledWith(
      expect.objectContaining({ forceRefresh: true }),
    );
  });

  it("marks a dispatch grant for reconnect only when Builder rejects the refresh, not on a transient failure", async () => {
    resolveAccessStateMock.mockResolvedValue({
      state: { kind: "connected", credential: credentials() },
      accessToken: "<ACCESS_TOKEN_EXAMPLE>",
    });

    await resolveBuilderOAuthRequestAccessState({
      ownerEmail,
      requiredScope: BUILDER_OAUTH_SCOPE,
      orgId: null,
    });

    const refreshFailurePolicy =
      resolveAccessStateMock.mock.calls[0]?.[0]
        ?.shouldMarkReconnectRequiredOnRefreshFailure;
    expect(refreshFailurePolicy?.(new TypeError("fetch failed"))).toBe(false);
    expect(
      refreshFailurePolicy?.(
        new OAuthError(OAuthErrorCode.ServerError, "token endpoint failed"),
      ),
    ).toBe(false);
    expect(
      refreshFailurePolicy?.(
        new OAuthError(OAuthErrorCode.InvalidGrant, "refresh token revoked"),
      ),
    ).toBe(true);
  });

  it("reports a transient dispatch refresh failure as retryable, not as an unusable grant", async () => {
    resolveAccessStateMock.mockResolvedValue({
      state: { kind: "expired", credential: credentials() },
      accessToken: null,
      refreshFailure: "transient",
    });

    await expect(
      resolveBuilderOAuthRequestAccessState({
        ownerEmail,
        requiredScope: BUILDER_OAUTH_SCOPE,
        orgId: null,
      }),
    ).rejects.toBeInstanceOf(McpOAuthRefreshUnavailableError);
  });

  it("runs on the org grant when the personal grant refresh is temporarily unavailable", async () => {
    resolveAccessStateMock.mockImplementation(async (options) =>
      options.scope === "user"
        ? {
            state: { kind: "expired", credential: credentials() },
            accessToken: null,
            refreshFailure: "transient",
          }
        : {
            state: { kind: "connected", credential: credentials() },
            accessToken: "<ORG_ACCESS_TOKEN_EXAMPLE>",
          },
    );

    await expect(
      resolveBuilderOAuthRequestAccessState({
        ownerEmail,
        requiredScope: BUILDER_OAUTH_SCOPE,
      }),
    ).resolves.toMatchObject({
      kind: "available",
      access: { accessToken: "<ORG_ACCESS_TOKEN_EXAMPLE>", scope: "org" },
    });
  });

  it("force-refreshes only the Builder grant selected for the request", async () => {
    resolveOrgMock.mockResolvedValue("org-acme");
    resolveAccessStateMock.mockResolvedValue({
      state: { kind: "connected", credential: credentials() },
      accessToken: "<ACCESS_TOKEN_EXAMPLE>",
    });

    const initial = await resolveBuilderOAuthRequestAccessState({
      ownerEmail,
      requiredScope: BUILDER_OAUTH_SCOPE,
      orgId: "org-acme",
    });
    expect(initial.kind).toBe("available");
    if (initial.kind !== "available")
      throw new Error("Expected Builder access");
    const selectedConnectionId = initial.access.connectionId;
    resolveAccessStateMock.mockClear();

    await resolveBuilderOAuthRequestAccessState({
      ownerEmail,
      requiredScope: BUILDER_OAUTH_SCOPE,
      orgId: "org-acme",
      forceRefresh: true,
      connectionId: selectedConnectionId,
    });

    expect(resolveAccessStateMock).toHaveBeenCalledTimes(1);
    expect(resolveAccessStateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        key: selectedConnectionId,
        forceRefresh: true,
      }),
    );
  });

  it("does not return a stored access token after reconnect is required", async () => {
    getAccessTokenMock.mockResolvedValue(null);

    await expect(getBuilderOAuthSession(ownerEmail)).resolves.toBeNull();
    expect(readMock).not.toHaveBeenCalled();
  });

  it("marks reconnect required for a revoked OAuth grant", async () => {
    getRawTokensMock.mockImplementation(
      async (_provider: string, _key: string, owner: string) =>
        owner === "org:org-default" ? {} : null,
    );
    await markBuilderOAuthReconnectRequired(ownerEmail);
    expect(markReconnectMock).toHaveBeenCalledWith({
      key: perOrgKey(DEFAULT_ORG),
      scope: "org",
      scopeId: DEFAULT_ORG,
      serverUrl: BUILDER_OAUTH_RESOURCE,
    });
  });

  it("treats malformed Builder-owned custody as present so callers fail closed", async () => {
    getRawTokensMock.mockResolvedValue({ corrupt: true });
    readMock.mockResolvedValue(null);
    await expect(hasBuilderOAuthSession(ownerEmail)).resolves.toBe(true);
    await expect(getBuilderOAuthSession(ownerEmail)).resolves.toBeNull();
  });

  it("accepts custody whose serverUrl was canonicalized with a trailing slash", async () => {
    getRawTokensMock.mockResolvedValue({});
    getAccessTokenMock.mockResolvedValue("<ACCESS_TOKEN_EXAMPLE>");
    readMock.mockResolvedValue(
      credentials({
        serverUrl: `${BUILDER_OAUTH_RESOURCE}/`,
      }),
    );
    await expect(getBuilderOAuthSession(ownerEmail)).resolves.toMatchObject({
      accessToken: "<ACCESS_TOKEN_EXAMPLE>",
      scopes: [BUILDER_OAUTH_SCOPE],
    });
  });

  it("parses scopes for status and rejects an insufficient requested scope", async () => {
    getRawTokensMock.mockResolvedValue({});
    getAccessTokenMock.mockResolvedValue("<ACCESS_TOKEN_EXAMPLE>");
    readMock.mockResolvedValue(
      credentials({
        tokens: {
          access_token: "<ACCESS_TOKEN_EXAMPLE>",
          scope: "builder:ai:invoke builder:context:read",
          issuer: BUILDER_OAUTH_ISSUER,
        },
      }),
    );
    await expect(getBuilderOAuthSession(ownerEmail)).resolves.toMatchObject({
      scopes: ["builder:ai:invoke", "builder:context:read"],
    });
    await expect(
      resolveBuilderOAuthRequestAccess({
        ownerEmail,
        requiredScope: "builder:assets:write",
      }),
    ).rejects.toThrow("does not grant builder:assets:write");
  });

  it("falls back to an org grant when a personal grant lacks the requested scope", async () => {
    resolveOrgMock.mockResolvedValue("org-acme");
    getRawTokensMock.mockResolvedValue({});
    getAccessTokenMock.mockResolvedValue("<ACCESS_TOKEN_EXAMPLE>");
    readMock.mockImplementation(async (options: { scope: "user" | "org" }) =>
      options.scope === "user"
        ? credentials()
        : credentials({
            tokens: {
              access_token: "<ACCESS_TOKEN_EXAMPLE>",
              scope: BUILDER_OAUTH_SCOPES.join(" "),
              issuer: BUILDER_OAUTH_ISSUER,
            },
          }),
    );

    await expect(
      resolveBuilderOAuthRequestAccess({
        ownerEmail,
        requiredScope: "builder:assets:write",
      }),
    ).resolves.toMatchObject({ scope: "org", scopes: BUILDER_OAUTH_SCOPES });
  });

  it("reports the usable org grant when personal custody needs reconnect", async () => {
    resolveOrgMock.mockResolvedValue("org-acme");
    getRawTokensMock.mockResolvedValue({});
    getAccessTokenMock.mockImplementation(
      async (options: { scope: "user" | "org" }) =>
        options.scope === "user" ? null : "<ACCESS_TOKEN_EXAMPLE>",
    );
    readMock.mockResolvedValue(credentials());

    await expect(getBuilderOAuthConnectionScope(ownerEmail)).resolves.toBe(
      "org",
    );
  });

  it("reports stored custody for disconnect even when its token is unusable", async () => {
    getRawTokensMock.mockImplementation(
      async (_provider: string, _key: string, owner: string) =>
        owner === "org:org-default" ? {} : null,
    );
    getAccessTokenMock.mockResolvedValue(null);

    await expect(getBuilderOAuthStoredScope(ownerEmail)).resolves.toBe("org");
    expect(getAccessTokenMock).not.toHaveBeenCalled();
  });

  it("keeps a scope-less legacy credential AI-only", async () => {
    getRawTokensMock.mockResolvedValue({});
    getAccessTokenMock.mockResolvedValue("<ACCESS_TOKEN_EXAMPLE>");
    readMock.mockResolvedValue(
      credentials({
        tokens: {
          access_token: "<ACCESS_TOKEN_EXAMPLE>",
          issuer: BUILDER_OAUTH_ISSUER,
        },
      }),
    );

    await expect(getBuilderOAuthSession(ownerEmail)).resolves.toMatchObject({
      scopes: [BUILDER_OAUTH_SCOPE],
    });
    await expect(
      resolveBuilderOAuthRequestAccess({
        ownerEmail,
        requiredScope: "builder:assets:write",
      }),
    ).rejects.toThrow("does not grant builder:assets:write");
  });

  it("fails closed for a credential whose issuer or resource binding changed", async () => {
    getRawTokensMock.mockResolvedValue({});
    getAccessTokenMock.mockResolvedValue("<ACCESS_TOKEN_EXAMPLE>");
    readMock.mockResolvedValue(
      credentials({
        discoveryState: {
          authorizationServerUrl: "https://other.example.com",
          authorizationServerMetadata: {
            issuer: "https://other.example.com",
            authorization_endpoint: "https://other.example.com/oauth/authorize",
            token_endpoint: "https://other.example.com/oauth/token",
            registration_endpoint: "https://other.example.com/oauth/register",
            revocation_endpoint: "https://other.example.com/oauth/revoke",
          },
          resourceMetadata: {
            resource: BUILDER_OAUTH_RESOURCE,
            authorization_servers: ["https://other.example.com"],
          },
        },
      }),
    );
    await expect(getBuilderOAuthSession(ownerEmail)).resolves.toBeNull();
  });

  it("delegates expiring bundles to the guarded generic OAuth refresher", async () => {
    getRawTokensMock.mockImplementation(
      async (_provider: string, _key: string, owner: string) =>
        owner === "org:org-default" ? {} : null,
    );
    let stored = credentials({ tokenExpiresAt: Date.now() + 1_000 });
    readMock.mockImplementation(async () => stored);
    getAccessTokenMock.mockImplementation(async () => {
      stored = credentials({
        tokens: {
          ...stored.tokens,
          access_token: "<ROTATED_ACCESS_TOKEN_EXAMPLE>",
          refresh_token: "<ROTATED_REFRESH_TOKEN_EXAMPLE>",
        },
      });
      return "<ROTATED_ACCESS_TOKEN_EXAMPLE>";
    });

    await expect(getBuilderOAuthSession(ownerEmail)).resolves.toMatchObject({
      accessToken: "<ROTATED_ACCESS_TOKEN_EXAMPLE>",
      scopes: [BUILDER_OAUTH_SCOPE],
    });
    expect(getAccessTokenMock).toHaveBeenCalledWith({
      key: perOrgKey(DEFAULT_ORG),
      scope: "org",
      scopeId: DEFAULT_ORG,
      serverUrl: BUILDER_OAUTH_RESOURCE,
      forceRefresh: undefined,
      throwOnTransientRefreshFailure: true,
      shouldMarkReconnectRequiredOnRefreshFailure: expect.any(Function),
    });
    const refreshFailurePolicy =
      getAccessTokenMock.mock.calls[0]?.[0]
        ?.shouldMarkReconnectRequiredOnRefreshFailure;
    expect(
      refreshFailurePolicy?.(new Error("authorization server unavailable")),
    ).toBe(false);
    expect(
      refreshFailurePolicy?.(
        new OAuthError(OAuthErrorCode.InvalidGrant, "refresh token revoked"),
      ),
    ).toBe(true);
    expect(
      refreshFailurePolicy?.(
        new OAuthError(OAuthErrorCode.InvalidClient, "OAuth client rejected"),
      ),
    ).toBe(true);
    expect(
      refreshFailurePolicy?.(
        new OAuthError(
          OAuthErrorCode.UnauthorizedClient,
          "OAuth client is unauthorized",
        ),
      ),
    ).toBe(true);
    expect(
      refreshFailurePolicy?.(
        new McpOAuthReauthorizationRequiredError("refresh token missing"),
      ),
    ).toBe(true);
  });

  it("tries the org grant when a personal grant refresh is temporarily unavailable", async () => {
    getRawTokensMock.mockResolvedValue({});
    readMock.mockResolvedValue(credentials());
    getAccessTokenMock.mockImplementation(async (options) => {
      if (options.scope === "user") {
        throw new McpOAuthRefreshUnavailableError();
      }
      return "<ORG_ACCESS_TOKEN_EXAMPLE>";
    });

    await expect(getBuilderOAuthSession(ownerEmail)).resolves.toMatchObject({
      accessToken: "<ORG_ACCESS_TOKEN_EXAMPLE>",
      scope: "org",
    });
    expect(
      getAccessTokenMock.mock.calls.map(([options]) => options.scope),
    ).toEqual(["user", "org"]);
  });

  it("returns no session and does not double-mark when the resolver yields no token", async () => {
    readMock.mockResolvedValue(
      credentials({ tokenExpiresAt: Date.now() + 1_000 }),
    );
    getAccessTokenMock.mockResolvedValue(null);

    await expect(getBuilderOAuthSession(ownerEmail)).resolves.toBeNull();
    expect(markReconnectMock).not.toHaveBeenCalled();
  });

  it("revokes remotely on disconnect and always deletes local custody", async () => {
    getRawTokensMock.mockImplementation(
      async (_provider: string, _key: string, owner: string) =>
        owner === "org:org-default" ? {} : null,
    );
    revokeMock.mockResolvedValue({
      local: "deleted",
      remote: "succeeded",
    });

    await expect(deleteBuilderOAuthSession(ownerEmail)).resolves.toEqual({
      localDeleted: true,
      remoteRevoked: true,
    });
    expect(revokeMock).toHaveBeenCalledWith({
      key: perOrgKey(DEFAULT_ORG),
      scope: "org",
      scopeId: DEFAULT_ORG,
      serverUrl: BUILDER_OAUTH_RESOURCE,
    });
  });

  it("deletes local custody even when Builder revocation fails", async () => {
    getRawTokensMock.mockImplementation(
      async (_provider: string, _key: string, owner: string) =>
        owner === "org:org-default" ? {} : null,
    );
    revokeMock.mockResolvedValue({
      local: "deleted",
      remote: "failed",
    });

    await expect(deleteBuilderOAuthSession(ownerEmail)).resolves.toEqual({
      localDeleted: true,
      remoteRevoked: false,
    });
    expect(revokeMock).toHaveBeenCalledTimes(1);
  });
});

describe("Builder organization and personal connections", () => {
  // A tiny token store keyed like the real one, so a save, a read, and a
  // delete all see the same rows.
  function installTokenStore() {
    const rows = new Map<string, Record<string, unknown>>();
    const rowKey = (options: { scope: string; scopeId: string }) =>
      `${options.scope}:${options.scopeId}`;
    saveMock.mockImplementation(async (options) => {
      rows.set(rowKey(options), options.credentials);
    });
    getRawTokensMock.mockImplementation(
      async (_provider: string, _key: string, owner: string) =>
        rows.has(owner) ? { stored: true } : null,
    );
    readMock.mockImplementation(async (options) => rows.get(rowKey(options)));
    getAccessTokenMock.mockImplementation(async (options) =>
      rows.has(rowKey(options)) ? `<ACCESS_TOKEN_${options.scope}>` : null,
    );
    revokeMock.mockImplementation(async (options) => {
      rows.delete(rowKey(options));
      return { local: "deleted", remote: "succeeded" };
    });
    return rows;
  }

  it("honors an explicit scope over the connector's role", async () => {
    installTokenStore();
    await expect(
      saveBuilderOAuthCredentials({
        ownerEmail,
        orgId: "org-acme",
        role: "member",
        scope: "org",
        credentials: credentials(),
      }),
    ).resolves.toBe("org");
    await expect(
      saveBuilderOAuthCredentials({
        ownerEmail,
        orgId: "org-acme",
        role: "owner",
        scope: "user",
        credentials: credentials(),
      }),
    ).resolves.toBe("user");
    expect(saveMock.mock.calls.map(([options]) => options.scope)).toEqual([
      "org",
      "user",
    ]);
  });

  it("refuses an explicit org write with no organization instead of saving it personally", async () => {
    resolveOrgMock.mockResolvedValue(null);
    await expect(
      saveBuilderOAuthCredentials({
        ownerEmail,
        role: "owner",
        scope: "org",
        credentials: credentials(),
      }),
    ).rejects.toThrow("An organization is required");
    expect(saveMock).not.toHaveBeenCalled();
  });

  it("uses a member's personal grant for them only and falls back to the org's once it is removed", async () => {
    installTokenStore();
    await saveBuilderOAuthCredentials({
      ownerEmail: "admin@example.com",
      orgId: DEFAULT_ORG,
      role: "admin",
      credentials: credentials(),
    });
    await saveBuilderOAuthCredentials({
      ownerEmail,
      orgId: DEFAULT_ORG,
      role: "member",
      scope: "user",
      credentials: credentials(),
    });

    await expect(
      getBuilderOAuthSession(ownerEmail, DEFAULT_ORG),
    ).resolves.toMatchObject({ scope: "user" });
    await expect(
      getBuilderOAuthSession("bob@example.com", DEFAULT_ORG),
    ).resolves.toMatchObject({ scope: "org" });

    await deleteBuilderOAuthSession(ownerEmail, "user", DEFAULT_ORG);

    await expect(
      getBuilderOAuthSession(ownerEmail, DEFAULT_ORG),
    ).resolves.toMatchObject({ scope: "org" });
    await expect(
      hasStoredBuilderOAuthGrant("admin@example.com", "org", DEFAULT_ORG),
    ).resolves.toBe(true);
  });

  it("uses only the selected org OAuth grant when storage access is explicit", async () => {
    const rows = installTokenStore();
    rows.set(`user:${ownerEmail}`, credentials());
    rows.set(`org:${DEFAULT_ORG}`, credentials());

    await expect(
      getBuilderOAuthSession(ownerEmail, DEFAULT_ORG, undefined, {
        orgOnly: true,
      }),
    ).resolves.toMatchObject({ scope: "org" });
    expect(getRawTokensMock.mock.calls.map((call) => call[2])).toEqual([
      `org:${DEFAULT_ORG}`,
    ]);
  });

  it("does not use a personal OAuth grant for an explicit storage scope with no org", async () => {
    const rows = installTokenStore();
    rows.set(`user:${ownerEmail}`, credentials());
    resolveOrgMock.mockResolvedValue("org-active");

    await expect(
      hasBuilderOAuthSession(ownerEmail, null, { orgOnly: true }),
    ).resolves.toBe(false);
    await expect(
      getBuilderOAuthSession(ownerEmail, null, undefined, { orgOnly: true }),
    ).resolves.toBeNull();
    expect(getRawTokensMock).not.toHaveBeenCalled();
    expect(resolveOrgMock).not.toHaveBeenCalled();
  });

  it("finds personal grants for a whole organization in one batched read", async () => {
    listOwnersMock.mockImplementation(
      async (_provider: string, accountIds: string[]) => [
        { accountId: accountIds[0], owner: "user:ann@example.com" },
        // A row under the right key but another owner is not this member's.
        { accountId: accountIds[1], owner: "user:someone-else@example.com" },
      ],
    );

    await expect(
      listUsersWithStoredBuilderOAuthGrant([
        "ann@example.com",
        "bob@example.com",
        "cy@example.com",
      ]),
    ).resolves.toEqual(new Set(["ann@example.com"]));
    expect(listOwnersMock).toHaveBeenCalledTimes(1);
    expect(listOwnersMock.mock.calls[0]![0]).toBe("mcp");
    expect(listOwnersMock.mock.calls[0]![1]).toHaveLength(3);
    expect(getRawTokensMock).not.toHaveBeenCalled();
  });

  it("reports both grants when both exist, each on its own", async () => {
    const rows = installTokenStore();
    rows.set(`org:${DEFAULT_ORG}`, { ...credentials(), connectedAt: 1_000 });
    rows.set(`user:${ownerEmail}`, {
      ...credentials(),
      connectedAt: 2_000,
      oauthLifecycle: { reconnectReason: "invalid_grant" },
    });

    await expect(
      getBuilderOAuthGrants(ownerEmail, DEFAULT_ORG),
    ).resolves.toEqual({
      org: { connectedAt: 1_000, needsReconnect: false },
      personal: { connectedAt: 2_000, needsReconnect: true, restricted: false },
    });
  });

  it("skips a restricted member's personal grant for the org's and keeps it stored", async () => {
    const rows = installTokenStore();
    rows.set(`org:${DEFAULT_ORG}`, { ...credentials(), connectedAt: 1_000 });
    rows.set(`user:${ownerEmail}`, { ...credentials(), connectedAt: 2_000 });
    isRestrictedMock.mockResolvedValue(true);

    await expect(
      getBuilderOAuthSession(ownerEmail, DEFAULT_ORG),
    ).resolves.toMatchObject({ scope: "org" });
    await expect(
      getBuilderOAuthGrants(ownerEmail, DEFAULT_ORG),
    ).resolves.toEqual({
      org: { connectedAt: 1_000, needsReconnect: false },
      personal: { connectedAt: 2_000, needsReconnect: false, restricted: true },
    });
    expect(isRestrictedMock).toHaveBeenCalledWith({
      email: ownerEmail,
      orgId: DEFAULT_ORG,
    });
    expect(rows.has(`user:${ownerEmail}`)).toBe(true);

    // Turning the restriction off restores the personal grant.
    isRestrictedMock.mockResolvedValue(false);
    await expect(
      getBuilderOAuthSession(ownerEmail, DEFAULT_ORG),
    ).resolves.toMatchObject({ scope: "user" });
  });

  it("runs a caller on the org's grant ahead of their own only when they chose it", async () => {
    const rows = installTokenStore();
    rows.set(`org:${DEFAULT_ORG}`, { ...credentials(), connectedAt: 1_000 });
    rows.set(`user:${ownerEmail}`, { ...credentials(), connectedAt: 2_000 });
    // oracle-change: the caller's recorded choice orders the grants now, not their role
    readRoleMock.mockResolvedValue("member");
    await expect(
      getBuilderOAuthSession(ownerEmail, DEFAULT_ORG),
    ).resolves.toMatchObject({ scope: "user" });

    await writeCredentialChoice({
      email: ownerEmail,
      orgId: DEFAULT_ORG,
      key: BUILDER_CONNECTION_CHOICE,
      use: "shared",
    });
    await expect(
      getBuilderOAuthSession(ownerEmail, DEFAULT_ORG),
    ).resolves.toMatchObject({ scope: "org" });
    expect(rows.has(`user:${ownerEmail}`)).toBe(true);

    rows.delete(`org:${DEFAULT_ORG}`);
    await expect(
      getBuilderOAuthSession(ownerEmail, DEFAULT_ORG),
    ).resolves.toMatchObject({ scope: "user" });
  });

  it("fails the grant lookup when the caller's choice can't be read, instead of guessing", async () => {
    const rows = installTokenStore();
    rows.set(`org:${DEFAULT_ORG}`, { ...credentials(), connectedAt: 1_000 });
    rows.set(`user:${ownerEmail}`, { ...credentials(), connectedAt: 2_000 });
    readUserSettingMock.mockRejectedValue(new Error("db query timed out"));
    await expect(
      getBuilderOAuthSession(ownerEmail, DEFAULT_ORG),
    ).rejects.toThrow("db query timed out");
  });

  it("reports a stored grant that no longer reads as Builder custody as needing reconnect", async () => {
    getRawTokensMock.mockImplementation(
      async (_provider: string, _key: string, owner: string) =>
        owner === `org:${DEFAULT_ORG}` ? { corrupt: true } : null,
    );
    readMock.mockResolvedValue(null);

    await expect(
      getBuilderOAuthGrants(ownerEmail, DEFAULT_ORG),
    ).resolves.toEqual({
      org: { connectedAt: null, needsReconnect: true },
    });
  });

  it("reports no grants as an empty record and skips the org lookup without an org", async () => {
    await expect(getBuilderOAuthGrants(ownerEmail, null)).resolves.toEqual({});
    expect(getRawTokensMock).toHaveBeenCalledTimes(1);
    expect(resolveOrgMock).not.toHaveBeenCalled();
  });

  it("lets owners and admins connect only the organization's connection", () => {
    expect(canRoleConnectPersonalBuilder("owner")).toBe(false);
    expect(canRoleConnectPersonalBuilder("admin")).toBe(false);
    expect(canRoleConnectPersonalBuilder("member")).toBe(true);
    expect(canRoleConnectPersonalBuilder(null)).toBe(true);
  });
});
