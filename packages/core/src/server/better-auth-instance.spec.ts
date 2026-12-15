import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { convertSetCookieToCookie, getTestInstance } from "better-auth/test";
import {
  describe,
  it,
  expect,
  afterAll,
  beforeAll,
  beforeEach,
  afterEach,
  vi,
} from "vitest";

const mockAcceptPendingInvitationsForEmail = vi.hoisted(() => vi.fn());
const mockLoadOptionalPeer = vi.hoisted(() => vi.fn());

vi.mock("../org/accept-pending.js", () => ({
  acceptPendingInvitationsForEmail: mockAcceptPendingInvitationsForEmail,
}));

vi.mock("../shared/optional-peer.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../shared/optional-peer.js")>()),
  loadOptionalPeer: mockLoadOptionalPeer,
}));

import { getAppConfig, resetAppConfigForTests } from "../app-config/index.js";
import { closeDbExec, resumePgliteClientAccess } from "../db/client.js";
import { DEPLOY_SETTINGS_REQUIRED_CODE } from "../shared/runtime-config.js";
import {
  desktopMagicLinkLandingUrl,
  ensureGoogleAuthIdentityWithAdapter,
  getBetterAuth,
  getBetterAuthSync,
  getAuthSecret,
  normalizeBetterAuthInternalAdapter,
  resetBetterAuth,
  trackAuthEmailDeliveries,
  withBetterAuthActionSession,
  type BetterAuthInternalAdapter,
} from "./better-auth-instance.js";
import { deriveServerSecret } from "./derived-secret.js";

mockLoadOptionalPeer.mockImplementation(
  (_packageName: string, load: () => Promise<unknown>) => load(),
);

async function withSsoPglite(appRoot: string, run: () => Promise<void>) {
  const previousCwd = process.cwd();
  try {
    process.chdir(appRoot);
    vi.stubEnv("DATABASE_URL", `pglite:${path.join(appRoot, "pglite")}`);
    vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-".repeat(5));
    vi.stubEnv("AUTH_SSO", "1");
    resetAppConfigForTests();
    expect(getAppConfig().access.sso.enabled).toBe(true);
    await resetBetterAuth();
    await run();
  } finally {
    await closeDbExec();
    resumePgliteClientAccess();
    await resetBetterAuth();
    resetAppConfigForTests();
    vi.unstubAllEnvs();
    process.chdir(previousCwd);
  }
}

describe("Better Auth initialization during PGlite shutdown", () => {
  let appRoot = "";

  beforeAll(async () => {
    appRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "better-auth-pglite-close-race-"),
    );
    await withSsoPglite(appRoot, async () => {
      await getBetterAuth();
    });
  });

  afterAll(() => {
    fs.rmSync(appRoot, { recursive: true, force: true });
  });

  it("does not publish a pre-close instance over the replacement initialization", async () => {
    const pendingSsoLoads: Array<() => void> = [];
    mockLoadOptionalPeer.mockImplementation(
      (packageName: string, load: () => Promise<unknown>) => {
        if (packageName !== "@better-auth/sso") return load();
        return new Promise((resolve, reject) => {
          pendingSsoLoads.push(() => {
            void load().then(resolve, reject);
          });
        });
      },
    );

    try {
      await withSsoPglite(appRoot, async () => {
        const staleInitialization = getBetterAuth();
        staleInitialization.catch(() => {});
        await vi.waitFor(() => expect(pendingSsoLoads).toHaveLength(1), {
          timeout: 30_000,
        });

        await closeDbExec();
        resumePgliteClientAccess();

        const currentInitialization = getBetterAuth();
        currentInitialization.catch(() => {});
        await vi.waitFor(() => expect(pendingSsoLoads).toHaveLength(2), {
          timeout: 30_000,
        });

        pendingSsoLoads[1]();
        const currentAuth = await currentInitialization;
        expect(getBetterAuthSync()).toBe(currentAuth);

        pendingSsoLoads[0]();
        await expect(staleInitialization).rejects.toThrow(
          /initialization was invalidated before it completed/,
        );
        expect(getBetterAuthSync()).toBe(currentAuth);

        const concurrentInitialization = getBetterAuth();
        expect(pendingSsoLoads).toHaveLength(2);
        await expect(concurrentInitialization).resolves.toBe(currentAuth);
        expect(getBetterAuthSync()).toBe(currentAuth);
      });
    } finally {
      mockLoadOptionalPeer.mockReset();
      mockLoadOptionalPeer.mockImplementation(
        (_packageName: string, load: () => Promise<unknown>) => load(),
      );
    }
  }, 60_000);
});

describe("desktopMagicLinkLandingUrl", () => {
  it("moves only desktop verification links behind a non-consuming landing page", () => {
    const verificationURL = new URL(
      "https://dispatch.agent-native.com/_agent-native/auth/ba/magic-link/verify",
    );
    verificationURL.searchParams.set("token", "magic-token");
    verificationURL.searchParams.set(
      "callbackURL",
      "/_agent-native/auth/magic-link/desktop-callback?flow_id=flow-1&verifier=verifier-1",
    );
    verificationURL.searchParams.set(
      "newUserCallbackURL",
      "/_agent-native/auth/magic-link/new-user?return=%2F",
    );

    const landingURL = desktopMagicLinkLandingUrl(verificationURL.toString());
    expect(landingURL).toBeTruthy();
    const parsedLandingURL = new URL(landingURL!);
    expect(parsedLandingURL.pathname).toBe(
      "/_agent-native/auth/magic-link/desktop-landing",
    );
    expect(parsedLandingURL.searchParams.get("token")).toBe("magic-token");
    expect(parsedLandingURL.searchParams.get("callbackURL")).toContain(
      "desktop-callback?flow_id=flow-1&verifier=verifier-1",
    );
    expect(parsedLandingURL.searchParams.get("newUserCallbackURL")).toContain(
      "magic-link/new-user",
    );
  });

  it("leaves ordinary web links and cross-origin callbacks unchanged", () => {
    const ordinaryURL =
      "https://dispatch.agent-native.com/_agent-native/auth/ba/magic-link/verify?token=magic-token&callbackURL=%2F";
    expect(desktopMagicLinkLandingUrl(ordinaryURL)).toBeUndefined();

    const externalCallbackURL = new URL(ordinaryURL);
    externalCallbackURL.searchParams.set(
      "callbackURL",
      "https://evil.example/_agent-native/auth/magic-link/desktop-callback?flow_id=flow-1&verifier=verifier-1",
    );
    expect(
      desktopMagicLinkLandingUrl(externalCallbackURL.toString()),
    ).toBeUndefined();
  });
});

describe("resolveAuthSecret", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.BETTER_AUTH_SECRET;
    delete process.env.A2A_SECRET;
    delete process.env.AGENT_NATIVE_WORKSPACE;
    delete process.env.VITE_AGENT_NATIVE_WORKSPACE;
    delete process.env.AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT;
    delete process.env.SENTRY_ENVIRONMENT;
    delete process.env.NODE_ENV;
  });

  afterEach(() => {
    for (const key of Object.keys(process.env)) {
      if (!(key in originalEnv)) delete process.env[key];
    }
    Object.assign(process.env, originalEnv);
  });

  it("returns the env var when set", () => {
    process.env.BETTER_AUTH_SECRET = "explicit-secret";
    expect(getAuthSecret()).toBe("explicit-secret");
  });

  it("throws in production when BETTER_AUTH_SECRET is missing", () => {
    process.env.NODE_ENV = "production";
    expect(() => getAuthSecret()).toThrow(/BETTER_AUTH_SECRET is not set/);
  });

  // The fallback auth routes turn this code into the sign-in page's setup
  // guidance instead of a generic failure.
  it("carries the deploy-settings code on the refusal", () => {
    process.env.NODE_ENV = "production";
    let thrown: unknown;
    try {
      getAuthSecret();
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toMatchObject({
      name: "MissingAuthSecretError",
      code: DEPLOY_SETTINGS_REQUIRED_CODE,
    });
  });

  it("rethrows one refusal per process instead of building one per request", () => {
    process.env.NODE_ENV = "production";
    const refusals = [0, 1, 2].map(() => {
      try {
        getAuthSecret();
      } catch (error) {
        return error;
      }
      return undefined;
    });
    expect(refusals[0]).toMatchObject({ name: "MissingAuthSecretError" });
    expect(new Set(refusals).size).toBe(1);

    process.env.BETTER_AUTH_SECRET = "configured-later";
    expect(getAuthSecret()).toBe("configured-later");
  });

  it.each(["beta", "preview", "production"])(
    "never persists a generated secret in %s",
    (environment) => {
      process.env.NODE_ENV = "development";
      process.env.AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT = environment;
      expect(() => getAuthSecret()).toThrow(/BETTER_AUTH_SECRET is not set/);
    },
  );

  it("does not let Sentry metadata weaken the production guard", () => {
    process.env.NODE_ENV = "production";
    process.env.SENTRY_ENVIRONMENT = "development";
    expect(() => getAuthSecret()).toThrow(/BETTER_AUTH_SECRET is not set/);
  });

  it("allows the dedicated deployment setting to opt into local development", () => {
    process.env.NODE_ENV = "production";
    process.env.AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT = "local";
    const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), "dev-auth-secret-"));
    const cwd = vi.spyOn(process, "cwd").mockReturnValue(appRoot);
    try {
      // Opting in must not throw like production does: it mints a random
      // 32-byte secret, persists it under the app root, and keeps returning
      // that same value.
      const secret = getAuthSecret();
      const secretFile = path.join(appRoot, ".agent-native", "dev-auth-secret");
      expect(secret).toMatch(/^[0-9a-f]{64}$/);
      expect(fs.readFileSync(secretFile, "utf8").trim()).toBe(secret);
      expect(getAuthSecret()).toBe(secret);
    } finally {
      cwd.mockRestore();
      fs.rmSync(appRoot, { recursive: true, force: true });
    }
  });

  it("derives a production workspace auth secret from A2A_SECRET", () => {
    process.env.NODE_ENV = "production";
    process.env.AGENT_NATIVE_WORKSPACE = "1";
    process.env.A2A_SECRET = "workspace-root-secret";

    expect(getAuthSecret()).toBe(
      deriveServerSecret("workspace-root-secret", "better-auth"),
    );
    expect(getAuthSecret()).not.toBe("workspace-root-secret");
  });

  it("derives a production workspace auth secret for boolean workspace flags", () => {
    process.env.NODE_ENV = "production";
    process.env.AGENT_NATIVE_WORKSPACE = "true";
    process.env.A2A_SECRET = "workspace-root-secret";

    expect(getAuthSecret()).toBe(
      deriveServerSecret("workspace-root-secret", "better-auth"),
    );
  });

  it("includes a sample value and openssl command in the prod error", () => {
    process.env.NODE_ENV = "production";
    expect(() => getAuthSecret()).toThrow(/openssl rand -hex 32/);
  });

  it("persists and reuses a generated secret in local development", () => {
    process.env.NODE_ENV = "development";
    const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), "dev-auth-secret-"));
    const cwd = vi.spyOn(process, "cwd").mockReturnValue(appRoot);
    try {
      const first = getAuthSecret();
      const secretFile = path.join(appRoot, ".agent-native", "dev-auth-secret");
      expect(fs.readFileSync(secretFile, "utf8").trim()).toBe(first);
      expect(getAuthSecret()).toBe(first);
    } finally {
      cwd.mockRestore();
      fs.rmSync(appRoot, { recursive: true, force: true });
    }
  });

  // SECURITY (audit 09 LOW-2): the dev-mode fallback used to chain to
  // GOOGLE_CLIENT_SECRET, ACCESS_TOKEN, and a hardcoded literal. All
  // three were dropped — the fallback now mints a random in-memory
  // secret only when the filesystem is unwritable. These tests verify
  // that even with those legacy env vars set, the resolved secret is
  // not either of them or the legacy literal.
  it("never returns the legacy hardcoded fallback string", () => {
    process.env.NODE_ENV = "development";
    delete process.env.BETTER_AUTH_SECRET;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.ACCESS_TOKEN;
    const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), "dev-auth-secret-"));
    const cwd = vi.spyOn(process, "cwd").mockReturnValue(appRoot);
    try {
      const secret = getAuthSecret();
      expect(secret).not.toBe("agent-native-local-dev-secret-k9x2m7q4w8");
    } finally {
      cwd.mockRestore();
      fs.rmSync(appRoot, { recursive: true, force: true });
    }
  });
});

describe("ensureGoogleAuthIdentityWithAdapter", () => {
  beforeEach(() => {
    mockAcceptPendingInvitationsForEmail.mockReset();
    mockAcceptPendingInvitationsForEmail.mockResolvedValue({
      accepted: [],
      activeOrgId: null,
    });
  });

  function adapterFor(user: any = null) {
    const linkAccount = vi.fn(async () => undefined);
    const replaceUnverifiedCredentialWithGoogle = vi.fn(async () => undefined);
    const createOAuthUser = vi.fn(async () => ({
      user: { id: "google-user" },
      account: {},
    }));
    const updateUser = vi.fn(async () => undefined);
    const adapter: BetterAuthInternalAdapter = {
      findUserByEmail: vi.fn(async () => user),
      linkAccount,
      createUser: vi.fn(async () => ({ id: "created-user" })),
      createOAuthUser,
      deleteSession: vi.fn(async () => undefined),
      findAccountByProviderId: vi.fn(async () => null),
      replaceUnverifiedCredentialWithGoogle,
      updateUser,
    };
    return {
      adapter,
      linkAccount,
      createOAuthUser,
      replaceUnverifiedCredentialWithGoogle,
      updateUser,
    };
  }

  it("rejects an existing Google account outside the deployment email domain", async () => {
    const previous = process.env.AUTH_ALLOWED_EMAIL_DOMAINS;
    process.env.AUTH_ALLOWED_EMAIL_DOMAINS = "builder.io";
    resetAppConfigForTests();
    const { adapter, linkAccount } = adapterFor();
    try {
      await expect(
        ensureGoogleAuthIdentityWithAdapter(adapter, {
          email: "outside@example.test",
          accountId: "google-sub-qa",
        }),
      ).rejects.toThrow("Account domain is not allowed");
      expect(adapter.findUserByEmail).not.toHaveBeenCalled();
      expect(linkAccount).not.toHaveBeenCalled();
    } finally {
      if (previous === undefined) delete process.env.AUTH_ALLOWED_EMAIL_DOMAINS;
      else process.env.AUTH_ALLOWED_EMAIL_DOMAINS = previous;
      resetAppConfigForTests();
    }
  });

  it("refreshes verification for an already-linked Google account", async () => {
    const { adapter, updateUser } = adapterFor({
      user: {
        id: "existing-user",
        email: "owner@example.com",
        emailVerified: false,
      },
      accounts: [{ providerId: "google", accountId: "google-sub-1" }],
    });
    await ensureGoogleAuthIdentityWithAdapter(adapter, {
      email: "owner@example.com",
      accountId: "google-sub-1",
    });
    expect(updateUser).toHaveBeenCalledWith("existing-user", {
      emailVerified: true,
    });
  });

  it("creates a verified canonical user and Google account", async () => {
    const { adapter, createOAuthUser } = adapterFor();

    const created = await ensureGoogleAuthIdentityWithAdapter(adapter, {
      email: "  Owner@Example.com ",
      accountId: "google-sub-1",
      name: "Owner",
    });

    expect(created).toBe(true);
    expect(createOAuthUser).toHaveBeenCalledWith(
      { email: "owner@example.com", name: "Owner", emailVerified: true },
      { providerId: "google", accountId: "google-sub-1" },
    );
  });

  it("reconciles pending invitations for a fallback-created Google user", async () => {
    const { adapter, createOAuthUser } = adapterFor();
    delete adapter.createOAuthUser;

    const created = await ensureGoogleAuthIdentityWithAdapter(adapter, {
      email: " Owner@Example.com ",
      accountId: "google-sub-1",
    });

    expect(created).toBe(true);
    expect(createOAuthUser).not.toHaveBeenCalled();
    expect(mockAcceptPendingInvitationsForEmail).toHaveBeenCalledWith(
      "owner@example.com",
    );
  });

  it("rechecks the Google account after a concurrent create race", async () => {
    const existing = {
      user: {
        id: "existing-user",
        email: "owner@example.com",
        emailVerified: true,
      },
      accounts: [],
    };
    const { adapter, createOAuthUser, linkAccount } = adapterFor();
    vi.mocked(adapter.findUserByEmail)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(existing);
    vi.mocked(adapter.findAccountByProviderId)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: "google-account",
        userId: "existing-user",
        providerId: "google",
        accountId: "google-sub-race",
      });
    createOAuthUser.mockRejectedValueOnce(new Error("email already exists"));

    const created = await ensureGoogleAuthIdentityWithAdapter(adapter, {
      email: "owner@example.com",
      accountId: "google-sub-race",
    });

    expect(created).toBe(false);
    expect(linkAccount).not.toHaveBeenCalled();
  });

  it("stores the connected Google profile image on a new canonical user", async () => {
    const { adapter, createOAuthUser } = adapterFor();

    await ensureGoogleAuthIdentityWithAdapter(adapter, {
      email: "owner@example.com",
      accountId: "google-sub-1",
      name: "Owner",
      image: "https://lh3.googleusercontent.com/a/avatar.jpg",
    });

    expect(createOAuthUser).toHaveBeenCalledWith(
      {
        email: "owner@example.com",
        name: "Owner",
        emailVerified: true,
        image: "https://lh3.googleusercontent.com/a/avatar.jpg",
      },
      { providerId: "google", accountId: "google-sub-1" },
    );
  });

  it("refreshes an email-derived profile with the connected Google identity", async () => {
    const existing = {
      user: {
        id: "existing-user",
        email: "owner@example.com",
        name: "owner",
        image: null,
        emailVerified: true,
      },
      accounts: [],
    };
    const { adapter, updateUser } = adapterFor(existing);

    await ensureGoogleAuthIdentityWithAdapter(adapter, {
      email: "owner@example.com",
      accountId: "google-sub-1",
      name: "Owner Name",
      image: "https://lh3.googleusercontent.com/a/avatar.jpg",
    });

    expect(updateUser).toHaveBeenCalledWith("existing-user", {
      name: "Owner Name",
      image: "https://lh3.googleusercontent.com/a/avatar.jpg",
    });
  });

  it("links an already verified canonical user", async () => {
    const existing = {
      user: {
        id: "existing-user",
        email: "owner@example.com",
        emailVerified: true,
      },
      accounts: [],
    };
    const { adapter, linkAccount, createOAuthUser } = adapterFor(existing);

    const created = await ensureGoogleAuthIdentityWithAdapter(adapter, {
      email: "owner@example.com",
      accountId: "google-sub-1",
    });

    expect(created).toBe(false);
    expect(linkAccount).toHaveBeenCalledWith({
      userId: "existing-user",
      providerId: "google",
      accountId: "google-sub-1",
    });
    expect(createOAuthUser).not.toHaveBeenCalled();
  });

  it("refuses to bless an unverified password identity", async () => {
    const existing = {
      user: {
        id: "existing-user",
        email: "owner@example.com",
        emailVerified: false,
      },
      accounts: [
        {
          id: "credential-account",
          providerId: "credential",
          accountId: "existing-user",
        },
      ],
    };
    const { adapter, linkAccount, replaceUnverifiedCredentialWithGoogle } =
      adapterFor(existing);

    await ensureGoogleAuthIdentityWithAdapter(adapter, {
      email: "owner@example.com",
      accountId: "google-sub-1",
    });
    expect(replaceUnverifiedCredentialWithGoogle).toHaveBeenCalledWith({
      userId: "existing-user",
      email: "owner@example.com",
      accountId: "google-sub-1",
    });
    expect(linkAccount).not.toHaveBeenCalled();
  });

  it("reconciles pending invitations when Google verifies a password identity", async () => {
    const existing = {
      user: {
        id: "existing-user",
        email: "owner@example.com",
        emailVerified: false,
      },
      accounts: [
        {
          id: "credential-account",
          providerId: "credential",
          accountId: "existing-user",
        },
      ],
    };
    const { adapter } = adapterFor(existing);

    await ensureGoogleAuthIdentityWithAdapter(adapter, {
      email: " Owner@Example.com ",
      accountId: "google-sub-1",
    });

    expect(mockAcceptPendingInvitationsForEmail).toHaveBeenCalledWith(
      "owner@example.com",
    );
  });

  it("promotes an unverified user whose only other account is the identity-SSO link", async () => {
    const existing = {
      user: {
        id: "existing-user",
        email: "owner@example.com",
        emailVerified: false,
      },
      accounts: [
        {
          id: "credential-account",
          providerId: "credential",
          accountId: "existing-user",
        },
        {
          id: "identity-sso-account",
          providerId: "agent-native",
          accountId: "owner@example.com",
        },
      ],
    };
    const { adapter, replaceUnverifiedCredentialWithGoogle } =
      adapterFor(existing);

    await ensureGoogleAuthIdentityWithAdapter(adapter, {
      email: "owner@example.com",
      accountId: "google-sub-1",
    });

    expect(replaceUnverifiedCredentialWithGoogle).toHaveBeenCalledWith({
      userId: "existing-user",
      email: "owner@example.com",
      accountId: "google-sub-1",
    });
  });

  it("keeps account-claim protection when a third party sits beside the identity-SSO link", async () => {
    const existing = {
      user: {
        id: "existing-user",
        email: "owner@example.com",
        emailVerified: false,
      },
      accounts: [
        {
          id: "credential-account",
          providerId: "credential",
          accountId: "existing-user",
        },
        {
          id: "identity-sso-account",
          providerId: "agent-native",
          accountId: "owner@example.com",
        },
        {
          id: "github-account",
          providerId: "github",
          accountId: "github-sub-1",
        },
      ],
    };
    const { adapter, linkAccount, replaceUnverifiedCredentialWithGoogle } =
      adapterFor(existing);

    await expect(
      ensureGoogleAuthIdentityWithAdapter(adapter, {
        email: "owner@example.com",
        accountId: "google-sub-1",
      }),
    ).rejects.toThrow("unverified email/password identity");
    expect(replaceUnverifiedCredentialWithGoogle).not.toHaveBeenCalled();
    expect(linkAccount).not.toHaveBeenCalled();
  });

  it("keeps account-claim protection for an unverified user with another account", async () => {
    const existing = {
      user: {
        id: "existing-user",
        email: "owner@example.com",
        emailVerified: false,
      },
      accounts: [
        {
          id: "credential-account",
          providerId: "credential",
          accountId: "existing-user",
        },
        {
          id: "github-account",
          providerId: "github",
          accountId: "github-sub-1",
        },
      ],
    };
    const { adapter, linkAccount, replaceUnverifiedCredentialWithGoogle } =
      adapterFor(existing);

    await expect(
      ensureGoogleAuthIdentityWithAdapter(adapter, {
        email: "owner@example.com",
        accountId: "google-sub-1",
      }),
    ).rejects.toThrow("unverified email/password identity");
    expect(replaceUnverifiedCredentialWithGoogle).not.toHaveBeenCalled();
    expect(linkAccount).not.toHaveBeenCalled();
  });
});

describe("normalizeBetterAuthInternalAdapter", () => {
  it("bridges Better Auth 1.7 account keys to the framework lookup", async () => {
    const findAccountByKey = vi.fn(async () => ({
      id: "google-account",
      userId: "user-1",
    }));
    const adapter = normalizeBetterAuthInternalAdapter({
      findUserByEmail: vi.fn(),
      linkAccount: vi.fn(),
      createUser: vi.fn(),
      createSession: vi.fn(),
      deleteSession: vi.fn(),
      findAccountByKey,
    });

    expect(adapter).toBeDefined();
    await expect(
      adapter!.findAccountByProviderId("google-sub-1", "google"),
    ).resolves.toEqual({ id: "google-account", userId: "user-1" });
    expect(findAccountByKey).toHaveBeenCalledWith({
      accountId: "google-sub-1",
      providerId: "google",
    });
  });
});

describe("withBetterAuthActionSession", () => {
  const authContext = {
    authCookies: {
      sessionToken: { name: "better-auth.session_token" },
      sessionData: { name: "better-auth.session_data" },
      dontRememberToken: { name: "better-auth.dont_remember" },
    },
    secret: "better-auth-action-session-test-secret",
  };

  function authFor(getSession: ReturnType<typeof vi.fn>): {
    api: { getSession: ReturnType<typeof vi.fn> };
    $context: Promise<unknown>;
  } {
    return {
      api: { getSession },
      $context: Promise.resolve(authContext),
    };
  }

  function adapterFor(deleteSession: ReturnType<typeof vi.fn>) {
    return { deleteSession } as any;
  }

  it("reuses an existing Better Auth session and rejects identity mismatches", async () => {
    const getSession = vi.fn().mockResolvedValue({
      user: { email: "Alice@Example.com" },
    });
    const action = vi.fn(async (headers: Headers) => headers);
    const createSession = vi.fn();
    const deleteSession = vi.fn();

    await expect(
      withBetterAuthActionSession(
        "alice@example.com",
        new Headers({ cookie: "an_session=legacy-session" }),
        action,
        {
          auth: authFor(getSession) as any,
          createSession,
          adapter: adapterFor(deleteSession),
        },
      ),
    ).resolves.toEqual(new Headers({ cookie: "an_session=legacy-session" }));
    expect(createSession).not.toHaveBeenCalled();
    expect(deleteSession).not.toHaveBeenCalled();

    getSession.mockResolvedValue({ user: { email: "other@example.com" } });
    await expect(
      withBetterAuthActionSession("alice@example.com", new Headers(), action, {
        auth: authFor(getSession) as any,
      }),
    ).rejects.toThrow("Authenticated user mismatch");
    expect(action).toHaveBeenCalledOnce();
  });

  it("bridges a legacy session through the real Better Auth password endpoint", async () => {
    const instance = await getTestInstance(
      {
        emailAndPassword: {
          enabled: true,
          requireEmailVerification: false,
        },
        session: { cookieCache: { enabled: true } },
      },
      {
        testUser: {
          email: "bridge@example.com",
          name: "Bridge User",
          password: "old-password",
        },
      },
    );
    const testAuthContext = await instance.auth.$context;
    const internalAdapter = testAuthContext.internalAdapter;
    let bridgeExpiresAt: number | undefined;
    const deleteSession = vi.fn(async (token: string) => {
      const storedSession = await internalAdapter.findSession(token);
      expect(bridgeExpiresAt).toBeDefined();
      expect(storedSession?.session.expiresAt.getTime()).toBe(bridgeExpiresAt);
      return internalAdapter.deleteSession(token);
    });
    const adapter = { ...internalAdapter, deleteSession } as any;
    const createSession = async (
      email: string,
      _config?: unknown,
      options?: { expiresAt?: Date },
    ) => {
      const existing = await adapter.findUserByEmail(email, {
        includeAccounts: false,
      });
      if (!existing) return null;
      bridgeExpiresAt = options?.expiresAt?.getTime();
      const session = options
        ? await adapter.createSession(existing.user.id, true, options, true)
        : await adapter.createSession(existing.user.id);
      return {
        email: existing.user.email,
        token: session.token,
        userId: existing.user.id,
      };
    };

    let cachedCookieHeader = "";
    await instance.client.signUp.email({
      email: "cached@example.com",
      name: "Cached User",
      password: "cached-password",
      fetchOptions: {
        onSuccess(context) {
          cachedCookieHeader =
            convertSetCookieToCookie(new Headers(context.response.headers)).get(
              "cookie",
            ) ?? "";
        },
      },
    });
    const sessionDataCookieName = testAuthContext.authCookies.sessionData.name;
    const cachedSessionDataCookies = cachedCookieHeader
      .split(";")
      .filter((part) => {
        const cookieName = part.split("=", 1)[0]?.trim() ?? "";
        return (
          cookieName === sessionDataCookieName ||
          cookieName.startsWith(`${sessionDataCookieName}.`)
        );
      })
      .join("; ");
    expect(cachedSessionDataCookies).toContain(`${sessionDataCookieName}=`);

    const result = await withBetterAuthActionSession(
      "bridge@example.com",
      new Headers({
        cookie: `${cachedSessionDataCookies}; an_session=legacy-session`,
      }),
      (headers) => {
        expect(headers.get("cookie")).not.toContain(sessionDataCookieName);
        expect(headers.get("cookie")).toContain(
          `${testAuthContext.authCookies.dontRememberToken.name}=`,
        );
        return instance.auth.api.changePassword({
          body: {
            currentPassword: "old-password",
            newPassword: "new-password",
          },
          headers,
        });
      },
      {
        auth: instance.auth as any,
        createSession,
        adapter,
      },
    );

    expect(result).toMatchObject({ user: { email: "bridge@example.com" } });
    expect(deleteSession).toHaveBeenCalledOnce();
  });

  it("preserves action outcomes when temporary-session cleanup fails", async () => {
    const getSession = vi.fn().mockResolvedValue(null);
    const createSession = vi.fn().mockResolvedValue({
      email: "alice@example.com",
      token: "temporary-session",
      userId: "user-1",
    });
    const cleanupError = new Error("cleanup failed");
    const deleteSession = vi.fn().mockRejectedValue(cleanupError);
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(
      withBetterAuthActionSession(
        "alice@example.com",
        new Headers(),
        async () => ({ status: true }),
        {
          auth: authFor(getSession) as any,
          createSession,
          adapter: adapterFor(deleteSession),
        },
      ),
    ).resolves.toEqual({ status: true });
    expect(log).toHaveBeenCalled();

    const actionError = new Error("invalid password");
    deleteSession.mockRejectedValueOnce(cleanupError);
    await expect(
      withBetterAuthActionSession(
        "alice@example.com",
        new Headers(),
        async () => {
          throw actionError;
        },
        {
          auth: authFor(getSession) as any,
          createSession,
          adapter: adapterFor(deleteSession),
        },
      ),
    ).rejects.toBe(actionError);
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it("bounds cleanup when deleting a temporary session hangs", async () => {
    vi.useFakeTimers();
    const getSession = vi.fn().mockResolvedValue(null);
    const createSession = vi.fn().mockResolvedValue({
      email: "alice@example.com",
      token: "temporary-session",
      userId: "user-1",
    });
    const deleteSession = vi.fn(() => new Promise<void>(() => {}));
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    try {
      const result = withBetterAuthActionSession(
        "alice@example.com",
        new Headers(),
        async () => ({ status: true }),
        {
          auth: authFor(getSession) as any,
          createSession,
          adapter: adapterFor(deleteSession),
        },
      );

      for (let i = 0; i < 5; i++) await Promise.resolve();
      await vi.advanceTimersByTimeAsync(5_000);
      await expect(result).resolves.toEqual({ status: true });
      expect(log).toHaveBeenCalled();
    } finally {
      log.mockRestore();
      vi.useRealTimers();
    }
  });
});

describe("buildDatabaseConfig hosted-runtime local database guard", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    Reflect.deleteProperty(globalThis as Record<string, unknown>, "__env__");
    Reflect.deleteProperty(globalThis as Record<string, unknown>, "__cf_env");
  });

  it("rejects instead of opening PGlite on a hosted function invocation with no database URL", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "app-server");
    vi.stubEnv("APP_NAME", "");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");

    const { buildDatabaseConfig } = await import("./better-auth-instance.js");
    const { HostedRuntimeLocalDatabaseError } = await import("../db/client.js");

    await expect(buildDatabaseConfig()).rejects.toThrow(
      HostedRuntimeLocalDatabaseError,
    );
  });

  it("rejects on a Cloudflare Worker invocation with no database URL", async () => {
    vi.stubEnv("APP_NAME", "");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "");
    vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");
    vi.stubGlobal("__cf_env", {});

    const { buildDatabaseConfig } = await import("./better-auth-instance.js");
    const { HostedRuntimeLocalDatabaseError } = await import("../db/client.js");

    await expect(buildDatabaseConfig()).rejects.toThrow(
      HostedRuntimeLocalDatabaseError,
    );
  });
});

describe("trackAuthEmailDeliveries", () => {
  type Options = Record<string, any>;
  const setup = (options: Options) => {
    const runner = vi.fn((task: unknown) => task);
    const ctx = { options, runInBackgroundOrAwait: runner };
    const result = trackAuthEmailDeliveries(ctx as any) as any;
    return { runner, result };
  };

  it("hands back tracked verification, change-email and existing-user deliveries instead of the swallowing runner", async () => {
    const sendVerificationEmail = vi.fn(async () => undefined);
    const sendChangeEmailConfirmation = vi.fn(async () => undefined);
    const onExistingUserSignUp = vi.fn(async () => undefined);
    const options: Options = {
      emailVerification: { sendVerificationEmail },
      user: { changeEmail: { sendChangeEmailConfirmation } },
      emailAndPassword: { onExistingUserSignUp },
    };
    const { runner, result } = setup(options);
    const run = result.context.runInBackgroundOrAwait;

    const verification = options.emailVerification.sendVerificationEmail(
      { id: "u" },
      "a",
    );
    const change = options.user.changeEmail.sendChangeEmailConfirmation({
      newEmail: "n",
    });
    const existing = options.emailAndPassword.onExistingUserSignUp({ id: "x" });
    expect(sendVerificationEmail).toHaveBeenCalledWith({ id: "u" }, "a");
    expect(sendChangeEmailConfirmation).toHaveBeenCalledWith({ newEmail: "n" });
    expect(onExistingUserSignUp).toHaveBeenCalledWith({ id: "x" });
    expect(verification).toBeInstanceOf(Promise);
    expect(change).toBeInstanceOf(Promise);
    expect(existing).toBeInstanceOf(Promise);

    expect(run(verification)).toBe(verification);
    expect(run(change)).toBe(change);
    expect(run(existing)).toBe(existing);
    expect(runner).not.toHaveBeenCalled();
  });

  it("passes a failed delivery's rejection through to the caller", async () => {
    const options: Options = {
      user: {
        changeEmail: {
          sendChangeEmailConfirmation: async () => {
            throw new Error("provider down");
          },
        },
      },
    };
    const { result } = setup(options);
    const delivery = options.user.changeEmail.sendChangeEmailConfirmation({});
    await expect(
      result.context.runInBackgroundOrAwait(delivery),
    ).rejects.toThrow("provider down");
  });

  it("delegates untracked tasks to Better Auth's runner", () => {
    const { runner, result } = setup({
      user: { changeEmail: { sendChangeEmailConfirmation: async () => {} } },
    });
    const other = Promise.resolve();
    expect(result.context.runInBackgroundOrAwait(other)).toBe(other);
    expect(runner).toHaveBeenCalledWith(other);
    result.context.runInBackgroundOrAwait("not a promise");
    expect(runner).toHaveBeenLastCalledWith("not a promise");
  });

  it("returns a synchronous delivery result unchanged and does not track it", () => {
    const options: Options = {
      emailVerification: { sendVerificationEmail: () => "sync" },
      user: { changeEmail: { sendChangeEmailConfirmation: () => "sync" } },
    };
    const { result } = setup(options);
    expect(options.emailVerification.sendVerificationEmail()).toBe("sync");
    expect(options.user.changeEmail.sendChangeEmailConfirmation({})).toBe(
      "sync",
    );
    expect(result.context.runInBackgroundOrAwait("sync")).toBe("sync");
  });

  it("wraps only the sender that is configured", () => {
    const verificationOnly: Options = {
      emailVerification: { sendVerificationEmail: async () => {} },
      user: { changeEmail: {} },
      emailAndPassword: {},
    };
    expect(setup(verificationOnly).result).toBeDefined();
    expect(
      verificationOnly.emailAndPassword.onExistingUserSignUp,
    ).toBeUndefined();
    expect(
      verificationOnly.user.changeEmail.sendChangeEmailConfirmation,
    ).toBeUndefined();

    const changeOnly: Options = {
      emailVerification: {},
      user: { changeEmail: { sendChangeEmailConfirmation: async () => {} } },
    };
    expect(setup(changeOnly).result).toBeDefined();
    expect(changeOnly.emailVerification.sendVerificationEmail).toBeUndefined();
  });

  it("installs nothing when neither sender is configured", () => {
    const onExistingUserSignUp = async () => {};
    const options: Options = {
      emailVerification: {},
      user: { changeEmail: {} },
      emailAndPassword: { onExistingUserSignUp },
    };
    const { result } = setup(options);
    expect(result).toBeUndefined();
    expect(options.emailAndPassword.onExistingUserSignUp).toBe(
      onExistingUserSignUp,
    );
    expect(setup({}).result).toBeUndefined();
  });
});

describe("organization SSO user resolution", () => {
  it("links only addresses the provider's verified domain or org covers", async () => {
    const appRoot = fs.mkdtempSync(path.join(os.tmpdir(), "better-auth-sso-"));
    const previousCwd = process.cwd();
    let resolveUser:
      | ((input: unknown, context: { database: unknown }) => Promise<unknown>)
      | undefined;
    mockLoadOptionalPeer.mockImplementation(
      async (packageName: string, load: () => Promise<unknown>) => {
        const mod = await load();
        if (packageName !== "@better-auth/sso") return mod;
        const ssoModule = mod as {
          sso: (options: { resolveUser?: typeof resolveUser }) => unknown;
        };
        return {
          ...ssoModule,
          sso: (options: { resolveUser?: typeof resolveUser }) => {
            resolveUser = options.resolveUser;
            return ssoModule.sso(options);
          },
        };
      },
    );

    try {
      process.chdir(appRoot);
      vi.stubEnv("DATABASE_URL", `pglite:${path.join(appRoot, "pglite")}`);
      vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-".repeat(5));
      vi.stubEnv("AUTH_SSO", "1");
      resetAppConfigForTests();
      await resetBetterAuth();
      const auth = await getBetterAuth();
      const { adapter } = await (
        auth as unknown as { $context: Promise<{ adapter: unknown }> }
      ).$context;
      const { getDbExec } = await import("../db/client.js");
      const { runBetterAuthMigrations } =
        await import("./better-auth-migrations.js");
      await runBetterAuthMigrations();
      const db = getDbExec();
      await db.execute(`CREATE TABLE IF NOT EXISTS org_members (
        id TEXT PRIMARY KEY, org_id TEXT NOT NULL, email TEXT NOT NULL,
        role TEXT NOT NULL, joined_at BIGINT NOT NULL,
        federation_removal_pending_at BIGINT)`);
      const now = new Date().toISOString();
      for (const [id, email] of [
        ["user-1", "owner@example.com"],
        ["user-2", "other@second.example"],
        ["user-3", "member@third.example"],
      ]) {
        await db.execute({
          sql: `INSERT INTO "user" (id, name, email, email_verified, created_at, updated_at) VALUES (?, ?, ?, TRUE, ?, ?)`,
          args: [id, id, email, now, now],
        });
      }
      await db.execute({
        sql: `INSERT INTO sso_provider (id, issuer, provider_id, organization_id, domain, domain_verified) VALUES (?, ?, ?, ?, ?, TRUE)`,
        args: [
          "p-1",
          "https://idp.example.com",
          "example-sso",
          "org-1",
          "example.com",
        ],
      });
      await db.execute({
        sql: `INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES (?, ?, ?, ?, ?)`,
        args: ["m-1", "org-1", "member@third.example", "member", Date.now()],
      });

      const captured = resolveUser;
      if (!captured) throw new Error("The SSO plugin was not configured.");
      const resolve = (email: string) =>
        captured(
          { providerId: "example-sso", providerUser: { email } },
          { database: adapter },
        );

      await expect(resolve("owner@example.com")).resolves.toEqual({
        action: "link",
        userId: "user-1",
        profile: "preserve",
      });
      await expect(resolve("member@third.example")).resolves.toEqual({
        action: "link",
        userId: "user-3",
        profile: "preserve",
      });
      await expect(resolve("other@second.example")).resolves.toMatchObject({
        action: "reject",
      });
      await expect(resolve("new@second.example")).resolves.toMatchObject({
        action: "reject",
      });
    } finally {
      await closeDbExec();
      resumePgliteClientAccess();
      await resetBetterAuth();
      resetAppConfigForTests();
      mockLoadOptionalPeer.mockReset();
      mockLoadOptionalPeer.mockImplementation(
        (_packageName: string, load: () => Promise<unknown>) => load(),
      );
      vi.unstubAllEnvs();
      process.chdir(previousCwd);
      fs.rmSync(appRoot, { recursive: true, force: true });
    }
  }, 60_000);
});
