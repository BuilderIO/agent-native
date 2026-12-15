import { createHash } from "node:crypto";

import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

const identityPolicy = vi.hoisted(() => ({ existingAccountsOnly: false }));
vi.mock("@agent-native/core/app-config", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/app-config")>();
  return {
    ...actual,
    getAppConfig: () => {
      const config = actual.getAppConfig();
      return {
        ...config,
        auth: {
          ...config.auth,
          identitySsoExistingAccountsOnly: identityPolicy.existingAccountsOnly,
        },
      };
    },
  };
});

const featureFlagMocks = vi.hoisted(() => ({
  hasActiveRollout: vi.fn(),
  isEnabled: vi.fn(),
}));
const getSessionMock = vi.hoisted(() => vi.fn());
const signInJourneyMock = vi.hoisted(() => vi.fn());
const signA2ATokenMock = vi.hoisted(() => vi.fn());
const verifyA2ATokenMock = vi.hoisted(() => vi.fn());
const getOrgDomainMock = vi.hoisted(() => vi.fn());
const getOrgContextMock = vi.hoisted(() => vi.fn());
const getRequiredAuthProviderForOrgMock = vi.hoisted(() => vi.fn());
const invalidateMemberOrgCachesMock = vi.hoisted(() => vi.fn());
const isGoogleSignInRequiredForEmailMock = vi.hoisted(() => vi.fn());
const setActiveOrgIdMock = vi.hoisted(() => vi.fn());
const hasGoogleAuthIdentityMock = vi.hoisted(() => vi.fn());
const addSessionMock = vi.hoisted(() => vi.fn());
const createBetterAuthSessionForEmailMock = vi.hoisted(() => vi.fn());
const ensureIdentityUserMock = vi.hoisted(() => vi.fn());
const setIdentityGoogleAuthCookieMock = vi.hoisted(() => vi.fn());
const getIdentitySsoBootstrapBindingCookieMock = vi.hoisted(() =>
  vi.fn((event: any) => event.cookies?.an_identity_bootstrap_binding ?? null),
);
const clearIdentitySsoBootstrapBindingCookieMock = vi.hoisted(() =>
  vi.fn((event: any) => {
    delete event.cookies?.an_identity_bootstrap_binding;
  }),
);
const setFrameworkSessionCookieMock = vi.hoisted(() => vi.fn());
const setBetterAuthSessionCookieMock = vi.hoisted(() => vi.fn());

interface CodeRow {
  code_hash: string;
  state: string;
  app_id: string;
  client_id: string;
  redirect_uri: string;
  authority: string;
  code_challenge: string;
  email: string;
  name: string | null;
  org_domain: string | null;
  org_id: string | null;
  org_name: string | null;
  org_role: "owner" | "admin" | "member" | null;
  bootstrap_handle_hash: string | null;
  bootstrap_auth_provider: "google" | null;
  jti: string;
  expires_at: number;
  consumed_at: number | null;
  activation_hash: string | null;
  activation_expires_at: number | null;
  activated_at: number | null;
}
interface BootstrapRow {
  handle_hash: string;
  state: string;
  app_id: string;
  client_id: string;
  redirect_uri: string;
  authority: string;
  code_challenge: string;
  email: string;
  name: string | null;
  org_id: string | null;
  auth_provider: "google" | null;
  created_at: number;
  expires_at: number;
  consumed_at: number | null;
  activation_hash: string | null;
  activation_expires_at: number | null;
  activated_at: number | null;
  browser_binding_hash: string | null;
}
const codeRows: CodeRow[] = [];
const bootstrapRows: BootstrapRow[] = [];
let organizationRow: Record<string, unknown> | null = null;
let centralActorRole: string | null = null;
let centralMemberRole: string | null = null;
let failNextAuthorizationCodeInsert = false;
let authorityEmailVerified: boolean | null | "unavailable" = true;

vi.mock("@agent-native/core/feature-flags", async () => {
  const actual = await vi.importActual<
    typeof import("@agent-native/core/feature-flags")
  >("@agent-native/core/feature-flags");
  return {
    ...actual,
    hasActiveFeatureFlagRollout: featureFlagMocks.hasActiveRollout,
    isFeatureFlagEnabled: featureFlagMocks.isEnabled,
  };
});

vi.mock("@agent-native/core/a2a", () => ({
  signA2AToken: signA2ATokenMock,
  verifyA2AToken: verifyA2ATokenMock,
}));
vi.mock("@agent-native/core/org", () => ({
  CROSS_APP_ORG_FEDERATION_FLAG: {
    key: "organization.cross-app-federation",
  },
  CROSS_APP_ORG_FEDERATION_SCOPE: "organization-federation",
  getOrgContext: getOrgContextMock,
  getOrgDomain: getOrgDomainMock,
  getRequiredAuthProviderForOrg: getRequiredAuthProviderForOrgMock,
  invalidateMemberOrgCaches: invalidateMemberOrgCachesMock,
  isGoogleSignInRequiredForEmail: isGoogleSignInRequiredForEmailMock,
  setActiveOrgId: setActiveOrgIdMock,
}));
vi.mock("@agent-native/core/server", async (importOriginal) => ({
  queryEchoSafeRedirect: (
    await importOriginal<typeof import("@agent-native/core/server")>()
  ).queryEchoSafeRedirect,
  getH3App: vi.fn(() => ({ use: vi.fn() })),
  getSession: getSessionMock,
  hasGoogleAuthIdentity: hasGoogleAuthIdentityMock,
  addSession: addSessionMock,
  createBetterAuthSessionForEmail: createBetterAuthSessionForEmailMock,
  ensureIdentityUser: ensureIdentityUserMock,
  getIdentitySsoBootstrapBindingCookie:
    getIdentitySsoBootstrapBindingCookieMock,
  clearIdentitySsoBootstrapBindingCookie:
    clearIdentitySsoBootstrapBindingCookieMock,
  setIdentityGoogleAuthCookie: setIdentityGoogleAuthCookieMock,
  setFrameworkSessionCookie: setFrameworkSessionCookieMock,
  setBetterAuthSessionCookie: setBetterAuthSessionCookieMock,
}));
vi.mock("@agent-native/core/shared", () => ({
  signInJourney: signInJourneyMock,
}));
vi.mock("@agent-native/core/db", () => ({
  getDbExec: () => {
    const execute = async (
      input: string | { sql: string; args?: unknown[] },
    ) => {
      const sql = (typeof input === "string" ? input : input.sql).trim();
      const args = (
        typeof input === "string" ? [] : (input.args ?? [])
      ) as any[];
      if (
        sql === 'SELECT email_verified FROM "user" WHERE email = $1 LIMIT 1'
      ) {
        if (authorityEmailVerified === "unavailable")
          throw new Error("database unavailable");
        return {
          rows:
            authorityEmailVerified === null
              ? []
              : [{ email_verified: authorityEmailVerified }],
          rowsAffected: 0,
        };
      }
      if (/^CREATE TABLE/i.test(sql)) return { rows: [], rowsAffected: 0 };
      if (/^DELETE FROM identity_sso_bootstrap/i.test(sql)) {
        for (let i = bootstrapRows.length - 1; i >= 0; i--) {
          if ((bootstrapRows[i]?.expires_at ?? Infinity) < args[0])
            bootstrapRows.splice(i, 1);
        }
        return { rows: [], rowsAffected: 0 };
      }
      if (
        /^SELECT id, name(?:, identity_authority, identity_id(?:,\s+federation_roster_initialized_at)?)?\s+FROM organizations/i.test(
          sql,
        )
      ) {
        return {
          rows: organizationRow ? [organizationRow] : [],
          rowsAffected: 0,
        };
      }
      if (/^INSERT INTO organizations/i.test(sql)) {
        organizationRow = {
          id: args[0],
          name: args[1],
          icon_json: args[7],
          icon_revision: args[8],
        };
        return { rows: [], rowsAffected: 1 };
      }
      if (/^UPDATE organizations/i.test(sql)) {
        if (/SET icon_json = \?, icon_revision = \?/i.test(sql)) {
          if (
            organizationRow &&
            Number(organizationRow.icon_revision ?? 0) < Number(args[3])
          ) {
            organizationRow.icon_json = args[0];
            organizationRow.icon_revision = args[1];
            return { rows: [{ icon_revision: args[1] }], rowsAffected: 1 };
          }
          return { rows: [], rowsAffected: 0 };
        }
        return { rows: [], rowsAffected: 1 };
      }
      if (/^SELECT icon_json, icon_revision\s+FROM organizations/i.test(sql)) {
        return {
          rows: organizationRow ? [organizationRow] : [],
          rowsAffected: 0,
        };
      }
      if (/^INSERT INTO org_members/i.test(sql)) {
        return { rows: [], rowsAffected: 1 };
      }
      if (
        /^SELECT role(?:, federation_removal_pending_at)? FROM org_members/i.test(
          sql,
        )
      ) {
        const email = String(args[1] ?? "");
        return {
          rows: (
            email === "owner@example.test"
              ? centralActorRole
              : centralMemberRole
          )
            ? [
                {
                  role:
                    email === "owner@example.test"
                      ? centralActorRole
                      : centralMemberRole,
                },
              ]
            : [],
          rowsAffected: 0,
        };
      }
      if (
        /^SELECT email, role, federation_removal_pending_at\s+FROM org_members/i.test(
          sql,
        )
      ) {
        return {
          rows: [{ email: "owner@example.test", role: "owner" }],
          rowsAffected: 0,
        };
      }
      if (/^DELETE FROM org_members/i.test(sql)) {
        centralMemberRole = null;
        return { rows: [], rowsAffected: 1 };
      }
      if (/^UPDATE org_members/i.test(sql)) {
        return { rows: [], rowsAffected: 1 };
      }
      if (/^DELETE FROM identity_sso_authorization_code/i.test(sql)) {
        return { rows: [], rowsAffected: 0 };
      }
      if (/^INSERT INTO identity_sso_authorization_code/i.test(sql)) {
        if (failNextAuthorizationCodeInsert) {
          failNextAuthorizationCodeInsert = false;
          authorityEmailVerified = true;
          throw new Error("temporary");
        }
        codeRows.push({
          code_hash: args[0],
          state: args[1],
          app_id: args[2],
          client_id: args[3],
          redirect_uri: args[4],
          authority: args[5],
          code_challenge: args[6],
          email: args[7],
          name: args[8],
          org_domain: args[9],
          jti: args[10],
          expires_at: args[12],
          consumed_at: args[13],
          org_id: args[14],
          org_name: args[15],
          org_role: args[16],
          bootstrap_handle_hash: args[17],
          bootstrap_auth_provider: args[18],
          activation_hash: null,
          activation_expires_at: null,
          activated_at: null,
        });
        return { rows: [], rowsAffected: 1 };
      }
      if (/^INSERT INTO identity_sso_bootstrap/i.test(sql)) {
        bootstrapRows.push({
          handle_hash: args[0],
          state: args[1],
          app_id: args[2],
          client_id: args[3],
          redirect_uri: args[4],
          authority: args[5],
          code_challenge: args[6],
          email: args[7],
          name: args[8],
          org_id: args[12],
          auth_provider: args[13],
          created_at: args[9],
          expires_at: args[10],
          consumed_at: args[11],
          browser_binding_hash: args[14],
          activation_hash: null,
          activation_expires_at: null,
          activated_at: null,
        });
        return { rows: [], rowsAffected: 1 };
      }
      if (
        /^SELECT state, app_id, client_id, redirect_uri, authority, code_challenge, email, name, expires_at, consumed_at, org_id, auth_provider, browser_binding_hash FROM identity_sso_bootstrap/i.test(
          sql,
        )
      ) {
        const row = bootstrapRows.find(
          (candidate) => candidate.handle_hash === args[0],
        );
        return { rows: row ? [{ ...row }] : [], rowsAffected: 0 };
      }
      if (/^UPDATE identity_sso_bootstrap SET activation_hash = /i.test(sql)) {
        const row = bootstrapRows.find(
          (candidate) => candidate.handle_hash === args[2],
        );
        if (
          row &&
          row.consumed_at != null &&
          row.browser_binding_hash != null &&
          row.activation_hash == null &&
          row.activated_at == null
        ) {
          row.activation_hash = args[0];
          row.activation_expires_at = args[1];
          return { rows: [], rowsAffected: 1 };
        }
        return { rows: [], rowsAffected: 0 };
      }
      if (
        /^SELECT app_id, client_id, redirect_uri, authority, email, name, activation_expires_at, activated_at, org_id, auth_provider, browser_binding_hash FROM identity_sso_bootstrap/i.test(
          sql,
        )
      ) {
        const row = bootstrapRows.find(
          (candidate) => candidate.activation_hash === args[0],
        );
        return { rows: row ? [{ ...row }] : [], rowsAffected: 0 };
      }
      if (/^UPDATE identity_sso_bootstrap SET activated_at = NULL/i.test(sql)) {
        const row = bootstrapRows.find(
          (candidate) => candidate.activation_hash === args[0],
        );
        if (row && row.activated_at != null) {
          row.activated_at = null;
          return { rows: [], rowsAffected: 1 };
        }
        return { rows: [], rowsAffected: 0 };
      }
      if (/^UPDATE identity_sso_bootstrap SET activated_at = /i.test(sql)) {
        const row = bootstrapRows.find(
          (candidate) => candidate.activation_hash === args[1],
        );
        if (
          row &&
          row.activated_at == null &&
          row.browser_binding_hash === args[2]
        ) {
          row.activated_at = args[0];
          return { rows: [], rowsAffected: 1 };
        }
        return { rows: [], rowsAffected: 0 };
      }
      if (/^UPDATE identity_sso_bootstrap SET consumed_at = NULL/i.test(sql)) {
        const row = bootstrapRows.find(
          (candidate) => candidate.handle_hash === args[0],
        );
        if (row && row.consumed_at != null) {
          row.consumed_at = null;
          return { rows: [], rowsAffected: 1 };
        }
        return { rows: [], rowsAffected: 0 };
      }
      if (/^UPDATE identity_sso_bootstrap SET consumed_at/i.test(sql)) {
        const row = bootstrapRows.find(
          (candidate) => candidate.handle_hash === args[1],
        );
        if (
          row &&
          row.consumed_at == null &&
          row.browser_binding_hash === args[2]
        ) {
          row.consumed_at = args[0];
          return { rows: [], rowsAffected: 1 };
        }
        return { rows: [], rowsAffected: 0 };
      }
      if (/^SELECT state, app_id, client_id/i.test(sql)) {
        const row = codeRows.find(
          (candidate) => candidate.code_hash === args[0],
        );
        return { rows: row ? [{ ...row }] : [], rowsAffected: 0 };
      }
      if (
        /^UPDATE identity_sso_authorization_code SET consumed_at/i.test(sql)
      ) {
        const row = codeRows.find(
          (candidate) => candidate.code_hash === args[1],
        );
        if (row && row.consumed_at == null) {
          row.consumed_at = args[0];
          return { rows: [], rowsAffected: 1 };
        }
        return { rows: [], rowsAffected: 0 };
      }
      throw new Error(`unexpected SQL in test: ${sql}`);
    };
    return {
      execute,
      transaction: async (fn: (tx: { execute: typeof execute }) => unknown) =>
        fn({ execute }),
    };
  },
  isProductionServerlessFunctionRuntime: () => false,
}));
vi.mock("h3", async (importOriginal) => ({
  defineEventHandler: (handler: any) => handler,
  deleteCookie: (event: any, name: string) => {
    delete event.cookies?.[name];
  },
  getCookie: (event: any, name: string) => event.cookies?.[name],
  getHeader: (await importOriginal<typeof import("h3")>()).getHeader,
  getMethod: (event: any) => event.method ?? "GET",
  readBody: async (event: any) => event.body,
  setCookie: (event: any, name: string, value: string) => {
    event.cookies ??= {};
    event.cookies[name] = value;
  },
}));

const {
  authorizeHandler,
  availabilityHandler,
  canAttemptWorkspaceSso,
  canAttemptBrowserIdentitySso,
  isBrowserIdentitySsoEnabledForSession,
  isDesktopWorkspaceSsoRequest,
  isWorkspaceSsoEnabledForSession,
  tokenHandler,
  bootstrapHandler,
  bootstrapActivationHandler,
  organizationFederationHandler,
} = await import("./identity-sso.js");
const { createCodeChallenge, createIdentityBootstrapHandle } =
  await import("../lib/identity-sso.js");

const AUTHORITY = "https://dispatch.agent-native.com";
const CALLBACK =
  "https://mail.agent-native.com/_agent-native/identity/callback";
const STATE = "s".repeat(43);
const VERIFIER = "v".repeat(64);
const BROWSER_BINDING = "b".repeat(43);
const BROWSER_BINDING_HASH = createHash("sha256")
  .update(BROWSER_BINDING)
  .digest("base64url");

function event(path: string, extra: Record<string, unknown> = {}): any {
  const headers = (extra.headers as HeadersInit | undefined) ?? {
    host: "dispatch.agent-native.com",
    "user-agent": "Mozilla/5.0 Chrome/140",
  };
  const method = (extra.method as string | undefined) ?? "GET";
  return {
    method,
    node: { req: { url: path } },
    path,
    ...extra,
    req: new Request(new URL(path, AUTHORITY), { method, headers }),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  identityPolicy.existingAccountsOnly = false;
  codeRows.length = 0;
  bootstrapRows.length = 0;
  organizationRow = null;
  centralActorRole = null;
  centralMemberRole = null;
  failNextAuthorizationCodeInsert = false;
  process.env.APP_URL = AUTHORITY;
  process.env.A2A_SECRET = "test-a2a-secret";
  process.env.AGENT_NATIVE_IDENTITY_FEDERATION_SECRET_MAIL =
    "test-mail-federation-secret";
  process.env.AGENT_NATIVE_IDENTITY_FEDERATION_SECRET_SLIDES =
    "test-slides-federation-secret";
  process.env.AGENT_NATIVE_IDENTITY_FEDERATION_SECRET_CLIPS =
    "test-clips-federation-secret";
  featureFlagMocks.hasActiveRollout.mockResolvedValue(false);
  featureFlagMocks.isEnabled.mockResolvedValue(false);
  getSessionMock.mockResolvedValue({
    email: "user@example.test",
    name: "User",
    orgId: "org-1",
  });
  signInJourneyMock.mockReturnValue({ signInHref: "/_agent-native/sign-in" });
  getOrgDomainMock.mockResolvedValue("example.test");
  getRequiredAuthProviderForOrgMock.mockResolvedValue(null);
  isGoogleSignInRequiredForEmailMock.mockResolvedValue(false);
  setActiveOrgIdMock.mockResolvedValue(undefined);
  hasGoogleAuthIdentityMock.mockResolvedValue(false);
  createBetterAuthSessionForEmailMock.mockResolvedValue({
    email: "user@example.test",
    token: "better-auth-session",
    userId: "identity-user",
  });
  ensureIdentityUserMock.mockResolvedValue({
    id: "identity-user",
    accounts: [],
  });
  getOrgContextMock.mockResolvedValue({
    orgId: "org-1",
    orgName: "Example Org",
    role: "owner",
  });
  signA2ATokenMock.mockResolvedValue("server-only-assertion");
  verifyA2ATokenMock.mockResolvedValue({
    email: "owner@example.test",
    orgDomain: null,
    orgId: "dispatch-org-1",
    claims: {
      iss: "https://mail.agent-native.com",
      app_id: "mail",
      scope: "organization-federation",
      org_name: "Example Org",
      org_role: "owner",
    },
  });
});

afterEach(() => {
  delete process.env.APP_URL;
  delete process.env.BETTER_AUTH_URL;
  delete process.env.A2A_SECRET;
  delete process.env.AGENT_NATIVE_IDENTITY_FEDERATION_SECRET_MAIL;
  delete process.env.AGENT_NATIVE_IDENTITY_FEDERATION_SECRET_SLIDES;
  delete process.env.AGENT_NATIVE_IDENTITY_FEDERATION_SECRET_CLIPS;
  delete process.env.IDENTITY_SSO_APP_REGISTRY_JSON;
});

describe("rollout availability", () => {
  it("recognizes stable Desktop requests as well as the legacy Canary marker", () => {
    expect(isDesktopWorkspaceSsoRequest("AgentNativeDesktop/1.0")).toBe(true);
    expect(
      isDesktopWorkspaceSsoRequest("AgentNativeDesktopSsoCanary/1.0"),
    ).toBe(true);
    expect(isDesktopWorkspaceSsoRequest("Mozilla/5.0")).toBe(false);
  });

  it("keeps ordinary anonymous browser availability false", async () => {
    getSessionMock.mockResolvedValue(null);
    featureFlagMocks.hasActiveRollout.mockResolvedValue(true);
    const response = await availabilityHandler(
      event("/_agent-native/identity/availability"),
    );
    expect(await response.json()).toEqual({ available: false });
  });

  it("exposes only a Canary availability hint for anonymous Desktop", async () => {
    getSessionMock.mockResolvedValue(null);
    featureFlagMocks.hasActiveRollout.mockResolvedValue(true);
    const response = await availabilityHandler(
      event("/_agent-native/identity/availability", {
        headers: {
          "user-agent": "AgentNativeDesktopSsoCanary/1.0",
        },
      }),
    );
    expect(await response.json()).toEqual({ available: true });
  });

  it("keeps authenticated availability strict after the anonymous hint", async () => {
    featureFlagMocks.hasActiveRollout.mockResolvedValue(true);
    featureFlagMocks.isEnabled.mockResolvedValue(false);
    const response = await availabilityHandler(
      event("/_agent-native/identity/availability", {
        headers: {
          "user-agent": "AgentNativeDesktopSsoCanary/1.0",
        },
      }),
    );
    expect(await response.json()).toEqual({ available: false });
    expect(featureFlagMocks.isEnabled).toHaveBeenCalled();
  });

  it("fails closed when rollout state is missing or unreadable", async () => {
    featureFlagMocks.hasActiveRollout.mockResolvedValue(false);
    await expect(canAttemptWorkspaceSso()).resolves.toBe(false);
    featureFlagMocks.hasActiveRollout.mockRejectedValue(
      new Error("unavailable"),
    );
    await expect(canAttemptWorkspaceSso()).resolves.toBe(false);
  });

  it("evaluates the authenticated session against the rollout flag", async () => {
    featureFlagMocks.isEnabled.mockResolvedValue(true);
    await expect(
      isWorkspaceSsoEnabledForSession({
        email: "user@example.test",
        orgId: "org-1",
      } as never),
    ).resolves.toBe(true);
    expect(featureFlagMocks.isEnabled).toHaveBeenCalledWith(
      expect.objectContaining({ key: "desktop.workspace-sso" }),
      {
        userEmail: "user@example.test",
        userKey: "user@example.test",
        orgId: "org-1",
      },
    );
  });

  it("evaluates the browser silent-sign-in flag against the rollout", async () => {
    featureFlagMocks.hasActiveRollout.mockResolvedValue(true);
    featureFlagMocks.isEnabled.mockResolvedValue(true);

    await expect(canAttemptBrowserIdentitySso()).resolves.toBe(true);
    await expect(
      isBrowserIdentitySsoEnabledForSession({
        email: "user@example.test",
        orgId: "org-1",
      } as never),
    ).resolves.toBe(true);
    expect(featureFlagMocks.isEnabled).toHaveBeenCalledWith(
      expect.objectContaining({ key: "browser.identity-sso" }),
      expect.objectContaining({ userEmail: "user@example.test" }),
    );
  });
});

describe("authorization code and PKCE handlers", () => {
  it("issues a code and exchanges it once with exact bindings", async () => {
    const challenge = createCodeChallenge(VERIFIER)!;
    const authorizeEvent = event(
      `/_agent-native/identity/authorize?response_type=code&app=mail&client_id=mail&redirect_uri=${encodeURIComponent(CALLBACK)}&state=${STATE}&code_challenge=${challenge}&code_challenge_method=S256`,
    );
    const redirect = await authorizeHandler(authorizeEvent);
    expect(redirect.status).toBe(302);
    const location = new URL(redirect.headers.get("Location")!);
    const code = location.searchParams.get("code")!;
    expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(location.searchParams.get("state")).toBe(STATE);
    expect(location.searchParams.has("token")).toBe(false);

    const tokenResponse = await tokenHandler(
      event("/_agent-native/identity/token", {
        method: "POST",
        body: {
          grant_type: "authorization_code",
          code,
          state: STATE,
          app_id: "mail",
          client_id: "mail",
          redirect_uri: CALLBACK,
          code_verifier: VERIFIER,
        },
      }),
    );
    expect(tokenResponse.status).toBe(200);
    expect(await tokenResponse.json()).toMatchObject({
      assertion: "server-only-assertion",
      token_type: "identity-assertion",
    });
    expect(signA2ATokenMock).toHaveBeenCalledWith(
      "user@example.test",
      "example.test",
      undefined,
      expect.objectContaining({
        extraClaims: expect.not.objectContaining({
          identity_auth_provider: "google",
        }),
      }),
    );
    const replay = await tokenHandler(
      event("/_agent-native/identity/token", {
        method: "POST",
        body: {
          grant_type: "authorization_code",
          code,
          state: STATE,
          app_id: "mail",
          client_id: "mail",
          redirect_uri: CALLBACK,
          code_verifier: VERIFIER,
        },
      }),
    );
    expect(replay.status).toBe(400);
    expect(signA2ATokenMock).toHaveBeenCalledTimes(1);
  });

  it("carries the active canonical organization when federation is enabled", async () => {
    featureFlagMocks.hasActiveRollout.mockResolvedValue(true);
    featureFlagMocks.isEnabled.mockResolvedValue(true);
    getOrgContextMock.mockResolvedValue({
      orgId: "dispatch-org-1",
      orgName: "Example Org",
      role: "owner",
    });

    const redirect = await authorizeHandler(
      event(
        `/_agent-native/identity/authorize?response_type=code&app=mail&client_id=mail&redirect_uri=${encodeURIComponent(CALLBACK)}&state=${STATE}&code_challenge=${createCodeChallenge(VERIFIER)}&code_challenge_method=S256`,
      ),
    );
    const code = new URL(redirect.headers.get("Location")!).searchParams.get(
      "code",
    )!;

    expect(codeRows[0]).toMatchObject({
      org_id: "dispatch-org-1",
      org_name: "Example Org",
      org_role: "owner",
    });

    await tokenHandler(
      event("/_agent-native/identity/token", {
        method: "POST",
        body: {
          grant_type: "authorization_code",
          code,
          state: STATE,
          app_id: "mail",
          client_id: "mail",
          redirect_uri: CALLBACK,
          code_verifier: VERIFIER,
        },
      }),
    );
    expect(signA2ATokenMock).toHaveBeenCalledWith(
      "user@example.test",
      "example.test",
      undefined,
      expect.objectContaining({
        extraClaims: expect.objectContaining({
          org_id: "dispatch-org-1",
          org_name: "Example Org",
          org_role: "owner",
        }),
      }),
    );
  });

  it("marks only Google-linked authority identities as Google-backed", async () => {
    hasGoogleAuthIdentityMock.mockResolvedValue(true);
    const challenge = createCodeChallenge(VERIFIER)!;
    const authorizeEvent = event(
      `/_agent-native/identity/authorize?response_type=code&app=mail&client_id=mail&redirect_uri=${encodeURIComponent(CALLBACK)}&state=${STATE}&code_challenge=${challenge}&code_challenge_method=S256`,
    );
    const redirect = await authorizeHandler(authorizeEvent);
    const code = new URL(redirect.headers.get("Location")!).searchParams.get(
      "code",
    )!;
    await tokenHandler(
      event("/_agent-native/identity/token", {
        method: "POST",
        body: {
          grant_type: "authorization_code",
          code,
          state: STATE,
          app_id: "mail",
          client_id: "mail",
          redirect_uri: CALLBACK,
          code_verifier: VERIFIER,
        },
      }),
    );
    expect(signA2ATokenMock).toHaveBeenCalledWith(
      "user@example.test",
      "example.test",
      undefined,
      expect.objectContaining({
        extraClaims: expect.objectContaining({
          identity_auth_provider: "google",
        }),
      }),
    );
  });

  it("rejects an unregistered custom redirect before session resolution", async () => {
    const response = await authorizeHandler(
      event(
        `/_agent-native/identity/authorize?response_type=code&app=custom&client_id=custom&redirect_uri=${encodeURIComponent("https://workspace.example.com/_agent-native/identity/callback")}&state=${STATE}&code_challenge=${"c".repeat(43)}&code_challenge_method=S256`,
      ),
    );
    expect(response.status).toBe(400);
    expect(getSessionMock).not.toHaveBeenCalled();
  });

  it("rejects a custom redirect unless its server registration is exact", async () => {
    process.env.IDENTITY_SSO_APP_REGISTRY_JSON = JSON.stringify([
      {
        appId: "custom",
        clientId: "custom-client",
        origin: "https://workspace.example.com",
        callbackPath: "/_agent-native/identity/callback",
        capabilities: ["identity-sso"],
      },
    ]);
    const response = await authorizeHandler(
      event(
        `/_agent-native/identity/authorize?response_type=code&app=custom&client_id=custom-client&redirect_uri=${encodeURIComponent("https://workspace.example.com/_agent-native/identity/callback")}&state=${STATE}&code_challenge=${"c".repeat(43)}&code_challenge_method=S256`,
      ),
    );
    expect(response.status).toBe(302);
  });

  it("rejects silent prompts from custom browser registrations", async () => {
    process.env.IDENTITY_SSO_APP_REGISTRY_JSON = JSON.stringify([
      {
        appId: "custom",
        clientId: "custom-client",
        origin: "https://workspace.example.com",
        callbackPath: "/_agent-native/identity/callback",
        capabilities: ["identity-sso"],
      },
    ]);
    const response = await authorizeHandler(
      event(
        `/_agent-native/identity/authorize?response_type=code&app=custom&client_id=custom-client&redirect_uri=${encodeURIComponent("https://workspace.example.com/_agent-native/identity/callback")}&state=${STATE}&code_challenge=${"c".repeat(43)}&code_challenge_method=S256&prompt=none`,
      ),
    );
    expect(response.status).toBe(400);
    expect(getSessionMock).not.toHaveBeenCalled();
  });

  it("keeps the default-off Desktop flag as a hard availability gate", async () => {
    const response = await authorizeHandler(
      event(
        `/_agent-native/identity/authorize?response_type=code&app=mail&client_id=mail&redirect_uri=${encodeURIComponent(CALLBACK)}&state=${STATE}&code_challenge=${"c".repeat(43)}&code_challenge_method=S256`,
        {
          headers: { "user-agent": "AgentNativeDesktopSsoCanary/1.0" },
        },
      ),
    );
    expect(
      isDesktopWorkspaceSsoRequest("AgentNativeDesktopSsoCanary/1.0"),
    ).toBe(true);
    expect(response.status).toBe(404);
  });

  it("does not let anonymous discovery bypass the authenticated target check", async () => {
    featureFlagMocks.hasActiveRollout.mockResolvedValue(true);
    featureFlagMocks.isEnabled.mockResolvedValue(false);
    const response = await authorizeHandler(
      event(
        `/_agent-native/identity/authorize?response_type=code&app=mail&client_id=mail&redirect_uri=${encodeURIComponent(CALLBACK)}&state=${STATE}&code_challenge=${"c".repeat(43)}&code_challenge_method=S256`,
        {
          headers: { "user-agent": "AgentNativeDesktopSsoCanary/1.0" },
        },
      ),
    );
    expect(response.status).toBe(404);
    expect(featureFlagMocks.isEnabled).toHaveBeenCalledWith(
      expect.objectContaining({ key: "desktop.workspace-sso" }),
      expect.objectContaining({ orgId: "org-1" }),
    );
  });

  it("bounces a logged-out browser through the existing sign-in journey", async () => {
    getSessionMock.mockResolvedValue(null);
    const response = await authorizeHandler(
      event(
        `/_agent-native/identity/authorize?response_type=code&app=mail&client_id=mail&redirect_uri=${encodeURIComponent(CALLBACK)}&state=${STATE}&code_challenge=${"c".repeat(43)}&code_challenge_method=S256`,
      ),
    );
    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("/_agent-native/sign-in");
    expect(signInJourneyMock).toHaveBeenCalled();
  });

  it("returns login_required for a silent browser probe without a Dispatch session", async () => {
    getSessionMock.mockResolvedValue(null);
    featureFlagMocks.hasActiveRollout.mockResolvedValue(true);
    const response = await authorizeHandler(
      event(
        `/_agent-native/identity/authorize?response_type=code&app=mail&client_id=mail&redirect_uri=${encodeURIComponent(CALLBACK)}&state=${STATE}&code_challenge=${"c".repeat(43)}&code_challenge_method=S256&prompt=none`,
      ),
    );

    expect(response.status).toBe(302);
    const location = new URL(response.headers.get("Location")!);
    expect(location.origin).toBe("https://mail.agent-native.com");
    expect(location.searchParams.get("error")).toBe("login_required");
    expect(location.searchParams.get("state")).toBe(STATE);
    expect(signInJourneyMock).not.toHaveBeenCalled();
  });

  it("returns feature_disabled when the silent browser flag is off", async () => {
    getSessionMock.mockResolvedValue(null);
    featureFlagMocks.hasActiveRollout.mockResolvedValue(false);
    const response = await authorizeHandler(
      event(
        `/_agent-native/identity/authorize?response_type=code&app=mail&client_id=mail&redirect_uri=${encodeURIComponent(CALLBACK)}&state=${STATE}&code_challenge=${"c".repeat(43)}&code_challenge_method=S256&prompt=none`,
      ),
    );

    expect(response.status).toBe(302);
    const location = new URL(response.headers.get("Location")!);
    expect(location.searchParams.get("error")).toBe("feature_disabled");
    expect(getSessionMock).not.toHaveBeenCalled();
  });

  it("rejects unsupported prompt values before resolving a session", async () => {
    const response = await authorizeHandler(
      event(
        `/_agent-native/identity/authorize?response_type=code&app=mail&client_id=mail&redirect_uri=${encodeURIComponent(CALLBACK)}&state=${STATE}&code_challenge=${"c".repeat(43)}&code_challenge_method=S256&prompt=login`,
      ),
    );

    expect(response.status).toBe(400);
    expect(getSessionMock).not.toHaveBeenCalled();
  });
});

describe("silent browser bootstrap", () => {
  it("serves a postMessage bridge for a hub on another site", async () => {
    const response = await bootstrapHandler(
      event(
        `/_agent-native/identity/bootstrap/continue?handle=${"h".repeat(43)}&bridge=1&source_origin=${encodeURIComponent("https://workspace.example.test")}`,
      ),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-security-policy")).toContain(
      "frame-ancestors https://workspace.example.test",
    );
    expect(await response.text()).toContain(
      "agent-native-identity-bridge-ready",
    );
  });

  it("issues a one-time continuation only for an enabled registered app", async () => {
    featureFlagMocks.hasActiveRollout.mockResolvedValue(true);
    featureFlagMocks.isEnabled.mockResolvedValue(true);
    verifyA2ATokenMock.mockResolvedValue({
      email: "user@example.test",
      orgDomain: null,
      orgId: null,
      claims: {
        iss: "https://mail.agent-native.com",
        app_id: "mail",
        client_id: "mail",
        redirect_uri: CALLBACK,
        state: STATE,
        code_challenge: createCodeChallenge(VERIFIER),
        browser_binding_hash: BROWSER_BINDING_HASH,
        email_verified: true,
        org_id: "org-1",
        scope: "identity-bootstrap",
      },
    });

    const response = await bootstrapHandler(
      event("/_agent-native/identity/bootstrap", {
        method: "POST",
        headers: {
          authorization: "Bearer bootstrap-assertion",
        },
      }),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    const continuation = new URL(body.continue_url);
    expect(continuation.origin).toBe(AUTHORITY);
    expect(continuation.pathname).toBe(
      "/_agent-native/identity/bootstrap/continue",
    );
    expect(continuation.searchParams.get("handle")).toMatch(
      /^[A-Za-z0-9_-]{43}$/,
    );
    expect(bootstrapRows).toHaveLength(1);
    expect(bootstrapRows[0]?.handle_hash).not.toBe(
      continuation.searchParams.get("handle"),
    );
    expect(featureFlagMocks.isEnabled).toHaveBeenCalledWith(
      expect.objectContaining({ key: "browser.identity-sso" }),
      {
        userEmail: "user@example.test",
        userKey: "user@example.test",
        orgId: "org-1",
      },
    );
  });

  it.each([undefined, false])(
    "rejects bootstrap assertions without verified email (%s)",
    async (emailVerified) => {
      featureFlagMocks.hasActiveRollout.mockResolvedValue(true);
      featureFlagMocks.isEnabled.mockResolvedValue(true);
      verifyA2ATokenMock.mockResolvedValue({
        email: "user@example.test",
        orgDomain: null,
        orgId: null,
        claims: {
          iss: "https://mail.agent-native.com",
          app_id: "mail",
          client_id: "mail",
          redirect_uri: CALLBACK,
          state: STATE,
          code_challenge: createCodeChallenge(VERIFIER),
          browser_binding_hash: BROWSER_BINDING_HASH,
          ...(emailVerified === undefined
            ? {}
            : { email_verified: emailVerified }),
          scope: "identity-bootstrap",
        },
      });

      const response = await bootstrapHandler(
        event("/_agent-native/identity/bootstrap", {
          method: "POST",
          headers: { authorization: "Bearer bootstrap-assertion" },
        }),
      );

      expect(response.status).toBe(401);
      expect(bootstrapRows).toHaveLength(0);
    },
  );

  it("releases a claimed handle when continuation work fails", async () => {
    const handle = await createIdentityBootstrapHandle({
      state: STATE,
      appId: "mail",
      clientId: "mail",
      redirectUri: CALLBACK,
      authority: AUTHORITY,
      codeChallenge: createCodeChallenge(VERIFIER)!,
      email: "user@example.test",
      browserBindingHash: BROWSER_BINDING_HASH,
    });
    failNextAuthorizationCodeInsert = true;

    const failed = await bootstrapHandler(
      event(`/_agent-native/identity/bootstrap/continue?handle=${handle}`, {
        cookies: { an_identity_bootstrap_binding: BROWSER_BINDING },
      }),
    );

    expect(failed.status).toBe(503);
    expect(bootstrapRows[0]?.consumed_at).toBeNull();

    const retried = await bootstrapHandler(
      event(`/_agent-native/identity/bootstrap/continue?handle=${handle}`, {
        cookies: { an_identity_bootstrap_binding: BROWSER_BINDING },
      }),
    );
    expect(retried.status).toBe(302);
    expect(
      new URL(retried.headers.get("Location")!).searchParams.get("code"),
    ).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(addSessionMock).not.toHaveBeenCalled();
  });

  it("does not consume continuation handles on HEAD", async () => {
    const handle = await createIdentityBootstrapHandle({
      state: STATE,
      appId: "mail",
      clientId: "mail",
      redirectUri: CALLBACK,
      authority: AUTHORITY,
      codeChallenge: createCodeChallenge(VERIFIER)!,
      email: "user@example.test",
      browserBindingHash: BROWSER_BINDING_HASH,
    });

    const response = await bootstrapHandler(
      event(`/_agent-native/identity/bootstrap/continue?handle=${handle}`, {
        method: "HEAD",
      }),
    );

    expect(response.status).toBe(204);
    expect(bootstrapRows[0]?.consumed_at).toBeNull();
  });

  it("activates Dispatch only after the authorization code proves PKCE", async () => {
    featureFlagMocks.hasActiveRollout.mockResolvedValue(true);
    featureFlagMocks.isEnabled.mockResolvedValue(true);
    const handle = await createIdentityBootstrapHandle({
      state: STATE,
      appId: "mail",
      clientId: "mail",
      redirectUri: CALLBACK,
      authority: AUTHORITY,
      codeChallenge: createCodeChallenge(VERIFIER)!,
      email: "user@example.test",
      orgId: "org-1",
      authProvider: "google",
      browserBindingHash: BROWSER_BINDING_HASH,
    });
    const continuationEvent = event(
      `/_agent-native/identity/bootstrap/continue?handle=${handle}`,
      { cookies: { an_identity_bootstrap_binding: BROWSER_BINDING } },
    );
    const continuation = await bootstrapHandler(continuationEvent);
    const code = new URL(
      continuation.headers.get("Location")!,
    ).searchParams.get("code");
    expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(addSessionMock).not.toHaveBeenCalled();

    const tokenResponse = await tokenHandler(
      event("/_agent-native/identity/token", {
        method: "POST",
        body: {
          grant_type: "authorization_code",
          code,
          state: STATE,
          app_id: "mail",
          client_id: "mail",
          redirect_uri: CALLBACK,
          code_verifier: VERIFIER,
        },
      }),
    );
    const tokenBody = await tokenResponse.json();
    expect(tokenBody.bootstrap_activation).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const activationWithoutBinding = await bootstrapActivationHandler(
      event(
        `/_agent-native/identity/bootstrap/activate?activation=${tokenBody.bootstrap_activation}&return=%2Fafter`,
      ),
    );
    expect(activationWithoutBinding.status).toBe(400);

    const activationEvent = event(
      `/_agent-native/identity/bootstrap/activate?activation=${tokenBody.bootstrap_activation}&return=%2Fafter%23compose`,
      {
        cookies: { ...continuationEvent.cookies },
        headers: { "sec-fetch-mode": "navigate" },
      },
    );
    const activation = await bootstrapActivationHandler(activationEvent);
    // A page, not a redirect, so the edge cannot copy the spent activation
    // handle onto the app URL.
    expect(activation.status).toBe(200);
    const landing = await activation.text();
    expect(landing).toContain(
      'content="0;url=https://mail.agent-native.com/after#compose"',
    );
    expect(landing).not.toContain(tokenBody.bootstrap_activation);
    expect(addSessionMock).toHaveBeenCalledWith(
      expect.any(String),
      "user@example.test",
    );
    expect(setBetterAuthSessionCookieMock).toHaveBeenCalled();
    expect(setIdentityGoogleAuthCookieMock).toHaveBeenCalledWith(
      expect.anything(),
      "user@example.test",
    );
    expect(setActiveOrgIdMock).toHaveBeenCalledWith(
      "user@example.test",
      "org-1",
      "cross-app bootstrap organization context",
      activationEvent,
    );
  });

  it("serves an activation bridge without consuming the token", async () => {
    featureFlagMocks.hasActiveRollout.mockResolvedValue(true);
    const response = await bootstrapActivationHandler(
      event(
        `/_agent-native/identity/bootstrap/activate?activation=${"a".repeat(43)}&bridge=1&source_origin=${encodeURIComponent("https://workspace.example.test")}`,
      ),
    );

    expect(response.status).toBe(200);
    expect(await response.text()).toContain(
      "agent-native-identity-bridge-ready",
    );
    expect(bootstrapRows).toHaveLength(0);
  });

  it("does not activate a non-Google identity into a Google-only organization", async () => {
    featureFlagMocks.hasActiveRollout.mockResolvedValue(true);
    featureFlagMocks.isEnabled.mockResolvedValue(true);
    getRequiredAuthProviderForOrgMock.mockResolvedValue("google");
    hasGoogleAuthIdentityMock.mockResolvedValue(true);
    const handle = await createIdentityBootstrapHandle({
      state: STATE,
      appId: "mail",
      clientId: "mail",
      redirectUri: CALLBACK,
      authority: AUTHORITY,
      codeChallenge: createCodeChallenge(VERIFIER)!,
      email: "user@example.test",
      orgId: "org-1",
      browserBindingHash: BROWSER_BINDING_HASH,
    });
    const continuationEvent = event(
      `/_agent-native/identity/bootstrap/continue?handle=${handle}`,
      { cookies: { an_identity_bootstrap_binding: BROWSER_BINDING } },
    );
    const continuation = await bootstrapHandler(continuationEvent);
    const code = new URL(
      continuation.headers.get("Location")!,
    ).searchParams.get("code");
    const tokenResponse = await tokenHandler(
      event("/_agent-native/identity/token", {
        method: "POST",
        body: {
          grant_type: "authorization_code",
          code,
          state: STATE,
          app_id: "mail",
          client_id: "mail",
          redirect_uri: CALLBACK,
          code_verifier: VERIFIER,
        },
      }),
    );
    const tokenBody = await tokenResponse.json();
    const activation = await bootstrapActivationHandler(
      event(
        `/_agent-native/identity/bootstrap/activate?activation=${tokenBody.bootstrap_activation}&return=%2Fafter`,
        { cookies: { ...continuationEvent.cookies } },
      ),
    );
    expect(activation.status).toBe(403);
    expect(await activation.json()).toEqual({
      error: "This organization requires Google sign-in.",
    });
    expect(ensureIdentityUserMock).not.toHaveBeenCalled();
    expect(createBetterAuthSessionForEmailMock).not.toHaveBeenCalled();
    expect(addSessionMock).not.toHaveBeenCalled();
    expect(setActiveOrgIdMock).not.toHaveBeenCalled();
    expect(bootstrapRows[0]?.activated_at).toBeNull();
  });
});

describe("organization federation endpoint", () => {
  it("returns the canonical icon and revision when a replica sends a stale icon", async () => {
    featureFlagMocks.isEnabled.mockImplementation(
      async (flag) => flag.key === "organization.cross-app-federation",
    );
    const canonical = { version: 1, kind: "emoji", emoji: "📚" };
    organizationRow = {
      id: "dispatch-org-1",
      name: "Example Org",
      identity_authority: AUTHORITY,
      identity_id: "dispatch-org-1",
      icon_json: JSON.stringify(canonical),
      icon_revision: 5,
    };
    centralActorRole = "owner";
    verifyA2ATokenMock.mockResolvedValue({
      email: "owner@example.test",
      orgDomain: null,
      orgId: "dispatch-org-1",
      claims: {
        iss: "https://mail.agent-native.com",
        app_id: "mail",
        scope: "organization-federation",
        org_name: "Example Org",
        org_role: "owner",
        org_icon: { version: 1, kind: "emoji", emoji: "🏗️" },
        org_icon_revision: 2,
      },
    });

    const response = await organizationFederationHandler(
      event("/_agent-native/identity/organization", {
        method: "POST",
        headers: { authorization: "Bearer stale-icon-assertion" },
      }),
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      code: "icon-revision-conflict",
      icon: canonical,
      iconRevision: 5,
    });
  });

  it("atomically bootstraps the existing owner roster", async () => {
    featureFlagMocks.isEnabled.mockImplementation(async (flag) => {
      return flag.key === "organization.cross-app-federation";
    });
    const roster = {
      members: [
        { email: "admin@example.test", role: "admin" },
        { email: "member@example.test", role: "member" },
        { email: "owner@example.test", role: "owner" },
      ],
    };
    const rosterHash = createHash("sha256")
      .update(JSON.stringify(roster))
      .digest("base64url");
    const icon = { version: 1, kind: "emoji", emoji: "📚" };
    verifyA2ATokenMock.mockResolvedValue({
      email: "owner@example.test",
      orgDomain: null,
      orgId: "dispatch-org-1",
      claims: {
        iss: "https://mail.agent-native.com",
        app_id: "mail",
        scope: "organization-federation",
        org_name: "Example Org",
        org_role: "owner",
        org_icon: icon,
        org_icon_revision: 1,
        federation_roster_hash: rosterHash,
      },
    });

    const response = await organizationFederationHandler(
      event("/_agent-native/identity/organization", {
        method: "POST",
        body: roster,
        headers: { authorization: "Bearer roster-assertion" },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      orgId: "dispatch-org-1",
      rosterInitialized: true,
    });
    expect(organizationRow).toMatchObject({
      icon_json: JSON.stringify(icon),
      icon_revision: 1,
    });
    expect(verifyA2ATokenMock).toHaveBeenCalledWith(
      "roster-assertion",
      expect.anything(),
      expect.objectContaining({ globalSecretOnly: true }),
    );
  });

  it("bootstraps missing members on a mapped organization only once", async () => {
    featureFlagMocks.isEnabled.mockImplementation(async (flag) => {
      return flag.key === "organization.cross-app-federation";
    });
    organizationRow = {
      id: "dispatch-org-1",
      name: "Example Org",
      identity_authority: AUTHORITY,
      identity_id: "dispatch-org-1",
    };
    centralActorRole = "owner";
    const roster = {
      members: [
        { email: "member@example.test", role: "member" },
        { email: "owner@example.test", role: "owner" },
      ],
    };
    const rosterHash = createHash("sha256")
      .update(JSON.stringify(roster))
      .digest("base64url");
    const icon = { version: 1, kind: "emoji", emoji: "📚" };
    verifyA2ATokenMock.mockResolvedValue({
      email: "owner@example.test",
      orgDomain: null,
      orgId: "dispatch-org-1",
      claims: {
        iss: "https://mail.agent-native.com",
        app_id: "mail",
        scope: "organization-federation",
        org_name: "Example Org",
        org_role: "owner",
        org_icon: icon,
        org_icon_revision: 1,
        federation_roster_hash: rosterHash,
      },
    });

    const response = await organizationFederationHandler(
      event("/_agent-native/identity/organization", {
        method: "POST",
        body: roster,
        headers: { authorization: "Bearer mapped-roster-assertion" },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      orgId: "dispatch-org-1",
      rosterInitialized: true,
    });
    expect(organizationRow).toMatchObject({
      icon_json: JSON.stringify(icon),
      icon_revision: 1,
    });
  });

  it("accepts only a verified assertion from an exact registered app", async () => {
    featureFlagMocks.isEnabled.mockImplementation(async (flag) => {
      return flag.key === "organization.cross-app-federation";
    });

    const response = await organizationFederationHandler(
      event("/_agent-native/identity/organization", {
        method: "POST",
        headers: {
          authorization: "Bearer signed-org-assertion",
        },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      orgId: "dispatch-org-1",
      name: "Example Org",
      role: "owner",
    });
    expect(verifyA2ATokenMock).toHaveBeenCalledWith(
      "signed-org-assertion",
      expect.anything(),
      expect.objectContaining({
        globalSecretOnly: true,
        includeClaims: true,
      }),
    );
  });

  it("revokes a copied member using the registered app federation secret", async () => {
    featureFlagMocks.isEnabled.mockImplementation(async (flag) => {
      return flag.key === "organization.cross-app-federation";
    });
    organizationRow = {
      id: "dispatch-org-1",
      name: "Example Org",
      identity_authority: AUTHORITY,
      identity_id: "dispatch-org-1",
    };
    centralActorRole = "owner";
    centralMemberRole = "member";
    verifyA2ATokenMock.mockResolvedValue({
      email: "owner@example.test",
      orgDomain: null,
      orgId: "dispatch-org-1",
      claims: {
        iss: "https://slides.agent-native.com",
        app_id: "slides",
        scope: "organization-federation",
        org_name: "Example Org",
        org_role: "owner",
        federation_operation: "remove-member",
        federation_member_email: "removed@example.test",
      },
    });

    const response = await organizationFederationHandler(
      event("/_agent-native/identity/organization", {
        method: "POST",
        headers: {
          authorization: "Bearer signed-revocation-assertion",
        },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      orgId: "dispatch-org-1",
      removedMember: "removed@example.test",
    });
    expect(centralMemberRole).toBeNull();
    expect(verifyA2ATokenMock).toHaveBeenCalledWith(
      "signed-revocation-assertion",
      expect.anything(),
      expect.objectContaining({
        globalSecretOnly: true,
        verificationSecret: "test-slides-federation-secret",
      }),
    );
  });

  it("does not use the shared A2A secret for federation assertions", async () => {
    delete process.env.AGENT_NATIVE_IDENTITY_FEDERATION_SECRET_SLIDES;
    verifyA2ATokenMock.mockResolvedValue({
      email: "owner@example.test",
      orgDomain: null,
      orgId: "dispatch-org-1",
      claims: {
        iss: "https://slides.agent-native.com",
        app_id: "slides",
        scope: "organization-federation",
        org_name: "Example Org",
        org_role: "owner",
      },
    });

    const response = await organizationFederationHandler(
      event("/_agent-native/identity/organization", {
        method: "POST",
        headers: { authorization: "Bearer shared-secret-only-assertion" },
      }),
    );

    expect(response.status).toBe(401);
    expect(verifyA2ATokenMock).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ verificationSecret: "test-a2a-secret" }),
    );
  });

  it("rejects org-member assertions at the dedicated federation boundary", async () => {
    verifyA2ATokenMock.mockResolvedValue({
      email: "owner@example.test",
      orgDomain: null,
      orgId: "dispatch-org-1",
      claims: {
        iss: "https://mail.agent-native.com",
        app_id: "mail",
        scope: "org-member",
        org_role: "owner",
        federation_operation: "remove-member",
      },
    });

    const response = await organizationFederationHandler(
      event("/_agent-native/identity/organization", {
        method: "POST",
        headers: { authorization: "Bearer org-member-assertion" },
      }),
    );

    expect(response.status).toBe(401);
    expect(verifyA2ATokenMock).toHaveBeenCalledWith(
      "org-member-assertion",
      expect.anything(),
      expect.objectContaining({
        globalSecretOnly: true,
        verificationSecret: "test-mail-federation-secret",
      }),
    );
    expect(verifyA2ATokenMock).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ verificationSecret: "test-a2a-secret" }),
    );
  });

  it("authorizes revocation from the central roster, not the asserted role", async () => {
    featureFlagMocks.isEnabled.mockImplementation(async (flag) => {
      return flag.key === "organization.cross-app-federation";
    });
    organizationRow = {
      id: "dispatch-org-1",
      name: "Example Org",
      identity_authority: AUTHORITY,
      identity_id: "dispatch-org-1",
    };
    centralActorRole = "member";
    centralMemberRole = "member";
    verifyA2ATokenMock.mockResolvedValue({
      email: "owner@example.test",
      orgDomain: null,
      orgId: "dispatch-org-1",
      claims: {
        iss: "https://slides.agent-native.com",
        app_id: "slides",
        scope: "organization-federation",
        org_name: "Example Org",
        org_role: "owner",
        federation_operation: "remove-member",
        federation_member_email: "removed@example.test",
      },
    });

    const response = await organizationFederationHandler(
      event("/_agent-native/identity/organization", {
        method: "POST",
        headers: { authorization: "Bearer forged-role-assertion" },
      }),
    );

    expect(response.status).toBe(403);
    expect(centralMemberRole).toBe("member");
  });

  it("does not recreate a centrally revoked member from an ordinary stale sync", async () => {
    featureFlagMocks.isEnabled.mockImplementation(async (flag) => {
      return flag.key === "organization.cross-app-federation";
    });
    organizationRow = {
      id: "dispatch-org-1",
      name: "Example Org",
      identity_authority: AUTHORITY,
      identity_id: "dispatch-org-1",
    };
    verifyA2ATokenMock.mockResolvedValue({
      email: "removed@example.test",
      orgDomain: null,
      orgId: "dispatch-org-1",
      claims: {
        iss: "https://clips.agent-native.com",
        app_id: "clips",
        scope: "organization-federation",
        org_name: "Example Org",
        org_role: "member",
      },
    });

    const response = await organizationFederationHandler(
      event("/_agent-native/identity/organization", {
        method: "POST",
        headers: { authorization: "Bearer stale-member-assertion" },
      }),
    );

    expect(response.status).toBe(403);
    expect(centralMemberRole).toBeNull();
  });

  it("requires a central owner or admin for explicit membership additions", async () => {
    featureFlagMocks.isEnabled.mockImplementation(async (flag) => {
      return flag.key === "organization.cross-app-federation";
    });
    organizationRow = {
      id: "dispatch-org-1",
      name: "Example Org",
      identity_authority: AUTHORITY,
      identity_id: "dispatch-org-1",
    };
    centralActorRole = "owner";
    centralMemberRole = null;
    verifyA2ATokenMock.mockResolvedValue({
      email: "owner@example.test",
      orgDomain: null,
      orgId: "dispatch-org-1",
      claims: {
        iss: "https://slides.agent-native.com",
        app_id: "slides",
        scope: "organization-federation",
        org_name: "Example Org",
        org_role: "owner",
        federation_operation: "add-member",
        federation_member_email: "new@example.test",
        federation_member_role: "member",
      },
    });

    const response = await organizationFederationHandler(
      event("/_agent-native/identity/organization", {
        method: "POST",
        headers: { authorization: "Bearer add-member-assertion" },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      orgId: "dispatch-org-1",
      memberEmail: "new@example.test",
      role: "member",
    });
  });

  it("rejects an explicit add that conflicts with the central role", async () => {
    featureFlagMocks.isEnabled.mockImplementation(async (flag) => {
      return flag.key === "organization.cross-app-federation";
    });
    organizationRow = {
      id: "dispatch-org-1",
      name: "Example Org",
      identity_authority: AUTHORITY,
      identity_id: "dispatch-org-1",
    };
    centralActorRole = "owner";
    centralMemberRole = "admin";
    verifyA2ATokenMock.mockResolvedValue({
      email: "owner@example.test",
      orgDomain: null,
      orgId: "dispatch-org-1",
      claims: {
        iss: "https://slides.agent-native.com",
        app_id: "slides",
        scope: "organization-federation",
        org_name: "Example Org",
        org_role: "owner",
        federation_operation: "add-member",
        federation_member_email: "member@example.test",
        federation_member_role: "member",
      },
    });

    const response = await organizationFederationHandler(
      event("/_agent-native/identity/organization", {
        method: "POST",
        headers: { authorization: "Bearer conflicting-add-assertion" },
      }),
    );

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: "Organization membership role conflict",
    });
  });

  it("answers satellite membership checks from the current central roster", async () => {
    featureFlagMocks.isEnabled.mockImplementation(async (flag) => {
      return flag.key === "organization.cross-app-federation";
    });
    organizationRow = {
      id: "dispatch-org-1",
      name: "Example Org",
      identity_authority: AUTHORITY,
      identity_id: "dispatch-org-1",
    };
    centralMemberRole = "admin";
    verifyA2ATokenMock.mockResolvedValue({
      email: "member@example.test",
      orgDomain: null,
      orgId: "dispatch-org-1",
      claims: {
        iss: "https://slides.agent-native.com",
        app_id: "slides",
        scope: "organization-federation",
        org_name: "Example Org",
        org_role: "member",
        federation_operation: "check-member",
        federation_member_email: "member@example.test",
      },
    });

    const response = await organizationFederationHandler(
      event("/_agent-native/identity/organization", {
        method: "POST",
        headers: { authorization: "Bearer membership-check-assertion" },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      orgId: "dispatch-org-1",
      memberEmail: "member@example.test",
      memberPresent: true,
      memberRole: "admin",
    });
  });

  it("lets a pending member retry its own authority removal idempotently", async () => {
    featureFlagMocks.isEnabled.mockImplementation(async (flag) => {
      return flag.key === "organization.cross-app-federation";
    });
    organizationRow = {
      id: "dispatch-org-1",
      name: "Example Org",
      identity_authority: AUTHORITY,
      identity_id: "dispatch-org-1",
      federation_roster_initialized_at: Date.now(),
    };
    verifyA2ATokenMock.mockResolvedValue({
      email: "removed@example.test",
      orgDomain: null,
      orgId: "dispatch-org-1",
      claims: {
        iss: "https://slides.agent-native.com",
        app_id: "slides",
        scope: "organization-federation",
        org_name: "Example Org",
        org_role: "member",
        federation_operation: "remove-member",
        federation_member_email: "removed@example.test",
      },
    });

    const response = await organizationFederationHandler(
      event("/_agent-native/identity/organization", {
        method: "POST",
        headers: { authorization: "Bearer pending-cleanup-assertion" },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      removedMember: "removed@example.test",
    });
  });
});

describe("existing-account-only identity authority", () => {
  it("disables organization federation even for a valid registered source", async () => {
    identityPolicy.existingAccountsOnly = true;
    featureFlagMocks.isEnabled.mockResolvedValue(true);
    const response = await organizationFederationHandler(
      event("/_agent-native/identity/organization", {
        method: "POST",
        headers: { authorization: "Bearer synthetic-organization-assertion" },
      }),
    );
    expect(response.status).toBe(404);
    expect(verifyA2ATokenMock).not.toHaveBeenCalled();
    expect(organizationRow).toBeNull();
    expect(setActiveOrgIdMock).not.toHaveBeenCalled();
  });

  beforeEach(() => {
    getSessionMock.mockResolvedValue({
      email: "user@example.test",
      name: "User",
      orgId: "org-1",
      emailVerified: true,
    });
  });

  it.each([false, undefined])(
    "refuses authority identity without verified email (%s)",
    async (emailVerified) => {
      identityPolicy.existingAccountsOnly = true;
      getSessionMock.mockResolvedValue({
        email: "user@example.test",
        emailVerified,
      });
      const response = await authorizeHandler(
        event(
          `/_agent-native/identity/authorize?response_type=code&app=mail&client_id=mail&redirect_uri=${encodeURIComponent(CALLBACK)}&state=${STATE}&code_challenge=${createCodeChallenge(VERIFIER)}&code_challenge_method=S256`,
        ),
      );
      expect(response.status).toBe(403);
      expect(codeRows).toHaveLength(0);
      expect(getOrgContextMock).not.toHaveBeenCalled();
    },
  );

  it("issues and redeems identity without reading or exporting organization context", async () => {
    identityPolicy.existingAccountsOnly = true;
    featureFlagMocks.hasActiveRollout.mockResolvedValue(true);
    featureFlagMocks.isEnabled.mockResolvedValue(true);
    const redirect = await authorizeHandler(
      event(
        `/_agent-native/identity/authorize?response_type=code&app=mail&client_id=mail&redirect_uri=${encodeURIComponent(CALLBACK)}&state=${STATE}&code_challenge=${createCodeChallenge(VERIFIER)}&code_challenge_method=S256`,
      ),
    );
    expect(redirect.status).toBe(302);
    const code = new URL(
      redirect.headers.get("Location") ?? "http://invalid.test",
    ).searchParams.get("code");
    expect(getOrgContextMock).not.toHaveBeenCalled();
    expect(getOrgDomainMock).not.toHaveBeenCalled();
    expect(codeRows[0]).toMatchObject({
      org_id: null,
      org_name: null,
      org_role: null,
      org_domain: null,
    });
    hasGoogleAuthIdentityMock.mockResolvedValue(true);
    const response = await tokenHandler(
      event("/_agent-native/identity/token", {
        method: "POST",
        body: {
          grant_type: "authorization_code",
          code,
          state: STATE,
          app_id: "mail",
          client_id: "mail",
          redirect_uri: CALLBACK,
          code_verifier: VERIFIER,
        },
      }),
    );
    expect(response.status).toBe(200);
    expect(signA2ATokenMock).toHaveBeenCalledWith(
      "user@example.test",
      undefined,
      undefined,
      expect.objectContaining({
        extraClaims: expect.not.objectContaining({ org_id: expect.anything() }),
      }),
    );
    expect(ensureIdentityUserMock).not.toHaveBeenCalled();
    expect(setActiveOrgIdMock).not.toHaveBeenCalled();
    expect(signA2ATokenMock.mock.calls[0]?.[3]?.extraClaims).not.toHaveProperty(
      "identity_auth_provider",
    );
  });

  it("omits stored organization claims when the policy changes before redemption", async () => {
    featureFlagMocks.hasActiveRollout.mockResolvedValue(true);
    featureFlagMocks.isEnabled.mockResolvedValue(true);
    const redirect = await authorizeHandler(
      event(
        `/_agent-native/identity/authorize?response_type=code&app=mail&client_id=mail&redirect_uri=${encodeURIComponent(CALLBACK)}&state=${STATE}&code_challenge=${createCodeChallenge(VERIFIER)}&code_challenge_method=S256`,
      ),
    );
    expect(redirect.status).toBe(302);
    expect(codeRows[0]?.org_id).toBe("org-1");
    identityPolicy.existingAccountsOnly = true;
    const response = await tokenHandler(
      event("/_agent-native/identity/token", {
        method: "POST",
        body: {
          grant_type: "authorization_code",
          code: new URL(
            redirect.headers.get("Location") ?? "http://invalid.test",
          ).searchParams.get("code"),
          state: STATE,
          app_id: "mail",
          client_id: "mail",
          redirect_uri: CALLBACK,
          code_verifier: VERIFIER,
        },
      }),
    );
    expect(response.status).toBe(200);
    const claims = signA2ATokenMock.mock.calls[0]?.[3]?.extraClaims;
    expect(claims).not.toHaveProperty("org_id");
    expect(claims).not.toHaveProperty("org_name");
    expect(claims).not.toHaveProperty("org_role");
    expect(signA2ATokenMock.mock.calls[0]?.[1]).toBeUndefined();
  });

  it("refuses a previously issued bootstrap code after the policy changes", async () => {
    const redirect = await authorizeHandler(
      event(
        `/_agent-native/identity/authorize?response_type=code&app=mail&client_id=mail&redirect_uri=${encodeURIComponent(CALLBACK)}&state=${STATE}&code_challenge=${createCodeChallenge(VERIFIER)}&code_challenge_method=S256`,
      ),
    );
    expect(redirect.status).toBe(302);
    const row = codeRows[0];
    if (!row) throw new Error("Expected an issued code");
    row.bootstrap_handle_hash = "h".repeat(43);
    identityPolicy.existingAccountsOnly = true;
    const response = await tokenHandler(
      event("/_agent-native/identity/token", {
        method: "POST",
        body: {
          grant_type: "authorization_code",
          code: new URL(
            redirect.headers.get("Location") ?? "http://invalid.test",
          ).searchParams.get("code"),
          state: STATE,
          app_id: "mail",
          client_id: "mail",
          redirect_uri: CALLBACK,
          code_verifier: VERIFIER,
        },
      }),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_grant" });
    expect(signA2ATokenMock).not.toHaveBeenCalled();
    expect(ensureIdentityUserMock).not.toHaveBeenCalled();
  });

  it.each([false, null, "unavailable"] as const)(
    "rechecks authority verification when redeeming an older code (%s)",
    async (verification) => {
      const redirect = await authorizeHandler(
        event(
          `/_agent-native/identity/authorize?response_type=code&app=mail&client_id=mail&redirect_uri=${encodeURIComponent(CALLBACK)}&state=${STATE}&code_challenge=${createCodeChallenge(VERIFIER)}&code_challenge_method=S256`,
        ),
      );
      expect(redirect.status).toBe(302);
      identityPolicy.existingAccountsOnly = true;
      authorityEmailVerified = verification;
      const response = await tokenHandler(
        event("/_agent-native/identity/token", {
          method: "POST",
          body: {
            grant_type: "authorization_code",
            code: new URL(
              redirect.headers.get("Location") ?? "http://invalid.test",
            ).searchParams.get("code"),
            state: STATE,
            app_id: "mail",
            client_id: "mail",
            redirect_uri: CALLBACK,
            code_verifier: VERIFIER,
          },
        }),
      );
      expect(response.status).toBe(verification === "unavailable" ? 503 : 400);
      expect(signA2ATokenMock).not.toHaveBeenCalled();
    },
  );

  it("refuses both bootstrap entry and activation without account or org writes", async () => {
    identityPolicy.existingAccountsOnly = true;
    const bootstrap = await bootstrapHandler(
      event("/_agent-native/identity/bootstrap", { method: "HEAD" }),
    );
    const activation = await bootstrapActivationHandler(
      event("/_agent-native/identity/bootstrap/activate", { method: "HEAD" }),
    );
    expect(bootstrap.status).toBe(404);
    expect(activation.status).toBe(404);
    expect(getSessionMock).not.toHaveBeenCalled();
    expect(ensureIdentityUserMock).not.toHaveBeenCalled();
    expect(addSessionMock).not.toHaveBeenCalled();
    expect(setActiveOrgIdMock).not.toHaveBeenCalled();
  });
});
