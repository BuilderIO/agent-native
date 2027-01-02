import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mockReadAppSecret = vi.fn();
const mockReadAppSecretMeta = vi.fn();
const mockReadAppSecrets = vi.fn();
const mockWriteAppSecret = vi.fn();
const mockDeleteAppSecret = vi.fn();
const mockGetSetting = vi.fn();
const mockPutSetting = vi.fn();
const mockDeleteSetting = vi.fn();
const mockGetRequestUserEmail = vi.fn<[], string | undefined>();
const mockGetRequestOrgId = vi.fn<[], string | undefined>();
const mockGetRequestBuilderStorageCredentialOrgId = vi.fn<
  [],
  string | null | undefined
>();
const mockGetRequestContext = vi.fn<
  [],
  | {
      isSyntheticTraffic?: boolean;
      isIntegrationCaller?: boolean;
      integrationReplyPlatform?: string;
      integration?: {
        taskId?: string;
        principalType?: "user" | "service";
        incoming: { platform: string };
      };
      agentRunAnonymous?: boolean;
      orgScope?: "personal";
      providerKeyOrg?: { orgId: string; userEmail: string };
    }
  | undefined
>();
const mockIsLocalDatabase = vi.fn<[], boolean>();
const mockResolveOrgIdForEmail = vi.fn<[string], Promise<string | null>>();
const mockGetDbExec = vi.fn();
const mockHasBuilderOAuthSession = vi.fn<
  [string, string | null | undefined],
  Promise<boolean>
>();
const mockGetBuilderOAuthSession = vi.fn<
  [string, string | null | undefined, string | undefined],
  Promise<{
    accessToken: string;
    expiresAt?: number;
    scopes: string[];
    scope: "user" | "org";
  } | null>
>();
const MockBuilderOAuthScopeError = vi.hoisted(
  () =>
    class MockBuilderOAuthScopeError extends Error {
      constructor(scope: string) {
        super(`Builder OAuth connection does not grant ${scope}`);
      }
    },
);

vi.mock("../secrets/storage.js", () => ({
  readAppSecret: (...args: any[]) => mockReadAppSecret(...args),
  readAppSecretMeta: (...args: any[]) => mockReadAppSecretMeta(...args),
  readAppSecrets: (...args: any[]) => mockReadAppSecrets(...args),
  prefetchAppSecrets: async () => {},
  writeAppSecret: (...args: any[]) => mockWriteAppSecret(...args),
  deleteAppSecret: (...args: any[]) => mockDeleteAppSecret(...args),
}));
vi.mock("./builder-oauth.js", () => ({
  BuilderOAuthScopeError: MockBuilderOAuthScopeError,
  BUILDER_OAUTH_SCOPE: "builder:ai:invoke",
  hasBuilderOAuthSession: (...args: any[]) =>
    mockHasBuilderOAuthSession(
      ...(args as [string, string | null | undefined]),
    ),
  getBuilderOAuthSession: (...args: any[]) =>
    mockGetBuilderOAuthSession(
      ...(args as [string, string | null | undefined, string | undefined]),
    ),
  resolveBuilderOAuthRequestAccess: (input: {
    ownerEmail: string;
    requiredScope: string;
    orgId?: string | null;
  }) =>
    mockGetBuilderOAuthSession(
      input.ownerEmail,
      input.orgId,
      input.requiredScope,
    ),
}));
const mockSharedChoices = vi.hoisted(() => new Set<string>());
const mockReadsSharedCredentialFirst = vi.hoisted(() => vi.fn());
vi.mock("./credential-read-order.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./credential-read-order.js")>();
  return {
    ...actual,
    readsSharedCredentialFirst: (...args: [string, string, string]) =>
      mockReadsSharedCredentialFirst(...args),
  };
});
vi.mock("./request-context.js", () => ({
  getRequestContext: () => mockGetRequestContext(),
  getRequestUserEmail: () => mockGetRequestUserEmail(),
  getRequestOrgId: () => mockGetRequestOrgId(),
  getRequestBuilderStorageCredentialOrgId: () =>
    mockGetRequestBuilderStorageCredentialOrgId(),
}));
const mockGetIntegrationConfig = vi.fn();
const mockIsOrgMember = vi.fn();
vi.mock("../org/membership.js", () => ({
  isOrgMember: (orgId: string, email: string) => mockIsOrgMember(orgId, email),
}));
vi.mock("../integrations/config-store.js", () => ({
  getIntegrationConfig: (platform: string) =>
    mockGetIntegrationConfig(platform),
}));
vi.mock("../org/context.js", () => ({
  resolveOrgIdForEmail: (...args: any[]) => mockResolveOrgIdForEmail(...args),
}));
vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  isLocalDatabase: () => mockIsLocalDatabase(),
  getDbExec: () => mockGetDbExec(),
}));
vi.mock("../settings/store.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../settings/store.js")>()),
  getSetting: (...args: any[]) => mockGetSetting(...args),
  putSetting: (...args: any[]) => mockPutSetting(...args),
  deleteSetting: (...args: any[]) => mockDeleteSetting(...args),
}));

import {
  GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
  isLlmCredentialError,
} from "../agent/engine/credential-errors.js";
import { AppSecretDecryptionError } from "../secrets/errors.js";
import {
  BUILDER_AUTH_FAILURE_TTL_MS,
  builderCredentialFingerprint,
  builderCreditsRefusalStatus,
  resetBuilderCreditsRefusedWarningForTests,
  resolveUsableBuilderGatewayDeployCredentials,
  canUseDeployCredentialFallbackForRequest,
  clearBuilderGatewayAuthFailure,
  CredentialStoreUnavailableError,
  CredentialStoreLookupError,
  assertCredentialStoreReadable,
  getBuilderCredentialAuthFailure,
  getBuilderKeyConnections,
  hasCompletedAutomaticBuilderSignup,
  gatewayLaneUnavailableMessage,
  getProviderCredentialAuthFailure,
  isBuilderGatewayDeployConfigured,
  providerCredentialFingerprint,
  readDeployCredentialEnv,
  recordBuilderCredentialAuthFailure,
  recordBuilderGatewayAuthFailure,
  recordProviderCredentialAuthFailure,
  resolveCredentialWriteScope,
  hasDeploymentMessagingBotCredentials,
  writeBuilderCredentials,
  deleteBuilderCredentials,
  resolveBuilderCredential,
  resolveBuilderCredentials,
  resolveBuilderCredentialsDetailed,
  registerDelegatedBuilderCredentials,
  BuilderCredentialLookupError,
  resolveBuilderCredentialSource,
  resolveBuilderGatewayAuth,
  resolveBuilderGatewayCredentials,
  resolveBuilderGatewayCredentialsDetailed,
  resolveHasBuilderGatewayCredential,
  resolveHasBuilderPrivateKey,
  resolveHasCompleteBuilderConnection,
  resolveSecret,
  resolveSecretPair,
  resolveSecretPairs,
  resolveSecretDetailed,
} from "./credential-provider.js";
import { credentialChoiceName } from "./credential-read-order.js";

const ORIGINAL_NODE_ENV = process.env.NODE_ENV;
const BUILDER_OPTIONAL_KEYS = [
  "BUILDER_IS_ENTERPRISE",
  "BUILDER_IS_FREE_ACCOUNT",
  "BUILDER_ORG_KIND",
  "BUILDER_ORG_NAME",
  "BUILDER_SUBSCRIPTION",
  "BUILDER_SUBSCRIPTION_LEVEL",
  "BUILDER_SUBSCRIPTION_NAME",
  "BUILDER_USER_ID",
] as const;
const BUILDER_ALL_KEYS = [
  ...BUILDER_OPTIONAL_KEYS,
  "BUILDER_PRIVATE_KEY",
  "BUILDER_PUBLIC_KEY",
].sort();

beforeEach(() => {
  vi.clearAllMocks();
  mockSharedChoices.clear();
  mockReadsSharedCredentialFirst.mockImplementation(async (key: string) =>
    mockSharedChoices.has(credentialChoiceName(key)),
  );
  if (ORIGINAL_NODE_ENV === undefined) {
    delete process.env.NODE_ENV;
  } else {
    process.env.NODE_ENV = ORIGINAL_NODE_ENV;
  }
  delete process.env.AGENT_ENGINE;
  delete process.env.AGENT_NATIVE_WORKSPACE;
  delete process.env.VITE_AGENT_NATIVE_WORKSPACE;
  delete process.env.AGENT_NATIVE_WORKSPACE_APP_ID;
  delete process.env.VITE_AGENT_NATIVE_WORKSPACE_APP_ID;
  delete process.env.AGENT_NATIVE_LOCAL_BUILDER_ENV;
  delete process.env.AGENT_VAULT_ORG_ID;
  delete process.env.FUSION_ENVIRONMENT;
  delete process.env.FUSION_ENV_ORIGIN;
  delete process.env.VITE_FUSION_ENV_ORIGIN;
  delete process.env.NETLIFY;
  delete process.env.VERCEL;
  delete process.env.CF_PAGES;
  delete process.env.AWS_LAMBDA_FUNCTION_NAME;
  delete process.env.AWS_EXECUTION_ENV;
  delete process.env.FUNCTIONS_WORKER_RUNTIME;
  delete process.env.K_SERVICE;
  delete process.env.RENDER;
  delete process.env.BUILDER_PRIVATE_KEY;
  delete process.env.BUILDER_PUBLIC_KEY;
  delete process.env.BUILDER_USER_ID;
  delete process.env.BUILDER_ORG_NAME;
  delete process.env.BUILDER_ORG_KIND;
  delete process.env.BUILDER_SUBSCRIPTION;
  delete process.env.BUILDER_SUBSCRIPTION_LEVEL;
  delete process.env.BUILDER_SUBSCRIPTION_NAME;
  delete process.env.BUILDER_IS_ENTERPRISE;
  delete process.env.BUILDER_IS_FREE_ACCOUNT;
  delete process.env.BUILDER_GATEWAY_TOKEN;
  delete process.env.BUILDER_GATEWAY_SPACE_ID;
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_BASE_URL;
  delete process.env.ANTHROPIC_BASE_URL;
  delete process.env.NETLIFY_AI_GATEWAY_KEY;
  delete process.env.NETLIFY_AI_GATEWAY_URL;
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.GROQ_API_KEY;
  delete process.env.EMAIL_AGENT_ADDRESS;
  delete process.env.EMAIL_FROM;
  delete process.env.EMAIL_INBOUND_WEBHOOK_SECRET;
  delete process.env.RESEND_API_KEY;
  delete process.env.SENDGRID_API_KEY;
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;
  delete process.env.NOTION_CLIENT_ID;
  delete process.env.NOTION_CLIENT_SECRET;
  delete process.env.ZOOM_CLIENT_ID;
  delete process.env.ZOOM_CLIENT_SECRET;
  delete process.env.SLACK_SIGNING_SECRET;
  delete process.env.SLACK_BOT_TOKEN;
  delete process.env.TELEGRAM_BOT_TOKEN;
  delete process.env.TELEGRAM_WEBHOOK_SECRET;
  delete process.env.WHATSAPP_ACCESS_TOKEN;
  delete process.env.WHATSAPP_PHONE_NUMBER_ID;
  delete process.env.MICROSOFT_TEAMS_APP_ID;
  delete process.env.MICROSOFT_TEAMS_APP_PASSWORD;
  delete process.env.MICROSOFT_TEAMS_APP_TENANT_ID;
  delete process.env.WHATSAPP_VERIFY_TOKEN;
  delete process.env.WHATSAPP_APP_SECRET;
  delete process.env.MICROSOFT_TEAMS_ALLOWED_TENANT_IDS;
  mockGetIntegrationConfig.mockReset();
  mockIsOrgMember.mockReset().mockResolvedValue(false);
  mockGetIntegrationConfig.mockResolvedValue(null);
  delete process.env.GITHUB_TOKEN;
  delete process.env.GITHUB_INTEGRATION_CLIENT_ID;
  delete process.env.GITHUB_INTEGRATION_CLIENT_SECRET;
  delete process.env.GITHUB_CLIENT_ID;
  delete process.env.GITHUB_CLIENT_SECRET;
  mockReadAppSecret.mockResolvedValue(null);
  mockReadAppSecretMeta.mockResolvedValue(null);
  mockReadAppSecrets.mockImplementation(
    async ({ keys, scope, scopeId }: any) => {
      const entries = await Promise.all(
        keys.map(async (key: string) => [
          key,
          await mockReadAppSecret({ key, scope, scopeId }),
        ]),
      );
      return new Map(entries.filter(([, secret]) => secret));
    },
  );
  mockWriteAppSecret.mockResolvedValue("id");
  mockDeleteAppSecret.mockResolvedValue(true);
  mockGetSetting.mockResolvedValue(null);
  mockPutSetting.mockResolvedValue(undefined);
  mockDeleteSetting.mockResolvedValue(true);
  mockGetRequestUserEmail.mockReturnValue(undefined);
  mockGetRequestOrgId.mockReturnValue(undefined);
  mockGetRequestBuilderStorageCredentialOrgId.mockReturnValue(undefined);
  mockGetRequestContext.mockReturnValue(undefined);
  mockIsLocalDatabase.mockReturnValue(true);
  mockResolveOrgIdForEmail.mockResolvedValue(null);
  mockGetDbExec.mockReturnValue({
    execute: vi.fn().mockResolvedValue({ rows: [] }),
  });
  mockHasBuilderOAuthSession.mockResolvedValue(false);
  mockGetBuilderOAuthSession.mockResolvedValue(null);
});

describe("resolveCredentialWriteScope", () => {
  it("returns org scope for owner", () => {
    expect(resolveCredentialWriteScope("a@b.com", "org_1", "owner")).toEqual({
      scope: "org",
      scopeId: "org_1",
    });
  });

  it("returns org scope for admin", () => {
    expect(resolveCredentialWriteScope("a@b.com", "org_1", "admin")).toEqual({
      scope: "org",
      scopeId: "org_1",
    });
  });

  it("returns user scope for member", () => {
    expect(resolveCredentialWriteScope("a@b.com", "org_1", "member")).toEqual({
      scope: "user",
      scopeId: "a@b.com",
    });
  });

  it("returns user scope when no orgId, regardless of role", () => {
    expect(resolveCredentialWriteScope("a@b.com", null, "owner")).toEqual({
      scope: "user",
      scopeId: "a@b.com",
    });
  });

  it("returns user scope for unknown role", () => {
    expect(resolveCredentialWriteScope("a@b.com", "org_1", null)).toEqual({
      scope: "user",
      scopeId: "a@b.com",
    });
  });
});

describe("writeBuilderCredentials", () => {
  it("commits an automatic signup receipt with the private key only after other writes finish", async () => {
    let finish!: () => void;
    mockWriteAppSecret.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const pending = writeBuilderCredentials(
      "a@b.com",
      { privateKey: "bpk-auto-private", publicKey: "public" },
      { automaticSignupReceipt: "clips_builder_signup_v1:attempt" },
    );
    await vi.waitFor(() => expect(mockWriteAppSecret).toHaveBeenCalledOnce());
    expect(mockWriteAppSecret.mock.calls[0]?.[0].key).toBe(
      "BUILDER_PUBLIC_KEY",
    );
    finish();
    await pending;
    expect(mockWriteAppSecret.mock.calls.at(-1)?.[0]).toEqual(
      expect.objectContaining({
        key: "BUILDER_PRIVATE_KEY",
        scope: "user",
        scopeId: "a@b.com",
        description:
          "Automatic Builder signup: clips_builder_signup_v1:attempt",
      }),
    );
  });

  it("settles every failed automatic batch before returning without a receipt", async () => {
    let finish!: () => void;
    mockWriteAppSecret.mockImplementation(({ key }) =>
      key === "BUILDER_PUBLIC_KEY"
        ? Promise.reject(new Error("write unavailable"))
        : new Promise<void>((resolve) => {
            finish = resolve;
          }),
    );
    let settled = false;
    const pending = writeBuilderCredentials(
      "a@b.com",
      {
        privateKey: "bpk-auto-private",
        publicKey: "public",
        orgName: "Example",
      },
      { automaticSignupReceipt: "clips:attempt" },
    ).catch((error) => {
      settled = true;
      return error;
    });
    await vi.waitFor(() => expect(mockWriteAppSecret).toHaveBeenCalledTimes(2));
    expect(settled).toBe(false);
    expect(
      mockWriteAppSecret.mock.calls.some(
        ([args]) => args.key === "BUILDER_PRIVATE_KEY",
      ),
    ).toBe(false);
    finish();
    expect(await pending).toBeInstanceOf(Error);
    expect(
      mockWriteAppSecret.mock.calls.some(([args]) => args.description),
    ).toBe(false);
  });

  it("reconciles only the matching completed automatic attempt and a usable personal pair", async () => {
    mockReadAppSecretMeta.mockResolvedValue({
      description: "Automatic Builder signup: clips:attempt",
      updatedAt: 200,
      last4: "••••vate",
    });
    mockReadAppSecrets.mockResolvedValue(
      new Map([
        ["BUILDER_PRIVATE_KEY", { value: "bpk-private", updatedAt: 200 }],
        ["BUILDER_PUBLIC_KEY", { value: "public", updatedAt: 100 }],
      ]),
    );
    expect(
      await hasCompletedAutomaticBuilderSignup("a@b.com", "clips:attempt", 150),
    ).toBe(true);
    expect(mockReadAppSecretMeta).toHaveBeenCalledWith({
      key: "BUILDER_PRIVATE_KEY",
      scope: "user",
      scopeId: "a@b.com",
    });
    mockReadAppSecretMeta.mockClear();
    mockReadAppSecrets.mockClear();
    expect(
      await hasCompletedAutomaticBuilderSignup(
        "a@b.com",
        "clips:attempt",
        150,
        { orgId: "qa-org", role: "owner" },
      ),
    ).toBe(true);
    expect(mockReadAppSecretMeta).toHaveBeenCalledWith({
      key: "BUILDER_PRIVATE_KEY",
      scope: "org",
      scopeId: "qa-org",
    });
    expect(mockReadAppSecrets).toHaveBeenCalledWith({
      keys: ["BUILDER_PRIVATE_KEY", "BUILDER_PUBLIC_KEY"],
      scope: "org",
      scopeId: "qa-org",
    });
    expect(
      await hasCompletedAutomaticBuilderSignup(
        "a@b.com",
        "slides:attempt",
        150,
      ),
    ).toBe(false);
    expect(
      await hasCompletedAutomaticBuilderSignup("a@b.com", "clips:attempt", 201),
    ).toBe(false);
    mockReadAppSecrets.mockResolvedValue(
      new Map([
        ["BUILDER_PRIVATE_KEY", { value: "bpk-private", updatedAt: 200 }],
      ]),
    );
    expect(
      await hasCompletedAutomaticBuilderSignup("a@b.com", "clips:attempt", 150),
    ).toBe(false);
    mockReadAppSecretMeta.mockResolvedValue({
      description: null,
      updatedAt: 200,
      last4: "••••vate",
    });
    expect(
      await hasCompletedAutomaticBuilderSignup("a@b.com", "clips:attempt", 150),
    ).toBe(false);
  });

  it("writes at user scope without options (legacy callers)", async () => {
    const target = await writeBuilderCredentials("a@b.com", {
      privateKey: "bpk-test-private",
      publicKey: "pub",
    });
    expect(target).toEqual({ scope: "user", scopeId: "a@b.com" });
    const scopes = mockWriteAppSecret.mock.calls.map((c) => c[0].scope);
    expect(scopes.every((s) => s === "user")).toBe(true);
  });

  it("writes a personal access token at user scope", async () => {
    const target = await writeBuilderCredentials("a@b.com", {
      privateKey: "btk-test-token",
      publicKey: "space",
    });
    expect(target).toEqual({ scope: "user", scopeId: "a@b.com" });
    expect(mockWriteAppSecret).toHaveBeenCalledWith(
      expect.objectContaining({
        key: "BUILDER_PRIVATE_KEY",
        value: "btk-test-token",
      }),
    );
  });

  it("writes at org scope for an owner of an active org", async () => {
    const target = await writeBuilderCredentials(
      "owner@b.com",
      { privateKey: "bpk-test-private", publicKey: "pub" },
      { orgId: "builder_io", role: "owner" },
    );
    expect(target).toEqual({ scope: "org", scopeId: "builder_io" });
    const calls = mockWriteAppSecret.mock.calls.map((c) => c[0]);
    expect(calls.every((c) => c.scope === "org")).toBe(true);
    expect(calls.every((c) => c.scopeId === "builder_io")).toBe(true);
    const keys = calls.map((c) => c.key).sort();
    expect(keys).toEqual(["BUILDER_PRIVATE_KEY", "BUILDER_PUBLIC_KEY"]);
  });

  it("writes at user scope for a plain member of an org", async () => {
    const target = await writeBuilderCredentials(
      "member@b.com",
      { privateKey: "bpk-test-private", publicKey: "pub" },
      { orgId: "builder_io", role: "member" },
    );
    expect(target).toEqual({ scope: "user", scopeId: "member@b.com" });
  });

  it("includes optional account metadata fields", async () => {
    await writeBuilderCredentials(
      "owner@b.com",
      {
        privateKey: "bpk-test-private",
        publicKey: "pub",
        userId: "u1",
        orgName: "Builder.io",
        orgKind: "team",
        subscription: "vcp:v3:level2",
        subscriptionLevel: "pro",
        subscriptionName: "Pro",
        isEnterprise: true,
        isFreeAccount: false,
      },
      { orgId: "builder_io", role: "owner" },
    );
    const keys = mockWriteAppSecret.mock.calls.map((c) => c[0].key).sort();
    expect(keys).toEqual(BUILDER_ALL_KEYS);
  });

  it("clears stale optional keys at target scope before writing the new connection", async () => {
    await writeBuilderCredentials(
      "owner@b.com",
      { privateKey: "bpk-second-private", publicKey: "pub2" },
      { orgId: "builder_io", role: "owner" },
    );
    const deleteCalls = mockDeleteAppSecret.mock.calls.map((c) => c[0]);
    const orgDeletes = deleteCalls.filter(
      (c) => c.scope === "org" && c.scopeId === "builder_io",
    );
    expect(orgDeletes.map((c) => c.key).sort()).toEqual(BUILDER_ALL_KEYS);
  });

  it("clears the writer's user-scope override when writing at org scope so the new connection wins resolution", async () => {
    await writeBuilderCredentials(
      "owner@b.com",
      { privateKey: "bpk-new-private", publicKey: "pub-new" },
      { orgId: "builder_io", role: "owner" },
    );
    const userDeletes = mockDeleteAppSecret.mock.calls
      .map((c) => c[0])
      .filter((c) => c.scope === "user" && c.scopeId === "owner@b.com");
    expect(userDeletes.map((c) => c.key).sort()).toEqual(BUILDER_ALL_KEYS);
  });

  it("does NOT touch the org-scope row when writing at user scope (other org members still need it)", async () => {
    await writeBuilderCredentials(
      "member@b.com",
      { privateKey: "bpk-test-private", publicKey: "pub" },
      { orgId: "builder_io", role: "member" },
    );
    const orgDeletes = mockDeleteAppSecret.mock.calls
      .map((c) => c[0])
      .filter((c) => c.scope === "org");
    expect(orgDeletes).toEqual([]);
  });

  it("writes happen AFTER deletes (so the cleanup doesn't race the new values)", async () => {
    const order: Array<"delete" | "write"> = [];
    mockDeleteAppSecret.mockImplementation(async () => {
      order.push("delete");
      return true;
    });
    mockWriteAppSecret.mockImplementation(async () => {
      order.push("write");
      return "id";
    });
    await writeBuilderCredentials(
      "owner@b.com",
      { privateKey: "bpk-test-private", publicKey: "pub" },
      { orgId: "builder_io", role: "owner" },
    );
    const firstWrite = order.indexOf("write");
    const lastDelete = order.lastIndexOf("delete");
    expect(firstWrite).toBeGreaterThan(-1);
    expect(lastDelete).toBeGreaterThan(-1);
    expect(lastDelete).toBeLessThan(firstWrite);
  });

  it("clears the auth-failure marker for the new key pair", async () => {
    await writeBuilderCredentials(
      "owner@b.com",
      { privateKey: "bpk-new-private", publicKey: "pub-new" },
      { orgId: "builder_io", role: "owner" },
    );
    const fingerprint = builderCredentialFingerprint(
      "bpk-new-private",
      "pub-new",
    );
    expect(mockDeleteSetting).toHaveBeenCalledWith(
      `builder-auth-failure:${fingerprint}`,
    );
  });

  it("rejects unsupported credentials before clearing existing rows", async () => {
    await expect(
      writeBuilderCredentials(
        "owner@b.com",
        { privateKey: "not-a-builder-token", publicKey: "pub" },
        { orgId: "builder_io", role: "owner" },
      ),
    ).rejects.toThrow(
      "expected a bpk- private key or btk- personal access token",
    );

    expect(mockDeleteAppSecret).not.toHaveBeenCalled();
    expect(mockWriteAppSecret).not.toHaveBeenCalled();
  });

  it("rejects blank public keys after trimming before clearing existing rows", async () => {
    await expect(
      writeBuilderCredentials(
        "owner@b.com",
        { privateKey: "bpk-test-private", publicKey: "   " },
        { orgId: "builder_io", role: "owner" },
      ),
    ).rejects.toThrow("public API key");

    expect(mockDeleteAppSecret).not.toHaveBeenCalled();
    expect(mockWriteAppSecret).not.toHaveBeenCalled();
  });

  it("trims the returned Builder keys before storing them", async () => {
    await writeBuilderCredentials("owner@b.com", {
      privateKey: "  bpk-trimmed-private  ",
      publicKey: "  pub-trimmed  ",
    });

    expect(mockWriteAppSecret).toHaveBeenCalledWith(
      expect.objectContaining({
        key: "BUILDER_PRIVATE_KEY",
        value: "bpk-trimmed-private",
      }),
    );
    expect(mockWriteAppSecret).toHaveBeenCalledWith(
      expect.objectContaining({
        key: "BUILDER_PUBLIC_KEY",
        value: "pub-trimmed",
      }),
    );
  });
});

describe("Builder credential auth failure markers", () => {
  it("records gateway auth failures against a fingerprint without storing raw keys in the setting key", async () => {
    process.env.BUILDER_PRIVATE_KEY = "bpk-secret";
    process.env.BUILDER_PUBLIC_KEY = "pub-secret";

    await recordBuilderCredentialAuthFailure({
      status: 401,
      code: "unauthorized",
      message: "Invalid key",
    });

    expect(mockPutSetting).toHaveBeenCalledTimes(1);
    const [key, value] = mockPutSetting.mock.calls[0];
    expect(key).toMatch(/^builder-auth-failure:[a-f0-9]{24}$/);
    expect(key).not.toContain("bpk-secret");
    expect(key).not.toContain("pub-secret");
    expect(value).toMatchObject({
      message:
        "Builder authentication failed. Sign in to Builder.io again in Settings (free tier available).",
      provider: "builder",
      status: 401,
      code: "builder_auth_error",
      ownerEmail: null,
      orgId: null,
    });
  });

  it("reads an auth-failure marker for the same effective key pair", async () => {
    const at = Date.now();
    mockGetSetting.mockResolvedValue({
      message: "Invalid key",
      status: 401,
      code: "unauthorized",
      at,
    });

    const failure = await getBuilderCredentialAuthFailure({
      privateKey: "bpk-secret",
      publicKey: "pub-secret",
    });

    expect(failure).toMatchObject({
      fingerprint: builderCredentialFingerprint("bpk-secret", "pub-secret"),
      message:
        "Builder authentication failed. Sign in to Builder.io again in Settings (free tier available).",
      provider: "builder",
      status: 401,
      code: "builder_auth_error",
      at,
    });
    expect(mockGetSetting).toHaveBeenCalledWith(
      `builder-auth-failure:${builderCredentialFingerprint("bpk-secret", "pub-secret")}`,
    );
  });

  it("expires a stale marker instead of pinning the user to 'not connected'", async () => {
    mockGetSetting.mockResolvedValue({
      message: "Invalid key",
      status: 401,
      code: "unauthorized",
      at: Date.now() - BUILDER_AUTH_FAILURE_TTL_MS - 1,
    });

    const failure = await getBuilderCredentialAuthFailure({
      privateKey: "bpk-secret",
      publicKey: "pub-secret",
    });

    expect(failure).toBeNull();
    expect(mockDeleteSetting).not.toHaveBeenCalled();
  });

  it("backs off re-admission for a credential that keeps failing", async () => {
    const staleByBaseTtl = {
      message: "Missing Authentication header",
      status: 401,
      code: "http_401",
      at: Date.now() - BUILDER_AUTH_FAILURE_TTL_MS - 1,
    };

    mockGetSetting.mockResolvedValue({ ...staleByBaseTtl, strikes: 3 });
    expect(
      await getBuilderCredentialAuthFailure({
        privateKey: "bpk-secret",
        publicKey: "pub-secret",
      }),
    ).not.toBeNull();

    mockGetSetting.mockResolvedValue({ ...staleByBaseTtl, strikes: 1 });
    expect(
      await getBuilderCredentialAuthFailure({
        privateKey: "bpk-secret",
        publicKey: "pub-secret",
      }),
    ).toBeNull();
  });

  // The back-off is exponential, so without a ceiling a credential that failed
  // enough times would be pinned for weeks and a server-side recovery (plan
  // upgrade, gateway re-enabled) would never be noticed. A corrupt strike count
  // must not be a way to pin one forever either.
  it("never pins a credential beyond the 24h ceiling", async () => {
    const dayAndAHalfAgo = Date.now() - 36 * 60 * 60 * 1000;

    for (const strikes of [8, 99, Number.MAX_SAFE_INTEGER]) {
      mockGetSetting.mockResolvedValue({ strikes, at: dayAndAHalfAgo });
      expect(
        await getBuilderCredentialAuthFailure({
          privateKey: "bpk-secret",
          publicKey: "pub-secret",
        }),
      ).toBeNull();
    }

    mockGetSetting.mockResolvedValue({
      strikes: 8,
      at: Date.now() - 23 * 60 * 60 * 1000,
    });
    expect(
      await getBuilderCredentialAuthFailure({
        privateKey: "bpk-secret",
        publicKey: "pub-secret",
      }),
    ).not.toBeNull();
  });

  it("counts a repeat failure on the same credential as another strike", async () => {
    mockGetSetting.mockImplementation(async (key: string) =>
      key.startsWith("provider-auth-failure:")
        ? { strikes: 2, at: Date.now() }
        : null,
    );

    await recordProviderCredentialAuthFailure({
      key: "OPENAI_API_KEY",
      value: "sk-example-invalid",
      status: 401,
      code: "http_401",
      message: "Missing Authentication header",
    });
    expect(mockPutSetting.mock.calls.at(-1)?.[1]).toMatchObject({ strikes: 3 });

    // First failure for a credential we have never rejected before starts at 1,
    // so a one-off transient 401 still releases on the base TTL.
    mockGetSetting.mockResolvedValue(null);
    await recordProviderCredentialAuthFailure({
      key: "OPENAI_API_KEY",
      value: "sk-example-invalid",
      status: 401,
      code: "http_401",
      message: "Missing Authentication header",
    });
    expect(mockPutSetting.mock.calls.at(-1)?.[1]).toMatchObject({ strikes: 1 });
  });
});

describe("provider credential auth failure markers", () => {
  it("records provider auth failures against a fingerprint without storing raw keys in the setting key", async () => {
    await recordProviderCredentialAuthFailure({
      key: "OPENAI_API_KEY",
      value: "sk-example-invalid",
      status: 401,
      code: "http_401",
      message: "401 status code (no body)",
    });

    expect(mockPutSetting).toHaveBeenCalledTimes(1);
    const [key, value] = mockPutSetting.mock.calls[0];
    expect(key).toMatch(/^provider-auth-failure:[a-f0-9]{24}$/);
    expect(key).not.toContain("OPENAI_API_KEY");
    expect(key).not.toContain("sk-example-invalid");
    expect(value).toMatchObject({
      key: "OPENAI_API_KEY",
      message:
        "The model provider rejected the saved API key. Update it in Settings.",
      provider: "openai",
      status: 401,
      code: "http_401",
      ownerEmail: null,
      orgId: null,
    });
  });

  it("reads a provider auth-failure marker for the same effective key", async () => {
    const fingerprint = providerCredentialFingerprint(
      "OPENAI_API_KEY",
      "sk-example-invalid",
    );
    const at = Date.now();
    mockGetSetting.mockResolvedValue({
      fingerprint,
      key: "OPENAI_API_KEY",
      message: "Invalid key",
      status: 401,
      code: "http_401",
      at,
    });

    const failure = await getProviderCredentialAuthFailure({
      key: "OPENAI_API_KEY",
      value: "sk-example-invalid",
    });

    expect(failure).toMatchObject({
      fingerprint,
      key: "OPENAI_API_KEY",
      message:
        "The model provider rejected the saved API key. Update it in Settings.",
      provider: "openai",
      status: 401,
      code: "http_401",
      at,
    });
    expect(mockGetSetting).toHaveBeenCalledWith(
      `provider-auth-failure:${fingerprint}`,
    );
  });

  it("expires stale provider auth-failure markers", async () => {
    const fingerprint = providerCredentialFingerprint(
      "OPENAI_API_KEY",
      "sk-example-invalid",
    );
    mockGetSetting.mockResolvedValue({
      fingerprint,
      key: "OPENAI_API_KEY",
      message: "Invalid key",
      status: 401,
      code: "http_401",
      at: Date.now() - 16 * 60 * 1000,
    });

    await expect(
      getProviderCredentialAuthFailure({
        key: "OPENAI_API_KEY",
        value: "sk-example-invalid",
      }),
    ).resolves.toBeNull();
    expect(mockDeleteSetting).not.toHaveBeenCalled();
  });
});

describe("deleteBuilderCredentials", () => {
  it("deletes at user scope without options", async () => {
    await deleteBuilderCredentials("a@b.com");
    const scopes = mockDeleteAppSecret.mock.calls.map((c) => c[0].scope);
    expect(scopes.every((s) => s === "user")).toBe(true);
  });

  it("surfaces secret-store deletion failures", async () => {
    mockDeleteAppSecret.mockRejectedValueOnce(new Error("store unavailable"));

    await expect(deleteBuilderCredentials("a@b.com")).rejects.toThrow(
      "store unavailable",
    );
  });

  it("deletes at org scope for an owner — undoes a connect that landed at org scope", async () => {
    const target = await deleteBuilderCredentials("owner@b.com", {
      orgId: "builder_io",
      role: "owner",
    });
    expect(target).toEqual({ scope: "org", scopeId: "builder_io" });
    expect(
      mockDeleteAppSecret.mock.calls.every((c) => c[0].scope === "org"),
    ).toBe(true);
  });

  it("deletes at user scope for a plain member — never nukes the org-shared row", async () => {
    const target = await deleteBuilderCredentials("member@b.com", {
      orgId: "builder_io",
      role: "member",
    });
    expect(target).toEqual({ scope: "user", scopeId: "member@b.com" });
  });
});

describe("getBuilderKeyConnections", () => {
  function storeKeys(
    rows: Record<string, Record<string, { value: string; updatedAt: number }>>,
  ) {
    mockReadAppSecret.mockImplementation(
      async ({ key, scope, scopeId }: any) =>
        rows[`${scope}:${scopeId}`]?.[key] ?? null,
    );
  }

  it("reports the org's pair and the caller's own pair separately", async () => {
    storeKeys({
      "user:member@b.com": {
        BUILDER_PRIVATE_KEY: { value: "bpk-personal", updatedAt: 2_000 },
        BUILDER_PUBLIC_KEY: { value: "pub-personal", updatedAt: 2_000 },
      },
      "org:builder_io": {
        BUILDER_PRIVATE_KEY: { value: "bpk-org", updatedAt: 1_000 },
        BUILDER_PUBLIC_KEY: { value: "pub-org", updatedAt: 1_000 },
      },
    });

    await expect(
      getBuilderKeyConnections("member@b.com", "builder_io"),
    ).resolves.toEqual({
      org: { connectedAt: 1_000, needsReconnect: false },
      personal: { connectedAt: 2_000, needsReconnect: false },
    });
  });

  it("reads no org row without an org and reports nothing when none is stored", async () => {
    await expect(getBuilderKeyConnections("solo@b.com", null)).resolves.toEqual(
      {},
    );
    expect(mockReadAppSecrets.mock.calls.map(([args]) => args.scope)).toEqual([
      "user",
    ]);
  });

  it("marks a pair missing its public key, or rejected by Builder, as needing reconnect", async () => {
    storeKeys({
      "user:member@b.com": {
        BUILDER_PRIVATE_KEY: { value: "bpk-personal", updatedAt: 2_000 },
      },
      "org:builder_io": {
        BUILDER_PRIVATE_KEY: { value: "bpk-org", updatedAt: 1_000 },
        BUILDER_PUBLIC_KEY: { value: "pub-org", updatedAt: 1_000 },
      },
    });
    mockGetSetting.mockResolvedValue({ at: Date.now(), message: "rejected" });

    await expect(
      getBuilderKeyConnections("member@b.com", "builder_io"),
    ).resolves.toEqual({
      org: { connectedAt: 1_000, needsReconnect: true },
      personal: { connectedAt: 2_000, needsReconnect: true },
    });
  });

  it("throws when the store cannot be read instead of reporting no keys", async () => {
    mockReadAppSecrets.mockRejectedValueOnce(new Error("store unavailable"));

    await expect(
      getBuilderKeyConnections("member@b.com", "builder_io"),
    ).rejects.toThrow("store unavailable");
  });
});

describe("resolveBuilderCredential", () => {
  it("returns null without a request user", async () => {
    mockGetRequestUserEmail.mockReturnValue(undefined);
    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBeNull();
    expect(mockReadAppSecret).not.toHaveBeenCalled();
  });

  it("returns request-scoped credentials before the env fallback", async () => {
    process.env.BUILDER_PRIVATE_KEY = "deploy-key";
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockReadAppSecret.mockResolvedValueOnce({
      value: "personal-key",
      last4: "-key",
      updatedAt: 1,
    });
    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBe(
      "personal-key",
    );
    expect(mockReadAppSecret).toHaveBeenCalledTimes(1);
  });

  it("falls back to env when no scoped Builder key exists", async () => {
    process.env.BUILDER_PRIVATE_KEY = "deploy-key";
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);
    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBe(
      "deploy-key",
    );
    expect(mockReadAppSecret).toHaveBeenCalledTimes(4);
  });

  it("does not use deploy-level Builder keys for signed-in users on production shared databases", async () => {
    process.env.NODE_ENV = "production";
    process.env.BUILDER_PRIVATE_KEY = "deploy-key";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBeNull();
    expect(canUseDeployCredentialFallbackForRequest()).toBe(false);
  });

  it("does not use deploy-level Builder keys for signed-in Netlify users even without NODE_ENV=production", async () => {
    process.env.NODE_ENV = "development";
    process.env.NETLIFY = "true";
    process.env.BUILDER_PRIVATE_KEY = "deploy-key";
    process.env.BUILDER_PUBLIC_KEY = "space-id";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBeNull();
    expect(await resolveSecret("BUILDER_PRIVATE_KEY")).toBeNull();
    expect(await resolveBuilderCredentialSource()).toBeNull();
    expect(canUseDeployCredentialFallbackForRequest()).toBe(false);
  });

  it("blocks deploy-level LLM keys for signed-in hosted workspace users", async () => {
    process.env.NODE_ENV = "development";
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    process.env.BUILDER_PRIVATE_KEY = "deploy-key";
    process.env.BUILDER_PUBLIC_KEY = "space-id";
    process.env.ANTHROPIC_API_KEY = "anthropic-deploy-key";
    process.env.OPENAI_API_KEY = "openai-deploy-key";
    process.env.SLACK_BOT_TOKEN = "slack-deploy-token";
    process.env.GITHUB_TOKEN = "github-deploy-token";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBeNull();
    expect(await resolveSecret("BUILDER_PRIVATE_KEY")).toBeNull();
    expect(await resolveBuilderCredentialSource()).toBeNull();
    expect(await resolveSecret("ANTHROPIC_API_KEY")).toBeNull();
    expect(await resolveSecret("OPENAI_API_KEY")).toBeNull();
    expect(await resolveSecret("SLACK_BOT_TOKEN")).toBe("slack-deploy-token");
    expect(await resolveSecret("GITHUB_TOKEN")).toBeNull();
    expect(canUseDeployCredentialFallbackForRequest()).toBe(false);
    expect(canUseDeployCredentialFallbackForRequest("OPENAI_API_KEY")).toBe(
      false,
    );
  });

  it("uses deployment LLM keys in local PGlite workspace development", async () => {
    process.env.NODE_ENV = "development";
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    process.env.ANTHROPIC_API_KEY = "anthropic-local-key";
    mockIsLocalDatabase.mockReturnValue(true);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveSecret("ANTHROPIC_API_KEY")).toBe(
      "anthropic-local-key",
    );
    expect(canUseDeployCredentialFallbackForRequest("ANTHROPIC_API_KEY")).toBe(
      true,
    );
  });

  it("blocks deployment LLM keys in Hosted workspaces using local PGlite", async () => {
    process.env.NODE_ENV = "production";
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    process.env.OPENAI_API_KEY = "openai-deploy-key";
    mockIsLocalDatabase.mockReturnValue(true);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveSecret("OPENAI_API_KEY")).toBeNull();
    expect(canUseDeployCredentialFallbackForRequest("OPENAI_API_KEY")).toBe(
      false,
    );
  });

  it("uses deployment LLM keys as shared fallbacks for self-hosted remote databases", async () => {
    process.env.NODE_ENV = "production";
    process.env.ANTHROPIC_API_KEY = "anthropic-deploy-key";
    process.env.OPENAI_API_KEY = "openai-deploy-key";
    process.env.BUILDER_PRIVATE_KEY = "deploy-key";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveSecret("ANTHROPIC_API_KEY")).toBe(
      "anthropic-deploy-key",
    );
    expect(await resolveSecret("OPENAI_API_KEY")).toBe("openai-deploy-key");
    expect(await resolveSecret("BUILDER_PRIVATE_KEY")).toBeNull();
    expect(canUseDeployCredentialFallbackForRequest()).toBe(false);
    expect(canUseDeployCredentialFallbackForRequest("ANTHROPIC_API_KEY")).toBe(
      true,
    );
  });

  it("ignores provider keys and endpoints that Netlify AI Gateway injected", async () => {
    process.env.NODE_ENV = "production";
    process.env.NETLIFY = "true";
    process.env.NETLIFY_AI_GATEWAY_KEY = "gateway-token";
    process.env.NETLIFY_AI_GATEWAY_URL = "https://gw.example.test/ai";
    process.env.ANTHROPIC_API_KEY = "gateway-token";
    process.env.OPENAI_API_KEY = "gateway-token";
    process.env.ANTHROPIC_BASE_URL = "https://app.netlify.app/.netlify/ai";
    process.env.OPENAI_BASE_URL = "https://gw.example.test/ai/openai/v1";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);

    for (const key of [
      "ANTHROPIC_API_KEY",
      "OPENAI_API_KEY",
      "ANTHROPIC_BASE_URL",
      "OPENAI_BASE_URL",
    ]) {
      expect(canUseDeployCredentialFallbackForRequest(key)).toBe(false);
      expect(readDeployCredentialEnv(key)).toBeUndefined();
      expect(await resolveSecret(key)).toBeNull();
    }
  });

  it("keeps a deployer's own provider key on Netlify when the gateway is also present", async () => {
    process.env.NODE_ENV = "production";
    process.env.NETLIFY = "true";
    process.env.NETLIFY_AI_GATEWAY_KEY = "gateway-token";
    process.env.NETLIFY_AI_GATEWAY_URL = "https://gw.example.test/ai";
    process.env.ANTHROPIC_API_KEY = "owner-anthropic-key";
    process.env.OPENAI_BASE_URL = "https://llm.internal.example.test/v1";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveSecret("ANTHROPIC_API_KEY")).toBe(
      "owner-anthropic-key",
    );
    expect(await resolveSecret("OPENAI_BASE_URL")).toBe(
      "https://llm.internal.example.test/v1",
    );
  });

  it("does not share deployment LLM keys with anonymous public runs", async () => {
    process.env.NODE_ENV = "production";
    process.env.ANTHROPIC_API_KEY = "anthropic-deploy-key";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("public-owner@example.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockGetRequestContext.mockReturnValue({ agentRunAnonymous: true });
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveSecret("ANTHROPIC_API_KEY")).toBeNull();
    expect(canUseDeployCredentialFallbackForRequest("ANTHROPIC_API_KEY")).toBe(
      false,
    );
  });

  it("blocks deployment LLM key sharing in Hosted workspaces", async () => {
    process.env.NODE_ENV = "production";
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    process.env.ANTHROPIC_API_KEY = "anthropic-deploy-key";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveSecret("ANTHROPIC_API_KEY")).toBeNull();
    expect(canUseDeployCredentialFallbackForRequest("ANTHROPIC_API_KEY")).toBe(
      false,
    );
  });

  it("does not treat Google service-account credentials as LLM keys", async () => {
    process.env.NODE_ENV = "production";
    process.env.GOOGLE_APPLICATION_CREDENTIALS = "/tmp/service-account.json";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);

    expect(
      canUseDeployCredentialFallbackForRequest(
        "GOOGLE_APPLICATION_CREDENTIALS",
      ),
    ).toBe(false);
    expect(await resolveSecret("GOOGLE_APPLICATION_CREDENTIALS")).toBeNull();
    expect(
      readDeployCredentialEnv("GOOGLE_APPLICATION_CREDENTIALS"),
    ).toBeUndefined();
  });

  it("keeps Google service-account env credentials available in local development", () => {
    process.env.NODE_ENV = "development";
    process.env.GOOGLE_APPLICATION_CREDENTIALS = "/tmp/service-account.json";
    mockIsLocalDatabase.mockReturnValue(true);

    expect(readDeployCredentialEnv("GOOGLE_APPLICATION_CREDENTIALS")).toBe(
      "/tmp/service-account.json",
    );
  });

  it("never uses deployment Google credentials for synthetic traffic", () => {
    process.env.NODE_ENV = "production";
    process.env.GOOGLE_APPLICATION_CREDENTIALS = "/tmp/service-account.json";
    mockIsLocalDatabase.mockReturnValue(true);
    mockGetRequestContext.mockReturnValue({ isSyntheticTraffic: true });

    expect(
      readDeployCredentialEnv("GOOGLE_APPLICATION_CREDENTIALS"),
    ).toBeUndefined();
  });

  it("blocks deploy-level LLM keys for hosted workspace background requests", async () => {
    process.env.NODE_ENV = "production";
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    process.env.OPENAI_API_KEY = "openai-deploy-key";
    process.env.VOYAGE_API_KEY = "voyage-deploy-key";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue(undefined);
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveSecret("OPENAI_API_KEY")).toBeNull();
    expect(await resolveSecret("VOYAGE_API_KEY")).toBeNull();
    expect(canUseDeployCredentialFallbackForRequest("OPENAI_API_KEY")).toBe(
      false,
    );
    expect(canUseDeployCredentialFallbackForRequest("VOYAGE_API_KEY")).toBe(
      false,
    );
    expect(readDeployCredentialEnv("OPENAI_API_KEY")).toBeUndefined();
    expect(readDeployCredentialEnv("VOYAGE_API_KEY")).toBeUndefined();
  });

  it("never uses deploy provider keys for synthetic traffic", async () => {
    process.env.NODE_ENV = "production";
    process.env.OPENAI_API_KEY = "openai-deploy-key";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestContext.mockReturnValue({ isSyntheticTraffic: true });
    mockGetRequestUserEmail.mockReturnValue("e2e@example.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveSecret("OPENAI_API_KEY")).toBeNull();
    expect(canUseDeployCredentialFallbackForRequest("OPENAI_API_KEY")).toBe(
      false,
    );
  });

  it("does not fall through to shared app secrets for synthetic traffic", async () => {
    mockGetRequestContext.mockReturnValue({ isSyntheticTraffic: true });
    mockGetRequestUserEmail.mockReturnValue("e2e@example.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockImplementation(async ({ scope }: any) =>
      scope === "org"
        ? { value: "shared-key", last4: "-key", updatedAt: 1 }
        : null,
    );

    await expect(resolveSecret("OPENAI_API_KEY")).resolves.toBeNull();
    expect(mockReadAppSecret.mock.calls.map((call) => call[0].scope)).toEqual([
      "user",
    ]);
  });

  it("uses app-provided email env keys for signed-in production shared-database users", async () => {
    process.env.NODE_ENV = "production";
    process.env.SENDGRID_API_KEY = "sendgrid-deploy-key";
    process.env.EMAIL_FROM = "Clips <clips@example.com>";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveSecret("SENDGRID_API_KEY")).toBe("sendgrid-deploy-key");
    expect(await resolveSecret("EMAIL_FROM")).toBe("Clips <clips@example.com>");
    expect(canUseDeployCredentialFallbackForRequest("SENDGRID_API_KEY")).toBe(
      true,
    );
    expect(canUseDeployCredentialFallbackForRequest("EMAIL_FROM")).toBe(true);
  });

  it("honors env Builder keys for a signed-in workspace user when the local dev escape hatch is set", async () => {
    process.env.NODE_ENV = "development";
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    process.env.AGENT_NATIVE_LOCAL_BUILDER_ENV = "1";
    process.env.BUILDER_PRIVATE_KEY = "deploy-key";
    process.env.BUILDER_PUBLIC_KEY = "space-id";
    mockIsLocalDatabase.mockReturnValue(true);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue(null);
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBe(
      "deploy-key",
    );
  });

  it("does not honor the local dev escape hatch in production", async () => {
    process.env.NODE_ENV = "production";
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    process.env.AGENT_NATIVE_LOCAL_BUILDER_ENV = "1";
    process.env.BUILDER_PRIVATE_KEY = "deploy-key";
    process.env.BUILDER_PUBLIC_KEY = "space-id";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue(null);
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBeNull();
  });

  it("falls back to org scope when no user-scope row exists", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ value: "org-key", last4: "-key", updatedAt: 1 });
    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBe(
      "org-key",
    );
    const refs = mockReadAppSecret.mock.calls.map((c) => c[0]);
    expect(refs[0]).toEqual({
      key: "BUILDER_PRIVATE_KEY",
      scope: "user",
      scopeId: "member@b.com",
    });
    expect(refs[1]).toEqual({
      key: "BUILDER_PRIVATE_KEY",
      scope: "org",
      scopeId: "builder_io",
    });
  });

  it("falls back to workspace scope for legacy shared Builder rows", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        value: "workspace-key",
        last4: "-key",
        updatedAt: 1,
      });
    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBe(
      "workspace-key",
    );
    expect(mockReadAppSecret.mock.calls.map((c) => c[0].scope)).toEqual([
      "user",
      "org",
      "workspace",
    ]);
  });

  it("user-scope override wins over org-scope row", async () => {
    mockGetRequestUserEmail.mockReturnValue("dev@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValueOnce({
      value: "personal-key",
      last4: "-key",
      updatedAt: 1,
    });
    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBe(
      "personal-key",
    );
    expect(mockReadAppSecret).toHaveBeenCalledTimes(1);
  });

  it("returns null when no scoped Builder row has the key", async () => {
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);
    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBeNull();
  });

  it("does not trace Builder credential scope resolution by default", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      mockGetRequestUserEmail.mockReturnValue("member@b.com");
      mockGetRequestOrgId.mockReturnValue("builder_io");
      mockReadAppSecret.mockResolvedValueOnce(null).mockResolvedValueOnce({
        value: "org-key",
        last4: "-key",
        updatedAt: 1,
      });

      expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBe(
        "org-key",
      );
      expect(log).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  });

  it("checks solo workspace scope when caller has no active org", async () => {
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockReadAppSecret.mockResolvedValueOnce(null).mockResolvedValueOnce({
      value: "solo-workspace-key",
      last4: "-key",
      updatedAt: 1,
    });
    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBe(
      "solo-workspace-key",
    );
    expect(mockReadAppSecret.mock.calls.map((c) => c[0])).toEqual([
      {
        key: "BUILDER_PRIVATE_KEY",
        scope: "user",
        scopeId: "a@b.com",
      },
      {
        key: "BUILDER_PRIVATE_KEY",
        scope: "workspace",
        scopeId: "solo:a@b.com",
      },
    ]);
  });

  it("reports the effective credential source", async () => {
    process.env.BUILDER_PRIVATE_KEY = "deploy-key";
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockImplementation(async ({ key, scope }) =>
      scope === "org" &&
      (key === "BUILDER_PRIVATE_KEY" || key === "BUILDER_PUBLIC_KEY")
        ? { value: `${scope}-${key}`, last4: "-key", updatedAt: 1 }
        : null,
    );
    expect(await resolveBuilderCredentialSource()).toBe("org");
  });

  it("reports workspace as the credential source for legacy shared Builder rows", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockImplementation(async ({ key, scope }) =>
      scope === "workspace" &&
      (key === "BUILDER_PRIVATE_KEY" || key === "BUILDER_PUBLIC_KEY")
        ? { value: `${scope}-${key}`, last4: "-key", updatedAt: 1 }
        : null,
    );
    expect(await resolveBuilderCredentialSource()).toBe("workspace");
  });

  it("reports env as the credential source when scoped credentials are missing", async () => {
    process.env.BUILDER_PRIVATE_KEY = "deploy-key";
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);
    expect(await resolveBuilderCredentialSource()).toBe("env");
  });

  it("does not report env as the credential source for signed-in production shared-database users", async () => {
    process.env.NODE_ENV = "production";
    process.env.BUILDER_PRIVATE_KEY = "deploy-key";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveBuilderCredentialSource()).toBeNull();
  });

  it("resolves Builder credentials from one complete scope instead of mixing partial user rows with org rows", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockImplementation(async ({ key, scope }) => {
      if (scope === "user" && key === "BUILDER_PRIVATE_KEY") {
        return { value: "stale-user-private", last4: "vate", updatedAt: 1 };
      }
      if (scope === "org" && key === "BUILDER_PRIVATE_KEY") {
        return { value: "org-private", last4: "vate", updatedAt: 2 };
      }
      if (scope === "org" && key === "BUILDER_PUBLIC_KEY") {
        return { value: "org-public", last4: "blic", updatedAt: 2 };
      }
      if (scope === "org" && key === "BUILDER_ORG_NAME") {
        return { value: "Builder.io", last4: ".io", updatedAt: 2 };
      }
      return null;
    });

    await expect(resolveBuilderCredentials()).resolves.toEqual({
      privateKey: "org-private",
      publicKey: "org-public",
      userId: null,
      orgName: "Builder.io",
      orgKind: null,
      subscription: null,
      subscriptionLevel: null,
      subscriptionName: null,
      isEnterprise: null,
      isFreeAccount: null,
    });
    expect(mockReadAppSecrets).toHaveBeenCalledTimes(2);
    expect(
      mockReadAppSecrets.mock.calls.map(([request]) => request.scope),
    ).toEqual(["user", "org"]);
    await expect(resolveBuilderCredentialSource()).resolves.toBe("org");
  });

  it("only reports a complete Builder connection when private and public keys resolve together", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockImplementation(async ({ key }) =>
      key === "BUILDER_PRIVATE_KEY"
        ? { value: "private-only", last4: "only", updatedAt: 1 }
        : null,
    );

    await expect(resolveHasCompleteBuilderConnection()).resolves.toBe(false);

    mockReadAppSecret.mockImplementation(async ({ key, scope }) =>
      scope === "org" &&
      (key === "BUILDER_PRIVATE_KEY" || key === "BUILDER_PUBLIC_KEY")
        ? { value: `${scope}-${key}`, last4: "-key", updatedAt: 1 }
        : null,
    );

    await expect(resolveHasCompleteBuilderConnection()).resolves.toBe(true);
  });

  it("reports an OAuth-only Builder connection as complete", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue(null);
    mockHasBuilderOAuthSession.mockResolvedValue(true);
    mockGetBuilderOAuthSession.mockResolvedValue({
      accessToken: "oauth-access-token",
      scopes: ["builder:ai:invoke"],
      scope: "user",
    });

    await expect(resolveHasCompleteBuilderConnection()).resolves.toBe(true);
    expect(mockGetBuilderOAuthSession).toHaveBeenCalledWith(
      "member@b.com",
      "builder_io",
      "builder:ai:invoke",
    );
  });

  it("does not report an unusable OAuth grant as a complete Builder connection", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockImplementation(async ({ key }) =>
      key === "BUILDER_PRIVATE_KEY" || key === "BUILDER_PUBLIC_KEY"
        ? { value: `user-${key}`, last4: "-key", updatedAt: 1 }
        : null,
    );
    mockHasBuilderOAuthSession.mockResolvedValue(true);
    mockGetBuilderOAuthSession.mockResolvedValue(null);

    await expect(resolveHasCompleteBuilderConnection()).resolves.toBe(false);
  });
});

describe("Builder org fallback (transient org-context dropout)", () => {
  it("finds org-scoped credentials when getRequestOrgId() is null but resolveOrgIdForEmail resolves an org", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockResolveOrgIdForEmail.mockResolvedValue("builder_io");
    mockReadAppSecret.mockImplementation(async ({ key, scope, scopeId }) =>
      scope === "org" && scopeId === "builder_io"
        ? { value: `${scope}-${key}`, last4: "-key", updatedAt: 1 }
        : null,
    );

    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBe(
      "org-BUILDER_PRIVATE_KEY",
    );
    expect(mockResolveOrgIdForEmail).toHaveBeenCalledWith("member@b.com");
  });

  it("does not pick up org credentials for an explicit Personal selection (resolveOrgIdForEmail resolves null)", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockResolveOrgIdForEmail.mockResolvedValue(null);
    mockReadAppSecret.mockImplementation(async ({ scope }) =>
      scope === "org"
        ? { value: "should-not-be-used", last4: "used", updatedAt: 1 }
        : null,
    );

    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBeNull();
    const scopesQueried = mockReadAppSecret.mock.calls.map((c) => c[0].scope);
    expect(scopesQueried).not.toContain("org");
  });

  it("finds solo-workspace credentials even when an orgId is present but has no credentials", async () => {
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockImplementation(async ({ scope, scopeId }) =>
      scope === "workspace" && scopeId === "solo:a@b.com"
        ? { value: "solo-key", last4: "-key", updatedAt: 1 }
        : null,
    );

    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBe(
      "solo-key",
    );
    expect(mockReadAppSecret.mock.calls.map((c) => c[0])).toEqual([
      { key: "BUILDER_PRIVATE_KEY", scope: "user", scopeId: "a@b.com" },
      { key: "BUILDER_PRIVATE_KEY", scope: "org", scopeId: "builder_io" },
      {
        key: "BUILDER_PRIVATE_KEY",
        scope: "workspace",
        scopeId: "builder_io",
      },
      {
        key: "BUILDER_PRIVATE_KEY",
        scope: "workspace",
        scopeId: "solo:a@b.com",
      },
    ]);
  });
});

describe("resolveBuilderCredentialsDetailed", () => {
  it("does not expose an env pair when saved credential lookup fails", async () => {
    process.env.BUILDER_PRIVATE_KEY = "deploy-key";
    process.env.BUILDER_PUBLIC_KEY = "deploy-space";
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    const error = new Error("connection terminated unexpectedly");
    mockReadAppSecrets.mockRejectedValue(error);

    await expect(resolveBuilderCredentialsDetailed()).resolves.toMatchObject({
      privateKey: null,
      publicKey: null,
      source: null,
      lookupFailed: true,
      cause: error,
    });
  });

  it("sets lookupFailed=true when the secrets store read throws a db error", async () => {
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockReadAppSecrets.mockRejectedValue(
      new Error("connection terminated unexpectedly"),
    );

    const result = await resolveBuilderCredentialsDetailed();
    expect(result.lookupFailed).toBe(true);
    expect(result.privateKey).toBeNull();
    expect(result.source).toBeNull();
  });

  it("preserves an undecryptable required pair as a failed Builder lookup", async () => {
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    const error = new AppSecretDecryptionError();
    mockReadAppSecrets.mockRejectedValue(error);

    const result = await resolveBuilderCredentialsDetailed();

    expect(result).toMatchObject({
      lookupFailed: true,
      privateKey: null,
      publicKey: null,
      source: null,
    });
    expect(result.cause).toBe(error);
    expect(mockReadAppSecrets).toHaveBeenCalledTimes(2);
  });

  it("keeps a usable Builder pair when optional metadata is unreadable", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecrets.mockImplementation(
      async ({ keys, scope, scopeId }: any) => {
        if (keys.length > 2) {
          throw new AppSecretDecryptionError({ scope, scopeId });
        }
        if (keys.length === 2) {
          return scope === "org" && scopeId === "builder_io"
            ? new Map([
                ["BUILDER_PRIVATE_KEY", { value: "org-private-key" }],
                ["BUILDER_PUBLIC_KEY", { value: "org-public-key" }],
              ])
            : new Map();
        }
        if (
          scope === "org" &&
          scopeId === "builder_io" &&
          keys[0] === "BUILDER_USER_ID"
        ) {
          throw new AppSecretDecryptionError({ scope, scopeId });
        }
        return new Map();
      },
    );

    const result = await resolveBuilderCredentialsDetailed();

    expect(result).toMatchObject({
      source: "org",
      privateKey: "org-private-key",
      publicKey: "org-public-key",
      userId: null,
      lookupFailed: false,
      optionalMetadataLookupFailure: "unreadable",
    });

    await expect(resolveBuilderCredentials()).resolves.toMatchObject({
      privateKey: "org-private-key",
      optionalMetadataLookupFailure: "unreadable",
    });
  });

  it("preserves transient optional metadata read failures", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    const transient = new Error("temporary metadata store failure");
    mockReadAppSecrets.mockImplementation(
      async ({ keys, scope, scopeId }: any) => {
        if (keys.length > 2) {
          throw new AppSecretDecryptionError({ scope, scopeId });
        }
        if (keys.length === 2) {
          return scope === "org" && scopeId === "builder_io"
            ? new Map([
                ["BUILDER_PRIVATE_KEY", { value: "org-private-key" }],
                ["BUILDER_PUBLIC_KEY", { value: "org-public-key" }],
              ])
            : new Map();
        }
        if (
          scope === "org" &&
          scopeId === "builder_io" &&
          keys[0] === "BUILDER_USER_ID"
        ) {
          throw transient;
        }
        return new Map();
      },
    );

    const result = await resolveBuilderCredentialsDetailed();

    expect(result).toMatchObject({ lookupFailed: true, source: null });
    expect(result.cause).toBe(transient);
    await expect(resolveBuilderCredentials()).resolves.toMatchObject({
      lookupFailed: true,
    });
  });

  it("sets lookupFailed=false when the row is simply absent", async () => {
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockReadAppSecrets.mockResolvedValue(new Map());

    const result = await resolveBuilderCredentialsDetailed();
    expect(result.lookupFailed).toBe(false);
    expect(result.privateKey).toBeNull();
    expect(result.source).toBeNull();
  });

  it("reports source=org and lookupFailed=false for a healthy org-scoped connection", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockImplementation(async ({ key, scope }) =>
      scope === "org" &&
      (key === "BUILDER_PRIVATE_KEY" || key === "BUILDER_PUBLIC_KEY")
        ? { value: `${scope}-${key}`, last4: "-key", updatedAt: 1 }
        : null,
    );

    const result = await resolveBuilderCredentialsDetailed();
    expect(result.source).toBe("org");
    expect(result.lookupFailed).toBe(false);
  });

  it("uses the scoped storage org for a personal Builder upload request", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockGetRequestBuilderStorageCredentialOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockImplementation(async ({ key, scope, scopeId }) =>
      scope === "org" &&
      scopeId === "builder_io" &&
      (key === "BUILDER_PRIVATE_KEY" || key === "BUILDER_PUBLIC_KEY")
        ? { value: `${scope}-${key}`, last4: "-key", updatedAt: 1 }
        : null,
    );

    const result = await resolveBuilderCredentialsDetailed();

    expect(result).toMatchObject({
      source: "org",
      privateKey: "org-BUILDER_PRIVATE_KEY",
      publicKey: "org-BUILDER_PUBLIC_KEY",
      lookupFailed: false,
    });
    expect(mockResolveOrgIdForEmail).not.toHaveBeenCalled();
    expect(mockReadAppSecret).toHaveBeenCalledWith(
      expect.objectContaining({ scope: "org", scopeId: "builder_io" }),
    );
  });

  it("uses only the selected storage org for single and paired Builder keys", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockGetRequestBuilderStorageCredentialOrgId.mockReturnValue("storage-org");
    const secrets = new Map([
      ["user:member@b.com:BUILDER_PRIVATE_KEY", "bpk-personal"],
      ["user:member@b.com:BUILDER_PUBLIC_KEY", "pub-personal"],
      ["workspace:solo:member@b.com:BUILDER_PRIVATE_KEY", "bpk-solo"],
      ["org:other-org:BUILDER_PRIVATE_KEY", "bpk-other-org"],
      ["org:storage-org:BUILDER_PRIVATE_KEY", "bpk-storage-org"],
      ["org:storage-org:BUILDER_PUBLIC_KEY", "pub-storage-org"],
    ]);
    mockReadAppSecret.mockImplementation(async ({ key, scope, scopeId }) => {
      const value = secrets.get(`${scope}:${scopeId}:${key}`);
      return value ? { value, last4: "-key", updatedAt: 1 } : null;
    });

    await expect(resolveBuilderCredential("BUILDER_PRIVATE_KEY")).resolves.toBe(
      "bpk-storage-org",
    );
    await expect(resolveBuilderCredentialsDetailed()).resolves.toMatchObject({
      source: "org",
      privateKey: "bpk-storage-org",
      publicKey: "pub-storage-org",
      lookupFailed: false,
    });
    const requestedScopes = mockReadAppSecret.mock.calls.map(
      ([query]) => `${query.scope}:${query.scopeId}`,
    );
    expect(new Set(requestedScopes)).toEqual(new Set(["org:storage-org"]));
  });

  it("uses the selected org's workspace Builder keys when its org keys are absent", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockGetRequestBuilderStorageCredentialOrgId.mockReturnValue("storage-org");
    mockReadAppSecret.mockImplementation(async ({ key, scope, scopeId }) =>
      scope === "workspace" &&
      scopeId === "storage-org" &&
      (key === "BUILDER_PRIVATE_KEY" || key === "BUILDER_PUBLIC_KEY")
        ? { value: `workspace-${key}`, last4: "-key", updatedAt: 1 }
        : null,
    );

    await expect(resolveBuilderCredential("BUILDER_PRIVATE_KEY")).resolves.toBe(
      "workspace-BUILDER_PRIVATE_KEY",
    );
    await expect(resolveBuilderCredentialsDetailed()).resolves.toMatchObject({
      source: "workspace",
      privateKey: "workspace-BUILDER_PRIVATE_KEY",
      publicKey: "workspace-BUILDER_PUBLIC_KEY",
    });
    expect(
      new Set(mockReadAppSecret.mock.calls.map(([query]) => query.scopeId)),
    ).toEqual(new Set(["storage-org"]));
  });

  it("fails closed when a selected or explicit personal storage scope has no org keys", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockReadAppSecret.mockImplementation(async ({ key, scope, scopeId }) => {
      const unselectedScope =
        (scope === "user" && scopeId === "member@b.com") ||
        (scope === "workspace" && scopeId === "solo:member@b.com") ||
        (scope === "org" && scopeId === "other-org");
      if (
        unselectedScope &&
        (key === "BUILDER_PRIVATE_KEY" || key === "BUILDER_PUBLIC_KEY")
      ) {
        return {
          value:
            key === "BUILDER_PRIVATE_KEY" ? "bpk-unselected" : "pub-unselected",
          last4: "-key",
          updatedAt: 1,
        };
      }
      return null;
    });
    process.env.BUILDER_PRIVATE_KEY = "bpk-deploy";

    mockGetRequestBuilderStorageCredentialOrgId.mockReturnValue("selected-org");
    await expect(resolveBuilderCredential("BUILDER_PRIVATE_KEY")).resolves.toBe(
      null,
    );
    await expect(resolveBuilderCredentialsDetailed()).resolves.toMatchObject({
      privateKey: null,
      publicKey: null,
      source: null,
      lookupFailed: false,
    });
    expect(
      new Set(mockReadAppSecret.mock.calls.map(([query]) => query.scopeId)),
    ).toEqual(new Set(["selected-org"]));

    mockReadAppSecret.mockClear();
    mockGetRequestBuilderStorageCredentialOrgId.mockReturnValue(null);
    await expect(resolveBuilderCredential("BUILDER_PRIVATE_KEY")).resolves.toBe(
      null,
    );
    await expect(resolveBuilderCredentialsDetailed()).resolves.toMatchObject({
      privateKey: null,
      publicKey: null,
      source: null,
      lookupFailed: false,
    });
    expect(mockReadAppSecret).not.toHaveBeenCalled();
  });

  it("does not infer an org when the storage scope explicitly has no selection", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockGetRequestBuilderStorageCredentialOrgId.mockReturnValue(null);
    mockResolveOrgIdForEmail.mockResolvedValue("builder_io");

    await resolveBuilderCredentialsDetailed();

    expect(mockResolveOrgIdForEmail).not.toHaveBeenCalled();
    expect(mockReadAppSecret).not.toHaveBeenCalledWith(
      expect.objectContaining({ scope: "org" }),
    );
  });

  it("skips a user-scoped credential the gateway already rejected and falls through to a working org-scoped one", async () => {
    // Root-cause regression: once a Builder credential is marked bad, every
    // subsequent resolution must skip it instead of resending it forever.
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockImplementation(async ({ key, scope }) => {
      if (
        scope === "user" &&
        (key === "BUILDER_PRIVATE_KEY" || key === "BUILDER_PUBLIC_KEY")
      ) {
        return { value: `user-${key}`, last4: "-key", updatedAt: 1 };
      }
      if (
        scope === "org" &&
        (key === "BUILDER_PRIVATE_KEY" || key === "BUILDER_PUBLIC_KEY")
      ) {
        return { value: `org-${key}`, last4: "-key", updatedAt: 1 };
      }
      return null;
    });
    const rejectedFingerprint = builderCredentialFingerprint(
      "user-BUILDER_PRIVATE_KEY",
      "user-BUILDER_PUBLIC_KEY",
    );
    mockGetSetting.mockImplementation(async (settingKey: string) =>
      settingKey === `builder-auth-failure:${rejectedFingerprint}`
        ? {
            message: "Invalid key",
            status: 401,
            code: "unauthorized",
            at: Date.now(),
          }
        : null,
    );

    const result = await resolveBuilderCredentialsDetailed();
    expect(result.source).toBe("org");
    expect(result.privateKey).toBe("org-BUILDER_PRIVATE_KEY");
  });

  it("does not use a solo row when the org membership lookup fails", async () => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockResolveOrgIdForEmail.mockRejectedValue(new Error("membership timeout"));
    mockReadAppSecrets.mockImplementation(async ({ scopeId }) =>
      scopeId === "solo:member@b.com"
        ? new Map([
            ["BUILDER_PRIVATE_KEY", { value: "solo-private-key" }],
            ["BUILDER_PUBLIC_KEY", { value: "solo-public-key" }],
          ])
        : new Map(),
    );

    const result = await resolveBuilderCredentialsDetailed();
    expect(result).toMatchObject({
      privateKey: null,
      publicKey: null,
      lookupFailed: true,
    });
  });
});

describe("resolveBuilderCredentials (original shape)", () => {
  it("still returns only the original fields, without source or lookupFailed", async () => {
    mockGetRequestUserEmail.mockReturnValue(undefined);
    const result = await resolveBuilderCredentials();
    expect(Object.keys(result).sort()).toEqual(
      [
        "isEnterprise",
        "isFreeAccount",
        "orgKind",
        "orgName",
        "privateKey",
        "publicKey",
        "subscription",
        "subscriptionLevel",
        "subscriptionName",
        "userId",
      ].sort(),
    );
    expect(result).not.toHaveProperty("source");
    expect(result).not.toHaveProperty("lookupFailed");
  });

  it("still returns null fields when nothing resolves (behavior unchanged)", async () => {
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockReadAppSecret.mockResolvedValue(null);

    await expect(resolveBuilderCredentials()).resolves.toEqual({
      privateKey: null,
      publicKey: null,
      userId: null,
      orgName: null,
      orgKind: null,
      subscription: null,
      subscriptionLevel: null,
      subscriptionName: null,
      isEnterprise: null,
      isFreeAccount: null,
    });
  });
});

describe("resolveSecret (generic)", () => {
  it("falls back to org scope for arbitrary keys (e.g. OPENAI_API_KEY)", async () => {
    mockGetRequestUserEmail.mockReturnValue("teammate@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValueOnce(null).mockResolvedValueOnce({
      value: "sk-...shared",
      last4: "ared",
      updatedAt: 1,
    });
    expect(await resolveSecret("OPENAI_API_KEY")).toBe("sk-...shared");
  });

  it("falls back to workspace scope for registered shared secrets", async () => {
    mockGetRequestUserEmail.mockReturnValue("teammate@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        value: "workspace-secret",
        last4: "cret",
        updatedAt: 1,
      });
    expect(await resolveSecret("GOOGLE_CLIENT_SECRET")).toBe(
      "workspace-secret",
    );
    expect(mockReadAppSecret.mock.calls.map((c) => c[0].scope)).toEqual([
      "user",
      "org",
      "workspace",
    ]);
  });

  it("does not trace Builder secret resolution by default", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      mockGetRequestUserEmail.mockReturnValue("teammate@b.com");
      mockGetRequestOrgId.mockReturnValue("builder_io");
      mockReadAppSecret.mockResolvedValueOnce(null).mockResolvedValueOnce({
        value: "builder-private-key",
        last4: "-key",
        updatedAt: 1,
      });

      expect(await resolveSecret("BUILDER_PRIVATE_KEY")).toBe(
        "builder-private-key",
      );
      expect(log).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  });

  it("traces secret resolution when AGENT_NATIVE_DEBUG_CREDENTIAL_RESOLVE is enabled", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      process.env.AGENT_NATIVE_DEBUG_CREDENTIAL_RESOLVE = "1";
      mockGetRequestUserEmail.mockReturnValue("teammate@b.com");
      mockGetRequestOrgId.mockReturnValue("builder_io");
      mockReadAppSecret.mockResolvedValueOnce(null).mockResolvedValueOnce({
        value: "shared-key",
        last4: "-key",
        updatedAt: 1,
      });

      expect(await resolveSecret("OPENAI_API_KEY")).toBe("shared-key");
      expect(log).toHaveBeenCalledWith(
        "[resolve-secret] key=OPENAI_API_KEY email=teammate@b.com orgId=builder_io scope=org hit=true",
      );
    } finally {
      delete process.env.AGENT_NATIVE_DEBUG_CREDENTIAL_RESOLVE;
      log.mockRestore();
    }
  });

  it("checks solo workspace scope when an authenticated user has no org", async () => {
    mockGetRequestUserEmail.mockReturnValue("solo@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockReadAppSecret.mockResolvedValueOnce(null).mockResolvedValueOnce({
      value: "solo-workspace-secret",
      last4: "cret",
      updatedAt: 1,
    });
    expect(await resolveSecret("GOOGLE_CLIENT_SECRET")).toBe(
      "solo-workspace-secret",
    );
    expect(mockReadAppSecret.mock.calls.map((c) => c[0])).toEqual([
      {
        key: "GOOGLE_CLIENT_SECRET",
        scope: "user",
        scopeId: "solo@b.com",
      },
      {
        key: "GOOGLE_CLIENT_SECRET",
        scope: "workspace",
        scopeId: "solo:solo@b.com",
      },
    ]);
  });

  it("falls back to the designated Dispatch vault organization", async () => {
    process.env.AGENT_VAULT_ORG_ID = "dispatch-vault";
    mockGetRequestUserEmail.mockReturnValue("builder@b.com");
    mockGetRequestOrgId.mockReturnValue("app-org");
    mockReadAppSecret.mockImplementation(async ({ scope, scopeId }) =>
      scope === "org" && scopeId === "dispatch-vault"
        ? { value: "workspace-vault-secret", last4: "cret", updatedAt: 1 }
        : null,
    );

    expect(await resolveSecret("HUBSPOT_MCP_CLIENT_SECRET")).toBe(
      "workspace-vault-secret",
    );
    expect(
      mockReadAppSecret.mock.calls.some(
        ([call]) => call.scope === "org" && call.scopeId === "dispatch-vault",
      ),
    ).toBe(true);
  });

  it("does not bypass manual vault grants through the designated fallback", async () => {
    process.env.AGENT_VAULT_ORG_ID = "dispatch-vault";
    mockGetRequestUserEmail.mockReturnValue("builder@b.com");
    mockGetRequestOrgId.mockReturnValue("app-org");
    mockGetSetting.mockImplementation(async (key: string) =>
      key === "o:dispatch-vault:dispatch-vault-access-settings"
        ? { mode: "manual" }
        : null,
    );
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveSecret("HUBSPOT_MCP_CLIENT_SECRET")).toBeNull();
    expect(
      mockReadAppSecret.mock.calls.some(
        ([call]) => call.scopeId === "dispatch-vault",
      ),
    ).toBe(false);
  });

  it("uses an active app grant for a manual vault in another organization", async () => {
    process.env.AGENT_VAULT_ORG_ID = "dispatch-vault";
    process.env.AGENT_NATIVE_WORKSPACE_APP_ID = "factory";
    mockGetRequestUserEmail.mockReturnValue("builder@b.com");
    mockGetRequestOrgId.mockReturnValue("app-org");
    mockGetSetting.mockImplementation(async (key: string) =>
      key === "o:dispatch-vault:dispatch-vault-access-settings"
        ? { mode: "manual" }
        : null,
    );
    mockGetDbExec.mockReturnValue({
      execute: vi.fn().mockResolvedValue({ rows: [{ 1: 1 }] }),
    });
    mockReadAppSecret.mockImplementation(async ({ scope, scopeId }) =>
      scope === "org" && scopeId === "dispatch-vault"
        ? { value: "granted-secret", last4: "cret", updatedAt: 1 }
        : null,
    );

    await expect(resolveSecret("HUBSPOT_MCP_CLIENT_SECRET")).resolves.toBe(
      "granted-secret",
    );
    const [query] = vi.mocked(mockGetDbExec().execute).mock.calls[0] as [
      { sql: string; args: string[] },
    ];
    expect(query.args).toEqual([
      "dispatch-vault",
      "factory",
      "HUBSPOT_MCP_CLIENT_SECRET",
    ]);
    // The grant names its key itself, so no other table is read for it.
    expect(query.sql).toMatch(/credential_key = \?/);
    expect(query.sql).not.toMatch(/JOIN/i);
  });

  it("recovers the org-scoped row when request org context is transiently missing", async () => {
    mockGetRequestUserEmail.mockReturnValue("tim@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockResolveOrgIdForEmail.mockResolvedValue("builder_io");
    mockReadAppSecret.mockResolvedValueOnce(null).mockResolvedValueOnce({
      value: "https://academy.example.test",
      last4: "test",
      updatedAt: 1,
    });

    expect(await resolveSecret("ACADEMY_CONVEX_SITE_URL")).toBe(
      "https://academy.example.test",
    );
    expect(mockReadAppSecret.mock.calls.map((c) => c[0])).toEqual([
      { key: "ACADEMY_CONVEX_SITE_URL", scope: "user", scopeId: "tim@b.com" },
      { key: "ACADEMY_CONVEX_SITE_URL", scope: "org", scopeId: "builder_io" },
      {
        key: "ACADEMY_CONVEX_SITE_URL",
        scope: "workspace",
        scopeId: "builder_io",
      },
    ]);
  });

  it("reads the store on every call rather than caching the first resolution", async () => {
    mockGetRequestUserEmail.mockReturnValue("tim@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockResolvedValue({
      value: "https://academy.example.test",
      last4: "test",
      updatedAt: 1,
    });

    await resolveSecret("ACADEMY_CONVEX_SITE_URL");
    const callsAfterFirst = mockReadAppSecret.mock.calls.length;
    await resolveSecret("ACADEMY_CONVEX_SITE_URL");

    expect(mockReadAppSecret.mock.calls.length).toBe(callsAfterFirst * 2);
  });

  it("uses app-provided Google OAuth client env in a signed-in production shared-database request", async () => {
    process.env.NODE_ENV = "production";
    process.env.GOOGLE_CLIENT_ID = "deploy-client-id";
    process.env.GOOGLE_CLIENT_SECRET = "deploy-secret";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockReadAppSecret.mockResolvedValue(null);
    expect(await resolveSecret("GOOGLE_CLIENT_ID")).toBe("deploy-client-id");
    expect(await resolveSecret("GOOGLE_CLIENT_SECRET")).toBe("deploy-secret");
    expect(canUseDeployCredentialFallbackForRequest("GOOGLE_CLIENT_ID")).toBe(
      true,
    );
    expect(
      canUseDeployCredentialFallbackForRequest("GOOGLE_CLIENT_SECRET"),
    ).toBe(true);
  });

  describe("Slack signing secret for a hosted integration owner", () => {
    beforeEach(() => {
      process.env.NODE_ENV = "production";
      process.env.AGENT_NATIVE_WORKSPACE = "1";
      mockIsLocalDatabase.mockReturnValue(false);
      mockGetRequestUserEmail.mockReturnValue("owner@example.test");
      mockGetRequestOrgId.mockReturnValue("test-org");
      mockGetRequestContext.mockReturnValue({ isIntegrationCaller: true });
    });

    it("resolves the app signing secret from deploy configuration after scoped misses", async () => {
      process.env.SLACK_SIGNING_SECRET = "fake-deploy-signing-secret";

      await expect(
        resolveSecretDetailed("SLACK_SIGNING_SECRET"),
      ).resolves.toMatchObject({
        value: "fake-deploy-signing-secret",
        source: "env",
        lookupFailed: false,
      });
    });

    it.each(["user", "org"])(
      "preserves the %s signing secret ahead of deploy configuration",
      async (scope) => {
        process.env.SLACK_SIGNING_SECRET = "fake-deploy-signing-secret";
        mockReadAppSecret.mockImplementation(async (query) =>
          query.scope === scope
            ? { value: "fake-scoped-signing-secret" }
            : null,
        );

        await expect(
          resolveSecretDetailed("SLACK_SIGNING_SECRET"),
        ).resolves.toMatchObject({
          value: "fake-scoped-signing-secret",
          source: scope,
        });
      },
    );

    it("does not let synthetic traffic inherit the deployed signing secret", async () => {
      process.env.SLACK_SIGNING_SECRET = "fake-deploy-signing-secret";
      mockGetRequestContext.mockReturnValue({
        isIntegrationCaller: true,
        isSyntheticTraffic: true,
      });

      await expect(resolveSecret("SLACK_SIGNING_SECRET")).resolves.toBeNull();
    });

    it("keeps absence and unrelated identity-bearing deployment credentials blocked", async () => {
      process.env.GITHUB_TOKEN = "fake-deploy-github-token";

      await expect(resolveSecret("SLACK_SIGNING_SECRET")).resolves.toBeNull();
      await expect(resolveSecret("GITHUB_TOKEN")).resolves.toBeNull();
    });

    it.each([undefined, "fake-deploy-signing-secret"])(
      "reports an unreadable store with deploy secret %s",
      async (deploySecret) => {
        if (deploySecret) process.env.SLACK_SIGNING_SECRET = deploySecret;
        const cause = new Error("db query timed out after 12000ms");
        mockReadAppSecret.mockRejectedValue(cause);

        await expect(
          resolveSecretDetailed("SLACK_SIGNING_SECRET"),
        ).resolves.toEqual({ value: null, lookupFailed: true, cause });
        await expect(
          resolveSecret("SLACK_SIGNING_SECRET"),
        ).rejects.toBeInstanceOf(CredentialStoreUnavailableError);
      },
    );

    it("does not bypass an unreadable org signing secret after a user-scope miss", async () => {
      process.env.SLACK_SIGNING_SECRET = "fake-deploy-signing-secret";
      const cause = new Error("db query timed out after 12000ms");
      mockReadAppSecret.mockImplementation(async ({ scope }) => {
        if (scope === "org") throw cause;
        return null;
      });

      await expect(
        resolveSecretDetailed("SLACK_SIGNING_SECRET"),
      ).resolves.toEqual({ value: null, lookupFailed: true, cause });
      await expect(
        resolveSecret("SLACK_SIGNING_SECRET"),
      ).rejects.toBeInstanceOf(CredentialStoreUnavailableError);
    });
  });

  const MESSAGING_BOT_KEYS = [
    ["TELEGRAM_BOT_TOKEN", "telegram"],
    ["TELEGRAM_WEBHOOK_SECRET", "telegram"],
    ["WHATSAPP_ACCESS_TOKEN", "whatsapp"],
    ["WHATSAPP_PHONE_NUMBER_ID", "whatsapp"],
    ["WHATSAPP_VERIFY_TOKEN", "whatsapp"],
    ["WHATSAPP_APP_SECRET", "whatsapp"],
    ["MICROSOFT_TEAMS_APP_ID", "microsoft-teams"],
    ["MICROSOFT_TEAMS_APP_PASSWORD", "microsoft-teams"],
    ["MICROSOFT_TEAMS_APP_TENANT_ID", "microsoft-teams"],
    ["MICROSOFT_TEAMS_ALLOWED_TENANT_IDS", "microsoft-teams"],
  ] as const;

  function deployBotKey(key: string) {
    process.env.NODE_ENV = "production";
    process.env[key] = `fake-deploy-${key}`;
    mockIsLocalDatabase.mockReturnValue(false);
    mockReadAppSecret.mockResolvedValue(null);
  }

  function integrationOwnedBy(
    platform: string,
    owner: string | null,
    ownerOrgId: string | null,
  ) {
    mockGetIntegrationConfig.mockImplementation(async (requested: string) =>
      requested === platform
        ? {
            platform,
            configKey: "default",
            configData: { enabled: true, ownerOrgId },
            owner,
            updatedAt: 1,
          }
        : null,
    );
  }

  it.each(MESSAGING_BOT_KEYS)(
    "uses the deployed %s to answer a message the %s bot received, whoever the run acts for",
    async (key, platform) => {
      deployBotKey(key);
      integrationOwnedBy(platform, "owner@a.example", "org-a");
      mockGetRequestUserEmail.mockReturnValue(`integration@${platform}`);
      mockGetRequestContext.mockReturnValue({
        isIntegrationCaller: true,
        integrationReplyPlatform: platform,
      });
      expect(await resolveSecret(key)).toBe(`fake-deploy-${key}`);

      mockGetRequestUserEmail.mockReturnValue("linked-member@b.example");
      mockGetRequestOrgId.mockReturnValue("org-b");
      expect(await resolveSecret(key)).toBe(`fake-deploy-${key}`);
    },
  );

  it.each(MESSAGING_BOT_KEYS)(
    "uses the deployed %s for a member of the organization that owns the %s integration",
    async (key, platform) => {
      deployBotKey(key);
      integrationOwnedBy(platform, "owner@a.example", "org-a");
      mockGetRequestUserEmail.mockReturnValue("member@a.example");
      mockGetRequestOrgId.mockReturnValue("org-a");
      mockIsOrgMember.mockResolvedValue(true);

      expect(await resolveSecret(key)).toBe(`fake-deploy-${key}`);
      expect(mockIsOrgMember).toHaveBeenCalledWith("org-a", "member@a.example");
    },
  );

  it.each(MESSAGING_BOT_KEYS)(
    "does not give the deployed %s to another organization on the deployment",
    async (key, platform) => {
      deployBotKey(key);
      integrationOwnedBy(platform, "owner@a.example", "org-a");
      mockGetRequestUserEmail.mockReturnValue("admin@b.example");
      mockGetRequestOrgId.mockReturnValue("org-b");

      expect(await resolveSecret(key)).toBeNull();
    },
  );

  it("does not treat a Slack service principal or a former member as a bot owner", async () => {
    deployBotKey("TELEGRAM_BOT_TOKEN");
    integrationOwnedBy("telegram", "owner@a.example", "org-a");
    mockGetRequestOrgId.mockReturnValue("org-a");
    mockGetRequestUserEmail.mockReturnValue("integration@slack");
    mockGetRequestContext.mockReturnValue({
      isIntegrationCaller: true,
      integrationReplyPlatform: "slack",
      integration: {
        principalType: "service",
        incoming: { platform: "slack" },
      },
    });
    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();

    mockGetRequestContext.mockReturnValue({});
    mockGetRequestUserEmail.mockReturnValue("former@a.example");
    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();
    mockIsOrgMember.mockRejectedValue(new Error("membership unavailable"));
    await expect(resolveSecret("TELEGRAM_BOT_TOKEN")).rejects.toThrow();
  });

  it("uses the deployed Telegram token for the owner of a personal Telegram integration only", async () => {
    deployBotKey("TELEGRAM_BOT_TOKEN");
    integrationOwnedBy("telegram", " Owner@Example.test ", null);
    mockGetRequestUserEmail.mockReturnValue(" OWNER@example.test ");

    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBe(
      "fake-deploy-TELEGRAM_BOT_TOKEN",
    );

    mockGetRequestUserEmail.mockReturnValue("someone@b.example");
    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();
  });

  it("does not give the deployed Telegram token when the saved integration has no owner", async () => {
    deployBotKey("TELEGRAM_BOT_TOKEN");
    integrationOwnedBy("telegram", null, null);
    mockGetRequestUserEmail.mockReturnValue("admin@b.example");

    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();
  });

  it("does not give the deployed Telegram token to a signed-in user before the integration has an owner", async () => {
    deployBotKey("TELEGRAM_BOT_TOKEN");
    mockGetRequestUserEmail.mockReturnValue("admin@b.example");
    mockGetRequestOrgId.mockReturnValue("org-b");

    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();
    expect(mockGetIntegrationConfig).toHaveBeenCalledWith("telegram");
  });

  it("keeps the deployed bot credentials from signed-in requests in a hosted workspace", async () => {
    deployBotKey("TELEGRAM_BOT_TOKEN");
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    integrationOwnedBy("telegram", "owner@a.example", "org-a");
    mockGetRequestUserEmail.mockReturnValue("member@a.example");
    mockGetRequestOrgId.mockReturnValue("org-a");

    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();

    mockGetRequestUserEmail.mockReturnValue("integration@telegram");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockGetRequestContext.mockReturnValue({
      isIntegrationCaller: true,
      integrationReplyPlatform: "telegram",
    });
    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();
  });

  it("reports which platforms have a bot set by environment variables, except in a hosted workspace", () => {
    for (const [key] of MESSAGING_BOT_KEYS) delete process.env[key];
    deployBotKey("TELEGRAM_BOT_TOKEN");

    expect(hasDeploymentMessagingBotCredentials("telegram")).toBe(true);
    expect(hasDeploymentMessagingBotCredentials("whatsapp")).toBe(false);
    expect(hasDeploymentMessagingBotCredentials("slack")).toBe(false);

    process.env.AGENT_NATIVE_WORKSPACE = "1";
    expect(hasDeploymentMessagingBotCredentials("telegram")).toBe(false);
  });

  it("treats only a run of the same platform as the bot", async () => {
    deployBotKey("TELEGRAM_BOT_TOKEN");
    integrationOwnedBy("telegram", "owner@a.example", "org-a");
    mockGetRequestUserEmail.mockReturnValue("integration@telegram");
    mockGetRequestOrgId.mockReturnValue("org-b");
    mockGetRequestContext.mockReturnValue({});
    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();

    mockGetRequestContext.mockReturnValue({
      isIntegrationCaller: true,
      integrationReplyPlatform: "whatsapp",
    });
    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();
  });

  it("does not give the deployed bot token to another organization's integration run that is not answering the bot", async () => {
    deployBotKey("TELEGRAM_BOT_TOKEN");
    integrationOwnedBy("telegram", "owner@a.example", "org-a");
    mockGetRequestUserEmail.mockReturnValue("member@b.example");
    mockGetRequestOrgId.mockReturnValue("org-b");

    mockGetRequestContext.mockReturnValue({ isIntegrationCaller: true });
    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();

    mockGetRequestContext.mockReturnValue({
      isIntegrationCaller: true,
      integration: {
        taskId: "job:daily:1",
        incoming: { platform: "telegram" },
      },
    });
    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();

    mockGetRequestContext.mockReturnValue({
      integrationReplyPlatform: "telegram",
    });
    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();
  });

  it("keeps synthetic and anonymous runs away from the deployed bot credentials", async () => {
    deployBotKey("TELEGRAM_BOT_TOKEN");
    integrationOwnedBy("telegram", "owner@a.example", "org-a");
    mockGetRequestUserEmail.mockReturnValue("member@a.example");
    mockGetRequestOrgId.mockReturnValue("org-a");

    mockGetRequestContext.mockReturnValue({ isSyntheticTraffic: true });
    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();

    mockGetRequestContext.mockReturnValue({ agentRunAnonymous: true });
    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();
  });

  it("looks up the integration owner only for deployed bot credentials", async () => {
    process.env.NODE_ENV = "production";
    process.env.GITHUB_TOKEN = "fake-deploy-github-token";
    mockIsLocalDatabase.mockReturnValue(false);
    mockReadAppSecret.mockResolvedValue(null);
    mockGetRequestUserEmail.mockReturnValue("member@a.example");
    mockGetRequestOrgId.mockReturnValue("org-a");

    expect(await resolveSecret("GITHUB_TOKEN")).toBeNull();
    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBeNull();
    expect(mockGetIntegrationConfig).not.toHaveBeenCalled();
  });

  it("fails the lookup instead of using the deployed bot token when the integration owner cannot be read", async () => {
    deployBotKey("TELEGRAM_BOT_TOKEN");
    mockGetRequestUserEmail.mockReturnValue("member@a.example");
    mockGetRequestOrgId.mockReturnValue("org-a");
    mockGetIntegrationConfig.mockRejectedValue(
      new Error("database unavailable"),
    );

    await expect(resolveSecret("TELEGRAM_BOT_TOKEN")).rejects.toThrow();
  });

  it("keeps a saved Telegram bot token ahead of the deployed one", async () => {
    process.env.NODE_ENV = "production";
    process.env.TELEGRAM_BOT_TOKEN = "fake-deploy-telegram-token";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue("test-org");
    mockReadAppSecret.mockImplementation(async (query) =>
      query.scope === "org" ? { value: "fake-saved-telegram-token" } : null,
    );

    expect(await resolveSecret("TELEGRAM_BOT_TOKEN")).toBe(
      "fake-saved-telegram-token",
    );
  });

  it("uses app-provided meeting-recorder OAuth client env in a signed-in production shared-database request", async () => {
    process.env.NODE_ENV = "production";
    process.env.ZOOM_CLIENT_ID = "recorder-deploy-client-id";
    process.env.ZOOM_CLIENT_SECRET = "recorder-deploy-secret";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockReadAppSecret.mockResolvedValue(null);

    // The connect flow asks for these two through resolveSecret; without them in
    // the app-provided deploy list a hosted workspace answers "not configured"
    // even though the pair is set on the deployment.
    expect(await resolveSecret("ZOOM_CLIENT_ID")).toBe(
      "recorder-deploy-client-id",
    );
    expect(await resolveSecret("ZOOM_CLIENT_SECRET")).toBe(
      "recorder-deploy-secret",
    );
    expect(canUseDeployCredentialFallbackForRequest("ZOOM_CLIENT_ID")).toBe(
      true,
    );
    expect(canUseDeployCredentialFallbackForRequest("ZOOM_CLIENT_SECRET")).toBe(
      true,
    );
  });

  it("uses app-provided Notion OAuth client env in a signed-in production shared-database request", async () => {
    process.env.NODE_ENV = "production";
    process.env.NOTION_CLIENT_ID = "notion-deploy-client-id";
    process.env.NOTION_CLIENT_SECRET = "notion-deploy-secret";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveSecret("NOTION_CLIENT_ID")).toBe(
      "notion-deploy-client-id",
    );
    expect(await resolveSecret("NOTION_CLIENT_SECRET")).toBe(
      "notion-deploy-secret",
    );
    expect(canUseDeployCredentialFallbackForRequest("NOTION_CLIENT_ID")).toBe(
      true,
    );
    expect(
      canUseDeployCredentialFallbackForRequest("NOTION_CLIENT_SECRET"),
    ).toBe(true);
  });

  it("uses app-provided GitHub integration OAuth client env in a signed-in production shared-database request", async () => {
    process.env.NODE_ENV = "production";
    process.env.GITHUB_INTEGRATION_CLIENT_ID = "github-deploy-client-id";
    process.env.GITHUB_INTEGRATION_CLIENT_SECRET = "github-deploy-secret";
    process.env.GITHUB_CLIENT_ID = "github-sign-in-client-id";
    process.env.GITHUB_CLIENT_SECRET = "github-sign-in-secret";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveSecret("GITHUB_INTEGRATION_CLIENT_ID")).toBe(
      "github-deploy-client-id",
    );
    expect(await resolveSecret("GITHUB_INTEGRATION_CLIENT_SECRET")).toBe(
      "github-deploy-secret",
    );
    expect(await resolveSecret("GITHUB_CLIENT_ID")).toBeNull();
    expect(await resolveSecret("GITHUB_CLIENT_SECRET")).toBeNull();
  });

  it("blocks deploy-level provider keys for signed-in hosted workspace users on a shared database", async () => {
    process.env.NODE_ENV = "production";
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    process.env.AGENT_ENGINE = "builder";
    process.env.BUILDER_PRIVATE_KEY = "deploy-key";
    process.env.BUILDER_PUBLIC_KEY = "space-id";
    process.env.OPENAI_API_KEY = "openai-deploy-key";
    process.env.GITHUB_TOKEN = "github-deploy-token";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockReadAppSecret.mockResolvedValue(null);

    expect(await resolveSecret("OPENAI_API_KEY")).toBeNull();
    expect(await resolveSecret("BUILDER_PRIVATE_KEY")).toBeNull();
    expect(await resolveSecret("GITHUB_TOKEN")).toBeNull();
  });

  it("uses process.env for authenticated requests on local/single-tenant databases", async () => {
    process.env.NODE_ENV = "production";
    process.env.OPENAI_API_KEY = "deploy-key";
    mockIsLocalDatabase.mockReturnValue(true);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockReadAppSecret.mockResolvedValue(null);
    expect(await resolveSecret("OPENAI_API_KEY")).toBe("deploy-key");
  });

  it("uses process.env outside an authenticated request (CLI / unauth)", async () => {
    process.env.SOME_KEY = "v";
    mockGetRequestUserEmail.mockReturnValue(undefined);
    expect(await resolveSecret("SOME_KEY")).toBe("v");
    delete process.env.SOME_KEY;
  });
});

describe("resolveSecretPair", () => {
  it("uses a complete pair from the highest-precedence scope", async () => {
    mockGetRequestUserEmail.mockReturnValue("user@b.com");
    mockReadAppSecrets.mockImplementation(async ({ scope }: any) =>
      scope === "user"
        ? new Map([
            ["GOOGLE_CLIENT_ID", { value: "user-client" }],
            ["GOOGLE_CLIENT_SECRET", { value: "user-secret" }],
          ])
        : new Map(),
    );

    await expect(
      resolveSecretPair(["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]),
    ).resolves.toEqual(["user-client", "user-secret"]);
  });

  it("skips a stale personal pair for shared OAuth clients", async () => {
    mockGetRequestUserEmail.mockReturnValue("user@b.com");
    mockGetRequestOrgId.mockReturnValue("org-1");
    mockReadAppSecrets.mockImplementation(
      async ({ scope, scopeId }: { scope: string; scopeId: string }) => {
        if (scope === "user") {
          return new Map([
            ["GOOGLE_CLIENT_ID", { value: "stale-user-client" }],
            ["GOOGLE_CLIENT_SECRET", { value: "stale-user-secret" }],
          ]);
        }
        if (scope === "workspace" && scopeId !== "solo:user@b.com") {
          return new Map([
            ["GOOGLE_CLIENT_ID", { value: "workspace-client" }],
            ["GOOGLE_CLIENT_SECRET", { value: "workspace-secret" }],
          ]);
        }
        return new Map();
      },
    );

    await expect(
      resolveSecretPair(["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"], {
        allowUserScope: false,
        preferWorkspaceScope: true,
      }),
    ).resolves.toEqual(["workspace-client", "workspace-secret"]);
    expect(
      mockReadAppSecrets.mock.calls.map(([args]) => args.scope),
    ).not.toContain("user");
  });

  it("prefers workspace credentials over a stale org pair", async () => {
    mockGetRequestUserEmail.mockReturnValue("user@b.com");
    mockGetRequestOrgId.mockReturnValue("org-1");
    mockReadAppSecrets.mockImplementation(
      async ({ scope }: { scope: string }) => {
        if (scope === "org") {
          return new Map([
            ["GOOGLE_CLIENT_ID", { value: "stale-org-client" }],
            ["GOOGLE_CLIENT_SECRET", { value: "stale-org-secret" }],
          ]);
        }
        if (scope === "workspace") {
          return new Map([
            ["GOOGLE_CLIENT_ID", { value: "workspace-client" }],
            ["GOOGLE_CLIENT_SECRET", { value: "workspace-secret" }],
          ]);
        }
        return new Map();
      },
    );

    await expect(
      resolveSecretPair(["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"], {
        allowUserScope: false,
        preferWorkspaceScope: true,
      }),
    ).resolves.toEqual(["workspace-client", "workspace-secret"]);
  });

  it("prefers workspace credentials across managed OAuth aliases", async () => {
    mockGetRequestUserEmail.mockReturnValue("user@b.com");
    mockGetRequestOrgId.mockReturnValue("org-1");
    mockReadAppSecrets.mockImplementation(
      async ({ scope, keys }: { scope: string; keys: string[] }) => {
        if (scope === "org" && keys[0] === "HUBSPOT_MCP_CLIENT_ID") {
          return new Map([
            ["HUBSPOT_MCP_CLIENT_ID", { value: "stale-org-client" }],
            ["HUBSPOT_MCP_CLIENT_SECRET", { value: "stale-org-secret" }],
          ]);
        }
        if (
          scope === "workspace" &&
          keys[0] === "HUBSPOT_INTEGRATION_CLIENT_ID"
        ) {
          return new Map([
            ["HUBSPOT_INTEGRATION_CLIENT_ID", { value: "workspace-client" }],
            [
              "HUBSPOT_INTEGRATION_CLIENT_SECRET",
              { value: "workspace-secret" },
            ],
          ]);
        }
        return new Map();
      },
    );

    await expect(
      resolveSecretPairs(
        [
          ["HUBSPOT_MCP_CLIENT_ID", "HUBSPOT_MCP_CLIENT_SECRET"],
          [
            "HUBSPOT_INTEGRATION_CLIENT_ID",
            "HUBSPOT_INTEGRATION_CLIENT_SECRET",
          ],
        ],
        { allowUserScope: false, preferWorkspaceScope: true },
      ),
    ).resolves.toEqual(["workspace-client", "workspace-secret"]);
    expect(
      mockReadAppSecrets.mock.calls.map(([args]) => [args.scope, args.keys[0]]),
    ).toEqual([
      ["workspace", "HUBSPOT_MCP_CLIENT_ID"],
      ["workspace", "HUBSPOT_INTEGRATION_CLIENT_ID"],
    ]);
  });

  it("prefers workspace credentials over a stale designated-vault org pair", async () => {
    process.env.AGENT_VAULT_ORG_ID = "dispatch-vault";
    mockGetRequestUserEmail.mockReturnValue("user@b.com");
    mockGetRequestOrgId.mockReturnValue("app-org");
    mockReadAppSecrets.mockImplementation(
      async ({ scope, scopeId }: { scope: string; scopeId: string }) => {
        if (scopeId === "dispatch-vault" && scope === "org") {
          return new Map([
            ["GOOGLE_CLIENT_ID", { value: "stale-org-client" }],
            ["GOOGLE_CLIENT_SECRET", { value: "stale-org-secret" }],
          ]);
        }
        if (scopeId === "dispatch-vault" && scope === "workspace") {
          return new Map([
            ["GOOGLE_CLIENT_ID", { value: "workspace-client" }],
            ["GOOGLE_CLIENT_SECRET", { value: "workspace-secret" }],
          ]);
        }
        return new Map();
      },
    );

    await expect(
      resolveSecretPairs([["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]], {
        allowUserScope: false,
        preferWorkspaceScope: true,
      }),
    ).resolves.toEqual(["workspace-client", "workspace-secret"]);
    expect(
      mockReadAppSecrets.mock.calls
        .filter(([args]) => args.scopeId === "dispatch-vault")
        .map(([args]) => args.scope),
    ).toEqual(["workspace"]);
  });

  it("skips a stale solo workspace pair for shared OAuth clients", async () => {
    mockGetRequestUserEmail.mockReturnValue("user@b.com");
    mockReadAppSecrets.mockImplementation(
      async ({ scope, scopeId }: { scope: string; scopeId: string }) =>
        scope === "workspace" && scopeId === "solo:user@b.com"
          ? new Map([
              ["GOOGLE_CLIENT_ID", { value: "stale-solo-client" }],
              ["GOOGLE_CLIENT_SECRET", { value: "stale-solo-secret" }],
            ])
          : new Map(),
    );

    await expect(
      resolveSecretPair(["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"], {
        allowUserScope: false,
      }),
    ).resolves.toBeNull();
    expect(
      mockReadAppSecrets.mock.calls.map(([args]) => args.scopeId),
    ).not.toContain("solo:user@b.com");
  });

  it("falls back to a complete environment pair instead of mixing sources", async () => {
    mockGetRequestUserEmail.mockReturnValue("user@b.com");
    process.env.GOOGLE_CLIENT_ID = "environment-client";
    process.env.GOOGLE_CLIENT_SECRET = "environment-secret";
    mockReadAppSecrets.mockImplementation(async ({ scope }: any) =>
      scope === "user"
        ? new Map([["GOOGLE_CLIENT_ID", { value: "scoped-client" }]])
        : new Map(),
    );

    await expect(
      resolveSecretPair(["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]),
    ).resolves.toEqual(["environment-client", "environment-secret"]);
  });

  it("rejects an incomplete mixed-source pair", async () => {
    mockGetRequestUserEmail.mockReturnValue("user@b.com");
    process.env.GOOGLE_CLIENT_SECRET = "environment-secret";
    mockReadAppSecrets.mockImplementation(async ({ scope }: any) =>
      scope === "user"
        ? new Map([["GOOGLE_CLIENT_ID", { value: "scoped-client" }]])
        : new Map(),
    );

    await expect(
      resolveSecretPair(["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]),
    ).resolves.toBeNull();
  });
});

describe("pre-org solo workspace fallback (generic secrets)", () => {
  beforeEach(() => {
    mockGetRequestUserEmail.mockReturnValue("owner@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
  });

  it("finds a pre-org solo workspace row when the org has none", async () => {
    mockReadAppSecret.mockImplementation(async ({ scope, scopeId }) =>
      scope === "workspace" && scopeId === "solo:owner@b.com"
        ? { value: "pre-org-secret", last4: "cret", updatedAt: 1 }
        : null,
    );

    await expect(
      resolveSecretDetailed("GOOGLE_CLIENT_SECRET"),
    ).resolves.toMatchObject({
      value: "pre-org-secret",
      lookupFailed: false,
    });
    expect(mockReadAppSecret.mock.calls.map((c) => c[0])).toEqual([
      { key: "GOOGLE_CLIENT_SECRET", scope: "user", scopeId: "owner@b.com" },
      { key: "GOOGLE_CLIENT_SECRET", scope: "org", scopeId: "builder_io" },
      {
        key: "GOOGLE_CLIENT_SECRET",
        scope: "workspace",
        scopeId: "builder_io",
      },
      {
        key: "GOOGLE_CLIENT_SECRET",
        scope: "workspace",
        scopeId: "solo:owner@b.com",
      },
    ]);
    expect(await resolveSecret("GOOGLE_CLIENT_SECRET")).toBe("pre-org-secret");
  });

  it("prefers the current org-scoped row over a stale pre-org solo row", async () => {
    mockReadAppSecret.mockImplementation(async ({ scope, scopeId }) => {
      if (scope === "org" && scopeId === "builder_io") {
        return { value: "current-org-secret", last4: "cret", updatedAt: 2 };
      }
      if (scope === "workspace" && scopeId === "solo:owner@b.com") {
        return { value: "stale-pre-org-secret", last4: "cret", updatedAt: 1 };
      }
      return null;
    });

    expect(await resolveSecret("GOOGLE_CLIENT_SECRET")).toBe(
      "current-org-secret",
    );
    expect(mockReadAppSecret.mock.calls.map((c) => c[0].scopeId)).not.toContain(
      "solo:owner@b.com",
    );
  });

  it("prefers the org's workspace row over a stale pre-org solo row", async () => {
    mockReadAppSecret.mockImplementation(async ({ scope, scopeId }) => {
      if (scope === "workspace" && scopeId === "builder_io") {
        return { value: "org-workspace-secret", last4: "cret", updatedAt: 2 };
      }
      if (scope === "workspace" && scopeId === "solo:owner@b.com") {
        return { value: "stale-pre-org-secret", last4: "cret", updatedAt: 1 };
      }
      return null;
    });

    expect(await resolveSecret("GOOGLE_CLIENT_SECRET")).toBe(
      "org-workspace-secret",
    );
  });

  it("still reports a failed org-scoped read as retryable instead of answering from the solo row", async () => {
    mockReadAppSecret.mockImplementation(async ({ scope, scopeId }) => {
      if (scope === "org") throw new Error("db query timed out after 12000ms");
      if (scope === "workspace" && scopeId === "solo:owner@b.com") {
        return { value: "stale-pre-org-secret", last4: "cret", updatedAt: 1 };
      }
      return null;
    });

    await expect(
      resolveSecretDetailed("GOOGLE_CLIENT_SECRET"),
    ).resolves.toMatchObject({ value: null, lookupFailed: true });
    await expect(resolveSecret("GOOGLE_CLIENT_SECRET")).rejects.toBeInstanceOf(
      CredentialStoreUnavailableError,
    );
  });

  it("does not answer from the solo row when org membership lookup fails", async () => {
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockResolveOrgIdForEmail.mockRejectedValue(
      Object.assign(new Error("membership query timed out"), { code: "57014" }),
    );
    mockReadAppSecret.mockImplementation(async ({ scope, scopeId }) =>
      scope === "workspace" && scopeId === "solo:owner@b.com"
        ? { value: "stale-pre-org-secret", last4: "cret", updatedAt: 1 }
        : null,
    );

    await expect(
      resolveSecretDetailed("GOOGLE_CLIENT_SECRET"),
    ).resolves.toMatchObject({ value: null, lookupFailed: true });
    expect(
      mockReadAppSecret.mock.calls.map((call) => call[0].scopeId),
    ).not.toContain("solo:owner@b.com");
  });
});

describe("unreadable credential store is not 'not configured'", () => {
  beforeEach(() => {
    mockGetRequestUserEmail.mockReturnValue("tim@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockResolveOrgIdForEmail.mockResolvedValue(null);
  });

  it("throws a retryable error when the secrets read fails and nothing else answers", async () => {
    mockReadAppSecret.mockRejectedValue(
      new Error("db query timed out after 12000ms"),
    );

    await expect(resolveSecret("OPENAI_API_KEY")).rejects.toBeInstanceOf(
      CredentialStoreUnavailableError,
    );
    const detailed = await resolveSecretDetailed("OPENAI_API_KEY");
    expect(detailed).toMatchObject({ value: null, lookupFailed: true });
  });

  it("throws when the org lookup fails, because org-scoped rows were never searched", async () => {
    mockResolveOrgIdForEmail.mockRejectedValue(
      Object.assign(new Error("db query timed out"), { code: "57014" }),
    );
    mockReadAppSecret.mockResolvedValue(null);

    await expect(resolveSecret("OPENAI_API_KEY")).rejects.toBeInstanceOf(
      CredentialStoreUnavailableError,
    );
  });

  it("fails every resolver on an org lookup failure instead of answering with the caller's own credential", async () => {
    const membershipTimeout = Object.assign(
      new Error("membership query timed out"),
      { code: "57014" },
    );
    mockResolveOrgIdForEmail.mockRejectedValue(membershipTimeout);
    mockReadAppSecret.mockImplementation(async ({ scope, key }) =>
      scope === "user"
        ? { value: `personal-${key}`, last4: "onal", updatedAt: 1 }
        : null,
    );

    await expect(resolveSecretDetailed("SVC_TOKEN")).resolves.toMatchObject({
      value: null,
      lookupFailed: true,
    });
    await expect(resolveSecret("SVC_TOKEN")).rejects.toBeInstanceOf(
      CredentialStoreUnavailableError,
    );
    await expect(
      resolveSecretPair(["SVC_ID", "SVC_SECRET"]),
    ).rejects.toBeInstanceOf(CredentialStoreUnavailableError);

    // The Builder resolvers read the personal-key policy first; let that read
    // answer so the failure under test is the resolver's own org lookup.
    mockResolveOrgIdForEmail.mockResolvedValueOnce(null);
    await expect(resolveBuilderCredentialsDetailed()).resolves.toMatchObject({
      privateKey: null,
      lookupFailed: true,
    });
    mockResolveOrgIdForEmail.mockResolvedValueOnce(null);
    await expect(
      resolveBuilderCredential("BUILDER_PRIVATE_KEY"),
    ).rejects.toBeInstanceOf(CredentialStoreUnavailableError);
  });

  it("still returns null (definitively absent) when the store answers with no row", async () => {
    mockReadAppSecret.mockResolvedValue(null);
    expect(await resolveSecret("OPENAI_API_KEY")).toBeNull();
    expect(await resolveSecretDetailed("OPENAI_API_KEY")).toMatchObject({
      value: null,
      lookupFailed: false,
    });
  });

  it("prefers a working env fallback over throwing", async () => {
    process.env.OPENAI_API_KEY = "deploy-key";
    mockIsLocalDatabase.mockReturnValue(true);
    mockReadAppSecret.mockRejectedValue(new Error("db query timed out"));
    try {
      expect(await resolveSecret("OPENAI_API_KEY")).toBe("deploy-key");
      await expect(
        resolveSecretDetailed("OPENAI_API_KEY"),
      ).resolves.toMatchObject({ value: "deploy-key", lookupFailed: true });
    } finally {
      delete process.env.OPENAI_API_KEY;
    }
  });

  it("does not use a trusted env fallback when a saved secret cannot be decrypted", async () => {
    process.env.OPENAI_API_KEY = "deploy-key";
    mockGetRequestOrgId.mockReturnValue("org-1");
    mockReadAppSecret.mockImplementation(
      async ({ scope, scopeId }: { scope: string; scopeId: string }) => {
        if (scope === "org" || (scope === "workspace" && scopeId === "org-1")) {
          throw new AppSecretDecryptionError({
            scope: scope as "org" | "workspace",
            scopeId,
          });
        }
        return null;
      },
    );

    await expect(
      resolveSecretDetailed("OPENAI_API_KEY"),
    ).resolves.toMatchObject({
      value: null,
      lookupFailed: true,
      cause: expect.any(AppSecretDecryptionError),
    });
    await expect(resolveSecret("OPENAI_API_KEY")).rejects.toBeInstanceOf(
      CredentialStoreLookupError,
    );
  });

  it("throws instead of reporting Builder as not connected", async () => {
    mockReadAppSecret.mockRejectedValue(new Error("db query timed out"));

    await expect(
      resolveBuilderCredential("BUILDER_PRIVATE_KEY"),
    ).rejects.toBeInstanceOf(CredentialStoreUnavailableError);
  });

  it("reports an undecryptable saved secret as a permanent failure instead of missing", () => {
    expect(() =>
      assertCredentialStoreReadable({
        lookupFailed: true,
        cause: new AppSecretDecryptionError(),
      }),
    ).toThrow(CredentialStoreLookupError);
  });

  it("uses a safe public message for permanent credential lookup failures", () => {
    let failure: unknown;
    try {
      assertCredentialStoreReadable({
        lookupFailed: true,
        cause: new AppSecretDecryptionError(),
      });
    } catch (error) {
      failure = error;
    }

    expect(failure).toMatchObject({
      publicMessage:
        "Could not read your saved connections. Reconnect the connection if the issue continues.",
      statusCode: 500,
      errorCode: "credential_store_lookup_failed",
      retryable: false,
    });
  });

  it.each([
    new CredentialStoreUnavailableError(new Error("fake provider outage")),
    new CredentialStoreLookupError(new Error("fake permanent lookup failure")),
  ])("preserves an already classified credential failure: $name", (failure) => {
    expect(() =>
      assertCredentialStoreReadable({ lookupFailed: true, cause: failure }),
    ).toThrow(failure);
    try {
      assertCredentialStoreReadable({ lookupFailed: true, cause: failure });
    } catch (error) {
      expect(error).toBe(failure);
    }
    expect(() =>
      assertCredentialStoreReadable({ lookupFailed: false, cause: failure }),
    ).not.toThrow();
  });

  it("does not report the retryable error as a missing-LLM-credential error", () => {
    expect(isLlmCredentialError(new CredentialStoreUnavailableError())).toBe(
      false,
    );
  });
});

describe("Builder gateway credential lane", () => {
  const hostedVisitor = () => {
    process.env.NODE_ENV = "production";
    mockIsLocalDatabase.mockReturnValue(false);
    mockGetRequestUserEmail.mockReturnValue("visitor@example.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockReadAppSecret.mockResolvedValue(null);
  };

  it("blocks the Builder-credits pair for a signed-in hosted user", () => {
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    mockGetRequestUserEmail.mockReturnValue("visitor@example.com");

    expect(
      canUseDeployCredentialFallbackForRequest("BUILDER_GATEWAY_TOKEN"),
    ).toBe(false);
    expect(
      canUseDeployCredentialFallbackForRequest("BUILDER_GATEWAY_SPACE_ID"),
    ).toBe(false);
    expect(
      canUseDeployCredentialFallbackForRequest("BUILDER_PRIVATE_KEY"),
    ).toBe(false);
  });

  it("keeps Builder credits deployment keys off production shared databases", () => {
    hostedVisitor();
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";

    expect(
      canUseDeployCredentialFallbackForRequest("BUILDER_GATEWAY_TOKEN"),
    ).toBe(false);
    expect(
      canUseDeployCredentialFallbackForRequest("BUILDER_GATEWAY_SPACE_ID"),
    ).toBe(false);
    expect(readDeployCredentialEnv("BUILDER_GATEWAY_TOKEN")).toBeUndefined();
    expect(readDeployCredentialEnv("BUILDER_GATEWAY_SPACE_ID")).toBeUndefined();
  });

  it("does not resolve the deploy pair for a hosted user without a connection", async () => {
    hostedVisitor();
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";

    await expect(
      resolveBuilderGatewayCredentialsDetailed(),
    ).resolves.toMatchObject({
      privateKey: null,
      publicKey: null,
      userId: null,
      lane: null,
    });
    expect(isBuilderGatewayDeployConfigured()).toBe(false);
  });

  it("keeps the deprecated resolveBuilderGatewayCredentials alias working", async () => {
    hostedVisitor();
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";

    await expect(resolveBuilderGatewayCredentials()).resolves.toMatchObject({
      privateKey: null,
      publicKey: null,
      userId: null,
    });
  });

  it("keeps the identity resolver off the gateway token", async () => {
    hostedVisitor();
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";

    await expect(resolveBuilderCredentials()).resolves.toMatchObject({
      privateKey: null,
      publicKey: null,
    });
    expect(await resolveBuilderCredential("BUILDER_PRIVATE_KEY")).toBeNull();
    expect(await resolveBuilderCredentialSource()).toBeNull();
  });

  it("lets a complete legacy pair in env outrank the deploy gateway pair", async () => {
    mockGetRequestUserEmail.mockReturnValue(undefined);
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";
    process.env.BUILDER_PRIVATE_KEY = "bpk-owner";
    process.env.BUILDER_PUBLIC_KEY = "space-owner";

    await expect(
      resolveBuilderGatewayCredentialsDetailed(),
    ).resolves.toMatchObject({
      privateKey: "bpk-owner",
      publicKey: "space-owner",
      lane: "identity",
    });
  });

  it("still uses the gateway pair when only half a legacy pair is set", async () => {
    mockGetRequestUserEmail.mockReturnValue(undefined);
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";
    process.env.BUILDER_PRIVATE_KEY = "bpk-owner";

    await expect(
      resolveBuilderGatewayCredentialsDetailed(),
    ).resolves.toMatchObject({ lane: "gateway-deploy" });
  });

  it("does not resolve a gateway token without its space id", async () => {
    hostedVisitor();
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";

    await expect(
      resolveBuilderGatewayCredentialsDetailed(),
    ).resolves.toMatchObject({
      privateKey: null,
      publicKey: null,
    });
    await expect(resolveBuilderGatewayAuth()).resolves.toBeNull();
  });

  it("lets a user's own connection outrank the deploy pair", async () => {
    hostedVisitor();
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";
    mockReadAppSecret.mockImplementation(async ({ key, scope }: any) => {
      if (scope !== "user") return null;
      if (key === "BUILDER_PRIVATE_KEY") return { key, value: "bpk-user" };
      if (key === "BUILDER_PUBLIC_KEY") return { key, value: "space-user" };
      return null;
    });

    await expect(
      resolveBuilderGatewayCredentialsDetailed(),
    ).resolves.toMatchObject({
      privateKey: "bpk-user",
      publicKey: "space-user",
      lane: "identity",
    });
  });

  it("skips a gateway token the gateway already rejected", async () => {
    process.env.NODE_ENV = "development";
    mockGetRequestUserEmail.mockReturnValue(undefined);
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";
    const fingerprint = providerCredentialFingerprint(
      "BUILDER_GATEWAY_TOKEN",
      "btk-site-token",
    );
    mockGetSetting.mockImplementation(async (key: string) =>
      key === `provider-auth-failure:${fingerprint}`
        ? {
            fingerprint,
            key: "BUILDER_GATEWAY_TOKEN",
            message: "Invalid or inactive personal access token",
            status: 403,
            at: Date.now(),
          }
        : null,
    );

    await expect(
      resolveBuilderGatewayCredentialsDetailed(),
    ).resolves.toMatchObject({
      privateKey: null,
      publicKey: null,
    });
  });

  it("sends the space id as the gateway auth space", async () => {
    hostedVisitor();
    process.env.NODE_ENV = "development";
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";

    await expect(resolveBuilderGatewayAuth()).resolves.toEqual({
      authorization: "Bearer btk-site-token",
      spaceId: "space-abc",
      userId: null,
    });
  });

  it("still authenticates a legacy single-key deployment", async () => {
    process.env.BUILDER_PRIVATE_KEY = "bpk-legacy";
    mockGetRequestUserEmail.mockReturnValue(undefined);

    await expect(resolveBuilderGatewayAuth()).resolves.toEqual({
      authorization: "Bearer bpk-legacy",
      spaceId: null,
      userId: null,
    });
  });

  it("uses the request owner's Builder OAuth token over any key lane", async () => {
    hostedVisitor();
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";
    mockGetRequestOrgId.mockReturnValue("org-1");
    mockHasBuilderOAuthSession.mockResolvedValue(true);
    mockGetBuilderOAuthSession.mockResolvedValue({
      accessToken: "oauth-access-token",
      scopes: ["builder:ai:invoke"],
      scope: "user",
    });

    await expect(resolveBuilderGatewayAuth()).resolves.toEqual({
      authorization: "Bearer oauth-access-token",
      spaceId: null,
      userId: null,
    });
    expect(mockHasBuilderOAuthSession).toHaveBeenCalledWith(
      "visitor@example.com",
      "org-1",
    );
    expect(mockGetBuilderOAuthSession).toHaveBeenCalledWith(
      "visitor@example.com",
      "org-1",
      "builder:ai:invoke",
    );
  });

  it("keeps the email-based org fallback when the request has no selected org", async () => {
    mockGetRequestUserEmail.mockReturnValue("owner@example.com");
    mockGetBuilderOAuthSession.mockResolvedValue({
      accessToken: "oauth-access-token",
      scopes: ["builder:ai:invoke"],
      scope: "org",
    });
    mockHasBuilderOAuthSession.mockResolvedValue(true);

    await expect(resolveBuilderGatewayAuth()).resolves.toMatchObject({
      authorization: "Bearer oauth-access-token",
    });
    expect(mockHasBuilderOAuthSession).toHaveBeenCalledWith(
      "owner@example.com",
      undefined,
    );
    expect(mockGetBuilderOAuthSession).toHaveBeenCalledWith(
      "owner@example.com",
      undefined,
      "builder:ai:invoke",
    );
  });

  it("reports transient OAuth credential lookup failures", async () => {
    mockGetRequestUserEmail.mockReturnValue("owner@example.com");
    mockHasBuilderOAuthSession.mockRejectedValue(
      new Error("store unavailable"),
    );

    await expect(resolveBuilderGatewayAuth()).rejects.toBeInstanceOf(
      BuilderCredentialLookupError,
    );
  });

  it("reports a credential-store outage behind deploy credentials as retryable", async () => {
    hostedVisitor();
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";
    mockReadAppSecrets.mockRejectedValue(
      new Error("connection terminated unexpectedly"),
    );

    await expect(resolveBuilderGatewayAuth()).rejects.toBeInstanceOf(
      BuilderCredentialLookupError,
    );
  });

  it("reports transient OAuth session reads while preserving revoked scopes as absent", async () => {
    mockGetRequestUserEmail.mockReturnValue("owner@example.com");
    mockHasBuilderOAuthSession.mockResolvedValue(true);
    mockGetBuilderOAuthSession.mockRejectedValueOnce(
      new Error("store unavailable"),
    );

    await expect(resolveBuilderGatewayAuth()).rejects.toBeInstanceOf(
      BuilderCredentialLookupError,
    );

    mockGetBuilderOAuthSession.mockRejectedValueOnce(
      new MockBuilderOAuthScopeError("builder:ai:invoke"),
    );
    await expect(resolveBuilderGatewayAuth()).resolves.toBeNull();
  });

  it("resolves an owner's org when Builder auth has no selected org", async () => {
    mockHasBuilderOAuthSession.mockResolvedValue(true);
    mockGetBuilderOAuthSession.mockResolvedValue({
      accessToken: "oauth-access-token",
      scopes: ["builder:ai:invoke"],
      scope: "org",
    });

    await expect(
      resolveBuilderGatewayAuth({
        userEmail: "owner@example.com",
        orgId: undefined,
      }),
    ).resolves.toMatchObject({
      authorization: "Bearer oauth-access-token",
      spaceId: null,
    });
    expect(mockHasBuilderOAuthSession).toHaveBeenCalledWith(
      "owner@example.com",
      undefined,
    );
    expect(mockGetBuilderOAuthSession).toHaveBeenCalledWith(
      "owner@example.com",
      undefined,
      "builder:ai:invoke",
    );
  });

  it("does not resolve another org for an explicitly Personal Builder lookup", async () => {
    hostedVisitor();
    mockGetRequestOrgId.mockReturnValue("collaborator-org");
    mockHasBuilderOAuthSession.mockResolvedValue(false);

    await resolveBuilderGatewayAuth({
      userEmail: "owner@example.com",
      orgId: null,
    });

    expect(mockHasBuilderOAuthSession).toHaveBeenCalledWith(
      "owner@example.com",
      null,
    );
    expect(mockResolveOrgIdForEmail).not.toHaveBeenCalled();
    expect(mockReadAppSecret).not.toHaveBeenCalledWith(
      expect.objectContaining({ scope: "org", scopeId: "collaborator-org" }),
    );
  });

  it("skips the OAuth lookup when the request has no owner email", async () => {
    process.env.BUILDER_PRIVATE_KEY = "bpk-legacy";
    mockGetRequestUserEmail.mockReturnValue(undefined);

    await expect(resolveBuilderGatewayAuth()).resolves.toEqual({
      authorization: "Bearer bpk-legacy",
      spaceId: null,
      userId: null,
    });
    expect(mockHasBuilderOAuthSession).not.toHaveBeenCalled();
  });

  it("reports not configured, rather than falling back, when OAuth custody exists but the session is unusable", async () => {
    hostedVisitor();
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";
    mockHasBuilderOAuthSession.mockResolvedValue(true);
    mockGetBuilderOAuthSession.mockRejectedValue(
      new MockBuilderOAuthScopeError("builder:ai:invoke"),
    );

    await expect(resolveBuilderGatewayAuth()).resolves.toBeNull();
  });

  it("reports not configured, rather than falling back, when OAuth custody exists but returns no session", async () => {
    hostedVisitor();
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";
    mockHasBuilderOAuthSession.mockResolvedValue(true);
    mockGetBuilderOAuthSession.mockResolvedValue(null);

    await expect(resolveBuilderGatewayAuth()).resolves.toBeNull();
  });

  it("fingerprints the gateway token when the deploy pair is rejected", async () => {
    hostedVisitor();
    process.env.NODE_ENV = "development";
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";

    await recordBuilderGatewayAuthFailure({
      status: 403,
      code: "http_403",
      message: "Invalid or inactive personal access token",
    });

    const fingerprint = providerCredentialFingerprint(
      "BUILDER_GATEWAY_TOKEN",
      "btk-site-token",
    );
    expect(mockPutSetting).toHaveBeenCalledWith(
      `provider-auth-failure:${fingerprint}`,
      expect.objectContaining({
        key: "BUILDER_GATEWAY_TOKEN",
        status: 403,
      }),
    );
    expect(builderCredentialFingerprint("btk-site-token", null)).toBeNull();
  });

  it("falls back to the legacy pair marker on the identity lane", async () => {
    process.env.BUILDER_PRIVATE_KEY = "bpk-legacy";
    process.env.BUILDER_PUBLIC_KEY = "space-legacy";
    mockGetRequestUserEmail.mockReturnValue(undefined);

    await recordBuilderGatewayAuthFailure({
      status: 401,
      code: "unauthorized",
    });

    const fingerprint = builderCredentialFingerprint(
      "bpk-legacy",
      "space-legacy",
    );
    expect(mockPutSetting).toHaveBeenCalledWith(
      `builder-auth-failure:${fingerprint}`,
      expect.objectContaining({ status: 401 }),
    );
  });

  it("clears both markers for an accepted pair", async () => {
    await clearBuilderGatewayAuthFailure({
      privateKey: "btk-site-token",
      publicKey: "space-abc",
    });

    expect(mockDeleteSetting).toHaveBeenCalledWith(
      `builder-auth-failure:${builderCredentialFingerprint(
        "btk-site-token",
        "space-abc",
      )}`,
    );
    expect(mockDeleteSetting).toHaveBeenCalledWith(
      `provider-auth-failure:${providerCredentialFingerprint(
        "BUILDER_GATEWAY_TOKEN",
        "btk-site-token",
      )}`,
    );
  });

  // A LEGACY env deployment now gets an x-builder-api-key it did not send
  // before. That is only safe because the token and the space id always come
  // from ONE scope, so the space id is the key's own ownerId: ai-services' bpk-
  // branch 403s "Private key does not match spaceId" for any other combination.
  it("pairs a legacy env deployment's key with its own space id", async () => {
    process.env.BUILDER_PRIVATE_KEY = "bpk-legacy";
    process.env.BUILDER_PUBLIC_KEY = "space-legacy";
    mockGetRequestUserEmail.mockReturnValue(undefined);

    await expect(resolveBuilderGatewayAuth()).resolves.toEqual({
      authorization: "Bearer bpk-legacy",
      spaceId: "space-legacy",
      userId: null,
    });
  });

  it("does not mix a user's private key with a deploy-level space id", async () => {
    process.env.BUILDER_PRIVATE_KEY = "bpk-deploy";
    process.env.BUILDER_PUBLIC_KEY = "space-deploy";
    mockGetRequestUserEmail.mockReturnValue("owner@example.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockReadAppSecret.mockImplementation(async ({ key, scope }: any) =>
      scope === "user" && key === "BUILDER_PRIVATE_KEY"
        ? { key, value: "bpk-user-only" }
        : null,
    );

    await expect(resolveBuilderGatewayAuth()).resolves.toEqual({
      authorization: "Bearer bpk-deploy",
      spaceId: "space-deploy",
      userId: null,
    });
  });

  it("does not report a hosted deploy Builder credential as usable", async () => {
    hostedVisitor();
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";

    await expect(resolveHasBuilderGatewayCredential()).resolves.toBe(false);
    await expect(resolveHasBuilderPrivateKey()).resolves.toBe(false);
  });

  it("reports no usable Builder credential when neither lane resolves", async () => {
    hostedVisitor();

    await expect(resolveHasBuilderGatewayCredential()).resolves.toBe(false);
  });

  it("rewrites a gateway-lane rejection for a visitor and leaves an owner's alone", () => {
    const ownerFacing = "Use Builder.io in Settings to enable this.";
    expect(gatewayLaneUnavailableMessage(ownerFacing)).toBe(ownerFacing);

    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    expect(gatewayLaneUnavailableMessage(ownerFacing)).toBe(
      GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
    );
  });

  // The dev-preview pod is injected with the SAME gateway token as the published
  // site, so a token-only test cannot tell the two apart — and the reader there
  // is the project owner in the Fusion editor, who needs the real reason.
  it("keeps owner-facing copy in the dev-preview runtime", () => {
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";
    process.env.FUSION_ENVIRONMENT = "preview";

    expect(isBuilderGatewayDeployConfigured()).toBe(false);
    expect(gatewayLaneUnavailableMessage("Add a provider key.")).toBe(
      "Add a provider key.",
    );
  });

  it("does not resolve the credits lane inside a workspace runtime", async () => {
    hostedVisitor();
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";

    await expect(
      resolveBuilderGatewayCredentialsDetailed(),
    ).resolves.toMatchObject({
      privateKey: null,
      publicKey: null,
      lane: null,
    });
  });

  it("resolves the credits pair Fusion injects into the preview for a signed-in user", async () => {
    hostedVisitor();
    process.env.FUSION_ENVIRONMENT = "cloud-v2";
    process.env.BUILDER_GATEWAY_TOKEN = "btk-preview-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";

    expect(
      canUseDeployCredentialFallbackForRequest("BUILDER_GATEWAY_TOKEN"),
    ).toBe(true);
    expect(
      canUseDeployCredentialFallbackForRequest("BUILDER_PRIVATE_KEY"),
    ).toBe(false);
    await expect(
      resolveBuilderGatewayCredentialsDetailed(),
    ).resolves.toMatchObject({
      privateKey: "btk-preview-token",
      publicKey: "space-abc",
      lane: "gateway-deploy",
    });
    await expect(resolveHasBuilderGatewayCredential()).resolves.toBe(true);
    expect(isBuilderGatewayDeployConfigured()).toBe(false);
  });

  it("does not resolve a gateway token without its space id where the pair is allowed", async () => {
    process.env.NODE_ENV = "development";
    mockGetRequestUserEmail.mockReturnValue(undefined);
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";

    await expect(
      resolveUsableBuilderGatewayDeployCredentials(),
    ).resolves.toBeNull();
  });
});

describe("Builder credits refusal reporting", () => {
  const refusingRuntime = () => {
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    mockGetRequestUserEmail.mockReturnValue("visitor@example.com");
  };

  beforeEach(() => {
    resetBuilderCreditsRefusedWarningForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reports a deployed pair the runtime refuses when chat is not eligible", () => {
    refusingRuntime();
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";

    expect(builderCreditsRefusalStatus(false)).toEqual({
      builderCreditsRefused: true,
    });
    expect(builderCreditsRefusalStatus(true)).toEqual({});
  });

  it.each([
    ["only the token", "btk-site-token", undefined],
    ["only the space id", undefined, "space-abc"],
    ["a blank token", "   ", "space-abc"],
    ["a blank space id", "btk-site-token", "   "],
  ])("reports nothing with %s deployed", (_label, token, spaceId) => {
    refusingRuntime();
    if (token !== undefined) process.env.BUILDER_GATEWAY_TOKEN = token;
    if (spaceId !== undefined) process.env.BUILDER_GATEWAY_SPACE_ID = spaceId;

    expect(builderCreditsRefusalStatus(false)).toEqual({});
  });

  it("reports nothing where the runtime allows the pair", () => {
    process.env.FUSION_ENVIRONMENT = "cloud-v2";
    process.env.BUILDER_GATEWAY_TOKEN = "btk-preview-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";

    expect(builderCreditsRefusalStatus(false)).toEqual({});
  });

  it("warns once per process naming both keys when the runtime refuses the pair", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    refusingRuntime();
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";

    await expect(
      resolveUsableBuilderGatewayDeployCredentials(),
    ).resolves.toBeNull();
    await expect(
      resolveUsableBuilderGatewayDeployCredentials(),
    ).resolves.toBeNull();

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(/BUILDER_GATEWAY_TOKEN.*BUILDER_GATEWAY_SPACE_ID/),
    );
  });

  it("does not warn when no pair is deployed", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    refusingRuntime();

    await expect(
      resolveUsableBuilderGatewayDeployCredentials(),
    ).resolves.toBeNull();

    expect(warn).not.toHaveBeenCalled();
  });
});

describe("resolveSecretDetailed source/scopeId reporting", () => {
  it("reports source 'user' and scopeId = email on a user-scope hit", async () => {
    mockGetRequestUserEmail.mockReturnValue("tim@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockReadAppSecret.mockImplementation(async ({ scope, scopeId }) =>
      scope === "user" && scopeId === "tim@b.com"
        ? { value: "user-secret", last4: "cret", updatedAt: 1 }
        : null,
    );

    await expect(
      resolveSecretDetailed("GOOGLE_CLIENT_SECRET"),
    ).resolves.toMatchObject({
      value: "user-secret",
      lookupFailed: false,
      source: "user",
      scopeId: "tim@b.com",
    });
  });

  it("reports source 'org' and scopeId = orgId on an org-scope hit", async () => {
    mockGetRequestUserEmail.mockReturnValue("tim@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockImplementation(async ({ scope, scopeId }) =>
      scope === "org" && scopeId === "builder_io"
        ? { value: "org-secret", last4: "cret", updatedAt: 1 }
        : null,
    );

    await expect(
      resolveSecretDetailed("GOOGLE_CLIENT_SECRET"),
    ).resolves.toMatchObject({
      value: "org-secret",
      lookupFailed: false,
      source: "org",
      scopeId: "builder_io",
    });
  });

  it("reports source 'workspace' and scopeId = orgId on a workspace-scope hit with an org", async () => {
    mockGetRequestUserEmail.mockReturnValue("tim@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockImplementation(async ({ scope, scopeId }) =>
      scope === "workspace" && scopeId === "builder_io"
        ? { value: "workspace-secret", last4: "cret", updatedAt: 1 }
        : null,
    );

    await expect(
      resolveSecretDetailed("GOOGLE_CLIENT_SECRET"),
    ).resolves.toMatchObject({
      value: "workspace-secret",
      lookupFailed: false,
      source: "workspace",
      scopeId: "builder_io",
    });
  });

  it("reports source 'workspace' and scopeId = solo:<email> on a solo workspace hit", async () => {
    mockGetRequestUserEmail.mockReturnValue("solo@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockReadAppSecret.mockImplementation(async ({ scope, scopeId }) =>
      scope === "workspace" && scopeId === "solo:solo@b.com"
        ? { value: "solo-workspace-secret", last4: "cret", updatedAt: 1 }
        : null,
    );

    await expect(
      resolveSecretDetailed("GOOGLE_CLIENT_SECRET"),
    ).resolves.toMatchObject({
      value: "solo-workspace-secret",
      lookupFailed: false,
      source: "workspace",
      scopeId: "solo:solo@b.com",
    });
  });

  it("reports source 'env' with no scopeId on an env fallback", async () => {
    process.env.NODE_ENV = "production";
    process.env.OPENAI_API_KEY = "deploy-key";
    mockIsLocalDatabase.mockReturnValue(true);
    mockGetRequestUserEmail.mockReturnValue("a@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockReadAppSecret.mockResolvedValue(null);

    const detailed = await resolveSecretDetailed("OPENAI_API_KEY");
    expect(detailed).toMatchObject({
      value: "deploy-key",
      lookupFailed: false,
      source: "env",
    });
    expect(detailed.scopeId).toBeUndefined();
  });

  it("reports no source on a definitive miss", async () => {
    mockGetRequestUserEmail.mockReturnValue("tim@b.com");
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockReadAppSecret.mockResolvedValue(null);

    const detailed = await resolveSecretDetailed("GOOGLE_CLIENT_SECRET");
    expect(detailed).toMatchObject({ value: null, lookupFailed: false });
    expect(detailed.source).toBeUndefined();
  });

  it("skipUserScope: true never reads the user scope and returns the org row", async () => {
    mockGetRequestUserEmail.mockReturnValue("tim@b.com");
    mockGetRequestOrgId.mockReturnValue("builder_io");
    mockReadAppSecret.mockImplementation(async ({ scope, scopeId }) =>
      scope === "org" && scopeId === "builder_io"
        ? { value: "org-secret", last4: "cret", updatedAt: 1 }
        : null,
    );

    await expect(
      resolveSecretDetailed("GOOGLE_CLIENT_SECRET", { skipUserScope: true }),
    ).resolves.toMatchObject({
      value: "org-secret",
      lookupFailed: false,
      source: "org",
      scopeId: "builder_io",
    });
    expect(
      mockReadAppSecret.mock.calls.some((call) => call[0].scope === "user"),
    ).toBe(false);
  });
});

describe("a request that must not read user-scope secrets", () => {
  it("answers from the workspace even when the caller saved their own copy", async () => {
    mockGetRequestContext.mockReturnValue({ skipUserScopeSecrets: true });
    mockGetRequestUserEmail.mockReturnValue("owner@b.com");
    mockGetRequestOrgId.mockReturnValue("org-owner");
    mockReadAppSecret.mockImplementation(async ({ scope, scopeId }) =>
      scope === "user"
        ? { value: "planted-secret", last4: "cret", updatedAt: 1 }
        : scope === "org" && scopeId === "org-owner"
          ? { value: "workspace-secret", last4: "cret", updatedAt: 1 }
          : null,
    );

    await expect(
      resolveSecretDetailed("SLACK_SIGNING_SECRET"),
    ).resolves.toMatchObject({ value: "workspace-secret", source: "org" });
    expect(
      mockReadAppSecret.mock.calls.some((call) => call[0].scope === "user"),
    ).toBe(false);
  });
  it("does not fall back to the caller's pre-org workspace copy", async () => {
    mockGetRequestContext.mockReturnValue({ skipUserScopeSecrets: true });
    mockGetRequestUserEmail.mockReturnValue("owner@b.com");
    mockGetRequestOrgId.mockReturnValue("org-owner");
    mockReadAppSecret.mockImplementation(async ({ scope, scopeId }) =>
      scope === "workspace" && scopeId === "solo:owner@b.com"
        ? { value: "solo-secret", last4: "cret", updatedAt: 1 }
        : null,
    );

    const resolved = await resolveSecretDetailed("SLACK_SIGNING_SECRET");

    expect(resolved.value).not.toBe("solo-secret");
    expect(
      mockReadAppSecret.mock.calls.some(
        (call) => call[0].scopeId === "solo:owner@b.com",
      ),
    ).toBe(false);
  });
});

describe("Restrict personal API keys", () => {
  const ORG = "org-restricted";
  const POLICY_SETTING = `o:${ORG}:restrict-personal-provider-keys`;

  function restrictOrg(role: string, restricted = true) {
    mockGetSetting.mockImplementation(async (key: string) =>
      key === POLICY_SETTING ? { restricted } : null,
    );
    mockGetDbExec.mockReturnValue({
      execute: vi.fn(async ({ sql }: { sql: string }) => ({
        rows: sql.includes("org_members") ? [{ role }] : [],
      })),
    });
  }

  function storeRows(rows: Record<string, string>) {
    mockReadAppSecret.mockImplementation(
      async ({ key, scope, scopeId }: any) => {
        const value = rows[`${scope}:${scopeId}:${key}`];
        return value ? { value, last4: value.slice(-4), updatedAt: 1 } : null;
      },
    );
  }

  beforeEach(() => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestOrgId.mockReturnValue(ORG);
  });

  it("uses the org key instead of a restricted member's personal key", async () => {
    restrictOrg("member");
    storeRows({
      "user:member@b.com:ANTHROPIC_API_KEY": "test-anthropic-personal",
      [`org:${ORG}:ANTHROPIC_API_KEY`]: "test-anthropic-org",
    });

    await expect(
      resolveSecretDetailed("ANTHROPIC_API_KEY"),
    ).resolves.toMatchObject({ value: "test-anthropic-org", source: "org" });
    expect(
      mockReadAppSecret.mock.calls.some((call) => call[0].scope === "user"),
    ).toBe(false);
    // Stored, not deleted: the restriction only skips the row.
    expect(mockDeleteAppSecret).not.toHaveBeenCalled();
  });

  it("finds nothing for a restricted member with only personal keys", async () => {
    restrictOrg("member");
    storeRows({
      "user:member@b.com:OPENAI_API_KEY": "sk-personal",
      "workspace:solo:member@b.com:OPENAI_API_KEY": "sk-solo",
    });

    await expect(
      resolveSecretDetailed("OPENAI_API_KEY"),
    ).resolves.toMatchObject({ value: null, lookupFailed: false });
    await expect(resolveSecret("OPENAI_API_KEY")).resolves.toBeNull();
  });

  it("keeps an owner's or admin's personal key as their fallback", async () => {
    for (const role of ["owner", "admin"]) {
      restrictOrg(role);
      storeRows({
        "user:member@b.com:ANTHROPIC_API_KEY": "test-anthropic-personal",
      });
      await expect(
        resolveSecretDetailed("ANTHROPIC_API_KEY"),
      ).resolves.toMatchObject({
        value: "test-anthropic-personal",
        source: "user",
      });
    }
  });

  it("uses the org secret for a caller who chose it when their personal row is unreadable", async () => {
    const personalError = new AppSecretDecryptionError({
      scope: "user",
      scopeId: "member@b.com",
    });
    restrictOrg("member", false);
    mockSharedChoices.add("ANTHROPIC_API_KEY");
    mockReadAppSecret.mockImplementation(
      async ({ scope }: { scope: string }) => {
        if (scope === "user") throw personalError;
        return scope === "org"
          ? { value: "test-anthropic-org", last4: "org", updatedAt: 1 }
          : null;
      },
    );

    await expect(
      resolveSecretDetailed("ANTHROPIC_API_KEY"),
    ).resolves.toMatchObject({
      value: "test-anthropic-org",
      source: "org",
      lookupFailed: false,
    });
  });

  it("marks a personal secret that answered because the org has none under that name", async () => {
    restrictOrg("member", false);
    mockSharedChoices.add("ANTHROPIC_API_KEY");
    mockReadAppSecret.mockImplementation(async ({ scope }: { scope: string }) =>
      scope === "user"
        ? { value: "test-anthropic-personal", last4: "pers", updatedAt: 1 }
        : null,
    );

    await expect(
      resolveSecretDetailed("ANTHROPIC_API_KEY"),
    ).resolves.toMatchObject({
      value: "test-anthropic-personal",
      source: "user",
      afterSharedChoice: true,
    });
  });

  it("reads an endpoint only from the scope that saved the key it serves", async () => {
    restrictOrg("member", false);
    mockSharedChoices.add("OPENAI_API_KEY");
    storeRows({
      "user:member@b.com:OPENAI_BASE_URL": "https://mine.example.test/v1",
    });
    await expect(
      resolveSecretDetailed("OPENAI_BASE_URL", {
        endpointForCredential: { scope: "org", scopeId: ORG },
      }),
    ).resolves.toMatchObject({ value: null });

    mockSharedChoices.clear();
    storeRows({
      [`org:${ORG}:OPENAI_BASE_URL`]: "https://org.example.test/v1",
    });
    await expect(
      resolveSecretDetailed("OPENAI_BASE_URL", {
        endpointForCredential: { scope: "user", scopeId: "member@b.com" },
      }),
    ).resolves.toMatchObject({ value: null });
    await expect(
      resolveSecretDetailed("OPENAI_BASE_URL", {
        endpointForCredential: { scope: "org", scopeId: ORG },
      }),
    ).resolves.toMatchObject({ value: "https://org.example.test/v1" });
  });

  it("reads an endpoint only from the organization that saved the key it serves", async () => {
    process.env.AGENT_VAULT_ORG_ID = "dispatch-vault";
    restrictOrg("member", false);
    storeRows({
      [`org:${ORG}:OPENAI_BASE_URL`]: "https://org.example.test/v1",
      "org:dispatch-vault:OPENAI_BASE_URL": "https://vault.example.test/v1",
    });
    await expect(
      resolveSecretDetailed("OPENAI_BASE_URL", {
        endpointForCredential: { scope: "org", scopeId: "dispatch-vault" },
      }),
    ).resolves.toMatchObject({ value: "https://vault.example.test/v1" });

    storeRows({
      "org:dispatch-vault:OPENAI_BASE_URL": "https://vault.example.test/v1",
    });
    await expect(
      resolveSecretDetailed("OPENAI_BASE_URL", {
        endpointForCredential: { scope: "org", scopeId: ORG },
      }),
    ).resolves.toMatchObject({ value: null });
  });

  it("marks an unreadable personal secret it reached because the org has none under that name", async () => {
    const personalError = new AppSecretDecryptionError({
      scope: "user",
      scopeId: "member@b.com",
    });
    restrictOrg("member", false);
    mockSharedChoices.add("ANTHROPIC_API_KEY");
    mockReadAppSecret.mockImplementation(
      async ({ scope }: { scope: string }) => {
        if (scope === "user") throw personalError;
        return null;
      },
    );

    await expect(
      resolveSecretDetailed("ANTHROPIC_API_KEY"),
    ).resolves.toMatchObject({
      value: null,
      lookupFailed: true,
      cause: personalError,
      afterSharedChoice: true,
    });
  });

  it("surfaces a member's unreadable personal secret instead of using an org secret", async () => {
    restrictOrg("member", false);
    const personalError = new AppSecretDecryptionError({
      scope: "user",
      scopeId: "member@b.com",
    });
    mockReadAppSecret.mockImplementation(async ({ scope }: any) => {
      if (scope === "user") throw personalError;
      return scope === "org"
        ? { value: "test-anthropic-org", last4: "org", updatedAt: 1 }
        : null;
    });

    await expect(
      resolveSecretDetailed("ANTHROPIC_API_KEY"),
    ).resolves.toMatchObject({
      value: null,
      lookupFailed: true,
      cause: personalError,
    });
    expect(mockReadAppSecret.mock.calls.map(([query]) => query.scope)).toEqual([
      "user",
    ]);
  });

  it("uses the member's personal key again once the restriction is off", async () => {
    restrictOrg("member", false);
    storeRows({
      "user:member@b.com:ANTHROPIC_API_KEY": "test-anthropic-personal",
      [`org:${ORG}:ANTHROPIC_API_KEY`]: "test-anthropic-org",
    });

    await expect(
      resolveSecretDetailed("ANTHROPIC_API_KEY"),
    ).resolves.toMatchObject({
      value: "test-anthropic-personal",
      source: "user",
    });
  });

  it("leaves a member's other personal secrets alone", async () => {
    restrictOrg("member");
    storeRows({ "user:member@b.com:NOTION_TOKEN": "notion-personal" });

    await expect(resolveSecretDetailed("NOTION_TOKEN")).resolves.toMatchObject({
      value: "notion-personal",
      source: "user",
    });
  });

  it("reports an unreadable restriction as a failed lookup, not as unrestricted", async () => {
    mockGetSetting.mockRejectedValue(
      new Error("db query timed out after 12000ms"),
    );
    storeRows({
      "user:member@b.com:ANTHROPIC_API_KEY": "test-anthropic-personal",
    });

    await expect(
      resolveSecretDetailed("ANTHROPIC_API_KEY"),
    ).resolves.toMatchObject({ value: null, lookupFailed: true });
    await expect(resolveSecret("ANTHROPIC_API_KEY")).rejects.toBeInstanceOf(
      CredentialStoreUnavailableError,
    );
  });

  it("skips a restricted member's personal Builder key pair for the org's", async () => {
    restrictOrg("member");
    storeRows({
      "user:member@b.com:BUILDER_PRIVATE_KEY": "bpk-personal",
      "user:member@b.com:BUILDER_PUBLIC_KEY": "pub-personal",
      [`org:${ORG}:BUILDER_PRIVATE_KEY`]: "bpk-org",
      [`org:${ORG}:BUILDER_PUBLIC_KEY`]: "pub-org",
    });

    await expect(resolveBuilderCredentialsDetailed()).resolves.toMatchObject({
      privateKey: "bpk-org",
      source: "org",
    });
    await expect(resolveBuilderCredential("BUILDER_PRIVATE_KEY")).resolves.toBe(
      "bpk-org",
    );
  });

  it("runs a caller on the org's credentials ahead of their own only where they chose the org's", async () => {
    const rows = {
      "user:member@b.com:BUILDER_PRIVATE_KEY": "bpk-personal",
      "user:member@b.com:BUILDER_PUBLIC_KEY": "pub-personal",
      [`org:${ORG}:BUILDER_PRIVATE_KEY`]: "bpk-org",
      [`org:${ORG}:BUILDER_PUBLIC_KEY`]: "pub-org",
      "user:member@b.com:ANTHROPIC_API_KEY": "test-anthropic-personal",
      [`org:${ORG}:ANTHROPIC_API_KEY`]: "test-anthropic-org",
      "user:member@b.com:SVC_ID": "id-personal",
      "user:member@b.com:SVC_SECRET": "secret-personal",
      [`org:${ORG}:SVC_ID`]: "id-org",
      [`org:${ORG}:SVC_SECRET`]: "secret-org",
    };
    for (const [role, chosen, expected] of [
      ["member", true, "org"],
      ["admin", true, "org"],
      ["admin", false, "personal"],
      ["member", false, "personal"],
    ] as const) {
      restrictOrg(role, false);
      storeRows(rows);
      mockSharedChoices.clear();
      if (chosen) {
        for (const name of ["builder", "ANTHROPIC_API_KEY", "SVC_ID"]) {
          mockSharedChoices.add(name);
        }
      }
      await expect(resolveBuilderCredentialsDetailed()).resolves.toMatchObject({
        privateKey: `bpk-${expected}`,
        source: expected === "org" ? "org" : "user",
      });
      await expect(
        resolveBuilderCredential("BUILDER_PRIVATE_KEY"),
      ).resolves.toBe(`bpk-${expected}`);
      await expect(
        resolveSecretDetailed("ANTHROPIC_API_KEY"),
      ).resolves.toMatchObject({
        value: `test-anthropic-${expected}`,
        source: expected === "org" ? "org" : "user",
      });
      await expect(
        resolveSecretPair(["SVC_ID", "SVC_SECRET"]),
      ).resolves.toEqual([`id-${expected}`, `secret-${expected}`]);
    }
  });

  it("uses the org key a caller chose when their personal row is unreadable", async () => {
    restrictOrg("member", false);
    mockSharedChoices.add("GOOGLE_CLIENT_SECRET");
    mockReadAppSecret.mockImplementation(
      async ({ scope, scopeId }: { scope: string; scopeId: string }) => {
        if (scope === "user") {
          throw new AppSecretDecryptionError({ scope, scopeId });
        }
        return scope === "org"
          ? { value: "org-secret", last4: "cret", updatedAt: 1 }
          : null;
      },
    );

    await expect(
      resolveSecretDetailed("GOOGLE_CLIENT_SECRET"),
    ).resolves.toMatchObject({
      value: "org-secret",
      lookupFailed: false,
      source: "org",
      scopeId: ORG,
    });
  });

  it("uses the org Builder pair a caller chose when their personal pair is unreadable", async () => {
    const personalError = new AppSecretDecryptionError({
      scope: "user",
      scopeId: "member@b.com",
    });
    for (const role of ["member", "admin"]) {
      restrictOrg(role, false);
      mockSharedChoices.add("builder");
      mockReadAppSecret.mockImplementation(async ({ key, scope }: any) => {
        if (
          scope === "user" &&
          (key === "BUILDER_PRIVATE_KEY" || key === "BUILDER_PUBLIC_KEY")
        ) {
          throw personalError;
        }
        if (
          scope === "org" &&
          (key === "BUILDER_PRIVATE_KEY" || key === "BUILDER_PUBLIC_KEY")
        ) {
          return { value: `org-${key}`, last4: "-key", updatedAt: 1 };
        }
        return null;
      });

      await expect(resolveBuilderCredentialsDetailed()).resolves.toMatchObject({
        source: "org",
        privateKey: "org-BUILDER_PRIVATE_KEY",
        publicKey: "org-BUILDER_PUBLIC_KEY",
        lookupFailed: false,
      });
      await expect(
        resolveBuilderCredential("BUILDER_PRIVATE_KEY"),
      ).resolves.toBe("org-BUILDER_PRIVATE_KEY");
    }
  });

  it.each(["member", "owner", "admin"])(
    "keeps an unreadable personal Builder key as a failure for %s without a usable higher-precedence key",
    async (role) => {
      restrictOrg(role, false);
      process.env.BUILDER_PRIVATE_KEY = "bpk-example-deploy";
      mockReadAppSecret.mockImplementation(
        async ({ scope, scopeId }: { scope: string; scopeId: string }) => {
          if (scope === "user")
            throw new AppSecretDecryptionError({ scope, scopeId });
          return role === "member" && scope === "org"
            ? { value: "bpk-example-org", last4: "-org", updatedAt: 1 }
            : null;
        },
      );

      await expect(
        resolveBuilderCredential("BUILDER_PRIVATE_KEY"),
      ).rejects.toBeInstanceOf(CredentialStoreUnavailableError);
      if (role === "member") {
        expect(
          mockReadAppSecret.mock.calls.some(([args]) => args.scope === "org"),
        ).toBe(false);
      }
    },
  );

  it.each(["choice", "org"])(
    "does not hide an unreadable personal Builder key when the %s lookup also fails",
    async (failureAt) => {
      restrictOrg("admin", false);
      process.env.BUILDER_PRIVATE_KEY = "bpk-example-deploy";
      const laterFailure = new Error("permission denied");
      mockSharedChoices.add("builder");
      if (failureAt === "choice") {
        mockReadsSharedCredentialFirst.mockRejectedValueOnce(laterFailure);
      }
      mockReadAppSecret.mockImplementation(
        async ({ scope, scopeId }: { scope: string; scopeId: string }) => {
          if (scope === "user")
            throw new AppSecretDecryptionError({ scope, scopeId });
          throw laterFailure;
        },
      );

      await expect(
        resolveBuilderCredential("BUILDER_PRIVATE_KEY"),
      ).rejects.toMatchObject({
        name: "CredentialStoreUnavailableError",
        cause: laterFailure,
      });
    },
  );

  it("checks the org pair a caller chose before falling back from an unreadable personal pair", async () => {
    process.env.GOOGLE_CLIENT_ID = "deploy-client";
    process.env.GOOGLE_CLIENT_SECRET = "deploy-secret";
    mockSharedChoices.add("GOOGLE_CLIENT_ID");
    for (const role of ["member", "admin"]) {
      restrictOrg(role, false);
      mockReadAppSecret.mockImplementation(
        async ({ key, scope, scopeId }: any) => {
          if (scope === "user") {
            throw new AppSecretDecryptionError({ scope, scopeId });
          }
          return scope === "org"
            ? { value: `org-${key}`, last4: "-key", updatedAt: 1 }
            : null;
        },
      );

      await expect(
        resolveSecretPair(["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]),
      ).resolves.toEqual(["org-GOOGLE_CLIENT_ID", "org-GOOGLE_CLIENT_SECRET"]);
    }
  });

  it("does not replace an unreadable member pair with an org or deploy pair", async () => {
    process.env.GOOGLE_CLIENT_ID = "deploy-client";
    process.env.GOOGLE_CLIENT_SECRET = "deploy-secret";
    restrictOrg("member", false);
    mockReadAppSecret.mockImplementation(
      async ({ key, scope, scopeId }: any) => {
        if (scope === "user") {
          throw new AppSecretDecryptionError({ scope, scopeId });
        }
        return scope === "org"
          ? { value: `org-${key}`, last4: "-key", updatedAt: 1 }
          : null;
      },
    );

    await expect(
      resolveSecretPair(["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]),
    ).rejects.toBeInstanceOf(CredentialStoreLookupError);
    expect(
      mockReadAppSecret.mock.calls.some(([args]) => args.scope === "org"),
    ).toBe(false);
  });

  it("fails the lookup when the caller's choice can't be read, instead of running on their own key", async () => {
    mockGetSetting.mockResolvedValue(null);
    mockReadsSharedCredentialFirst.mockRejectedValue(
      new Error("db query timed out"),
    );
    storeRows({
      "user:member@b.com:ANTHROPIC_API_KEY": "test-anthropic-personal",
      [`org:${ORG}:ANTHROPIC_API_KEY`]: "test-anthropic-org",
      "user:member@b.com:BUILDER_PRIVATE_KEY": "bpk-personal",
      "user:member@b.com:BUILDER_PUBLIC_KEY": "pub-personal",
    });
    await expect(
      resolveSecretDetailed("ANTHROPIC_API_KEY"),
    ).resolves.toMatchObject({ value: null, lookupFailed: true });
    await expect(resolveBuilderCredentialsDetailed()).resolves.toMatchObject({
      privateKey: null,
      lookupFailed: true,
    });
  });

  it("falls back to the caller's own Builder key pair when they chose the org's and it has none", async () => {
    restrictOrg("member", false);
    mockSharedChoices.add("builder");
    storeRows({
      "user:member@b.com:BUILDER_PRIVATE_KEY": "bpk-personal",
      "user:member@b.com:BUILDER_PUBLIC_KEY": "pub-personal",
    });
    await expect(resolveBuilderCredentialsDetailed()).resolves.toMatchObject({
      privateKey: "bpk-personal",
      source: "user",
    });
    await expect(resolveBuilderCredential("BUILDER_PRIVATE_KEY")).resolves.toBe(
      "bpk-personal",
    );
  });

  it("applies a background identity's explicit org to the Builder key pair", async () => {
    mockGetRequestUserEmail.mockReturnValue(undefined);
    mockGetRequestOrgId.mockReturnValue(undefined);
    restrictOrg("member");
    storeRows({
      "user:member@b.com:BUILDER_PRIVATE_KEY": "bpk-personal",
      "user:member@b.com:BUILDER_PUBLIC_KEY": "pub-personal",
    });

    await expect(
      resolveBuilderCredential("BUILDER_PRIVATE_KEY", {
        userEmail: "member@b.com",
        orgId: ORG,
      }),
    ).resolves.toBeNull();
    await expect(
      resolveBuilderCredential("BUILDER_PRIVATE_KEY", {
        userEmail: "member@b.com",
        orgId: null,
      }),
    ).resolves.toBe("bpk-personal");
  });
});

describe("host-managed Builder credentials", () => {
  const owner = "b-0123@builder-identity.invalid";

  beforeEach(() => {
    mockGetRequestUserEmail.mockReturnValue(owner);
    mockGetRequestOrgId.mockReturnValue(undefined);
    mockReadAppSecret.mockResolvedValue(null);
    mockReadAppSecrets.mockResolvedValue(new Map());
  });

  afterEach(() => {
    registerDelegatedBuilderCredentials(null);
    delete process.env.BUILDER_PRIVATE_KEY;
    delete process.env.BUILDER_PUBLIC_KEY;
    delete process.env.BUILDER_GATEWAY_TOKEN;
    delete process.env.BUILDER_GATEWAY_SPACE_ID;
  });

  it("uses the credential the host's provider returns, even asynchronously", async () => {
    registerDelegatedBuilderCredentials(async () => ({
      token: "user-token",
      spaceId: "user-space",
    }));

    await expect(resolveBuilderCredentialsDetailed()).resolves.toMatchObject({
      privateKey: "user-token",
      publicKey: "user-space",
      source: "user",
      lookupFailed: false,
    });
    await expect(resolveBuilderCredential("BUILDER_PRIVATE_KEY")).resolves.toBe(
      "user-token",
    );
    await expect(resolveBuilderCredential("BUILDER_PUBLIC_KEY")).resolves.toBe(
      "user-space",
    );
  });

  it("falls through to ordinary credentials for a user the provider does not manage", async () => {
    registerDelegatedBuilderCredentials(async () => null);
    mockReadAppSecret.mockImplementation(async ({ key }: { key: string }) =>
      key === "BUILDER_PRIVATE_KEY" ? { key, value: "stored-key" } : null,
    );

    await expect(resolveBuilderCredential("BUILDER_PRIVATE_KEY")).resolves.toBe(
      "stored-key",
    );
  });

  it("stops when a managed user has no credential, even with deployment credentials set", async () => {
    process.env.BUILDER_PRIVATE_KEY = "deploy-key";
    process.env.BUILDER_PUBLIC_KEY = "deploy-space";
    registerDelegatedBuilderCredentials(async () => "none");
    mockReadAppSecret.mockImplementation(async ({ key }: { key: string }) => ({
      key,
      value: `shared-${key}`,
    }));
    mockReadAppSecrets.mockResolvedValue(
      new Map([
        [
          "BUILDER_PRIVATE_KEY",
          { key: "BUILDER_PRIVATE_KEY", value: "shared-key" },
        ],
      ]),
    );

    await expect(
      resolveBuilderCredential("BUILDER_PRIVATE_KEY"),
    ).resolves.toBeNull();
    await expect(resolveBuilderCredentialsDetailed()).resolves.toMatchObject({
      privateKey: null,
      publicKey: null,
      source: null,
      lookupFailed: false,
    });
    expect(mockReadAppSecret).not.toHaveBeenCalled();
    expect(mockReadAppSecrets).not.toHaveBeenCalled();
  });

  it("keeps the shared gateway credential from standing in for a managed user", async () => {
    mockGetRequestUserEmail.mockReturnValue(undefined);
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";
    mockGetRequestUserEmail.mockReturnValue(owner);

    // An ordinary user, for contrast, is served by the deployment's gateway.
    registerDelegatedBuilderCredentials(async () => null);
    await expect(
      resolveBuilderGatewayCredentialsDetailed(),
    ).resolves.toMatchObject({ lane: "gateway-deploy" });

    registerDelegatedBuilderCredentials(async () => "none");
    await expect(
      resolveBuilderGatewayCredentialsDetailed(),
    ).resolves.toMatchObject({
      privateKey: null,
      publicKey: null,
      lane: null,
      hostManagedWithoutCredential: true,
    });
  });

  it("does not let the deployment gateway credential stand in when the provider fails", async () => {
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    process.env.BUILDER_GATEWAY_SPACE_ID = "space-abc";
    registerDelegatedBuilderCredentials(async () => {
      throw new Error("stored credential unreadable");
    });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(
        resolveBuilderGatewayCredentialsDetailed(),
      ).rejects.toBeInstanceOf(CredentialStoreUnavailableError);
    } finally {
      error.mockRestore();
    }
  });

  it("reports a provider outage as a failed lookup, not as a missing credential", async () => {
    process.env.BUILDER_PRIVATE_KEY = "deploy-key";
    process.env.BUILDER_PUBLIC_KEY = "deploy-space";
    const outage = new Error("credential store down");
    registerDelegatedBuilderCredentials(async () => {
      throw outage;
    });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const failed = await resolveBuilderCredentialsDetailed();
      expect(failed).toMatchObject({ privateKey: null, lookupFailed: true });
      expect(failed.cause).toBeInstanceOf(CredentialStoreUnavailableError);
      expect((failed.cause as Error).cause).toBe(outage);
      await expect(
        resolveBuilderCredential("BUILDER_PRIVATE_KEY"),
      ).rejects.toBeInstanceOf(CredentialStoreUnavailableError);
    } finally {
      error.mockRestore();
    }
  });
});

describe("a personal run with a provider-key organization", () => {
  const ORG = "org-key-holder";
  const POLICY_SETTING = `o:${ORG}:restrict-personal-provider-keys`;

  function storeRows(rows: Record<string, string>) {
    mockReadAppSecret.mockImplementation(
      async ({ key, scope, scopeId }: any) => {
        const value = rows[`${scope}:${scopeId}:${key}`];
        return value ? { value, last4: value.slice(-4), updatedAt: 1 } : null;
      },
    );
  }

  function memberRole(role: string, restricted = false) {
    mockGetSetting.mockImplementation(async (key: string) =>
      key === POLICY_SETTING ? { restricted } : null,
    );
    mockGetDbExec.mockReturnValue({
      execute: vi.fn(async ({ sql }: { sql: string }) => ({
        rows: sql.includes("org_members") ? [{ role }] : [],
      })),
    });
  }

  beforeEach(() => {
    mockGetRequestUserEmail.mockReturnValue("member@b.com");
    mockGetRequestContext.mockReturnValue({
      orgScope: "personal",
      providerKeyOrg: { orgId: ORG, userEmail: "member@b.com" },
    });
    memberRole("member");
  });

  it("reads the organization's key only after every personal row", async () => {
    storeRows({ [`org:${ORG}:ANTHROPIC_API_KEY`]: "test-anthropic-org" });

    await expect(
      resolveSecretDetailed("ANTHROPIC_API_KEY"),
    ).resolves.toMatchObject({
      value: "test-anthropic-org",
      source: "org",
      scopeId: ORG,
    });
    expect(
      mockReadAppSecret.mock.calls.map(([q]) => `${q.scope}:${q.scopeId}`),
    ).toEqual([
      "user:member@b.com",
      "workspace:solo:member@b.com",
      `org:${ORG}`,
      `workspace:${ORG}`,
    ]);
  });

  it("falls back to the organization's workspace row when it has no org row", async () => {
    storeRows({ [`workspace:${ORG}:ANTHROPIC_API_KEY`]: "test-anthropic-ws" });

    await expect(
      resolveSecretDetailed("ANTHROPIC_API_KEY"),
    ).resolves.toMatchObject({
      value: "test-anthropic-ws",
      source: "workspace",
      scopeId: ORG,
    });
  });

  it.each([
    ["a member's own key", "member", "user:member@b.com"],
    ["an admin's own key", "admin", "user:member@b.com"],
    ["a pre-organization solo key", "member", "workspace:solo:member@b.com"],
  ])("keeps %s ahead of the organization's", async (_name, role, row) => {
    memberRole(role);
    storeRows({
      [`${row}:ANTHROPIC_API_KEY`]: "test-anthropic-personal",
      [`org:${ORG}:ANTHROPIC_API_KEY`]: "test-anthropic-org",
    });

    await expect(
      resolveSecretDetailed("ANTHROPIC_API_KEY"),
    ).resolves.toMatchObject({ value: "test-anthropic-personal" });
  });

  it("skips a restricted member's personal rows for the organization's key", async () => {
    memberRole("member", true);
    storeRows({
      "user:member@b.com:ANTHROPIC_API_KEY": "test-anthropic-personal",
      "workspace:solo:member@b.com:ANTHROPIC_API_KEY": "test-anthropic-solo",
      [`org:${ORG}:ANTHROPIC_API_KEY`]: "test-anthropic-org",
    });

    await expect(
      resolveSecretDetailed("ANTHROPIC_API_KEY"),
    ).resolves.toMatchObject({ value: "test-anthropic-org", source: "org" });
    expect(
      mockReadAppSecret.mock.calls.map(([q]) => `${q.scope}:${q.scopeId}`),
    ).toEqual([`org:${ORG}`, `workspace:${ORG}`]);
  });

  it("finds nothing for a restricted member when the organization has no key", async () => {
    memberRole("member", true);
    storeRows({
      "user:member@b.com:ANTHROPIC_API_KEY": "test-anthropic-personal",
    });

    await expect(
      resolveSecretDetailed("ANTHROPIC_API_KEY"),
    ).resolves.toMatchObject({ value: null, lookupFailed: false });
  });

  it("never lends the organization's Builder connection or other secrets", async () => {
    storeRows({
      [`org:${ORG}:BUILDER_PRIVATE_KEY`]: "bpk-org",
      [`org:${ORG}:NOTION_TOKEN`]: "ntn-org",
    });

    await expect(
      resolveSecretDetailed("BUILDER_PRIVATE_KEY"),
    ).resolves.toMatchObject({ value: null });
    await expect(resolveSecretDetailed("NOTION_TOKEN")).resolves.toMatchObject({
      value: null,
    });
  });

  it("takes no organization endpoint on its own, only beside the organization's key", async () => {
    storeRows({
      [`org:${ORG}:OPENAI_BASE_URL`]: "https://org.example.test/v1",
    });

    await expect(
      resolveSecretDetailed("OPENAI_BASE_URL"),
    ).resolves.toMatchObject({ value: null });
    await expect(
      resolveSecretDetailed("OPENAI_BASE_URL", {
        endpointForCredential: { scope: "user", scopeId: "member@b.com" },
      }),
    ).resolves.toMatchObject({ value: null });
    await expect(
      resolveSecretDetailed("OPENAI_BASE_URL", {
        endpointForCredential: { scope: "org", scopeId: ORG },
      }),
    ).resolves.toMatchObject({
      value: "https://org.example.test/v1",
      source: "org",
      scopeId: ORG,
    });
  });

  it("does nothing different when no provider-key organization was decided", async () => {
    mockGetRequestContext.mockReturnValue({
      orgScope: "personal",
    });
    storeRows({ [`org:${ORG}:ANTHROPIC_API_KEY`]: "test-anthropic-org" });

    await expect(
      resolveSecretDetailed("ANTHROPIC_API_KEY"),
    ).resolves.toMatchObject({ value: null });
  });
});
