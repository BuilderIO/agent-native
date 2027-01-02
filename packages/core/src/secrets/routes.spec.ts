import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetSession = vi.fn();
const mockGetOrgContext = vi.fn();
const mockHasForbiddenOrgScope = vi.fn();
const mockWriteAppSecret = vi.fn();
const mockUpdateAppSecretUrlAllowlist = vi.fn();
const mockDeleteAppSecret = vi.fn();
const mockReadAppSecretMeta = vi.fn();
const mockListAppSecretsForScope = vi.fn();
const mockListAppSecretSummaries = vi.fn();
const mockGetRequiredSecret = vi.fn();
const mockListRequiredSecrets = vi.fn();
const mockHasOAuthTokens = vi.fn();
const mockListOAuthAccountsByOwner = vi.fn();
const mockResolveSecretDetailed = vi.fn();
const mockReadProviderCredentialRejections = vi.fn();
const mockGetOrgSetting = vi.fn();

let lastStatus = 200;

vi.mock("h3", () => ({
  defineEventHandler: (handler: any) => handler,
  getMethod: (event: any) => event._method ?? "GET",
  getQuery: (event: any) =>
    Object.fromEntries(new URL(event.url).searchParams.entries()),
  setResponseStatus: (_event: any, code: number) => {
    lastStatus = code;
  },
  setResponseHeader: vi.fn(),
}));

vi.mock("../server/h3-helpers.js", () => ({
  readBody: (event: any) => Promise.resolve(event._body ?? {}),
}));

vi.mock("../server/auth.js", () => ({
  getSession: (...args: any[]) => mockGetSession(...args),
}));

vi.mock("../org/context.js", () => ({
  hasForbiddenOrgScope: () => mockHasForbiddenOrgScope(),
  hasOrgScopeResolutionUnavailable: () => false,
  getOrgContext: (...args: any[]) => mockGetOrgContext(...args),
}));

vi.mock("../settings/org-settings.js", () => ({
  getOrgSetting: (...args: any[]) => mockGetOrgSetting(...args),
  mutateOrgSetting: vi.fn(),
}));

vi.mock("../oauth-tokens/store.js", () => ({
  hasOAuthTokens: (...args: any[]) => mockHasOAuthTokens(...args),
  listOAuthAccountsByOwner: (...args: any[]) =>
    mockListOAuthAccountsByOwner(...args),
}));

vi.mock("./register.js", () => ({
  getRequiredSecret: (...args: any[]) => mockGetRequiredSecret(...args),
  listRequiredSecrets: (...args: any[]) => mockListRequiredSecrets(...args),
  getRegisteredSecretUsage: (key: string) =>
    mockGetRequiredSecret(key)?.usedFor ?? [],
}));

vi.mock("./storage.js", () => ({
  writeAppSecret: (...args: any[]) => mockWriteAppSecret(...args),
  updateAppSecretUrlAllowlist: (...args: any[]) =>
    mockUpdateAppSecretUrlAllowlist(...args),
  deleteAppSecret: (...args: any[]) => mockDeleteAppSecret(...args),
  readAppSecretMeta: (...args: any[]) => mockReadAppSecretMeta(...args),
  listAppSecretsForScope: (...args: any[]) =>
    mockListAppSecretsForScope(...args),
  listAppSecretSummaries: (...args: unknown[]) =>
    mockListAppSecretSummaries(...args),
  last4: (value: string) => (value ? value.slice(-4) : ""),
  VAULT_SYNC_DESCRIPTION_PREFIX: "Synced from Dispatch vault:",
}));

vi.mock("../server/credential-provider.js", () => ({
  prefetchSecrets: () => Promise.resolve(),
  resolveSecretDetailed: (...args: any[]) => mockResolveSecretDetailed(...args),
  readProviderCredentialRejections: (...args: any[]) =>
    mockReadProviderCredentialRejections(...args),
}));

vi.mock("../server/request-context.js", () => ({
  runWithRequestContext: (_ctx: any, fn: () => any) => fn(),
  getRequestContext: () => undefined,
  getRequestOrgId: () => "org-qa",
}));

import {
  createAdHocSecretHandler,
  createListSecretsHandler,
  createTestSecretHandler,
  createWriteSecretHandler,
} from "./routes.js";

function savePersonalRows(keys: string[]) {
  mockListAppSecretSummaries.mockImplementation(
    async (scope: string, scopeId: string) =>
      scope === "user" && scopeId === "alice+qa@example.com"
        ? keys.map((key) => ({ key, scope, scopeId }))
        : [],
  );
}

function event(pathname: string, method: string, body?: unknown) {
  return {
    _method: method,
    _body: body,
    url: new URL(`http://example.test${pathname}`),
  };
}

describe("secrets routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lastStatus = 200;
    mockGetSession.mockResolvedValue({ email: "alice+qa@example.com" });
    mockHasForbiddenOrgScope.mockReturnValue(false);
    mockGetOrgContext.mockResolvedValue({
      orgId: "org-qa",
      email: "alice+qa@example.com",
      role: "owner",
    });
    mockGetRequiredSecret.mockReturnValue(undefined);
    mockListRequiredSecrets.mockReturnValue([]);
    mockWriteAppSecret.mockResolvedValue("sec_1");
    mockUpdateAppSecretUrlAllowlist.mockResolvedValue(true);
    mockListOAuthAccountsByOwner.mockResolvedValue([]);
    mockHasOAuthTokens.mockResolvedValue(false);
    mockResolveSecretDetailed.mockResolvedValue({
      value: null,
      lookupFailed: false,
    });
    mockReadAppSecretMeta.mockResolvedValue(null);
    mockListAppSecretsForScope.mockResolvedValue([]);
    mockListAppSecretSummaries.mockReset().mockResolvedValue([]);
    mockReadProviderCredentialRejections.mockResolvedValue(new Map());
    mockGetOrgSetting.mockResolvedValue(null);
  });

  it("refuses a restricted member's personal provider key and allows an owner's", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "ANTHROPIC_API_KEY",
      label: "Anthropic API key",
      scope: "user",
      kind: "api-key",
    });
    mockGetOrgSetting.mockImplementation(async (_orgId: string, key: string) =>
      key === "restrict-personal-provider-keys" ? { restricted: true } : null,
    );
    mockGetOrgContext.mockResolvedValue({
      orgId: "org-qa",
      email: "alice+qa@example.com",
      role: "member",
    });

    const handler = createWriteSecretHandler();
    await expect(
      handler(event("/ANTHROPIC_API_KEY", "POST", { value: "sk-ant-example" })),
    ).resolves.toEqual({
      error: "Owners and admins restricted personal API keys.",
      errorCode: "personal_provider_keys_restricted",
    });
    expect(lastStatus).toBe(403);
    expect(mockWriteAppSecret).not.toHaveBeenCalled();

    lastStatus = 200;
    mockGetOrgContext.mockResolvedValue({
      orgId: "org-qa",
      email: "alice+qa@example.com",
      role: "owner",
    });
    await expect(
      handler(event("/ANTHROPIC_API_KEY", "POST", { value: "sk-ant-example" })),
    ).resolves.toEqual({ ok: true, status: "set" });
    expect(mockWriteAppSecret).toHaveBeenCalledTimes(1);
  });

  it("stores an approved origin with a registered shared secret", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "CUSTOM_PROVIDER_TOKEN",
      label: "Custom provider token",
      scope: "org",
      kind: "api-key",
    });

    await expect(
      createWriteSecretHandler()(
        event("/CUSTOM_PROVIDER_TOKEN", "POST", {
          value: "fake-token",
          urlAllowlist: ["https://provider.example.test/path"],
        }),
      ),
    ).resolves.toEqual({ ok: true, status: "set" });
    expect(mockWriteAppSecret).toHaveBeenCalledWith({
      key: "CUSTOM_PROVIDER_TOKEN",
      value: "fake-token",
      scope: "org",
      scopeId: "org-qa",
      urlAllowlist: JSON.stringify(["https://provider.example.test"]),
    });
  });

  it("rejects a registered provider origin outside its fixed policy", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "OPENAI_API_KEY",
      label: "OpenAI API key",
      scope: "user",
      kind: "api-key",
    });

    await expect(
      createWriteSecretHandler()(
        event("/OPENAI_API_KEY", "POST", {
          value: "fake-token",
          urlAllowlist: ["https://other.example.test"],
        }),
      ),
    ).resolves.toEqual({
      error: "urlAllowlist exceeds the registered provider policy",
    });
    expect(lastStatus).toBe(400);
    expect(mockWriteAppSecret).not.toHaveBeenCalled();
  });

  it("uses the registered user secret scope and ignores caller-supplied scopeId", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "API_TOKEN",
      label: "API token",
      scope: "user",
      kind: "api-key",
    });

    const handler = createWriteSecretHandler();
    const result = await handler(
      event("/API_TOKEN", "POST", {
        value: "shh",
        scope: "workspace",
        scopeId: "victim+qa@example.com",
      }),
    );

    expect(result).toEqual({ ok: true, status: "set" });
    expect(mockWriteAppSecret).toHaveBeenCalledWith({
      key: "API_TOKEN",
      value: "shh",
      scope: "user",
      scopeId: "alice+qa@example.com",
    });
  });

  it("uses org context for registered workspace secrets", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "ORG_TOKEN",
      label: "Org token",
      scope: "workspace",
      kind: "api-key",
    });

    const handler = createWriteSecretHandler();
    await handler(
      event("/ORG_TOKEN", "POST", {
        value: "workspace-secret",
        scope: "user",
        scopeId: "other-org",
      }),
    );

    expect(mockWriteAppSecret).toHaveBeenCalledWith({
      key: "ORG_TOKEN",
      value: "workspace-secret",
      scope: "workspace",
      scopeId: "org-qa",
    });
  });

  it("refuses a forbidden organization scope instead of writing a personal workspace key", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "ORG_TOKEN",
      label: "Org token",
      scope: "workspace",
      kind: "api-key",
    });
    mockGetOrgContext.mockResolvedValue({
      orgId: null,
      email: "alice+qa@example.com",
      role: null,
    });
    mockHasForbiddenOrgScope.mockReturnValue(true);

    await expect(
      createWriteSecretHandler()(
        event("/ORG_TOKEN", "POST", { value: "workspace-secret" }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(mockWriteAppSecret).not.toHaveBeenCalled();
  });

  it("writes registered org-scope secrets at the active org id when caller is admin", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "ORG_SHARED_TOKEN",
      label: "Org shared token",
      scope: "org",
      kind: "api-key",
    });
    mockGetOrgContext.mockResolvedValue({
      orgId: "org-qa",
      email: "alice+qa@example.com",
      role: "admin",
    });

    const handler = createWriteSecretHandler();
    const result = await handler(
      event("/ORG_SHARED_TOKEN", "POST", { value: "shared" }),
    );

    expect(result).toEqual({ ok: true, status: "set" });
    expect(mockWriteAppSecret).toHaveBeenCalledWith({
      key: "ORG_SHARED_TOKEN",
      value: "shared",
      scope: "org",
      scopeId: "org-qa",
    });
  });

  it("rejects org-scope secret writes from a plain member", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "ORG_SHARED_TOKEN",
      label: "Org shared token",
      scope: "org",
      kind: "api-key",
    });
    mockGetOrgContext.mockResolvedValue({
      orgId: "org-qa",
      email: "bob+qa@example.com",
      role: "member",
    });

    const handler = createWriteSecretHandler();
    const result = await handler(
      event("/ORG_SHARED_TOKEN", "POST", { value: "shared" }),
    );

    expect(lastStatus).toBe(403);
    expect(result).toEqual({
      error: "Only organization owners and admins can set org-scoped secrets",
    });
    expect(mockWriteAppSecret).not.toHaveBeenCalled();
  });

  it("rejects org-scope secret writes when the user has no active org", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "ORG_SHARED_TOKEN",
      label: "Org shared token",
      scope: "org",
      kind: "api-key",
    });
    mockGetOrgContext.mockResolvedValue({
      orgId: null,
      email: "alice+qa@example.com",
      role: null,
    });

    const handler = createWriteSecretHandler();
    const result = await handler(
      event("/ORG_SHARED_TOKEN", "POST", { value: "shared" }),
    );

    expect(lastStatus).toBe(401);
    expect(result).toEqual({ error: "No active organization" });
    expect(mockWriteAppSecret).not.toHaveBeenCalled();
  });

  it("rejects org-scope secret deletes from a plain member", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "ORG_SHARED_TOKEN",
      label: "Org shared token",
      scope: "org",
      kind: "api-key",
    });
    mockGetOrgContext.mockResolvedValue({
      orgId: "org-qa",
      email: "bob+qa@example.com",
      role: "member",
    });

    const handler = createWriteSecretHandler();
    const result = await handler(event("/ORG_SHARED_TOKEN", "DELETE"));

    expect(lastStatus).toBe(403);
    expect(result).toEqual({
      error:
        "Only organization owners and admins can delete org-scoped secrets",
    });
    expect(mockDeleteAppSecret).not.toHaveBeenCalled();
  });

  it("normalizes ad-hoc URL allowlists to unique origins", async () => {
    const handler = createAdHocSecretHandler();
    const result = await handler(
      event("/", "POST", {
        name: "WEBHOOK_TOKEN",
        value: "token-value",
        urlAllowlist: [
          "https://api.example.com/v1/hooks",
          "https://api.example.com/other",
          " http://localhost:3000/path ",
        ],
      }),
    );

    expect(result).toEqual({ ok: true, key: "WEBHOOK_TOKEN" });
    expect(mockWriteAppSecret).toHaveBeenCalledWith(
      expect.objectContaining({
        key: "WEBHOOK_TOKEN",
        scope: "user",
        scopeId: "alice+qa@example.com",
        urlAllowlist: JSON.stringify([
          "https://api.example.com",
          "http://localhost:3000",
        ]),
      }),
    );
  });

  it("rejects invalid ad-hoc URL allowlist entries", async () => {
    const handler = createAdHocSecretHandler();
    const result = await handler(
      event("/", "POST", {
        name: "WEBHOOK_TOKEN",
        value: "token-value",
        urlAllowlist: ["not a url"],
      }),
    );

    expect(lastStatus).toBe(400);
    expect(result).toEqual({
      error: 'urlAllowlist entry "not a url" is not a valid URL',
    });
    expect(mockWriteAppSecret).not.toHaveBeenCalled();
  });

  it("updates a saved custom key policy without sending its value", async () => {
    const result = await createAdHocSecretHandler()(
      event("/WEBHOOK_TOKEN", "PATCH", {
        scope: "workspace",
        owner: "org",
        urlAllowlist: ["https://api.example.test"],
      }),
    );
    expect(result).toMatchObject({
      ok: true,
      urlAllowlist: ["https://api.example.test"],
    });
    expect(mockUpdateAppSecretUrlAllowlist).toHaveBeenCalledWith(
      { key: "WEBHOOK_TOKEN", scope: "workspace", scopeId: "org-qa" },
      ["https://api.example.test"],
    );
    expect(mockWriteAppSecret).not.toHaveBeenCalled();
  });

  it("refuses a member's shared-key policy edit and a nonlocal HTTP origin", async () => {
    mockGetOrgContext.mockResolvedValue({ orgId: "org-qa", role: "member" });
    await createAdHocSecretHandler()(
      event("/WEBHOOK_TOKEN", "PATCH", {
        scope: "workspace",
        owner: "org",
        urlAllowlist: ["https://api.example.test"],
      }),
    );
    expect(lastStatus).toBe(403);
    expect(mockUpdateAppSecretUrlAllowlist).not.toHaveBeenCalled();
    lastStatus = 200;
    await createAdHocSecretHandler()(
      event("/WEBHOOK_TOKEN", "PATCH", {
        scope: "user",
        owner: "user",
        urlAllowlist: ["http://api.example.test"],
      }),
    );
    expect(lastStatus).toBe(400);
    expect(mockUpdateAppSecretUrlAllowlist).not.toHaveBeenCalled();
  });

  it("fails closed when shared-key authority disappears between scope resolution and policy edit", async () => {
    const cause = new Error("organization lookup unavailable");
    mockGetOrgContext
      .mockResolvedValueOnce({ orgId: "org-qa", role: "owner" })
      .mockRejectedValueOnce(cause);
    await expect(
      createAdHocSecretHandler()(
        event("/WEBHOOK_TOKEN", "PATCH", {
          scope: "workspace",
          owner: "org",
          urlAllowlist: ["https://api.example.test"],
        }),
      ),
    ).rejects.toMatchObject({ statusCode: 500, cause });
    expect(mockUpdateAppSecretUrlAllowlist).not.toHaveBeenCalled();
  });

  it("edits a legacy solo key while the caller belongs to an organization", async () => {
    mockGetOrgContext.mockResolvedValue({ orgId: "org-qa", role: "member" });
    const result = await createAdHocSecretHandler()(
      event("/OLD_TOKEN", "PATCH", {
        scope: "workspace",
        owner: "user",
        urlAllowlist: ["https://api.example.test"],
      }),
    );
    expect(result).toMatchObject({ ok: true });
    expect(mockUpdateAppSecretUrlAllowlist).toHaveBeenCalledWith(
      {
        key: "OLD_TOKEN",
        scope: "workspace",
        scopeId: "solo:alice+qa@example.com",
      },
      ["https://api.example.test"],
    );
  });

  it("edits an org-scoped custom key only for an owner or admin", async () => {
    const body = {
      scope: "org",
      owner: "org",
      urlAllowlist: ["https://api.example.test"],
    };
    await createAdHocSecretHandler()(event("/ORG_TOKEN", "PATCH", body));
    expect(mockUpdateAppSecretUrlAllowlist).toHaveBeenCalledWith(
      { key: "ORG_TOKEN", scope: "org", scopeId: "org-qa" },
      body.urlAllowlist,
    );
    mockUpdateAppSecretUrlAllowlist.mockClear();
    mockGetOrgContext.mockResolvedValue({ orgId: "org-qa", role: "member" });
    await createAdHocSecretHandler()(event("/ORG_TOKEN", "PATCH", body));
    expect(lastStatus).toBe(403);
    expect(mockUpdateAppSecretUrlAllowlist).not.toHaveBeenCalled();
  });

  it("scopes OAuth secret status to the current user", async () => {
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "GOOGLE_OAUTH",
        label: "Google",
        scope: "user",
        kind: "oauth",
        required: true,
        oauthProvider: "google",
      },
    ]);
    mockListOAuthAccountsByOwner.mockResolvedValueOnce([]);

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result).toEqual([
      expect.objectContaining({
        key: "GOOGLE_OAUTH",
        status: "unset",
      }),
    ]);
    expect(mockListOAuthAccountsByOwner).toHaveBeenCalledWith(
      "google",
      "alice+qa@example.com",
    );
    expect(mockHasOAuthTokens).not.toHaveBeenCalled();
  });

  it("redacts submitted secret values from validator responses", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "API_TOKEN",
      label: "API token",
      scope: "user",
      kind: "api-key",
      validator: vi.fn(async () => ({
        ok: false,
        error: "API rejected shh-secret-value",
        validationCode: "figma_file_url_as_token",
      })),
    });

    const handler = createWriteSecretHandler();
    const result = await handler(
      event("/API_TOKEN", "POST", {
        value: "shh-secret-value",
      }),
    );

    expect(lastStatus).toBe(400);
    expect(result).toEqual({
      error: "API rejected [redacted]",
      errorCode: "secret_rejected",
      validationCode: "figma_file_url_as_token",
      retryable: false,
    });
    expect(JSON.stringify(result)).not.toContain("shh-secret-value");
    expect(mockWriteAppSecret).not.toHaveBeenCalled();
  });

  it("answers 503 when the validator could not check the value", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "API_TOKEN",
      label: "API token",
      scope: "user",
      kind: "api-key",
      validator: vi.fn(async () => ({
        ok: false,
        retryable: true,
        error: "Provider could not verify the key right now (HTTP 503).",
      })),
    });

    const result = await createWriteSecretHandler()(
      event("/API_TOKEN", "POST", { value: "candidate-key" }),
    );

    expect(lastStatus).toBe(503);
    expect(result).toMatchObject({
      errorCode: "secret_validation_unavailable",
      retryable: true,
    });
    expect(mockWriteAppSecret).not.toHaveBeenCalled();
  });

  it("does not call an unreachable validator a rejected value", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "API_TOKEN",
      label: "API token",
      scope: "user",
      kind: "api-key",
      validator: vi.fn(async () => {
        throw new TypeError("fetch failed");
      }),
    });

    const result = await createWriteSecretHandler()(
      event("/API_TOKEN", "POST", { value: "candidate-key" }),
    );

    expect(lastStatus).toBe(503);
    expect(result).toMatchObject({
      errorCode: "secret_validation_unavailable",
      retryable: true,
    });
  });

  it("redacts stored secret values from validator test responses", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "API_TOKEN",
      label: "API token",
      scope: "user",
      kind: "api-key",
      validator: vi.fn(async () => ({
        ok: false,
        error: "Token stored-secret-value is expired",
      })),
    });
    mockResolveSecretDetailed.mockResolvedValue({
      value: "stored-secret-value",
      lookupFailed: false,
      source: "user",
      scopeId: "alice+qa@example.com",
    });

    const handler = createTestSecretHandler();
    const result = await handler(event("/API_TOKEN/test", "POST"));

    expect(result).toEqual({
      ok: false,
      error: "Token [redacted] is expired",
    });
    expect(JSON.stringify(result)).not.toContain("stored-secret-value");
  });

  it("requires a signed-in user to validate a candidate user secret", async () => {
    const validator = vi.fn();
    mockGetSession.mockResolvedValue(null);
    mockGetRequiredSecret.mockReturnValue({
      key: "API_TOKEN",
      label: "API token",
      scope: "user",
      kind: "api-key",
      validator,
    });

    const handler = createTestSecretHandler();
    const result = await handler(
      event("/API_TOKEN/test", "POST", { value: "candidate-value" }),
    );

    expect(lastStatus).toBe(401);
    expect(result).toEqual({ error: "Authentication required" });
    expect(validator).not.toHaveBeenCalled();
  });

  it("requires an owner or admin to validate a stored workspace secret", async () => {
    const validator = vi.fn();
    mockGetOrgContext.mockResolvedValue({
      orgId: "org-qa",
      email: "bob+qa@example.com",
      role: "member",
    });
    mockGetRequiredSecret.mockReturnValue({
      key: "WORKSPACE_TOKEN",
      label: "Workspace token",
      scope: "workspace",
      kind: "api-key",
      validator,
    });

    const handler = createTestSecretHandler();
    const result = await handler(event("/WORKSPACE_TOKEN/test", "POST"));

    expect(lastStatus).toBe(403);
    expect(result).toEqual({
      error:
        "Only organization owners and admins can set workspace-scoped secrets",
    });
    expect(validator).not.toHaveBeenCalled();
  });

  it("requires an owner or admin to validate a candidate org secret", async () => {
    const validator = vi.fn();
    mockGetOrgContext.mockResolvedValue({
      orgId: "org-qa",
      email: "bob+qa@example.com",
      role: "member",
    });
    mockGetRequiredSecret.mockReturnValue({
      key: "ORG_TOKEN",
      label: "Org token",
      scope: "org",
      kind: "api-key",
      validator,
    });

    const handler = createTestSecretHandler();
    const result = await handler(
      event("/ORG_TOKEN/test", "POST", { value: "candidate-value" }),
    );

    expect(lastStatus).toBe(403);
    expect(result).toEqual({
      error: "Only organization owners and admins can set org-scoped secrets",
    });
    expect(validator).not.toHaveBeenCalled();
  });

  it("validates a candidate secret value without reading or writing storage", async () => {
    const validator = vi.fn(async () => ({ ok: true }));
    mockGetRequiredSecret.mockReturnValue({
      key: "API_TOKEN",
      label: "API token",
      scope: "user",
      kind: "api-key",
      validator,
    });

    const handler = createTestSecretHandler();
    const result = await handler(
      event("/API_TOKEN/test", "POST", { value: "candidate-value" }),
    );

    expect(result).toEqual({ ok: true });
    expect(validator).toHaveBeenCalledWith("candidate-value");
    expect(mockResolveSecretDetailed).not.toHaveBeenCalled();
    expect(mockWriteAppSecret).not.toHaveBeenCalled();
  });

  it("rejects empty candidate secret values", async () => {
    const validator = vi.fn();
    mockGetRequiredSecret.mockReturnValue({
      key: "API_TOKEN",
      label: "API token",
      scope: "user",
      kind: "api-key",
      validator,
    });

    const handler = createTestSecretHandler();
    const result = await handler(
      event("/API_TOKEN/test", "POST", { value: " " }),
    );

    expect(lastStatus).toBe(400);
    expect(result).toEqual({ error: "value must be a non-empty string" });
    expect(validator).not.toHaveBeenCalled();
  });

  it("redacts candidate secret values from validator test responses", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "API_TOKEN",
      label: "API token",
      scope: "user",
      kind: "api-key",
      validator: vi.fn(async () => ({
        ok: false,
        error: "Token candidate-secret-value is expired",
      })),
    });

    const handler = createTestSecretHandler();
    const result = await handler(
      event("/API_TOKEN/test", "POST", { value: "candidate-secret-value" }),
    );

    expect(result).toEqual({
      ok: false,
      error: "Token [redacted] is expired",
    });
    expect(JSON.stringify(result)).not.toContain("candidate-secret-value");
  });

  it("redacts submitted secret values from registered secret storage errors", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "API_TOKEN",
      label: "API token",
      scope: "user",
      kind: "api-key",
    });
    mockWriteAppSecret.mockRejectedValueOnce(
      new Error("database rejected shh-secret-value"),
    );

    const handler = createWriteSecretHandler();
    const result = await handler(
      event("/API_TOKEN", "POST", {
        value: "shh-secret-value",
      }),
    );

    expect(lastStatus).toBe(500);
    expect(result).toEqual({
      error: "Failed to save secret: database rejected [redacted]",
    });
    expect(JSON.stringify(result)).not.toContain("shh-secret-value");
  });

  it("redacts submitted secret values from ad-hoc secret storage errors", async () => {
    mockWriteAppSecret.mockRejectedValueOnce(
      new Error("database rejected ad-hoc-secret-value"),
    );

    const handler = createAdHocSecretHandler();
    const result = await handler(
      event("/", "POST", {
        name: "WEBHOOK_TOKEN",
        value: "ad-hoc-secret-value",
      }),
    );

    expect(lastStatus).toBe(500);
    expect(result).toEqual({
      error: "Failed to save secret: database rejected [redacted]",
    });
    expect(JSON.stringify(result)).not.toContain("ad-hoc-secret-value");
  });

  it("reports a Vault-synced org row as set/vault/not-managed-here", async () => {
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "GOOGLE_API_KEY",
        label: "Google API key",
        scope: "workspace",
        kind: "api-key",
        required: false,
      },
    ]);
    mockResolveSecretDetailed.mockResolvedValue({
      value: "sk-live-vault-value",
      lookupFailed: false,
      source: "org",
      scopeId: "org-qa",
    });
    mockReadAppSecretMeta.mockResolvedValue({
      key: "GOOGLE_API_KEY",
      scope: "org",
      scopeId: "org-qa",
      last4: "vaul",
      description: "Synced from Dispatch vault: Google",
      urlAllowlist: null,
      createdAt: 1,
      updatedAt: 2,
    });

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result).toEqual([
      expect.objectContaining({
        key: "GOOGLE_API_KEY",
        status: "set",
        source: "vault",
        effectiveScope: "org",
        secretScope: "org",
        managedHere: false,
        last4: "vaul",
      }),
    ]);
    expect(mockReadAppSecretMeta).toHaveBeenCalledWith({
      key: "GOOGLE_API_KEY",
      scope: "org",
      scopeId: "org-qa",
    });
  });

  it("names a key's method from the provider that reads it, and OAuth rows as OAuth", async () => {
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "STRIPE_SECRET_KEY",
        label: "Stripe",
        scope: "user",
        kind: "api-key",
        required: false,
      },
      {
        key: "HUBSPOT_CONNECTED",
        label: "HubSpot",
        scope: "user",
        kind: "oauth",
        required: false,
      },
    ]);
    mockResolveSecretDetailed.mockResolvedValue({
      value: null,
      lookupFailed: false,
    });

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result).toEqual([
      expect.objectContaining({ key: "STRIPE_SECRET_KEY", method: "api-key" }),
      expect.objectContaining({ key: "HUBSPOT_CONNECTED", method: "oauth" }),
    ]);
  });

  it("hides a shared key's fingerprint and controls from an organization member", async () => {
    mockGetOrgContext.mockResolvedValue({
      orgId: "org-qa",
      email: "member@example.com",
      role: "member",
    });
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "GOOGLE_API_KEY",
        label: "Google API key",
        scope: "workspace",
        kind: "api-key",
        required: false,
      },
    ]);
    mockResolveSecretDetailed.mockResolvedValue({
      value: "sk-live-vault-value",
      lookupFailed: false,
      source: "org",
      scopeId: "org-qa",
    });
    mockReadAppSecretMeta.mockResolvedValue({
      key: "GOOGLE_API_KEY",
      scope: "org",
      scopeId: "org-qa",
      last4: "vaul",
      description: "Synced from Dispatch vault: Google",
      urlAllowlist: null,
      createdAt: 1,
      updatedAt: 2,
    });

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(lastStatus).toBe(200);
    expect(result).toEqual([
      expect.objectContaining({
        key: "GOOGLE_API_KEY",
        status: "set",
        source: "vault",
        managedHere: false,
      }),
    ]);
    expect(result[0]).not.toHaveProperty("last4");
    expect(result[0]).not.toHaveProperty("updatedAt");
  });

  it("still shows an organization member their own personal key", async () => {
    mockGetOrgContext.mockResolvedValue({
      orgId: "org-qa",
      email: "alice+qa@example.com",
      role: "member",
    });
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "OPENAI_API_KEY",
        label: "OpenAI API key",
        scope: "user",
        kind: "api-key",
        required: false,
      },
    ]);
    mockResolveSecretDetailed.mockImplementation(
      async (_key: string, opts?: { skipUserScope?: boolean }) =>
        opts?.skipUserScope
          ? { value: null, lookupFailed: false }
          : {
              value: "sk-personal-1234",
              lookupFailed: false,
              source: "user",
              scopeId: "alice+qa@example.com",
            },
    );
    mockReadAppSecretMeta.mockResolvedValue({ last4: "1234", updatedAt: 7 });

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result).toEqual([
      expect.objectContaining({
        key: "OPENAI_API_KEY",
        status: "set",
        managedHere: true,
        last4: "1234",
        updatedAt: 7,
      }),
    ]);
  });

  it("reports an organization key created through the Vault as the Vault's", async () => {
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "GOOGLE_API_KEY",
        label: "Google API key",
        scope: "user",
        kind: "api-key",
        required: false,
      },
    ]);
    mockResolveSecretDetailed.mockResolvedValue({
      value: "sk-live-vault-value",
      lookupFailed: false,
      source: "org",
      scopeId: "org-qa",
    });
    mockReadAppSecretMeta.mockResolvedValue({
      key: "GOOGLE_API_KEY",
      scope: "org",
      scopeId: "org-qa",
      last4: "vaul",
      description: null,
      createdBy: "admin@example.test",
      urlAllowlist: null,
      createdAt: 1,
      updatedAt: 2,
    });

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result).toEqual([
      expect.objectContaining({
        key: "GOOGLE_API_KEY",
        source: "vault",
        managedHere: false,
      }),
    ]);
  });

  it("reports the one Gemini key as set from a row saved under the older name", async () => {
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "GOOGLE_GENERATIVE_AI_API_KEY",
        label: "Google Gemini API key",
        scope: "user",
        kind: "api-key",
        required: false,
      },
    ]);
    mockResolveSecretDetailed.mockImplementation(async (key: string) =>
      key === "GEMINI_API_KEY"
        ? {
            value: "gemini-service-key",
            lookupFailed: false,
            source: "user",
            scopeId: "alice+qa@example.com",
          }
        : { value: null, lookupFailed: false },
    );
    mockReadAppSecretMeta.mockImplementation(async ({ key }: any) =>
      key === "GEMINI_API_KEY"
        ? { key, last4: "-key", description: null, updatedAt: 5 }
        : null,
    );

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result).toEqual([
      expect.objectContaining({
        key: "GOOGLE_GENERATIVE_AI_API_KEY",
        status: "set",
        effectiveScope: "user",
        managedHere: true,
        last4: "-key",
        updatedAt: 5,
      }),
    ]);
    expect(mockReadAppSecretMeta).toHaveBeenCalledWith({
      key: "GEMINI_API_KEY",
      scope: "user",
      scopeId: "alice+qa@example.com",
    });
  });

  it("removes the Gemini key under both names so an older row stops answering", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "GOOGLE_GENERATIVE_AI_API_KEY",
      label: "Google Gemini API key",
      scope: "user",
      kind: "api-key",
    });
    mockDeleteAppSecret.mockImplementation(
      async ({ key }: { key: string }) => key === "GEMINI_API_KEY",
    );

    const handler = createWriteSecretHandler();
    const result = await handler(
      event("/GOOGLE_GENERATIVE_AI_API_KEY", "DELETE"),
    );

    expect(result).toEqual({ ok: true, removed: true });
    expect(mockDeleteAppSecret.mock.calls.map(([ref]) => ref)).toEqual([
      {
        key: "GOOGLE_GENERATIVE_AI_API_KEY",
        scope: "user",
        scopeId: "alice+qa@example.com",
      },
      {
        key: "GEMINI_API_KEY",
        scope: "user",
        scopeId: "alice+qa@example.com",
      },
    ]);
  });

  it("reports managedHere + overrides when a personal row shadows a vault-synced value", async () => {
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "GOOGLE_API_KEY",
        label: "Google API key",
        scope: "user",
        kind: "api-key",
        required: false,
      },
    ]);
    mockResolveSecretDetailed.mockImplementation(
      (_key: string, options?: { skipUserScope?: boolean }) =>
        options?.skipUserScope
          ? Promise.resolve({
              value: "vault-value",
              lookupFailed: false,
              source: "org",
              scopeId: "vault-org-id",
            })
          : Promise.resolve({
              value: "personal-value",
              lookupFailed: false,
              source: "user",
              scopeId: "alice+qa@example.com",
            }),
    );
    mockReadAppSecretMeta.mockImplementation(({ scope }: { scope: string }) =>
      scope === "user"
        ? Promise.resolve({
            key: "GOOGLE_API_KEY",
            scope: "user",
            scopeId: "alice+qa@example.com",
            last4: "pers",
            description: null,
            urlAllowlist: null,
            createdAt: 1,
            updatedAt: 2,
          })
        : Promise.resolve({
            key: "GOOGLE_API_KEY",
            scope: "org",
            scopeId: "vault-org-id",
            last4: "vaul",
            description: "Synced from Dispatch vault: Google",
            urlAllowlist: null,
            createdAt: 1,
            updatedAt: 2,
          }),
    );

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result).toEqual([
      expect.objectContaining({
        key: "GOOGLE_API_KEY",
        status: "set",
        source: "personal",
        effectiveScope: "user",
        managedHere: true,
        overrides: "vault",
        overriddenScope: "org",
      }),
    ]);
    expect(result[0]).not.toHaveProperty("orgChoosable");
    expect(mockResolveSecretDetailed).toHaveBeenCalledWith("GOOGLE_API_KEY", {
      skipUserScope: true,
    });
  });

  it("offers the active organization's value over a personal one", async () => {
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "GOOGLE_API_KEY",
        label: "Google API key",
        scope: "user",
        kind: "api-key",
        required: false,
      },
    ]);
    mockResolveSecretDetailed.mockImplementation(
      (_key: string, options?: { skipUserScope?: boolean }) =>
        Promise.resolve(
          options?.skipUserScope
            ? {
                value: "org-value",
                lookupFailed: false,
                source: "org",
                scopeId: "org-qa",
              }
            : {
                value: "personal-value",
                lookupFailed: false,
                source: "user",
                scopeId: "alice+qa@example.com",
              },
        ),
    );

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result).toEqual([
      expect.objectContaining({
        key: "GOOGLE_API_KEY",
        managedHere: true,
        overrides: "workspace",
        orgChoosable: true,
      }),
    ]);
  });

  it("reports a personal key that is saved while the org's answers", async () => {
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "GOOGLE_API_KEY",
        label: "Google API key",
        scope: "user",
        kind: "api-key",
        required: false,
      },
    ]);
    mockResolveSecretDetailed.mockResolvedValue({
      value: "org-value",
      lookupFailed: false,
      source: "org",
      scopeId: "org-1",
    });
    mockReadAppSecretMeta.mockImplementation(
      ({ scope, scopeId }: { scope: string; scopeId: string }) =>
        Promise.resolve({
          key: "GOOGLE_API_KEY",
          scope,
          scopeId,
          last4: scope === "user" ? "pers" : "orgv",
          description: null,
          urlAllowlist: null,
          createdAt: 1,
          updatedAt: 2,
        }),
    );

    savePersonalRows(["GOOGLE_API_KEY"]);

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result).toEqual([
      expect.objectContaining({
        key: "GOOGLE_API_KEY",
        effectiveScope: "org",
        managedHere: false,
        personalUnused: "choice",
      }),
    ]);
  });

  it("reads the caller's personal rows once for every secret the org answers", async () => {
    mockListRequiredSecrets.mockReturnValue(
      ["GOOGLE_API_KEY", "STRIPE_SECRET_KEY"].map((key) => ({
        key,
        label: key,
        scope: "user",
        kind: "api-key",
        required: false,
      })),
    );
    mockResolveSecretDetailed.mockResolvedValue({
      value: "org-value",
      lookupFailed: false,
      source: "org",
      scopeId: "org-qa",
    });
    savePersonalRows(["GOOGLE_API_KEY", "STRIPE_SECRET_KEY"]);

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(
      result.map((entry: { personalUnused?: string }) => entry.personalUnused),
    ).toEqual(["choice", "choice"]);
    expect(
      mockListAppSecretSummaries.mock.calls.filter(
        ([scope]) => scope === "user",
      ),
    ).toHaveLength(1);
    expect(mockListAppSecretsForScope).not.toHaveBeenCalled();
  });

  it("reports nothing unused without an active organization", async () => {
    mockGetOrgContext.mockResolvedValue({
      orgId: null,
      email: "alice+qa@example.com",
      role: null,
    });
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "GOOGLE_API_KEY",
        label: "Google API key",
        scope: "user",
        kind: "api-key",
        required: false,
      },
    ]);
    mockResolveSecretDetailed.mockResolvedValue({
      value: "vault-value",
      lookupFailed: false,
      source: "org",
      scopeId: "vault-org-id",
    });
    savePersonalRows(["GOOGLE_API_KEY"]);

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result[0]).not.toHaveProperty("personalUnused");
  });

  it.each([
    {
      saved: "a legacy alias row",
      rows: ["GEMINI_API_KEY"],
      expected: "choice",
    },
    {
      saved: "only a pre-organization solo row",
      rows: [],
      expected: undefined,
    },
  ])(
    "reports $saved as $expected while the org's answers",
    async ({ rows, expected }) => {
      mockListRequiredSecrets.mockReturnValue([
        {
          key: "GOOGLE_GENERATIVE_AI_API_KEY",
          label: "Gemini",
          scope: "user",
          kind: "api-key",
          required: false,
        },
      ]);
      mockResolveSecretDetailed.mockResolvedValue({
        value: "org-value",
        lookupFailed: false,
        source: "org",
        scopeId: "org-qa",
      });
      savePersonalRows(rows);
      mockReadAppSecretMeta.mockImplementation(
        (ref: { key: string; scope: string; scopeId: string }) =>
          Promise.resolve(
            ref.scope === "workspace" &&
              ref.scopeId === "solo:alice+qa@example.com"
              ? { ...ref, last4: "solo", createdAt: 1, updatedAt: 2 }
              : null,
          ),
      );

      const handler = createListSecretsHandler();
      const [entry] = await handler(event("/", "GET"));

      expect(entry.personalUnused).toBe(expected);
    },
  );

  it("does not report a solo row that is itself the value in use as unused", async () => {
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "GOOGLE_GENERATIVE_AI_API_KEY",
        label: "Gemini",
        scope: "user",
        kind: "api-key",
        required: false,
      },
    ]);
    mockResolveSecretDetailed.mockResolvedValue({
      value: "solo-value",
      lookupFailed: false,
      source: "workspace",
      scopeId: "solo:alice+qa@example.com",
    });
    mockReadAppSecretMeta.mockImplementation(
      (ref: { key: string; scope: string; scopeId: string }) =>
        Promise.resolve({
          ...ref,
          last4: "abcd",
          description: null,
          urlAllowlist: null,
          createdAt: 1,
          updatedAt: 2,
        }),
    );

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result[0]).not.toHaveProperty("personalUnused");
  });

  it("reports a restricted member's saved provider key as unused by policy", async () => {
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "ANTHROPIC_API_KEY",
        label: "Anthropic API key",
        scope: "user",
        kind: "api-key",
        required: false,
      },
    ]);
    mockGetOrgSetting.mockImplementation(async (_orgId: string, key: string) =>
      key === "restrict-personal-provider-keys" ? { restricted: true } : null,
    );
    mockGetOrgContext.mockResolvedValue({
      orgId: "org-qa",
      email: "alice+qa@example.com",
      role: "member",
    });
    mockResolveSecretDetailed.mockResolvedValue({
      value: "org-value",
      lookupFailed: false,
      source: "org",
      scopeId: "org-qa",
    });
    mockReadAppSecretMeta.mockImplementation(
      ({ scope, scopeId }: { scope: string; scopeId: string }) =>
        Promise.resolve({
          key: "ANTHROPIC_API_KEY",
          scope,
          scopeId,
          last4: scope === "user" ? "pers" : "orgv",
          description: null,
          urlAllowlist: null,
          createdAt: 1,
          updatedAt: 2,
        }),
    );
    savePersonalRows(["ANTHROPIC_API_KEY"]);

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result).toEqual([
      expect.objectContaining({
        key: "ANTHROPIC_API_KEY",
        effectiveScope: "org",
        personalUnused: "policy",
      }),
    ]);
  });

  it("does not report deployment environment values as saved user keys", async () => {
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "OPENAI_API_KEY",
        label: "OpenAI",
        scope: "user",
        kind: "api-key",
        required: false,
      },
    ]);
    mockResolveSecretDetailed.mockResolvedValue({
      value: "sk-env-1234",
      lookupFailed: false,
      source: "env",
    });

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result).toEqual([
      expect.objectContaining({ key: "OPENAI_API_KEY", status: "unset" }),
    ]);
    expect(result[0]).not.toHaveProperty("source");
    expect(result[0]).not.toHaveProperty("effectiveScope");
    expect(result[0]).not.toHaveProperty("last4");
    expect(mockReadAppSecretMeta).not.toHaveBeenCalled();
  });

  it("never resolves or reports deployment-backed status for anonymous callers", async () => {
    mockGetSession.mockResolvedValue(null);
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "OPENAI_API_KEY",
        label: "OpenAI",
        scope: "user",
        kind: "api-key",
        required: false,
      },
    ]);

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result).toEqual([
      expect.objectContaining({ key: "OPENAI_API_KEY", status: "unset" }),
    ]);
    expect(result[0]).not.toHaveProperty("last4");
    expect(mockResolveSecretDetailed).not.toHaveBeenCalled();
  });

  it("reports a key its provider rejected as invalid, with the date and its metadata", async () => {
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "ANTHROPIC_API_KEY",
        label: "Anthropic",
        scope: "user",
        kind: "api-key",
        required: false,
      },
    ]);
    mockResolveSecretDetailed.mockResolvedValue({
      value: "sk-ant-fake-placeholder",
      lookupFailed: false,
      source: "user",
      scopeId: "alice+qa@example.com",
    });
    mockReadAppSecretMeta.mockResolvedValue({ last4: "lder", updatedAt: 5 });
    mockReadProviderCredentialRejections.mockResolvedValue(
      new Map([["ANTHROPIC_API_KEY", { at: 1_790_000_000_000, status: 401 }]]),
    );

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(mockReadProviderCredentialRejections).toHaveBeenCalledWith([
      { key: "ANTHROPIC_API_KEY", value: "sk-ant-fake-placeholder" },
    ]);
    expect(result).toEqual([
      expect.objectContaining({
        key: "ANTHROPIC_API_KEY",
        status: "invalid",
        rejectedAt: 1_790_000_000_000,
        error: "The provider rejected this key",
        last4: "lder",
        managedHere: true,
        effectiveScope: "user",
      }),
    ]);
    expect(JSON.stringify(result)).not.toContain("sk-ant-fake-placeholder");
  });

  it("reports unknown rather than set when rejection markers can't be read", async () => {
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "OPENAI_API_KEY",
        label: "OpenAI",
        scope: "user",
        kind: "api-key",
        required: false,
      },
    ]);
    mockResolveSecretDetailed.mockResolvedValue({
      value: "sk-fake-placeholder",
      lookupFailed: false,
      source: "user",
      scopeId: "alice+qa@example.com",
    });
    mockReadProviderCredentialRejections.mockRejectedValue(
      new Error("settings unreachable"),
    );

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result).toEqual([
      expect.objectContaining({ key: "OPENAI_API_KEY", status: "unknown" }),
    ]);
  });

  it("reports status unknown with an error when the lookup fails and nothing resolves", async () => {
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "MISSING_KEY",
        label: "Missing",
        scope: "user",
        kind: "api-key",
        required: false,
      },
    ]);
    mockResolveSecretDetailed.mockResolvedValue({
      value: null,
      lookupFailed: true,
      cause: new Error("db unreachable"),
    });

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result).toEqual([
      expect.objectContaining({
        key: "MISSING_KEY",
        status: "unknown",
        error: "Could not read the credential store",
      }),
    ]);
  });

  it("reports status unreadable, naming the key, when the saved value can't be decrypted", async () => {
    const { AppSecretDecryptionError } = await import("./errors.js");
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "HUBSPOT_ACCESS_TOKEN",
        label: "HubSpot",
        scope: "user",
        kind: "api-key",
        required: false,
      },
    ]);
    mockResolveSecretDetailed.mockResolvedValue({
      value: null,
      lookupFailed: true,
      cause: new AppSecretDecryptionError({
        key: "HUBSPOT_ACCESS_TOKEN",
        scope: "org",
        scopeId: "org-1",
      }),
    });

    const handler = createListSecretsHandler();
    const result = await handler(event("/", "GET"));

    expect(result).toEqual([
      expect.objectContaining({
        key: "HUBSPOT_ACCESS_TOKEN",
        status: "unreadable",
        error:
          "HUBSPOT_ACCESS_TOKEN is saved, but this deployment can't decrypt it. An app maintainer needs to save it again.",
      }),
    ]);
  });

  it("includes org-scope ad-hoc rows, tagging Vault-synced ones and excluding registered keys", async () => {
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "REGISTERED_KEY",
        label: "Registered",
        scope: "org",
        kind: "api-key",
        required: false,
      },
    ]);
    mockListAppSecretsForScope.mockImplementation((scope: string) => {
      if (scope !== "org") return Promise.resolve([]);
      return Promise.resolve([
        {
          key: "VAULT_SYNCED_KEY",
          scope: "org",
          scopeId: "org-qa",
          last4: "1111",
          description: "Synced from Dispatch vault: Google",
          urlAllowlist: null,
          createdAt: 1,
          updatedAt: 2,
        },
        {
          key: "MANUAL_ORG_KEY",
          scope: "org",
          scopeId: "org-qa",
          last4: "2222",
          description: null,
          urlAllowlist: null,
          createdAt: 1,
          updatedAt: 2,
        },
        {
          key: "REGISTERED_KEY",
          scope: "org",
          scopeId: "org-qa",
          last4: "3333",
          description: null,
          urlAllowlist: null,
          createdAt: 1,
          updatedAt: 2,
        },
      ]);
    });

    const handler = createAdHocSecretHandler();
    const result = (await handler(event("/", "GET"))) as Array<{
      name: string;
    }>;

    expect(result).toEqual([
      expect.objectContaining({
        name: "VAULT_SYNCED_KEY",
        scope: "org",
        source: "vault",
      }),
      expect.objectContaining({
        name: "MANUAL_ORG_KEY",
        scope: "org",
        source: "workspace",
      }),
    ]);
    expect(result.some((r) => r.name === "REGISTERED_KEY")).toBe(false);
  });

  it("lists only an organization member's own ad-hoc keys, never shared or Vault rows", async () => {
    mockGetOrgContext.mockResolvedValue({
      orgId: "org-qa",
      email: "alice+qa@example.com",
      role: "member",
    });
    const row = (
      key: string,
      scope: string,
      scopeId: string,
      last4: string,
    ) => ({
      key,
      scope,
      scopeId,
      last4,
      description: "Synced from Dispatch vault: Google",
      urlAllowlist: ["https://api.example.test"],
      createdAt: 1,
      updatedAt: 2,
    });
    mockListAppSecretsForScope.mockImplementation((scope: string) =>
      Promise.resolve(
        scope === "user"
          ? [row("MY_TOKEN", "user", "alice+qa@example.com", "mine")]
          : scope === "org"
            ? [row("VAULT_SYNCED_KEY", "org", "org-qa", "1111")]
            : [row("TEAM_TOKEN", "workspace", "org-qa", "2222")],
      ),
    );

    const result = (await createAdHocSecretHandler()(
      event("/", "GET"),
    )) as Array<{ name: string }>;

    expect(result.map((entry) => entry.name)).toEqual(["MY_TOKEN"]);
    expect(JSON.stringify(result)).not.toMatch(/1111|2222/);
    expect(mockListAppSecretsForScope).not.toHaveBeenCalledWith(
      "org",
      expect.anything(),
    );
    expect(mockListAppSecretsForScope).not.toHaveBeenCalledWith(
      "workspace",
      expect.anything(),
    );
  });

  it("keeps a row under the older Gemini name at the key's own scope out of the ad-hoc list", async () => {
    mockListRequiredSecrets.mockReturnValue([
      {
        key: "GOOGLE_GENERATIVE_AI_API_KEY",
        label: "Google Gemini API key",
        scope: "user",
        kind: "api-key",
        required: false,
      },
    ]);
    mockListAppSecretsForScope.mockImplementation((scope: string) =>
      Promise.resolve(
        scope === "user"
          ? [
              {
                key: "GEMINI_API_KEY",
                scope: "user",
                scopeId: "alice+qa@example.com",
                last4: "4444",
                description: null,
                urlAllowlist: null,
                createdAt: 1,
                updatedAt: 2,
              },
            ]
          : [],
      ),
    );

    const handler = createAdHocSecretHandler();
    await expect(handler(event("/", "GET"))).resolves.toEqual([]);
  });

  describe("a workspace row Brain saved under the older Gemini name", () => {
    const geminiKey = {
      key: "GOOGLE_GENERATIVE_AI_API_KEY",
      label: "Google Gemini API key",
      scope: "user",
      kind: "api-key",
      required: false,
    };
    const brainRow = {
      key: "GEMINI_API_KEY",
      scope: "workspace",
      scopeId: "org-qa",
      last4: "9999",
      description: null,
      urlAllowlist: null,
      createdAt: 1,
      updatedAt: 2,
    };

    beforeEach(() => {
      mockListRequiredSecrets.mockReturnValue([geminiKey]);
      mockResolveSecretDetailed.mockImplementation(async (key: string) =>
        key === "GEMINI_API_KEY"
          ? {
              value: "brain-shared-9999",
              lookupFailed: false,
              source: "workspace",
              scopeId: "org-qa",
            }
          : { value: null, lookupFailed: false },
      );
      mockReadAppSecretMeta.mockImplementation(async ({ key, scope }: any) =>
        key === "GEMINI_API_KEY" && scope === "workspace" ? brainRow : null,
      );
      mockListAppSecretsForScope.mockImplementation((scope: string) =>
        Promise.resolve(scope === "workspace" ? [brainRow] : []),
      );
    });

    it("shows as the shared Gemini key and as a removable workspace row", async () => {
      const status = await createListSecretsHandler()(event("/", "GET"));
      expect(status).toEqual([
        expect.objectContaining({
          key: "GOOGLE_GENERATIVE_AI_API_KEY",
          status: "set",
          effectiveScope: "workspace",
          source: "workspace",
          managedHere: false,
          last4: "9999",
        }),
      ]);

      const adHoc = (await createAdHocSecretHandler()(
        event("/", "GET"),
      )) as any[];
      expect(adHoc).toEqual([
        expect.objectContaining({
          name: "GEMINI_API_KEY",
          scope: "workspace",
          source: "workspace",
          last4: "9999",
        }),
      ]);
      expect(adHoc[0].usedFor).toEqual(
        expect.arrayContaining([expect.objectContaining({ feature: "Agent" })]),
      );
    });

    it("is removed at workspace scope by an owner, leaving personal rows alone", async () => {
      mockDeleteAppSecret.mockResolvedValue(true);

      const result = await createAdHocSecretHandler()(
        event("/GEMINI_API_KEY?scope=workspace", "DELETE"),
      );

      expect(result).toEqual({ ok: true, removed: true });
      expect(mockDeleteAppSecret.mock.calls.map(([ref]) => ref)).toEqual([
        { key: "GEMINI_API_KEY", scope: "workspace", scopeId: "org-qa" },
      ]);
    });

    it("refuses a member's workspace removal with a 403", async () => {
      mockGetOrgContext.mockResolvedValue({
        orgId: "org-qa",
        email: "alice+qa@example.com",
        role: "member",
      });

      const result = await createAdHocSecretHandler()(
        event("/GEMINI_API_KEY?scope=workspace", "DELETE"),
      );

      expect(lastStatus).toBe(403);
      expect(result).toEqual({
        error:
          "Only organization owners and admins can delete workspace-scoped secrets",
      });
      expect(mockDeleteAppSecret).not.toHaveBeenCalled();
    });
  });

  it("removes only the personal ad-hoc row when the caller names the personal scope", async () => {
    mockDeleteAppSecret.mockResolvedValue(false);

    const result = await createAdHocSecretHandler()(
      event("/SLACK_WEBHOOK?scope=user", "DELETE"),
    );

    expect(result).toEqual({ ok: true, removed: false });
    expect(mockDeleteAppSecret.mock.calls.map(([ref]) => ref)).toEqual([
      { key: "SLACK_WEBHOOK", scope: "user", scopeId: "alice+qa@example.com" },
    ]);
  });

  it("rejects an ad-hoc removal at a scope the list cannot remove", async () => {
    const result = await createAdHocSecretHandler()(
      event("/SLACK_WEBHOOK?scope=org", "DELETE"),
    );

    expect(lastStatus).toBe(400);
    expect(result).toEqual({ error: 'scope must be "user" or "workspace"' });
    expect(mockDeleteAppSecret).not.toHaveBeenCalled();
  });

  it("validates the resolved effective value when no candidate is supplied", async () => {
    const validator = vi.fn(async () => ({ ok: true }));
    mockGetRequiredSecret.mockReturnValue({
      key: "API_TOKEN",
      label: "API token",
      scope: "user",
      kind: "api-key",
      validator,
    });
    mockResolveSecretDetailed.mockResolvedValue({
      value: "resolved-effective-value",
      lookupFailed: false,
      source: "user",
      scopeId: "alice+qa@example.com",
    });

    const handler = createTestSecretHandler();
    const result = await handler(event("/API_TOKEN/test", "POST"));

    expect(result).toEqual({ ok: true });
    expect(validator).toHaveBeenCalledWith("resolved-effective-value");
  });

  it("returns 404 'No value stored' when nothing resolves for the test handler", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "API_TOKEN",
      label: "API token",
      scope: "user",
      kind: "api-key",
      validator: vi.fn(),
    });
    mockResolveSecretDetailed.mockResolvedValue({
      value: null,
      lookupFailed: false,
    });

    const handler = createTestSecretHandler();
    const result = await handler(event("/API_TOKEN/test", "POST"));

    expect(lastStatus).toBe(404);
    expect(result).toEqual({ error: "No value stored" });
  });

  describe("usage metadata and managed keys", () => {
    it("lists what each registered key powers and who manages it", async () => {
      const secrets = [
        {
          key: "OPENAI_API_KEY",
          label: "OpenAI API Key",
          scope: "user",
          kind: "api-key",
          usedFor: [
            {
              appId: "slides",
              feature: "Image generation",
              effectWhenRemoved: "Uses another image provider.",
            },
          ],
        },
        {
          key: "OWNED_TOKEN",
          label: "Owned token",
          scope: "workspace",
          kind: "api-key",
          managedBy: { id: "channels", owner: "Channels", route: "channels" },
        },
      ];
      mockListRequiredSecrets.mockReturnValue(secrets);
      mockGetRequiredSecret.mockImplementation((key: string) =>
        secrets.find((secret) => secret.key === key),
      );

      const result = (await createListSecretsHandler()(
        event("/", "GET"),
      )) as Array<{ key: string; usedFor: unknown[]; managedBy?: unknown }>;

      expect(result[0].usedFor).toEqual([
        {
          feature: "Agent",
          effectWhenRemoved: "OpenAI models leave the model picker.",
        },
        {
          appId: "slides",
          feature: "Image generation",
          effectWhenRemoved: "Uses another image provider.",
        },
      ]);
      expect(result[0].managedBy).toBeUndefined();
      expect(result[1]).toMatchObject({
        usedFor: [],
        managedBy: { id: "channels", owner: "Channels", route: "channels" },
      });
    });

    it("tags managed ad-hoc keys with their owner page", async () => {
      mockListAppSecretsForScope.mockImplementation(async (scope: string) =>
        scope === "user"
          ? ["BUILDER_PRIVATE_KEY", "S3_BUCKET", "MY_WEBHOOK"].map((key) => ({
              key,
              scope: "user",
              scopeId: "alice+qa@example.com",
              last4: "1111",
              description: null,
              urlAllowlist: null,
              createdAt: 1,
              updatedAt: 2,
            }))
          : [],
      );

      const result = (await createAdHocSecretHandler()(
        event("/", "GET"),
      )) as Array<{ name: string; managedBy?: { route: string } }>;

      expect(result.map((row) => [row.name, row.managedBy?.route])).toEqual([
        ["BUILDER_PRIVATE_KEY", "integrations/builder"],
        ["S3_BUCKET", "infra"],
        ["MY_WEBHOOK", undefined],
      ]);
      expect(result[2]).toMatchObject({ usedFor: [] });
    });

    it("refuses to delete a managed ad-hoc key and names its owner", async () => {
      const result = await createAdHocSecretHandler()(
        event("/BUILDER_PRIVATE_KEY", "DELETE"),
      );

      expect(lastStatus).toBe(409);
      expect(result).toMatchObject({
        error:
          '"BUILDER_PRIVATE_KEY" is managed by Builder.io. Remove it there.',
        errorCode: "secret_managed_elsewhere",
        managedBy: { owner: "Builder.io", route: "integrations/builder" },
      });
      expect(mockDeleteAppSecret).not.toHaveBeenCalled();
    });

    it("lets the owner surface delete its own managed key", async () => {
      mockDeleteAppSecret.mockResolvedValue(true);

      const refused = await createAdHocSecretHandler()(
        event("/S3_BUCKET?managedBy=builder", "DELETE"),
      );
      expect(lastStatus).toBe(409);
      expect(refused).toMatchObject({
        managedBy: { owner: "File uploads and storage" },
      });

      lastStatus = 200;
      const result = await createAdHocSecretHandler()(
        event("/S3_BUCKET?managedBy=storage", "DELETE"),
      );
      expect(lastStatus).toBe(200);
      expect(result).toEqual({ ok: true, removed: true });
      expect(mockDeleteAppSecret).toHaveBeenCalledWith({
        key: "S3_BUCKET",
        scope: "user",
        scopeId: "alice+qa@example.com",
      });
    });

    it("refuses to delete a registered key whose registration names an owner", async () => {
      mockGetRequiredSecret.mockReturnValue({
        key: "OWNED_TOKEN",
        label: "Owned token",
        scope: "workspace",
        kind: "api-key",
        managedBy: { id: "channels", owner: "Channels", route: "channels" },
      });

      const result = await createWriteSecretHandler()(
        event("/OWNED_TOKEN", "DELETE"),
      );

      expect(lastStatus).toBe(409);
      expect(result).toMatchObject({
        error: '"OWNED_TOKEN" is managed by Channels. Remove it there.',
      });
      expect(mockDeleteAppSecret).not.toHaveBeenCalled();
    });
  });
});
