import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActionContractError } from "../action.js";
import { AppSecretDecryptionError } from "../secrets/errors.js";
import {
  canAuthorizeBuilderApiRequest,
  hasBuilderApiCredentialCustody,
  hasStoredBuilderApiOAuthGrant,
  isBuilderReauthorizationRequired,
  resolveBuilderApiAuthorization,
  resolveBuilderRequestAuthorization,
} from "./builder-api-auth.js";

describe("Builder status reauthorization", () => {
  it.each([
    [new AppSecretDecryptionError(), true],
    [
      new CredentialStoreUnavailableErrorMock(new AppSecretDecryptionError()),
      true,
    ],
    [
      new CredentialStoreUnavailableErrorMock(
        new Error("database unavailable"),
      ),
      false,
    ],
    [new Error("unexpected failure"), false],
    [
      new ActionContractError("Example expired grant", {
        errorCode: "builder_oauth_reauthorization_required",
        statusCode: 400,
      }),
      true,
    ],
  ])(
    "classifies %s without treating store outages as expired grants",
    (error, expected) => {
      expect(isBuilderReauthorizationRequired(error)).toBe(expected);
    },
  );
});

const getBuilderOAuthSessionMock = vi.hoisted(() => vi.fn());
const getRequestContextMock = vi.hoisted(() => vi.fn());
const hasBuilderOAuthSessionMock = vi.hoisted(() => vi.fn());
const hasStoredBuilderOAuthGrantForUseMock = vi.hoisted(() => vi.fn());
const resolveBuilderCredentialMock = vi.hoisted(() => vi.fn());
const resolveBuilderCredentialsMock = vi.hoisted(() => vi.fn());
const listRemoteServersMock = vi.hoisted(() => vi.fn());
const toHttpServerConfigAsyncMock = vi.hoisted(() => vi.fn());
const readMcpOAuthCredentialsMock = vi.hoisted(() => vi.fn());
const CredentialStoreUnavailableErrorMock = vi.hoisted(
  () =>
    class CredentialStoreUnavailableError extends Error {
      readonly errorCode = "credential_store_unavailable";
      readonly retryable = true;

      constructor(cause?: unknown) {
        super("Credential store unavailable", { cause });
        this.name = "CredentialStoreUnavailableError";
      }
    },
);
const getRequestUserEmailMock = vi.hoisted(() => vi.fn());
const getRequestOrgIdMock = vi.hoisted(() => vi.fn());
const getRequestBuilderStorageCredentialOrgIdMock = vi.hoisted(() => vi.fn());

vi.mock("./builder-oauth.js", () => ({
  getBuilderOAuthSession: getBuilderOAuthSessionMock,
  hasBuilderOAuthSession: hasBuilderOAuthSessionMock,
  hasStoredBuilderOAuthGrantForUse: hasStoredBuilderOAuthGrantForUseMock,
}));
vi.mock("./credential-provider.js", () => ({
  CredentialStoreUnavailableError: CredentialStoreUnavailableErrorMock,
  resolveBuilderCredential: resolveBuilderCredentialMock,
  resolveBuilderCredentials: resolveBuilderCredentialsMock,
}));
vi.mock("../mcp-client/remote-store.js", () => ({
  listRemoteServers: listRemoteServersMock,
  toHttpServerConfigAsync: toHttpServerConfigAsyncMock,
}));
vi.mock("../mcp-client/oauth-client.js", () => ({
  readMcpOAuthCredentials: readMcpOAuthCredentialsMock,
}));
vi.mock("./request-context.js", () => ({
  getRequestContext: getRequestContextMock,
  getRequestUserEmail: getRequestUserEmailMock,
  getRequestOrgId: getRequestOrgIdMock,
  getRequestBuilderStorageCredentialOrgId:
    getRequestBuilderStorageCredentialOrgIdMock,
}));

const ASSETS_WRITE = "builder:assets:write";
const PUBLISH_ISSUER = "https://mcp.builder.io";

function accessToken(claims: Record<string, unknown>) {
  return `header.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.signature`;
}

function publishCredentials(issuer = PUBLISH_ISSUER) {
  return {
    serverUrl: "https://mcp.builder.io/mcp/publish",
    clientInformation: { client_id: "builder-client", issuer },
    discoveryState: {
      authorizationServerUrl: issuer,
      authorizationServerMetadata: { issuer },
      resourceMetadata: {
        resource: "https://mcp.builder.io/mcp/publish",
        authorization_servers: [issuer],
      },
    },
    tokens: {
      access_token: "publish-oauth-token",
      scope: "mcp:publish:read",
      issuer,
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  getRequestUserEmailMock.mockReturnValue("user@example.com");
  getRequestOrgIdMock.mockReturnValue(undefined);
  getRequestBuilderStorageCredentialOrgIdMock.mockReturnValue(undefined);
  hasBuilderOAuthSessionMock.mockResolvedValue(false);
  hasStoredBuilderOAuthGrantForUseMock.mockResolvedValue(false);
  getBuilderOAuthSessionMock.mockResolvedValue(null);
  resolveBuilderCredentialMock.mockResolvedValue(null);
  resolveBuilderCredentialsMock.mockResolvedValue({
    publicKey: null,
    userId: null,
  });
  listRemoteServersMock.mockResolvedValue([]);
  toHttpServerConfigAsyncMock.mockResolvedValue({});
  readMcpOAuthCredentialsMock.mockResolvedValue(null);
});

describe("resolveBuilderApiAuthorization", () => {
  it("uses the OAuth token when the grant carries the required scope", async () => {
    hasBuilderOAuthSessionMock.mockResolvedValue(true);
    getBuilderOAuthSessionMock.mockResolvedValue({
      accessToken: "<OAUTH_TOKEN_EXAMPLE>",
      scopes: ["builder:ai:invoke", ASSETS_WRITE],
    });
    resolveBuilderCredentialMock.mockResolvedValue("bpk-legacy");

    await expect(resolveBuilderApiAuthorization(ASSETS_WRITE)).resolves.toBe(
      "Bearer <OAUTH_TOKEN_EXAMPLE>",
    );
    expect(getBuilderOAuthSessionMock).toHaveBeenCalledWith(
      "user@example.com",
      null,
      ASSETS_WRITE,
      { forceRefresh: undefined },
    );
    expect(resolveBuilderCredentialMock).not.toHaveBeenCalled();
  });

  it("forces an OAuth token refresh when the caller saw a 401", async () => {
    hasBuilderOAuthSessionMock.mockResolvedValue(true);
    getBuilderOAuthSessionMock.mockResolvedValue({
      accessToken: "<FRESH_OAUTH_TOKEN_EXAMPLE>",
      scopes: [ASSETS_WRITE],
    });

    await expect(
      resolveBuilderApiAuthorization(ASSETS_WRITE, { forceRefresh: true }),
    ).resolves.toBe("Bearer <FRESH_OAUTH_TOKEN_EXAMPLE>");
    expect(getBuilderOAuthSessionMock).toHaveBeenCalledWith(
      "user@example.com",
      null,
      ASSETS_WRITE,
      { forceRefresh: true },
    );
  });

  it("names the missing scope instead of falling back to a legacy key", async () => {
    hasBuilderOAuthSessionMock.mockResolvedValue(true);
    getBuilderOAuthSessionMock.mockResolvedValue({
      accessToken: "<OAUTH_TOKEN_EXAMPLE>",
      scopes: ["builder:ai:invoke"],
      scope: "user",
    });
    resolveBuilderCredentialMock.mockResolvedValue("bpk-legacy");

    await expect(
      resolveBuilderApiAuthorization(ASSETS_WRITE),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "builder_oauth_reauthorization_required",
      message:
        "Builder.io access needs re-authorizing to grant builder:assets:write. Open Settings and authorize Builder.io again.",
      statusCode: 400,
      details: { reason: "missing_scope", scope: ASSETS_WRITE },
    });
    expect(resolveBuilderCredentialMock).not.toHaveBeenCalled();
  });

  it("asks for re-authorization when custody exists but no session resolves", async () => {
    hasBuilderOAuthSessionMock.mockResolvedValue(true);
    getBuilderOAuthSessionMock.mockResolvedValue(null);
    resolveBuilderCredentialMock.mockResolvedValue("bpk-legacy");

    await expect(resolveBuilderApiAuthorization(ASSETS_WRITE)).rejects.toThrow(
      /access expired/,
    );
  });

  it("reports a retryable error when the OAuth session read is unavailable", async () => {
    hasBuilderOAuthSessionMock.mockResolvedValue(true);
    getBuilderOAuthSessionMock.mockRejectedValue({
      code: "ECHECKOUTTIMEOUT",
    });

    await expect(
      resolveBuilderApiAuthorization(ASSETS_WRITE),
    ).rejects.toBeInstanceOf(CredentialStoreUnavailableErrorMock);
  });

  it.each(["ECONNREFUSED", "EAI_AGAIN", "CONNECT_TIMEOUT", "ETIMEDOUT"])(
    "classifies stored custody transport %s without reclassifying provider refresh",
    async (code) => {
      const cause = Object.assign(new Error("Fake transport failure"), {
        code,
      });
      hasBuilderOAuthSessionMock.mockRejectedValue(cause);
      await expect(
        resolveBuilderApiAuthorization(ASSETS_WRITE),
      ).rejects.toBeInstanceOf(CredentialStoreUnavailableErrorMock);
      hasBuilderOAuthSessionMock.mockResolvedValue(true);
      getBuilderOAuthSessionMock.mockRejectedValue(cause);
      await expect(resolveBuilderApiAuthorization(ASSETS_WRITE)).rejects.toBe(
        cause,
      );
    },
  );

  it("reports a retryable error when the OAuth custody read is unavailable", async () => {
    hasBuilderOAuthSessionMock.mockRejectedValue({
      code: "ECHECKOUTTIMEOUT",
    });

    await expect(
      resolveBuilderApiAuthorization(ASSETS_WRITE),
    ).rejects.toBeInstanceOf(CredentialStoreUnavailableErrorMock);
  });

  it("uses the legacy private key when there is no OAuth grant", async () => {
    resolveBuilderCredentialMock.mockResolvedValue("bpk-legacy");
    resolveBuilderCredentialsMock.mockResolvedValue({
      privateKey: "bpk-legacy",
      publicKey: null,
      userId: null,
    });

    await expect(resolveBuilderApiAuthorization(ASSETS_WRITE)).resolves.toBe(
      "Bearer bpk-legacy",
    );
    expect(resolveBuilderCredentialMock).toHaveBeenCalledWith(
      "BUILDER_PRIVATE_KEY",
    );
  });

  it("reports not connected when neither credential kind answers", async () => {
    await expect(resolveBuilderApiAuthorization(ASSETS_WRITE)).rejects.toThrow(
      /not connected/,
    );
  });

  it("binds the lookup to the request organization, not the active one", async () => {
    getRequestOrgIdMock.mockReturnValue("org-recording");
    hasBuilderOAuthSessionMock.mockResolvedValue(true);
    getBuilderOAuthSessionMock.mockResolvedValue({
      accessToken: "<OAUTH_TOKEN_EXAMPLE>",
      scopes: ["builder:ai:invoke", ASSETS_WRITE],
    });

    await resolveBuilderApiAuthorization(ASSETS_WRITE);

    expect(hasBuilderOAuthSessionMock).toHaveBeenCalledWith(
      "user@example.com",
      "org-recording",
    );
    expect(getBuilderOAuthSessionMock).toHaveBeenCalledWith(
      "user@example.com",
      "org-recording",
      ASSETS_WRITE,
      { forceRefresh: undefined },
    );
  });

  it("skips the OAuth lookup with no request owner", async () => {
    getRequestUserEmailMock.mockReturnValue(undefined);
    resolveBuilderCredentialMock.mockResolvedValue("bpk-deploy");
    resolveBuilderCredentialsMock.mockResolvedValue({
      privateKey: "bpk-deploy",
      publicKey: null,
      userId: null,
    });

    await expect(resolveBuilderApiAuthorization(ASSETS_WRITE)).resolves.toBe(
      "Bearer bpk-deploy",
    );
    expect(hasBuilderOAuthSessionMock).not.toHaveBeenCalled();
  });
});

describe("resolveBuilderRequestAuthorization", () => {
  it("uses the Studio key without naming a Builder user", async () => {
    getRequestContextMock.mockReturnValueOnce({
      anStudio: {
        key: {
          privateKey: "studio-private-key",
          spaceId: "studio-space",
          builderUserId: "builder-user",
        },
      },
    });

    await expect(resolveBuilderRequestAuthorization()).resolves.toEqual({
      token: "studio-private-key",
      authorization: "Bearer studio-private-key",
      source: "legacy",
      legacyPublicKey: "studio-space",
    });
  });

  it("uses the org-scoped Publish MCP grant for database reads", async () => {
    getRequestOrgIdMock.mockReturnValue("org-1");
    listRemoteServersMock.mockImplementation(async (scope, scopeId) =>
      scope === "org" && scopeId === "org-1"
        ? [
            {
              id: "builder-publish",
              name: "Builder.io",
              url: "https://mcp.builder.io/mcp/publish",
              oauthSecretKey: "builder-publish-oauth",
            },
          ]
        : [],
    );
    toHttpServerConfigAsyncMock.mockResolvedValue({
      headers: { Authorization: "Bearer publish-oauth-token" },
    });
    readMcpOAuthCredentialsMock.mockResolvedValue(publishCredentials());

    await expect(
      resolveBuilderRequestAuthorization({ oauthResource: "publish" }),
    ).resolves.toEqual({
      token: "publish-oauth-token",
      authorization: "Bearer publish-oauth-token",
      source: "oauth",
      oauthScope: "org",
      oauthResource: "publish",
    });
    expect(hasBuilderOAuthSessionMock).not.toHaveBeenCalled();
    expect(resolveBuilderCredentialMock).not.toHaveBeenCalled();
  });

  it("accepts the refresh scope returned with a read-only Publish grant", async () => {
    getRequestOrgIdMock.mockReturnValue("org-1");
    listRemoteServersMock.mockResolvedValue([
      {
        id: "builder-publish",
        name: "Builder.io",
        url: "https://mcp.builder.io/mcp/publish",
        oauthSecretKey: "builder-publish-oauth",
      },
    ]);
    const credentials = publishCredentials();
    credentials.tokens.scope = "mcp:publish:read offline_access";
    readMcpOAuthCredentialsMock.mockResolvedValue(credentials);
    toHttpServerConfigAsyncMock.mockResolvedValue({
      headers: { Authorization: "Bearer publish-oauth-token" },
    });

    await expect(
      resolveBuilderRequestAuthorization({ oauthResource: "publish" }),
    ).resolves.toMatchObject({
      source: "oauth",
      authorization: "Bearer publish-oauth-token",
    });
  });

  it("does not fall back when Publish OAuth custody needs reconnecting", async () => {
    getRequestOrgIdMock.mockReturnValue("org-1");
    listRemoteServersMock.mockResolvedValue([
      {
        id: "builder-publish",
        name: "Builder.io",
        url: "https://mcp.builder.io/mcp/publish",
        oauthSecretKey: "builder-publish-oauth",
      },
    ]);
    readMcpOAuthCredentialsMock.mockResolvedValue(publishCredentials());
    toHttpServerConfigAsyncMock.mockResolvedValue({ headers: {} });
    resolveBuilderCredentialMock.mockResolvedValue("legacy-key");

    await expect(
      resolveBuilderRequestAuthorization({ oauthResource: "publish" }),
    ).rejects.toThrow(/Publish access expired/);
    expect(resolveBuilderCredentialMock).not.toHaveBeenCalled();
  });

  it("does not fall back to a legacy key when general OAuth custody exists without a Publish grant", async () => {
    hasBuilderOAuthSessionMock.mockResolvedValue(true);
    resolveBuilderCredentialMock.mockResolvedValue("legacy-key");

    await expect(
      resolveBuilderRequestAuthorization({ oauthResource: "publish" }),
    ).rejects.toThrow(/Publish access is not connected/);
    expect(resolveBuilderCredentialMock).not.toHaveBeenCalled();
  });

  it("rejects a personal Publish grant instead of consuming or bypassing it", async () => {
    getRequestOrgIdMock.mockReturnValue("org-1");
    listRemoteServersMock.mockImplementation(async (scope) =>
      scope === "user"
        ? [
            {
              id: "personal-builder-publish",
              name: "Builder.io",
              url: "https://mcp.builder.io/mcp/publish",
              oauthSecretKey: "personal-builder-publish-oauth",
            },
          ]
        : [],
    );
    resolveBuilderCredentialMock.mockResolvedValue("legacy-key");

    await expect(
      resolveBuilderRequestAuthorization({ oauthResource: "publish" }),
    ).rejects.toThrow(/connected only for this user/);
    expect(readMcpOAuthCredentialsMock).not.toHaveBeenCalled();
    expect(resolveBuilderCredentialMock).not.toHaveBeenCalled();
  });

  it("rejects an OAuth token whose issuer is not the Builder Publish issuer", async () => {
    getRequestOrgIdMock.mockReturnValue("org-1");
    listRemoteServersMock.mockResolvedValue([
      {
        id: "builder-publish",
        name: "Builder.io",
        url: "https://mcp.builder.io/mcp/publish",
        oauthSecretKey: "builder-publish-oauth",
      },
    ]);
    readMcpOAuthCredentialsMock.mockResolvedValue(
      publishCredentials("https://attacker.example.com"),
    );
    resolveBuilderCredentialMock.mockResolvedValue("legacy-key");

    await expect(
      resolveBuilderRequestAuthorization({ oauthResource: "publish" }),
    ).rejects.toThrow(/needs re-authorizing/);
    expect(toHttpServerConfigAsyncMock).not.toHaveBeenCalled();
    expect(resolveBuilderCredentialMock).not.toHaveBeenCalled();
  });

  it("rejects a Publish grant that also carries write scope", async () => {
    getRequestOrgIdMock.mockReturnValue("org-1");
    listRemoteServersMock.mockResolvedValue([
      {
        id: "builder-publish",
        name: "Builder.io",
        url: "https://mcp.builder.io/mcp/publish",
        oauthSecretKey: "builder-publish-oauth",
      },
    ]);
    const credentials = publishCredentials();
    credentials.tokens.scope = "mcp:publish:read mcp:publish:write";
    readMcpOAuthCredentialsMock.mockResolvedValue(credentials);
    resolveBuilderCredentialMock.mockResolvedValue("legacy-key");

    await expect(
      resolveBuilderRequestAuthorization({ oauthResource: "publish" }),
    ).rejects.toThrow(/needs re-authorizing/);
    expect(toHttpServerConfigAsyncMock).not.toHaveBeenCalled();
    expect(resolveBuilderCredentialMock).not.toHaveBeenCalled();
  });

  it("returns general OAuth provenance and its token-selected space", async () => {
    const token = accessToken({ org: "space-public-key" });
    hasBuilderOAuthSessionMock.mockResolvedValue(true);
    getBuilderOAuthSessionMock.mockResolvedValue({
      accessToken: token,
      scopes: ["builder:ai:invoke"],
      scope: "user",
      connectionId: "builder-general-resource-v1:u:opaque",
    });

    await expect(
      resolveBuilderRequestAuthorization({
        requiredScope: "builder:ai:invoke",
        legacyCredentialKeys: [
          "BUILDER_PRIVATE_KEY",
          "BUILDER_CMS_PRIVATE_KEY",
        ],
      }),
    ).resolves.toEqual({
      token,
      authorization: `Bearer ${token}`,
      source: "oauth",
      oauthScope: "user",
      oauthResource: "general",
      oauthConnectionId: "builder-general-resource-v1:u:opaque",
      oauthSelectedPublicKey: "space-public-key",
    });
    expect(resolveBuilderCredentialMock).not.toHaveBeenCalled();
  });

  it("does not invent a selected space for an opaque general access token", async () => {
    hasBuilderOAuthSessionMock.mockResolvedValue(true);
    getBuilderOAuthSessionMock.mockResolvedValue({
      accessToken: "opaque-access-token",
      scopes: ["builder:ai:invoke"],
      scope: "user",
    });

    await expect(resolveBuilderRequestAuthorization()).resolves.toMatchObject({
      source: "oauth",
      oauthResource: "general",
      oauthSelectedPublicKey: undefined,
    });
  });

  it("returns the legacy public key and user ID", async () => {
    resolveBuilderCredentialMock.mockResolvedValue("bpk-legacy");
    resolveBuilderCredentialsMock.mockResolvedValue({
      privateKey: "bpk-legacy",
      publicKey: "space-123",
      userId: "builder-user-123",
    });

    await expect(resolveBuilderRequestAuthorization()).resolves.toMatchObject({
      token: "bpk-legacy",
      source: "legacy",
      legacyPublicKey: "space-123",
      userId: "builder-user-123",
    });
  });

  it("authenticates a private-key-only tenant with no stored public key", async () => {
    resolveBuilderCredentialMock.mockImplementation(async (key: string) =>
      key === "BUILDER_PRIVATE_KEY" ? "bpk-solo" : null,
    );
    resolveBuilderCredentialsMock.mockResolvedValue({
      privateKey: null,
      publicKey: null,
      userId: null,
    });

    const authorization = await resolveBuilderRequestAuthorization();

    expect(authorization).toMatchObject({
      token: "bpk-solo",
      authorization: "Bearer bpk-solo",
      source: "legacy",
      legacyCredentialKey: "BUILDER_PRIVATE_KEY",
    });
    expect(authorization?.legacyPublicKey).toBeFalsy();
    expect(authorization?.userId).toBeFalsy();
  });

  it("keeps the Content legacy alias inside the shared fallback boundary", async () => {
    resolveBuilderCredentialMock.mockImplementation(async (key: string) =>
      key === "BUILDER_CMS_PRIVATE_KEY" ? "cms-private-key" : null,
    );

    const authorization = await resolveBuilderRequestAuthorization({
      legacyCredentialKeys: ["BUILDER_PRIVATE_KEY", "BUILDER_CMS_PRIVATE_KEY"],
    });

    expect(authorization).toMatchObject({
      token: "cms-private-key",
      source: "legacy",
      legacyCredentialKey: "BUILDER_CMS_PRIVATE_KEY",
    });
    expect(authorization).not.toHaveProperty("legacyPublicKey");
    expect(authorization).not.toHaveProperty("userId");
    expect(resolveBuilderCredentialMock.mock.calls).toEqual([
      ["BUILDER_PRIVATE_KEY"],
      ["BUILDER_CMS_PRIVATE_KEY"],
    ]);
    expect(resolveBuilderCredentialsMock).not.toHaveBeenCalled();
  });
});

describe("canAuthorizeBuilderApiRequest", () => {
  it("requires the requested scope for OAuth credentials", async () => {
    hasBuilderOAuthSessionMock.mockResolvedValue(true);
    getBuilderOAuthSessionMock.mockResolvedValue({
      accessToken: "<OAUTH_TOKEN_EXAMPLE>",
      scopes: ["builder:ai:invoke"],
    });

    await expect(canAuthorizeBuilderApiRequest(ASSETS_WRITE)).resolves.toBe(
      false,
    );
    expect(getBuilderOAuthSessionMock).toHaveBeenCalledWith(
      "user@example.com",
      null,
      ASSETS_WRITE,
    );
  });

  it("accepts a legacy private key", async () => {
    resolveBuilderCredentialMock.mockResolvedValue("bpk-legacy");

    await expect(canAuthorizeBuilderApiRequest(ASSETS_WRITE)).resolves.toBe(
      true,
    );
  });

  it("uses only the explicit storage grant org for OAuth asset access", async () => {
    getRequestBuilderStorageCredentialOrgIdMock.mockReturnValue("storage-org");
    hasBuilderOAuthSessionMock.mockResolvedValue(true);
    getBuilderOAuthSessionMock.mockResolvedValue({
      accessToken: "<OAUTH_TOKEN_EXAMPLE>",
      scopes: [ASSETS_WRITE],
    });

    await expect(canAuthorizeBuilderApiRequest(ASSETS_WRITE)).resolves.toBe(
      true,
    );
    expect(getBuilderOAuthSessionMock).toHaveBeenCalledWith(
      "user@example.com",
      "storage-org",
      ASSETS_WRITE,
      { orgOnly: true },
    );
    expect(hasBuilderOAuthSessionMock).toHaveBeenCalledWith(
      "user@example.com",
      "storage-org",
      { orgOnly: true },
    );
  });

  it("does not use a personal OAuth grant when storage scope has no selected org", async () => {
    getRequestBuilderStorageCredentialOrgIdMock.mockReturnValue(null);
    hasBuilderOAuthSessionMock.mockResolvedValue(false);

    await expect(canAuthorizeBuilderApiRequest(ASSETS_WRITE)).resolves.toBe(
      false,
    );
    expect(hasBuilderOAuthSessionMock).toHaveBeenCalledWith(
      "user@example.com",
      null,
      { orgOnly: true },
    );
    expect(getBuilderOAuthSessionMock).not.toHaveBeenCalled();
    expect(resolveBuilderCredentialMock).toHaveBeenCalledWith(
      "BUILDER_PRIVATE_KEY",
    );
  });

  it("keeps the request org ahead of the storage-only grant org", async () => {
    getRequestOrgIdMock.mockReturnValue("request-org");
    getRequestBuilderStorageCredentialOrgIdMock.mockReturnValue("storage-org");
    hasBuilderOAuthSessionMock.mockResolvedValue(true);
    getBuilderOAuthSessionMock.mockResolvedValue({
      accessToken: "<OAUTH_TOKEN_EXAMPLE>",
      scopes: [ASSETS_WRITE],
    });

    await expect(canAuthorizeBuilderApiRequest(ASSETS_WRITE)).resolves.toBe(
      true,
    );
    expect(getBuilderOAuthSessionMock).toHaveBeenCalledWith(
      "user@example.com",
      "request-org",
      ASSETS_WRITE,
    );
  });
});

describe("hasBuilderApiCredentialCustody", () => {
  it("counts an OAuth grant with no private key as connected", async () => {
    hasBuilderOAuthSessionMock.mockResolvedValue(true);
    resolveBuilderCredentialMock.mockResolvedValue(null);

    await expect(hasBuilderApiCredentialCustody()).resolves.toBe(true);
  });

  it("counts a narrow OAuth grant as connected so the upload path can explain", async () => {
    hasBuilderOAuthSessionMock.mockResolvedValue(true);

    await expect(hasBuilderApiCredentialCustody()).resolves.toBe(true);
    expect(resolveBuilderCredentialMock).not.toHaveBeenCalled();
  });

  it("counts a legacy private key as connected", async () => {
    resolveBuilderCredentialMock.mockResolvedValue("bpk-legacy");

    await expect(hasBuilderApiCredentialCustody()).resolves.toBe(true);
  });

  it("is false when nothing is connected", async () => {
    await expect(hasBuilderApiCredentialCustody()).resolves.toBe(false);
  });
});

describe("hasStoredBuilderApiOAuthGrant", () => {
  it("looks for the grant in the same scope custody reads", async () => {
    hasStoredBuilderOAuthGrantForUseMock.mockResolvedValue(true);

    await expect(hasStoredBuilderApiOAuthGrant()).resolves.toBe(true);
    expect(hasStoredBuilderOAuthGrantForUseMock).toHaveBeenCalledWith(
      "user@example.com",
      null,
    );
  });

  it("looks only at the storage grant org for storage-only requests", async () => {
    getRequestBuilderStorageCredentialOrgIdMock.mockReturnValue("storage-org");

    await expect(hasStoredBuilderApiOAuthGrant()).resolves.toBe(false);
    expect(hasStoredBuilderOAuthGrantForUseMock).toHaveBeenCalledWith(
      "user@example.com",
      "storage-org",
      { orgOnly: true },
    );
  });

  it("reports a store outage instead of no grant", async () => {
    hasStoredBuilderOAuthGrantForUseMock.mockRejectedValue(
      Object.assign(new Error("connection failure"), { code: "08006" }),
    );

    await expect(hasStoredBuilderApiOAuthGrant()).rejects.toBeInstanceOf(
      CredentialStoreUnavailableErrorMock,
    );
  });
});
