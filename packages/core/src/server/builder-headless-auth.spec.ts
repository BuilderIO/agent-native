import { createHash, createHmac } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

const startMock = vi.hoisted(() => vi.fn());
const finishMock = vi.hoisted(() => vi.fn());
const readMock = vi.hoisted(() => vi.fn());
const saveMock = vi.hoisted(() => vi.fn());
const getAccessTokenMock = vi.hoisted(() => vi.fn());
const getRawTokensMock = vi.hoisted(() => vi.fn());
const fetchMock = vi.hoisted(() => vi.fn());
const SECRET = vi.hoisted(() => "headless-test-secret-0123456789abcdef");

vi.mock("../mcp-client/oauth-client.js", () => ({
  startMcpOAuthAuthorization: startMock,
  finishMcpOAuthAuthorization: finishMock,
  readMcpOAuthCredentials: readMock,
  saveMcpOAuthCredentials: saveMock,
  getMcpOAuthAccessToken: getAccessTokenMock,
  McpOAuthReauthorizationRequiredError: class extends Error {},
  McpOAuthRefreshUnavailableError: class extends Error {},
  validateMcpOAuthCallbackIssuer: vi.fn(),
}));
vi.mock("../oauth-tokens/store.js", () => ({
  getOAuthTokens: getRawTokensMock,
  listOAuthTokenOwners: vi.fn(),
}));
vi.mock("../org/context.js", () => ({ resolveOrgIdForEmail: vi.fn() }));
vi.mock("../app-config/index.js", () => ({
  getAppConfig: () => ({ onboarding: { builderHeadlessAuthSecret: SECRET } }),
}));
vi.mock("./builder-browser.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./builder-browser.js")>()),
  fetchBuilderApi: fetchMock,
  getBuilderApiHost: () => "https://builder.test",
}));

import {
  BuilderAccountProvisioningError,
  isBuilderAccountAlreadyExistsError,
} from "./builder-browser.js";
import {
  authorizeBuilderHeadless,
  isRetryableHeadlessFailure,
} from "./builder-headless-auth.js";
import {
  BUILDER_DESIGN_CLIENT_INFORMATION,
  BUILDER_OAUTH_ISSUER,
  BUILDER_OAUTH_RESOURCE,
  getBuilderOAuthSession,
} from "./builder-oauth.js";

const redirectUri = "https://design.example.com/_agent-native/builder/callback";
const challenge = "A".repeat(43);

function discoveryState() {
  return {
    authorizationServerUrl: BUILDER_OAUTH_ISSUER,
    authorizationServerMetadata: { issuer: BUILDER_OAUTH_ISSUER },
    resourceMetadata: { resource: BUILDER_OAUTH_RESOURCE },
  };
}

function authorizationUrl() {
  const url = new URL("https://builder.example/oauth/authorize");
  url.search = new URLSearchParams({
    client_id: BUILDER_DESIGN_CLIENT_INFORMATION.client_id,
    redirect_uri: redirectUri,
    response_type: "code",
    code_challenge: challenge,
    code_challenge_method: "S256",
    state: "state-1",
    scope: "builder:ai:invoke builder:projects:write",
    resource: BUILDER_OAUTH_RESOURCE,
  }).toString();
  return url;
}

describe("authorizeBuilderHeadless", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    startMock.mockResolvedValue({
      authorizationUrl: authorizationUrl(),
      codeVerifier: "verifier",
      state: "state-1",
      clientInformation: BUILDER_DESIGN_CLIENT_INFORMATION,
      discoveryState: discoveryState(),
    });
  });

  it("signs the exact body, redeems the code, and stores a usable user grant", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ code: "code-1", spaceId: "space-1" }),
    );
    const saved: unknown[] = [];
    saveMock.mockImplementation(async ({ credentials }) => {
      saved.push(credentials);
    });
    finishMock.mockResolvedValue({
      credentials: {
        serverUrl: BUILDER_OAUTH_RESOURCE,
        clientInformation: BUILDER_DESIGN_CLIENT_INFORMATION,
        discoveryState: discoveryState(),
        tokens: { access_token: "access", issuer: BUILDER_OAUTH_ISSUER },
        tokenExpiresAt: Date.now() + 600_000,
      },
    });

    await authorizeBuilderHeadless({
      ownerEmail: "Pat@Example.com",
      name: "Pat Example",
      agentNativeApp: "design",
      redirectUri,
    });

    expect(startMock).toHaveBeenCalledWith(
      expect.objectContaining({
        clientInformation: BUILDER_DESIGN_CLIENT_INFORMATION,
      }),
    );
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe(
      "https://builder.test/api/v1/accounts/agent-native",
    );
    const headers = init.headers as Record<string, string>;
    expect(headers["x-agent-native-account-version"]).toBe(
      "agent-native-account-v4",
    );
    const expected = createHmac("sha256", SECRET)
      .update(
        [
          "agent-native-account-v4",
          headers["x-agent-native-account-timestamp"],
          headers["x-agent-native-account-request-id"],
          createHash("sha256").update(init.body).digest("hex"),
        ].join("\n"),
      )
      .digest("base64url");
    expect(headers["x-agent-native-account-signature"]).toBe(expected);
    expect(JSON.parse(init.body)).toMatchObject({
      email: "pat@example.com",
      agentNativeApp: "design",
      authorization: {
        client_id: "agent-native-design",
        code_challenge: challenge,
        resource: BUILDER_OAUTH_RESOURCE,
      },
    });
    expect(finishMock).toHaveBeenCalledWith(
      expect.objectContaining({
        authorizationCode: "code-1",
        codeVerifier: "verifier",
      }),
    );
    expect(saveMock).toHaveBeenCalledWith(
      expect.objectContaining({ scope: "user", scopeId: "pat@example.com" }),
    );

    getRawTokensMock.mockResolvedValue({});
    getAccessTokenMock.mockResolvedValue("access");
    readMock.mockResolvedValue(saved[0]);
    await expect(
      getBuilderOAuthSession(
        "pat@example.com",
        undefined,
        "builder:projects:write",
      ),
    ).resolves.toMatchObject({ accessToken: "access" });
  });

  it("refuses an account this flow did not create without redeeming anything", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ code: "account_exists" }, { status: 409 }),
    );

    const failure = await authorizeBuilderHeadless({
      ownerEmail: "pat@example.com",
      redirectUri,
    }).catch((error: unknown) => error);

    expect(isBuilderAccountAlreadyExistsError(failure)).toBe(true);
    expect(finishMock).not.toHaveBeenCalled();
    expect(saveMock).not.toHaveBeenCalled();
  });
});

describe("isRetryableHeadlessFailure", () => {
  const refused = (code: string | undefined, status: number | null) =>
    new BuilderAccountProvisioningError("refused", code, status);

  it("retries only what Builder may accept later", () => {
    expect(isRetryableHeadlessFailure(refused(undefined, 429))).toBe(true);
    expect(isRetryableHeadlessFailure(refused(undefined, 500))).toBe(true);
    expect(
      isRetryableHeadlessFailure(refused("account_provisioning", 409)),
    ).toBe(true);
    expect(isRetryableHeadlessFailure(refused("request_replayed", 409))).toBe(
      true,
    );
    expect(
      isRetryableHeadlessFailure(
        new BuilderAccountProvisioningError(
          "x",
          undefined,
          null,
          null,
          null,
          "timeout",
        ),
      ),
    ).toBe(true);
  });

  it("settles a user Builder refuses", () => {
    for (const [code, status] of [
      ["account_exists", 409],
      ["account_incomplete", 409],
      ["account_disabled", 403],
      [undefined, 403],
      ["headless_authorization_disabled", 503],
      ["agent_native_not_configured", 503],
    ] as const) {
      expect(isRetryableHeadlessFailure(refused(code, status))).toBe(false);
    }
  });
});
