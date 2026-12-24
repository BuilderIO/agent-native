import { createHash } from "node:crypto";

import * as jose from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";

const getSessionMock = vi.fn();
const createOAuthSessionMock = vi.fn(async () => ({
  sessionToken: "fresh-session-token",
}));
const googleAuthRequiredMock = vi.fn(async () => false);
const adapterUsers: Array<{
  id: string;
  email: string;
  name?: string;
  emailVerified?: boolean;
  twoFactorEnabled?: boolean;
  accounts: Array<{ providerId: string; accountId: string }>;
}> = [];
const signUpEmailMock = vi.fn(async ({ body }: any) => {
  adapterUsers.push({
    id: `created-${body.email}`,
    email: body.email,
    accounts: [],
  });
  return {};
});
const linkAccountMock = vi.fn(async (input: any) => {
  const user = adapterUsers.find((candidate) => candidate.id === input.userId);
  if (user) {
    user.accounts.push({
      providerId: input.providerId,
      accountId: input.accountId,
    });
  }
  return {};
});
const findUserByEmailMock = vi.fn(async (email: string) => {
  const user = adapterUsers.find((candidate) => candidate.email === email);
  return user
    ? {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          emailVerified: user.emailVerified === true,
          twoFactorEnabled: user.twoFactorEnabled ?? false,
        },
        accounts: user.accounts,
      }
    : null;
});
const updateUserMock = vi.fn(async (userId: string, data: any) => {
  const user = adapterUsers.find((candidate) => candidate.id === userId);
  if (user && data?.emailVerified === true) user.emailVerified = true;
  return {};
});
const acceptPendingInvitationsForEmailMock = vi.fn(async () => ({
  accepted: [],
  activeOrgId: null,
}));

const states = new Map<
  string,
  {
    returnPath: string | null;
    binding: Record<string, string>;
    consumed: boolean;
  }
>();
const seenJtis = new Set<string>();
let stateCounter = 0;

vi.mock("h3", () => ({
  deleteCookie: (event: any, name: string) => {
    delete event.cookies[name];
  },
  getCookie: (event: any, name: string) => event.cookies?.[name],
  getHeader: (event: any, name: string) =>
    event.headers?.[name.toLowerCase()] ?? event.headers?.[name],
  getMethod: (event: any) => event.method ?? "GET",
  setCookie: (event: any, name: string, value: string, options?: any) => {
    event.cookies ??= {};
    event.cookies[name] = value;
    event.cookieOptions ??= {};
    event.cookieOptions[name] = options;
  },
}));

vi.mock("./auth.js", () => ({
  getSession: (...args: any[]) => getSessionMock(...args),
  isExpectedAuthFailure: (error: any) =>
    /already\s+exists|user\s+already/i.test(String(error?.message ?? "")),
  safeReturnPath: (raw: string | null | undefined) => {
    if (!raw) return "/";
    try {
      const url = new URL(raw, "http://safe.invalid");
      return url.origin === "http://safe.invalid"
        ? url.pathname + url.search + url.hash
        : "/";
    } catch {
      return "/";
    }
  },
}));
vi.mock("./google-oauth.js", () => ({
  createOAuthSession: (...args: any[]) => createOAuthSessionMock(...args),
  getAppUrl: (event: any, path: string) =>
    `https://${event.headers?.host ?? "mail.agent-native.com"}${path}`,
  getOrigin: (event: any) => {
    const host = event.headers?.host ?? "mail.agent-native.com";
    const configuredOrigin = process.env.APP_URL ?? process.env.BETTER_AUTH_URL;
    if (configuredOrigin) {
      try {
        if (
          new URL(`https://${host}`).origin !== new URL(configuredOrigin).origin
        ) {
          return new URL(configuredOrigin).origin;
        }
      } catch {
        // Fall through to the request origin for malformed test config.
      }
    }
    return `https://${host}`;
  },
}));
vi.mock("../org/auth-policy.js", () => ({
  GOOGLE_AUTH_REQUIRED_MESSAGE: "Google sign-in is required.",
  authProviderRequiredMessage: (provider: string) =>
    provider.startsWith("sso:")
      ? "Single sign-on is required."
      : "Google sign-in is required.",
  getRequiredAuthProviderForEmail: (...args: any[]) =>
    googleAuthRequiredMock(...args).then((required) =>
      typeof required === "string" ? required : required ? "google" : null,
    ),
  isGoogleSignInRequiredForEmail: (...args: any[]) =>
    googleAuthRequiredMock(...args),
}));
vi.mock("./better-auth-instance.js", () => ({
  getAuthSecret: () => "test-auth-secret",
  getBetterAuth: async () => ({
    api: { signUpEmail: (...args: any[]) => signUpEmailMock(...args) },
  }),
  getBetterAuthInternalAdapter: async () => ({
    findUserByEmail: (...args: any[]) => findUserByEmailMock(...args),
    linkAccount: (...args: any[]) => linkAccountMock(...args),
    updateUser: (...args: any[]) => updateUserMock(...args),
  }),
}));
const membershipsMock = vi.fn(
  async (
    _email: string,
    _options?: { fresh?: boolean },
  ): Promise<Array<{ orgId: string }> | null> => [{ orgId: "org-1" }],
);
vi.mock("../org/context.js", () => ({
  listOrgMemberships: (email: string, options?: { fresh?: boolean }) =>
    membershipsMock(email, options),
}));
const provisionFederatedOrganizationMock = vi.fn(async () => "linked");
vi.mock("../org/federation.js", () => ({
  provisionFederatedOrganization: (...args: any[]) =>
    provisionFederatedOrganizationMock(...args),
}));
vi.mock("../org/accept-pending.js", () => ({
  acceptPendingInvitationsForEmail: (...args: any[]) =>
    acceptPendingInvitationsForEmailMock(...args),
}));
vi.mock("./identity-sso-store.js", () => ({
  CANONICAL_IDENTITY_SSO_HUB_URL: "https://dispatch.agent-native.com",
  NETLIFY_PREVIEW_IDENTITY_SSO_HUB_URL:
    "https://beta.dispatch.agent-native.com",
  SSO_STATE_TTL_MS: 600_000,
  getIdentityHubUrl: () => {
    const raw = process.env.AGENT_NATIVE_IDENTITY_HUB_URL?.trim();
    if (!raw) return undefined;
    try {
      const url = new URL(raw);
      return `${url.protocol}//${url.host}${url.pathname}`.replace(/\/+$/, "");
    } catch {
      return undefined;
    }
  },
  isCanonicalAgentNativeAppRequest: (host: string, protocol: string) =>
    protocol === "https" &&
    ["mail.agent-native.com", "dispatch.agent-native.com"].includes(host),
  isCanonicalIdentitySsoClientRequest: (host: string, protocol: string) =>
    protocol === "https" && host === "mail.agent-native.com",
  isNetlifyDeployPermalinkIdentitySsoClientRequest: (
    host: string,
    protocol: string,
  ) =>
    protocol === "https" &&
    /^[a-f0-9]{24}--agent-native-[a-z0-9-]+\.netlify\.app$/.test(host ?? ""),
  isDesktopSsoUserAgent: (userAgent: string | undefined) =>
    /AgentNativeDesktop(?:SsoCanary)?\//i.test(userAgent ?? ""),
  isDesktopSsoCanaryUserAgent: (userAgent: string | undefined) =>
    /AgentNativeDesktopSsoCanary\//i.test(userAgent ?? ""),
  isIdentitySsoExplicitlyEnabled: () =>
    !!process.env.AGENT_NATIVE_IDENTITY_HUB_URL,
  isIdentitySsoEnabled: () => !!process.env.AGENT_NATIVE_IDENTITY_HUB_URL,
  isJtiReplayed: vi.fn(async (jti: string | undefined) => {
    if (!jti) return true;
    if (seenJtis.has(jti)) return true;
    seenJtis.add(jti);
    return false;
  }),
  createSsoState: vi.fn(async (input: any) => {
    const state = `state-${String(stateCounter++).padStart(37, "0")}`;
    states.set(state, {
      returnPath: input.returnPath,
      binding: {
        appId: input.appId,
        clientId: input.clientId,
        redirectUri: input.redirectUri,
        authority: input.authority,
        codeChallenge: input.codeChallenge,
      },
      consumed: false,
    });
    return state;
  }),
  consumeSsoState: vi.fn(async (state: string, expected: any) => {
    const row = states.get(state);
    if (!row || row.consumed) return { ok: false, returnPath: null };
    if (
      Object.entries(expected).some(
        ([key, value]) => row.binding[key] !== value,
      )
    ) {
      return { ok: false, returnPath: null };
    }
    row.consumed = true;
    return { ok: true, returnPath: row.returnPath };
  }),
}));

const {
  canIdentitySsoBootstrapBindingCookieReachHub,
  handleIdentitySso,
  isIdentitySsoBypassPath,
  resolveIdentityHubUrl,
} = await import("./identity-sso.js");

const HUB = "https://dispatch.agent-native.com";
const SECRET = "test-a2a-secret";
const CALLBACK =
  "https://mail.agent-native.com/_agent-native/identity/callback";

function event(path: string, options: any = {}): any {
  const staged: string[] = [];
  return {
    method: "GET",
    headers: {
      host: "mail.agent-native.com",
      "x-forwarded-proto": "https",
      "user-agent": "Mozilla/5.0 Chrome/140",
      ...(options.headers ?? {}),
    },
    node: { req: { url: path } },
    path,
    cookies: options.cookies ?? {},
    res: { headers: { getSetCookie: () => staged } },
  };
}

function challengeFor(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

async function signAssertion(
  claims: Record<string, unknown> = {},
  options: { secret?: string; issuer?: string; audience?: string } = {},
): Promise<string> {
  return new jose.SignJWT({
    scope: "identity",
    email: "alice@example.test",
    sub: "alice@example.test",
    identity_client_id: "mail",
    identity_authority: HUB,
    redirect_uri: CALLBACK,
    jti: "jti-1",
    ...claims,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(options.issuer ?? HUB)
    .setAudience(options.audience ?? CALLBACK)
    .setIssuedAt()
    .setExpirationTime("2m")
    .sign(new TextEncoder().encode(options.secret ?? SECRET));
}

async function startLogin(
  returnPath = "/inbox",
  options: { prompt?: string } = {},
) {
  const query = new URLSearchParams({ return: returnPath });
  if (options.prompt) query.set("prompt", options.prompt);
  const loginEvent = event(`/_agent-native/identity/login?${query.toString()}`);
  const response = await handleIdentitySso(loginEvent, "/login");
  const location = new URL(response.headers.get("Location")!);
  const state = location.searchParams.get("state")!;
  const verifier = Object.values(loginEvent.cookies)[0] as string;
  return { loginEvent, response, location, state, verifier };
}

beforeEach(() => {
  states.clear();
  seenJtis.clear();
  adapterUsers.length = 0;
  stateCounter = 0;
  getSessionMock.mockReset().mockResolvedValue(null);
  membershipsMock.mockReset().mockResolvedValue([{ orgId: "org-1" }]);
  provisionFederatedOrganizationMock.mockClear();
  createOAuthSessionMock.mockClear();
  signUpEmailMock.mockClear();
  googleAuthRequiredMock.mockReset().mockResolvedValue(false);
  linkAccountMock.mockClear();
  findUserByEmailMock.mockClear();
  updateUserMock.mockClear();
  acceptPendingInvitationsForEmailMock.mockClear();
  process.env.A2A_SECRET = SECRET;
  process.env.AGENT_NATIVE_IDENTITY_HUB_URL = HUB;
  defineAppConfig({ app: { name: "mail" } });
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(JSON.stringify({ assertion: await signAssertion() }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    ),
  );
});

afterEach(() => {
  resetAppConfigForTests();
  vi.unstubAllEnvs();
  delete process.env.A2A_SECRET;
  delete process.env.AGENT_NATIVE_IDENTITY_HUB_URL;
  vi.unstubAllGlobals();
});

describe("identity SSO browser contract", () => {
  it("is a true no-op for self-hosted apps when the hub env is unset", async () => {
    delete process.env.AGENT_NATIVE_IDENTITY_HUB_URL;
    const response = await handleIdentitySso(
      event("/_agent-native/identity/login", {
        headers: { host: "workspace.example.test" },
      }),
      "/login",
    );
    expect(response.status).toBe(404);
    expect(createOAuthSessionMock).not.toHaveBeenCalled();
  });

  it("allows the packaged Desktop client to reach canonical apps without per-app env", async () => {
    delete process.env.AGENT_NATIVE_IDENTITY_HUB_URL;
    const request = event("/_agent-native/identity/login?return=/inbox", {
      headers: { "user-agent": "AgentNativeDesktop/1.0" },
    });
    getSessionMock.mockResolvedValue(null);
    const response = await handleIdentitySso(request, "/login");
    expect(resolveIdentityHubUrl(request)).toBe(HUB);
    expect(response.status).toBe(302);
  });

  it("does not make Dispatch federate to itself for the packaged Desktop client", async () => {
    delete process.env.AGENT_NATIVE_IDENTITY_HUB_URL;
    const request = event("/_agent-native/identity/login?return=/", {
      headers: {
        host: "dispatch.agent-native.com",
        "user-agent": "AgentNativeDesktopSsoCanary/1.0",
      },
    });

    expect(resolveIdentityHubUrl(request)).toBeUndefined();
    await expect(handleIdentitySso(request, "/login")).resolves.toMatchObject({
      status: 404,
    });
  });

  it("serves the Dispatch desktop completion page after ordinary sign-in", async () => {
    delete process.env.AGENT_NATIVE_IDENTITY_HUB_URL;
    getSessionMock.mockResolvedValue({ email: "alice@example.test" });
    const request = event(
      `/_agent-native/identity/desktop-complete?nonce=${"n".repeat(32)}`,
      {
        headers: {
          host: "dispatch.agent-native.com",
          "user-agent": "AgentNativeDesktopSsoCanary/1.0",
        },
      },
    );

    expect(resolveIdentityHubUrl(request)).toBeUndefined();
    const response = await handleIdentitySso(request, "/desktop-complete");

    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toContain("Signed in");
  });

  it("allows ordinary browsers to reach canonical apps without per-app env", async () => {
    delete process.env.AGENT_NATIVE_IDENTITY_HUB_URL;
    const request = event("/_agent-native/identity/login?return=/inbox");
    getSessionMock.mockResolvedValue(null);
    const response = await handleIdentitySso(request, "/login");
    expect(resolveIdentityHubUrl(request)).toBe(HUB);
    expect(response.status).toBe(302);
  });

  it("routes immutable Netlify deploys to the beta identity authority", () => {
    delete process.env.AGENT_NATIVE_IDENTITY_HUB_URL;
    const request = event("/_agent-native/identity/login?return=/inbox", {
      headers: {
        host: `${"a".repeat(24)}--agent-native-analytics.netlify.app`,
        "x-forwarded-proto": "https",
      },
    });

    expect(resolveIdentityHubUrl(request)).toBe(
      "https://beta.dispatch.agent-native.com",
    );
  });

  it("keeps an immutable preview origin in the callback binding", async () => {
    const previewHost = `${"b".repeat(24)}--agent-native-mail.netlify.app`;
    vi.stubEnv("APP_URL", "https://mail.agent-native.com");
    vi.stubEnv("BETTER_AUTH_URL", "https://mail.agent-native.com");
    const request = event("/_agent-native/identity/login?return=/inbox", {
      headers: { host: previewHost },
    });

    const response = await handleIdentitySso(request, "/login");
    const location = new URL(response.headers.get("Location")!);

    expect(location.searchParams.get("redirect_uri")).toBe(
      `https://${previewHost}${"/_agent-native/identity/callback"}`,
    );
  });

  it("starts an authorization-code + PKCE request without a browser JWT", async () => {
    const { response, location, verifier } = await startLogin();
    expect(response.status).toBe(302);
    expect(location.searchParams.get("response_type")).toBe("code");
    expect(location.searchParams.get("client_id")).toBe("mail");
    expect(location.searchParams.get("code_challenge_method")).toBe("S256");
    expect(location.searchParams.get("code_challenge")).toBe(
      challengeFor(verifier),
    );
    expect(location.searchParams.has("token")).toBe(false);
    expect(location.searchParams.has("id_token")).toBe(false);
  });

  it("keeps the mounted public prefix on the PKCE cookie and callback", async () => {
    vi.stubEnv("APP_BASE_PATH", "/mail");
    vi.stubEnv(
      "AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX",
      "/_platform",
    );

    const query = new URLSearchParams({ return: "/inbox" });
    const loginEvent = event(`/mail/_agent-native/identity/login?${query}`);
    const response = await handleIdentitySso(loginEvent, "/login");
    const location = new URL(response.headers.get("Location")!);
    const verifierCookie = Object.keys(loginEvent.cookies).find((name) =>
      name.startsWith("agent_native_sso_verifier_"),
    )!;

    expect(location.searchParams.get("redirect_uri")).toBe(
      "https://mail.agent-native.com/mail/_platform/identity/callback",
    );
    expect(loginEvent.cookieOptions[verifierCookie].path).toBe(
      "/mail/_platform/identity/callback",
    );
  });

  it("uses a source-origin bridge when the configured hub is on another site", async () => {
    vi.stubEnv(
      "AGENT_NATIVE_IDENTITY_HUB_URL",
      "https://identity.example.test",
    );
    vi.stubEnv("AGENT_NATIVE_IDENTITY_FEDERATION_SECRET", SECRET);
    getSessionMock.mockResolvedValue({ email: "alice@example.test" });
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          continue_url:
            "https://identity.example.test/_agent-native/identity/bootstrap/continue?handle=" +
            "h".repeat(43),
        }),
        { status: 200 },
      ),
    );

    const request = event("/_agent-native/identity/bootstrap?return=%2Fafter", {
      headers: { host: "workspace.example.test" },
    });
    const response = await handleIdentitySso(request, "/bootstrap");

    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain('id="identity-sso-bridge"');
    expect(body).toContain("source_origin");
    expect(request.cookies.an_identity_bootstrap_binding).toMatch(
      /^[A-Za-z0-9_-]{43}$/,
    );
    expect(
      canIdentitySsoBootstrapBindingCookieReachHub(
        request,
        "https://identity.example.test",
      ),
    ).toBe(false);
  });

  it("preserves prompt=none for silent browser probes", async () => {
    const { response, location } = await startLogin("/inbox", {
      prompt: "none",
    });

    expect(response.status).toBe(302);
    expect(location.searchParams.get("prompt")).toBe("none");
  });

  it("returns a silent-provider error to local sign-in without an error page", async () => {
    const { loginEvent, state } = await startLogin("/welcome", {
      prompt: "none",
    });
    const response = await handleIdentitySso(
      event(
        `/_agent-native/identity/callback?error=login_required&state=${state}`,
        { cookies: { ...loginEvent.cookies } },
      ),
      "/callback",
    );

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe(
      "/sign-in?sso=unavailable&return=%2Fwelcome",
    );
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it("rejects an absent account in existing-accounts-only mode without writes", async () => {
    defineAppConfig({
      app: { name: "mail" },
      auth: { identitySsoExistingAccountsOnly: true },
    });
    const { loginEvent, state } = await startLogin();
    const response = await handleIdentitySso(
      event(
        `/_agent-native/identity/callback?code=${"c".repeat(43)}&state=${state}`,
        { cookies: { ...loginEvent.cookies } },
      ),
      "/callback",
    );
    expect(createOAuthSessionMock).not.toHaveBeenCalled();
    expect(signUpEmailMock).not.toHaveBeenCalled();
    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe(
      "/sign-in?sso=unavailable&return=%2Finbox",
    );
  });

  it.each<
    [
      string,
      {
        emailVerified: boolean;
        twoFactorEnabled?: boolean;
        accounts?: Array<{ providerId: string; accountId: string }>;
      },
      Array<{ orgId: string }> | null,
      { email: string } | null,
    ]
  >([
    [
      "unverified account",
      { emailVerified: false },
      [{ orgId: "org-1" }],
      null,
    ],
    [
      "MFA account",
      { emailVerified: true, twoFactorEnabled: true },
      [{ orgId: "org-1" }],
      null,
    ],
    ["missing membership", { emailVerified: true }, [], null],
    ["unreadable membership", { emailVerified: true }, null, null],
    [
      "conflicting link",
      {
        emailVerified: true,
        accounts: [{ providerId: "agent-native", accountId: "other" }],
      },
      [{ orgId: "org-1" }],
      null,
    ],
    [
      "different browser session",
      { emailVerified: true },
      [{ orgId: "org-1" }],
      { email: "bob@example.test" },
    ],
  ])(
    "rejects %s without mutations",
    async (_label, props, memberships, current) => {
      defineAppConfig({
        app: { name: "mail" },
        auth: { identitySsoExistingAccountsOnly: true },
      });
      adapterUsers.push({
        id: "alice",
        email: "alice@example.test",
        accounts: [],
        ...props,
      });
      membershipsMock.mockResolvedValue(memberships);
      const { loginEvent, state } = await startLogin();
      getSessionMock.mockResolvedValue(current);
      await handleIdentitySso(
        event(
          `/_agent-native/identity/callback?code=${"c".repeat(43)}&state=${state}`,
          { cookies: { ...loginEvent.cookies } },
        ),
        "/callback",
      );
      expect(createOAuthSessionMock).not.toHaveBeenCalled();
      expect(signUpEmailMock).not.toHaveBeenCalled();
      expect(linkAccountMock).not.toHaveBeenCalled();
      expect(updateUserMock).not.toHaveBeenCalled();
      expect(acceptPendingInvitationsForEmailMock).not.toHaveBeenCalled();
      expect(provisionFederatedOrganizationMock).not.toHaveBeenCalled();
    },
  );

  it("admits an existing verified member without provisioning even with org claims", async () => {
    defineAppConfig({
      app: { name: "mail" },
      auth: { identitySsoExistingAccountsOnly: true },
    });
    adapterUsers.push({
      id: "alice",
      email: "alice@example.test",
      emailVerified: true,
      accounts: [],
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              assertion: await signAssertion({
                org_id: "other",
                org_name: "Other",
                org_role: "owner",
              }),
            }),
            { status: 200 },
          ),
      ),
    );
    const { loginEvent, state } = await startLogin();
    const response = await handleIdentitySso(
      event(
        `/_agent-native/identity/callback?code=${"c".repeat(43)}&state=${state}`,
        { cookies: { ...loginEvent.cookies } },
      ),
      "/callback",
    );
    expect(response.status).toBe(302);
    expect(createOAuthSessionMock).toHaveBeenCalledOnce();
    expect(membershipsMock).toHaveBeenCalledWith("alice@example.test", {
      fresh: true,
    });
    expect(signUpEmailMock).not.toHaveBeenCalled();
    expect(linkAccountMock).not.toHaveBeenCalled();
    expect(updateUserMock).not.toHaveBeenCalled();
    expect(acceptPendingInvitationsForEmailMock).not.toHaveBeenCalled();
    expect(provisionFederatedOrganizationMock).not.toHaveBeenCalled();
  });

  it("rejects bootstrap activation before creating a local session", async () => {
    defineAppConfig({
      app: { name: "mail" },
      auth: { identitySsoExistingAccountsOnly: true },
    });
    adapterUsers.push({
      id: "alice",
      email: "alice@example.test",
      emailVerified: true,
      accounts: [],
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              assertion: await signAssertion(),
              bootstrap_activation: "a".repeat(43),
            }),
            { status: 200 },
          ),
      ),
    );
    const { loginEvent, state } = await startLogin();
    await handleIdentitySso(
      event(
        `/_agent-native/identity/callback?code=${"c".repeat(43)}&state=${state}`,
        { cookies: { ...loginEvent.cookies } },
      ),
      "/callback",
    );
    expect(createOAuthSessionMock).not.toHaveBeenCalled();
  });

  it("refuses bootstrap in existing-accounts-only mode", async () => {
    defineAppConfig({
      app: { name: "mail" },
      auth: { identitySsoExistingAccountsOnly: true },
    });
    expect(
      (
        await handleIdentitySso(
          event("/_agent-native/identity/bootstrap"),
          "/bootstrap",
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await handleIdentitySso(
          event("/_agent-native/identity/bootstrap/binding"),
          "/bootstrap/binding",
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await handleIdentitySso(
          event("/_agent-native/identity/bootstrap/binding"),
          "/_agent-native/identity/bootstrap/binding",
        )
      ).status,
    ).toBe(404);
  });

  it("exchanges the code server-to-server, binds state/PKCE, and links the verified email", async () => {
    const { loginEvent, state, verifier } = await startLogin("/welcome");
    const code = "c".repeat(43);
    const callbackEvent = event(
      `/_agent-native/identity/callback?code=${code}&state=${state}`,
      {
        cookies: { ...loginEvent.cookies },
      },
    );
    const response = await handleIdentitySso(callbackEvent, "/callback");
    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("/welcome");
    expect(vi.mocked(fetch)).toHaveBeenCalledWith(
      `${HUB}/_agent-native/identity/token`,
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining(`\"code_verifier\":\"${verifier}\"`),
      }),
    );
    const body = JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string);
    expect(body).toMatchObject({
      code,
      state,
      app_id: "mail",
      client_id: "mail",
      redirect_uri: CALLBACK,
    });
    expect(createOAuthSessionMock).toHaveBeenCalledWith(
      expect.anything(),
      "alice@example.test",
      expect.objectContaining({ hasProductionSession: false }),
    );
  });

  it("hands the callback request to the organization it activates from a signed org context", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              assertion: await signAssertion({
                jti: "jti-org-context",
                org_id: "dispatch-org-1",
                org_name: "Example Org",
                org_role: "member",
              }),
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
      ),
    );
    const { loginEvent, state } = await startLogin("/welcome");
    const callbackEvent = event(
      `/_agent-native/identity/callback?code=${"o".repeat(43)}&state=${state}`,
      { cookies: { ...loginEvent.cookies } },
    );

    const response = await handleIdentitySso(callbackEvent, "/callback");

    expect(response.status).toBe(302);
    expect(provisionFederatedOrganizationMock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "dispatch-org-1",
        role: "member",
        email: "alice@example.test",
      }),
      { event: callbackEvent },
    );
  });

  it("rejects code replay, missing PKCE, bad assertion binding, and legacy token query params", async () => {
    const { loginEvent, state } = await startLogin();
    const code = "d".repeat(43);
    const first = await handleIdentitySso(
      event(`/_agent-native/identity/callback?code=${code}&state=${state}`, {
        cookies: { ...loginEvent.cookies },
      }),
      "/callback",
    );
    expect(first.status).toBe(302);
    const replay = await handleIdentitySso(
      event(`/_agent-native/identity/callback?code=${code}&state=${state}`, {
        cookies: { ...loginEvent.cookies },
      }),
      "/callback",
    );
    expect(replay.status).toBe(400);

    const missingCode = await handleIdentitySso(
      event(`/_agent-native/identity/callback?token=legacy&state=${state}`),
      "/callback",
    );
    expect(missingCode.status).toBe(400);

    const { loginEvent: badLogin, state: badState } = await startLogin();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              assertion: await signAssertion({
                identity_client_id: "calendar",
              }),
            }),
            { status: 200 },
          ),
      ),
    );
    const badAssertion = await handleIdentitySso(
      event(
        `/_agent-native/identity/callback?code=${"e".repeat(43)}&state=${badState}`,
        {
          cookies: { ...badLogin.cookies },
        },
      ),
      "/callback",
    );
    expect(badAssertion.status).toBe(400);
  });

  it("preserves the local Google-required organization policy", async () => {
    googleAuthRequiredMock.mockResolvedValue(true);
    const { loginEvent, state } = await startLogin();
    const response = await handleIdentitySso(
      event(
        `/_agent-native/identity/callback?code=${"h".repeat(43)}&state=${state}`,
        {
          cookies: { ...loginEvent.cookies },
        },
      ),
      "/callback",
    );
    expect(response.status).toBe(400);
    expect(await response.text()).toContain("Google sign-in is required.");
    expect(signUpEmailMock).not.toHaveBeenCalled();
    expect(createOAuthSessionMock).not.toHaveBeenCalled();
  });

  it("accepts a signed Google-backed assertion for a Google-required organization", async () => {
    googleAuthRequiredMock.mockResolvedValue(true);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              assertion: await signAssertion({
                identity_auth_provider: "google",
              }),
            }),
            { status: 200 },
          ),
      ),
    );
    const { loginEvent, state } = await startLogin();
    const response = await handleIdentitySso(
      event(
        `/_agent-native/identity/callback?code=${"i".repeat(43)}&state=${state}`,
        {
          cookies: { ...loginEvent.cookies },
        },
      ),
      "/callback",
    );
    expect(response.status).toBe(302);
    expect(createOAuthSessionMock).toHaveBeenCalledWith(
      expect.anything(),
      "alice@example.test",
      expect.objectContaining({
        authProvider: "google",
        hasProductionSession: false,
      }),
    );
  });

  it("preserves the asserted SSO provider for an SSO-required organization", async () => {
    googleAuthRequiredMock.mockImplementation(async () => "sso:okta");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              assertion: await signAssertion({
                identity_auth_provider: "sso:okta",
              }),
            }),
            { status: 200 },
          ),
      ),
    );
    const { loginEvent, state } = await startLogin();
    const response = await handleIdentitySso(
      event(
        `/_agent-native/identity/callback?code=${"s".repeat(43)}&state=${state}`,
        { cookies: { ...loginEvent.cookies } },
      ),
      "/callback",
    );

    expect(response.status).toBe(302);
    expect(createOAuthSessionMock).toHaveBeenCalledWith(
      expect.anything(),
      "alice@example.test",
      expect.objectContaining({ authProvider: "sso:okta" }),
    );
  });
});

describe("additive JIT linking", () => {
  it("fails closed when the initial local account lookup is unavailable", async () => {
    findUserByEmailMock.mockRejectedValueOnce(new Error("database offline"));
    const { loginEvent, state } = await startLogin();
    const response = await handleIdentitySso(
      event(
        `/_agent-native/identity/callback?code=${"j".repeat(43)}&state=${state}`,
        { cookies: { ...loginEvent.cookies } },
      ),
      "/callback",
    );

    expect(response.status).toBe(400);
    expect(signUpEmailMock).not.toHaveBeenCalled();
    expect(createOAuthSessionMock).not.toHaveBeenCalled();
  });

  it("fails closed when the post-signup local account lookup is unavailable", async () => {
    findUserByEmailMock
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error("database offline"));
    const { loginEvent, state } = await startLogin();
    const response = await handleIdentitySso(
      event(
        `/_agent-native/identity/callback?code=${"k".repeat(43)}&state=${state}`,
        { cookies: { ...loginEvent.cookies } },
      ),
      "/callback",
    );

    expect(response.status).toBe(400);
    expect(signUpEmailMock).toHaveBeenCalledTimes(1);
    expect(createOAuthSessionMock).not.toHaveBeenCalled();
  });

  it("keeps an existing local user and adds only the inert provider link", async () => {
    adapterUsers.push({
      id: "existing-1",
      email: "alice@example.test",
      accounts: [{ providerId: "credential", accountId: "alice@example.test" }],
    });
    const { loginEvent, state } = await startLogin();
    const response = await handleIdentitySso(
      event(
        `/_agent-native/identity/callback?code=${"f".repeat(43)}&state=${state}`,
        {
          cookies: { ...loginEvent.cookies },
        },
      ),
      "/callback",
    );
    expect(response.status).toBe(302);
    expect(signUpEmailMock).not.toHaveBeenCalled();
    expect(linkAccountMock).toHaveBeenCalledWith({
      userId: "existing-1",
      providerId: "agent-native",
      accountId: "alice@example.test",
    });
  });

  async function signInWithAuthorityName(name: string, code: string) {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ assertion: await signAssertion({ name }) }),
            { status: 200 },
          ),
      ),
    );
    const { loginEvent, state } = await startLogin();
    return handleIdentitySso(
      event(
        `/_agent-native/identity/callback?code=${code.repeat(43)}&state=${state}`,
        { cookies: { ...loginEvent.cookies } },
      ),
      "/callback",
    );
  }

  it("replaces an email-derived placeholder name with the authority's display name", async () => {
    adapterUsers.push({
      id: "existing-1",
      email: "alice@example.test",
      name: "alice",
      accounts: [],
    });

    const response = await signInWithAuthorityName("Alice Buster", "p");

    expect(response.status).toBe(302);
    expect(updateUserMock).toHaveBeenCalledWith("existing-1", {
      name: "Alice Buster",
    });
  });

  it("keeps a name the person chose over the authority's display name", async () => {
    adapterUsers.push({
      id: "existing-1",
      email: "alice@example.test",
      name: "Ali",
      accounts: [],
    });

    const response = await signInWithAuthorityName("Alice Buster", "q");

    expect(response.status).toBe(302);
    expect(updateUserMock).not.toHaveBeenCalledWith(
      "existing-1",
      expect.objectContaining({ name: expect.anything() }),
    );
  });

  it("records the authority's Google-proved verification on a new user", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              assertion: await signAssertion({
                identity_auth_provider: "google",
              }),
            }),
            { status: 200 },
          ),
      ),
    );
    const { loginEvent, state } = await startLogin();
    const response = await handleIdentitySso(
      event(
        `/_agent-native/identity/callback?code=${"m".repeat(43)}&state=${state}`,
        { cookies: { ...loginEvent.cookies } },
      ),
      "/callback",
    );

    expect(response.status).toBe(302);
    expect(updateUserMock).toHaveBeenCalledWith(
      "created-alice@example.test",
      expect.objectContaining({ emailVerified: true }),
    );
    expect(acceptPendingInvitationsForEmailMock).toHaveBeenCalledWith(
      "alice@example.test",
    );
  });

  it("leaves the row unverified when invitation reconciliation fails, so the next login retries", async () => {
    acceptPendingInvitationsForEmailMock.mockRejectedValueOnce(
      new Error("org database offline"),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              assertion: await signAssertion({
                identity_auth_provider: "google",
              }),
            }),
            { status: 200 },
          ),
      ),
    );
    const { loginEvent, state } = await startLogin();
    const response = await handleIdentitySso(
      event(
        `/_agent-native/identity/callback?code=${"o".repeat(43)}&state=${state}`,
        { cookies: { ...loginEvent.cookies } },
      ),
      "/callback",
    );

    expect(response.status).toBe(302);
    expect(createOAuthSessionMock).toHaveBeenCalled();
    expect(updateUserMock).not.toHaveBeenCalled();
    expect(
      adapterUsers.find((user) => user.email === "alice@example.test")
        ?.emailVerified,
    ).not.toBe(true);
  });

  it("leaves the row unverified when the authority proved no email control", async () => {
    const { loginEvent, state } = await startLogin();
    const response = await handleIdentitySso(
      event(
        `/_agent-native/identity/callback?code=${"n".repeat(43)}&state=${state}`,
        { cookies: { ...loginEvent.cookies } },
      ),
      "/callback",
    );

    expect(response.status).toBe(302);
    expect(updateUserMock).not.toHaveBeenCalled();
    expect(acceptPendingInvitationsForEmailMock).not.toHaveBeenCalled();
  });

  it("creates a new user with a random unusable credential", async () => {
    signUpEmailMock.mockImplementation(async ({ body }: any) => {
      adapterUsers.push({
        id: "new-1",
        email: body.email,
        accounts: [{ providerId: "credential", accountId: body.email }],
      });
      return {};
    });
    const { loginEvent, state } = await startLogin();
    const response = await handleIdentitySso(
      event(
        `/_agent-native/identity/callback?code=${"g".repeat(43)}&state=${state}`,
        {
          cookies: { ...loginEvent.cookies },
        },
      ),
      "/callback",
    );
    expect(response.status).toBe(302);
    const password = signUpEmailMock.mock.calls[0][0].body.password;
    expect(password).toMatch(/^an-sso_[A-Za-z0-9_-]{43}$/);
    expect(password).not.toContain(SECRET);
  });
});

describe("route boundaries", () => {
  it("bypasses auth for both browser bootstrap hops", () => {
    expect(
      isIdentitySsoBypassPath("/_agent-native/identity/bootstrap/binding"),
    ).toBe(true);
    expect(
      isIdentitySsoBypassPath("/_agent-native/identity/bootstrap/continue"),
    ).toBe(true);
    expect(
      isIdentitySsoBypassPath("/_agent-native/identity/bootstrap/activate"),
    ).toBe(true);
  });

  it("does not bypass auth for the Desktop completion page", () => {
    expect(
      isIdentitySsoBypassPath("/_agent-native/identity/desktop-complete"),
    ).toBe(false);
  });
});
