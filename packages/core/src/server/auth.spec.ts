import crypto from "node:crypto";

import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  beforeEach,
  afterEach,
} from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import { storeLedgerResult } from "../db/store-ledger.test-helpers.js";
import { encryptSecretValue } from "../secrets/crypto.js";
import type { AuthPageProps } from "../shared/auth-page-types.js";
import {
  DEFAULT_SSR_CACHE_CONTROL,
  DEFAULT_SSR_CDN_CACHE_CONTROL,
  DEFAULT_SSR_NETLIFY_CDN_CACHE_CONTROL,
  DISABLED_SSR_CACHE_HEADERS,
  SSR_CACHE_ENV_VAR,
  SSR_QUERY_CACHE_KEY_HEADER,
} from "../shared/cache-control.js";
import { EMBED_SESSION_COOKIE } from "../shared/embed-auth.js";
import { FIRST_RUN_ONBOARDING_COOKIE } from "../shared/first-run-onboarding.js";
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MAX_LENGTH_MESSAGE,
  PASSWORD_MIN_LENGTH,
  PASSWORD_MIN_LENGTH_MESSAGE,
} from "../shared/password-policy.js";
import {
  decodeContinuation,
  encodeContinuation,
} from "../shared/sign-in-journey.js";

function renderAuthPage(props: AuthPageProps): string {
  return `<main data-auth-view="${props.initialView}" />`;
}

function withAuthPageRenderer(
  getHtml: typeof import("./onboarding-html.js").getOnboardingHtml,
): typeof import("./onboarding-html.js").getOnboardingHtml {
  return (options = {}) =>
    getHtml({
      ...options,
      renderSignInPage: options.renderSignInPage ?? renderAuthPage,
    });
}

function expectLoginHtmlCacheHeaders(response: Response) {
  expect(response.headers.get("Cache-Control")).toBe(DEFAULT_SSR_CACHE_CONTROL);
  expect(response.headers.get("CDN-Cache-Control")).toBe(
    DEFAULT_SSR_CDN_CACHE_CONTROL,
  );
  expect(response.headers.get("Netlify-CDN-Cache-Control")).toBe(
    DEFAULT_SSR_NETLIFY_CDN_CACHE_CONTROL,
  );
}

const AUTH_PUBLIC_PATHS_REGISTRY_KEY = Symbol.for(
  "@agent-native/core/auth.publicPaths",
);

const MISSING_EMAIL_READINESS = {
  status: "not-configured",
  provider: "dev",
} as const;

vi.mock("../db/ddl-guard.js", () => ({
  ensureColumnExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExistsConcurrently: vi.fn().mockResolvedValue(undefined),
  ensureTableExists: vi.fn().mockResolvedValue(undefined),
}));

function clearAuthPublicPathRegistry(): void {
  const globalState = globalThis as unknown as {
    [key: symbol]: unknown;
  };
  delete globalState[AUTH_PUBLIC_PATHS_REGISTRY_KEY];
}

function readAuthPageData(html: string): Record<string, unknown> {
  const match = html.match(
    /<script type="application\/json" id="agent-native-auth-data">([\s\S]*?)<\/script>/,
  );
  if (!match) throw new Error("auth page data is missing");
  return JSON.parse(match[1]!) as Record<string, unknown>;
}

describe("server/auth", () => {
  let originalEnv: NodeJS.ProcessEnv;

  beforeAll(async () => {
    await import("./auth.js");
    vi.resetModules();
  }, 120_000);

  beforeEach(() => {
    originalEnv = { ...process.env };
    clearAuthPublicPathRegistry();
  });

  afterEach(() => {
    clearAuthPublicPathRegistry();
    resetAppConfigForTests();
    process.env = originalEnv;
    vi.doUnmock("./better-auth-instance.js");
    vi.doUnmock("./auth-plugin.js");
    vi.doUnmock("../db/client.js");
    vi.doUnmock("./legacy-auth-migration.js");
    vi.doUnmock("../org/context.js");
    vi.doUnmock("../org/auth-policy.js");
    vi.doUnmock("../org/workspace-app-access.js");
    vi.doUnmock("./embed-session.js");
    vi.doUnmock("./desktop-sso.js");
    vi.doUnmock("./framework-request-handler.js");
    vi.doUnmock("@agent-native/core/action");
    vi.doUnmock("@agent-native/core/server");
    vi.doUnmock("@agent-native/core/labs/server");
    vi.doUnmock("@agent-native/core/sharing");
    vi.doUnmock("./email.js");
    vi.doUnmock("./request-origin.js");
    vi.doUnmock("./sentry.js");
    vi.resetModules();
  });

  // oracle-change: The 21 email verification assertions moved to email-password-auth-policy.spec.ts.
  describe("password recovery without an email provider", () => {
    it("refuses the reset request honestly instead of claiming a link was sent", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response(null, { status: 200 })),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signInMagicLink: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        getRefusedLocalDatabaseSource: () => null,
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));
      vi.doMock("./email.js", async (importOriginal) => ({
        ...(await importOriginal<typeof import("./email.js")>()),
        getDeploymentEmailReadiness: vi.fn(() => MISSING_EMAIL_READINESS),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const handler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      expect(typeof handler).toBe("function");
      const response = await handler(
        createJsonPostEvent("/_agent-native/auth/ba/request-password-reset", {
          email: "owner@example.com",
        }),
      );
      // The deployment cannot deliver mail, so the page must not tell the user
      // to check an inbox that will never receive a link (QA AUTH-03).
      expect(response).toBeInstanceOf(Response);
      expect(response.status).toBe(503);
      await expect(response.json()).resolves.toEqual({
        error:
          "Password recovery isn't available on this deployment because no email provider is configured. Ask an administrator to reset your password.",
      });
    }, 15_000);
  });

  describe("resolveAuthLoginMode", () => {
    it("defaults to magic link only when email is ready", async () => {
      const { resolveAuthLoginMode } =
        await import("./better-auth-instance.js");

      expect(resolveAuthLoginMode(true)).toBe("magic-link");
      expect(resolveAuthLoginMode(false)).toBe("password");
    }, 15_000);

    it("allows AUTH_MAGIC_LINK=0 to restore password login", async () => {
      vi.stubEnv("AUTH_MAGIC_LINK", "0");
      const { resolveAuthLoginMode, getAuthLoginMode } =
        await import("./better-auth-instance.js");

      expect(resolveAuthLoginMode(true)).toBe("password");
      await expect(getAuthLoginMode()).resolves.toBe("password");
    }, 15_000);
  });

  describe("magic-link login", () => {
    it("rejects magic-link endpoints when email delivery is unavailable", async () => {
      const signInMagicLink = vi.fn();
      const authHandler = vi.fn(async () => new Response("{}"));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: authHandler,
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signInMagicLink,
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        getRefusedLocalDatabaseSource: () => null,
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));
      vi.doMock("./email.js", async (importOriginal) => ({
        ...(await importOriginal<typeof import("./email.js")>()),
        getDeploymentEmailReadiness: vi.fn(() => MISSING_EMAIL_READINESS),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const legacyHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/magic-link",
      )?.[1];
      const legacyEvent = createJsonPostEvent(
        "/_agent-native/auth/magic-link",
        { email: "owner@example.com" },
      );
      await expect(legacyHandler(legacyEvent)).resolves.toEqual({
        error: "Magic-link sign-in requires a configured email provider.",
      });
      expect(legacyEvent.res.status).toBe(503);

      const betterAuthHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      const response = await betterAuthHandler(
        createJsonPostEvent("/_agent-native/auth/ba/sign-in/magic-link", {
          email: "owner@example.com",
        }),
      );
      expect(response).toBeInstanceOf(Response);
      expect(response.status).toBe(503);
      await expect(response.json()).resolves.toEqual({
        error: "Magic-link sign-in requires a configured email provider.",
      });
      expect(signInMagicLink).not.toHaveBeenCalled();

      const verificationEvent = createMockEvent({
        path: "/_agent-native/auth/ba/magic-link/verify",
        query: { token: "already-issued-token" },
      });
      verificationEvent.req = new Request(
        "http://localhost/_agent-native/auth/ba/magic-link/verify?token=already-issued-token",
      );
      verificationEvent.headers = verificationEvent.req.headers;
      const verificationResponse = await betterAuthHandler(verificationEvent);
      expect(verificationResponse).toBeInstanceOf(Response);
      expect(verificationResponse.status).toBe(200);
      expect(authHandler).toHaveBeenCalled();

      const legacyVerificationResponse = await legacyHandler(
        createMockEvent({
          path: "/_agent-native/auth/magic-link",
          query: {
            token: "already-issued-token",
            callbackURL: "/welcome",
          },
        }),
      );
      expect(legacyVerificationResponse).toBeInstanceOf(Response);
      expect(legacyVerificationResponse.status).toBe(302);

      const desktopLandingHandler = app.use.mock.calls.find(
        (call: any[]) =>
          call[0] === "/_agent-native/auth/magic-link/desktop-landing",
      )?.[1];
      const desktopCallbackURL = encodeURIComponent(
        "/_agent-native/auth/magic-link/desktop-callback?flow_id=flow-123&verifier=desktop-verifier-123456789012345678901234567890",
      );
      const desktopLandingEvent = createMockEvent({
        path: "/_agent-native/auth/magic-link/desktop-landing",
        query: {
          token: "already-issued-token",
          callbackURL: desktopCallbackURL,
        },
      });
      const desktopLandingResponse =
        await desktopLandingHandler(desktopLandingEvent);
      expect(desktopLandingResponse).toBeInstanceOf(Response);
      expect(desktopLandingResponse.status).toBe(200);

      const desktopVerificationResponse = await desktopLandingHandler(
        createJsonPostEvent("/_agent-native/auth/magic-link/desktop-landing", {
          token: "already-issued-token",
          callbackURL:
            "/_agent-native/auth/magic-link/desktop-callback?flow_id=flow-123&verifier=desktop-verifier-123456789012345678901234567890",
        }),
      );
      expect(desktopVerificationResponse).toBeInstanceOf(Response);
      expect(desktopVerificationResponse.status).toBe(200);
    }, 15_000);

    it("waits for an explicit click before forwarding emailed links to Better Auth", async () => {
      const authHandler = vi.fn(
        async () => new Response(null, { status: 302 }),
      );
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: authHandler,
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signInMagicLink: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        getRefusedLocalDatabaseSource: () => null,
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      const landingHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/email-link/landing",
      )?.[1];
      expect(landingHandler).toBeTypeOf("function");

      const query = {
        kind: "magic-link",
        token: "one-time-token",
        callbackURL: "/_agent-native/sign-in",
      };
      const landingResponse = (await landingHandler(
        createMockEvent({
          path: "/_agent-native/auth/email-link/landing",
          query,
          headers: { "accept-language": "fr-FR" },
        }),
      )) as Response;
      const html = await landingResponse.text();

      expect(landingResponse.status).toBe(200);
      expect(html).toContain('lang="fr-FR"');
      expect(html).toContain("Confirmez ce lien d’e-mail");
      expect(html).toContain(
        "Certains contrôles de sécurité des e-mails ouvrent les liens automatiquement.",
      );
      expect(html).toContain('method="post"');
      expect(html).toContain('name="token" value="one-time-token"');
      expect(authHandler).not.toHaveBeenCalled();

      const postResponse = (await landingHandler(
        createFormPostEvent("/_agent-native/auth/email-link/landing", query),
      )) as Response;

      expect(postResponse.status).toBe(303);
      expect(postResponse.headers.get("location")).toBe(
        "http://localhost/_agent-native/auth/ba/magic-link/verify?callbackURL=%2F_agent-native%2Fsign-in&token=one-time-token",
      );
      expect(authHandler).not.toHaveBeenCalled();
    });

    it("normalizes the email and uses absolute same-origin callbacks", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("RESEND_API_KEY", "resend-example-key");
      const signInMagicLink = vi.fn(async () => ({ status: true }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signInMagicLink,
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));
      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const handler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/magic-link",
      )?.[1];
      expect(handler).toBeTypeOf("function");

      const event = createJsonPostEvent("/_agent-native/auth/magic-link", {
        email: " Owner@Example.com ",
        callbackURL: "https://evil.example/steal",
      });
      await expect(handler(event)).resolves.toEqual({ ok: true });

      expect(signInMagicLink).toHaveBeenCalledWith({
        body: {
          email: "owner@example.com",
          callbackURL: "http://localhost/",
          newUserCallbackURL:
            "http://localhost/_agent-native/auth/magic-link/new-user?return=%252F",
        },
        headers: event.headers,
      });

      await expect(
        handler(
          createJsonPostEvent(
            "/_agent-native/auth/magic-link",
            {
              email: "owner@example.com",
              callbackURL: "/library?error=INVALID_TOKEN",
            },
            undefined,
            "https://clips.agent-native.com",
          ),
        ),
      ).resolves.toEqual({ ok: true });

      const reportRequest = signInMagicLink.mock.calls[1]?.[0];
      expect(reportRequest.body.callbackURL).toBe(
        "https://clips.agent-native.com/library?error=INVALID_TOKEN",
      );
      expect(reportRequest.body.newUserCallbackURL).toBe(
        "https://clips.agent-native.com/_agent-native/auth/magic-link/new-user?return=%252Flibrary%253Ferror%253DINVALID_TOKEN",
      );

      const legacyEvent = createMockEvent({
        path: "/_agent-native/auth/magic-link",
        query: {
          token: "mail-token",
          callbackURL: "/library",
          newUserCallbackURL: "/new-user",
          errorCallbackURL: "/error",
          ignored: "drop-me",
        },
      });
      const legacyResponse = await handler(legacyEvent);
      expect(legacyResponse).toBeInstanceOf(Response);
      expect(legacyResponse.status).toBe(302);
      const verificationUrl = new URL(legacyResponse.headers.get("Location")!);
      expect(verificationUrl.pathname).toBe(
        "/_agent-native/auth/ba/magic-link/verify",
      );
      expect(Object.fromEntries(verificationUrl.searchParams)).toEqual({
        token: "mail-token",
        callbackURL: "/library",
        newUserCallbackURL: "/new-user",
        errorCallbackURL: "/error",
      });

      const missingTokenEvent = createMockEvent({
        path: "/_agent-native/auth/magic-link",
      });
      await expect(handler(missingTokenEvent)).resolves.toEqual({
        error: "Method not allowed",
      });
      expect(missingTokenEvent.res.status).toBe(405);
    });

    it("carries signup attribution into the delayed verification request", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("RESEND_API_KEY", "resend-example-key");
      const secret = "test-magic-link-attribution-secret";
      const signInMagicLink = vi.fn(async () => ({ status: true }));
      vi.doMock("./better-auth-instance.js", () => ({
        getAuthSecret: vi.fn(() => secret),
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signInMagicLink,
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));
      const { autoMountAuth } = await import("./auth.js");
      const { readMagicLinkSignupAttribution } =
        await import("./magic-link-attribution.js");
      const { encodeMcpSignupAttribution } =
        await import("./mcp-signup-attribution.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const handler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/magic-link",
      )?.[1];
      const firstTouch = encodeURIComponent(
        JSON.stringify({ ref: "external", utm_campaign: "launch" }),
      );
      const mcpSignup = encodeMcpSignupAttribution(
        { vendor: "openai", sessionId: "session_magic_mcp" },
        secret,
      );
      const magicLinkEvent = createJsonPostEvent(
        "/_agent-native/auth/magic-link",
        { email: "new@example.com", callbackURL: "/welcome" },
        {
          "x-country": "US",
          cookie: `an_aid=anon_123; an_ft=${firstTouch}; an_mcp_signup=${mcpSignup}`,
        },
      );
      await expect(handler(magicLinkEvent)).resolves.toEqual({ ok: true });
      expect(magicLinkEvent.res.headers.getSetCookie()).toContainEqual(
        expect.stringContaining("an_mcp_signup=; Max-Age=0"),
      );

      const request = signInMagicLink.mock.calls[0]?.[0];
      const callback = new URL(
        decodeURIComponent(request.body.newUserCallbackURL),
      );
      expect(callback.searchParams.get("return")).toBe("/welcome");
      const token = callback.searchParams.get("signup_attribution");
      expect(token).toBeTruthy();

      const verification = new URL(
        "http://localhost/_agent-native/auth/ba/magic-link/verify?token=mail-token",
      );
      verification.searchParams.set("newUserCallbackURL", callback.toString());
      expect(
        readMagicLinkSignupAttribution(verification.toString(), secret),
      ).toEqual({
        attribution: {
          referral_source: "external",
          referral_campaign: "launch",
          utm_campaign: "launch",
        },
        anonymousId: "anon_123",
        mcpSignupAttribution: expect.objectContaining({
          vendorHint: "openai",
          sessionId: "session_magic_mcp",
        }),
      });

      // A browser holding only a last touch still signs it into the link.
      const lastTouch = encodeURIComponent(JSON.stringify({ ref: "steve" }));
      await handler(
        createJsonPostEvent(
          "/_agent-native/auth/magic-link",
          { email: "other@example.com", callbackURL: "/welcome" },
          { "x-country": "US", cookie: `an_lt=${lastTouch}` },
        ),
      );
      const lastOnly = new URL(
        signInMagicLink.mock.calls[1]?.[0].body.newUserCallbackURL,
      );
      const lastOnlyVerification = new URL(verification);
      lastOnlyVerification.searchParams.set(
        "newUserCallbackURL",
        lastOnly.toString(),
      );
      expect(
        readMagicLinkSignupAttribution(lastOnlyVerification.toString(), secret),
      ).toEqual({
        attribution: {
          referral_source: "direct",
          last_touch_source: "steve",
          last_touch_ref: "steve",
        },
      });

      const optedOutFirstTouch = encodeURIComponent(
        JSON.stringify({ ref: "external", landing_path: "/private-campaign" }),
      );
      await handler(
        createJsonPostEvent(
          "/_agent-native/auth/magic-link",
          { email: "opted-out@example.com", callbackURL: "/welcome" },
          {
            cookie: `an_consent=1.p1.t0; an_aid=anon_opted_out; an_sid=session_opted_out; an_ft=${optedOutFirstTouch}`,
          },
        ),
      );
      const optedOutCallback = new URL(
        signInMagicLink.mock.calls[2]?.[0].body.newUserCallbackURL,
      );
      const optedOutVerification = new URL(verification);
      optedOutVerification.searchParams.set(
        "newUserCallbackURL",
        optedOutCallback.toString(),
      );
      expect(
        readMagicLinkSignupAttribution(optedOutVerification.toString(), secret),
      ).toEqual({
        anonymousId: "anon_opted_out",
        sessionId: "session_opted_out",
      });

      const geoDeniedMcpSignup = encodeMcpSignupAttribution(
        {
          signupOrigin: "mcp_oauth",
          vendorHint: "openai",
          anonymousId: "anon_geo_denied",
          sessionId: "session_geo_denied",
          firstTouchPathAllowed: true,
        },
        secret,
      );
      await handler(
        createJsonPostEvent(
          "/_agent-native/auth/magic-link",
          { email: "geo-denied@example.com", callbackURL: "/welcome" },
          {
            "x-country": "DE",
            cookie: `an_aid=anon_geo_denied; an_sid=session_geo_denied; an_ft=${firstTouch}; an_mcp_signup=${geoDeniedMcpSignup}`,
          },
        ),
      );
      const geoDeniedCallback = new URL(
        signInMagicLink.mock.calls[3]?.[0].body.newUserCallbackURL,
      );
      const geoDeniedVerification = new URL(verification);
      geoDeniedVerification.searchParams.set(
        "newUserCallbackURL",
        geoDeniedCallback.toString(),
      );
      expect(
        readMagicLinkSignupAttribution(
          geoDeniedVerification.toString(),
          secret,
        ),
      ).toEqual({
        mcpSignupAttribution: {
          signupOrigin: "mcp_oauth",
          firstTouchPathAllowed: false,
        },
      });
    });

    it("promotes tracking callbacks that Better Auth cannot accept relatively", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("RESEND_API_KEY", "resend-example-key");
      const signInMagicLink = vi.fn(async () => ({ status: true }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signInMagicLink,
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const handler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/magic-link",
      )?.[1];
      expect(handler).toBeTypeOf("function");

      const callbackPath = "/?utm_source=friend&utm_content=button:hero#signup";
      await expect(
        handler(
          createJsonPostEvent(
            "/_agent-native/auth/magic-link",
            {
              email: "owner@example.com",
              callbackURL: callbackPath,
            },
            undefined,
            "https://self-hosted.example",
          ),
        ),
      ).resolves.toEqual({ ok: true });

      const request = signInMagicLink.mock.calls[0]?.[0];
      expect(request.body.callbackURL).toMatch(
        /^https:\/\/self-hosted\.example\//,
      );
      const callbackURL = new URL(request.body.callbackURL);
      expect(callbackURL.searchParams.get("utm_source")).toBe("friend");
      expect(callbackURL.searchParams.get("utm_content")).toBe("button:hero");
      expect(callbackURL.hash).toBe("#signup");

      expect(request.body.newUserCallbackURL).toMatch(/^https?:\/\//);
      const newUserCallbackURL = new URL(
        decodeURIComponent(request.body.newUserCallbackURL),
      );
      expect(newUserCallbackURL.pathname).toMatch(
        /\/_agent-native\/auth\/magic-link\/new-user$/,
      );
      expect(newUserCallbackURL.searchParams.get("return")).toBe(callbackPath);
    });

    it("produces callback URLs Better Auth's own origin-check actually accepts (regression: CBRE + UTM INVALID_CALLBACK_URL reports)", async () => {
      const { createRequire } = await import("node:module");
      const path = await import("node:path");
      const req = createRequire(import.meta.url);
      const betterAuthMain = req.resolve("better-auth");
      const trustedOriginsPath = path.join(
        path.dirname(betterAuthMain),
        "auth",
        "trusted-origins.mjs",
      );
      const { matchesOriginPattern } = (await import(
        /* @vite-ignore */ trustedOriginsPath
      )) as {
        matchesOriginPattern: (
          url: string,
          pattern: string,
          opts?: { allowRelativePaths?: boolean },
        ) => boolean;
      };

      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("RESEND_API_KEY", "resend-example-key");
      const signInMagicLink = vi.fn(async () => ({ status: true }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signInMagicLink,
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));
      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      const handler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/magic-link",
      )?.[1];

      const origin = "https://clips.agent-native.com";

      function betterAuthRoundTrip(value: string): string {
        const outer = new URL("https://example.test/verify");
        outer.searchParams.set("v", value);
        const single = new URL(outer.toString()).searchParams.get("v")!;
        return decodeURIComponent(single);
      }

      for (const callbackPath of [
        "/library?error=INVALID_TOKEN",
        "/?utm_source=friend&utm_campaign=launch",
      ]) {
        await expect(
          handler(
            createJsonPostEvent(
              "/_agent-native/auth/magic-link",
              { email: "owner@example.com", callbackURL: callbackPath },
              undefined,
              origin,
            ),
          ),
        ).resolves.toEqual({ ok: true });

        const call = signInMagicLink.mock.calls.at(-1)?.[0];
        for (const field of ["callbackURL", "newUserCallbackURL"] as const) {
          const sent = call.body[field] as string;
          const roundTripped = betterAuthRoundTrip(sent);
          const accepted = matchesOriginPattern(roundTripped, origin, {
            allowRelativePaths: true,
          });
          expect(
            accepted,
            `Better Auth's originCheck must accept ${field}=${sent} ` +
              `(round-tripped: ${roundTripped}) for callbackPath ${callbackPath}`,
          ).toBe(true);
        }
      }
    });

    it("bridges a verified magic-link callback to a native desktop exchange", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("RESEND_API_KEY", "resend-example-key");
      const sessions = new Map<
        string,
        { email: string | null; createdAt: number }
      >();
      const mockExecute = vi.fn(
        async ({ sql, args }: { sql?: string; args?: unknown[] } = {}) => {
          const statement = typeof sql === "string" ? sql : "";
          const token = args?.[0] as string | undefined;
          const createdAt = Number(args?.[2]);
          if (
            statement.includes("INSERT") &&
            statement.includes("sessions") &&
            token
          ) {
            sessions.set(token, {
              email: args?.[1] == null ? null : String(args[1]),
              createdAt: Number.isFinite(createdAt) ? createdAt : Date.now(),
            });
            return { rows: [] };
          }
          if (statement.includes("SELECT email FROM sessions") && token) {
            const row = sessions.get(token);
            const cutoff = Number(args?.[1]);
            if (!row || row.createdAt <= cutoff) return { rows: [] };
            return { rows: [{ email: row.email }] };
          }
          if (statement.includes("DELETE FROM sessions") && token) {
            const row = sessions.get(token);
            const exactPacked = args?.[2];
            const matches =
              row && (exactPacked === undefined || row.email === exactPacked);
            if (!matches) return { rows: [] };
            sessions.delete(token);
            return { rows: [{ email: row.email }] };
          }
          return { rows: [] };
        },
      );
      const signInMagicLink = vi.fn(async () => ({ status: true }));
      const getSession = vi.fn(async () => ({
        user: { id: "user_1", email: "owner@example.com" },
        session: { token: "magic-session-token" },
      }));
      const betterAuthHandler = vi.fn(async (request: Request) => {
        const verificationURL = new URL(request.url);
        return new Response(null, {
          status: 302,
          headers: {
            "cache-control": "no-store",
            location: verificationURL.searchParams.get("callbackURL")!,
            "set-cookie":
              "better-auth.session_token=magic-session-token; Path=/; HttpOnly",
          },
        });
      });
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: betterAuthHandler,
          api: {
            getSession,
            signInEmail: vi.fn(),
            signInMagicLink,
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => ({
          api: {
            getSession,
          },
        })),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        getRefusedLocalDatabaseSource: () => null,
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("../org/context.js", () => ({
        resolveOrgIdForEmailViaEvent: vi.fn(async () => null),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const callbackHandler = app.use.mock.calls.find(
        (call: any[]) =>
          call[0] === "/_agent-native/auth/magic-link/desktop-callback",
      )?.[1];
      const landingHandler = app.use.mock.calls.find(
        (call: any[]) =>
          call[0] === "/_agent-native/auth/magic-link/desktop-landing",
      )?.[1];
      const exchangeHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/desktop-exchange",
      )?.[1];
      expect(callbackHandler).toBeTypeOf("function");
      expect(landingHandler).toBeTypeOf("function");
      expect(exchangeHandler).toBeTypeOf("function");

      const magicLinkHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/magic-link",
      )?.[1];
      const flowResponse = await magicLinkHandler(
        createJsonPostEvent("/_agent-native/auth/magic-link", {
          email: "owner@example.com",
          callbackURL: "/_agent-native/auth/magic-link/desktop-callback",
        }),
      );
      expect(flowResponse).toMatchObject({
        ok: true,
        flowId: expect.any(String),
        verifier: expect.any(String),
      });

      const desktopCallbackURL =
        `/_agent-native/auth/magic-link/desktop-callback?flow_id=${flowResponse.flowId}` +
        `&verifier=${flowResponse.verifier}`;
      const landingResponse = await landingHandler(
        createMockEvent({
          path: "/_agent-native/auth/magic-link/desktop-landing",
          query: {
            token: "magic-link-token",
            callbackURL: encodeURIComponent(desktopCallbackURL),
          },
        }),
      );
      expect(landingResponse).toBeInstanceOf(Response);
      expect((landingResponse as Response).status).toBe(200);
      const landingHtml = await (landingResponse as Response).text();
      expect(landingHtml).toContain("Confirm this email link");
      expect(landingHtml).toMatch(/<style nonce="[^"]+">/);
      expect(landingHtml).toContain('class="auth-card"');
      expect(
        (landingResponse as Response).headers.get("content-security-policy"),
      ).toContain("style-src 'nonce-");
      expect(landingHtml).toContain('method="post"');
      const landingAction = landingHtml.match(/action="([^"]+)"/)?.[1];
      expect(landingAction).toBeTruthy();
      expect(landingAction).toContain(
        "/_agent-native/auth/magic-link/desktop-landing",
      );
      expect(landingAction).not.toContain("magic-link-token");
      expect(landingAction).not.toContain("/magic-link/verify");
      expect(landingHtml).toContain('name="token" value="magic-link-token"');
      const postResponse = await landingHandler(
        createFormPostEvent("/_agent-native/auth/magic-link/desktop-landing", {
          token: "magic-link-token",
          callbackURL: desktopCallbackURL,
        }),
      );
      expect(postResponse).toBeInstanceOf(Response);
      expect((postResponse as Response).status).toBe(302);
      expect((postResponse as Response).headers.get("location")).toContain(
        `flow_id=${flowResponse.flowId}`,
      );
      expect((postResponse as Response).headers.get("set-cookie")).toContain(
        "better-auth.session_token=magic-session-token",
      );
      const verificationRequest = betterAuthHandler.mock.calls[0]?.[0];
      expect(verificationRequest).toBeInstanceOf(Request);
      const verificationURL = new URL(verificationRequest!.url);
      expect(verificationURL.pathname).toBe(
        "/_agent-native/auth/ba/magic-link/verify",
      );
      expect(verificationURL.searchParams.get("token")).toBe(
        "magic-link-token",
      );
      const callbackURL = new URL(
        verificationURL.searchParams.get("callbackURL")!,
        "http://localhost",
      );
      expect(callbackURL.searchParams.get("flow_id")).toBe(flowResponse.flowId);
      expect(callbackURL.searchParams.get("verifier")).toBe(
        flowResponse.verifier,
      );

      const wrongVerifier = `${flowResponse.verifier.slice(0, -1)}x`;
      const wrongVerifierResponse = await callbackHandler(
        createMockEvent({
          path: "/_agent-native/auth/magic-link/desktop-callback",
          query: {
            flow_id: flowResponse.flowId,
            verifier: wrongVerifier,
          },
        }),
      );
      await expect(
        (wrongVerifierResponse as Response).text(),
      ).resolves.toContain("Connection failed");

      const callbackResponse = await callbackHandler(
        createMockEvent({
          path: "/_agent-native/auth/magic-link/desktop-callback",
          query: {
            flow_id: flowResponse.flowId,
            verifier: flowResponse.verifier,
          },
        }),
      );
      expect(callbackResponse).toBeInstanceOf(Response);
      await expect((callbackResponse as Response).text()).resolves.toContain(
        "Sign-in complete. You can return to the app.",
      );

      const electronFlowResponse = await magicLinkHandler(
        createJsonPostEvent("/_agent-native/auth/magic-link", {
          email: "owner@example.com",
          callbackURL: "/_agent-native/auth/magic-link/desktop-callback",
        }),
      );
      const electronCallbackResponse = await callbackHandler(
        createMockEvent({
          path: "/_agent-native/auth/magic-link/desktop-callback",
          query: {
            flow_id: electronFlowResponse.flowId,
            verifier: electronFlowResponse.verifier,
          },
          headers: {
            "user-agent":
              "Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.215",
          },
        }),
      );
      const electronCallbackHtml = await (
        electronCallbackResponse as Response
      ).text();
      expect(electronCallbackHtml).toContain(
        "Sign-in complete. You can return to the app.",
      );
      expect(electronCallbackHtml).not.toContain("window.close()");

      const replayResponse = await callbackHandler(
        createMockEvent({
          path: "/_agent-native/auth/magic-link/desktop-callback",
          query: {
            flow_id: flowResponse.flowId,
            verifier: flowResponse.verifier,
          },
        }),
      );
      await expect((replayResponse as Response).text()).resolves.toContain(
        "Connection failed",
      );

      await expect(
        exchangeHandler(
          createMockEvent({
            path: "/_agent-native/auth/desktop-exchange",
            query: {
              flow_id: flowResponse.flowId,
            },
            headers: {
              "x-agent-native-desktop-verifier": flowResponse.verifier,
            },
          }),
        ),
      ).resolves.toEqual({
        token: "magic-session-token",
        email: "owner@example.com",
        expiresAt: expect.any(Number),
      });
      expect(mockExecute).toHaveBeenCalledWith(
        expect.objectContaining({
          args: [
            "magic-session-token",
            "owner@example.com",
            expect.any(Number),
          ],
        }),
      );
      expect(signInMagicLink).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({
            callbackURL: expect.stringMatching(
              /desktop-callback\?flow_id=[^&]+&verifier=[^&]+/,
            ),
          }),
        }),
      );

      const errorFlowResponse = await magicLinkHandler(
        createJsonPostEvent("/_agent-native/auth/magic-link", {
          email: "owner@example.com",
          callbackURL: "/_agent-native/auth/magic-link/desktop-callback",
        }),
      );
      getSession.mockResolvedValueOnce(null as never);
      await callbackHandler(
        createMockEvent({
          path: "/_agent-native/auth/magic-link/desktop-callback",
          query: {
            flow_id: errorFlowResponse.flowId,
            verifier: errorFlowResponse.verifier,
          },
        }),
      );
      const exchangeErrorEvent = createMockEvent({
        path: "/_agent-native/auth/desktop-exchange",
        query: { flow_id: errorFlowResponse.flowId },
        headers: {
          "x-agent-native-desktop-verifier": errorFlowResponse.verifier,
        },
      });
      await expect(exchangeHandler(exchangeErrorEvent)).resolves.toMatchObject({
        error: expect.any(String),
        code: "callback_session_missing",
      });
      expect(exchangeErrorEvent.res.status).toBe(400);

      const invalidTokenFlowResponse = await magicLinkHandler(
        createJsonPostEvent("/_agent-native/auth/magic-link", {
          email: "owner@example.com",
          callbackURL: "/_agent-native/auth/magic-link/desktop-callback",
        }),
      );
      await callbackHandler(
        createMockEvent({
          path: "/_agent-native/auth/magic-link/desktop-callback",
          query: {
            flow_id: invalidTokenFlowResponse.flowId,
            verifier: invalidTokenFlowResponse.verifier,
            error: "INVALID_TOKEN",
          },
        }),
      );
      await expect(
        exchangeHandler(
          createMockEvent({
            path: "/_agent-native/auth/desktop-exchange",
            query: { flow_id: invalidTokenFlowResponse.flowId },
            headers: {
              "x-agent-native-desktop-verifier":
                invalidTokenFlowResponse.verifier,
            },
          }),
        ),
      ).resolves.toMatchObject({
        error: expect.any(String),
        code: "INVALID_TOKEN",
      });
    });

    it("sets first-run onboarding only for an authenticated callback", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("RESEND_API_KEY", "resend-example-key");
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => ({
              user: { id: "user_1", email: "new@example.com" },
              session: { token: "session_1" },
            })),
            signInEmail: vi.fn(),
            signInMagicLink: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => ({
          api: {
            getSession: vi.fn(async () => ({
              user: { id: "user_1", email: "new@example.com" },
              session: { token: "session_1" },
            })),
          },
        })),
      }));
      vi.doMock("../org/context.js", () => ({
        resolveOrgIdForEmailViaEvent: vi.fn(async () => "org_123"),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      const callbackPath = "/_agent-native/auth/magic-link/new-user";
      const magicLinkPath = "/_agent-native/auth/magic-link";
      const handler = app.use.mock.calls.find(
        (call: any[]) => call[0] === callbackPath || call[0] === magicLinkPath,
      )?.[1];
      expect(handler).toBeTypeOf("function");
      const callbackRouteIndex = app.use.mock.calls.findIndex(
        (call: any[]) => call[0] === callbackPath,
      );
      const magicLinkRouteIndex = app.use.mock.calls.findIndex(
        (call: any[]) => call[0] === magicLinkPath,
      );
      expect(callbackRouteIndex).toBeGreaterThanOrEqual(0);
      expect(magicLinkRouteIndex).toBeGreaterThan(callbackRouteIndex);

      const event = createMockEvent({
        path: callbackPath,
        query: { return: "/welcome" },
      });
      const response = await handler(event);

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe("/welcome");
      expect(response.headers.get("set-cookie")).toContain(
        "agent-native-first-run=1",
      );

      // A browser arriving with `?return=` lands on a page the edge cannot
      // append that query to.
      const navigation = createMockEvent({
        path: callbackPath,
        query: { return: "/welcome" },
        headers: { "sec-fetch-mode": "navigate" },
      });
      const page = await handler(navigation);
      expect(page.status).toBe(200);
      expect(page.headers.get("location")).toBeNull();
      expect(page.headers.get("set-cookie")).toContain(
        "agent-native-first-run=1",
      );
      expect(await page.text()).toContain('content="0;url=/welcome"');
    });

    it("sets first-run onboarding when the new-user callback has no resolved session", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("RESEND_API_KEY", "resend-example-key");
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signInMagicLink: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => ({
          api: { getSession: vi.fn(async () => null) },
        })),
      }));
      vi.doMock("../db/client.js", async (importOriginal) => ({
        ...(await importOriginal<typeof import("../db/client.js")>()),
        getDbExec: () => ({
          execute: vi.fn(async () => ({ rows: [] })),
        }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      const handler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/magic-link/new-user",
      )?.[1];

      const event = createMockEvent({
        path: "/_agent-native/auth/magic-link/new-user",
        query: { return: "/welcome" },
      });
      const response = await handler(event);

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe("/welcome");
      expect(response.headers.get("set-cookie") ?? "").toContain(
        "agent-native-first-run=1",
      );
    });
  });

  describe("resolveSignupTrackingIdentity", () => {
    it("uses explicit app and template environment values", async () => {
      vi.stubEnv("AGENT_NATIVE_APP", "agent-native-mail");
      vi.stubEnv("AGENT_NATIVE_TEMPLATE", "mail");
      const { resolveSignupTrackingIdentity, resolveSignupTrackingProperties } =
        await import("./better-auth-instance.js");

      expect(resolveSignupTrackingIdentity()).toEqual({
        app: "agent-native-mail",
        template: "mail",
      });
      expect(resolveSignupTrackingProperties()).toEqual({
        app: "agent-native-mail",
        template: "mail",
        agent_native_app: "agent-native-mail",
        agent_native_template: "mail",
      });
    });

    it("infers first-party template identity from agent-native production URLs", async () => {
      vi.stubEnv("APP_URL", "https://content.agent-native.com");
      vi.stubEnv("npm_package_name", "@agent-native/framework");
      const { resolveSignupTrackingIdentity } =
        await import("./better-auth-instance.js");

      expect(resolveSignupTrackingIdentity()).toEqual({
        app: "content",
        template: "content",
      });
    });

    it("keeps custom app ids without inventing a built-in template", async () => {
      vi.stubEnv("npm_package_name", "customer-crm");
      const { resolveSignupTrackingIdentity } =
        await import("./better-auth-instance.js");

      expect(resolveSignupTrackingIdentity()).toEqual({
        app: "customer-crm",
      });
    });
  });

  describe("autoMountAuth", () => {
    it("throws when app is null/undefined in production mode", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "secret");
      const { autoMountAuth } = await import("./auth.js");

      await expect(autoMountAuth(null as any)).rejects.toThrow(
        "autoMountAuth: H3 app is required",
      );
    });

    it("returns false when app is null in dev mode", async () => {
      vi.stubEnv("NODE_ENV", "development");
      const { autoMountAuth } = await import("./auth.js");

      expect(await autoMountAuth(null as any)).toBe(false);
    });

    it("enables Better Auth in dev mode", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("DEBUG", "1");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      const { autoMountAuth } = await import("./auth.js");

      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const app = createMockApp();
      const result = await autoMountAuth(app);

      expect(result).toBe(true);
      const allLogs = logSpy.mock.calls.map((c) => c[0]).join(" ");
      expect(
        allLogs.includes("Better Auth") ||
          allLogs.includes("Auth guard registered"),
      ).toBe(true);
      logSpy.mockRestore();
      errorSpy.mockRestore();
    });

    it("passes a custom max age through to Better Auth", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      const getBetterAuth = vi.fn(async () => ({
        handler: vi.fn(async () => new Response("{}")),
        api: {
          getSession: vi.fn(async () => null),
          signInEmail: vi.fn(),
          signUpEmail: vi.fn(),
          signOut: vi.fn(),
        },
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth,
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      await autoMountAuth(createMockApp(), { maxAge: 60 * 60 * 24 * 90 });

      expect(getBetterAuth).toHaveBeenCalledWith(
        expect.objectContaining({ sessionMaxAge: 60 * 60 * 24 * 90 }),
      );
    });

    it("rotates legacy sessions when two-factor routes replace Better Auth sessions", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_DISABLED", "0");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const email = "user@example.com";
      const legacySessions = new Map<string, string>([
        ["current-session-token", email],
      ]);
      const betterAuthSessions = new Set(["current-session-token"]);
      let failBetterAuthSessionLookup = false;
      let failLegacySessionMirror = false;
      let failLegacySessionRemoval = false;
      let transactionSessions: Map<string, string> | undefined;
      const execute = vi.fn(
        async (query: string | { sql: string; args?: unknown[] }) => {
          const ledger = storeLedgerResult(
            typeof query === "string" ? query : query.sql,
          );
          if (ledger) return ledger;
          if (typeof query === "string") return { rows: [] };
          const token = query.args?.[0] as string | undefined;
          const sessions = transactionSessions ?? legacySessions;
          if (query.sql.includes("SELECT email, created_at FROM sessions")) {
            const rowEmail = token ? sessions.get(token) : undefined;
            return {
              rows: rowEmail
                ? [{ email: rowEmail, created_at: Date.now() }]
                : [],
            };
          }
          if (query.sql.startsWith("DELETE FROM sessions WHERE token = ?")) {
            if (failLegacySessionRemoval) throw new Error("connection reset");
            if (token) sessions.delete(token);
            return { rows: [] };
          }
          if (query.sql.startsWith("INSERT INTO sessions")) {
            if (failLegacySessionMirror) throw new Error("connection reset");
            if (token) sessions.set(token, query.args?.[1] as string);
            return { rows: [] };
          }
          if (query.sql.includes('FROM "session" s JOIN "user"')) {
            if (failBetterAuthSessionLookup)
              throw new Error("connection reset");
            return token && betterAuthSessions.has(token)
              ? { rows: [{ email }] }
              : { rows: [] };
          }
          return { rows: [] };
        },
      );
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({
          execute,
          transaction: async (
            run: (tx: { execute: typeof execute }) => unknown,
          ) => {
            transactionSessions = new Map(legacySessions);
            try {
              const result = await run({ execute });
              legacySessions.clear();
              for (const [token, rowEmail] of transactionSessions) {
                legacySessions.set(token, rowEmail);
              }
              return result;
            } finally {
              transactionSessions = undefined;
            }
          },
        }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const issueReplacementSession = vi.fn(
        async ({ headers: requestHeaders }: { headers: Headers }) => {
          expect(requestHeaders.get("authorization")).toBe(
            "Bearer current-session-token",
          );
          const replacementToken = "replacement-session-token";
          betterAuthSessions.delete("current-session-token");
          betterAuthSessions.add(replacementToken);
          const headers = new Headers();
          headers.append(
            "set-cookie",
            `an.session_token=${replacementToken}; Path=/; HttpOnly`,
          );
          return { headers, response: { status: true } };
        },
      );
      const betterAuth = {
        handler: vi.fn(async () => new Response("{}")),
        api: {
          enableTwoFactor: issueReplacementSession,
          disableTwoFactor: issueReplacementSession,
          getSession: vi.fn(async ({ headers }: { headers: Headers }) => {
            const token =
              headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
              headers.get("cookie")?.match(/(?:^|;\s*)an_session=([^;]+)/)?.[1];
            return token && betterAuthSessions.has(token)
              ? {
                  user: { id: "user-id", email },
                  session: { token },
                }
              : null;
          }),
          signInEmail: vi.fn(),
          signUpEmail: vi.fn(),
          signOut: vi.fn(),
        },
      };
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => betterAuth),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../org/context.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        resolveOrgIdForEmailViaEvent: vi.fn(async () => null),
      }));

      const { autoMountAuth, getSession } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      for (const path of [
        "/_agent-native/auth/two-factor/enable",
        "/_agent-native/auth/two-factor/disable",
      ]) {
        legacySessions.clear();
        legacySessions.set("current-session-token", email);
        betterAuthSessions.clear();
        betterAuthSessions.add("current-session-token");
        const handler = app.use.mock.calls.find(
          (call: any[]) => call[0] === path,
        )?.[1];
        expect(handler).toBeTypeOf("function");
        const event = createJsonPostEvent(
          path,
          {},
          {
            cookie: "an_session=current-session-token",
          },
        );

        await handler(event);

        expect(event.res.headers.get("set-cookie")).toContain(
          "an.session_token=replacement-session-token",
        );
        expect(event.res.headers.get("set-cookie")).toContain(
          "an_session=replacement-session-token",
        );
        expect(legacySessions.has("current-session-token")).toBe(false);
        expect(legacySessions.get("replacement-session-token")).toBe(email);

        const staleSession = await getSession(
          createMockEvent({
            path: "/_agent-native/auth/session",
            headers: { cookie: "an_session=current-session-token" },
          }),
        );
        expect(staleSession).toBeNull();

        const callCount = issueReplacementSession.mock.calls.length;
        const unauthorized = createJsonPostEvent(path, {});
        expect(await handler(unauthorized)).toEqual({
          error: "Not authenticated",
        });
        expect(unauthorized.res.status).toBe(401);
        expect(issueReplacementSession).toHaveBeenCalledTimes(callCount);
      }

      for (const [path, failLookup, failMirror, failRemoval] of [
        ["/_agent-native/auth/two-factor/enable", true, false, false],
        ["/_agent-native/auth/two-factor/disable", false, true, false],
        ["/_agent-native/auth/two-factor/enable", false, false, true],
      ] as const) {
        legacySessions.clear();
        legacySessions.set("current-session-token", email);
        betterAuthSessions.clear();
        betterAuthSessions.add("current-session-token");
        failBetterAuthSessionLookup = failLookup;
        failLegacySessionMirror = failMirror;
        failLegacySessionRemoval = failRemoval;

        const handler = app.use.mock.calls.find(
          (call: any[]) => call[0] === path,
        )?.[1];
        const event = createJsonPostEvent(
          path,
          {},
          {
            cookie: "an_session=current-session-token",
          },
        );
        const result = await handler(event);

        expect(result).toMatchObject({ error: expect.any(String) });
        expect(legacySessions.get("current-session-token")).toBe(email);
        expect(legacySessions.has("replacement-session-token")).toBe(false);
        expect(event.res.headers.get("set-cookie") ?? "").not.toContain(
          "replacement-session-token",
        );
      }
    });

    it("enables Better Auth when no tokens in production", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("DEBUG", "1");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      const { autoMountAuth } = await import("./auth.js");

      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const app = createMockApp();
      const result = await autoMountAuth(app);

      expect(result).toBe(true);
      const allLogs = logSpy.mock.calls.map((c) => c[0]).join(" ");
      expect(
        allLogs.includes("Better Auth") ||
          allLogs.includes("Auth guard registered"),
      ).toBe(true);
      logSpy.mockRestore();
      errorSpy.mockRestore();
    });

    it("opts the current browser out and forwards Better Auth logout cookies", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_DISABLED", "1");
      vi.stubEnv("COOKIE_DOMAIN", ".example.com");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(async () => {
              const headers = new Headers();
              headers.append(
                "set-cookie",
                "better-auth.session_data=; Max-Age=0; Path=/",
              );
              return { headers };
            }),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => {
          const execute = vi.fn(async (query: any) => {
            const sql = typeof query === "string" ? query : query.sql;
            return sql?.includes("to_regclass")
              ? { rows: [{ user_table: "user", session_table: "session" }] }
              : { rows: [] };
          });
          return {
            execute,
            transaction: async (
              run: (tx: { execute: typeof execute }) => unknown,
            ) => run({ execute }),
          };
        },
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));

      const { autoMountAuth, SESSION_HINT_COOKIE } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const logoutHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/logout",
      )?.[1];
      const event = createJsonPostEvent(
        "/_agent-native/auth/logout",
        {},
        { "x-forwarded-proto": "https" },
      );

      await logoutHandler(event);

      const setCookie = event.res.headers.get("set-cookie") ?? "";
      expect(setCookie).toContain("agent-native-first-run=; Max-Age=0");
      expect(setCookie).toContain(
        "agent-native-first-run=; Max-Age=0; Domain=.example.com",
      );
      expect(setCookie).toContain("_auth_disabled_opt_out=1");
      expect(setCookie).toContain(
        `${SESSION_HINT_COOKIE}=; Max-Age=0; Domain=.example.com`,
      );
      expect(setCookie).toContain(
        `${SESSION_HINT_COOKIE}=; Max-Age=0; Path=/; Secure; Partitioned; SameSite=None`,
      );
      expect(setCookie).toContain(
        `${SESSION_HINT_COOKIE}=; Max-Age=0; Domain=.example.com; Path=/; Secure; Partitioned; SameSite=None`,
      );
      expect(setCookie).toContain("HttpOnly");
      expect(setCookie).toContain("SameSite=None");
      expect(setCookie).toContain("Secure");
      expect(setCookie).toContain("Partitioned");
      expect(setCookie).toContain(
        "better-auth.session_data=; Max-Age=0; Path=/",
      );
    });

    it("clears the HttpOnly session cookie in the same partition it was set in", async () => {
      // CHIPS keeps a `Partitioned` cookie and an unpartitioned cookie of the
      // same name in separate jars. `setFrameworkSessionCookie` writes
      // `an_session` with `Partitioned` on HTTPS, so a delete without it
      // targets the wrong jar: the browser keeps sending the session token
      // after logout, and any instance whose session-email cache still holds
      // that token answers "authenticated" as the previous account.
      //
      // The looser `toContain("Partitioned")` assertion above passes on the
      // non-HttpOnly hint cookie alone, so it never inspected the cookie that
      // actually carries the session.
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("COOKIE_DOMAIN", ".example.com");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(async () => ({ headers: new Headers() })),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => {
          const execute = vi.fn(async (query: any) => {
            const sql = typeof query === "string" ? query : query.sql;
            return sql?.includes("to_regclass")
              ? { rows: [{ user_table: "user", session_table: "session" }] }
              : { rows: [] };
          });
          return {
            execute,
            transaction: async (
              run: (tx: { execute: typeof execute }) => unknown,
            ) => run({ execute }),
          };
        },
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));

      const { autoMountAuth, COOKIE_NAME } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const logoutHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/logout",
      )?.[1];
      const event = createJsonPostEvent(
        "/_agent-native/auth/logout",
        {},
        {
          "x-forwarded-proto": "https",
          cookie: `${COOKIE_NAME}=session-token-abc`,
        },
      );

      await logoutHandler(event);

      const clears = (event.res.headers.get("set-cookie") ?? "")
        .split(/,\s*(?=[^;,\s]+=)/)
        .map((cookie: string) => cookie.trim())
        .filter((cookie: string) =>
          cookie.startsWith(`${COOKIE_NAME}=; Max-Age=0`),
        );

      // Both jars, in both domain scopes. The partitioned delete is what
      // logout was missing; the unpartitioned one still has to go out for a
      // cookie stored before CHIPS or over plain HTTP on a host later served
      // over HTTPS. h3's set-cookie dedupe ignores `Partitioned`, so these two
      // only coexist because the helper works around it.
      expect(new Set(clears)).toEqual(
        new Set([
          `${COOKIE_NAME}=; Max-Age=0; Path=/; Secure; Partitioned; SameSite=None`,
          `${COOKIE_NAME}=; Max-Age=0; Path=/; Secure; SameSite=None`,
          `${COOKIE_NAME}=; Max-Age=0; Domain=.example.com; Path=/; Secure; Partitioned; SameSite=None`,
          `${COOKIE_NAME}=; Max-Age=0; Domain=.example.com; Path=/; Secure; SameSite=None`,
        ]),
      );
    });

    it("leaves the new token as the last word when a session replaces an old one", async () => {
      // setFrameworkSessionCookie clears before it sets, and clearing now
      // emits a delete per CHIPS jar. h3 already lets a domain-scoped delete
      // survive alongside the set (it does on `main` too), which is harmless
      // only because a browser applies Set-Cookie in order. So the invariant
      // is not "one header" — it is that nothing after the set takes the
      // session back off. A stray trailing delete would log the user out on
      // the very request that signed them in.
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("COOKIE_DOMAIN", ".example.com");

      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));

      const { setFrameworkSessionCookie, COOKIE_NAME } =
        await import("./auth.js");
      const event = createMockEvent({
        headers: { "x-forwarded-proto": "https" },
      });

      setFrameworkSessionCookie(event, "fresh-token");

      const sessionCookies = event.res.headers
        .getSetCookie()
        .filter((cookie: string) => cookie.startsWith(`${COOKIE_NAME}=`));

      expect(sessionCookies.at(-1)).toContain(`${COOKIE_NAME}=fresh-token`);
      expect(sessionCookies.at(-1)).toContain("Partitioned");
      expect(new Set(sessionCookies).size).toBe(sessionCookies.length);
    });

    it("keeps logout cookie clears unpartitioned over plain HTTP", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.COOKIE_DOMAIN;
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(async () => ({ headers: new Headers() })),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => {
          const execute = vi.fn(async (query: any) => {
            const sql = typeof query === "string" ? query : query.sql;
            return sql?.includes("to_regclass")
              ? { rows: [{ user_table: "user", session_table: "session" }] }
              : { rows: [] };
          });
          return {
            execute,
            transaction: async (
              run: (tx: { execute: typeof execute }) => unknown,
            ) => run({ execute }),
          };
        },
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));

      const { autoMountAuth, COOKIE_NAME } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const logoutHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/logout",
      )?.[1];
      const event = createJsonPostEvent(
        "/_agent-native/auth/logout",
        {},
        { cookie: `${COOKIE_NAME}=session-token-abc` },
      );

      await expect(logoutHandler(event)).resolves.toEqual({ ok: true });

      const setCookie = event.res.headers.get("set-cookie") ?? "";
      expect(setCookie).toContain(`${COOKIE_NAME}=; Max-Age=0; Path=/`);
      expect(setCookie).not.toContain("Partitioned");
    });

    it("revokes embed sessions for every signed-out identity before clearing cookies", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("OAUTH_STATE_SECRET", "auth-logout-test-secret");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const revokeEmbedSessionsForOwners = vi.fn(
        async (_emails: string[]) => {},
      );
      vi.doMock("./embed-session.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        revokeEmbedSessionsForOwners,
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => null),
        getBetterAuthSync: vi.fn(() => null),
      }));
      const mockExecute = vi.fn(async (query: any) => {
        const sql = typeof query === "string" ? query : query.sql;
        const args = typeof query === "string" ? undefined : query.args;
        if (sql?.includes("to_regclass")) {
          return {
            rows: [{ user_table: "user", session_table: "session" }],
          };
        }
        if (
          sql?.includes("SELECT email, created_at FROM sessions") &&
          args?.[0] === "normal-session"
        ) {
          return {
            rows: [
              { email: "other-owner@example.com", created_at: Date.now() },
            ],
          };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));
      vi.doMock("./legacy-auth-migration.js", () => ({
        resolveCanonicalUserForLegacySession: vi.fn(async () => null),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const { signEmbedSessionToken } = await import("./embed-session.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const logoutHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/logout",
      )?.[1];
      const embedToken = signEmbedSessionToken({
        ownerEmail: "owner@example.com",
        targetPath: "/inbox",
        audienceHost: "http://localhost",
      });
      const event = createJsonPostEvent(
        "/_agent-native/auth/logout",
        {},
        {
          cookie: `an_embed_session=${embedToken}; an_session=normal-session`,
          host: "localhost",
        },
      );

      await expect(logoutHandler(event)).resolves.toEqual({ ok: true });

      expect(
        new Set(
          revokeEmbedSessionsForOwners.mock.calls.flatMap(([emails]) => emails),
        ),
      ).toEqual(new Set(["owner@example.com", "other-owner@example.com"]));
      expect(event.res.headers.get("set-cookie") ?? "").toContain(
        "an_embed_session=; Max-Age=0",
      );

      revokeEmbedSessionsForOwners.mockRejectedValueOnce(
        new Error("revocation store unavailable"),
      );
      const failedEvent = createJsonPostEvent(
        "/_agent-native/auth/logout",
        {},
        { cookie: `an_embed_session=${embedToken}`, host: "localhost" },
      );
      await expect(logoutHandler(failedEvent)).resolves.toEqual({
        error: "Unable to revoke session",
      });
      expect(failedEvent.res.status).toBe(503);
      expect(failedEvent.res.headers.get("set-cookie") ?? "").not.toContain(
        "an_embed_session=; Max-Age=0",
      );
    }, 30_000);

    it("revokes all-session embed access before changing cookies and fails closed", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("OAUTH_STATE_SECRET", "auth-logout-all-test-secret");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const operations: string[] = [];
      let failRevocation = false;
      let failUserTableLookup = false;
      let failDatabaseDeleteAt: number | null = null;
      let databaseDeleteCount = 0;
      const deletedLegacyEmails = new Set<string>();
      const embedTokens: string[] = [];
      const resolveEmbedSessionFromRequest = vi.fn(async (event: any) =>
        event.headers
          ?.get("cookie")
          ?.includes(`${EMBED_SESSION_COOKIE}=${embedTokens[0]}`)
          ? {
              email: "embed-owner@example.com",
              token: embedTokens[0],
              targetPath: "/inbox",
            }
          : null,
      );
      const mockExecute = vi.fn(async (query: any) => {
        const sql = typeof query === "string" ? query : query.sql;
        const args = typeof query === "string" ? [] : query.args;
        if (
          failUserTableLookup &&
          sql?.includes('SELECT u.email FROM "session"')
        ) {
          throw Object.assign(new Error('relation "user" does not exist'), {
            code: "42P01",
          });
        }
        if (sql?.includes("to_regclass")) {
          return {
            rows: [
              {
                user_table: failUserTableLookup ? null : "user",
                session_table: failUserTableLookup ? null : "session",
              },
            ],
          };
        }
        if (typeof sql === "string" && sql.startsWith("DELETE")) {
          operations.push(sql);
          databaseDeleteCount++;
          if (databaseDeleteCount === failDatabaseDeleteAt) {
            throw new Error("session delete failed");
          }
          if (sql === "DELETE FROM sessions WHERE email = ?") {
            deletedLegacyEmails.add(String(args?.[0]));
          }
        }
        return {
          rows: sql?.includes('SELECT id FROM "user"')
            ? [{ id: `user-${args?.[0]}` }]
            : sql?.includes("SELECT email, created_at FROM sessions") &&
                args?.[0] === "legacy-session-b"
              ? deletedLegacyEmails.has("framework-cookie-owner@example.com")
                ? []
                : [{ email: "framework-cookie-owner@example.com" }]
              : sql?.includes("SELECT email, created_at FROM sessions") &&
                  args?.[0] === "bearer-session-d"
                ? [{ email: "bearer-owner@example.com" }]
                : sql?.includes('SELECT u.email FROM "session"') &&
                    args?.[0] === "better-auth-session-c"
                  ? [{ email: "better-auth-cookie-owner@example.com" }]
                  : [],
        };
      });
      const revokeEmbedSessionsForOwners = vi.fn(
        async (
          emails: string[],
          inTransaction?: (tx: {
            execute: typeof mockExecute;
          }) => Promise<void>,
        ) => {
          const operationCount = operations.length;
          const deletedBefore = new Set(deletedLegacyEmails);
          try {
            for (const email of emails) operations.push(`revoke:${email}`);
            if (failRevocation) {
              throw new Error("revocation store unavailable");
            }
            await inTransaction?.({ execute: mockExecute });
          } catch (error) {
            deletedLegacyEmails.clear();
            for (const email of deletedBefore) deletedLegacyEmails.add(email);
            operations.splice(operationCount);
            throw error;
          }
        },
      );
      const auth = {
        handler: vi.fn(async () => new Response("{}")),
        api: {
          getSession: vi.fn(async () => null),
          signOut: vi.fn(async () => ({ headers: new Headers() })),
        },
      };

      vi.doMock("./embed-session.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        revokeEmbedSessionsForOwners,
        resolveEmbedSessionFromRequest,
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: vi.fn(async () => auth),
        getBetterAuthSync: vi.fn(() => auth),
        resumeIdentityRekeysForEmail: vi.fn(async () => {}),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));
      vi.doMock("../org/context.js", () => ({
        resolveOrgIdForEmailViaEvent: vi.fn(async () => null),
      }));

      const {
        autoMountAuth,
        BETTER_AUTH_COOKIE_PREFIX,
        COOKIE_NAME,
        getSession,
      } = await import("./auth.js");
      const { signEmbedSessionToken } = await import("./embed-session.js");
      embedTokens.push(
        signEmbedSessionToken({
          ownerEmail: "embed-owner@example.com",
          targetPath: "/inbox",
          audienceHost: "http://localhost",
        }),
        signEmbedSessionToken({
          ownerEmail: "second-embed-owner@example.com",
          targetPath: "/inbox",
          audienceHost: "http://localhost",
        }),
        signEmbedSessionToken({
          ownerEmail: "capability-owner@example.com",
          targetPath: "/inbox",
          scope: "capability:calendar.read",
          audienceHost: "http://localhost",
        }),
      );
      const mixedCookieHeaders = {
        cookie: [
          `${EMBED_SESSION_COOKIE}=${embedTokens[0]}`,
          `${EMBED_SESSION_COOKIE}=${embedTokens[1]}`,
          `${EMBED_SESSION_COOKIE}=${embedTokens[2]}`,
          `${COOKIE_NAME}=legacy-session-b`,
          `${BETTER_AUTH_COOKIE_PREFIX}.session_token=better-auth-session-c`,
        ].join("; "),
        authorization: "Bearer bearer-session-d",
        host: "localhost",
      };
      const app = createMockApp();
      await autoMountAuth(app);
      const logoutAllHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/logout-all",
      )?.[1];

      operations.length = 0;
      const event = createJsonPostEvent(
        "/_agent-native/auth/logout-all",
        {},
        mixedCookieHeaders,
      );
      await expect(logoutAllHandler(event)).resolves.toEqual({ ok: true });
      expect(
        revokeEmbedSessionsForOwners.mock.calls.flatMap(([emails]) => emails),
      ).toEqual([
        "embed-owner@example.com",
        "bearer-owner@example.com",
        "second-embed-owner@example.com",
        "framework-cookie-owner@example.com",
        "better-auth-cookie-owner@example.com",
      ]);
      expect(
        operations
          .filter((operation) => operation.startsWith("revoke:"))
          .at(-1),
      ).toBe("revoke:better-auth-cookie-owner@example.com");
      expect(
        operations.findIndex((operation) => operation.startsWith("DELETE")),
      ).toBeGreaterThan(
        operations.findLastIndex((operation) =>
          operation.startsWith("revoke:"),
        ),
      );
      expect(event.res.headers.get("set-cookie") ?? "").toContain(
        `${COOKIE_NAME}=; Max-Age=0`,
      );
      expect(event.res.headers.get("set-cookie") ?? "").toContain(
        `${EMBED_SESSION_COOKIE}=; Max-Age=0`,
      );

      operations.length = 0;
      databaseDeleteCount = 0;
      deletedLegacyEmails.clear();
      failDatabaseDeleteAt = 9;
      const databaseFailedEvent = createJsonPostEvent(
        "/_agent-native/auth/logout-all",
        {},
        mixedCookieHeaders,
      );
      await expect(logoutAllHandler(databaseFailedEvent)).resolves.toEqual({
        error: "session delete failed",
      });
      expect(databaseFailedEvent.res.status).toBe(500);
      expect(databaseFailedEvent.res.headers.get("set-cookie") ?? "").toBe("");
      await expect(
        getSession(
          createJsonPostEvent(
            "/_agent-native/auth/session",
            {},
            {
              cookie: `${COOKIE_NAME}=legacy-session-b`,
              host: "localhost",
            },
          ),
        ),
      ).resolves.toMatchObject({
        email: "framework-cookie-owner@example.com",
      });

      operations.length = 0;
      failDatabaseDeleteAt = null;
      databaseDeleteCount = 0;
      deletedLegacyEmails.clear();
      failRevocation = true;
      const failedEvent = createJsonPostEvent(
        "/_agent-native/auth/logout-all",
        {},
        mixedCookieHeaders,
      );
      await expect(logoutAllHandler(failedEvent)).resolves.toEqual({
        error: "revocation store unavailable",
      });
      expect(failedEvent.res.status).toBe(500);
      expect(
        operations.some((operation) => operation.startsWith("DELETE")),
      ).toBe(false);
      expect(failedEvent.res.headers.get("set-cookie") ?? "").toBe("");

      operations.length = 0;
      failRevocation = false;
      failUserTableLookup = true;
      const tokenOnlyEvent = createJsonPostEvent(
        "/_agent-native/auth/logout-all",
        {},
        {
          cookie: `${EMBED_SESSION_COOKIE}=${embedTokens[0]}; ${COOKIE_NAME}=stale-token`,
          host: "localhost",
        },
      );
      await expect(logoutAllHandler(tokenOnlyEvent)).resolves.toEqual({
        ok: true,
      });
      expect(operations).toContain("DELETE FROM sessions WHERE email = ?");
      expect(tokenOnlyEvent.res.headers.get("set-cookie") ?? "").toContain(
        `${EMBED_SESSION_COOKIE}=; Max-Age=0`,
      );
    }, 30_000);

    it("revokes the Better Auth session row directly so logout can't be resurrected by the legacy-cookie fallback", async () => {
      // Reproduces the reported bug: a token whose legacy `sessions` row was
      // never written (the magic-link `addSession` mirror is best-effort —
      // see `persistMagicLinkLegacySession`) resolves through Better Auth's
      // own `"session"` table via `emailFromBetterAuthSessionToken`.
      // `auth.api.signOut()` can't revoke it because it looks for Better
      // Auth's own session cookie, which the browser never held — only the
      // framework's `an_session` cookie carrying the same token value. If
      // logout relies solely on `signOut()`, this session survives logout
      // and `getSession()` resurrects the "logged out" user on the very next
      // request.
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("COOKIE_DOMAIN", ".example.com");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const liveBetterAuthTokens = new Set([
        "ba_session_token",
        "ba_cookie_token",
      ]);
      const mockExecute = vi.fn().mockImplementation((query: any) => {
        const sql = typeof query === "string" ? query : query.sql;
        const args = typeof query === "string" ? undefined : query.args;
        if (sql?.includes("to_regclass")) {
          return {
            rows: [{ user_table: "user", session_table: "session" }],
          };
        }
        if (typeof sql !== "string") return { rows: [] };
        if (sql.includes('DELETE FROM "session"')) {
          liveBetterAuthTokens.delete(args?.[0]);
          return { rows: [] };
        }
        if (sql.includes('FROM "session"') && args?.[0]) {
          return liveBetterAuthTokens.has(args[0])
            ? { rows: [{ email: "designer@example.com" }] }
            : { rows: [] };
        }
        // The legacy `sessions` table never has this token — modeling the
        // best-effort `addSession()` mirror having failed to persist.
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({
          execute: mockExecute,
          transaction: async (
            run: (tx: { execute: typeof mockExecute }) => unknown,
          ) => run({ execute: mockExecute }),
        }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => ({
          api: {
            getSession: vi.fn(async ({ headers }: { headers: Headers }) => {
              const token = headers
                .get("cookie")
                ?.match(
                  /(?:^|;\s*)(?:__Secure-)?[\w.-]*session_token=([^;]+)/,
                )?.[1];
              return token && liveBetterAuthTokens.has(token)
                ? {
                    user: {
                      id: "ba-user",
                      email: "designer@example.com",
                    },
                    session: { token },
                  }
                : null;
            }),
            signOut: vi.fn(async () => ({ headers: new Headers() })),
          },
        }),
        getBetterAuthSync: () => null,
      }));
      vi.doMock("./legacy-auth-migration.js", () => ({
        resolveCanonicalUserForLegacySession: vi.fn(async () => null),
      }));
      vi.doMock("../org/context.js", () => ({
        resolveOrgIdForEmailViaEvent: vi.fn(async () => null),
      }));

      const { autoMountAuth, BETTER_AUTH_COOKIE_PREFIX, getSession } =
        await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const logoutHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/logout",
      )?.[1];
      const logoutEvent = createJsonPostEvent(
        "/_agent-native/auth/logout",
        {},
        {
          "x-forwarded-proto": "https",
          cookie: [
            "an_session=ba_session_token",
            `__Secure-${BETTER_AUTH_COOKIE_PREFIX}.session_token=ba_cookie_token`,
            `__Secure-${BETTER_AUTH_COOKIE_PREFIX}.session_data=stale-cache`,
          ].join("; "),
        },
      );

      const sessionBeforeLogout = createMockEvent({
        headers: { cookie: "an_session=ba_session_token" },
      });
      expect(await getSession(sessionBeforeLogout)).toEqual({
        email: "designer@example.com",
        token: "ba_session_token",
      });
      const sessionBeforeLogoutWithBetterAuthCookie = createMockEvent({
        headers: {
          cookie: `__Secure-${BETTER_AUTH_COOKIE_PREFIX}.session_token=ba_cookie_token`,
        },
      });
      expect(
        await getSession(sessionBeforeLogoutWithBetterAuthCookie),
      ).toMatchObject({
        email: "designer@example.com",
        token: "ba_cookie_token",
      });

      await logoutHandler(logoutEvent);

      expect(liveBetterAuthTokens.size).toBe(0);

      const cookieClears = logoutEvent.res.headers.getSetCookie();
      const betterAuthCookieNames = [
        "session_token",
        "session_data",
        "dont_remember",
      ].flatMap((suffix) => {
        const name = `${BETTER_AUTH_COOKIE_PREFIX}.${suffix}`;
        return [name, `__Secure-${name}`];
      });
      const cookieScopes = [
        "Path=/; Secure; Partitioned; SameSite=None",
        "Path=/; Secure; SameSite=None",
        "Domain=.example.com; Path=/; Secure; Partitioned; SameSite=None",
        "Domain=.example.com; Path=/; Secure; SameSite=None",
      ];
      expect(cookieClears).toEqual(
        expect.arrayContaining([
          ...betterAuthCookieNames.flatMap((name) =>
            cookieScopes.map((scope) => `${name}=; Max-Age=0; ${scope}`),
          ),
        ]),
      );

      const sessionAfterLogout = createMockEvent({
        headers: { cookie: "an_session=ba_session_token" },
      });
      expect(await getSession(sessionAfterLogout)).toBeNull();
      const sessionAfterLogoutWithBetterAuthCookie = createMockEvent({
        headers: {
          cookie: `__Secure-${BETTER_AUTH_COOKIE_PREFIX}.session_token=ba_cookie_token`,
        },
      });
      expect(
        await getSession(sessionAfterLogoutWithBetterAuthCookie),
      ).toBeNull();
    }, 15_000);

    it("reports a failed Better Auth session revoke during logout instead of swallowing it", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn().mockImplementation((query: any) => {
        const sql = typeof query === "string" ? query : query.sql;
        if (sql?.includes("to_regclass")) {
          return {
            rows: [{ user_table: "user", session_table: "session" }],
          };
        }
        if (typeof sql === "string" && sql.includes('DELETE FROM "session"')) {
          throw new Error("connection reset");
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({
          execute: mockExecute,
          transaction: async (
            run: (tx: { execute: typeof mockExecute }) => unknown,
          ) => run({ execute: mockExecute }),
        }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));
      const signOut = vi.fn(async () => ({ headers: new Headers() }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => ({
          api: { signOut },
        }),
        getBetterAuthSync: () => null,
      }));
      const captureAuthError = vi.fn();
      vi.doMock("./sentry.js", () => ({ captureAuthError }));

      const { autoMountAuth, BETTER_AUTH_COOKIE_PREFIX } =
        await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const logoutHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/logout",
      )?.[1];
      const logoutEvent = createJsonPostEvent(
        "/_agent-native/auth/logout",
        {},
        {
          cookie: [
            "an_session=ba_session_token",
            `__Secure-${BETTER_AUTH_COOKIE_PREFIX}.session_token=ba_cookie_token`,
          ].join("; "),
        },
      );

      await expect(logoutHandler(logoutEvent)).resolves.toEqual({
        error: "Unable to revoke session",
      });
      expect(logoutEvent.res.status).toBe(503);
      expect(signOut).not.toHaveBeenCalled();
      expect(
        logoutEvent.res.headers
          .getSetCookie()
          .some((cookie) =>
            /^(?:an_session|__Secure-an\.session_token)=;/.test(cookie),
          ),
      ).toBe(false);

      expect(captureAuthError).toHaveBeenCalledWith(
        expect.objectContaining({ message: "connection reset" }),
        { route: "logout" },
      );
    });

    it("clears a stale cookie on BYOA apps without Better Auth tables", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn(async (query: any) => {
        const sql = typeof query === "string" ? query : query.sql;
        if (typeof sql === "string" && sql.includes('FROM "session"')) {
          throw Object.assign(new Error('relation "session" does not exist'), {
            code: "42P01",
          });
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({
          execute: mockExecute,
          transaction: async (
            run: (tx: { execute: typeof mockExecute }) => unknown,
          ) => run({ execute: mockExecute }),
        }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => null,
        getBetterAuthSync: () => null,
      }));

      const { autoMountAuth, COOKIE_NAME } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app, { getSession: async () => null });

      const logoutHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/logout",
      )?.[1];
      const event = createJsonPostEvent(
        "/_agent-native/auth/logout",
        {},
        { cookie: `${COOKIE_NAME}=stale-token` },
      );

      await expect(logoutHandler(event)).resolves.toEqual({ ok: true });
      expect(event.res.headers.get("set-cookie") ?? "").toContain(
        `${COOKIE_NAME}=; Max-Age=0`,
      );
    });

    it("refuses built-in password login when the app supplies getSession", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      const getSession = vi.fn(async () => null);

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app, { getSession });

      const loginHandler = app.use.mock.calls.find(
        (call: unknown[]) => call[0] === "/_agent-native/auth/login",
      )?.[1];
      expect(loginHandler).toBeTypeOf("function");
      const event = createJsonPostEvent("/_agent-native/auth/login", {
        email: "someone@example.com",
        password: "placeholder-password",
      });

      expect(await loginHandler(event)).toEqual({
        error: expect.stringContaining("custom auth provider"),
      });
      expect(event.res.status).toBe(501);
      expect(event.res.headers.get("set-cookie")).toBeNull();
      expect(getSession).not.toHaveBeenCalled();
    });

    it("reports an unavailable Better Auth instance during logout", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const authError = new Error("auth store unavailable");
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => {
          throw authError;
        },
        getBetterAuthSync: () => null,
      }));
      const captureAuthError = vi.fn();
      vi.doMock("./sentry.js", () => ({ captureAuthError }));

      const { autoMountAuth, BETTER_AUTH_COOKIE_PREFIX } =
        await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const logoutHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/logout",
      )?.[1];
      const logoutEvent = createJsonPostEvent(
        "/_agent-native/auth/logout",
        {},
        {
          cookie: [
            "an_session=ba_session_token",
            `__Secure-${BETTER_AUTH_COOKIE_PREFIX}.session_token=ba_cookie_token`,
          ].join("; "),
        },
      );

      await expect(logoutHandler(logoutEvent)).resolves.toEqual({
        error: "Unable to revoke session",
      });
      expect(logoutEvent.res.status).toBe(503);
      expect(
        logoutEvent.res.headers
          .getSetCookie()
          .some((cookie) =>
            /^(?:an_session|__Secure-an\.session_token)=;/.test(cookie),
          ),
      ).toBe(false);
      expect(captureAuthError).toHaveBeenCalledWith(authError, {
        route: "logout",
      });
    });

    it("mounts generic Google OAuth routes by default when credentials are configured", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const paths = app.use.mock.calls
        .map((call: any[]) => call[0])
        .filter((path: unknown): path is string => typeof path === "string");
      expect(paths).toContain("/_agent-native/google/auth-url");
      expect(paths).toContain("/_agent-native/google/callback");
    });

    it("does not mount Google OAuth routes when the credential pair is incomplete", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.GOOGLE_CLIENT_ID;
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret-without-id");
      delete process.env.GOOGLE_SIGN_IN_CLIENT_ID;
      delete process.env.GOOGLE_SIGN_IN_CLIENT_SECRET;
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const paths = app.use.mock.calls
        .map((call: any[]) => call[0])
        .filter((path: unknown): path is string => typeof path === "string");
      expect(paths).not.toContain("/_agent-native/google/auth-url");
      expect(paths).not.toContain("/_agent-native/google/callback");
      expect(paths).toContain("/_agent-native/auth/desktop-exchange");
    });

    it("uses dedicated sign-in Google credentials for generic OAuth routes", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("GOOGLE_SIGN_IN_CLIENT_ID", "sign-in-client");
      vi.stubEnv("GOOGLE_SIGN_IN_CLIENT_SECRET", "sign-in-secret");
      vi.stubEnv("GOOGLE_CLIENT_ID", "provider-client");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "provider-secret");
      vi.stubEnv("BETTER_AUTH_SECRET", "state-secret");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "account-expert");
      vi.stubEnv("APP_BASE_PATH", "/account-expert");
      vi.stubEnv("APP_NAME", "dispatch");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("./better-auth-instance.js", () => ({
        getAuthSecret: vi.fn(() => "state-secret"),
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const { decodeOAuthState } = await import("./google-oauth.js");
      const { encodeMcpSignupAttribution } =
        await import("./mcp-signup-attribution.js");
      const mcpSignupCookie = encodeMcpSignupAttribution(
        {
          vendor: "openai",
          anonymousId: "anon_mcp_auth_url",
          sessionId: "session_mcp_auth_url",
        },
        "state-secret",
      );
      const firstTouchCookie = `an_ft=${encodeURIComponent(
        JSON.stringify({
          ref: "newsletter",
          utm_source: "newsletter",
          landing_path: "/campaign",
        }),
      )}`;
      const authUrlHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/google/auth-url",
      )?.[1];
      const authStartEvent = createMockEvent({
        path: "/_agent-native/google/auth-url",
        query: { mobile: "1" },
        headers: {
          cookie: `an_mcp_signup=${mcpSignupCookie}; ${firstTouchCookie}; an_consent=1.p1.t1; an_aid=anon_mcp_auth_url; an_sid=session_mcp_auth_url`,
        },
      });
      const result = await authUrlHandler(authStartEvent);
      expect(authStartEvent.res.headers.getSetCookie()).toContainEqual(
        expect.stringContaining("an_mcp_signup=; Max-Age=0"),
      );

      expect(new URL(result.url).searchParams.get("client_id")).toBe(
        "sign-in-client",
      );
      expect(new URL(result.url).searchParams.get("scope")).toBe(
        "openid email profile",
      );
      const stateParam = new URL(result.url).searchParams.get("state");
      const state = decodeOAuthState(
        stateParam ?? undefined,
        "http://localhost/_agent-native/google/callback",
      );
      expect(state.mobile).toBe(true);
      expect(state.app).toBe("account-expert");
      expect(state).toMatchObject({
        signupAnonymousId: "anon_mcp_auth_url",
        signupSessionId: "session_mcp_auth_url",
        signupAttribution: {
          referral_source: "newsletter",
          utm_source: "newsletter",
          first_touch_path: "/campaign",
        },
        mcpSignupAttribution: {
          vendorHint: "openai",
          anonymousId: "anon_mcp_auth_url",
          sessionId: "session_mcp_auth_url",
        },
      });

      const revokedResult = await authUrlHandler(
        createMockEvent({
          path: "/_agent-native/google/auth-url",
          query: { mobile: "1" },
          headers: {
            cookie: `an_mcp_signup=${mcpSignupCookie}; ${firstTouchCookie}; an_consent=1.p0.t1; an_aid=anon_mcp_auth_url; an_sid=session_mcp_auth_url`,
          },
        }),
      );
      const revokedState = decodeOAuthState(
        new URL(revokedResult.url).searchParams.get("state") ?? undefined,
        "http://localhost/_agent-native/google/callback",
      );
      expect(revokedState.signupAnonymousId).toBeUndefined();
      expect(revokedState.signupSessionId).toBeUndefined();
      expect(revokedState.mcpSignupAttribution).toMatchObject({
        vendorHint: "openai",
      });
      expect(revokedState.mcpSignupAttribution).not.toHaveProperty(
        "anonymousId",
      );
      expect(revokedState.mcpSignupAttribution).not.toHaveProperty("sessionId");

      const targetingRevokedResult = await authUrlHandler(
        createMockEvent({
          path: "/_agent-native/google/auth-url",
          query: { mobile: "1" },
          headers: {
            cookie: `an_mcp_signup=${mcpSignupCookie}; ${firstTouchCookie}; an_consent=1.p1.t0; an_aid=anon_targeting_revoked; an_sid=session_targeting_revoked`,
          },
        }),
      );
      const targetingRevokedState = decodeOAuthState(
        new URL(targetingRevokedResult.url).searchParams.get("state") ??
          undefined,
        "http://localhost/_agent-native/google/callback",
      );
      expect(targetingRevokedState.signupAttribution).toBeUndefined();
      expect(targetingRevokedState.signupAnonymousId).toBe(
        "anon_targeting_revoked",
      );
      expect(targetingRevokedState.signupSessionId).toBe(
        "session_targeting_revoked",
      );
      expect(targetingRevokedState.mcpSignupAttribution).not.toHaveProperty(
        "vendorHint",
      );
    });

    it("maps an invite-only Google callback rejection to the public auth error page", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_SIGNUP", "invited");
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      vi.stubEnv("BETTER_AUTH_SECRET", "state-secret");
      vi.stubEnv("APP_URL", "https://agent-workspace.builder.io");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const ensureGoogleAuthIdentity = vi.fn(async () => {
        throw Object.assign(new Error("This workspace is invite-only"), {
          code: "INVITE_ONLY",
        });
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({
          execute: vi.fn(async () => ({ rows: [], rowsAffected: 0 })),
        }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));
      vi.doMock("../org/auth-policy.js", () => ({
        authProviderRequiredMessage: vi.fn(
          (provider: string) => `Continue with ${provider}.`,
        ),
        getRequiredAuthProviderForEmail: vi.fn(async () => null),
        isGoogleSignInRequiredForEmail: vi.fn(async () => false),
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        ensureGoogleAuthIdentity,
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValueOnce(
            new Response(JSON.stringify({ access_token: "google-token" }), {
              status: 200,
              headers: { "content-type": "application/json" },
            }),
          )
          .mockResolvedValueOnce(
            new Response(
              JSON.stringify({
                id: "google-id",
                email: "stranger@example.com",
                verified_email: true,
              }),
              {
                status: 200,
                headers: { "content-type": "application/json" },
              },
            ),
          ),
      );

      const { autoMountAuth } = await import("./auth.js");
      const { encodeOAuthState } = await import("./google-oauth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      const callbackHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/google/callback",
      )?.[1];
      const state = encodeOAuthState({
        redirectUri:
          "https://agent-workspace.builder.io/_agent-native/google/callback",
      });
      const response = await callbackHandler(
        createMockEvent({
          path: "/_agent-native/google/callback",
          query: { code: "oauth-code", state },
          headers: {
            host: "agent-workspace.builder.io",
            "x-forwarded-proto": "https",
          },
        }),
      );

      expect(response).toBeInstanceOf(Response);
      expect(response.status).toBe(403);
      await expect(response.text()).resolves.toContain(
        "This workspace is invite-only. Ask an administrator for an invitation.",
      );
      expect(ensureGoogleAuthIdentity).toHaveBeenCalledWith(
        expect.objectContaining({ email: "stranger@example.com" }),
      );
    });

    it("rejects unbound desktop flow ids and URL verifiers", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      const authUrlHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/google/auth-url",
      )?.[1];

      const withoutHeader = createMockEvent({
        path: "/_agent-native/google/auth-url",
        query: { desktop: "1", flow_id: "known-flow" },
      });
      await expect(authUrlHandler(withoutHeader)).resolves.toEqual({
        error: "Invalid desktop exchange challenge.",
      });
      expect(withoutHeader.res.status).toBe(400);

      const leakedQueryVerifier = createMockEvent({
        path: "/_agent-native/google/auth-url",
        query: {
          desktop: "1",
          flow_id: "known-flow",
          verifier: "v".repeat(32),
        },
      });
      await expect(authUrlHandler(leakedQueryVerifier)).resolves.toEqual({
        error: "Invalid desktop exchange challenge.",
      });
      expect(leakedQueryVerifier.res.status).toBe(400);

      const navigatedWithHeader = createMockEvent({
        path: "/_agent-native/google/auth-url",
        query: { desktop: "1", flow_id: "known-flow" },
        headers: { "x-agent-native-desktop-verifier": "v".repeat(32) },
      });
      await expect(authUrlHandler(navigatedWithHeader)).resolves.toEqual({
        error: "Invalid desktop exchange challenge.",
      });
      expect(navigatedWithHeader.res.status).toBe(400);
    });

    it("returns marked Google sign-in to the initiating desktop session", async () => {
      vi.doMock("./desktop-sso.js", () => ({ writeDesktopSso: vi.fn() }));
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      vi.stubEnv("BETTER_AUTH_SECRET", "state-secret");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const sessions = new Map<string, string>();
      const execute = vi.fn(
        async (query: string | { sql: string; args?: unknown[] }) => {
          const sql = typeof query === "string" ? query : query.sql;
          const args = typeof query === "string" ? [] : (query.args ?? []);
          const ledger = storeLedgerResult(sql);
          if (ledger) return ledger;
          const key = String(args[0]);
          if (sql.includes("INSERT INTO sessions"))
            sessions.set(key, String(args[1]));
          const email = sessions.get(key);
          if (sql.includes("SELECT email FROM sessions")) {
            return { rows: email ? [{ email }] : [] };
          }
          if (
            sql.includes("DELETE FROM sessions") &&
            email &&
            args[2] === email
          ) {
            sessions.delete(key);
            return { rows: [{ email }] };
          }
          return { rows: [] };
        },
      );
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
        ensureGoogleAuthIdentity: vi.fn(async () => false),
        getAuthSecret: vi.fn(() => "qa-fixture-signing-secret"),
      }));
      const providerFetch = vi
        .fn()
        .mockResolvedValueOnce(
          Response.json({ access_token: "qa-fixture-token" }),
        )
        .mockResolvedValueOnce(
          Response.json({
            id: "qa-fixture-account",
            email: "desktop-google-qa@example.test",
            verified_email: true,
          }),
        );
      vi.stubGlobal("fetch", providerFetch);

      const { autoMountAuth, COOKIE_NAME } = await import("./auth.js");
      const { decodeOAuthState } = await import("./google-oauth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      const authUrlHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/google/auth-url",
      )?.[1];

      const callbackHandler = app.use.mock.calls.find(
        (call: unknown[]) => call[0] === "/_agent-native/google/callback",
      )?.[1];
      const exchangeHandler = app.use.mock.calls.find(
        (call: unknown[]) => call[0] === "/_agent-native/auth/desktop-exchange",
      )?.[1];
      const initiator = createJsonPostEvent(
        "/_agent-native/google/auth-url?desktop=1&flow_id=bound-flow&return=%2Fdispatch%2Fconnect-agent%3Fstep%3Dresume",
        {},
        {
          "x-agent-native-desktop-verifier": "v".repeat(32),
          "x-agent-native-oauth-handoff": "agentnative-app",
          host: "127.0.0.1",
        },
        "https://127.0.0.1",
      );
      const result = await authUrlHandler(initiator);
      const consentUrl = new URL(result.url);
      const stateValue = consentUrl.searchParams.get("state");
      const redirectUri = consentUrl.searchParams.get("redirect_uri");
      if (!stateValue || !redirectUri) {
        throw new Error("Google consent must include state and a callback.");
      }
      const state = decodeOAuthState(
        stateValue,
        "https://127.0.0.1/_agent-native/google/callback",
      );
      expect(state).toMatchObject({
        ok: true,
        handoffScheme: "agentnative-app",
      });
      const callback = new URL(redirectUri);
      expect(callback.origin).toBe("https://127.0.0.1");
      expect(callback.pathname).toBe("/_agent-native/google/callback");
      callback.search = new URLSearchParams({
        code: "qa-fixture-code",
        state: stateValue,
      }).toString();

      expect(state.desktopBrowserBindingHash).toMatch(/^[A-Za-z0-9_-]{43}$/);
      const setCookie = initiator.res.headers.get("set-cookie") ?? "";
      const bindingCookie = setCookie.match(
        /(?:^|, )an_desktop_oauth_binding=([^;]+)/,
      )?.[1];
      expect(bindingCookie).toMatch(/^[A-Za-z0-9_-]{43}$/);

      const callbackEvent = (cookie?: string) => {
        const event = createMockEvent({
          path: callback.pathname,
          query: Object.fromEntries(callback.searchParams),
          headers: {
            host: callback.host,
            "sec-fetch-mode": "navigate",
            ...(cookie
              ? { cookie, "user-agent": "AgentNativeDesktop/0.2.786" }
              : {}),
          },
        });
        event.url = callback;
        return event;
      };
      const handoff = await callbackHandler(callbackEvent());
      expect(handoff.status).toBe(200);
      expect(handoff.headers.get("cache-control")).toBe("no-store");
      await expect(handoff.text()).resolves.toContain(
        "agentnative-app://app/oauth-callback?",
      );
      expect(providerFetch).not.toHaveBeenCalled();

      const desktopCallback = await callbackHandler(
        callbackEvent(`an_desktop_oauth_binding=${bindingCookie}`),
      );
      expect(desktopCallback.status).toBe(302);
      expect(desktopCallback.headers.get("location")).toBe(
        "/dispatch/connect-agent?step=resume",
      );
      expect(desktopCallback.headers.getSetCookie()).toEqual(
        expect.arrayContaining([
          expect.stringMatching(new RegExp(`^${COOKIE_NAME}=[^;]+;.*HttpOnly`)),
        ]),
      );
      expect(providerFetch).toHaveBeenCalledTimes(2);
      const exchange = await exchangeHandler(
        createMockEvent({
          path: "/_agent-native/auth/desktop-exchange",
          query: { flow_id: "bound-flow" },
          headers: { "x-agent-native-desktop-verifier": "v".repeat(32) },
        }),
      );
      expect(exchange.email).toBe("desktop-google-qa@example.test");

      const httpsInitiator = createJsonPostEvent(
        "/_agent-native/google/auth-url?desktop=1&flow_id=bound-flow-https",
        {},
        { "x-agent-native-desktop-verifier": "w".repeat(32) },
        "https://localhost",
      );
      const httpsResult = await authUrlHandler(httpsInitiator);
      expect(httpsResult.url).toBeTypeOf("string");
      const httpsSetCookie = httpsInitiator.res.headers.get("set-cookie") ?? "";
      expect(httpsSetCookie).toContain("SameSite=None");
      expect(httpsSetCookie).toContain("Secure");
      expect(httpsSetCookie).not.toContain("Partitioned");
    });

    it("lets templates own Google OAuth routes when opted out", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app, {
        googleOnly: true,
        mountGoogleOAuthRoutes: false,
      });

      const paths = app.use.mock.calls
        .map((call: any[]) => call[0])
        .filter((path: unknown): path is string => typeof path === "string");
      expect(paths).not.toContain("/_agent-native/google/auth-url");
      expect(paths).not.toContain("/_agent-native/google/callback");
      expect(paths).toContain("/_agent-native/auth/ba");
    });

    it("passes through an already-mounted generic Google route when a template opts out later", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const authUrlHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/google/auth-url",
      )?.[1];
      expect(authUrlHandler).toBeTypeOf("function");

      await autoMountAuth(app, {
        googleOnly: true,
        mountGoogleOAuthRoutes: false,
      });

      expect(
        await authUrlHandler(
          createMockEvent({ path: "/_agent-native/google/auth-url" }),
        ),
      ).toBeUndefined();
    });

    it("preserves matching Builder preview proxy return URLs in OAuth state", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      vi.stubEnv("BETTER_AUTH_SECRET", "state-secret");
      vi.stubEnv("APP_URL", "https://agent-workspace.builder.io");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("./better-auth-instance.js", () => ({
        getAuthSecret: vi.fn(() => "state-secret"),
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
            listOrganizations: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const { decodeOAuthState } = await import("./google-oauth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const authUrlHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/google/auth-url",
      )?.[1];
      const previewOrigin =
        "https://940ebc5a83164aa6a37dde445e494f3a-electric-cliff-2caez1jb.builderio.xyz";
      const firstTouch = encodeURIComponent(
        JSON.stringify({
          ref: "docs",
          via: "owner_123",
          utm_source: "newsletter",
          landing_path: "/docs/actions",
          landing_referrer: "https://example.com/post",
        }),
      );

      const result = await authUrlHandler(
        createMockEvent({
          path: "/_agent-native/google/auth-url",
          query: {
            return: `${previewOrigin}/dispatch?builder.preview=interact`,
          },
          headers: {
            host: "agent-workspace.builder.io",
            "x-forwarded-proto": "https",
            "x-country": "US",
            referer: `${previewOrigin}/?builder.preview=interact`,
            cookie: `an_ft=${firstTouch}; an_aid=anon_preview_1`,
          },
        }),
      );

      const authUrl = new URL(result.url);
      const state = decodeOAuthState(
        authUrl.searchParams.get("state") || undefined,
        "https://agent-workspace.builder.io/_agent-native/google/callback",
      );
      expect(state.returnUrl).toBe(
        `${previewOrigin}/dispatch?builder.preview=interact`,
      );
      expect(state.signupAttribution).toEqual({
        referral_source: "docs",
        referrer_user: "owner_123",
        utm_source: "newsletter",
        first_touch_path: "/docs/actions",
        landing_referrer: "https://example.com/post",
      });
      expect(state.signupAnonymousId).toBe("anon_preview_1");

      const { encodeMcpSignupAttribution } =
        await import("./mcp-signup-attribution.js");
      const mcpSignupCookie = encodeMcpSignupAttribution(
        {
          signupOrigin: "mcp_oauth",
          vendorHint: "openai",
          anonymousId: "anon_opted_out",
          sessionId: "session_opted_out",
          firstTouchPathAllowed: true,
        },
        "state-secret",
      );
      const optedOut = await authUrlHandler(
        createMockEvent({
          path: "/_agent-native/google/auth-url",
          query: {
            return: `${previewOrigin}/dispatch?builder.preview=interact`,
          },
          headers: {
            host: "agent-workspace.builder.io",
            "x-forwarded-proto": "https",
            "x-country": "US",
            cookie: `an_consent=1.p1.t0; an_ft=${firstTouch}; an_aid=anon_opted_out; an_sid=session_opted_out; an_mcp_signup=${mcpSignupCookie}`,
          },
        }),
      );
      const optedOutState = decodeOAuthState(
        new URL(optedOut.url).searchParams.get("state") || undefined,
        "https://agent-workspace.builder.io/_agent-native/google/callback",
      );
      expect(optedOutState.signupAttribution).toBeUndefined();
      expect(optedOutState.signupAnonymousId).toBe("anon_opted_out");
      expect(optedOutState.signupSessionId).toBe("session_opted_out");
      expect(optedOutState.mcpSignupAttribution).toEqual({
        signupOrigin: "mcp_oauth",
        anonymousId: "anon_opted_out",
        sessionId: "session_opted_out",
        firstTouchPathAllowed: false,
      });

      const rejected = await authUrlHandler(
        createMockEvent({
          path: "/_agent-native/google/auth-url",
          query: {
            return:
              "https://other-electric-cliff.builderio.xyz/dispatch?builder.preview=interact",
          },
          headers: {
            host: "agent-workspace.builder.io",
            "x-forwarded-proto": "https",
            referer: `${previewOrigin}/?builder.preview=interact`,
          },
        }),
      );
      const rejectedState = decodeOAuthState(
        new URL(rejected.url).searchParams.get("state") || undefined,
        "https://agent-workspace.builder.io/_agent-native/google/callback",
      );
      expect(rejectedState.returnUrl).toBeUndefined();
    });

    it("drops Builder preview proxy return URLs in production OAuth state", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      vi.stubEnv("BETTER_AUTH_SECRET", "state-secret");
      vi.stubEnv("APP_URL", "https://agent-workspace.builder.io");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("./better-auth-instance.js", () => ({
        getAuthSecret: vi.fn(() => "state-secret"),
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
            listOrganizations: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const { decodeOAuthState } = await import("./google-oauth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const authUrlHandler = app.use.mock.calls.find(
        (call: unknown[]) => call[0] === "/_agent-native/google/auth-url",
      )?.[1];
      const previewOrigin =
        "https://940ebc5a83164aa6a37dde445e494f3a-electric-cliff-2caez1jb.builderio.xyz";
      const result = await authUrlHandler(
        createMockEvent({
          path: "/_agent-native/google/auth-url",
          query: {
            return: `${previewOrigin}/dispatch?builder.preview=interact`,
          },
          headers: {
            host: "agent-workspace.builder.io",
            "x-forwarded-proto": "https",
            referer: `${previewOrigin}/?builder.preview=interact`,
          },
        }),
      );
      const state = decodeOAuthState(
        new URL(result.url).searchParams.get("state") || undefined,
        "https://agent-workspace.builder.io/_agent-native/google/callback",
      );
      expect(state.returnUrl).toBeUndefined();
    });

    it("uses a derived A2A secret for Google OAuth state in production workspaces", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      vi.stubEnv("A2A_SECRET", "workspace-root-secret");
      vi.stubEnv("APP_URL", "https://agent-workspace.builder.io");
      delete process.env.OAUTH_STATE_SECRET;
      delete process.env.BETTER_AUTH_SECRET;
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
            listOrganizations: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const { decodeOAuthState } = await import("./google-oauth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const authUrlHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/google/auth-url",
      )?.[1];
      const result = await authUrlHandler(
        createMockEvent({
          path: "/_agent-native/google/auth-url",
          headers: {
            host: "agent-workspace.builder.io",
            "x-forwarded-proto": "https",
          },
        }),
      );
      const stateParam = new URL(result.url).searchParams.get("state");

      expect(
        decodeOAuthState(
          stateParam || undefined,
          "https://agent-workspace.builder.io/_agent-native/google/callback",
        ).redirectUri,
      ).toBe(
        "https://agent-workspace.builder.io/_agent-native/google/callback",
      );

      vi.stubEnv("A2A_SECRET", "different-root-secret");
      expect(
        decodeOAuthState(
          stateParam || undefined,
          "https://fallback.example/_agent-native/google/callback",
        ).redirectUri,
      ).toBe("https://fallback.example/_agent-native/google/callback");
    });

    it("uses Better Auth, not token-only browser auth, when ACCESS_TOKEN is set", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("DEBUG", "1");
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      const { autoMountAuth } = await import("./auth.js");

      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const app = createMockApp();
      const result = await autoMountAuth(app);

      expect(result).toBe(true);
      const paths = app.use.mock.calls
        .map((call: any[]) => call[0])
        .filter((path: unknown): path is string => typeof path === "string");
      expect(paths).toContain("/_agent-native/auth/ba");
      const allLogs = logSpy.mock.calls.map((c) => c[0]).join(" ");
      expect(allLogs).toContain("Better Auth");
      expect(allLogs).not.toContain("access token");
      logSpy.mockRestore();
    });

    it("does not render an access-token login page when ACCESS_TOKEN is set", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("BETTER_AUTH_SECRET", "login-page-secret");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_BASE_PATH", "/demo");
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const result = await guard(createMockEvent({ path: "/demo/login" }));
      expect(result).toBeInstanceOf(Response);
      expect((result as Response).status).toBe(200);
      expectLoginHtmlCacheHeaders(result as Response);

      const html = await (result as Response).text();
      expect(html).toContain("Create account");
      expect(html).not.toContain("This app is private");
      expect(html).not.toContain("Private deployment");
      expect(html).not.toContain("ACCESS_TOKEN");
    });

    it("honors the deployment-wide SSR cache override on the login shell", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("BETTER_AUTH_SECRET", "login-page-secret");
      vi.stubEnv("APP_BASE_PATH", "/demo");
      vi.stubEnv(SSR_CACHE_ENV_VAR, "off");
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      const result = await guard(createMockEvent({ path: "/demo/login" }));

      expect(result).toBeInstanceOf(Response);
      const response = result as Response;
      expect(response.status).toBe(200);
      expect(response.headers.get("Cache-Control")).toBe(
        DISABLED_SSR_CACHE_HEADERS["cache-control"],
      );
      expect(response.headers.get("CDN-Cache-Control")).toBe(
        DISABLED_SSR_CACHE_HEADERS["cdn-cache-control"],
      );
      expect(response.headers.get("Netlify-CDN-Cache-Control")).toBe(
        DISABLED_SSR_CACHE_HEADERS["netlify-cdn-cache-control"],
      );
    });

    describe("while sign-in cannot work", () => {
      async function mountBetterAuthGuard(options?: { loginHtml?: string }) {
        vi.doMock("./better-auth-instance.js", () => ({
          getBetterAuth: vi.fn(async () => ({
            handler: vi.fn(async () => new Response("{}")),
            api: {
              getSession: vi.fn(async () => null),
              signInEmail: vi.fn(),
              signUpEmail: vi.fn(),
              signOut: vi.fn(),
            },
          })),
          getBetterAuthSync: vi.fn(() => undefined),
        }));
        const { autoMountAuth } = await import("./auth.js");
        const app = createMockApp();
        await autoMountAuth(app, options);
        return app.use.mock.calls
          .map((call: any[]) => call[0])
          .find((arg: unknown) => typeof arg === "function");
      }

      it("serves an uncached setup page naming the missing setting instead of sign-in", async () => {
        vi.stubEnv("NODE_ENV", "production");
        vi.stubEnv("BETTER_AUTH_SECRET", "");
        const guard = await mountBetterAuthGuard();

        const response = (await guard(
          createMockEvent({ path: "/login" }),
        )) as Response;

        expect(response).toBeInstanceOf(Response);
        expect(response.status).toBe(503);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        expect(response.headers.get("CDN-Cache-Control")).toBe("no-store");
        expect(response.headers.get("Netlify-CDN-Cache-Control")).toBe(
          "no-store",
        );
        const html = await response.text();
        expect(html).toContain("<h1>Finish setting up this deployment</h1>");
        expect(html).toContain("<code>BETTER_AUTH_SECRET</code>");
        expect(html).toContain(
          'href="https://www.agent-native.com/docs/deployment#persistent-database"',
        );
        expect(html).not.toContain("agent-native-auth-data");
        expect(html).not.toContain("<form");
      });

      it("replaces an app's own login page too", async () => {
        vi.stubEnv("NODE_ENV", "production");
        vi.stubEnv("BETTER_AUTH_SECRET", "");
        const guard = await mountBetterAuthGuard({
          loginHtml: "<!doctype html><title>Custom login</title>",
        });

        const response = (await guard(
          createMockEvent({ path: "/login" }),
        )) as Response;

        expect(response.status).toBe(503);
        expect(await response.text()).not.toContain("Custom login");
      });

      it("replaces the desktop magic-link landing form too", async () => {
        vi.stubEnv("NODE_ENV", "production");
        vi.stubEnv("BETTER_AUTH_SECRET", "");
        vi.doMock("./better-auth-instance.js", () => ({
          getBetterAuth: vi.fn(async () => ({
            handler: vi.fn(async () => new Response("{}")),
            api: {
              getSession: vi.fn(async () => null),
              signInEmail: vi.fn(),
              signUpEmail: vi.fn(),
              signOut: vi.fn(),
            },
          })),
          getBetterAuthSync: vi.fn(() => undefined),
        }));
        const { autoMountAuth } = await import("./auth.js");
        const app = createMockApp();
        await autoMountAuth(app);
        const landing = app.use.mock.calls.find(
          (call: any[]) =>
            call[0] === "/_agent-native/auth/magic-link/desktop-landing",
        )?.[1];

        const response = (await landing(
          createMockEvent({
            path: "/_agent-native/auth/magic-link/desktop-landing",
            query: { token: "already-issued-token" },
          }),
        )) as Response;

        expect(response.status).toBe(503);
        const html = await response.text();
        expect(html).toContain("Finish setting up this deployment");
        expect(html).not.toContain("Confirm this email link");
      });

      it("leaves a custom getSession's sign-in page alone", async () => {
        vi.stubEnv("NODE_ENV", "production");
        vi.stubEnv("BETTER_AUTH_SECRET", "");
        const { autoMountAuth } = await import("./auth.js");
        const app = createMockApp();
        await autoMountAuth(app, { getSession: async () => null });
        const guard = app.use.mock.calls
          .map((call: any[]) => call[0])
          .find((arg: unknown) => typeof arg === "function");

        const response = (await guard(
          createMockEvent({ path: "/login" }),
        )) as Response;

        expect(response.status).toBe(200);
        expect(await response.text()).toContain("Sign in is not configured");
      });
    });

    it("custom auth without loginHtml does not render an access-token page", async () => {
      vi.stubEnv("NODE_ENV", "production");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => null,
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const result = await guard(createMockEvent({ path: "/login" }));
      expect(result).toBeInstanceOf(Response);

      const html = await (result as Response).text();
      expect(html).toContain("Sign in is not configured");
      expect(html).not.toContain("This app is private");
      expect(html).not.toContain("Private deployment");
      expect(html).not.toContain("ACCESS_TOKEN");
    });

    it("recognizes auth routes under APP_BASE_PATH in the global guard", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_BASE_PATH", "/docs");
      const { autoMountAuth } = await import("./auth.js");

      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const app = createMockApp();
      await autoMountAuth(app);
      logSpy.mockRestore();

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const result = await guard(
        createMockEvent({ path: "/docs/_agent-native/auth/session" }),
      );
      expect(result).toBeUndefined();
    });

    it("allows Better Auth endpoints under a custom framework route prefix", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv(
        "AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX",
        "/_platform",
      );
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      await expect(
        guard(createJsonPostEvent("/_platform/auth/ba/sign-in/email", {})),
      ).resolves.toBeUndefined();
      await expect(
        guard(createJsonPostEvent("/_platform/actions/list", {})),
      ).resolves.toEqual({ error: "Unauthorized" });
    });

    it("allows public workspace app pages while keeping API and framework routes protected", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_BASE_PATH", "/portal");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_AUDIENCE", "public");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_PROTECTED_PATHS", '["/admin"]');
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      await expect(
        guard(createMockEvent({ path: "/portal" })),
      ).resolves.toBeUndefined();
      await expect(
        guard(createMockEvent({ path: "/portal/pricing" })),
      ).resolves.toBeUndefined();

      await expect(
        guard(createMockEvent({ path: "/portal/admin/users" })),
      ).resolves.toBeUndefined();

      const adminDataResult = await guard(
        createMockEvent({
          path: "/portal/admin/users.data",
          headers: { accept: "text/x-script" },
        }),
      );
      expect(adminDataResult).toBeUndefined();

      const apiResult = await guard(
        createMockEvent({ path: "/portal/api/private" }),
      );
      expect(apiResult).toEqual({ error: "Unauthorized" });

      const actionResult = await guard(
        createMockEvent({ path: "/portal/_agent-native/actions/list" }),
      );
      expect(actionResult).toEqual({ error: "Unauthorized" });
    });

    it("returns 503 when workspace app access cannot be checked", async () => {
      vi.stubEnv("NODE_ENV", "production");
      defineAppConfig({ app: { id: "analytics", workspaceId: "analytics" } });
      vi.doMock("../org/workspace-app-access.js", () => ({
        checkWorkspaceAppAccess: vi.fn(async () => ({
          status: "unavailable",
          reason: "registry-http-error",
          upstreamStatus: 401,
          audience: "https://workspace.example.test/dispatch",
          detail: "Unauthorized",
        })),
        WORKSPACE_APP_ACCESS_UNAVAILABLE: "unavailable",
        WORKSPACE_APP_ACCESS_UNAVAILABLE_MESSAGE:
          "Workspace app access is temporarily unavailable.",
      }));
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => ({
          email: "member@example.com",
          orgId: "fixture-org",
        }),
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      const event = createMockEvent({ path: "/api/private" });

      await expect(guard(event)).resolves.toEqual({
        error: "Workspace app access is temporarily unavailable.",
        code: "registry-http-error",
        upstreamStatus: 401,
        audience: "https://workspace.example.test/dispatch",
        detail: "Unauthorized",
      });
      expect(event.res.status).toBe(503);
    });

    it("requires workspace app access for session fallbacks on query-token paths", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_DISABLED", "0");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      defineAppConfig({ app: { id: "analytics", workspaceId: "analytics" } });
      const checkAppAccess = vi.fn(async () => false);
      vi.doMock("../org/workspace-app-access.js", () => ({
        checkWorkspaceAppAccess: checkAppAccess,
        WORKSPACE_APP_ACCESS_UNAVAILABLE: "unavailable",
        WORKSPACE_APP_ACCESS_UNAVAILABLE_MESSAGE:
          "Workspace app access is temporarily unavailable.",
      }));
      const getSession = vi.fn(async () => ({
        email: "member@example.com",
        orgId: "org-1",
      }));
      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app, {
        getSession,
        publicPathsWithQueryToken: [
          {
            path: "/api/session-replay/recordings/:recordingId/chunks",
            queryParam: "agent_access",
          },
        ],
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((handler: unknown) => typeof handler === "function");
      const sessionFallbackQueries = [
        { seqs: "0" },
        { seqs: "0", agent_access: "" },
        { seqs: "0", agent_access: "   " },
        { seqs: "0", agent_access: ["", "scoped-token"] },
      ];
      for (const query of sessionFallbackQueries) {
        const sessionFallback = createMockEvent({
          path: "/api/session-replay/recordings/sr_1/chunks",
          query,
        });
        await expect(guard(sessionFallback)).resolves.toEqual({
          error: "You do not have access to this workspace app.",
        });
        expect(sessionFallback.res.status).toBe(403);
      }
      expect(checkAppAccess).toHaveBeenCalledWith("analytics", {
        email: "member@example.com",
        orgId: "org-1",
      });

      const scopedTokenRequest = createMockEvent({
        path: "/api/session-replay/recordings/sr_1/chunks",
        query: { seqs: "0", agent_access: "scoped-token" },
      });
      await expect(guard(scopedTokenRequest)).resolves.toBeUndefined();
      expect(scopedTokenRequest.res.status).toBe(200);
      expect(getSession).toHaveBeenCalledTimes(sessionFallbackQueries.length);
      expect(checkAppAccess).toHaveBeenCalledTimes(
        sessionFallbackQueries.length,
      );
    });

    it("keeps org access recovery controls reachable for a disabled app", async () => {
      vi.stubEnv("NODE_ENV", "production");
      defineAppConfig({
        app: { id: "account-expert", workspaceId: "community" },
      });
      const checkAppAccess = vi.fn(async () => false);
      vi.doMock("../org/workspace-app-access.js", () => ({
        checkWorkspaceAppAccess: checkAppAccess,
        WORKSPACE_APP_ACCESS_UNAVAILABLE: "unavailable",
        WORKSPACE_APP_ACCESS_UNAVAILABLE_MESSAGE:
          "Workspace app access is temporarily unavailable.",
      }));
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => ({
          email: "owner@example.com",
          orgId: "org-1",
        }),
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      const allowed = [
        ["GET", "/_agent-native/actions/list-workspace-app-access"],
        ["POST", "/_agent-native/actions/set-workspace-app-access"],
      ] as const;

      for (const [method, path] of allowed) {
        const event = createJsonMethodEvent(path, method);
        await expect(guard(event)).resolves.toBeUndefined();
        expect(event.res.status).not.toBe(403);
      }

      for (const [method, path] of [
        ["GET", "/_agent-native/actions/set-workspace-app-access"],
        ["POST", "/_agent-native/actions/list-workspace-app-access"],
        ["GET", "/_agent-native/org/members"],
        ["GET", "/_agent-native/org/a2a-secret"],
        ["PUT", "/_agent-native/org/a2a-secret"],
        ["POST", "/_agent-native/org/a2a-secret/sync"],
        ["DELETE", "/_agent-native/org/members"],
        ["GET", "/_agent-native/actions/list"],
        ["GET", "/api/private"],
      ] as const) {
        const event = createJsonMethodEvent(path, method);
        await expect(guard(event)).resolves.toEqual({
          error: "You do not have access to this workspace app.",
        });
        expect(event.res.status).toBe(403);
      }

      expect(checkAppAccess).toHaveBeenCalledTimes(9);
    });

    it("allows standalone Dispatch APIs for organization members", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AGENT_NATIVE_APP_ID", "dispatch");
      // Mocked because the worker's shared database may or may not already
      // hold the org tables, and the real check allows Dispatch when they are
      // missing — so an unmocked run passes or fails on earlier specs.
      const isWorkspaceAppAccessAllowed = vi.fn(async () => true);
      vi.doMock("../org/workspace-app-access.js", async (importOriginal) => ({
        ...(await importOriginal<
          typeof import("../org/workspace-app-access.js")
        >()),
        isWorkspaceAppAccessAllowed,
        checkWorkspaceAppAccess: isWorkspaceAppAccessAllowed,
      }));
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => ({
          email: "member@example.com",
          orgId: "org-1",
        }),
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      const event = createMockEvent({
        path: "/_agent-native/actions/list",
      });

      await expect(guard(event)).resolves.toBeUndefined();
      expect(event.res.status).not.toBe(403);
      expect(isWorkspaceAppAccessAllowed).toHaveBeenCalledWith("dispatch", {
        email: "member@example.com",
        orgId: "org-1",
      });
    });

    it("does not apply Dispatch access to a renamed Dispatch scaffold", async () => {
      vi.stubEnv("NODE_ENV", "production");
      defineAppConfig({
        app: {
          id: "custom-control-plane",
          name: "Custom control plane",
          sourceTemplate: "dispatch",
        },
      });
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => ({
          email: "member@example.com",
          orgId: "org-1",
        }),
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");

      await expect(
        guard(createMockEvent({ path: "/_agent-native/actions/list" })),
      ).resolves.toBeUndefined();
    });

    it("admits only a canonical registered approval path with a minted grant id", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      const { autoMountAuth, registerAuthPublicPaths } =
        await import("./auth.js");
      const app = createMockApp();

      registerAuthPublicPaths(
        ["/_agent-native/org/apps/mcp/approvals/:id(uuidv4)"],
        app,
      );
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      await expect(
        guard(
          createMockEvent({
            path: "/_agent-native/org/apps/mcp/approvals/12345678-1234-4123-8123-123456789abc",
          }),
        ),
      ).resolves.toBeUndefined();
      // The review page is public only where an MCP mount registered it.
      for (const path of [
        "/_agent-native/org/apps/mcp/approvals",
        "/_agent-native/org/apps/mcp/approvals/grant-1/more",
        "/_agent-native/mcp/approvals/grant-1",
        "/_agent-native/org/apps/mcp/approvals/grant-1",
        "/_agent-native/org/apps/mcp/approvals/12345678-1234-1123-8123-123456789abc",
        "/_agent-native/org/apps/mcp/approvals/12345678-1234-4123-7123-123456789abc",
        "/_agent-native/org/apps/mcp/approvals/%2e%2e%5capi%5cprivate",
      ]) {
        await expect
          .soft(guard(createJsonMethodEvent(path, "POST")), path)
          .resolves.toEqual({
            error: "Unauthorized",
          });
      }
      for (const path of [
        String.raw`/_agent-native/org/apps/mcp/approvals/..\..\..\..\..\api\private`,
        "/_agent-native/org/apps/mcp/approvals/../api/private",
      ]) {
        const result = await guard(createJsonMethodEvent(path, "POST"));
        expect(result, path).toBeInstanceOf(Response);
        expect(result.status, path).toBe(400);
      }
    });

    it("allows framework-managed bearer routes to reach their own verifier", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      const { autoMountAuth, registerAuthPublicPaths } =
        await import("./auth.js");
      const app = createMockApp();

      registerAuthPublicPaths(
        [
          "/_agent-native/actions/list-feature-flags",
          "/_agent-native/actions/set-feature-flag",
        ],
        app,
      );
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      await expect(
        guard(
          createMockEvent({
            path: "/_agent-native/actions/list-feature-flags",
          }),
        ),
      ).resolves.toBeUndefined();
      await expect(
        guard(
          createMockEvent({
            path: "/_agent-native/actions/set-feature-flag",
          }),
        ),
      ).resolves.toBeUndefined();
      await expect(
        guard(
          createMockEvent({
            path: "/_agent-native/actions/list-feature-flags/nested",
          }),
        ),
      ).resolves.toEqual({ error: "Unauthorized" });
    });

    it("matches public route parameters as exact path segments", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();

      await autoMountAuth(app, {
        publicPaths: [
          "/api/session-replay/recordings/:recordingId/manifest",
          "/api/session-replay/recordings/:recordingId/chunks/:seq",
        ],
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      for (const path of [
        "/api/session-replay/recordings/replay-1/manifest?agent_access=token",
        "/api/session-replay/recordings/replay-1/chunks/0?agent_access=token",
      ]) {
        await expect(guard(createMockEvent({ path }))).resolves.toBeUndefined();
      }

      for (const path of [
        "/api/session-replay/recordings/replay-1/events",
        "/api/session-replay/recordings/replay-1/manifest/nested",
        "/api/session-replay/recordings/replay-1/chunks",
        "/api/session-replay/recordings/replay-1/chunks/0/raw",
      ]) {
        await expect(guard(createMockEvent({ path }))).resolves.toEqual({
          error: "Unauthorized",
        });
      }
    });

    it("lets device-token remote relay routes reach their own verifier", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      for (const path of [
        "/dispatch/_agent-native/integrations/remote/unregister",
        "/dispatch/_agent-native/integrations/remote/heartbeat",
        "/dispatch/_agent-native/integrations/remote/poll",
        "/dispatch/_agent-native/integrations/remote/result",
        "/dispatch/_agent-native/integrations/remote/run-events",
      ]) {
        await expect(guard(createMockEvent({ path }))).resolves.toBeUndefined();
      }

      for (const path of [
        "/dispatch/_agent-native/integrations/remote/register",
        "/dispatch/_agent-native/integrations/remote/enqueue",
        "/dispatch/_agent-native/integrations/remote/computer/commands",
      ]) {
        await expect(guard(createMockEvent({ path }))).resolves.toEqual({
          error: "Unauthorized",
        });
      }
    });

    it("shares late public-path registrations across Core module instances", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      const firstCore = await import("./auth.js");
      const app = createMockApp();
      await firstCore.autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      vi.resetModules();
      const secondCore = await import("./auth.js");
      secondCore.registerAuthPublicPaths(
        ["/_agent-native/actions/cross-module-registry-test"],
        app,
      );

      await expect(
        guard(
          createMockEvent({
            path: "/_agent-native/actions/cross-module-registry-test",
          }),
        ),
      ).resolves.toBeUndefined();
      await expect(
        guard(
          createMockEvent({
            path: "/_agent-native/actions/cross-module-registry-test/nested",
          }),
        ),
      ).resolves.toEqual({ error: "Unauthorized" });
    });

    it("does not share public-path registrations across H3 app scopes", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      const firstCore = await import("./auth.js");
      const app = createMockApp();
      await firstCore.autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      vi.resetModules();
      const secondCore = await import("./auth.js");
      const otherApp = createMockApp();
      secondCore.registerAuthPublicPaths(
        ["/_agent-native/actions/other-app-only"],
        otherApp,
      );

      await expect(
        guard(
          createMockEvent({
            path: "/_agent-native/actions/other-app-only",
          }),
        ),
      ).resolves.toEqual({ error: "Unauthorized" });
    });

    it("allows selected public workspace page paths in an internal app", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_BASE_PATH", "/docs");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_AUDIENCE", "internal");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_PUBLIC_PATHS", "/,/share");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      await expect(
        guard(createMockEvent({ path: "/docs" })),
      ).resolves.toBeUndefined();
      await expect(
        guard(createMockEvent({ path: "/docs/share/report" })),
      ).resolves.toBeUndefined();

      await expect(
        guard(createMockEvent({ path: "/docs/admin" })),
      ).resolves.toBeUndefined();
    });

    it("relays root workspace OAuth callbacks to the app from state", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_NAME", "dispatch");
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const state = `${Buffer.from(JSON.stringify({ app: "calendar" })).toString("base64url")}.sig`;
      const result = await guard(
        createMockEvent({
          path: "/_agent-native/google/callback",
          query: { code: "abc", state },
        }),
      );

      expect(result).toBeInstanceOf(Response);
      expect((result as Response).status).toBe(302);
      expect((result as Response).headers.get("location")).toBe(
        `/calendar/_agent-native/google/callback?code=abc&state=${state}`,
      );
    });

    it("redirects preview Google callbacks to the preview origin for cookie scoping", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_NAME", "dispatch");
      vi.stubEnv("BETTER_AUTH_SECRET", "preview-relay-state-secret");
      const { autoMountAuth } = await import("./auth.js");
      const {
        AGENT_NATIVE_GOOGLE_OAUTH_RELAY_SECRET_ENV,
        encodeOAuthState,
        encodeNetlifyPreviewGoogleOAuthRelayState,
      } = await import("./google-oauth.js");
      vi.stubEnv(
        AGENT_NATIVE_GOOGLE_OAUTH_RELAY_SECRET_ENV,
        "shared-netlify-google-oauth-relay-secret-32",
      );
      const callbackUri =
        "https://0123456789abcdef01234567--agent-native-mail.netlify.app/_agent-native/google/callback";
      const innerState = encodeOAuthState({
        redirectUri:
          "https://beta.dispatch.agent-native.com/_agent-native/google/callback",
      });
      const outerState = encodeNetlifyPreviewGoogleOAuthRelayState(
        innerState,
        callbackUri,
      );
      const app = createMockApp();
      await autoMountAuth(app);
      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      const result = await guard(
        createMockEvent({
          path: "/_agent-native/google/callback",
          query: { code: "google-code", state: outerState },
          headers: {
            host: "beta.dispatch.agent-native.com",
            "x-forwarded-proto": "https",
          },
        }),
      );

      expect(result).toBeInstanceOf(Response);
      expect((result as Response).status).toBe(302);
      const location = new URL(
        (result as Response).headers.get("location") ?? "",
      );
      expect(location.origin).toBe(new URL(callbackUri).origin);
      expect(location.pathname).toBe("/_agent-native/google/callback");
      expect(location.searchParams.get("code")).toBe("google-code");
      expect(location.searchParams.get("state")).toBe(innerState);
      expect((result as Response).headers.get("set-cookie")).toBeNull();
      expect((result as Response).headers.get("cache-control")).toBe(
        "no-store",
      );
    });

    it("redirects Labs branch-alias Google callbacks to the alias origin", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_NAME", "dispatch");
      vi.stubEnv("BETTER_AUTH_SECRET", "preview-relay-state-secret");
      const { autoMountAuth } = await import("./auth.js");
      const {
        AGENT_NATIVE_GOOGLE_OAUTH_RELAY_SECRET_ENV,
        encodeOAuthState,
        encodeNetlifyPreviewGoogleOAuthRelayState,
      } = await import("./google-oauth.js");
      vi.stubEnv(
        AGENT_NATIVE_GOOGLE_OAUTH_RELAY_SECRET_ENV,
        "shared-netlify-google-oauth-relay-secret-32",
      );
      const callbackUri =
        "https://c-f53058ae5fc7--agent-native-labs-workspace.netlify.app/_agent-native/google/callback";
      const innerState = encodeOAuthState({
        redirectUri:
          "https://beta.dispatch.agent-native.com/_agent-native/google/callback",
      });
      const outerState = encodeNetlifyPreviewGoogleOAuthRelayState(
        innerState,
        callbackUri,
      );
      const app = createMockApp();
      await autoMountAuth(app);
      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      const result = await guard(
        createMockEvent({
          path: "/_agent-native/google/callback",
          query: { code: "google-code", state: outerState },
          headers: {
            host: "beta.dispatch.agent-native.com",
            "x-forwarded-proto": "https",
          },
        }),
      );

      expect((result as Response).status).toBe(302);
      const location = new URL(
        (result as Response).headers.get("location") ?? "",
      );
      expect(location.origin).toBe(new URL(callbackUri).origin);
      expect(location.pathname).toBe("/_agent-native/google/callback");
      expect(location.searchParams.get("state")).toBe(innerState);
    });

    it("relays mounted-app callbacks when only the workspace app id survives", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_NAME", "dispatch");
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "dispatch");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const state = `${Buffer.from(JSON.stringify({ app: "calendar" })).toString("base64url")}.sig`;
      const result = await guard(
        createMockEvent({
          path: "/_agent-native/google/callback",
          query: { code: "abc", state },
        }),
      );

      expect(result).toBeInstanceOf(Response);
      expect((result as Response).status).toBe(302);
      expect((result as Response).headers.get("location")).toBe(
        `/calendar/_agent-native/google/callback?code=abc&state=${state}`,
      );
    });

    it("relays workspace Google provider callbacks to the provider route", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_NAME", "dispatch");
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const state = `${Buffer.from(
        JSON.stringify({ app: "dispatch", p: "google_slides" }),
      ).toString("base64url")}.sig`;
      const result = await guard(
        createMockEvent({
          path: "/_agent-native/google/callback",
          query: { code: "abc", state },
        }),
      );

      expect(result).toBeInstanceOf(Response);
      expect((result as Response).status).toBe(302);
      expect((result as Response).headers.get("location")).toBe(
        `/dispatch/_agent-native/connections/oauth/google_slides/callback?code=abc&state=${state}`,
      );
    });

    it("relays standalone Google provider callbacks without an app prefix", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_NAME", "calendar");
      delete process.env.APP_BASE_PATH;
      delete process.env.VITE_APP_BASE_PATH;
      delete process.env.AGENT_NATIVE_WORKSPACE;
      delete process.env.VITE_AGENT_NATIVE_WORKSPACE;
      delete process.env.AGENT_NATIVE_WORKSPACE_APP_ID;
      delete process.env.VITE_AGENT_NATIVE_WORKSPACE_APP_ID;
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      for (const provider of [
        "gmail",
        "google_calendar",
        "google_docs",
        "google_drive",
        "google_sheets",
        "google_slides",
      ] as const) {
        const state = `${Buffer.from(
          JSON.stringify({ app: "calendar", p: provider }),
        ).toString("base64url")}.sig`;
        const result = await guard(
          createMockEvent({
            path: "/_agent-native/google/callback",
            query: { code: "abc", state },
          }),
        );

        expect(result).toBeInstanceOf(Response);
        expect((result as Response).status).toBe(302);
        expect((result as Response).headers.get("location")).toBe(
          `/_agent-native/connections/oauth/${provider}/callback?code=abc&state=${state}`,
        );
      }
    });

    it("relays a workspace Google provider callback when the mount base is absent", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_NAME", "dispatch");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      delete process.env.APP_BASE_PATH;
      delete process.env.VITE_APP_BASE_PATH;
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const state = `${Buffer.from(
        JSON.stringify({ app: "calendar", p: "google_calendar" }),
      ).toString("base64url")}.sig`;
      const result = await guard(
        createMockEvent({
          path: "/_agent-native/google/callback",
          query: { code: "abc", state },
        }),
      );

      expect(result).toBeInstanceOf(Response);
      expect((result as Response).status).toBe(302);
      expect((result as Response).headers.get("location")).toBe(
        `/calendar/_agent-native/connections/oauth/google_calendar/callback?code=abc&state=${state}`,
      );
    });

    it("relays mounted standalone Google provider callbacks under the app prefix", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_NAME", "calendar");
      vi.stubEnv("APP_BASE_PATH", "/calendar");
      delete process.env.AGENT_NATIVE_WORKSPACE;
      delete process.env.VITE_AGENT_NATIVE_WORKSPACE;
      delete process.env.AGENT_NATIVE_WORKSPACE_APP_ID;
      delete process.env.VITE_AGENT_NATIVE_WORKSPACE_APP_ID;
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const state = `${Buffer.from(
        JSON.stringify({ app: "calendar", p: "google_calendar" }),
      ).toString("base64url")}.sig`;
      const result = await guard(
        createMockEvent({
          path: "/_agent-native/google/callback",
          query: { code: "abc", state },
        }),
      );

      expect(result).toBeInstanceOf(Response);
      expect((result as Response).headers.get("location")).toBe(
        `/calendar/_agent-native/connections/oauth/google_calendar/callback?code=abc&state=${state}`,
      );
    });

    it("relays workspace Google MCP callbacks to the MCP route", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_NAME", "dispatch");
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const state = `${Buffer.from(
        JSON.stringify({ app: "3dot0-faq", p: "mcp" }),
      ).toString("base64url")}.sig`;
      const result = await guard(
        createMockEvent({
          path: "/_agent-native/google/callback",
          query: { code: "abc", state },
        }),
      );

      expect(result).toBeInstanceOf(Response);
      expect((result as Response).status).toBe(302);
      expect((result as Response).headers.get("location")).toBe(
        `/3dot0-faq/_agent-native/mcp/servers/oauth/callback?code=abc&state=${state}`,
      );
    });

    it("relays legacy UUID MCP callbacks from the encrypted flow cookie", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_NAME", "dispatch");
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      vi.stubEnv("SECRETS_ENCRYPTION_KEY", "test-mcp-cookie-key");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const state = crypto.randomUUID();
      const encrypted = encryptSecretValue(
        JSON.stringify({
          state,
          redirectUri:
            "https://localhost/3dot0-faq/_agent-native/mcp/servers/oauth/callback",
        }),
      );
      const result = await guard(
        createMockEvent({
          path: "/_agent-native/google/callback",
          query: { code: "abc", state },
          headers: {
            cookie: `an_mcp_oauth_flow=${encodeURIComponent(encrypted)}`,
          },
        }),
      );

      expect(result).toBeInstanceOf(Response);
      expect((result as Response).status).toBe(302);
      expect((result as Response).headers.get("location")).toBe(
        `/3dot0-faq/_agent-native/mcp/servers/oauth/callback?code=abc&state=${state}`,
      );
    });

    it("lets signed Builder connect URLs bypass the global auth guard", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("BETTER_AUTH_SECRET", "builder-connect-secret");
      vi.stubEnv("APP_BASE_PATH", "/todays-priorities");
      const { autoMountAuth } = await import("./auth.js");
      const { BUILDER_CONNECT_PARAM, signBuilderConnectToken } =
        await import("./builder-browser.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const token = signBuilderConnectToken("jameson@builder.io");

      await expect(
        guard(
          createMockEvent({
            path: "/todays-priorities/_agent-native/builder/connect",
            query: { [BUILDER_CONNECT_PARAM]: token },
          }),
        ),
      ).resolves.toBeUndefined();

      await expect(
        guard(
          createMockEvent({
            path: "/todays-priorities/_agent-native/builder/connect",
            query: { [BUILDER_CONNECT_PARAM]: `${token}.tampered` },
          }),
        ),
      ).resolves.toEqual({ error: "Unauthorized" });
    });

    it("does not let Builder connect callbacks with owner cookies bypass the global auth guard", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("BETTER_AUTH_SECRET", "builder-connect-secret");
      vi.stubEnv("APP_BASE_PATH", "/todays-priorities");
      const { autoMountAuth } = await import("./auth.js");
      const { BUILDER_CONNECT_OWNER_COOKIE, signBuilderConnectToken } =
        await import("./builder-browser.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const token = signBuilderConnectToken("jameson@builder.io");

      await expect(
        guard(
          createMockEvent({
            path: "/todays-priorities/_agent-native/builder/callback",
            headers: {
              cookie: `${BUILDER_CONNECT_OWNER_COOKIE}=${token}`,
            },
          }),
        ),
      ).resolves.toEqual({ error: "Unauthorized" });
    });

    it("does not let Builder connect callbacks with legacy CLI state bypass the global auth guard", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("BETTER_AUTH_SECRET", "builder-connect-secret");
      vi.stubEnv("APP_BASE_PATH", "/todays-priorities");
      const { autoMountAuth } = await import("./auth.js");
      const { BUILDER_STATE_PARAM, signBuilderCallbackState } =
        await import("./builder-browser.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const state = signBuilderCallbackState("jameson@builder.io");

      await expect(
        guard(
          createMockEvent({
            path: "/todays-priorities/_agent-native/builder/callback",
            query: { [BUILDER_STATE_PARAM]: state },
          }),
        ),
      ).resolves.toEqual({ error: "Unauthorized" });
    });

    it("does not let legacy CLI callback state bypass when a stale session cookie is present", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("BETTER_AUTH_SECRET", "builder-connect-secret");
      vi.stubEnv("APP_BASE_PATH", "/todays-priorities");
      const { autoMountAuth } = await import("./auth.js");
      const { BUILDER_STATE_PARAM, signBuilderCallbackState } =
        await import("./builder-browser.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const state = signBuilderCallbackState("jameson@builder.io");

      await expect(
        guard(
          createMockEvent({
            path: "/todays-priorities/_agent-native/builder/callback",
            query: { [BUILDER_STATE_PARAM]: state },
            headers: {
              cookie: "an_session=stale-localhost-session",
            },
          }),
        ),
      ).resolves.toEqual({ error: "Unauthorized" });
    });

    it("lets signed integration processor routes bypass the global auth guard", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      const { autoMountAuth } = await import("./auth.js");

      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const app = createMockApp();
      await autoMountAuth(app);
      logSpy.mockRestore();

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      for (const path of [
        "/dispatch/_agent-native/integrations/process-task",
        "/dispatch/_agent-native/integrations/retry-stuck-tasks",
        "/dispatch/_agent-native/integrations/process-a2a-continuation",
      ]) {
        const event = createMockEvent({ path });
        event.req.method = "POST";
        event.node.req.method = "POST";

        await expect(guard(event)).resolves.toBeUndefined();
      }
    });

    it("lets the signed recurring-job sweep bypass the global auth guard", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_BASE_PATH", "/factory");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const event = createMockEvent({
        path: "/factory/_agent-native/jobs/_process-sweep",
      });
      event.req.method = "POST";
      event.node.req.method = "POST";

      await expect(guard(event)).resolves.toBeUndefined();
    });

    it("lets signed Creative Context processors bypass the global auth guard", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("APP_BASE_PATH", "/slides");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      for (const path of [
        "/slides/_agent-native/creative-context/process-import",
        "/slides/_agent-native/creative-context/process-background",
      ]) {
        const event = createMockEvent({ path });
        event.req.method = "POST";
        event.node.req.method = "POST";
        await expect(guard(event)).resolves.toBeUndefined();
      }
    });

    it("lets the durable _process-run processor routes bypass the global auth guard", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      const { autoMountAuth } = await import("./auth.js");

      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const app = createMockApp();
      await autoMountAuth(app);
      logSpy.mockRestore();

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      for (const path of [
        "/_agent-native/agent-teams/_process-run",
        "/_agent-native/agent-chat/_process-run",
      ]) {
        const event = createMockEvent({ path });
        event.req.method = "POST";
        event.node.req.method = "POST";
        await expect(guard(event)).resolves.toBeUndefined();
      }
    });

    it("lets the MCP protocol endpoint bypass auth with or without trailing slash", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      for (const path of [
        "/_agent-native/mcp",
        "/_agent-native/mcp/",
        "/mcp",
        "/mcp/",
      ]) {
        await expect(guard(createMockEvent({ path }))).resolves.toBeUndefined();
      }

      const managementResult = await guard(
        createMockEvent({ path: "/_agent-native/mcp/status" }),
      );
      expect(managementResult).not.toBeUndefined();
    });

    it("lets the public speculation rules endpoint bypass auth", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      await expect(
        guard(
          createMockEvent({ path: "/_agent-native/speculation-rules.json" }),
        ),
      ).resolves.toBeUndefined();
    });

    it("lets the OAuth popup waiting page bypass auth for reads only", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_DISABLED", "0");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      await expect(
        guard(createMockEvent({ path: "/_agent-native/oauth/popup" })),
      ).resolves.toBeUndefined();

      const writeEvent = createMockEvent({
        path: "/_agent-native/oauth/popup",
      });
      writeEvent.req.method = "POST";
      writeEvent.node.req.method = "POST";
      await expect(guard(writeEvent)).resolves.toEqual({
        error: "Unauthorized",
      });
    });

    it("lets public liveness probes bypass auth", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      for (const path of ["/_agent-native/ping", "/_agent-native/health"]) {
        await expect(guard(createMockEvent({ path }))).resolves.toBeUndefined();
      }
    });

    it("lets public avatar reads bypass auth while keeping avatar writes protected", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      await expect(
        guard(
          createMockEvent({
            path: "/_agent-native/avatar/user%40example.com",
          }),
        ),
      ).resolves.toBeUndefined();

      const writeEvent = createMockEvent({ path: "/_agent-native/avatar" });
      writeEvent.req.method = "PUT";
      writeEvent.node.req.method = "PUT";

      await expect(guard(writeEvent)).resolves.toEqual({
        error: "Unauthorized",
      });
    });

    it("limits preview SSO bypass to trusted login and callback requests", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      delete process.env.AGENT_NATIVE_IDENTITY_HUB_URL;
      const { autoMountAuth } = await import("./auth.js");

      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const app = createMockApp();
      await autoMountAuth(app);
      logSpy.mockRestore();

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      for (const path of [
        "/_agent-native/identity/login",
        "/_agent-native/identity/callback",
      ]) {
        await expect(guard(createMockEvent({ path }))).resolves.toEqual({
          error: "Unauthorized",
        });
      }

      vi.stubEnv("SITE_NAME", "agent-native-mail");
      const previewHeaders = {
        host: "0123456789abcdef01234567--agent-native-mail.netlify.app",
        "x-forwarded-proto": "https",
      };
      for (const path of [
        "/_agent-native/identity/login",
        "/_agent-native/identity/callback",
      ]) {
        await expect(
          guard(createMockEvent({ path, headers: previewHeaders })),
        ).resolves.toBeUndefined();
      }
      await expect(
        guard(
          createMockEvent({
            path: "/_agent-native/identity/bootstrap",
            headers: previewHeaders,
          }),
        ),
      ).resolves.toEqual({ error: "Unauthorized" });
      await expect(
        guard(
          createMockEvent({
            path: "/_agent-native/identity/login",
            headers: {
              ...previewHeaders,
              host: "deploy-preview-123--agent-native-mail.netlify.app",
            },
          }),
        ),
      ).resolves.toEqual({ error: "Unauthorized" });

      vi.stubEnv("APP_URL", "https://mail.agent-native.com");
      for (const path of [
        "/_agent-native/identity/login",
        "/_agent-native/identity/callback",
      ]) {
        await expect(
          guard(
            createMockEvent({
              path,
              headers: {
                host: "mail.agent-native.com",
                "x-forwarded-proto": "https",
                "user-agent": "Mozilla/5.0 AgentNativeDesktop/1.2.3",
              },
            }),
          ),
        ).resolves.toBeUndefined();
      }

      await expect(
        guard(
          createMockEvent({
            path: "/_agent-native/identity/login",
            headers: {
              host: "untrusted.example",
              "x-forwarded-proto": "https",
              "user-agent": "Mozilla/5.0 AgentNativeDesktop/1.2.3",
            },
          }),
        ),
      ).resolves.toEqual({ error: "Unauthorized" });

      await expect(
        guard(
          createMockEvent({
            path: "/_agent-native/identity/desktop-complete",
          }),
        ),
      ).resolves.toEqual({ error: "Unauthorized" });

      vi.stubEnv(
        "AGENT_NATIVE_IDENTITY_HUB_URL",
        "https://dispatch.agent-native.com",
      );
      for (const path of [
        "/_agent-native/identity/login",
        "/_agent-native/identity/callback",
      ]) {
        await expect(guard(createMockEvent({ path }))).resolves.toBeUndefined();
      }
    });

    it("serves mounted login and signup pages from the framework guard", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => null,
        loginHtml: "<!doctype html><title>QA login</title>",
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      for (const path of [
        "/dispatch/login",
        "/dispatch/signup",
        "/dispatch/sign-in?c=clean-entry",
        "/dispatch/_agent-native/sign-in?return=%2Fdispatch%2Foverview",
      ]) {
        const result = await guard(createMockEvent({ path }));

        expect(result).toBeInstanceOf(Response);
        expect((result as Response).status).toBe(200);
        expect(await (result as Response).text()).toContain("QA login");
      }
    });

    it("uses the continuation query when SSR renders the login entry", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("BETTER_AUTH_SECRET", "login-page-secret");
      vi.stubEnv("AUTH_MAGIC_LINK", "0");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        marketing: {
          appName: "Slides",
          tagline: "Build presentations alongside your agent.",
        },
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const result = await guard(
        createMockEvent({
          path: "/sign-in",
          query: { c: "continuation" },
        }),
      );

      expect(result).toBeInstanceOf(Response);
      expect((result as Response).headers.get(SSR_QUERY_CACHE_KEY_HEADER)).toBe(
        "query",
      );
      expect(
        readAuthPageData(await (result as Response).text()).initialView,
      ).toBe("login");
    });

    it("delegates shared workspace roots to app loaders while protected reads stay unauthorized", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("APP_BASE_PATH", "/starter");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      defineAppConfig({
        app: { homePath: "/home" },
        workspace: { isWorkspace: true, authMode: "shared" },
      });
      const { autoMountAuth } = await import("./auth.js");
      const getSession = vi.fn(async () => null);
      const app = createMockApp();
      await autoMountAuth(app, {
        getSession,
        loginHtml: "<html><body>QA login</body></html>",
      });
      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      for (const path of ["/", "/starter//"])
        await expect(guard(createMockEvent({ path }))).resolves.toBeUndefined();
      expect(getSession).not.toHaveBeenCalled();
      const action = createMockEvent({
        path: "/_agent-native/actions/list-private-items",
      });
      await expect(guard(action)).resolves.toMatchObject({
        error: "Unauthorized",
      });
      expect(action.res.status).toBe(401);
      expect(await guard(createMockEvent({ path: "/sign-in" }))).toBeInstanceOf(
        Response,
      );
    });

    it.each(["isolated", undefined])(
      "keeps the independent root auth document for workspace mode %s",
      async (authMode) => {
        vi.stubEnv("NODE_ENV", "production");
        delete process.env.ACCESS_TOKEN;
        delete process.env.ACCESS_TOKENS;
        defineAppConfig({
          app: { homePath: "/home" },
          workspace: { isWorkspace: true, authMode },
        });
        const { autoMountAuth } = await import("./auth.js");
        const app = createMockApp();
        await autoMountAuth(app, {
          getSession: async () => null,
          loginHtml: "<html><body>QA login</body></html>",
        });
        const guard = app.use.mock.calls
          .map((call: any[]) => call[0])
          .find((arg: unknown) => typeof arg === "function");
        expect(await guard(createMockEvent({ path: "/" }))).toBeInstanceOf(
          Response,
        );
      },
    );

    it("keeps the explicit sign-in destination for a separate UI in a shared workspace", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      defineAppConfig({
        app: { homePath: "/home" },
        workspace: { isWorkspace: true, authMode: "shared" },
      });
      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => null,
        loginHtml: "<html><body>QA login</body></html>",
      });
      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(await guard(createMockEvent({ path: "/sign-in" }))).toBeInstanceOf(
        Response,
      );
    });

    it("serves the public home with the same cached auth document and head handoff", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("APP_BASE_PATH", "/starter");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      defineAppConfig({ app: { homePath: "/home" } });
      const { autoMountAuth } = await import("./auth.js");

      const getSession = vi.fn(async () => null);
      const app = createMockApp();
      await autoMountAuth(app, {
        getSession,
        loginHtml:
          "<!doctype html><html><head><title>QA login</title></head><body>QA login</body></html>",
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      for (const path of ["/", "/starter//"]) {
        const result = await guard(createMockEvent({ path }));

        expect(result).toBeInstanceOf(Response);
        const response = result as Response;
        expectLoginHtmlCacheHeaders(response);
        const html = await response.text();
        const handoff = html.indexOf("data-agent-native-auth-redirect");
        expect(handoff).toBeGreaterThan(html.indexOf("<head>"));
        expect(handoff).toBeLessThan(html.indexOf("</head>"));
        expect(handoff).toBeLessThan(html.indexOf("<body>"));
      }
      expect(getSession).not.toHaveBeenCalled();
    });

    it("does not serve the login document at / when homePath is the root", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      defineAppConfig({ app: { homePath: "/" } });
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => null,
        loginHtml:
          "<!doctype html><html><head><title>QA login</title></head><body>QA login</body></html>",
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const result = await guard(createMockEvent({ path: "/" }));

      expect(result).not.toBeInstanceOf(Response);
    });

    it("keeps the cached root auth document independent of request host", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      defineAppConfig({ app: { homePath: "/home" } });
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => null,
        loginHtml:
          "<!doctype html><HTML><HEAD><title>QA login</title></HEAD><BODY>QA login</BODY></HTML>",
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const first = await guard(
        createMockEvent({
          path: "/",
          headers: { host: "first.example", "x-forwarded-proto": "https" },
        }),
      );
      const second = await guard(
        createMockEvent({
          path: "/",
          headers: { host: "second.example", "x-forwarded-proto": "https" },
        }),
      );

      const firstHtml = await (first as Response).text();
      const secondHtml = await (second as Response).text();
      expect(firstHtml).toBe(secondHtml);
      const handoff = firstHtml.indexOf("data-agent-native-auth-redirect");
      expect(handoff).toBeGreaterThan(firstHtml.indexOf("<HEAD>"));
      expect(handoff).toBeLessThan(firstHtml.indexOf("</HEAD>"));
      expect(firstHtml).not.toContain("first.example");
      expect(firstHtml).not.toContain("second.example");
    });

    it("renders the preview SSO flag in the request-scoped root login document", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("BETTER_AUTH_SECRET", "login-page-secret");
      vi.stubEnv("APP_NAME", "calendar");
      vi.stubEnv("SITE_NAME", "agent-native-calendar");
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      defineAppConfig({ app: { homePath: "/home" } });
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        googleOnly: true,
        marketing: {
          appName: "Calendar",
          tagline: "Coordinate your calendar.",
        },
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      const result = await guard(
        createMockEvent({
          path: "/",
          headers: {
            host: `${"a".repeat(24)}--agent-native-calendar.netlify.app`,
            "x-forwarded-proto": "https",
          },
        }),
      );

      expect(readAuthPageData(await (result as Response).text())).toMatchObject(
        { googleViaIdentitySso: true },
      );
    });

    it("renders the sign-in page for the request that shows it, not at mount", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("BETTER_AUTH_SECRET", "login-page-secret");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      defineAppConfig({ app: { homePath: "/home" } });
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      const { autoMountAuth } = await import("./auth.js");
      const renderSignInPage = vi.fn(() => '<main data-qa="sign-in"></main>');

      const app = createMockApp();
      await autoMountAuth(app, {
        marketing: {
          appName: "Calendar",
          tagline: "Coordinate your calendar.",
        },
        renderSignInPage,
      });

      expect(renderSignInPage).not.toHaveBeenCalled();

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      const result = await guard(createMockEvent({ path: "/" }));

      expect(await (result as Response).text()).toContain(
        '<main data-qa="sign-in"></main>',
      );
      expect(renderSignInPage).toHaveBeenCalledTimes(1);
    });

    it("keeps the cached login document independent of workspace mount", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      vi.stubEnv(
        "AGENT_NATIVE_WORKSPACE_APPS_JSON",
        JSON.stringify([{ id: "plan" }, { id: "diagrams" }]),
      );
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      defineAppConfig({ app: { homePath: "/home" } });
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => null,
        loginHtml:
          "<!doctype html><html><head><title>QA login</title></head><body>QA login</body></html>",
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const firstEvent = createMockEvent({ path: "/login" });
      firstEvent.context._mountedPathname = "/plan/login";
      const secondEvent = createMockEvent({ path: "/login" });
      secondEvent.context._mountedPathname = "/diagrams/login";
      const first = await guard(firstEvent);
      const second = await guard(secondEvent);

      const firstHtml = await (first as Response).text();
      const secondHtml = await (second as Response).text();
      expect(firstHtml).toBe(secondHtml);
      expect(firstHtml).toContain(
        '"workspaceAppMountPaths":["/plan","/diagrams"]',
      );
      expect(
        firstHtml.indexOf("data-agent-native-app-origin-config"),
      ).toBeLessThan(firstHtml.indexOf('data-agent-native-beta-redirect="1"'));
      expect(firstHtml).not.toContain("/plan/_agent-native/auth/session");
      expect(firstHtml).not.toContain("/diagrams/_agent-native/auth/session");
    });

    it("includes workspace metadata before configured login redirects", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      vi.stubEnv(
        "AGENT_NATIVE_WORKSPACE_APPS_JSON",
        JSON.stringify([{ id: "plan" }, { id: "diagrams" }]),
      );
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      const { autoMountAuth, getConfiguredLoginHtml } =
        await import("./auth.js");

      await autoMountAuth(createMockApp(), {
        getSession: async () => null,
        loginHtml:
          "<!doctype html><html><head><title>QA login</title></head><body>QA login</body></html>",
      });

      const event = createMockEvent({ path: "/plan/open" });
      const html = getConfiguredLoginHtml(event)?.html;

      expect(html).toContain('"workspaceAppMountPaths":["/plan","/diagrams"]');
      expect(html).toContain("/plan/_agent-native/auth/session");
      expect(html!.indexOf("data-agent-native-app-origin-config")).toBeLessThan(
        html!.indexOf('data-agent-native-beta-redirect="1"'),
      );
    });

    it("normalizes fragment login HTML before adding the root handoff", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      defineAppConfig({ app: { homePath: "/home" } });
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => null,
        loginHtml: '<form id="qa-login">QA login</form>',
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const result = await guard(createMockEvent({ path: "/" }));

      expect(result).toBeInstanceOf(Response);
      const html = await (result as Response).text();
      const handoff = html.indexOf("data-agent-native-auth-redirect");
      expect(handoff).toBeGreaterThan(html.indexOf("<head>"));
      expect(handoff).toBeLessThan(html.indexOf("</head>"));
      expect(handoff).toBeLessThan(html.indexOf("<body>"));
      expect(html).toContain('<form id="qa-login">QA login</form>');
    });

    it("promotes omitted verification for explicitly trusted BYOA providers", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      vi.doMock("../org/context.js", () => ({
        resolveOrgIdForEmailViaEvent: vi.fn(async () => null),
      }));

      const { autoMountAuth, getSession } = await import("./auth.js");
      await autoMountAuth(createMockApp(), {
        getSession: async () => ({ email: "verified@builder.io" }),
        trustCustomEmailVerification: true,
      });

      await expect(getSession(createMockEvent())).resolves.toMatchObject({
        email: "verified@builder.io",
        emailVerified: true,
      });
    });

    it("keeps omitted BYOA verification unknown without the trust opt-in", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      vi.doMock("../org/context.js", () => ({
        resolveOrgIdForEmailViaEvent: vi.fn(async () => null),
      }));

      const { autoMountAuth, getSession } = await import("./auth.js");
      await autoMountAuth(createMockApp(), {
        getSession: async () => ({ email: "unknown@builder.io" }),
      });

      await expect(getSession(createMockEvent())).resolves.toEqual({
        email: "unknown@builder.io",
      });
    });

    it("preserves the beta opt-out in custom login HTML before authentication", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => null,
        loginHtml:
          "<!doctype html><html><head></head><body><form>QA login</form></body></html>",
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const result = await guard(
        createMockEvent({
          path: "/sign-in?agentNativeBetaOptOut=4102444800000",
        }),
      );

      expect(result).toBeInstanceOf(Response);
      const html = await (result as Response).text();
      expect(html).toContain("Persist the beta opt-out before authentication");
      expect(html).toContain("agent-native:beta-opt-out-until");
      expect(html).toContain('id="environment-switcher"');
      expect(html).toContain('id="environment-production-link"');
      expect(html).toContain("__anInitEnvironmentBadge");
      expect(html.indexOf("data-agent-native-beta-opt-out")).toBeLessThan(
        html.indexOf("</body>"),
      );
    });

    it("simplifies login HTML when the return path contains an initial prompt", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("BETTER_AUTH_SECRET", "login-page-secret");
      vi.stubEnv("AUTH_MAGIC_LINK", "0");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      const { autoMountAuth } = await import("./auth.js");
      const { encodeContinuation } =
        await import("../shared/sign-in-journey.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        marketing: {
          appName: "Slides",
          tagline: "Build presentations alongside your agent.",
        },
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const result = await guard(
        createMockEvent({
          path: `/sign-in?c=${encodeContinuation("/?initialPrompt=make%20a%20deck")}`,
        }),
      );

      expect(result).toBeInstanceOf(Response);
      expect(await (result as Response).text()).toContain(
        '<body class="simplified-auth">',
      );
    });

    it("includes analytics on the framework-owned signup page", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("GA_MEASUREMENT_ID", "G-UNITTEST123");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => null,
        loginHtml:
          "<!doctype html><html><head></head><body>signup</body></html>",
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const result = await guard(createMockEvent({ path: "/signup" }));

      expect(result).toBeInstanceOf(Response);
      const html = await (result as Response).text();
      expect(html).toContain(
        "https://www.googletagmanager.com/gtag/js?id=G-UNITTEST123",
      );
    });

    it("passes normal app documents through as the uniform SSR shell without resolving a session", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const result = await guard(
        createMockEvent({
          path: "/home",
          headers: { host: "dispatch.agent-native.com" },
        }),
      );

      expect(result).toBeUndefined();
    });

    it("passes React Router page-data requests through as uniform SSR shell data", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => null,
        loginHtml: "<!doctype html><title>QA login</title>",
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const event = createMockEvent({
        path: "/inbox.data",
        headers: { accept: "text/x-script" },
      });
      const result = await guard(event);

      expect(result).toBeUndefined();
      expect(event.res.status).toBe(200);
    });

    it("serves the same cached auth document when a session already exists", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => ({ email: "qa+local@example.com" }),
        loginHtml: "<!doctype html><title>QA login</title>",
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      for (const path of ["/dispatch/login", "/dispatch/signup"]) {
        const result = await guard(createMockEvent({ path }));

        expect(result).toBeInstanceOf(Response);
        expect((result as Response).status).toBe(200);
        expectLoginHtmlCacheHeaders(result as Response);
        expect(await (result as Response).text()).toContain("QA login");
      }

      const recapResult = await guard(
        createMockEvent({
          path: "/dispatch/login?return=%2Fdispatch%2Frecaps%2Frecap_123",
        }),
      );
      expect(recapResult).toBeInstanceOf(Response);
      expect((recapResult as Response).status).toBe(200);
      expect(await (recapResult as Response).text()).toContain("QA login");

      const unsafeResult = await guard(
        createMockEvent({
          path: "/dispatch/login?return=https%3A%2F%2Fevil.example%2Fx",
        }),
      );
      expect(unsafeResult).toBeInstanceOf(Response);
      expect((unsafeResult as Response).status).toBe(200);
      expect(await (unsafeResult as Response).text()).toContain("QA login");
    });

    it("quietly falls back when auto dev account signup loses a duplicate-user race", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const duplicateCreateError = Object.assign(
        new Error("Failed to create user"),
        {
          status: "UNPROCESSABLE_ENTITY",
          body: {
            message: "Failed to create user",
            code: "FAILED_TO_CREATE_USER",
          },
        },
      );
      let duplicateRaceObserved = false;
      const signUpEmail = vi.fn(async () => {
        duplicateRaceObserved = true;
        throw duplicateCreateError;
      });
      const signInEmail = vi.fn();
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail,
            signUpEmail,
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const mockExecute = vi.fn(async (query: any) => {
        const sql = typeof query === "string" ? query : query.sql;
        if (/email NOT IN/i.test(sql)) return { rows: [] };
        if (/email IN/i.test(sql)) {
          return {
            rows: duplicateRaceObserved ? [{ exists: 1 }] : [],
          };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        getRefusedLocalDatabaseSource: () => null,
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        loginHtml: "<!doctype html><title>QA login</title>",
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const event = createMockEvent({
        path: "/dispatch/_agent-native/sign-in?return=%2Fdispatch%2Foverview",
        headers: { "sec-fetch-dest": "document" },
      });
      const socket = { remoteAddress: "127.0.0.1" };
      event.req.context = { clientAddress: "127.0.0.1" };
      event.req.ip = "127.0.0.1";
      event.node.req.socket = socket;
      event.node.req.connection = socket;

      const result = await guard(event);

      expect(result).toBeInstanceOf(Response);
      expect((result as Response).status).toBe(200);
      expect(await (result as Response).text()).toContain("QA login");
      expect(signUpEmail).toHaveBeenCalledTimes(1);
      expect(signInEmail).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();
      warnSpy.mockRestore();
      logSpy.mockRestore();
    });

    it("serializes concurrent auto dev account creation requests", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      let resolveSignupStarted!: () => void;
      let resolveSignup!: () => void;
      const signupStarted = new Promise<void>((resolve) => {
        resolveSignupStarted = resolve;
      });
      const signupCanFinish = new Promise<void>((resolve) => {
        resolveSignup = resolve;
      });

      const signUpEmail = vi.fn(async () => {
        resolveSignupStarted();
        await signupCanFinish;
      });
      let tokenCount = 0;
      const signInEmail = vi.fn(async () => ({
        token: `dev-token-${++tokenCount}`,
      }));

      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail,
            signUpEmail,
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const mockExecute = vi.fn(async (query: any) => {
        const sql = typeof query === "string" ? query : query.sql;
        if (/email NOT IN/i.test(sql)) return { rows: [] };
        if (/email IN/i.test(sql)) return { rows: [] };
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        getRefusedLocalDatabaseSource: () => null,
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        loginHtml: "<!doctype html><title>QA login</title>",
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const createLoopbackEvent = () => {
        const event = createMockEvent({
          path: "/dispatch/_agent-native/sign-in?return=%2Fdispatch%2Foverview",
          headers: { "sec-fetch-dest": "document" },
        });
        const socket = { remoteAddress: "127.0.0.1" };
        event.req.context = { clientAddress: "127.0.0.1" };
        event.req.ip = "127.0.0.1";
        event.node.req.socket = socket;
        event.node.req.connection = socket;
        return event;
      };

      const first = guard(createLoopbackEvent());
      const second = guard(createLoopbackEvent());

      await signupStarted;
      await Promise.resolve();
      expect(signUpEmail).toHaveBeenCalledTimes(1);

      resolveSignup();
      const results = (await Promise.all([first, second])) as Response[];

      expect(results.every((result) => result.status === 302)).toBe(true);
      expect(
        results.every((result) =>
          (result.headers.get("set-cookie") ?? "").includes(
            "agent-native-first-run=1",
          ),
        ),
      ).toBe(true);
      expect(results.map((result) => result.headers.get("location"))).toEqual([
        "/dispatch/overview",
        "/dispatch/overview",
      ]);
      expect(signUpEmail).toHaveBeenCalledTimes(1);
      expect(signInEmail).toHaveBeenCalledTimes(2);
      expect(
        logSpy.mock.calls.filter((call) =>
          String(call[0]).includes("Local dev auto-login ready"),
        ),
      ).toHaveLength(1);
      const generatedPassword = signUpEmail.mock.calls[0]?.[0]?.body?.password;
      const logOutput = logSpy.mock.calls.flat().join(" ");
      expect(generatedPassword).toBeTypeOf("string");
      expect(logOutput).toContain("Local dev auto-login ready");
      expect(logOutput).not.toContain("dev@local.test");
      expect(logOutput).not.toContain(generatedPassword);
      expect(warnSpy).not.toHaveBeenCalled();

      warnSpy.mockRestore();
      logSpy.mockRestore();
    });

    it("leaves the auto dev account for the first browser after probes and AUTH_DISABLED review", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const signUpEmail = vi.fn(async () => ({}));
      const signInEmail = vi.fn(async () => ({ token: "dev-token" }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail,
            signUpEmail,
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const mockExecute = vi.fn(async () => ({ rows: [] }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        getRefusedLocalDatabaseSource: () => null,
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        loginHtml: "<!doctype html><title>QA login</title>",
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const createLoopbackEvent = (
        path: string,
        headers: Record<string, string>,
      ) => {
        const event = createMockEvent({ path, headers });
        const socket = { remoteAddress: "127.0.0.1" };
        event.req.context = { clientAddress: "127.0.0.1" };
        event.req.ip = "127.0.0.1";
        event.node.req.socket = socket;
        event.node.req.connection = socket;
        return event;
      };

      const browserHeaders = {
        accept: "text/html,application/xhtml+xml,*/*;q=0.8",
        "sec-fetch-dest": "document",
      };

      // A review browser while AUTH_DISABLED is on already runs as the dev
      // account and must not create it.
      vi.stubEnv("AUTH_DISABLED", "1");
      expect(
        await guard(createLoopbackEvent("/dispatch/overview", browserHeaders)),
      ).toBeUndefined();
      expect(signUpEmail).not.toHaveBeenCalled();
      vi.stubEnv("AUTH_DISABLED", "");

      // `curl -sL` sends `Accept: */*` and no Sec-Fetch headers.
      const probe = { accept: "*/*" };
      expect(
        await guard(createLoopbackEvent("/dispatch/overview", probe)),
      ).toBeUndefined();
      const probedSignIn = await guard(
        createLoopbackEvent(
          "/dispatch/_agent-native/sign-in?return=%2Fdispatch%2Foverview",
          probe,
        ),
      );
      expect((probedSignIn as Response).status).toBe(200);
      expect(await (probedSignIn as Response).text()).toContain("QA login");
      expect(signUpEmail).not.toHaveBeenCalled();

      const browser = await guard(
        createLoopbackEvent("/dispatch/overview", browserHeaders),
      );
      expect((browser as Response).status).toBe(302);
      expect((browser as Response).headers.get("location")).toBe(
        "/dispatch/overview",
      );
      expect(signUpEmail).toHaveBeenCalledTimes(1);
      expect(signInEmail).toHaveBeenCalledTimes(1);

      logSpy.mockRestore();
    });

    it("allows app-state request-source headers in CORS preflight responses", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("CORS_ALLOWED_ORIGINS", "http://localhost:1420");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const event = createMockEvent({
        path: "/_agent-native/application-state/navigation",
        headers: {
          origin: "http://localhost:1420",
          "access-control-request-method": "PUT",
          "access-control-request-headers": "x-request-source,content-type",
        },
      });
      event.req.method = "OPTIONS";
      event.node.req.method = "OPTIONS";

      const result = await guard(event);

      expect(result).toBe("");
      expect(event.res.status).toBe(204);
      expect(event.res.headers.get("access-control-allow-methods")).toContain(
        "HEAD",
      );
      expect(event.res.headers.get("access-control-allow-headers")).toContain(
        "X-Request-Source",
      );
    });

    it("allows Content recovery headers in configured frontend preflights before auth", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("CORS_ALLOWED_ORIGINS", "https://content-ui.example.test");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);
      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const event = createMockEvent({
        path: "/_agent-native/actions/update-document",
        headers: {
          origin: "https://content-ui.example.test",
          "access-control-request-method": "POST",
          "access-control-request-headers":
            "content-type,x-content-save-origin",
        },
      });
      event.req.method = "OPTIONS";
      event.node.req.method = "OPTIONS";

      expect(await guard(event)).toBe("");
      expect(event.res.status).toBe(204);
      expect(event.res.headers.get("access-control-allow-origin")).toBe(
        "https://content-ui.example.test",
      );
      expect(event.res.headers.get("access-control-allow-credentials")).toBe(
        "true",
      );
      expect(event.res.headers.get("access-control-allow-headers")).toContain(
        "X-Content-Save-Origin",
      );
    });

    it("rejects disallowed cross-origin preflight before auth", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const event = createMockEvent({
        path: "/_agent-native/actions/list-decks",
        headers: {
          origin: "https://evil.example",
          "access-control-request-method": "GET",
        },
      });
      event.req.method = "OPTIONS";
      event.node.req.method = "OPTIONS";

      const result = await guard(event);

      expect(result).toBe("");
      expect(event.res.status).toBe(403);
      expect(event.res.headers.get("access-control-allow-origin")).toBeNull();
    });

    it.each([
      "https://chatgpt.com",
      "https://chat.openai.com",
      "https://platform.openai.com",
    ])("allows ChatGPT directory preflight from %s", async (origin) => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("CORS_ALLOWED_ORIGINS", "https://unlisted.example");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const event = createMockEvent({
        path: "/mcp/directory",
        headers: {
          origin,
          "access-control-request-method": "POST",
          "access-control-request-headers":
            "authorization,content-type,accept,mcp-protocol-version,mcp-session-id,last-event-id",
        },
      });
      event.req.method = "OPTIONS";
      event.node.req.method = "OPTIONS";

      const result = await guard(event);

      expect(result).toBe("");
      expect(event.res.status).toBe(204);
      expect(event.res.headers.get("access-control-allow-origin")).toBe(origin);
      expect(event.res.headers.get("access-control-allow-methods")).toBe(
        "POST, GET, DELETE, OPTIONS",
      );
      expect(event.res.headers.get("access-control-allow-headers")).toBe(
        "Authorization, Content-Type, Accept, MCP-Protocol-Version, MCP-Session-Id, Last-Event-Id",
      );
      expect(event.res.headers.get("vary")).toBe("Origin");
    });

    it.each([
      "https://chatgpt.com",
      "https://chat.openai.com",
      "https://platform.openai.com",
    ])("allows ChatGPT directory responses from %s", async (origin) => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("CORS_ALLOWED_ORIGINS", "https://unlisted.example");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const event = createMockEvent({
        path: "/mcp/directory",
        headers: { origin },
      });
      event.req.method = "POST";
      event.node.req.method = "POST";

      await guard(event);

      expect(event.res.headers.get("access-control-allow-origin")).toBe(origin);
      expect(event.res.headers.get("vary")).toBe("Origin");
    });

    it("rejects other origins on the MCP directory and leaves /mcp unchanged", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("CORS_ALLOWED_ORIGINS", "https://unlisted.example");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const makePreflight = (path: string) => {
        const event = createMockEvent({
          path,
          headers: {
            origin: "https://unlisted.example",
            "access-control-request-method": "POST",
            "access-control-request-headers": "content-type",
          },
        });
        event.req.method = "OPTIONS";
        event.node.req.method = "OPTIONS";
        return event;
      };

      const directoryEvent = makePreflight("/mcp/directory");
      const directoryResult = await guard(directoryEvent);

      expect(directoryResult).toBe("");
      expect(directoryEvent.res.status).toBe(403);
      expect(
        directoryEvent.res.headers.get("access-control-allow-origin"),
      ).toBeNull();

      const publicMcpEvent = createMockEvent({
        path: "/mcp",
        headers: {
          origin: "https://chatgpt.com",
          "access-control-request-method": "POST",
          "access-control-request-headers": "content-type",
        },
      });
      publicMcpEvent.req.method = "OPTIONS";
      publicMcpEvent.node.req.method = "OPTIONS";
      const publicMcpResult = await guard(publicMcpEvent);

      expect(publicMcpResult).toBe("");
      expect(publicMcpEvent.res.status).toBe(403);
      expect(
        publicMcpEvent.res.headers.get("access-control-allow-origin"),
      ).toBeNull();

      const actualMcpRequest = createMockEvent({
        path: "/mcp",
        headers: { origin: "https://chatgpt.com" },
      });
      actualMcpRequest.req.method = "POST";
      actualMcpRequest.node.req.method = "POST";
      await guard(actualMcpRequest);
      expect(
        actualMcpRequest.res.headers.get("access-control-allow-origin"),
      ).toBeNull();
    });

    it("allows explicitly configured public ingest preflights without credentials", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("CORS_ALLOWED_ORIGINS", "");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        publicPaths: ["/api/public-ingest"],
        publicCorsPaths: ["/api/public-ingest"],
      });

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");

      const event = createMockEvent({
        path: "/api/public-ingest",
        headers: {
          origin: "https://clips.agent-native.com",
          "access-control-request-method": "POST",
          "access-control-request-headers": "content-type",
        },
      });
      event.req.method = "OPTIONS";
      event.node.req.method = "OPTIONS";

      const result = await guard(event);

      expect(result).toBe("");
      expect(event.res.status).toBe(204);
      expect(event.res.headers.get("access-control-allow-origin")).toBe(
        "https://clips.agent-native.com",
      );
      expect(event.res.headers.get("access-control-allow-credentials")).toBe(
        null,
      );
    });

    it("lets an operator-listed UI origin send credentials to public CORS paths", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      vi.stubEnv("CORS_ALLOWED_ORIGINS", "https://app.example.com");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app, {
        publicPaths: ["/api/public-ingest"],
        publicCorsPaths: ["/api/public-ingest"],
      });
      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");

      const preflight = (origin: string) => {
        const event = createMockEvent({
          path: "/api/public-ingest",
          headers: {
            origin,
            "access-control-request-method": "POST",
            "access-control-request-headers": "content-type",
          },
        });
        event.req.method = "OPTIONS";
        event.node.req.method = "OPTIONS";
        return event;
      };

      const listed = preflight("https://app.example.com");
      await guard(listed);
      expect(listed.res.headers.get("access-control-allow-credentials")).toBe(
        "true",
      );

      const other = preflight("https://clips.agent-native.com");
      await guard(other);
      expect(other.res.headers.get("access-control-allow-credentials")).toBe(
        null,
      );
    });

    it.each([
      "https://520ba469ac5783c72c33d79bea940871.claudemcpcontent.com",
      "https://shakira-professor-conscious-frederick-trycloudflare-com.web-sandbox.oaiusercontent.com",
    ])(
      "allows MCP embed transplant preflights from %s before auth",
      async (origin) => {
        vi.stubEnv("NODE_ENV", "production");
        vi.stubEnv("ACCESS_TOKEN", "my-secret");
        const { autoMountAuth } = await import("./auth.js");

        const app = createMockApp();
        await autoMountAuth(app);

        const guard = app.use.mock.calls
          .map((call: any[]) => call[0])
          .find((arg: unknown) => typeof arg === "function");
        expect(guard).toBeTypeOf("function");

        const event = createMockEvent({
          path: "/_agent-native/embed/start",
          headers: {
            origin,
            "access-control-request-method": "GET",
            "access-control-request-headers": "x-agent-native-embed-transplant",
          },
        });
        event.req.method = "OPTIONS";
        event.node.req.method = "OPTIONS";

        const result = await guard(event);

        expect(result).toBe("");
        expect(event.res.status).toBe(204);
        expect(event.res.headers.get("access-control-allow-origin")).toBe(
          origin,
        );

        const authPreflight = createMockEvent({
          path: "/home",
          headers: {
            origin,
            "access-control-request-method": "GET",
            "access-control-request-headers": "authorization",
          },
        });
        authPreflight.req.method = "OPTIONS";
        authPreflight.node.req.method = "OPTIONS";

        const authResult = await guard(authPreflight);
        expect(authResult).toBe("");
        expect(authPreflight.res.status).toBe(204);
        expect(
          authPreflight.res.headers.get("access-control-allow-origin"),
        ).toBe(origin);
        expect(event.res.headers.get("access-control-allow-headers")).toContain(
          "X-Agent-Native-Embed-Transplant",
        );
        expect(
          event.res.headers.get("access-control-allow-credentials"),
        ).toBeNull();
      },
    );

    it("handles Tauri auth preflights before route-specific auth handlers", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const calls = app.use.mock.calls;
      const corsIndex = calls.findIndex(
        (call: any[]) => call[0] === "/_agent-native/auth",
      );
      const loginIndex = calls.findIndex(
        (call: any[]) => call[0] === "/_agent-native/auth/login",
      );
      expect(corsIndex).toBeGreaterThanOrEqual(0);
      expect(loginIndex).toBeGreaterThan(corsIndex);

      const corsHandler = calls[corsIndex][1];
      const event = createMockEvent({
        path: "/_agent-native/auth/login",
        headers: {
          origin: "tauri://localhost",
          "access-control-request-method": "POST",
          "access-control-request-headers": "content-type",
        },
      });
      event.req.method = "OPTIONS";
      event.node.req.method = "OPTIONS";

      const result = await corsHandler(event);

      expect(result).toBe("");
      expect(event.res.status).toBe(204);
      expect(event.res.headers.get("access-control-allow-origin")).toBe(
        "tauri://localhost",
      );
      expect(event.res.headers.get("access-control-allow-methods")).toContain(
        "POST",
      );
      expect(event.res.headers.get("access-control-allow-headers")).toContain(
        "Content-Type",
      );
    });

    it("adds CORS headers to Tauri auth GETs while allowing the route to continue", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const corsHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth",
      )?.[1];
      expect(corsHandler).toBeTypeOf("function");

      const event = createMockEvent({
        path: "/_agent-native/auth/desktop-exchange",
        headers: { origin: "tauri://localhost" },
      });
      delete event.node.req.headers.origin;

      const result = await corsHandler(event);

      expect(result).toBeUndefined();
      expect(event.res.headers.get("access-control-allow-origin")).toBe(
        "tauri://localhost",
      );
      expect(event.res.headers.get("access-control-allow-credentials")).toBe(
        "true",
      );
    });

    it("returns a session token body for desktop email/password login", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const signInEmail = vi.fn(async () => ({ token: "desktop-login-token" }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail,
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const loginHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/login",
      )?.[1];
      expect(loginHandler).toBeTypeOf("function");

      const request = new Request("http://localhost/_agent-native/auth/login", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-request-source": "clips-desktop",
        },
        body: JSON.stringify({
          email: "USER@EXAMPLE.COM",
          password: "secret-password",
        }),
      });
      const event = createMockEvent({
        path: "/_agent-native/auth/login",
        headers: {
          "content-type": "application/json",
          "x-request-source": "clips-desktop",
        },
      });
      event.req = request;
      event.headers = request.headers;
      event.node.req.method = "POST";
      event.node.req.headers = Object.fromEntries(request.headers.entries());

      await expect(loginHandler(event)).resolves.toEqual({
        ok: true,
        token: "desktop-login-token",
        email: "user@example.com",
      });
      expect(signInEmail).toHaveBeenCalledWith({
        body: { email: "user@example.com", password: "secret-password" },
        headers: expect.any(Headers),
        returnHeaders: true,
      });
      expect(event.res.headers.get("set-cookie")).toContain(
        "agent-native-first-run=1",
      );
    });

    it.each(["tauri://localhost", "http://localhost:1420"])(
      "completes Clips desktop two-factor sign-in from %s without browser cookies",
      async (origin) => {
        vi.stubEnv("NODE_ENV", "production");
        delete process.env.ACCESS_TOKEN;
        delete process.env.ACCESS_TOKENS;

        const signInEmail = vi.fn(async () => {
          const headers = new Headers();
          headers.append(
            "set-cookie",
            "better-auth.two_factor=challenge-cookie; Path=/; HttpOnly",
          );
          headers.append(
            "set-cookie",
            "better-auth.session_token=must-not-forward; Path=/; HttpOnly",
          );
          return { headers, response: { twoFactorRedirect: true } };
        });
        const verifyTOTP = vi.fn(async () => ({
          headers: new Headers(),
          response: {
            token: "desktop-two-factor-token",
            user: { email: "user@example.com" },
          },
        }));
        vi.doMock("./better-auth-instance.js", () => ({
          getBetterAuth: vi.fn(async () => ({
            handler: vi.fn(async () => new Response("{}")),
            api: {
              getSession: vi.fn(async () => null),
              signInEmail,
              signUpEmail: vi.fn(),
              signOut: vi.fn(),
              verifyTOTP,
            },
          })),
          getBetterAuthSync: vi.fn(() => undefined),
        }));
        vi.doMock("../db/client.js", () => ({
          getEnclosingTransactionDbExec: () => undefined,
          getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
          isLocalDatabase: () => true,
          retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        }));

        const { autoMountAuth } = await import("./auth.js");
        const app = createMockApp();
        await autoMountAuth(app);

        const verifyHandler = app.use.mock.calls.find(
          (call: any[]) => call[0] === "/_agent-native/auth/two-factor/verify",
        )?.[1];
        expect(verifyHandler).toBeTypeOf("function");

        const event = createJsonPostEvent(
          "/_agent-native/auth/two-factor/verify",
          {
            email: "USER@EXAMPLE.COM",
            password: "secret-password",
            code: "123456",
          },
          { origin, "x-request-source": "clips-desktop" },
          origin,
        );

        await expect(verifyHandler(event)).resolves.toEqual({
          ok: true,
          token: "desktop-two-factor-token",
          email: "user@example.com",
        });
        expect(signInEmail).toHaveBeenCalledWith({
          body: { email: "user@example.com", password: "secret-password" },
          headers: expect.any(Headers),
          returnHeaders: true,
        });
        expect(verifyTOTP).toHaveBeenCalledOnce();
        const verifyHeaders = verifyTOTP.mock.calls[0]?.[0]?.headers as Headers;
        expect(verifyHeaders.get("cookie")).toBe(
          "better-auth.two_factor=challenge-cookie",
        );
        expect(event.res.headers.get("set-cookie")).not.toContain(
          "better-auth.two_factor=challenge-cookie",
        );
      },
    );

    it("recreates the desktop challenge after an invalid code so the user can retry", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const signInEmail = vi.fn(async () => {
        const headers = new Headers();
        headers.append(
          "set-cookie",
          "better-auth.two_factor=challenge-cookie; Path=/; HttpOnly",
        );
        return { headers, response: { twoFactorRedirect: true } };
      });
      const verifyTOTP = vi
        .fn()
        .mockRejectedValueOnce(new Error("Invalid TOTP code"))
        .mockResolvedValueOnce({
          headers: new Headers(),
          response: {
            token: "desktop-two-factor-token",
            user: { email: "user@example.com" },
          },
        });
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail,
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
            verifyTOTP,
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const verifyHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/two-factor/verify",
      )?.[1];
      expect(verifyHandler).toBeTypeOf("function");

      const request = (code: string) =>
        createJsonPostEvent(
          "/_agent-native/auth/two-factor/verify",
          { email: "user@example.com", password: "secret-password", code },
          {
            origin: "http://localhost:1420",
            "x-request-source": "clips-desktop",
          },
          "http://localhost:1420",
        );
      const invalidEvent = request("000000");
      const invalidResult = await verifyHandler(invalidEvent);
      expect(invalidEvent.res.status).toBe(400);
      expect(invalidResult).toHaveProperty("error");

      const retryEvent = request("123456");
      await expect(verifyHandler(retryEvent)).resolves.toEqual({
        ok: true,
        token: "desktop-two-factor-token",
        email: "user@example.com",
      });
      expect(signInEmail).toHaveBeenCalledTimes(2);
      expect(verifyTOTP).toHaveBeenCalledTimes(2);
    });

    it("rejects register emails that Better Auth would reject before signup", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const signUpEmail = vi.fn();
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail,
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const registerHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/register",
      )?.[1];
      expect(registerHandler).toBeTypeOf("function");

      const result = await registerHandler(
        createJsonPostEvent("/_agent-native/auth/register", {
          email: "steve+1@builderio",
          password: "secret-password",
        }),
      );

      expect(result).toEqual({
        error: "Enter a valid email address, like you@example.com.",
      });
      expect(signUpEmail).not.toHaveBeenCalled();
    });

    it("enforces the password minimum and passes request headers through registration", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const signUpEmail = vi.fn(async () => {});
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail,
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const registerHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/register",
      )?.[1];
      expect(registerHandler).toBeTypeOf("function");

      const tooShortResult = await registerHandler(
        createJsonPostEvent("/_agent-native/auth/register", {
          email: "steve+1@builder.io",
          password: "p".repeat(PASSWORD_MIN_LENGTH - 1),
        }),
      );
      expect(tooShortResult).toEqual({ error: PASSWORD_MIN_LENGTH_MESSAGE });
      expect(signUpEmail).not.toHaveBeenCalled();

      const tooLongResult = await registerHandler(
        createJsonPostEvent("/_agent-native/auth/register", {
          email: "steve+1@builder.io",
          password: "p".repeat(PASSWORD_MAX_LENGTH + 1),
        }),
      );
      expect(tooLongResult).toEqual({ error: PASSWORD_MAX_LENGTH_MESSAGE });
      expect(signUpEmail).not.toHaveBeenCalled();

      const event = createJsonPostEvent(
        "/_agent-native/auth/register",
        {
          email: "Steve+1@builder.io",
          password: "secret-password",
          callbackURL: "/after",
        },
        {
          cookie: `an_ft=${encodeURIComponent(
            JSON.stringify({
              ref: "plan_share",
              via: "owner_42",
              landing_path: "/plans/example",
            }),
          )}`,
          "x-forwarded-proto": "https",
        },
        "https://localhost",
      );
      const result = await registerHandler(event);

      expect(result).toEqual({ ok: true });
      const signUpCall = signUpEmail.mock.calls[0]?.[0];
      expect(signUpCall).toMatchObject({
        body: {
          email: "steve+1@builder.io",
          password: "secret-password",
          name: "steve+1",
          callbackURL: "https://localhost/after",
        },
        headers: expect.any(Headers),
      });
      expect(signUpCall.headers.get("cookie")).toBe(
        event.headers.get("cookie"),
      );
      expect(signUpCall.headers.get("x-forwarded-proto")).toBe("https");
      const { signupAttributionContextFromHeaders } =
        await import("./attribution.js");
      expect(signupAttributionContextFromHeaders(signUpCall.headers)).toEqual({
        attribution: {
          referral_source: "plan_share",
          referrer_user: "owner_42",
          first_touch_path: "/plans/example",
        },
      });
    });

    it("does not expose raw Better Auth email validation errors", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const signUpEmail = vi.fn(async () => {
        throw new Error("[body.email] Invalid input");
      });
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail,
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const registerHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/register",
      )?.[1];
      expect(registerHandler).toBeTypeOf("function");

      const event = createJsonPostEvent("/_agent-native/auth/register", {
        email: "steve+1@builder.io",
        password: "secret-password",
      });
      const result = await registerHandler(event);

      expect(event.res.status).toBe(400);
      expect(result).toEqual({
        error: "Enter a valid email address, like you@example.com.",
      });
      expect(signUpEmail).toHaveBeenCalledTimes(1);
    });

    it("hides Better Auth adapter details from signup errors", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const signUpEmail = vi.fn(async () => {
        throw new Error(
          'Failed query: select "id", "name" from "user" where "user"."email" = $1',
        );
      });
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail,
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const registerHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/register",
      )?.[1];
      expect(registerHandler).toBeTypeOf("function");

      const event = createJsonPostEvent("/_agent-native/auth/register", {
        email: "steve+1@builder.io",
        password: "secret-password",
      });
      const result = await registerHandler(event);

      expect(event.res.status).toBe(500);
      expect(result).toEqual({
        error: "We couldn't create your account right now. Please try again.",
      });
      expect(JSON.stringify(result)).not.toContain("Failed query");
      expect(JSON.stringify(result)).not.toContain('select "id"');
    });

    it("classifies register failures without masking unknown errors as conflicts", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.stubEnv("AUTH_ALLOWED_EMAIL_DOMAINS", "example.com");
      const signUpEmail = vi.fn(async ({ body }: any) => {
        if (body.email === "new@example.com") {
          const { enforceSignupAdmission } =
            await import("../org/signup-admission.js");
          return enforceSignupAdmission({
            email: body.email,
            emailVerified: false,
          });
        }
        if (body.email === "existing@example.com") {
          throw new Error("User already exists");
        }
        throw new Error("Unexpected signup provider failure");
      });
      const isGoogleSignInRequiredForEmail = vi.fn(
        async (email: string) => email === "google-only@example.com",
      );
      vi.doMock("../org/auth-policy.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        isGoogleSignInRequiredForEmail,
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail,
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const registerHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/register",
      )?.[1];
      expect(registerHandler).toBeTypeOf("function");

      const unknownEvent = createJsonPostEvent("/_agent-native/auth/register", {
        email: "unknown@example.com",
        password: "secret-password",
      });
      await expect(registerHandler(unknownEvent)).resolves.toEqual({
        error: "We couldn't create your account right now. Please try again.",
      });
      expect(unknownEvent.res.status).toBe(500);

      const existingEvent = createJsonPostEvent(
        "/_agent-native/auth/register",
        {
          email: "existing@example.com",
          password: "secret-password",
        },
      );
      await expect(registerHandler(existingEvent)).resolves.toEqual({
        error:
          "An account with this email already exists. Sign in instead or reset your password.",
      });
      expect(existingEvent.res.status).toBe(409);

      const googleEvent = createJsonPostEvent("/_agent-native/auth/register", {
        email: "google-only@example.com",
        password: "secret-password",
      });
      await expect(registerHandler(googleEvent)).resolves.toEqual({
        error: "This organization requires Google sign-in.",
      });
      expect(googleEvent.res.status).toBe(403);
      expect(signUpEmail).toHaveBeenCalledTimes(2);

      const unverifiedEvent = createJsonPostEvent(
        "/_agent-native/auth/register",
        {
          email: "new@example.com",
          password: "test-password",
        },
      );
      await expect(registerHandler(unverifiedEvent)).resolves.toEqual({
        code: "SIGNUP_VERIFIED_EMAIL_REQUIRED",
        error:
          "This workspace requires a verified email address. Ask your administrator how to sign in.",
      });
      expect(unverifiedEvent.res.status).toBe(403);
    });

    it("returns 500 for unknown signup failures on the lazy fallback route", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const signUpEmail = vi.fn(async () => {
        throw new Error("Unexpected lazy signup failure");
      });
      const auth = {
        handler: vi.fn(async () => new Response("{}")),
        api: {
          getSession: vi.fn(async () => null),
          signInEmail: vi.fn(),
          signUpEmail,
          signOut: vi.fn(),
        },
      };
      const getBetterAuth = vi
        .fn()
        .mockRejectedValueOnce(new Error("Better Auth initialization failed"))
        .mockResolvedValue(auth);
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth,
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const registerHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/register",
      )?.[1];
      expect(registerHandler).toBeTypeOf("function");

      const event = createJsonPostEvent("/_agent-native/auth/register", {
        email: "unknown@example.com",
        password: "secret-password",
      });
      await expect(registerHandler(event)).resolves.toEqual({
        error: "We couldn't create your account right now. Please try again.",
      });
      expect(event.res.status).toBe(500);
      expect(signUpEmail).toHaveBeenCalledTimes(1);
      expect(getBetterAuth).toHaveBeenCalledTimes(2);
    });

    // On a deploy missing its database or auth secret, Better Auth fails at
    // startup, so the fallback routes answer every sign-up and sign-in. With
    // no database, the org auth-policy read is the first database access.
    // Both must surface the refusal's code, not a generic failure, or the
    // sign-in page cannot tell the user what to fix.
    it.each([
      ["database", "HostedRuntimeLocalDatabaseError", true],
      ["auth secret", "MissingAuthSecretError", false],
    ])(
      "answers fallback sign-up and sign-in with the deploy-settings code when the %s is missing",
      async (_setting, errorName, databaseRefused) => {
        vi.stubEnv("NODE_ENV", "production");
        delete process.env.ACCESS_TOKEN;
        delete process.env.ACCESS_TOKENS;

        const { DEPLOY_SETTINGS_REQUIRED_CODE } =
          await import("../shared/runtime-config.js");
        const refusal = Object.assign(new Error(`${errorName} refusal`), {
          name: errorName,
          code: DEPLOY_SETTINGS_REQUIRED_CODE,
        });
        vi.doMock("./better-auth-instance.js", () => ({
          getBetterAuth: vi.fn(async () => {
            throw refusal;
          }),
          getBetterAuthSync: vi.fn(() => undefined),
        }));
        vi.doMock("../db/client.js", () => ({
          getEnclosingTransactionDbExec: () => undefined,
          getDbExec: () => ({
            execute: vi.fn(async () => {
              if (databaseRefused) throw refusal;
              return { rows: [] };
            }),
          }),
          isLocalDatabase: () => databaseRefused,
          retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        }));

        const { autoMountAuth } = await import("./auth.js");
        const app = createMockApp();
        await autoMountAuth(app);

        for (const route of [
          "/_agent-native/auth/register",
          "/_agent-native/auth/login",
        ]) {
          const handler = app.use.mock.calls.find(
            (call: any[]) => call[0] === route,
          )?.[1];
          expect(handler).toBeTypeOf("function");

          const event = createJsonPostEvent(route, {
            email: "new@example.com",
            password: "secret-password",
          });
          await expect(handler(event)).resolves.toEqual({
            error:
              "This deployment is missing required settings. Set them in the host's environment, then redeploy.",
            code: DEPLOY_SETTINGS_REQUIRED_CODE,
          });
          expect(event.res.status).toBe(503);
        }
      },
    );

    it("accepts HEAD on the auth session endpoint", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKEN", "my-secret");
      delete process.env.ACCESS_TOKENS;
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const sessionHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/session",
      )?.[1];
      expect(sessionHandler).toBeTypeOf("function");

      const event = createMockEvent({ path: "/_agent-native/auth/session" });
      event.req.method = "HEAD";
      event.node.req.method = "HEAD";

      const result = await sessionHandler(event);

      expect(event.res.status).toBe(200);
      expect(event.res.headers.get("Cache-Control")).toBe("no-store");
      expect(result).toEqual({ error: "Not authenticated" });
    });

    it("marks configured test identities on the session without exposing the list", async () => {
      defineAppConfig({
        testIdentity: { emails: ["@qa.acme.co", "release-bot@acme.co"] },
      });
      let email = "lead@qa.acme.co";
      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app, { getSession: async () => ({ email }) });
      const sessionHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/session",
      )?.[1];

      const flagged = await sessionHandler(
        createMockEvent({ path: "/_agent-native/auth/session" }),
      );
      expect(flagged).toMatchObject({ email, testIdentity: true });
      expect(JSON.stringify(flagged)).not.toContain("release-bot");

      email = "person@acme.co";
      const regular = await sessionHandler(
        createMockEvent({ path: "/_agent-native/auth/session" }),
      );
      expect(regular).toMatchObject({ email, testIdentity: false });
      expect(JSON.stringify(regular)).not.toContain("qa.acme.co");
    });

    it("returns identity SSO availability for the current app host", async () => {
      vi.stubEnv("AGENT_NATIVE_IDENTITY_HUB_URL", "");
      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => ({ email: "person@example.test" }),
      });
      const sessionHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/session",
      )?.[1];

      const eventFor = (host: string) => {
        const event = createMockEvent({
          path: "/_agent-native/auth/session",
          headers: { host },
        });
        const requestUrl = `https://${host}/_agent-native/auth/session`;
        event.req.url = requestUrl;
        event.url = new URL(requestUrl);
        event.node.req.url = "/_agent-native/auth/session";
        return event;
      };

      await expect(
        sessionHandler(eventFor("design.agent-native.com")),
      ).resolves.toMatchObject({
        identitySsoEnabled: true,
      });
      await expect(
        sessionHandler(eventFor("app.example.test")),
      ).resolves.toMatchObject({
        identitySsoEnabled: false,
      });
    });

    it("propagates an invalid forwarded origin when resolving identity SSO", async () => {
      const invalidOrigin = Object.assign(
        new Error("Invalid forwarded request origin"),
        {
          statusCode: 400,
          statusMessage: "Invalid forwarded request origin",
        },
      );
      vi.doMock("./request-origin.js", async (importOriginal) => ({
        ...(await importOriginal<typeof import("./request-origin.js")>()),
        getForwardedRequestOrigin: () => {
          throw invalidOrigin;
        },
      }));
      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app, {
        getSession: async () => ({ email: "person@example.test" }),
      });
      const sessionHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/session",
      )?.[1];

      await expect(
        sessionHandler(
          createMockEvent({ path: "/_agent-native/auth/session" }),
        ),
      ).rejects.toMatchObject({
        statusCode: 400,
        statusMessage: "Invalid forwarded request origin",
      });
    });

    it("returns a retryable status when session resolution is unavailable", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.AUTH_DISABLED;

      const getBetterAuth = vi.fn(async () => {
        throw new Error("session database unavailable");
      });
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth,
        getBetterAuthSync: () => undefined,
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({
          execute: vi.fn(async (query: any) => {
            const sql = typeof query === "string" ? query : query.sql;
            if (sql?.includes("SELECT email, created_at FROM sessions")) {
              throw new Error("legacy sessions unavailable");
            }
            return { rows: [] };
          }),
        }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));

      const { autoMountAuth, isSessionResolutionUnavailable } =
        await import("./auth.js");
      const app = createMockApp();
      await expect(autoMountAuth(app)).resolves.toBe(true);

      const sessionHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/session",
      )?.[1];
      expect(sessionHandler).toBeTypeOf("function");

      const event = createMockEvent({
        path: "/_agent-native/auth/session",
        headers: { cookie: "an_session=legacy-session-token" },
      });
      const result = await sessionHandler(event);

      expect(event.res.status).toBe(503);
      expect(result).toEqual({ error: "Session unavailable" });
      expect(isSessionResolutionUnavailable(event)).toBe(true);
    });

    it("reads the session again after a brief database cooldown instead of answering 503", async () => {
      // The hosted database refused logins for seconds at a time under our own
      // background-function load. A signed-in user got a 503 page for it. The db
      // layer reports how much of its reconnect cooldown is left, so the session
      // read waits that out once.
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.AUTH_DISABLED;

      const cooldown = Object.assign(
        new Error(
          "Database is refusing connection attempts; not attempting again for 40ms. Last failure: WebSocket ErrorEvent",
        ),
        { name: "DbConnectCooldownError" },
      );
      let reads = 0;
      const getSession = vi.fn(async () => {
        reads += 1;
        if (reads === 1) throw cooldown;
        return { user: { id: "u1", email: "cooldown@example.test" } };
      });
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => ({ api: { getSession } }),
        getBetterAuthSync: () => undefined,
      }));

      const { autoMountAuth, isSessionResolutionUnavailable } =
        await import("./auth.js");
      const app = createMockApp();
      await expect(autoMountAuth(app)).resolves.toBe(true);
      const sessionHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/session",
      )?.[1];
      const event = createMockEvent({
        path: "/_agent-native/auth/session",
        headers: { cookie: "an_session=refreshable" },
      });
      const result = await sessionHandler(event);

      expect(reads).toBe(2);
      expect(event.res.status).not.toBe(503);
      expect(isSessionResolutionUnavailable(event)).toBe(false);
      expect((result as { email?: string }).email).toBe(
        "cooldown@example.test",
      );
    });

    it("reads the legacy cookie session again after a transient Neon login failure instead of answering 503", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.AUTH_DISABLED;

      const neonLoginFailure = new Error(
        "server login has been failing, cached error: server conn crashed? (server_login_retry)",
      );
      let legacyReads = 0;
      const betterAuth = { api: { getSession: vi.fn(async () => null) } };
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: vi.fn(async () => betterAuth),
        getBetterAuthSync: () => betterAuth,
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({
          execute: vi.fn(async (query: string | { sql?: string }) => {
            const sql = typeof query === "string" ? query : query.sql;
            if (sql?.includes("SELECT email, created_at FROM sessions")) {
              legacyReads += 1;
              if (legacyReads === 1) throw neonLoginFailure;
              return {
                rows: [
                  { email: "legacy@example.test", created_at: Date.now() },
                ],
              };
            }
            return { rows: [] };
          }),
        }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));

      const { autoMountAuth, isSessionResolutionUnavailable } =
        await import("./auth.js");
      const app = createMockApp();
      await expect(autoMountAuth(app)).resolves.toBe(true);
      const sessionHandler = app.use.mock.calls.find(
        (call: unknown[]) => call[0] === "/_agent-native/auth/session",
      )?.[1];
      const event = createMockEvent({
        path: "/_agent-native/auth/session",
        headers: { cookie: "an_session=legacy-session-token" },
      });
      const result = await sessionHandler(event);

      expect(legacyReads).toBe(2);
      expect(event.res.status).not.toBe(503);
      expect(isSessionResolutionUnavailable(event)).toBe(false);
      expect((result as { email?: string }).email).toBe("legacy@example.test");
    });

    it("reads the active Better Auth session again after a transient Neon login failure when no legacy row exists", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.AUTH_DISABLED;

      const neonLoginFailure = new Error(
        "server login has been failing, cached error: server conn crashed? (server_login_retry)",
      );
      let activeReads = 0;
      const betterAuth = { api: { getSession: vi.fn(async () => null) } };
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: vi.fn(async () => betterAuth),
        getBetterAuthSync: () => betterAuth,
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({
          execute: vi.fn(async (query: string | { sql?: string }) => {
            const sql = typeof query === "string" ? query : query.sql;
            if (sql?.includes("SELECT u.email, s.expires_at")) {
              activeReads += 1;
              if (activeReads === 1) throw neonLoginFailure;
              const now = Date.now();
              return {
                rows: [
                  {
                    email: "active@example.test",
                    expires_at: new Date(now + 60_000).toISOString(),
                    created_at: new Date(now).toISOString(),
                    updated_at: new Date(now).toISOString(),
                  },
                ],
              };
            }
            return { rows: [] };
          }),
        }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));

      const { autoMountAuth, isSessionResolutionUnavailable } =
        await import("./auth.js");
      const app = createMockApp();
      await expect(autoMountAuth(app)).resolves.toBe(true);
      const sessionHandler = app.use.mock.calls.find(
        (call: unknown[]) => call[0] === "/_agent-native/auth/session",
      )?.[1];
      const event = createMockEvent({
        path: "/_agent-native/auth/session",
        headers: { cookie: "an_session=active-session-token" },
      });
      const result = await sessionHandler(event);

      expect(activeReads).toBe(2);
      expect(event.res.status).not.toBe(503);
      expect(isSessionResolutionUnavailable(event)).toBe(false);
      expect((result as { email?: string }).email).toBe("active@example.test");
    });

    it("reads the migration ledger again after a transient Neon login failure on a release-owned Node server", async () => {
      // A long-running production server verifies the release's ledger before
      // the first session read, so that read hits the same Neon login failure.
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AGENT_NATIVE_BUILD_PRODUCTION_SERVER", "true");
      vi.stubEnv("AGENT_NATIVE_RELEASE_MIGRATIONS", "1");
      for (const marker of [
        "NETLIFY",
        "NETLIFY_FUNCTION_NAME",
        "NETLIFY_LOCAL",
        "VERCEL",
        "VERCEL_FUNCTION_ID",
        "VERCEL_REGION",
        "AWS_LAMBDA_FUNCTION_NAME",
        "AWS_LAMBDA_FUNCTION_VERSION",
        "AWS_EXECUTION_ENV",
        "AWS_SAM_LOCAL",
        "LAMBDA_TASK_ROOT",
      ]) {
        vi.stubEnv(marker, "");
      }
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.AUTH_DISABLED;
      resetAppConfigForTests();

      const neonLoginFailure = new Error(
        "server login has been failing, cached error: server conn crashed? (server_login_retry)",
      );
      let ledgerReads = 0;
      const betterAuth = { api: { getSession: vi.fn(async () => null) } };
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: vi.fn(async () => betterAuth),
        getBetterAuthSync: () => betterAuth,
      }));
      // One executor, like the real client: the ledger snapshot is memoized per executor.
      const dbExec = {
        execute: vi.fn(async (query: string | { sql?: string }) => {
          const sql = typeof query === "string" ? query : query.sql;
          if (
            sql?.includes("SELECT store_id, name FROM _an_store_migrations")
          ) {
            ledgerReads += 1;
            if (ledgerReads === 1) throw neonLoginFailure;
            return {
              rows: [
                { store_id: "auth_sessions", name: "baseline" },
                { store_id: "auth_sessions", name: "widen-bigint" },
              ],
            };
          }
          if (sql?.includes("SELECT email, created_at FROM sessions")) {
            return {
              rows: [{ email: "ledger@example.test", created_at: Date.now() }],
            };
          }
          return { rows: [] };
        }),
      };
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => dbExec,
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));

      const { autoMountAuth, isSessionResolutionUnavailable } =
        await import("./auth.js");
      const app = createMockApp();
      await expect(autoMountAuth(app)).resolves.toBe(true);
      const sessionHandler = app.use.mock.calls.find(
        (call: unknown[]) => call[0] === "/_agent-native/auth/session",
      )?.[1];
      const event = createMockEvent({
        path: "/_agent-native/auth/session",
        headers: { cookie: "an_session=ledger-session-token" },
      });
      const result = await sessionHandler(event);

      expect(ledgerReads).toBe(2);
      expect(event.res.status).not.toBe(503);
      expect(isSessionResolutionUnavailable(event)).toBe(false);
      expect((result as { email?: string }).email).toBe("ledger@example.test");
    });

    it("does not wait on a database failure that a retry cannot fix", async () => {
      const { sessionReadRetryDelayMs } = await import("./auth.js");
      // A cooldown longer than the budget, or an unrelated error, must fail fast:
      // a slow page is not better than a fast one for a broken database.
      expect(
        sessionReadRetryDelayMs(
          new Error(
            "Database is refusing connection attempts; not attempting again for 9000ms. Last failure: x",
          ),
        ),
      ).toBeNull();
      expect(
        sessionReadRetryDelayMs(new Error("relation does not exist")),
      ).toBeNull();
      expect(
        sessionReadRetryDelayMs(
          new Error(
            "DB connect timed out after 8000ms (connection terminated)",
          ),
        ),
      ).toBe(250);
      expect(
        sessionReadRetryDelayMs(
          new Error(
            'NeonDbError: Server error (HTTP status 500): {"message":"server login has been failing, cached error: partial pkt in login phase (server_login_retry)","neon:retryable":true}',
          ),
        ),
      ).toBe(250);
    });

    it("answers an action 503 and reports the real cause once when no session could be resolved", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.AUTH_DISABLED;

      const sessionLookupFailure = new Error("session database unavailable");
      const captureError = vi.fn(() => "capture-1");
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      vi.doMock("./capture-error.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        captureError,
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: vi.fn(async () => {
          throw sessionLookupFailure;
        }),
        getBetterAuthSync: () => undefined,
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({
          execute: vi.fn(async (query: any) => {
            const sql = typeof query === "string" ? query : query.sql;
            if (sql?.includes("SELECT email, created_at FROM sessions")) {
              throw new Error("legacy sessions unavailable");
            }
            return { rows: [] };
          }),
        }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await expect(autoMountAuth(app)).resolves.toBe(true);
      const sessionHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/session",
      )?.[1];

      const event = createMockEvent({
        path: "/_agent-native/auth/session",
        headers: { cookie: "an_session=legacy-session-token" },
      });
      await sessionHandler(event);

      // The same request, resolved for an action: a typed retryable 503, never
      // the 401 a signed-out visitor gets.
      const { resolveAgentRunOwnerContext } =
        await import("./agent-run-context.js");
      await expect(resolveAgentRunOwnerContext(event)).rejects.toMatchObject({
        statusCode: 503,
        errorCode: "session_unavailable",
      });

      expect(captureError).toHaveBeenCalledTimes(1);
      expect(captureError).toHaveBeenCalledWith(
        sessionLookupFailure,
        expect.objectContaining({
          route: "auth.session-resolution",
          tags: { auth: "session-resolution", source: "better-auth" },
        }),
      );
      consoleError.mockRestore();
    });

    it.each(["token", "error"] as const)(
      "redeems a durable %s from another instance despite a cached challenge",
      async (completion) => {
        vi.stubEnv("NODE_ENV", "production");
        delete process.env.ACCESS_TOKEN;
        delete process.env.ACCESS_TOKENS;
        const flowId = "qa-test-cross-instance";
        const verifier = "qa-test-cross-instance-verifier-123456789";
        const sessions = new Map<string, string>();
        const execute = vi.fn(
          async (query: string | { sql: string; args?: unknown[] }) => {
            const sql = typeof query === "string" ? query : query.sql;
            const args = typeof query === "string" ? [] : (query.args ?? []);
            const ledger = storeLedgerResult(sql);
            if (ledger) return ledger;
            const key = String(args[0]);
            if (sql.includes("INSERT INTO sessions")) {
              sessions.set(key, String(args[1]));
              return { rows: [] };
            }
            const email = sessions.get(key);
            if (sql.includes("SELECT email FROM sessions")) {
              return { rows: email ? [{ email }] : [] };
            }
            if (
              sql.includes("DELETE FROM sessions") &&
              email &&
              args[2] === email
            ) {
              sessions.delete(key);
              return { rows: [{ email }] };
            }
            return { rows: [] };
          },
        );
        vi.doMock("../db/client.js", () => ({
          getEnclosingTransactionDbExec: () => undefined,
          getDbExec: () => ({ execute }),
          isLocalDatabase: () => false,
          retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        }));
        vi.doMock("./better-auth-instance.js", () => ({
          getBetterAuth: vi.fn(async () => ({
            handler: vi.fn(async () => new Response("{}")),
            api: { getSession: vi.fn(async () => null) },
          })),
          getBetterAuthSync: vi.fn(() => undefined),
        }));
        const instanceA = await import("./auth.js");
        const appA = createMockApp();
        await instanceA.autoMountAuth(appA);
        const verifierHash = await instanceA.registerDesktopExchange(
          flowId,
          verifier,
        );
        const poll = appA.use.mock.calls.find(
          (call: unknown[]) =>
            call[0] === "/_agent-native/auth/desktop-exchange",
        )?.[1];
        const event = (value = verifier) =>
          createMockEvent({
            path: "/_agent-native/auth/desktop-exchange",
            query: { flow_id: flowId },
            headers: { "x-agent-native-desktop-verifier": value },
          });
        await expect(poll(event())).resolves.toEqual({
          pending: true,
          flow: flowId.slice(-10),
        });

        // Separate module state models the callback landing on another worker.
        vi.resetModules();
        const instanceB = await import("./auth.js");
        expect(instanceB.registerDesktopExchange).not.toBe(
          instanceA.registerDesktopExchange,
        );
        if (completion === "token") {
          await instanceB.setDesktopExchange(
            flowId,
            "qa-test-session",
            "qa-test@example.test",
            verifierHash,
          );
          const appB = createMockApp();
          await instanceB.autoMountAuth(appB);
          const pollB = appB.use.mock.calls.find(
            (call: unknown[]) =>
              call[0] === "/_agent-native/auth/desktop-exchange",
          )?.[1];
          await expect(
            pollB(event("qa-test-wrong-verifier-123456789012345")),
          ).resolves.toEqual({ error: "Invalid desktop exchange verifier." });
          expect(sessions.has(`dex:${flowId}`)).toBe(true);
        } else {
          instanceB.setDesktopExchangeError(flowId, {
            message: "QA test denied",
            code: "qa_test_denied",
          });
          await vi.waitFor(() => {
            expect(
              sessions.get(`dex:${flowId}`)?.startsWith("__error__::"),
            ).toBe(true);
          });
        }
        await expect(
          poll(event("qa-test-wrong-verifier-123456789012345")),
        ).resolves.toEqual({ error: "Invalid desktop exchange verifier." });
        expect(sessions.has(`dex:${flowId}`)).toBe(true);
        const [first, second] = await Promise.all([
          poll(event()),
          poll(event()),
        ]);
        const numericExpiry = expect.any(Number);
        const expectedCompletion =
          completion === "token"
            ? {
                token: "qa-test-session",
                email: "qa-test@example.test",
                expiresAt: numericExpiry,
              }
            : {
                error: "QA test denied",
                message: "QA test denied",
                code: "qa_test_denied",
              };
        expect([first, second]).toContainEqual(expectedCompletion);
        expect([first, second]).toContainEqual({
          pending: true,
          flow: flowId.slice(-10),
        });
        expect(sessions.has(`dex:${flowId}`)).toBe(false);
        await expect(poll(event())).resolves.toEqual({
          pending: true,
          flow: flowId.slice(-10),
        });
      },
    );

    it("desktop exchange establishes the session cookie when redeeming a token", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const verifier = "desktop-exchange-verifier-123456789012345";
      const verifierHash = crypto
        .createHash("sha256")
        .update(verifier)
        .digest("base64url");
      const storedExchange =
        `__magic-link-exchange__::${verifierHash}::` +
        "session-token-abc::user@gmail.com";
      const mockExecute = vi.fn().mockImplementation(({ sql, args }: any) => {
        if (
          typeof sql === "string" &&
          (sql.includes("DELETE FROM sessions") ||
            sql.includes("SELECT email FROM sessions")) &&
          args?.[0] === "dex:flow-1"
        ) {
          return { rows: [{ email: storedExchange }] };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => false,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth, SESSION_HINT_COOKIE } = await import("./auth.js");
      const app = createMockApp();
      const sessionMaxAge = 7 * 24 * 60 * 60;
      await autoMountAuth(app, { maxAge: sessionMaxAge });

      const exchangeHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/desktop-exchange",
      )?.[1];
      expect(exchangeHandler).toBeTypeOf("function");

      await expect(
        exchangeHandler(
          createMockEvent({
            path: "/_agent-native/auth/desktop-exchange",
            query: { flow_id: "flow-1", verifier },
          }),
        ),
      ).resolves.toEqual({
        error: "Desktop exchange verifier must use a request header.",
      });

      const event = createMockEvent({
        path: "/_agent-native/auth/desktop-exchange",
        query: { flow_id: "flow-1" },
        headers: { "x-agent-native-desktop-verifier": verifier },
      });
      const now = Date.UTC(2026, 0, 15, 12);
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(now);
      try {
        await expect(exchangeHandler(event)).resolves.toEqual({
          token: "session-token-abc",
          email: "user@gmail.com",
          expiresAt: now + sessionMaxAge * 1000,
        });
      } finally {
        vi.useRealTimers();
      }
      expect(event.res.headers.get("set-cookie")).toContain(
        "session-token-abc",
      );
      expect(event.res.headers.get("set-cookie")).toContain(
        `${SESSION_HINT_COOKIE}=1`,
      );
    });

    it("does not publish a token before durable persistence completes", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const verifier = "desktop-persist-verifier-123456789012345";
      const verifierHash = crypto
        .createHash("sha256")
        .update(verifier)
        .digest("base64url");
      const flowId = "flow-persist-before-publish";
      const storedExchange =
        `__magic-link-exchange__::${verifierHash}::` +
        "session-token-persisted::user@gmail.com";
      const sessions = new Map<string, string>();
      let resolveInsert!: () => void;
      const insertComplete = new Promise<void>((resolve) => {
        resolveInsert = resolve;
      });
      let insertStarted!: () => void;
      const insertObserved = new Promise<void>((resolve) => {
        insertStarted = resolve;
      });
      const mockExecute = vi.fn(
        async ({ sql, args }: { sql?: string; args?: unknown[] } = {}) => {
          const statement = typeof sql === "string" ? sql : "";
          const token = args?.[0] as string | undefined;
          if (statement.includes("INSERT") && token) {
            insertStarted();
            await insertComplete;
            sessions.set(token, String(args?.[1]));
            return { rows: [] };
          }
          if (statement.includes("SELECT email FROM sessions") && token) {
            const email = sessions.get(token);
            return email ? { rows: [{ email }] } : { rows: [] };
          }
          if (statement.includes("DELETE FROM sessions") && token) {
            const email = sessions.get(token);
            if (!email || (args?.[2] && args[2] !== email)) {
              return { rows: [] };
            }
            sessions.delete(token);
            return { rows: [{ email }] };
          }
          return { rows: [] };
        },
      );
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => false,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth, setDesktopExchange } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      const exchangeHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/desktop-exchange",
      )?.[1];
      const setPromise = setDesktopExchange(
        flowId,
        "session-token-persisted",
        "user@gmail.com",
        verifierHash,
      );
      await insertObserved;

      await expect(
        exchangeHandler(
          createMockEvent({
            path: "/_agent-native/auth/desktop-exchange",
            query: { flow_id: flowId },
            headers: { "x-agent-native-desktop-verifier": verifier },
          }),
        ),
      ).resolves.toEqual({ pending: true, flow: flowId.slice(-10) });

      resolveInsert();
      await setPromise;
      await expect(
        exchangeHandler(
          createMockEvent({
            path: "/_agent-native/auth/desktop-exchange",
            query: { flow_id: flowId },
            headers: { "x-agent-native-desktop-verifier": verifier },
          }),
        ),
      ).resolves.toEqual({
        token: "session-token-persisted",
        email: "user@gmail.com",
        expiresAt: expect.any(Number),
      });
      await expect(
        exchangeHandler(
          createMockEvent({
            path: "/_agent-native/auth/desktop-exchange",
            query: { flow_id: flowId },
            headers: { "x-agent-native-desktop-verifier": verifier },
          }),
        ),
      ).resolves.toEqual({ pending: true, flow: flowId.slice(-10) });
      expect(sessions.has(`dex:${flowId}`)).toBe(false);
    });

    it("allows only one concurrent poller to claim a durable exchange", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const verifier = "desktop-concurrent-verifier-123456789012";
      const verifierHash = crypto
        .createHash("sha256")
        .update(verifier)
        .digest("base64url");
      const flowId = "flow-concurrent-claim";
      const storedExchange =
        `__magic-link-exchange__::${verifierHash}::` +
        "session-token-concurrent::user@gmail.com";
      let stored = true;
      const mockExecute = vi.fn(
        async ({ sql }: { sql?: string; args?: unknown[] } = {}) => {
          const statement = typeof sql === "string" ? sql : "";
          if (statement.includes("SELECT email FROM sessions")) {
            return stored
              ? { rows: [{ email: storedExchange }] }
              : { rows: [] };
          }
          if (statement.includes("DELETE FROM sessions")) {
            if (!stored) return { rows: [] };
            stored = false;
            return { rows: [{ email: storedExchange }] };
          }
          return { rows: [] };
        },
      );
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => false,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      const exchangeHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/desktop-exchange",
      )?.[1];
      const makeEvent = () =>
        createMockEvent({
          path: "/_agent-native/auth/desktop-exchange",
          query: { flow_id: flowId },
          headers: { "x-agent-native-desktop-verifier": verifier },
        });

      const results = await Promise.all([
        exchangeHandler(makeEvent()),
        exchangeHandler(makeEvent()),
      ]);
      expect(results).toHaveLength(2);
      const tokenResults = results.filter(
        (result: unknown) =>
          typeof result === "object" && result !== null && "token" in result,
      );
      expect(tokenResults).toHaveLength(1);
      expect(tokenResults[0]).toEqual({
        token: "session-token-concurrent",
        email: "user@gmail.com",
        expiresAt: expect.any(Number),
      });
      expect(
        results.filter(
          (result: unknown) =>
            JSON.stringify(result) ===
            JSON.stringify({ pending: true, flow: flowId.slice(-10) }),
        ),
      ).toHaveLength(1);
    });

    it("retains malformed durable exchange rows for diagnosis", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const flowId = "flow-malformed-payload";
      const malformed = "__magic-link-exchange__::not-a-valid-payload";
      const mockExecute = vi.fn(async ({ sql }: { sql?: string } = {}) => {
        const statement = typeof sql === "string" ? sql : "";
        if (statement.includes("SELECT email FROM sessions")) {
          return { rows: [{ email: malformed }] };
        }
        if (statement.includes("DELETE FROM sessions")) {
          throw new Error("malformed payload must not be deleted");
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => false,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      const exchangeHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/desktop-exchange",
      )?.[1];
      const event = createMockEvent({
        path: "/_agent-native/auth/desktop-exchange",
        query: { flow_id: flowId },
      });

      await expect(exchangeHandler(event)).resolves.toEqual({
        error: "Desktop exchange storage is invalid.",
        code: "exchange_storage_invalid",
      });
      expect(event.res.status).toBe(500);
      expect(mockExecute).not.toHaveBeenCalledWith(
        expect.objectContaining({
          sql: expect.stringContaining("DELETE FROM sessions"),
        }),
      );
      await expect(
        exchangeHandler(
          createMockEvent({
            path: "/_agent-native/auth/desktop-exchange",
            query: { flow_id: flowId },
          }),
        ),
      ).resolves.toMatchObject({
        code: "exchange_storage_invalid",
      });
    });

    it("desktop exchange can deliver OAuth errors to the app surface", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => false,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth, setDesktopExchangeError } =
        await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      setDesktopExchangeError("flow-error", {
        message: "Sign out and try again.",
        code: "account_owner_mismatch",
        accountId: "steve@builder.io",
        attemptedOwner: "other@example.com",
      });

      const exchangeHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/desktop-exchange",
      )?.[1];
      const result = await exchangeHandler(
        createMockEvent({
          path: "/_agent-native/auth/desktop-exchange",
          query: { flow_id: "flow-error" },
        }),
      );

      expect(result).toEqual({
        error: "Sign out and try again.",
        message: "Sign out and try again.",
        code: "account_owner_mismatch",
        accountId: "steve@builder.io",
        attemptedOwner: "other@example.com",
      });
    });

    it("surfaces Google callback failures through desktop exchange polling", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      vi.stubEnv("BETTER_AUTH_SECRET", "state-secret");
      vi.stubEnv("APP_URL", "https://agent-workspace.builder.io");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => false,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const { encodeOAuthState } = await import("./google-oauth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const callbackHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/google/callback",
      )?.[1];
      const exchangeHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/desktop-exchange",
      )?.[1];
      expect(callbackHandler).toBeTypeOf("function");
      expect(exchangeHandler).toBeTypeOf("function");

      const state = encodeOAuthState({
        redirectUri:
          "https://agent-workspace.builder.io/_agent-native/google/callback",
        desktop: true,
        flowId: "flow-denied",
      });
      const response = await callbackHandler(
        createMockEvent({
          path: "/_agent-native/google/callback",
          query: {
            state,
            error: "access_denied",
            error_description: "The user denied access",
          },
          headers: {
            host: "agent-workspace.builder.io",
            "x-forwarded-proto": "https",
          },
        }),
      );
      expect(response).toBeInstanceOf(Response);
      const desktopBody = await (response as Response).text();
      expect(desktopBody).toContain(
        "Google sign-in was cancelled. Try again when you&#39;re ready.",
      );
      // Native flows keep the plain status page: no browser recovery copy,
      // no prominent restart button, and no URL clearing (#11142).
      expect(desktopBody).toContain("Back to login");
      expect(desktopBody).not.toContain("Back to sign in");
      expect(desktopBody).not.toContain("Sign-in needs to restart");
      expect(desktopBody).not.toContain("history.replaceState");

      const result = await exchangeHandler(
        createMockEvent({
          path: "/_agent-native/auth/desktop-exchange",
          query: { flow_id: "flow-denied" },
        }),
      );

      expect(result).toMatchObject({
        error: "Google sign-in was cancelled. Try again when you're ready.",
        message: "Google sign-in was cancelled. Try again when you're ready.",
        code: "access_denied",
      });
    });

    it("sends a cancelled browser sign-in back to the app's sign-in page, not the root (QA AUTH-04)", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      vi.stubEnv("BETTER_AUTH_SECRET", "state-secret");
      vi.stubEnv("APP_BASE_PATH", "/mail-app");
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response(null, { status: 200 })),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signInMagicLink: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const { encodeOAuthState } = await import("./google-oauth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const callbackHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/google/callback",
      )?.[1];
      const state = encodeOAuthState({
        redirectUri:
          "https://labs.agent-native.com/_agent-native/google/callback",
        returnUrl: "/mail-app/home?split=important",
      });
      const response = await callbackHandler(
        createMockEvent({
          path: "/_agent-native/google/callback",
          query: { state, error: "access_denied" },
          headers: {
            host: "labs.agent-native.com",
            "x-forwarded-proto": "https",
          },
        }),
      );
      const body = await (response as Response).text();
      // The reason stays visible, and the link returns to THIS app's sign-in
      // page with the continuation -- "/" landed on /dispatch/chat and dropped
      // both the app and the ?c= continuation.
      expect(body).toContain("Google sign-in was cancelled");
      const href = /href="([^"]*sign-in[^"]*)"/.exec(body)?.[1];
      expect(href).toBeDefined();
      expect(href).toContain("/mail-app/sign-in");
      expect(href).toContain("c=");
      expect(href).not.toBe("/");
      // Recovery copy: a browser sign-in that cannot finish must restart
      // from the app, the action is a prominent button, and the callback
      // query (code and state) is cleared from the visible URL.
      expect(body).toContain(
        "Sign-in needs to restart from this app. Go back to sign in and try again.",
      );
      expect(body).toContain("Back to sign in");
      expect(body).toContain("display:inline-block;padding:10px 22px");
      expect(body).toContain("history.replaceState");
      expect(body).toContain("window.location.pathname");
    });

    it("offers a restart from the app sign-in page when Google returns without a usable state (#11142)", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      vi.stubEnv("BETTER_AUTH_SECRET", "state-secret");
      vi.stubEnv("APP_BASE_PATH", "/slides");
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response(null, { status: 200 })),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signInMagicLink: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const callbackHandler = app.use.mock.calls.find(
        (call: unknown[]) => call[0] === "/_agent-native/google/callback",
      )?.[1];
      // Dummy data only: a return from a flow started outside this app
      // arrives with a code but no state this app minted.
      const response = await callbackHandler(
        createMockEvent({
          path: "/_agent-native/google/callback",
          query: { code: "dummy-auth-code", scope: "email profile openid" },
          headers: {
            host: "slides.example.test",
            "x-forwarded-proto": "https",
          },
        }),
      );
      const body = await (response as Response).text();
      expect(body).toContain(
        "We couldn&#39;t start Google sign-in. Please try again.",
      );
      expect(body).toContain(
        "Sign-in needs to restart from this app. Go back to sign in and try again.",
      );
      const href = /href="([^"]*sign-in[^"]*)"/.exec(body)?.[1];
      expect(href).toBeDefined();
      expect(href).toContain("/slides/sign-in");
      expect(href).not.toBe("/");
      expect(body).toContain("Back to sign in");
      expect(body).not.toContain("Back to login");
      expect(body).toContain("history.replaceState");
    });

    it("completes a valid app-initiated browser sign-in with dummy provider data (#11142)", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      vi.stubEnv("BETTER_AUTH_SECRET", "state-secret");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const sessions = new Map<string, string>();
      const execute = vi.fn(
        async (query: string | { sql: string; args?: unknown[] }) => {
          const sql = typeof query === "string" ? query : query.sql;
          const args = typeof query === "string" ? [] : (query.args ?? []);
          const ledger = storeLedgerResult(sql);
          if (ledger) return ledger;
          const key = String(args[0]);
          if (sql.includes("INSERT INTO sessions"))
            sessions.set(key, String(args[1]));
          const email = sessions.get(key);
          if (sql.includes("SELECT email FROM sessions")) {
            return { rows: email ? [{ email }] : [] };
          }
          return { rows: [] };
        },
      );
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
        ensureGoogleAuthIdentity: vi.fn(async () => false),
        getAuthSecret: vi.fn(() => "qa-fixture-signing-secret"),
      }));
      const providerFetch = vi
        .fn()
        .mockResolvedValueOnce(
          Response.json({ access_token: "qa-fixture-token" }),
        )
        .mockResolvedValueOnce(
          Response.json({
            id: "qa-fixture-account",
            email: "browser-google-qa@example.test",
            verified_email: true,
          }),
        );
      vi.stubGlobal("fetch", providerFetch);

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      const authUrlHandler = app.use.mock.calls.find(
        (call: unknown[]) => call[0] === "/_agent-native/google/auth-url",
      )?.[1];
      const callbackHandler = app.use.mock.calls.find(
        (call: unknown[]) => call[0] === "/_agent-native/google/callback",
      )?.[1];

      const authStart = await authUrlHandler(
        createMockEvent({
          path: "/_agent-native/google/auth-url",
          query: { return: "/home" },
        }),
      );
      const consentUrl = new URL(authStart.url);
      const stateValue = consentUrl.searchParams.get("state");
      expect(stateValue).toBeTypeOf("string");

      const response = await callbackHandler(
        createMockEvent({
          path: "/_agent-native/google/callback",
          query: { code: "dummy-auth-code", state: stateValue as string },
        }),
      );
      expect(response.status).toBe(302);
      const location = response.headers.get("location") ?? "";
      expect(location.startsWith("/home")).toBe(true);
      expect(location).not.toContain("dummy-auth-code");
      expect(location).not.toContain("state=");
      expect(providerFetch).toHaveBeenCalledTimes(2);
      expect(String(providerFetch.mock.calls[0][1].body)).toContain(
        "dummy-auth-code",
      );
    });

    it("surfaces a stale or consumed sign-in link with a specific message", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
      vi.stubEnv("BETTER_AUTH_SECRET", "state-secret");
      vi.stubEnv("APP_URL", "https://agent-workspace.builder.io");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => false,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const { encodeOAuthState } = await import("./google-oauth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const callbackHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/google/callback",
      )?.[1];
      expect(callbackHandler).toBeTypeOf("function");

      const validState = encodeOAuthState({
        redirectUri:
          "https://agent-workspace.builder.io/_agent-native/google/callback",
        desktop: true,
        flowId: "flow-stale",
      });
      // Tamper the signature to simulate a stale or consumed link.
      const staleState = validState.slice(0, -4) + "abcd";

      const response = await callbackHandler(
        createMockEvent({
          path: "/_agent-native/google/callback",
          query: { state: staleState, code: "auth-code" },
          headers: {
            host: "agent-workspace.builder.io",
            "x-forwarded-proto": "https",
          },
        }),
      );
      expect(response).toBeInstanceOf(Response);
      await expect((response as Response).text()).resolves.toContain(
        "This sign-in link is invalid or has expired. Start the sign-in process again.",
      );
    });

    it("preserves APP_BASE_PATH and the public prefix for Better Auth", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("APP_BASE_PATH", "/docs");
      vi.stubEnv(
        "AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX",
        "/_platform",
      );
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      let forwardedPath = "";
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: async (request: Request) => {
            forwardedPath = new URL(request.url).pathname;
            return new Response(JSON.stringify({ ok: true }), {
              headers: { "content-type": "application/json" },
            });
          },
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      expect(baHandler).toBeTypeOf("function");

      const fullPath = "/docs/_agent-native/auth/ba/sign-in/email";
      const request = new Request(`https://localhost${fullPath}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      const event = {
        req: request,
        url: new URL("http://localhost/sign-in/email"),
        res: { headers: new Headers(), status: 200 },
        node: {
          req: { headers: {}, url: fullPath, method: "POST" },
          res: {
            setHeader: vi.fn(),
            getHeader: vi.fn(),
            appendHeader: vi.fn(),
          },
        },
        headers: request.headers,
        context: {
          _mountedPathname: "/_agent-native/auth/ba/sign-in/email",
          _frameworkPublicPathname: "/docs/_platform/auth/ba/sign-in/email",
          _mountPrefix: "/_agent-native/auth/ba",
        },
        path: "/sign-in/email",
      };

      await baHandler(event);

      expect(forwardedPath).toBe("/docs/_platform/auth/ba/sign-in/email");
      expect(event.res.headers.get("set-cookie")).toContain(
        "agent-native-first-run=1",
      );
    });

    it("clears the session hint on direct Better Auth sign-out", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(
            async () => new Response(JSON.stringify({ ok: true })),
          ),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth, SESSION_HINT_COOKIE } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      const response = await baHandler(
        createJsonPostEvent(
          "/_agent-native/auth/ba/sign-out",
          {},
          { cookie: `${SESSION_HINT_COOKIE}=1` },
          "https://localhost",
        ),
      );

      expect(response).toBeInstanceOf(Response);
      expect(response.headers.get("set-cookie")).toContain(
        `${SESSION_HINT_COOKIE}=; Max-Age=0; Path=/; Secure; Partitioned; SameSite=None`,
      );
    });

    it("carries browser signup attribution through the direct Better Auth handler", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      let observedSignupAttribution: unknown;
      const { getRequestContext } = await import("./request-context.js");
      const { signupAttributionContextFromHeaders } =
        await import("./attribution.js");
      let observedHeaderAttribution: unknown;
      const betterAuthHandler = vi.fn(async (request: Request) => {
        observedSignupAttribution = getRequestContext()?.signupAttribution;
        observedHeaderAttribution = signupAttributionContextFromHeaders(
          request.headers,
        );
        if (new URL(request.url).pathname.endsWith("/sign-out")) {
          await request.body?.cancel();
        } else {
          await request.json();
        }
        return new Response(JSON.stringify({ ok: true }), {
          headers: { "content-type": "application/json" },
        });
      });
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: betterAuthHandler,
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      expect(baHandler).toBeTypeOf("function");

      const firstTouch = encodeURIComponent(
        JSON.stringify({
          ref: "clip_share",
          via: "owner_42",
          landing_path: "/share/clip-1",
          utm_campaign: "launch",
        }),
      );
      const response = await baHandler(
        createJsonPostEvent(
          "/_agent-native/auth/ba/sign-up/email",
          { email: "new@example.com", password: "secret-password" },
          { cookie: `an_aid=anon_signup_1; an_ft=${firstTouch}` },
        ),
      );

      expect(response).toBeInstanceOf(Response);
      expect((response as Response).status).toBe(200);
      expect(observedSignupAttribution).toEqual({
        attribution: {
          referral_source: "clip_share",
          referrer_user: "owner_42",
          referral_campaign: "launch",
          utm_campaign: "launch",
          first_touch_path: "/share/clip-1",
        },
        anonymousId: "anon_signup_1",
      });
      expect(observedHeaderAttribution).toEqual(observedSignupAttribution);
      expect(getRequestContext()).toBeUndefined();

      let bodySourceCancelled = false;
      const signOutUrl = "http://localhost/_agent-native/auth/ba/sign-out";
      const signOutRequest = new Request(signOutUrl, {
        method: "POST",
        headers: {
          cookie: "an_aid=anon_signup_1",
          "content-type": "application/octet-stream",
        },
        body: new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode("streamed"));
          },
          cancel() {
            bodySourceCancelled = true;
          },
        }),
        duplex: "half",
      } as RequestInit & { duplex: "half" });
      const signOutEvent = createMockEvent({
        path: "/_agent-native/auth/ba/sign-out",
        headers: Object.fromEntries(signOutRequest.headers.entries()),
      });
      signOutEvent.req = signOutRequest;
      signOutEvent.url = new URL(signOutUrl);
      signOutEvent.headers = signOutRequest.headers;
      signOutEvent.node.req.method = "POST";

      await baHandler(signOutEvent);
      await vi.waitFor(() => expect(bodySourceCancelled).toBe(true));
    });

    it("upgrades Better Auth's signup Set-Cookie to SameSite=None/Secure/Partitioned behind a forwarded https proxy", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.APP_URL;
      delete process.env.BETTER_AUTH_URL;

      const plainCookieHandler = vi.fn(async () => {
        const headers = new Headers({ "content-type": "application/json" });
        headers.append(
          "set-cookie",
          "an.session_token=plain-session-token; Path=/; HttpOnly; SameSite=Lax",
        );
        return new Response(JSON.stringify({ ok: true }), { headers });
      });
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: plainCookieHandler,
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      expect(baHandler).toBeTypeOf("function");

      const response = (await baHandler(
        createJsonPostEvent(
          "/_agent-native/auth/ba/sign-up/email",
          { email: "new@example.com", password: "secret-password" },
          { "x-forwarded-proto": "https" },
          "http://cloud-branch.example.com",
        ),
      )) as Response;

      expect(response.status).toBe(200);
      const setCookie = response.headers.getSetCookie().join("\n");
      expect(setCookie).toContain("an.session_token=plain-session-token");
      expect(setCookie).toContain("SameSite=None");
      expect(setCookie).toContain("Secure");
      expect(setCookie).toContain("Partitioned");
      expect(setCookie).not.toContain("SameSite=Lax");
    });

    it("deletes both partitions of a Better Auth cookie behind a forwarded https proxy", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.APP_URL;
      delete process.env.BETTER_AUTH_URL;

      const deletingHandler = vi.fn(async () => {
        const headers = new Headers({ "content-type": "application/json" });
        headers.append(
          "set-cookie",
          "an.session_data=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax",
        );
        return new Response(JSON.stringify({ ok: true }), { headers });
      });
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: deletingHandler,
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      const response = (await baHandler(
        createJsonPostEvent(
          "/_agent-native/auth/ba/update-user",
          {},
          { "x-forwarded-proto": "https" },
          "http://cloud-branch.example.com",
        ),
      )) as Response;

      const deletes = response.headers
        .getSetCookie()
        .filter((cookie) => cookie.startsWith("an.session_data=;"));
      expect(deletes).toHaveLength(2);
      expect(deletes.some((cookie) => /Partitioned/.test(cookie))).toBe(true);
      expect(deletes.some((cookie) => !/Partitioned/.test(cookie))).toBe(true);
    });

    it("keeps Better Auth's signup Set-Cookie as SameSite=Lax on plain-HTTP localhost dev", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.APP_URL;
      delete process.env.BETTER_AUTH_URL;

      const plainCookieHandler = vi.fn(async () => {
        const headers = new Headers({ "content-type": "application/json" });
        headers.append(
          "set-cookie",
          "an.session_token=plain-session-token; Path=/; HttpOnly; SameSite=Lax",
        );
        return new Response(JSON.stringify({ ok: true }), { headers });
      });
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: plainCookieHandler,
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      expect(baHandler).toBeTypeOf("function");

      const response = (await baHandler(
        createJsonPostEvent("/_agent-native/auth/ba/sign-up/email", {
          email: "new@example.com",
          password: "secret-password",
        }),
      )) as Response;

      expect(response.status).toBe(200);
      const setCookie = response.headers.getSetCookie().join("\n");
      expect(setCookie).toContain("an.session_token=plain-session-token");
      expect(setCookie).toContain("SameSite=Lax");
      expect(setCookie).not.toContain("SameSite=None");
      expect(setCookie).not.toContain("Partitioned");
    });

    it("sanitizes raw Better Auth JSON errors on direct auth routes", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(
            async () =>
              new Response(
                JSON.stringify({
                  message:
                    'Failed query: select "id", "name" from "user" where "user"."email" = $1',
                }),
                {
                  status: 500,
                  headers: { "content-type": "application/json" },
                },
              ),
          ),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      expect(baHandler).toBeTypeOf("function");

      const response = await baHandler(
        createJsonPostEvent("/_agent-native/auth/ba/sign-up/email", {
          email: "user@example.com",
          password: "secret-password",
        }),
      );

      expect(response).toBeInstanceOf(Response);
      expect((response as Response).status).toBe(500);
      const body = await (response as Response).json();
      expect(body).toEqual({
        error: "We couldn't create your account right now. Please try again.",
        message: "We couldn't create your account right now. Please try again.",
      });
      expect(JSON.stringify(body)).not.toContain("Failed query");
      expect(JSON.stringify(body)).not.toContain('select "id"');
    });

    it("reports unexpected Better Auth errors and localizes expected signup refusals without reporting them", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const handler = vi.fn(async () =>
        Response.json(
          { code: "INVALID_ORIGIN", message: "Invalid origin" },
          { status: 403 },
        ),
      );
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler,
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      const captureAuthError = vi.fn();
      vi.doMock("./sentry.js", () => ({ captureAuthError }));
      const consoleErrorSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      expect(baHandler).toBeTypeOf("function");

      const response = await baHandler(
        createJsonPostEvent("/_agent-native/auth/ba/sign-up/email", {
          email: "user@example.com",
          password: "secret-password",
        }),
      );

      expect(response).toBeInstanceOf(Response);
      expect((response as Response).status).toBe(403);
      const body = await (response as Response).json();
      expect(body).toEqual({
        error: "We couldn't create your account right now. Please try again.",
        message: "We couldn't create your account right now. Please try again.",
      });

      const logCall = consoleErrorSpy.mock.calls.find(
        ([label]) => label === "[agent-native][auth] better-auth error",
      );
      expect(logCall).toBeDefined();
      expect(logCall?.[1]).toEqual(
        expect.objectContaining({
          status: 403,
          code: "INVALID_ORIGIN",
          message: "Invalid origin",
          path: "/_agent-native/auth/ba/sign-up/email",
          method: "POST",
        }),
      );

      expect(captureAuthError).toHaveBeenCalledTimes(1);
      const [reportedError, reportedContext] = captureAuthError.mock.calls[0]!;
      expect(reportedError).toBeInstanceOf(Error);
      expect((reportedError as Error).message).toContain("INVALID_ORIGIN");
      expect(reportedContext).toEqual(
        expect.objectContaining({ route: "better-auth" }),
      );

      handler.mockResolvedValueOnce(
        Response.json(
          { message: "SIGNUP_VERIFIED_EMAIL_REQUIRED" },
          { status: 403 },
        ),
      );
      consoleErrorSpy.mockClear();
      const refused = await baHandler(
        createJsonPostEvent(
          "/_agent-native/auth/ba/sign-up/email",
          { email: "new@example.com", password: "test-password" },
          { "accept-language": "fr-FR" },
        ),
      );
      const guidance =
        "Cet espace de travail nécessite une adresse e-mail vérifiée. Demandez à votre administrateur comment vous connecter.";
      expect(refused.status).toBe(403);
      await expect(refused.json()).resolves.toEqual({
        code: "SIGNUP_VERIFIED_EMAIL_REQUIRED",
        error: guidance,
        message: guidance,
      });
      expect(captureAuthError).toHaveBeenCalledTimes(1);
      expect(consoleErrorSpy).not.toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });

    it("does not log or report a successful Better Auth response", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(
            async () =>
              new Response(JSON.stringify({ ok: true }), {
                status: 200,
                headers: { "content-type": "application/json" },
              }),
          ),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      const captureAuthError = vi.fn();
      vi.doMock("./sentry.js", () => ({ captureAuthError }));
      const consoleErrorSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      expect(baHandler).toBeTypeOf("function");

      const response = await baHandler(
        createJsonPostEvent("/_agent-native/auth/ba/sign-up/email", {
          email: "user@example.com",
          password: "secret-password",
        }),
      );

      expect(response).toBeInstanceOf(Response);
      expect((response as Response).status).toBe(200);
      const body = await (response as Response).json();
      expect(body).toEqual({ ok: true });

      expect(captureAuthError).not.toHaveBeenCalled();
      expect(
        consoleErrorSpy.mock.calls.some(
          ([label]) => label === "[agent-native][auth] better-auth error",
        ),
      ).toBe(false);

      consoleErrorSpy.mockRestore();
    });

    it("sanitizes resend verification callback URLs before forwarding to Better Auth", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("RESEND_API_KEY", "resend-example-key");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      let forwardedBody: any;
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: async (request: Request) => {
            forwardedBody = await request.json();
            return new Response(JSON.stringify({ ok: true }), {
              headers: { "content-type": "application/json" },
            });
          },
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      expect(baHandler).toBeTypeOf("function");

      const fullPath = "/_agent-native/auth/ba/send-verification-email";
      const request = new Request(`http://localhost${fullPath}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "user@example.com",
          callbackURL: "https://slack.com/app_redirect?channel=C123",
        }),
      });
      const event = {
        req: request,
        url: new URL("https://localhost/send-verification-email"),
        res: { headers: new Headers(), status: 200 },
        node: {
          req: { headers: {}, url: fullPath, method: "POST" },
          res: {
            setHeader: vi.fn(),
            getHeader: vi.fn(),
            appendHeader: vi.fn(),
          },
        },
        headers: request.headers,
        context: {
          _mountedPathname: fullPath,
          _mountPrefix: "/_agent-native/auth/ba",
        },
        path: "/send-verification-email",
      };

      await baHandler(event);

      expect(forwardedBody).toEqual({
        email: "user@example.com",
        callbackURL: "https://localhost/",
      });
    });

    it("blocks verification-email resend when no deployment provider is configured", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.RESEND_API_KEY;
      delete process.env.SENDGRID_API_KEY;
      delete process.env.EMAIL_FROM;

      const betterAuthHandler = vi.fn();
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: betterAuthHandler,
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      expect(baHandler).toBeTypeOf("function");

      const response = await baHandler(
        createJsonPostEvent("/_agent-native/auth/ba/send-verification-email", {
          email: "user@example.com",
          callbackURL: "/",
        }),
      );

      expect(response).toBeInstanceOf(Response);
      expect((response as Response).status).toBe(503);
      await expect((response as Response).json()).resolves.toEqual({
        error: "Email verification requires a configured email provider.",
      });
      expect(betterAuthHandler).not.toHaveBeenCalled();
    });

    it.each([
      { location: "/home?error=INVALID_TOKEN", resume: "/home" },
      {
        location:
          "http://localhost/plans?filter=mine&error=TOKEN_EXPIRED#saved",
        resume: "/plans?filter=mine#saved",
      },
      {
        location: "/plans?verified=1&error=INVALID_TOKEN",
        resume: "/plans",
      },
      {
        location: "/_agent-native/sign-in?error=INVALID_TOKEN",
        resume: "/home",
      },
      {
        location: `/sign-in?c=${encodeContinuation("/plans?error=INVALID_TOKEN&verified=1#saved")}&error=INVALID_TOKEN`,
        resume: "/plans#saved",
      },
      {
        location: "/login?return=%2Fplans%3Ffilter%3Dmine&error=INVALID_TOKEN",
        resume: "/plans?filter=mine",
      },
      {
        location: "/signup?return=%2Fsign-in&error=INVALID_TOKEN",
        resume: "/home",
      },
      {
        location: "https://other.example/plans?error=INVALID_TOKEN",
        resume: "/home",
      },
      {
        location: "http://[invalid?error=INVALID_TOKEN",
        resume: "/home",
      },
      {
        location: "/plan/plans?error=INVALID_TOKEN",
        basePath: "/plan",
        resume: "/plan/plans",
      },
      {
        location: "/other/plans?error=INVALID_TOKEN",
        basePath: "/plan",
        resume: "/plan/home",
      },
      {
        location: `/plan/sign-in?c=${encodeContinuation("/plan/plans", "/plan")}&error=INVALID_TOKEN`,
        basePath: "/plan",
        resume: "/plan/plans",
      },
    ])(
      "routes failed email verification to recovery: $location",
      async ({ location, basePath = "", resume }) => {
        vi.stubEnv("NODE_ENV", "production");
        vi.stubEnv("APP_BASE_PATH", basePath);
        defineAppConfig({ app: { homePath: "/home" } });
        delete process.env.ACCESS_TOKEN;
        delete process.env.ACCESS_TOKENS;

        const failure = new Response(null, {
          status: 302,
          headers: { location },
        });
        const cookies = [
          "verification-state=expired; Path=/; HttpOnly",
          "callback-state=cleared; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/",
        ];
        for (const cookie of cookies)
          failure.headers.append("set-cookie", cookie);
        const signOut = vi.fn();
        vi.doMock("./better-auth-instance.js", () => ({
          getBetterAuth: vi.fn(async () => ({
            handler: async () => failure,
            api: {
              getSession: vi.fn(async () => null),
              signInEmail: vi.fn(),
              signUpEmail: vi.fn(),
              signOut,
            },
          })),
          getBetterAuthSync: vi.fn(() => undefined),
        }));

        const { autoMountAuth } = await import("./auth.js");

        const app = createMockApp();
        await autoMountAuth(app);

        const baHandler = app.use.mock.calls.find(
          (call: any[]) => call[0] === "/_agent-native/auth/ba",
        )?.[1];
        expect(baHandler).toBeTypeOf("function");

        const fullPath =
          "/_agent-native/auth/ba/verify-email?token=bad&callbackURL=%2F_agent-native%2Fsign-in";
        const request = new Request(`http://localhost${fullPath}`, {
          method: "GET",
        });
        const event = {
          req: request,
          url: new URL("http://localhost/verify-email?token=bad"),
          res: { headers: new Headers(), status: 200 },
          node: {
            req: { headers: {}, url: fullPath, method: "GET" },
            res: {
              setHeader: vi.fn(),
              getHeader: vi.fn(),
              appendHeader: vi.fn(),
            },
          },
          headers: request.headers,
          context: {
            _mountedPathname: fullPath,
            _mountPrefix: "/_agent-native/auth/ba",
          },
          path: "/verify-email",
        };

        const response = await baHandler(event);

        expect(response).toBe(failure);
        const recovery = new URL(
          response.headers.get("location"),
          "http://localhost",
        );
        expect(recovery.pathname).toBe(`${basePath}/sign-in`);
        expect(recovery.searchParams.get("error")).toBe(
          "verification_link_invalid",
        );
        expect(recovery.searchParams.has("verified")).toBe(false);
        expect(
          decodeContinuation(recovery.searchParams.get("c"), basePath) ??
            `${basePath}/home`,
        ).toBe(resume);
        expect(response.headers.getSetCookie()).toEqual(cookies);
        expect(signOut).not.toHaveBeenCalled();
      },
    );

    it("repairs verified email rows from a successful verification session before showing verified redirect", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn(async (query: { sql: string }) => {
        if (query.sql.includes('FROM "session"')) {
          return { rows: [{ email: "SessionUser@Example.COM" }] };
        }
        if (query.sql.includes('FROM "user"')) {
          return { rows: [{ verified: 1 }] };
        }
        return { rows: [] };
      });
      const acceptPendingInvitationsForEmail = vi.fn(async () => ({
        accepted: [],
        activeOrgId: null,
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (err: unknown) => String(err),
      }));
      vi.doMock("../org/accept-pending.js", () => ({
        acceptPendingInvitationsForEmail,
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: async () =>
            new Response(null, {
              status: 302,
              headers: {
                location: "/_agent-native/sign-in#done",
                "set-cookie":
                  "better-auth.session_token=session_123; Path=/; HttpOnly",
              },
            }),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const token = [
        "header",
        Buffer.from(JSON.stringify({ email: "User@Example.COM" })).toString(
          "base64url",
        ),
        "signature",
      ].join(".");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      expect(baHandler).toBeTypeOf("function");

      const fullPath =
        "/_agent-native/auth/ba/verify-email?token=" +
        encodeURIComponent(token) +
        "&callbackURL=%2F_agent-native%2Fsign-in";
      const request = new Request(`http://localhost${fullPath}`, {
        method: "GET",
      });
      const event = {
        req: request,
        url: new URL(`http://localhost/verify-email?token=${token}`),
        res: { headers: new Headers(), status: 200 },
        node: {
          req: { headers: {}, url: fullPath, method: "GET" },
          res: {
            setHeader: vi.fn(),
            getHeader: vi.fn(),
            appendHeader: vi.fn(),
          },
        },
        headers: request.headers,
        context: {
          _mountedPathname: fullPath,
          _mountPrefix: "/_agent-native/auth/ba",
        },
        path: "/verify-email",
      };

      const response = await baHandler(event);

      expect(response.headers.get("location")).toBe(
        "/_agent-native/sign-in?verified=1#done",
      );
      expect(mockExecute).toHaveBeenCalledWith({
        sql: 'SELECT u.email FROM "session" s JOIN "user" u ON u.id = s.user_id WHERE s.token = ? LIMIT 1',
        args: ["session_123"],
      });
      expect(mockExecute).toHaveBeenCalledWith({
        sql: 'UPDATE "user" SET email_verified = TRUE WHERE email = ? AND (email_verified = FALSE OR email_verified IS NULL)',
        args: ["sessionuser@example.com"],
      });
      expect(acceptPendingInvitationsForEmail).toHaveBeenCalledWith(
        "sessionuser@example.com",
      );
    });

    it("reconciles existing invitees after magic-link verification", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn(async (query: { sql: string }) => {
        if (query.sql.includes('FROM "session"')) {
          return { rows: [{ email: "Invited@Example.COM" }] };
        }
        if (query.sql.startsWith('UPDATE "user"')) {
          return { rows: [] };
        }
        if (query.sql.includes('FROM "user"')) {
          return { rows: [{ verified: 1 }] };
        }
        return { rows: [] };
      });
      const acceptPendingInvitationsForEmail = vi.fn(async () => ({
        accepted: [{ invitationId: "invite-1", orgId: "org-1" }],
        activeOrgId: "org-1",
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (err: unknown) => String(err),
      }));
      vi.doMock("../org/accept-pending.js", () => ({
        acceptPendingInvitationsForEmail,
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: async () =>
            new Response(null, {
              status: 302,
              headers: {
                location: "/_agent-native/sign-in#done",
                "set-cookie":
                  "better-auth.session_token=session_123; Path=/; HttpOnly",
              },
            }),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      expect(baHandler).toBeTypeOf("function");

      const fullPath =
        "/_agent-native/auth/ba/magic-link/verify?token=magic-token&callbackURL=%2F_agent-native%2Fsign-in";
      const request = new Request(`http://localhost${fullPath}`, {
        method: "GET",
      });
      const event = {
        req: request,
        url: new URL(`http://localhost${fullPath}`),
        res: { headers: new Headers(), status: 200 },
        node: {
          req: { headers: {}, url: fullPath, method: "GET" },
          res: {
            setHeader: vi.fn(),
            getHeader: vi.fn(),
            appendHeader: vi.fn(),
          },
        },
        headers: request.headers,
        context: {
          _mountedPathname: fullPath,
          _mountPrefix: "/_agent-native/auth/ba",
        },
        path: fullPath,
      };

      const response = await baHandler(event);

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe(
        "/_agent-native/sign-in#done",
      );
      expect(acceptPendingInvitationsForEmail).toHaveBeenCalledWith(
        "invited@example.com",
      );
    });

    it("lands a verified magic link without the sign-in query and keeps a failed one's error", async () => {
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: async (request: Request) => {
            const valid =
              new URL(request.url).searchParams.get("token") === "valid-token";
            return new Response(null, {
              status: 302,
              headers: {
                location: valid
                  ? "http://localhost/page/doc_1"
                  : "http://localhost/page/doc_1?error=INVALID_TOKEN",
              },
            });
          },
          api: { getSession: vi.fn(async () => null) },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      const openLink = (token: string) => {
        const event = createMockEvent({
          path: "/_agent-native/auth/ba/magic-link/verify",
          query: { token, callbackURL: "%2Fpage%2Fdoc_1" },
          headers: { "sec-fetch-mode": "navigate" },
        });
        event.req = new Request(event.req.url, { headers: event.headers });
        return baHandler(event);
      };

      // Netlify copies the request query onto a 302 whose Location has none,
      // so a verified link must not answer with a bare 302.
      const verified = await openLink("valid-token");
      expect(verified.status).toBe(200);
      const page = await verified.text();
      expect(page).toContain('content="0;url=http://localhost/page/doc_1"');
      expect(page).not.toContain("valid-token");

      const failed = await openLink("used-token");
      expect(failed.status).toBe(302);
      expect(failed.headers.get("location")).toBe(
        "http://localhost/page/doc_1?error=INVALID_TOKEN",
      );
    });

    it("persists the unsigned session token and framework cookie on magic-link verify", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn(
        async (query: { sql?: string; args?: unknown[] } | string) => {
          const sql = typeof query === "string" ? query : (query.sql ?? "");
          const args = typeof query === "string" ? undefined : query.args;
          if (
            sql.includes('FROM "session"') &&
            args?.[0] === "ba_unsigned_token"
          ) {
            return { rows: [{ email: "Designer@Example.COM" }] };
          }
          return { rows: [] };
        },
      );
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (err: unknown) => String(err),
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: async () => {
            const headers = new Headers({
              location: "/",
              "set-auth-token": "ba_unsigned_token./signed=",
            });
            headers.append(
              "set-cookie",
              "__Secure-an.session_token=ba_unsigned_token.%2Fsigned%3D; Path=/; HttpOnly; Secure; SameSite=None; Partitioned",
            );
            headers.append(
              "set-cookie",
              "__Secure-an.session_data=cache; Path=/; HttpOnly; Secure; SameSite=None; Partitioned",
            );
            return new Response(null, { status: 302, headers });
          },
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      expect(baHandler).toBeTypeOf("function");

      const fullPath =
        "/_agent-native/auth/ba/magic-link/verify?token=magic-token&callbackURL=%2F";
      const request = new Request(
        `https://beta.design.agent-native.com${fullPath}`,
        {
          method: "GET",
          headers: { "x-forwarded-proto": "https" },
        },
      );
      const event = {
        req: request,
        url: new URL(`https://beta.design.agent-native.com${fullPath}`),
        res: { headers: new Headers(), status: 200 },
        node: {
          req: {
            headers: { "x-forwarded-proto": "https" },
            url: fullPath,
            method: "GET",
          },
          res: {
            setHeader: vi.fn(),
            getHeader: vi.fn(),
            appendHeader: vi.fn(),
          },
        },
        headers: request.headers,
        context: {
          _mountedPathname: fullPath,
          _mountPrefix: "/_agent-native/auth/ba",
        },
        path: fullPath,
      };

      const response = await baHandler(event);
      const cookies =
        typeof response.headers.getSetCookie === "function"
          ? response.headers.getSetCookie().join("\n")
          : (response.headers.get("set-cookie") ?? "");

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe("/");
      expect(cookies).toContain(
        "__Secure-an.session_token=ba_unsigned_token.%2Fsigned%3D",
      );
      expect(cookies).toContain("an_session=ba_unsigned_token");
      expect(cookies).not.toContain("an_session=ba_unsigned_token.");
      expect(cookies).toContain("session_data=");
      expect(mockExecute).toHaveBeenCalledWith({
        sql: "INSERT INTO sessions (token, email, created_at) VALUES (?, ?, ?) ON CONFLICT (token) DO UPDATE SET email=EXCLUDED.email, created_at=EXCLUDED.created_at",
        args: ["ba_unsigned_token", "designer@example.com", expect.any(Number)],
      });
    });

    it("reconciles pending invitations for a bearer-only magic-link verify 302", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn(async (query: { sql: string }) => {
        if (query.sql.includes('FROM "session"')) {
          return { rows: [{ email: "Invited@Example.COM" }] };
        }
        if (query.sql.startsWith('UPDATE "user"')) {
          return { rows: [] };
        }
        if (query.sql.includes('FROM "user"')) {
          return { rows: [{ verified: 1 }] };
        }
        return { rows: [] };
      });
      const acceptPendingInvitationsForEmail = vi.fn(async () => ({
        accepted: [{ invitationId: "invite-1", orgId: "org-1" }],
        activeOrgId: "org-1",
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (err: unknown) => String(err),
      }));
      vi.doMock("../org/accept-pending.js", () => ({
        acceptPendingInvitationsForEmail,
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: async () =>
            new Response(null, {
              status: 302,
              headers: {
                location: "/_agent-native/auth/magic-link/new-user?return=%2F",
                "set-auth-token": "session_from_bearer",
                "cache-control": "no-store",
              },
            }),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      expect(baHandler).toBeTypeOf("function");

      const fullPath =
        "/_agent-native/auth/ba/magic-link/verify?token=opaque-magic-token&callbackURL=%2F";
      const request = new Request(`http://localhost${fullPath}`, {
        method: "GET",
      });
      const event = {
        req: request,
        url: new URL(`http://localhost${fullPath}`),
        res: { headers: new Headers(), status: 200 },
        node: {
          req: { headers: {}, url: fullPath, method: "GET" },
          res: {
            setHeader: vi.fn(),
            getHeader: vi.fn(),
            appendHeader: vi.fn(),
          },
        },
        headers: request.headers,
        context: {
          _mountedPathname: fullPath,
          _mountPrefix: "/_agent-native/auth/ba",
        },
        path: fullPath,
      };

      const response = await baHandler(event);

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe(
        "/_agent-native/auth/magic-link/new-user?return=%2F",
      );
      expect(mockExecute).toHaveBeenCalledWith({
        sql: 'SELECT u.email FROM "session" s JOIN "user" u ON u.id = s.user_id WHERE s.token = ? LIMIT 1',
        args: ["session_from_bearer"],
      });
      expect(acceptPendingInvitationsForEmail).toHaveBeenCalledWith(
        "invited@example.com",
      );
    });

    it("does not mint a session cookie when magic-link verify fails", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({
          execute: vi.fn(async () => ({ rows: [] })),
        }),
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (err: unknown) => String(err),
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: async () =>
            new Response(null, {
              status: 302,
              headers: {
                location: "/?error=INVALID_TOKEN",
              },
            }),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      expect(baHandler).toBeTypeOf("function");

      const fullPath =
        "/_agent-native/auth/ba/magic-link/verify?token=already-used";
      const request = new Request(`http://localhost${fullPath}`, {
        method: "GET",
      });
      const event = {
        req: request,
        url: new URL(`http://localhost${fullPath}`),
        res: { headers: new Headers(), status: 200 },
        node: {
          req: { headers: {}, url: fullPath, method: "GET" },
          res: {
            setHeader: vi.fn(),
            getHeader: vi.fn(),
            appendHeader: vi.fn(),
          },
        },
        headers: request.headers,
        context: {
          _mountedPathname: fullPath,
          _mountPrefix: "/_agent-native/auth/ba",
        },
        path: fullPath,
      };

      const response = await baHandler(event);
      const cookies =
        typeof response.headers.getSetCookie === "function"
          ? response.headers.getSetCookie().join("\n")
          : (response.headers.get("set-cookie") ?? "");

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe("/?error=INVALID_TOKEN");
      expect(cookies).not.toContain("session_token=");
      expect(cookies).not.toMatch(/(?:^|\n)an_session=/);
    });

    it("reports (never silently swallows) a failure repairing the verified-email row", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const repairError = new Error("connection terminated unexpectedly");
      const mockExecute = vi.fn(async (query: { sql: string }) => {
        if (query.sql.includes('FROM "session"')) {
          return { rows: [{ email: "SessionUser@Example.COM" }] };
        }
        if (query.sql.startsWith('UPDATE "user"')) {
          throw repairError;
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (err: unknown) => String(err),
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: async () =>
            new Response(null, {
              status: 302,
              headers: {
                location: "/_agent-native/sign-in#done",
                "set-cookie":
                  "better-auth.session_token=session_123; Path=/; HttpOnly",
              },
            }),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      const captureAuthError = vi.fn();
      vi.doMock("./sentry.js", () => ({
        captureAuthError,
        pinAuthErrorContext: vi.fn(),
        initSentry: vi.fn(),
        withRouteErrorContext: (_ctx: unknown, fn: () => unknown) => fn(),
      }));

      const token = [
        "header",
        Buffer.from(JSON.stringify({ email: "User@Example.COM" })).toString(
          "base64url",
        ),
        "signature",
      ].join(".");
      const { autoMountAuth } = await import("./auth.js");

      const app = createMockApp();
      await autoMountAuth(app);

      const baHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/ba",
      )?.[1];
      expect(baHandler).toBeTypeOf("function");

      const fullPath =
        "/_agent-native/auth/ba/verify-email?token=" +
        encodeURIComponent(token) +
        "&callbackURL=%2F_agent-native%2Fsign-in";
      const request = new Request(`http://localhost${fullPath}`, {
        method: "GET",
      });
      const event = {
        req: request,
        url: new URL(`http://localhost/verify-email?token=${token}`),
        res: { headers: new Headers(), status: 200 },
        node: {
          req: { headers: {}, url: fullPath, method: "GET" },
          res: {
            setHeader: vi.fn(),
            getHeader: vi.fn(),
            appendHeader: vi.fn(),
          },
        },
        headers: request.headers,
        context: {
          _mountedPathname: fullPath,
          _mountPrefix: "/_agent-native/auth/ba",
        },
        path: "/verify-email",
      };

      const response = await baHandler(event);
      expect(response.headers.get("location")).toBe(
        "/_agent-native/sign-in?verified=1#done",
      );

      expect(captureAuthError).toHaveBeenCalledWith(
        repairError,
        expect.objectContaining({
          route: "verify-email",
          email: "sessionuser@example.com",
        }),
      );
    });

    it("does not enable token-only browser auth when ACCESS_TOKENS is set", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("ACCESS_TOKENS", "token1, token2, token3");
      vi.stubEnv("DEBUG", "1");
      delete process.env.ACCESS_TOKEN;
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      const { autoMountAuth } = await import("./auth.js");

      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const app = createMockApp();
      const result = await autoMountAuth(app);

      expect(result).toBe(true);
      const allLogs = logSpy.mock.calls.map((c) => c[0]).join(" ");
      expect(allLogs).toContain("Better Auth");
      expect(allLogs).not.toContain("access token");
      logSpy.mockRestore();
    });

    it("returns true when custom getSession is provided in production", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("DEBUG", "1");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      const { autoMountAuth } = await import("./auth.js");

      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const app = createMockApp();
      const result = await autoMountAuth(app, {
        getSession: async () => ({ email: "test@test.com" }),
      });

      expect(result).toBe(true);
      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining("custom getSession"),
      );
      logSpy.mockRestore();
    });
  });

  describe("getBrowserCookieSession", () => {
    const cookieOwner = "cookie-owner@example.com";
    const credentialOwner = "credential-owner@example.com";
    let getSessionApi: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.AUTH_DISABLED;
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      getSessionApi = vi.fn(async ({ headers }: { headers: Headers }) =>
        headers.get("authorization") === "Bearer bearer-login"
          ? {
              user: { id: "bearer-user", email: credentialOwner },
              session: { token: "bearer-login" },
            }
          : null,
      );
      const betterAuth = { api: { getSession: getSessionApi } };
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: vi.fn(async () => betterAuth),
        getBetterAuthSync: vi.fn(() => betterAuth),
        resumeIdentityRekeysForEmail: vi.fn(async () => {}),
      }));
      const execute = vi.fn(
        async (query: string | { sql: string; args?: unknown[] }) => {
          const sql = typeof query === "string" ? query : query.sql;
          const args = typeof query === "string" ? undefined : query.args;
          const ledger = storeLedgerResult(sql);
          if (ledger) return ledger;
          if (
            sql.includes("SELECT email, created_at FROM sessions") &&
            ["legacy-login", "bearer-login", "query-login"].includes(
              String(args?.[0]),
            )
          ) {
            return {
              rows: [
                {
                  email:
                    args?.[0] === "legacy-login"
                      ? cookieOwner
                      : credentialOwner,
                  created_at: Date.now(),
                },
              ],
            };
          }
          return { rows: [] };
        },
      );
      const db = { execute };
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => db,
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));
      vi.doMock("./legacy-auth-migration.js", () => ({
        resolveCanonicalUserForLegacySession: vi.fn(async () => null),
      }));
      vi.doMock("../org/context.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        resolveOrgIdForEmailViaEvent: vi.fn(async () => "org-cookie"),
      }));
      vi.doMock("./embed-session.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        resolveEmbedSessionFromRequest: vi.fn(async (event: any) =>
          event.req.headers
            .get("cookie")
            ?.includes("an_embed_session=embed-login")
            ? { email: credentialOwner, token: "embed-login", scope: "app" }
            : null,
        ),
      }));
    });

    it.each([
      {
        name: "bearer",
        headers: { authorization: "Bearer bearer-login" },
        query: {},
      },
      {
        name: "bearer with an unrelated cookie",
        headers: { authorization: "Bearer bearer-login", cookie: "theme=dark" },
        query: {},
      },
      {
        name: "embed",
        headers: { cookie: "an_embed_session=embed-login" },
        query: {},
      },
      { name: "query", headers: {}, query: { _session: "query-login" } },
    ])(
      "does not reuse a general $name identity as a browser cookie session",
      async ({ headers, query }) => {
        const { getSession, getBrowserCookieSession } =
          await import("./auth.js");
        const event = createMockEvent({
          headers: { ...headers, "sec-fetch-site": "same-origin" },
          query,
        });

        await expect(getSession(event)).resolves.toMatchObject({
          email: credentialOwner,
        });
        await expect(getBrowserCookieSession(event)).resolves.toBeNull();
      },
    );

    it("does not resolve an identity from fetch metadata alone", async () => {
      const { getBrowserCookieSession } = await import("./auth.js");
      await expect(
        getBrowserCookieSession(
          createMockEvent({
            headers: { "sec-fetch-site": "same-origin" },
          }),
        ),
      ).resolves.toBeNull();
    });

    it("keeps normal sign-in separate and binds review callbacks to the opted-in QA login", async () => {
      vi.stubEnv("GOOGLE_SIGN_IN_CLIENT_ID", "normal");
      vi.stubEnv("GOOGLE_SIGN_IN_CLIENT_SECRET", "normal-test");
      vi.stubEnv("BETTER_AUTH_SECRET", "test-state-key");
      vi.stubEnv("GOOGLE_VERIFICATION_EMAIL", cookieOwner);
      vi.stubEnv("GOOGLE_VERIFICATION_ORIGIN", "https://example.test");
      vi.stubEnv("GOOGLE_VERIFICATION_CLIENT_ID", "review");
      vi.stubEnv("GOOGLE_VERIFICATION_CLIENT_SECRET", "review-test");
      vi.stubEnv("GOOGLE_VERIFICATION_MODE", "workspace");
      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      const route = (path: string) =>
        app.use.mock.calls.find(
          (call: unknown[]) => call[0] === "/_agent-native/google/" + path,
        )?.[1];
      const headers = {
        host: "example.test",
        "x-forwarded-proto": "https",
        cookie: "__Secure-an.session_token=cookie%2Flogin",
      };
      const start = (query: Record<string, string>) =>
        route("auth-url")(
          createMockEvent({
            headers,
            path: "/_agent-native/google/auth-url",
            query,
          }),
        );
      expect(new URL((await start({})).url).searchParams.get("client_id")).toBe(
        "normal",
      );
      expect((await start({ verification: "1" })).status).toBe(403);
      const login = {
        user: { id: "cookie-user", email: cookieOwner, emailVerified: true },
        session: { token: "cookie/login" },
      };
      getSessionApi.mockResolvedValue(login);
      const result = await start({ verification: "1" });
      expect(result.status).toBe(302);
      const params = new URL(result.headers.get("location")).searchParams;
      expect(params.get("client_id")).toBe("review");
      expect(params.get("access_type")).toBe("online");
      const state = params.get("state");
      if (!state) throw new Error("Missing verification state");
      const callback = () =>
        route("callback")(
          createMockEvent({
            headers,
            path: "/_agent-native/google/callback",
            query: { state, code: "test-code" },
          }),
        );
      const request = vi
        .spyOn(globalThis, "fetch")
        .mockClear()
        .mockRejectedValue(new Error("Unexpected fetch"));
      try {
        getSessionApi.mockResolvedValue({
          ...login,
          session: { token: "other" },
        });
        expect((await callback()).status).toBe(403);
        expect(request).not.toHaveBeenCalled();
        getSessionApi.mockResolvedValue(login);
        for (const email of [credentialOwner, cookieOwner]) {
          request
            .mockResolvedValueOnce(
              Response.json({
                access_token: "synthetic",
                scope: params.get("scope"),
                expires_in: 3600,
              }),
            )
            .mockResolvedValueOnce(
              Response.json({ email, verified_email: true }),
            );
          const response = await callback();
          expect(response.status).toBe(email === cookieOwner ? 303 : 403);
          expect(response.headers.has("set-cookie")).toBe(
            email === cookieOwner,
          );
        }
        expect(
          new URLSearchParams(String(request.mock.calls[0][1]?.body)).get(
            "client_id",
          ),
        ).toBe("review");
      } finally {
        request.mockRestore();
      }
    });

    it("reads only the Better Auth cookie even when a bearer and embed identity are present", async () => {
      getSessionApi.mockImplementation(
        async ({ headers }: { headers: Headers }) => {
          if (headers.get("authorization")) {
            return {
              user: { id: "bearer-user", email: credentialOwner },
              session: { token: "bearer-login" },
            };
          }
          return headers
            .get("cookie")
            ?.includes("__Secure-an.session_token=cookie/login")
            ? {
                user: {
                  id: "cookie-user",
                  email: cookieOwner,
                  emailVerified: true,
                },
                session: { token: "cookie/login" },
              }
            : null;
        },
      );
      const { getSession, getBrowserCookieSession } = await import("./auth.js");
      const event = createMockEvent({
        headers: {
          cookie:
            "__Secure-an.session_token=cookie%2Flogin; an_embed_session=embed-login",
          authorization: "Bearer bearer-login",
          "sec-fetch-site": "same-origin",
        },
      });
      event.headers = new Headers();

      await expect(getSession(event)).resolves.toMatchObject({
        email: credentialOwner,
      });
      await expect(getBrowserCookieSession(event)).resolves.toMatchObject({
        email: cookieOwner,
        authUserId: "cookie-user",
        token: "cookie/login",
        emailVerified: true,
        orgId: "org-cookie",
      });
    });

    it("resolves a framework login cookie without using a bearer identity", async () => {
      const { COOKIE_NAME, getBrowserCookieSession } =
        await import("./auth.js");
      await expect(
        getBrowserCookieSession(
          createMockEvent({
            headers: {
              cookie: `${COOKIE_NAME}=legacy-login`,
              authorization: "Bearer bearer-login",
            },
          }),
        ),
      ).resolves.toMatchObject({
        email: cookieOwner,
        token: "legacy-login",
        orgId: "org-cookie",
      });
    });

    it.each([false, true])(
      "does not trust a custom session resolver (AUTH_DISABLED=%s)",
      async (authDisabled) => {
        if (authDisabled) vi.stubEnv("AUTH_DISABLED", "1");
        const {
          autoMountAuth,
          COOKIE_NAME,
          getSession,
          getBrowserCookieSession,
        } = await import("./auth.js");
        await autoMountAuth(createMockApp(), {
          getSession: async () => ({ email: credentialOwner }),
        });
        const event = createMockEvent({
          headers: { cookie: `${COOKIE_NAME}=legacy-login` },
        });

        await expect(getSession(event)).resolves.toMatchObject({
          email: credentialOwner,
        });
        await expect(getBrowserCookieSession(event)).resolves.toBeNull();
      },
    );

    it("names the missing custom browser hook and warns only once", async () => {
      vi.doMock("./framework-request-handler.js", () => ({
        getH3App: (app: any) => app,
      }));
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        const { autoMountAuth } = await import("./auth.js");
        await autoMountAuth(createMockApp(), {
          getSession: async () => ({ email: credentialOwner }),
        });
        const { mountUiActionCapabilityRoute } =
          await import("./ui-action-capability.js");
        const mounted = createMockApp();
        mountUiActionCapabilityRoute(mounted);
        const handler = mounted.use.mock.calls[0][1];
        for (let i = 0; i < 2; i++) {
          const event = createMockEvent({
            headers: {
              cookie: "custom-login=browser",
              "sec-fetch-site": "same-origin",
            },
          });
          await expect(handler(event)).resolves.toEqual({
            error: expect.stringContaining("AuthOptions.getBrowserSession"),
          });
          expect(event.res.status).toBe(401);
        }
        expect(
          warn.mock.calls.filter(([message]) =>
            String(message).includes("AuthOptions.getBrowserSession"),
          ),
        ).toHaveLength(1);
      } finally {
        warn.mockRestore();
      }
    });

    it.each([false, true])(
      "refuses bearer capability minting with an explicit browser hook (cookie=%s)",
      async (cookie) => {
        vi.doMock("./framework-request-handler.js", () => ({
          getH3App: (app: any) => app,
        }));
        const { autoMountAuth } = await import("./auth.js");
        const getBrowserSession = vi.fn(async () => ({ email: cookieOwner }));
        await autoMountAuth(createMockApp(), {
          getSession: async () => ({ email: credentialOwner }),
          getBrowserSession,
        });
        const { mountUiActionCapabilityRoute } =
          await import("./ui-action-capability.js");
        const mounted = createMockApp();
        mountUiActionCapabilityRoute(mounted);
        const event = createMockEvent({
          headers: {
            authorization: "Bearer bearer-login",
            "sec-fetch-site": "same-origin",
            ...(cookie ? { cookie: "custom-login=browser" } : {}),
          },
        });
        await expect(mounted.use.mock.calls[0][1](event)).resolves.toEqual({
          error: "Authentication required",
        });
        expect(event.res.status).toBe(401);
        expect(event.res.headers.get("set-cookie")).toBeNull();
        expect(getBrowserSession).not.toHaveBeenCalled();
      },
    );

    it("uses Design's signed Builder cookie to mint a capability and run a UI-only action", async () => {
      vi.stubEnv("BUILDER_IDENTITY", "1");
      vi.stubEnv("OAUTH_STATE_SECRET", "test-builder-ui-capability-secret");
      vi.doMock("@agent-native/core/action", () => import("../action.js"));
      vi.doMock("@agent-native/core/server", () => ({
        registerDelegatedBuilderCredentials: vi.fn(),
      }));
      vi.doMock("@agent-native/core/labs/server", () => ({
        registerHostLabOverrides: vi.fn(),
      }));
      vi.doMock("@agent-native/core/sharing", () => ({
        registerHostAccessResolver: vi.fn(),
      }));
      vi.doMock("./framework-request-handler.js", () => ({
        getH3App: (app: any) => app,
      }));
      const {
        BUILDER_IDENTITY_COOKIE,
        encodeIdentityCookie,
        getBuilderIdentitySession,
      } =
        await import("../../../../templates/design/server/lib/builder-identity.js");
      const { autoMountAuth, getSession } = await import("./auth.js");
      await autoMountAuth(createMockApp(), {
        getSession: getBuilderIdentitySession,
        getBrowserSession: getBuilderIdentitySession,
        trustCustomEmailVerification: true,
      });
      const { mountUiActionCapabilityRoute } =
        await import("./ui-action-capability.js");
      const mounted = createMockApp();
      mountUiActionCapabilityRoute(mounted);
      const cookie = `${BUILDER_IDENTITY_COOKIE}=${encodeIdentityCookie({ uid: "builder-user", projectId: "builder-3b0a2", email: cookieOwner })}`;
      const event = createMockEvent({
        path: "/_agent-native/ui-capability",
        headers: { cookie, "sec-fetch-site": "same-origin" },
      });
      await expect(mounted.use.mock.calls[0][1](event)).resolves.toEqual({
        ok: true,
      });
      expect(event.res.status).toBe(200);
      const capabilityCookie = event.res.headers
        .get("set-cookie")!
        .split(";")[0];
      expect(capabilityCookie).toMatch(/^agent-native-ui-capability=/);

      const { mountActionRoutes } = await import("./action-routes.js");
      const run = vi.fn(async () => ({ exported: true }));
      const actions = createMockApp();
      mountActionRoutes(
        actions,
        { "render-export-png": { uiOnly: true, run } as any },
        {
          getOwnerFromEvent: async (request) =>
            (await getSession(request))?.email,
          resolveOrgId: async () => "org-cookie",
        },
      );
      const request = createJsonPostEvent(
        "/_agent-native/actions/render-export-png",
        {},
        {
          cookie: `${cookie}; ${capabilityCookie}`,
          "x-agent-native-frontend": "1",
          "sec-fetch-site": "same-origin",
        },
      );
      await expect(actions.use.mock.calls[0][1](request)).resolves.toEqual({
        exported: true,
      });
      expect(run).toHaveBeenCalledOnce();
    }, 30_000);

    it("does not use the desktop SSO fallback as a browser cookie session", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("AGENT_NATIVE_DISABLE_DESKTOP_SSO_FALLBACK", "0");
      vi.doMock("./desktop-sso.js", () => ({
        readDesktopSso: vi.fn(async () => ({
          email: credentialOwner,
          token: "desktop-login",
        })),
        writeDesktopSso: vi.fn(),
        clearDesktopSso: vi.fn(),
      }));
      try {
        const { getSession, getBrowserCookieSession } =
          await import("./auth.js");
        const event = createMockEvent({
          headers: {
            "user-agent":
              "Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.215",
          },
        });
        event.req.context = { clientAddress: "127.0.0.1" };
        event.req.ip = "127.0.0.1";
        event.node.req.socket = { remoteAddress: "127.0.0.1" };
        event.node.req.connection = event.node.req.socket;

        await expect(getSession(event)).resolves.toMatchObject({
          email: credentialOwner,
          token: "desktop-login",
        });
        await expect(getBrowserCookieSession(event)).resolves.toBeNull();
      } finally {
        vi.doUnmock("./desktop-sso.js");
      }
    });

    it.each(["1", "true"])(
      "preserves AUTH_DISABLED=%s and its browser logout opt-out",
      async (value) => {
        vi.stubEnv("AUTH_DISABLED", value);
        const { COOKIE_NAME, getBrowserCookieSession } =
          await import("./auth.js");

        await expect(
          getBrowserCookieSession(createMockEvent()),
        ).resolves.toMatchObject({ email: "dev@local.test" });
        await expect(
          getBrowserCookieSession(
            createMockEvent({
              headers: { cookie: `${COOKIE_NAME}_auth_disabled_opt_out=1` },
            }),
          ),
        ).resolves.toBeNull();
        await expect(
          getBrowserCookieSession(
            createMockEvent({
              headers: {
                cookie: `${COOKIE_NAME}_auth_disabled_opt_out=1; ${COOKIE_NAME}=legacy-login`,
              },
            }),
          ),
        ).resolves.toMatchObject({ email: cookieOwner, token: "legacy-login" });
      },
    );
  });

  describe("deployment domain credential verification", () => {
    it("resolves canonical verification for an allowed delegated session", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_ALLOWED_EMAIL_DOMAINS", "builder.io");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      vi.doMock("../db/client.js", async (original) => ({
        ...(await original<object>()),
        getDbExec: () => ({
          execute: vi.fn(async () => ({ rows: [{ email_verified: true }] })),
        }),
      }));
      vi.doMock("../org/context.js", () => ({
        resolveOrgIdForEmailViaEvent: vi.fn(async () => null),
      }));
      const auth = await import("./auth.js");
      await auth.autoMountAuth(createMockApp(), {
        getSession: async () => ({ email: "qa-test@builder.io" }),
      });
      const session = await auth.getSession(createMockEvent());
      expect(session?.email).toBe("qa-test@builder.io");
      expect(session?.emailVerified).toBe(true);
    });
    it.each([
      ["outside@example.test", false],
      ["qa-test@builder.io", true],
    ])("checks browser-cookie identity %s", async (email, accepted) => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_ALLOWED_EMAIL_DOMAINS", "builder.io");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      vi.doMock("../org/context.js", () => ({
        resolveOrgIdForEmailViaEvent: vi.fn(async () => null),
      }));
      const auth = await import("./auth.js");
      await auth.autoMountAuth(createMockApp(), {
        getSession: async () => null,
        getBrowserSession: async () => ({
          email: String(email),
          emailVerified: true,
        }),
      });
      const session = await auth.getBrowserCookieSession(
        createMockEvent({ headers: { cookie: "qa-test=1" } }),
      );
      expect(session !== null).toBe(accepted);
    });
  });

  describe("deployment domain session policy", () => {
    it.each([
      ["outside@example.test", true, false],
      ["person@builder.io.attacker.test", true, false],
      ["person@builder.io", false, false],
      ["person@builder.io", true, true],
    ])(
      "checks verified deployment membership for %s",
      async (email, emailVerified, accepted) => {
        vi.stubEnv("NODE_ENV", "production");
        vi.stubEnv("AUTH_ALLOWED_EMAIL_DOMAINS", "builder.io");
        delete process.env.ACCESS_TOKEN;
        delete process.env.ACCESS_TOKENS;
        vi.doMock("../org/context.js", () => ({
          resolveOrgIdForEmailViaEvent: vi.fn(async () => null),
        }));
        const auth = await import("./auth.js");
        await auth.autoMountAuth(createMockApp(), {
          getSession: async () => ({
            email: String(email),
            emailVerified: Boolean(emailVerified),
          }),
        });
        const session = await auth.getSession(createMockEvent());
        expect(session !== null).toBe(accepted);
      },
    );
  });

  describe("getSession", () => {
    it.each([
      { "x-forwarded-host": "" },
      { "x-forwarded-host": "localhost/path" },
      { "x-forwarded-proto": "" },
      { "x-forwarded-proto": "javascript" },
    ])(
      "preserves browser cookie sessions with unrelated malformed forwarding: %j",
      async (forwardedHeaders) => {
        vi.stubEnv("NODE_ENV", "production");
        delete process.env.ACCESS_TOKEN;
        delete process.env.ACCESS_TOKENS;
        delete process.env.AUTH_DISABLED;
        const auth = {
          api: {
            getSession: vi.fn(async ({ headers }: { headers: Headers }) =>
              headers.get("cookie") ===
              "better-auth.session_token=browser-login"
                ? {
                    user: { id: "browser-user", email: "owner@example.com" },
                    session: { token: "browser-login" },
                  }
                : null,
            ),
          },
        };
        vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
          ...(await importOriginal<object>()),
          getBetterAuth: vi.fn(async () => auth),
          getBetterAuthSync: vi.fn(() => auth),
          resumeIdentityRekeysForEmail: vi.fn(async () => {}),
        }));
        vi.doMock("../org/context.js", () => ({
          resolveOrgIdForEmailViaEvent: vi.fn(async () => null),
        }));
        const { getSession } = await import("./auth.js");
        const event = createMockEvent({
          headers: {
            cookie: "better-auth.session_token=browser-login",
            ...forwardedHeaders,
          },
        });

        await expect(getSession(event)).resolves.toMatchObject({
          email: "owner@example.com",
          token: "browser-login",
        });
      },
    );

    it("rechecks the database after a legacy session is revoked", async () => {
      vi.stubEnv("NODE_ENV", "production");
      let sessionPresent = true;
      const sessionLookups = vi.fn(async () => ({
        rows: sessionPresent
          ? [{ email: "owner@example.com", created_at: Date.now() }]
          : [],
      }));
      const execute = vi.fn(async (query: any) => {
        const sql = typeof query === "string" ? query : query.sql;
        return sql?.includes("SELECT email, created_at FROM sessions")
          ? sessionLookups()
          : { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        describeDbError: (error: unknown) => String(error),
      }));
      vi.doMock("../db/widen-columns.js", () => ({
        widenIntColumnsToBigInt: vi.fn(),
      }));

      const { getSessionEmail } = await import("./auth.js");
      await expect(getSessionEmail("revoked-session-token")).resolves.toBe(
        "owner@example.com",
      );
      sessionPresent = false;
      await expect(
        getSessionEmail("revoked-session-token"),
      ).resolves.toBeNull();
      expect(sessionLookups).toHaveBeenCalledTimes(2);
    });

    it.each([
      "42501",
      "42P01",
      "unexpected",
      "08006",
      "ECONNREFUSED",
      "EAI_AGAIN",
      "CONNECT_TIMEOUT",
      "ETIMEDOUT",
      "forbidden",
    ])(
      "preserves an org backfill failure instead of returning an org-less session (%s)",
      async (code) => {
        vi.stubEnv("NODE_ENV", "production");
        delete process.env.ACCESS_TOKEN;
        delete process.env.ACCESS_TOKENS;
        const { ForbiddenError } = await import("../sharing/access.js");
        const cause =
          code === "forbidden"
            ? new ForbiddenError()
            : code === "unexpected"
              ? new TypeError("private unexpected failure")
              : Object.assign(new Error("membership read failed"), { code });
        vi.doMock("./better-auth-instance.js", () => ({
          getBetterAuth: vi.fn(async () => undefined),
          getBetterAuthSync: () => ({
            api: {
              getSession: async () => ({
                user: { id: "fake-auth-user", email: "member@example.test" },
                session: { token: "fake-session-token" },
              }),
            },
          }),
        }));
        const execute = vi.fn(async ({ sql }: { sql: string }) => {
          if (sql.includes("FROM org_members")) throw cause;
          return { rows: [] };
        });
        vi.doMock("../db/client.js", async (importOriginal) => ({
          ...(await importOriginal<typeof import("../db/client.js")>()),
          getDbExec: () => ({ execute }),
        }));
        const { getSession } = await import("./auth.js");
        const {
          SessionResolutionUnavailableError,
          SessionResolutionLookupError,
        } = await import("./session-resolution-errors.js");
        const session = getSession(
          createMockEvent({
            headers: { cookie: "an_session=fake-session-token" },
          }),
        );
        if (code === "forbidden") {
          await expect(session).rejects.toBe(cause);
        } else {
          await expect(session).rejects.toMatchObject({
            statusCode: [
              "08006",
              "ECONNREFUSED",
              "EAI_AGAIN",
              "CONNECT_TIMEOUT",
              "ETIMEDOUT",
            ].includes(code)
              ? 503
              : 500,
            cause,
          });
          if (
            [
              "08006",
              "ECONNREFUSED",
              "EAI_AGAIN",
              "CONNECT_TIMEOUT",
              "ETIMEDOUT",
            ].includes(code)
          )
            await expect(session).rejects.toBeInstanceOf(
              SessionResolutionUnavailableError,
            );
          else {
            await expect(session).rejects.toBeInstanceOf(
              SessionResolutionLookupError,
            );
            await expect(
              session.catch((error: { headers?: unknown }) => error.headers),
            ).resolves.toBeUndefined();
          }
        }
      },
    );

    it("records identity resolution start before asynchronous credential validation", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      let resolveAuthSession!: (value: unknown) => void;
      let resolveOrgBackfill!: (value: string | null) => void;
      let authLookupStarted!: () => void;
      let orgBackfillStarted!: () => void;
      const authLookup = new Promise<void>((resolve) => {
        authLookupStarted = resolve;
      });
      const orgBackfill = new Promise<void>((resolve) => {
        orgBackfillStarted = resolve;
      });
      const authSession = new Promise<unknown>((resolve) => {
        resolveAuthSession = resolve;
      });
      const backfilledOrg = new Promise<string | null>((resolve) => {
        resolveOrgBackfill = resolve;
      });

      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => undefined),
        getBetterAuthSync: vi.fn(() => ({
          api: {
            getSession: vi.fn(() => {
              authLookupStarted();
              return authSession;
            }),
          },
        })),
      }));
      vi.doMock("../org/context.js", () => ({
        resolveOrgIdForEmailViaEvent: vi.fn(() => {
          orgBackfillStarted();
          return backfilledOrg;
        }),
      }));
      const now = vi.spyOn(Date, "now").mockReturnValue(1_000);

      try {
        const {
          getRequestIdentityAuthenticatedAtMs,
          getRequestIdentitySessionToken,
        } = await import("./request-context.js");
        const { getSession } = await import("./auth.js");
        const event = createMockEvent({
          headers: { cookie: "an_session=session-token" },
        });
        const pendingSession = getSession(event);

        await authLookup;
        now.mockReturnValue(1_100);
        resolveAuthSession({
          user: { id: "auth-user", email: "owner@example.com" },
          session: { token: "session-token" },
        });
        await orgBackfill;
        now.mockReturnValue(2_000);

        expect(
          getRequestIdentityAuthenticatedAtMs(event, "owner@example.com"),
        ).toBe(1_000);
        expect(getRequestIdentitySessionToken(event, "owner@example.com")).toBe(
          "session-token",
        );

        resolveOrgBackfill("org-1");
        await expect(pendingSession).resolves.toMatchObject({
          email: "owner@example.com",
          orgId: "org-1",
        });
      } finally {
        now.mockRestore();
      }
    });

    it("lets an isolated development harness bypass Desktop SSO and use AUTH_DISABLED", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("AUTH_DISABLED", "1");
      vi.stubEnv("AGENT_NATIVE_DISABLE_DESKTOP_SSO_FALLBACK", "1");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const readDesktopSso = vi.fn(async () => ({
        email: "desktop-owner@example.com",
        token: "desktop-sso-token",
      }));
      vi.doMock("./desktop-sso.js", () => ({
        readDesktopSso,
        writeDesktopSso: vi.fn(),
        clearDesktopSso: vi.fn(),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => undefined,
        getBetterAuthSync: () => null,
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        headers: {
          "user-agent":
            "Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.215",
        },
      });
      const socket = { remoteAddress: "127.0.0.1" };
      event.req.context = { clientAddress: "127.0.0.1" };
      event.req.ip = "127.0.0.1";
      event.node.req.socket = socket;
      event.node.req.connection = socket;

      await expect(getSession(event)).resolves.toEqual({
        email: "dev@local.test",
      });
      expect(readDesktopSso).not.toHaveBeenCalled();
    });

    it("keeps Desktop SSO as the default development identity", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("AUTH_DISABLED", "1");
      delete process.env.AGENT_NATIVE_DISABLE_DESKTOP_SSO_FALLBACK;
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const readDesktopSso = vi.fn(async () => ({
        email: "desktop-owner@example.com",
        token: "desktop-sso-token",
      }));
      vi.doMock("./desktop-sso.js", () => ({
        readDesktopSso,
        writeDesktopSso: vi.fn(),
        clearDesktopSso: vi.fn(),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => undefined,
        getBetterAuthSync: () => null,
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        headers: {
          "user-agent":
            "Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.215",
        },
      });
      const socket = { remoteAddress: "127.0.0.1" };
      event.req.context = { clientAddress: "127.0.0.1" };
      event.req.ip = "127.0.0.1";
      event.node.req.socket = socket;
      event.node.req.connection = socket;

      await expect(getSession(event)).resolves.toEqual({
        email: "desktop-owner@example.com",
        token: "desktop-sso-token",
      });
      expect(readDesktopSso).toHaveBeenCalledOnce();
    });

    it("can verify a desktop child session without the broker fallback", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("AUTH_DISABLED", "1");
      delete process.env.AGENT_NATIVE_DISABLE_DESKTOP_SSO_FALLBACK;
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const readDesktopSso = vi.fn(async () => ({
        email: "desktop-owner@example.com",
        token: "desktop-sso-token",
      }));
      vi.doMock("./desktop-sso.js", () => ({
        readDesktopSso,
        writeDesktopSso: vi.fn(),
        clearDesktopSso: vi.fn(),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => undefined,
        getBetterAuthSync: () => null,
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        headers: {
          "user-agent":
            "Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.215",
          "x-agent-native-session-check": "cookie-only",
        },
      });
      const socket = { remoteAddress: "127.0.0.1" };
      event.req.context = { clientAddress: "127.0.0.1" };
      event.req.ip = "127.0.0.1";
      event.node.req.socket = socket;
      event.node.req.connection = socket;

      await expect(getSession(event)).resolves.toEqual({
        email: "dev@local.test",
      });
      expect(readDesktopSso).not.toHaveBeenCalled();
    });

    it("never consults the Desktop SSO fallback in production", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_DISABLED", "1");
      vi.stubEnv("AGENT_NATIVE_DISABLE_DESKTOP_SSO_FALLBACK", "0");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const readDesktopSso = vi.fn(async () => ({
        email: "desktop-owner@example.com",
        token: "desktop-sso-token",
      }));
      vi.doMock("./desktop-sso.js", () => ({
        readDesktopSso,
        writeDesktopSso: vi.fn(),
        clearDesktopSso: vi.fn(),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => undefined,
        getBetterAuthSync: () => null,
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        headers: {
          "user-agent":
            "Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.215",
        },
      });
      const socket = { remoteAddress: "127.0.0.1" };
      event.req.context = { clientAddress: "127.0.0.1" };
      event.req.ip = "127.0.0.1";
      event.node.req.socket = socket;
      event.node.req.connection = socket;

      await expect(getSession(event)).resolves.toEqual({
        email: "dev@local.test",
      });
      expect(readDesktopSso).not.toHaveBeenCalled();
    });

    it.each([
      {
        scope: "capability:visual-edit:design:design_1",
        targetPath: "/visual-edit/design_1",
      },
      {
        scope: "capability:mcp-directory-widget-read:get-document",
        targetPath: "/documents/doc-1",
      },
    ])(
      "does not promote a capability embed into the ticket owner's AuthSession ($scope)",
      async ({ scope, targetPath }) => {
        vi.stubEnv("NODE_ENV", "production");
        delete process.env.ACCESS_TOKEN;
        delete process.env.ACCESS_TOKENS;
        delete process.env.AUTH_DISABLED;

        vi.doMock("./embed-session.js", async (importOriginal) => ({
          ...(await importOriginal<object>()),
          resolveEmbedSessionFromRequest: vi.fn(async () => ({
            email: "ticket-owner@example.com",
            token: "signed-capability",
            targetPath,
            scope,
          })),
        }));
        vi.doMock("../db/client.js", () => ({
          getEnclosingTransactionDbExec: () => undefined,
          getDbExec: () => ({
            execute: vi.fn(async () => ({ rows: [] })),
          }),
          isLocalDatabase: () => true,
          retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        }));
        vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
          ...(await importOriginal<object>()),
          getBetterAuth: async () => undefined,
          getBetterAuthSync: () => null,
        }));

        const { getSession } = await import("./auth.js");

        await expect(getSession(createMockEvent())).resolves.toBeNull();
      },
    );

    it("does not fall through to cookie auth for widget app state", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.AUTH_DISABLED;

      const resolveEmbedSessionFromRequest = vi.fn(async () => ({
        email: "ticket-owner@example.com",
        token: "signed-capability",
        targetPath: "/documents/doc-1",
        scope: "capability:mcp-directory-widget-read:get-document",
      }));
      const auth = {
        handler: vi.fn(async () => new Response("{}")),
        api: {
          getSession: vi.fn(async () => ({
            user: { email: "cookie-owner@example.com" },
          })),
          signOut: vi.fn(async () => ({ headers: new Headers() })),
        },
      };

      vi.doMock("./embed-session.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        resolveEmbedSessionFromRequest,
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: vi.fn(async () => auth),
        getBetterAuthSync: vi.fn(() => auth),
        resumeIdentityRekeysForEmail: vi.fn(async () => {}),
      }));

      const { getSession } = await import("./auth.js");

      await expect(
        getSession(
          createMockEvent({
            path: "/_agent-native/application-state/navigation",
            headers: { cookie: "better-auth.session_token=cookie-session" },
          }),
        ),
      ).resolves.toBeNull();
      expect(resolveEmbedSessionFromRequest).toHaveBeenCalledOnce();
      expect(auth.api.getSession).not.toHaveBeenCalled();
    });

    it("returns a shared session when AUTH_DISABLED=1", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_DISABLED", "1");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn().mockResolvedValue({ rows: [] });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => undefined,
        getBetterAuthSync: () => null,
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent();

      expect(await getSession(event)).toEqual({ email: "dev@local.test" });
    });

    it("returns a shared session when AUTH_DISABLED=true", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_DISABLED", "true");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn().mockResolvedValue({ rows: [] });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => undefined,
        getBetterAuthSync: () => null,
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent();

      expect(await getSession(event)).toEqual({ email: "dev@local.test" });
    });

    it("does not return the AUTH_DISABLED session after this browser explicitly logs out", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_DISABLED", "1");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn().mockResolvedValue({ rows: [] });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => undefined,
        getBetterAuthSync: () => null,
      }));

      const { COOKIE_NAME, getSession } = await import("./auth.js");
      const event = createMockEvent({
        headers: {
          cookie: `${COOKIE_NAME}_auth_disabled_opt_out=1`,
        },
      });

      await expect(getSession(event)).resolves.toBeNull();
    });

    it("prefers a real Better Auth session over the AUTH_DISABLED browser opt-out", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_DISABLED", "1");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn().mockResolvedValue({ rows: [] });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuthSync: () => ({
          api: {
            getSession: vi.fn(async () => ({
              user: {
                id: "real-user",
                email: "real@example.com",
                name: "Real User",
              },
              session: { token: "real-session" },
            })),
          },
        }),
      }));

      const { COOKIE_NAME, getSession } = await import("./auth.js");
      const event = createMockEvent({
        headers: {
          cookie: `${COOKIE_NAME}_auth_disabled_opt_out=1`,
        },
      });

      await expect(getSession(event)).resolves.toMatchObject({
        email: "real@example.com",
        userId: "real-user",
        authUserId: "real-user",
        token: "real-session",
      });
    });

    it("passes Cookie from getHeader into Better Auth, not event.headers", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.AUTH_DISABLED;

      const getSessionApi = vi.fn(async ({ headers }: { headers: Headers }) => {
        expect(headers.get("cookie")).toContain(
          "__Secure-an.session_token=ba_cookie_token",
        );
        expect(headers.get("authorization")).toBeNull();
        return {
          user: {
            id: "ba-user",
            email: "ba@example.com",
            name: "BA User",
          },
          session: { token: "ba_cookie_token" },
        };
      });
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuthSync: () => ({
          api: { getSession: getSessionApi },
        }),
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        headers: {
          cookie:
            "__Secure-an.session_token=ba_cookie_token; __Secure-an.session_data=cache",
        },
      });
      event.headers = new Headers();

      await expect(getSession(event)).resolves.toMatchObject({
        email: "ba@example.com",
        userId: "ba-user",
        authUserId: "ba-user",
        token: "ba_cookie_token",
      });
      expect(getSessionApi).toHaveBeenCalledOnce();
    });

    it("initializes Better Auth when the sync instance is not ready", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.AUTH_DISABLED;

      const getSessionApi = vi.fn(async () => ({
        user: {
          id: "cold-user",
          email: "cold@example.com",
        },
        session: { token: "cold-session" },
      }));
      const getBetterAuth = vi.fn(async () => ({
        api: { getSession: getSessionApi },
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth,
        getBetterAuthSync: () => undefined,
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        headers: { cookie: "__Secure-an.session_token=cold-session" },
      });

      await expect(getSession(event)).resolves.toMatchObject({
        email: "cold@example.com",
        userId: "cold-user",
        token: "cold-session",
      });
      expect(getBetterAuth).toHaveBeenCalledOnce();
    });

    it("prefers custom getSession over AUTH_DISABLED", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_DISABLED", "1");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const authModule = await import("./auth.js");
      const app = createMockApp();
      await authModule.autoMountAuth(app, {
        getSession: async () => ({
          email: "custom@auth.com",
          userId: "custom-user-id",
          authUserId: "must-not-be-trusted",
        }),
      });

      const event = createMockEvent();
      expect(await authModule.getSession(event)).toEqual({
        email: "custom@auth.com",
        userId: "custom-user-id",
      });
    });

    it("falls back to AUTH_DISABLED when custom getSession returns null", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_DISABLED", "1");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn().mockResolvedValue({ rows: [] });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => undefined,
        getBetterAuthSync: () => null,
      }));

      const authModule = await import("./auth.js");
      const app = createMockApp();
      await authModule.autoMountAuth(app, {
        getSession: async () => null,
      });

      const event = createMockEvent();
      expect(await authModule.getSession(event)).toEqual({
        email: "dev@local.test",
      });
    });

    describe("getBrowserCookieSession", () => {
      // A login token as the desktop and mobile apps hold it.
      const LOGIN_TOKEN = "desktop-token-abc";

      function mockLoginTokenDatabase() {
        const mockExecute = vi.fn().mockImplementation(({ sql, args }: any) => {
          if (typeof sql === "string" && sql.includes('FROM "user"')) {
            return { rows: [{ email_verified: true }] };
          }
          if (
            typeof sql === "string" &&
            sql.includes("FROM sessions") &&
            args?.[0] === LOGIN_TOKEN
          ) {
            return {
              rows: [{ email: "user@gmail.com", created_at: Date.now() }],
            };
          }
          return { rows: [] };
        });
        vi.doMock("../db/client.js", () => ({
          getEnclosingTransactionDbExec: () => undefined,
          getDbExec: () => ({ execute: mockExecute }),
          isLocalDatabase: () => true,
          retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        }));
      }

      function withoutBetterAuth() {
        vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
          ...(await importOriginal<object>()),
          getBetterAuth: async () => undefined,
          getBetterAuthSync: () => null,
        }));
      }

      beforeEach(() => {
        vi.stubEnv("NODE_ENV", "production");
        delete process.env.ACCESS_TOKEN;
        delete process.env.ACCESS_TOKENS;
        delete process.env.AUTH_DISABLED;
      });

      it("reads Better Auth's session from the cookie alone", async () => {
        const getBetterAuthSession = vi.fn(async ({ headers }: any) =>
          headers.get("cookie")?.includes("an.session_token=signed-value")
            ? {
                user: { id: "user-1", email: "cookie@example.com" },
                session: { token: "browser-session" },
              }
            : null,
        );
        const auth = { api: { getSession: getBetterAuthSession } };
        vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
          ...(await importOriginal<object>()),
          getBetterAuth: async () => auth,
          getBetterAuthSync: () => auth,
        }));
        mockLoginTokenDatabase();

        const { getBrowserCookieSession } = await import("./auth.js");
        const session = await getBrowserCookieSession(
          createMockEvent({
            headers: {
              cookie: "an.session_token=signed-value",
              authorization: `Bearer ${LOGIN_TOKEN}`,
            },
          }),
        );

        expect(session).toMatchObject({
          email: "cookie@example.com",
          token: "browser-session",
        });
        const sent = getBetterAuthSession.mock.calls[0]![0].headers as Headers;
        expect([...sent.keys()]).toEqual(["cookie"]);
      });

      it("takes a login token only as the framework's session cookie", async () => {
        withoutBetterAuth();
        mockLoginTokenDatabase();

        const { getBrowserCookieSession, getSession, COOKIE_NAME } =
          await import("./auth.js");
        const bearer = () =>
          createMockEvent({
            headers: { authorization: `Bearer ${LOGIN_TOKEN}` },
          });

        await expect(getSession(bearer())).resolves.toMatchObject({
          email: "user@gmail.com",
        });
        await expect(getBrowserCookieSession(bearer())).resolves.toBeNull();
        await expect(
          getBrowserCookieSession(
            createMockEvent({ query: { _session: LOGIN_TOKEN } }),
          ),
        ).resolves.toBeNull();
        await expect(
          getBrowserCookieSession(
            createMockEvent({
              headers: { cookie: `${COOKIE_NAME}=${LOGIN_TOKEN}` },
            }),
          ),
        ).resolves.toMatchObject({ email: "user@gmail.com" });
      });

      it("ignores an embed session, in its cookie or its query token", async () => {
        withoutBetterAuth();
        mockLoginTokenDatabase();
        vi.doMock("./embed-session.js", async (importOriginal) => ({
          ...(await importOriginal<object>()),
          resolveEmbedSessionFromRequest: vi.fn(async () => ({
            email: "ticket-owner@example.com",
            token: "signed-full-scope-embed",
            targetPath: "/",
            scope: "full",
          })),
        }));

        const { getBrowserCookieSession, getSession } =
          await import("./auth.js");
        const embedded = () =>
          createMockEvent({
            path: "/_agent-native/mcp/approvals/grant",
            query: { token: "signed-full-scope-embed" },
            headers: {
              cookie: `${EMBED_SESSION_COOKIE}=signed-full-scope-embed`,
            },
          });

        await expect(getSession(embedded())).resolves.toMatchObject({
          email: "ticket-owner@example.com",
        });
        await expect(getBrowserCookieSession(embedded())).resolves.toBeNull();
      });

      it("has no session in an app whose custom resolver decides identity", async () => {
        withoutBetterAuth();
        mockLoginTokenDatabase();

        const { autoMountAuth, getBrowserCookieSession, COOKIE_NAME } =
          await import("./auth.js");
        await autoMountAuth(createMockApp(), {
          getSession: async () => ({ email: "custom@example.com" }),
        });

        await expect(
          getBrowserCookieSession(
            createMockEvent({
              headers: { cookie: `${COOKIE_NAME}=${LOGIN_TOKEN}` },
            }),
          ),
        ).resolves.toBeNull();
      });
    });

    it("accepts only active Better Auth tokens as framework cookies or bearers", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.AUTH_DISABLED;

      const database = await createTestPglite({ reuseEmptyBootstrap: true });
      try {
        await database.exec(`
          CREATE TABLE sessions (token TEXT PRIMARY KEY, email TEXT, created_at BIGINT NOT NULL);
          CREATE TABLE "user" (id TEXT PRIMARY KEY, email TEXT, email_verified BOOLEAN);
          CREATE TABLE "session" (token TEXT PRIMARY KEY, user_id TEXT, expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
          INSERT INTO "user" VALUES ('user-1', 'session@example.com', TRUE);
          INSERT INTO "session" VALUES
            ('active-token', 'user-1', NOW() + INTERVAL '1 hour'),
            ('expired-token', 'user-1', NOW() - INTERVAL '1 hour');
        `);
        vi.doMock("../db/client.js", () => ({
          getEnclosingTransactionDbExec: () => undefined,
          getDbExec: () => ({
            execute: async (
              input: string | { sql: string; args?: unknown[] },
            ) => {
              // raw-sql-ok: this test adapter forwards SQL and bound args unchanged to PGlite.
              const { sql, args } =
                typeof input === "string" ? { sql: input, args: [] } : input;
              const ledger = storeLedgerResult(sql);
              if (ledger) return ledger;
              const result = await database.query(sql, args);
              return {
                rows: result.rows,
                rowsAffected: result.affectedRows ?? 0,
              };
            },
          }),
          isLocalDatabase: () => true,
          retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        }));
        vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
          ...(await importOriginal<object>()),
          getBetterAuth: async () => ({
            api: { getSession: async () => null },
          }),
          getBetterAuthSync: () => null,
        }));
        vi.doMock("./legacy-auth-migration.js", () => ({
          resolveCanonicalUserForLegacySession: async () => null,
        }));
        vi.doMock("../org/context.js", () => ({
          resolveOrgIdForEmailViaEvent: async () => null,
        }));

        const { COOKIE_NAME, getBrowserCookieSession, getSession } =
          await import("./auth.js");
        const cookie = (token: string) =>
          createMockEvent({ headers: { cookie: `${COOKIE_NAME}=${token}` } });
        const bearer = (token: string) =>
          createMockEvent({ headers: { authorization: `Bearer ${token}` } });

        await expect(getSession(bearer("active-token"))).resolves.toMatchObject(
          {
            email: "session@example.com",
          },
        );
        await expect(getSession(bearer("expired-token"))).resolves.toBeNull();
        await expect(getSession(cookie("active-token"))).resolves.toMatchObject(
          {
            email: "session@example.com",
          },
        );
        await expect(
          getBrowserCookieSession(cookie("active-token")),
        ).resolves.toMatchObject({
          email: "session@example.com",
        });
        await expect(getSession(cookie("expired-token"))).resolves.toBeNull();
        await expect(
          getBrowserCookieSession(cookie("expired-token")),
        ).resolves.toBeNull();
      } finally {
        await database.close();
      }
    });

    it("resolves bearer legacy sessions with canonical verification state", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn().mockImplementation(({ sql, args }: any) => {
        if (typeof sql === "string" && sql.includes('FROM "user"')) {
          return { rows: [{ email_verified: true }] };
        }
        if (
          typeof sql === "string" &&
          sql.includes("SELECT") &&
          args?.[0] === "desktop-token-abc"
        ) {
          return {
            rows: [{ email: "user@gmail.com", created_at: Date.now() }],
          };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        headers: { authorization: "Bearer desktop-token-abc" },
      });

      expect(await getSession(event)).toEqual({
        email: "user@gmail.com",
        emailVerified: true,
        token: "desktop-token-abc",
      });
      expect(event.res.headers.get("set-cookie")).toBeNull();
    });

    it("resolves a connect-minted MCP OAuth bearer token to a scoped session", async () => {
      // The `agent-native connect` publish flow presents an MCP-audience OAuth
      // access token to the HTTP action surface (e.g. import-visual-plan-source).
      // It is not in the legacy `sessions` table, so getSession must honor it via
      // the shared MCP verifier and resolve the same { email, orgId } identity.
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-for-mcp-oauth-bearer");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.A2A_SECRET;

      // The token names org-123, so its owner must still be a member there.
      const mockExecute = vi.fn(async ({ sql }: { sql: string }) => {
        if (/to_regclass\('identity_retired_emails'\)/.test(sql)) {
          return { rows: [{ present: false }] };
        }
        if (/FROM org_members/.test(sql)) {
          return {
            rows: [{ role: "member", federation_removal_pending_at: null }],
          };
        }
        if (/FROM organizations/.test(sql)) {
          return { rows: [{ identity_authority: null, identity_id: null }] };
        }
        if (/FROM mcp_connect_tokens/.test(sql)) {
          return {
            rows: [
              {
                org_id: "org-123",
                owner_email: "owner@plans.test",
                kind: "personal",
                revoked_at: null,
              },
            ],
          };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      // Keep the real auth secret resolver; just take Better Auth out of the
      // chain so the negative path can't depend on its DB adapter.
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => undefined,
        getBetterAuthSync: () => null,
      }));

      const { signMcpOAuthAccessToken, MCP_OAUTH_DEFAULT_SCOPE } =
        await import("../mcp/oauth-token.js");
      const { MCP_CONNECT_OAUTH_CLIENT_ID } =
        await import("../mcp/connect-store.js");
      const token = await signMcpOAuthAccessToken({
        ownerEmail: "owner@plans.test",
        orgId: "org-123",
        orgDomain: "plans.test",
        clientId: MCP_CONNECT_OAUTH_CLIENT_ID,
        scope: MCP_OAUTH_DEFAULT_SCOPE,
        resource: "http://localhost/_agent-native/mcp",
        issuer: "http://localhost",
        jti: "jti-connect-test",
        expiresIn: "30d",
      });

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        path: "/_agent-native/actions/import-visual-plan-source",
        headers: { authorization: `Bearer ${token}` },
      });

      expect(await getSession(event)).toEqual({
        email: "owner@plans.test",
        token,
        orgId: "org-123",
      });
    });

    it("answers an action route with a retryable 503, not a 401, when the bearer's org membership cannot be checked", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-for-mcp-oauth-bearer");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.A2A_SECRET;
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => undefined);

      const mockExecute = vi.fn(
        async ({ sql, args }: { sql: string; args?: unknown[] }) => {
          if (/FROM org_members/.test(sql)) {
            throw new Error("connection terminated");
          }
          if (
            /FROM mcp_connect_tokens/.test(sql) &&
            args?.[0] === "jti-connect-unavailable-test"
          ) {
            return {
              rows: [
                {
                  org_id: "org-123",
                  owner_email: "owner@plans.test",
                  kind: "personal",
                  revoked_at: null,
                },
              ],
            };
          }
          return { rows: [] };
        },
      );
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => undefined,
        getBetterAuthSync: () => null,
      }));

      const { signMcpOAuthAccessToken, MCP_OAUTH_DEFAULT_SCOPE } =
        await import("../mcp/oauth-token.js");
      const { MCP_CONNECT_OAUTH_CLIENT_ID } =
        await import("../mcp/connect-store.js");
      const token = await signMcpOAuthAccessToken({
        ownerEmail: "owner@plans.test",
        orgId: "org-123",
        orgDomain: "plans.test",
        clientId: MCP_CONNECT_OAUTH_CLIENT_ID,
        scope: MCP_OAUTH_DEFAULT_SCOPE,
        resource: "http://localhost/_agent-native/mcp",
        issuer: "http://localhost",
        jti: "jti-connect-unavailable-test",
        expiresIn: "30d",
      });

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      const event = createMockEvent({
        path: "/_agent-native/actions/import-visual-plan-source",
        headers: { authorization: `Bearer ${token}` },
      });

      await expect(guard(event)).resolves.toEqual({
        error: "Organization membership could not be verified. Retry shortly.",
      });
      expect(event.res.status).toBe(503);
      expect(event.res.headers.get("retry-after")).toBe("5");
      consoleError.mockRestore();
    });

    it.each(["57014", "42501"])(
      "preserves bearer org-domain failure classification: %s",
      async (code) => {
        vi.stubEnv("NODE_ENV", "production");
        vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-for-mcp-oauth-bearer");
        delete process.env.ACCESS_TOKEN;
        delete process.env.ACCESS_TOKENS;
        delete process.env.A2A_SECRET;

        const mockExecute = vi.fn(
          async (query: string | { sql: string; args?: unknown[] }) => {
            const sql = typeof query === "string" ? query : query.sql;
            if (sql.includes("to_regclass('identity_retired_emails')"))
              return { rows: [{ present: false }] };
            if (/FROM organizations/.test(sql)) {
              throw Object.assign(new Error("private org domain failure"), {
                code,
              });
            }
            return { rows: [] };
          },
        );
        vi.doMock("../db/client.js", () => ({
          getEnclosingTransactionDbExec: () => undefined,
          getDbExec: () => ({ execute: mockExecute }),
          isLocalDatabase: () => true,
          retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        }));
        vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
          ...(await importOriginal<object>()),
          getBetterAuth: async () => undefined,
          getBetterAuthSync: () => null,
        }));

        const { signMcpOAuthAccessToken, MCP_OAUTH_DEFAULT_SCOPE } =
          await import("../mcp/oauth-token.js");
        const token = await signMcpOAuthAccessToken({
          ownerEmail: "owner@plans.test",
          orgDomain: "plans.test",
          clientId: "client-123",
          scope: MCP_OAUTH_DEFAULT_SCOPE,
          resource: "http://localhost/_agent-native/mcp",
          issuer: "http://localhost",
          jti: "jti-connect-domain-unavailable-test",
          expiresIn: "30d",
        });

        const { autoMountAuth } = await import("./auth.js");
        const app = createMockApp();
        await autoMountAuth(app);
        const guard = app.use.mock.calls
          .map((call: any[]) => call[0])
          .find((arg: unknown) => typeof arg === "function");
        const event = createMockEvent({
          path: "/_agent-native/actions/import-visual-plan-source",
          headers: { authorization: `Bearer ${token}` },
        });

        if (code === "57014") {
          await expect(guard(event)).resolves.toEqual({
            error:
              "Organization membership could not be verified. Retry shortly.",
          });
          expect(event.res.status).toBe(503);
          expect(event.res.headers.get("retry-after")).toBe("5");
        } else {
          await expect(guard(event)).rejects.toMatchObject({
            statusCode: 500,
            retryable: false,
            cause: expect.objectContaining({ code }),
          });
          expect(event.res.headers.get("retry-after")).toBeNull();
        }
        expect(
          mockExecute.mock.calls.some(([query]) =>
            /FROM organizations/.test(
              typeof query === "string" ? query : query.sql,
            ),
          ),
        ).toBe(true);
      },
    );

    it("answers an action route with a 401 naming why a connect token was refused", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-for-mcp-oauth-bearer");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.A2A_SECRET;

      const mockExecute = vi.fn(
        async ({ sql, args }: { sql: string; args?: unknown[] }) => {
          if (
            /FROM mcp_connect_tokens/.test(sql) &&
            args?.[0] === "jti-connect-revoked-test"
          ) {
            return {
              rows: [
                {
                  org_id: "org-123",
                  owner_email: "owner@plans.test",
                  kind: "personal",
                  revoked_at: "2026-10-06T00:00:00.000Z",
                },
              ],
            };
          }
          return { rows: [] };
        },
      );
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => undefined,
        getBetterAuthSync: () => null,
      }));

      const { signMcpOAuthAccessToken, MCP_OAUTH_DEFAULT_SCOPE } =
        await import("../mcp/oauth-token.js");
      const { MCP_CONNECT_OAUTH_CLIENT_ID } =
        await import("../mcp/connect-store.js");
      const token = await signMcpOAuthAccessToken({
        ownerEmail: "owner@plans.test",
        orgId: "org-123",
        orgDomain: "plans.test",
        clientId: MCP_CONNECT_OAUTH_CLIENT_ID,
        scope: MCP_OAUTH_DEFAULT_SCOPE,
        resource: "http://localhost/_agent-native/mcp",
        issuer: "http://localhost",
        jti: "jti-connect-revoked-test",
        expiresIn: "30d",
      });

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      const event = createMockEvent({
        path: "/_agent-native/actions/import-visual-plan-source",
        headers: { authorization: `Bearer ${token}` },
      });

      await expect(guard(event)).resolves.toEqual({
        error: "Unauthorized",
        reason: "revoked",
        message: expect.stringMatching(
          /^This token was revoked\. Reconnect at http:\/\/localhost\S*\/mcp\/connect\.$/,
        ),
      });
      expect(event.res.status).toBe(401);
    });

    it("does not resolve connect-minted MCP OAuth bearer tokens outside action routes", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-for-mcp-oauth-bearer");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.A2A_SECRET;

      const mockExecute = vi.fn().mockResolvedValue({ rows: [] });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => undefined,
        getBetterAuthSync: () => null,
      }));

      const { signMcpOAuthAccessToken, MCP_OAUTH_DEFAULT_SCOPE } =
        await import("../mcp/oauth-token.js");
      const { MCP_CONNECT_OAUTH_CLIENT_ID } =
        await import("../mcp/connect-store.js");
      const token = await signMcpOAuthAccessToken({
        ownerEmail: "owner@plans.test",
        orgId: "org-123",
        orgDomain: "plans.test",
        clientId: MCP_CONNECT_OAUTH_CLIENT_ID,
        scope: MCP_OAUTH_DEFAULT_SCOPE,
        resource: "http://localhost/_agent-native/mcp",
        issuer: "http://localhost",
        jti: "jti-connect-non-action-test",
        expiresIn: "30d",
      });

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        path: "/api/account",
        headers: { authorization: `Bearer ${token}` },
      });

      expect(await getSession(event)).toBeNull();
    });

    it("rejects an MCP OAuth bearer token bound to a different app (wrong audience)", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-for-mcp-oauth-bearer");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.A2A_SECRET;

      const mockExecute = vi.fn().mockResolvedValue({ rows: [] });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => undefined,
        getBetterAuthSync: () => null,
      }));

      const { signMcpOAuthAccessToken, MCP_OAUTH_DEFAULT_SCOPE } =
        await import("../mcp/oauth-token.js");
      const { MCP_CONNECT_OAUTH_CLIENT_ID } =
        await import("../mcp/connect-store.js");
      const token = await signMcpOAuthAccessToken({
        ownerEmail: "attacker@evil.test",
        orgId: "org-evil",
        orgDomain: "evil.test",
        clientId: MCP_CONNECT_OAUTH_CLIENT_ID,
        scope: MCP_OAUTH_DEFAULT_SCOPE,
        resource: "https://evil.example/_agent-native/mcp",
        issuer: "https://evil.example",
        jti: "jti-wrong-aud",
        expiresIn: "30d",
      });

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        path: "/_agent-native/actions/import-visual-plan-source",
        headers: { authorization: `Bearer ${token}` },
      });

      expect(await getSession(event)).toBeNull();
    });

    it("promotes _session query tokens to a session cookie", async () => {
      vi.stubEnv("NODE_ENV", "production");

      const mockExecute = vi.fn().mockImplementation(({ sql, args }: any) => {
        if (
          typeof sql === "string" &&
          sql.includes("SELECT") &&
          args?.[0] === "mobile-token-abc"
        ) {
          return {
            rows: [{ email: "user@gmail.com", created_at: Date.now() }],
          };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        query: { _session: "mobile-token-abc" },
      });

      expect(await getSession(event)).toEqual({
        email: "user@gmail.com",
        token: "mobile-token-abc",
      });
      expect(event.res.headers.get("set-cookie")).toContain("mobile-token-abc");
    });

    it("checks duplicate framework cookies until it finds a live session", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn().mockImplementation((query: any) => {
        const sql = typeof query === "string" ? query : query.sql;
        const args = typeof query === "string" ? undefined : query.args;
        if (
          typeof sql === "string" &&
          sql.includes("SELECT") &&
          args?.[0] === "fresh-token"
        ) {
          return {
            rows: [{ email: "user@gmail.com", created_at: Date.now() }],
          };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        headers: {
          cookie: "an_session=stale-token; an_session=fresh-token",
        },
      });

      expect(await getSession(event)).toEqual({
        email: "user@gmail.com",
        token: "fresh-token",
      });
      const selectedTokens = mockExecute.mock.calls
        .map(([query]) => {
          if (typeof query === "string") return undefined;
          const sql = String(query?.sql ?? "");
          if (!/FROM\s+sessions\b/i.test(sql)) return undefined;
          return query.args?.[0];
        })
        .filter(Boolean);
      expect(selectedTokens).toEqual(["stale-token", "fresh-token"]);
    });

    it("resolves a signed Better Auth cookie to the unsigned session row", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      delete process.env.AUTH_DISABLED;

      const mockExecute = vi.fn().mockImplementation((query: any) => {
        const sql = typeof query === "string" ? query : query.sql;
        const args = typeof query === "string" ? undefined : query.args;
        if (
          typeof sql === "string" &&
          sql.includes('FROM "session"') &&
          args?.[0] === "ba_unsigned_token"
        ) {
          return { rows: [{ email: "Designer@Example.COM" }] };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => undefined,
        getBetterAuthSync: () => null,
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        headers: {
          cookie:
            "an_session=ba_unsigned_token.%2Fsigned%3D; __Secure-an.session_token=ba_unsigned_token.%2Fsigned%3D",
        },
      });

      await expect(getSession(event)).resolves.toEqual({
        email: "designer@example.com",
        token: "ba_unsigned_token",
      });
    });

    it("resolves a Better Auth token stored in the framework session cookie", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn().mockImplementation((query: any) => {
        const sql = typeof query === "string" ? query : query.sql;
        const args = typeof query === "string" ? undefined : query.args;
        if (
          typeof sql === "string" &&
          sql.includes('FROM "session"') &&
          args?.[0] === "ba_session_token"
        ) {
          return { rows: [{ email: "Designer@Example.COM" }] };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      vi.doMock("./better-auth-instance.js", async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getBetterAuth: async () => undefined,
        getBetterAuthSync: () => null,
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        headers: { cookie: "an_session=ba_session_token" },
      });

      expect(await getSession(event)).toEqual({
        email: "designer@example.com",
        token: "ba_session_token",
      });
    });

    it("does not restore a shared legacy cookie on a first-party beta host", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("URL", "https://beta.calendar.agent-native.com");
      delete process.env.COOKIE_DOMAIN;
      vi.stubEnv("APP_NAME", "");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn().mockImplementation((query: any) => {
        const sql = typeof query === "string" ? query : query.sql;
        const args = typeof query === "string" ? undefined : query.args;
        if (
          typeof sql === "string" &&
          sql.includes("SELECT") &&
          args?.[0] === "legacy-token"
        ) {
          return {
            rows: [{ email: "user@gmail.com", created_at: Date.now() }],
          };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        headers: {
          cookie: "an_session=legacy-token",
          "x-forwarded-proto": "https",
        },
      });

      expect(await getSession(event)).toBeNull();
      expect(
        mockExecute.mock.calls.some(([query]) =>
          JSON.stringify(query).includes("legacy-token"),
        ),
      ).toBe(false);
      expect(event.res.headers.get("set-cookie") ?? "").not.toContain(
        "legacy-token",
      );
    });

    it("clears embed identities from host-only and legacy first-party cookie scopes", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("URL", "https://beta.calendar.agent-native.com");
      vi.stubEnv("APP_NAME", "calendar");
      delete process.env.COOKIE_DOMAIN;

      const { clearFrameworkSessionCookies } = await import("./auth.js");
      const event = createMockEvent({
        headers: { "x-forwarded-proto": "https" },
      });

      clearFrameworkSessionCookies(event);

      const setCookie = event.res.headers.get("set-cookie") ?? "";
      expect(setCookie).toContain(
        "an_embed_session=; Max-Age=0; Path=/; Secure; Partitioned; SameSite=None",
      );
      expect(setCookie).toContain(
        "an_embed_session=; Max-Age=0; Domain=.agent-native.com; Path=/; Secure; Partitioned; SameSite=None",
      );
      expect(setCookie).toContain(
        "an_session=; Max-Age=0; Domain=.agent-native.com; Path=/; Secure; Partitioned; SameSite=None",
      );
    });

    it("marks promoted cross-site session cookies secure on forwarded HTTPS requests", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.APP_URL;
      delete process.env.BETTER_AUTH_URL;

      const mockExecute = vi.fn().mockImplementation(({ sql, args }: any) => {
        if (
          typeof sql === "string" &&
          sql.includes("SELECT") &&
          args?.[0] === "desktop-token-abc"
        ) {
          return {
            rows: [{ email: "user@gmail.com", created_at: Date.now() }],
          };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => false,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        query: { _session: "desktop-token-abc" },
        headers: { "x-forwarded-proto": "https" },
      });
      delete event.node.req.headers["x-forwarded-proto"];

      expect(await getSession(event)).toEqual({
        email: "user@gmail.com",
        token: "desktop-token-abc",
      });
      const setCookie = event.res.headers.get("set-cookie") ?? "";
      expect(setCookie).toContain("desktop-token-abc");
      expect(setCookie).toContain("SameSite=None");
      expect(setCookie).toContain("Secure");
    });

    it("falls through to _session query param when custom getSession returns null", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn().mockImplementation(({ sql, args }: any) => {
        if (
          typeof sql === "string" &&
          sql.includes("SELECT") &&
          args?.[0] === "mobile-token-abc"
        ) {
          return {
            rows: [{ email: "user@gmail.com", created_at: Date.now() }],
          };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const authModule = await import("./auth.js");

      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const app = createMockApp();
      await authModule.autoMountAuth(app, {
        getSession: async () => null,
      });
      logSpy.mockRestore();

      const event = createMockEvent({
        query: { _session: "mobile-token-abc" },
      });
      const session = await authModule.getSession(event);

      expect(session).toEqual({
        email: "user@gmail.com",
        token: "mobile-token-abc",
      });
    });

    it("uses custom getSession result when it returns a session", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const authModule = await import("./auth.js");

      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const app = createMockApp();
      await authModule.autoMountAuth(app, {
        getSession: async () => ({ email: "custom@auth.com" }),
      });
      logSpy.mockRestore();

      const event = createMockEvent({ query: { _session: "some-token" } });
      const session = await authModule.getSession(event);

      expect(session).toEqual({ email: "custom@auth.com" });
    });

    it("backfills orgId from org_members for a single-membership user", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn().mockImplementation((query: any) => {
        const sql = String(query?.sql ?? "");
        const args = query?.args ?? [];
        if (/FROM\s+sessions\b/i.test(sql) && args[0] === "token-abc") {
          return {
            rows: [{ email: "user@gmail.com", created_at: Date.now() }],
          };
        }
        if (/FROM\s+org_members\b/i.test(sql) && args[0] === "user@gmail.com") {
          return { rows: [{ org_id: "org-solo" }] };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        headers: { authorization: "Bearer token-abc" },
      });

      expect(await getSession(event)).toEqual({
        email: "user@gmail.com",
        token: "token-abc",
        orgId: "org-solo",
      });
    });

    it("honors active-org-id user setting for a multi-membership user", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;

      const mockExecute = vi.fn().mockImplementation((query: any) => {
        const sql = String(query?.sql ?? "");
        const args = query?.args ?? [];
        if (/FROM\s+sessions\b/i.test(sql) && args[0] === "token-multi") {
          return {
            rows: [{ email: "user@gmail.com", created_at: Date.now() }],
          };
        }
        if (/FROM\s+org_members\b/i.test(sql) && args[0] === "user@gmail.com") {
          return { rows: [{ org_id: "org-a" }, { org_id: "org-b" }] };
        }
        if (
          /FROM\s+(?:public\.)?settings\b/i.test(sql) &&
          args[0] === "u:user@gmail.com:active-org-id"
        ) {
          return { rows: [{ value: JSON.stringify({ orgId: "org-b" }) }] };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { getSession } = await import("./auth.js");
      const event = createMockEvent({
        headers: { authorization: "Bearer token-multi" },
      });

      expect(await getSession(event)).toEqual({
        email: "user@gmail.com",
        token: "token-multi",
        orgId: "org-b",
      });
    });
  });

  describe("safeReturnPath", () => {
    async function load() {
      const m = await import("./auth.js");
      return m.safeReturnPath;
    }

    it("returns '/' for null / empty / missing input", async () => {
      const safeReturnPath = await load();
      expect(safeReturnPath(null)).toBe("/");
      expect(safeReturnPath(undefined)).toBe("/");
      expect(safeReturnPath("")).toBe("/");
    });

    it("preserves a same-origin path", async () => {
      const safeReturnPath = await load();
      expect(safeReturnPath("/share/abc")).toBe("/share/abc");
      expect(safeReturnPath("/share/abc?x=1&y=2")).toBe("/share/abc?x=1&y=2");
      expect(safeReturnPath("/share/abc#section")).toBe("/share/abc#section");
      expect(safeReturnPath("/")).toBe("/");
    });

    it("blocks network-path references (//evil.com/...)", async () => {
      const safeReturnPath = await load();
      expect(safeReturnPath("//evil.com/path")).toBe("/");
      expect(safeReturnPath("//evil.com")).toBe("/");
    });

    it("blocks backslash-bypass that WHATWG normalises to //", async () => {
      const safeReturnPath = await load();
      expect(safeReturnPath("/\\evil.com/path")).toBe("/");
      expect(safeReturnPath("\\\\evil.com/path")).toBe("/");
    });

    it("blocks absolute URLs and non-http schemes", async () => {
      const safeReturnPath = await load();
      expect(safeReturnPath("https://evil.com/path")).toBe("/");
      expect(safeReturnPath("http://evil.com/path")).toBe("/");
      expect(safeReturnPath("javascript:alert(1)")).toBe("/");
      expect(safeReturnPath("data:text/html,<x>")).toBe("/");
    });

    it("rejects control characters (header-injection defence)", async () => {
      const safeReturnPath = await load();
      expect(safeReturnPath("/foo\r\nLocation: /evil")).toBe("/");
      expect(safeReturnPath("/foo\nbar")).toBe("/");
      expect(safeReturnPath("/foo\tbar")).toBe("/");
      expect(safeReturnPath("/foo\x00bar")).toBe("/");
    });

    it("rejects scheme-changing absolute URLs even on same hostname", async () => {
      const safeReturnPath = await load();
      expect(safeReturnPath("https://safe-base.invalid/foo")).toBe("/");
    });

    it("strips host parts and returns just path/search/hash", async () => {
      const safeReturnPath = await load();
      expect(safeReturnPath("/foo?bar=1#baz")).toBe("/foo?bar=1#baz");
    });

    it("collapses a return that points back at the sign-in page (loop guard)", async () => {
      const safeReturnPath = await load();
      expect(safeReturnPath("/_agent-native/sign-in")).toBe("/");
      expect(safeReturnPath("/_agent-native/sign-in?return=%2Finbox")).toBe(
        "/",
      );
      expect(safeReturnPath("/mail/_agent-native/sign-in")).toBe("/");
      expect(
        safeReturnPath(
          "/mail/_agent-native/sign-in?return=%252Fmail%252F_agent-native%252Fsign-in",
        ),
      ).toBe("/");
      expect(safeReturnPath("/mail/inbox?label=important")).toBe(
        "/mail/inbox?label=important",
      );
    });
  });

  describe("OAuth return URLs", () => {
    it("allows the configured local workspace gateway but rejects other absolute returns", async () => {
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "http://127.0.0.1:8080/");
      const { safeOAuthReturnUrl } = await import("./oauth-return-url.js");

      expect(safeOAuthReturnUrl("http://127.0.0.1:8080/dispatch")).toBe(
        "http://127.0.0.1:8080/dispatch",
      );
      expect(safeOAuthReturnUrl("/todo")).toBe("/todo");
      expect(safeOAuthReturnUrl("https://evil.example/todo")).toBe("/");
      expect(safeOAuthReturnUrl("http://127.0.0.1:9090/dispatch")).toBe("/");
    });

    it("allows the active Builder preview proxy origin when supplied by the auth request", async () => {
      const { safeOAuthReturnUrl } = await import("./oauth-return-url.js");
      const previewOrigin =
        "https://940ebc5a83164aa6a37dde445e494f3a-electric-cliff-2caez1jb.builderio.xyz";

      expect(
        safeOAuthReturnUrl(
          `${previewOrigin}/dispatch?builder.preview=interact`,
        ),
      ).toBe("/");
      expect(
        safeOAuthReturnUrl(
          `${previewOrigin}/dispatch?builder.preview=interact`,
          { allowedOrigins: [previewOrigin] },
        ),
      ).toBe(`${previewOrigin}/dispatch?builder.preview=interact`);
      expect(
        safeOAuthReturnUrl(
          "https://other-electric-cliff.builderio.xyz/dispatch",
          { allowedOrigins: [previewOrigin] },
        ),
      ).toBe("/");
    });

    it("can bridge a hosted OAuth session back to the local workspace gateway", async () => {
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "http://127.0.0.1:8080/");
      const { appendSessionToOAuthReturnUrl } =
        await import("./oauth-return-url.js");

      expect(
        appendSessionToOAuthReturnUrl(
          "http://127.0.0.1:8080/dispatch?builder.preview=interact",
          "session-token",
        ),
      ).toBe(
        "http://127.0.0.1:8080/dispatch?builder.preview=interact&_session=session-token",
      );
      expect(appendSessionToOAuthReturnUrl("/dispatch", "session-token")).toBe(
        "/dispatch",
      );
    });

    it("can bridge a hosted OAuth session back to a Builder preview proxy URL", async () => {
      const { appendSessionToOAuthReturnUrl } =
        await import("./oauth-return-url.js");
      const previewUrl =
        "https://940ebc5a83164aa6a37dde445e494f3a-electric-cliff-2caez1jb.builderio.xyz/dispatch?builder.preview=interact";

      expect(appendSessionToOAuthReturnUrl(previewUrl, "session-token")).toBe(
        `${previewUrl}&_session=session-token`,
      );
    });
  });

  describe("OAuth state returnUrl round-trip", () => {
    beforeEach(() => {
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "test-signing-key-do-not-use");
    });

    it("encodes and decodes returnUrl through signed state", async () => {
      const { encodeOAuthState, decodeOAuthState } =
        await import("./google-oauth.js");
      const state = encodeOAuthState(
        "http://x/cb",
        undefined,
        false,
        false,
        undefined,
        "/share/abc?x=1",
      );
      const decoded = decodeOAuthState(state, "http://x/cb");
      expect(decoded.returnUrl).toBe("/share/abc?x=1");
    });

    it("encodes and decodes app id through signed state for frame routing", async () => {
      const { encodeOAuthState, decodeOAuthState } =
        await import("./google-oauth.js");
      const state = encodeOAuthState({
        redirectUri: "http://x/cb",
        app: "mail",
      });
      const decoded = decodeOAuthState(state, "http://x/cb");
      expect(decoded.app).toBe("mail");
    });

    it("carries MCP signup attribution and browser ids only through signed state", async () => {
      const { encodeOAuthState, decodeOAuthState } =
        await import("./google-oauth.js");
      const state = encodeOAuthState({
        redirectUri: "http://x/cb",
        signupAttribution: { utm_source: "example" },
        signupAnonymousId: "anon_mcp_1",
        signupSessionId: "session_mcp_1",
        mcpSignupAttribution: {
          vendorHint: "openai",
          anonymousId: "anon_mcp_1",
          sessionId: "session_mcp_1",
        },
      });

      expect(decodeOAuthState(state, "http://x/cb")).toMatchObject({
        signupAttribution: { utm_source: "example" },
        signupAnonymousId: "anon_mcp_1",
        signupSessionId: "session_mcp_1",
        mcpSignupAttribution: {
          vendorHint: "openai",
          anonymousId: "anon_mcp_1",
          sessionId: "session_mcp_1",
        },
      });
      const [stateData, stateSignature] = state.split(".");
      expect(
        decodeOAuthState(
          `${stateData.slice(0, -1)}X.${stateSignature}`,
          "http://x/cb",
        ).ok,
      ).toBe(false);
    });

    it("encodes and decodes native mobile intent through signed state", async () => {
      const { encodeOAuthState, decodeOAuthState } =
        await import("./google-oauth.js");
      const state = encodeOAuthState({
        redirectUri: "http://x/cb",
        mobile: true,
      });
      const decoded = decodeOAuthState(state, "http://x/cb");
      expect(decoded.mobile).toBe(true);
    });

    it("encodes and decodes the bound native WebView callback intent", async () => {
      const { encodeOAuthState, decodeOAuthState } =
        await import("./google-oauth.js");
      const state = encodeOAuthState({
        redirectUri: "http://x/cb",
        desktop: true,
        desktopWebview: true,
        flowId: "bound-flow",
        returnUrl: "/?desktop_auth=complete",
      });
      const decoded = decodeOAuthState(state, "http://x/cb");
      expect(decoded.desktopWebview).toBe(true);
      expect(decoded.flowId).toBe("bound-flow");
      expect(decoded.returnUrl).toBe("/?desktop_auth=complete");
    });

    it("encodes and decodes org id through signed state for scoped OAuth credentials", async () => {
      const { encodeOAuthState, decodeOAuthState } =
        await import("./google-oauth.js");
      const state = encodeOAuthState({
        redirectUri: "http://x/cb",
        owner: "owner@example.com",
        orgId: "org-123",
      });
      const decoded = decodeOAuthState(state, "http://x/cb");
      expect(decoded.owner).toBe("owner@example.com");
      expect(decoded.orgId).toBe("org-123");
    });

    it("produces undefined returnUrl when none was encoded (backwards compat)", async () => {
      const { encodeOAuthState, decodeOAuthState } =
        await import("./google-oauth.js");
      const state = encodeOAuthState("http://x/cb");
      const decoded = decodeOAuthState(state, "http://x/cb");
      expect(decoded.returnUrl).toBeUndefined();
    });

    it("rejects tampered state — mutated payload fails HMAC", async () => {
      const { encodeOAuthState, decodeOAuthState } =
        await import("./google-oauth.js");
      const state = encodeOAuthState(
        "http://x/cb",
        undefined,
        false,
        false,
        undefined,
        "/safe",
      );
      const dotIdx = state.lastIndexOf(".");
      const data = state.slice(0, dotIdx);
      const sig = state.slice(dotIdx + 1);
      const tampered = data.slice(0, -1) + "X" + "." + sig;
      const decoded = decodeOAuthState(tampered, "http://x/fallback");
      expect(decoded.redirectUri).toBe("http://x/fallback");
      expect(decoded.returnUrl).toBeUndefined();
    });

    it("decodes returnUrl as raw string — same-origin validation runs at the consumer", async () => {
      const { encodeOAuthState, decodeOAuthState } =
        await import("./google-oauth.js");
      const state = encodeOAuthState(
        "http://x/cb",
        undefined,
        false,
        false,
        undefined,
        "//evil.com/path",
      );
      const decoded = decodeOAuthState(state, "http://x/cb");
      expect(decoded.returnUrl).toBe("//evil.com/path");
      const { safeReturnPath } = await import("./auth.js");
      expect(safeReturnPath(decoded.returnUrl)).toBe("/");
    });
  });

  describe("onboarding Google sign-in", () => {
    it("passes OAuth configuration to the injected auth renderer", async () => {
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client-id");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-client-secret");
      vi.stubEnv("APP_URL", "https://agent-workspace.builder.io");

      const { getOnboardingHtml: renderOnboardingHtml } =
        await import("./onboarding-html.js");
      const getOnboardingHtml = withAuthPageRenderer(renderOnboardingHtml);
      const html = getOnboardingHtml({ googleOnly: true });
      const data = readAuthPageData(html);

      expect(data).toMatchObject({
        googleOnly: true,
        showGoogle: true,
        googleAuthMode: "auto",
        publicOAuthOrigin: "https://agent-workspace.builder.io",
        workspaceGatewayReturnOrigin: "",
      });
      expect(html).toContain('<main data-auth-view="googleOnly" />');
      expect(html).toContain('src="/assets/auth-client.js"');
    });

    // Mounts what createGoogleAuthPlugin hands core's plugin and returns the
    // guard, which serves the signed-out sign-in page.
    async function mountGoogleAuthPlugin(
      renderSignInPage: (props: AuthPageProps) => string | undefined,
    ) {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("BETTER_AUTH_SECRET", "login-page-secret");
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client-id");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-client-secret");
      vi.stubEnv("APP_URL", "https://agent-workspace.builder.io");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
      }));
      const createAuthPlugin = vi.fn((options: any) => options);
      vi.doMock("./auth-plugin.js", () => ({ createAuthPlugin }));

      const { createGoogleAuthPlugin } =
        await import("./google-auth-plugin.js");
      createGoogleAuthPlugin({ renderSignInPage });
      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app, createAuthPlugin.mock.calls[0]![0]);

      const guard = app.use.mock.calls
        .map((call: any[]) => call[0])
        .find((arg: unknown) => typeof arg === "function");
      expect(guard).toBeTypeOf("function");
      return async (path: string) => {
        const result = await guard(createMockEvent({ path }));
        expect(result).toBeInstanceOf(Response);
        return (result as Response).text();
      };
    }

    it("passes OAuth debug configuration through the minimal Google auth plugin page", async () => {
      const loadPage = await mountGoogleAuthPlugin(renderAuthPage);

      const loginHtml = await loadPage("/");
      expect(readAuthPageData(loginHtml)).toMatchObject({
        googleOnly: true,
        showGoogle: true,
        publicOAuthOrigin: "https://agent-workspace.builder.io",
        workspaceGatewayReturnOrigin: "",
      });
      expect(loginHtml).toContain('<main data-auth-view="googleOnly" />');
      expect(loginHtml).toContain('src="/assets/auth-client.js"');
    });

    it("server-renders the Google auth plugin page with a renderer that loads after startup", async () => {
      let loaded = false;
      const lazyRenderer = vi.fn((props: AuthPageProps) =>
        loaded ? renderAuthPage(props) : undefined,
      );
      const loadPage = await mountGoogleAuthPlugin(lazyRenderer);
      expect(lazyRenderer).not.toHaveBeenCalled();

      loaded = true;
      const loginHtml = await loadPage("/login");
      expect(loginHtml).toContain('<main data-auth-view="googleOnly" />');
      expect(loginHtml).not.toContain('data-agent-native-auth-fallback="true"');
    });

    it("defaults googleAuthMode to 'auto' and honors explicit overrides + env var", async () => {
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client-id");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-client-secret");
      const { getOnboardingHtml: renderOnboardingHtml } =
        await import("./onboarding-html.js");
      const getOnboardingHtml = withAuthPageRenderer(renderOnboardingHtml);

      const auto = getOnboardingHtml({ googleOnly: true });
      expect(readAuthPageData(auto).googleAuthMode).toBe("auto");

      const popup = getOnboardingHtml({
        googleOnly: true,
        googleAuthMode: "popup",
      });
      expect(readAuthPageData(popup).googleAuthMode).toBe("popup");

      vi.stubEnv("GOOGLE_AUTH_MODE", "redirect");
      const fromEnv = getOnboardingHtml({ googleOnly: true });
      expect(readAuthPageData(fromEnv).googleAuthMode).toBe("redirect");

      const explicitWins = getOnboardingHtml({
        googleOnly: true,
        googleAuthMode: "popup",
      });
      expect(readAuthPageData(explicitWins).googleAuthMode).toBe("popup");
    });

    it("uses sign-in copy when only Google auth is enabled", async () => {
      vi.stubEnv("GOOGLE_CLIENT_ID", "google-client-id");
      vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-client-secret");
      const { getOnboardingHtml: renderOnboardingHtml } =
        await import("./onboarding-html.js");
      const getOnboardingHtml = withAuthPageRenderer(renderOnboardingHtml);
      const html = getOnboardingHtml({ googleOnly: true });
      const data = readAuthPageData(html);

      expect(data).toMatchObject({
        initialView: "googleOnly",
        googleOnly: true,
        showGoogle: true,
      });
    });

    it("keeps app branding and auth assets under APP_BASE_PATH", async () => {
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      const { getOnboardingHtml: renderOnboardingHtml } =
        await import("./onboarding-html.js");
      const getOnboardingHtml = withAuthPageRenderer(renderOnboardingHtml);
      const html = getOnboardingHtml({
        marketing: {
          appName: "Dispatch",
          tagline: "Coordinate the workspace",
        },
      });

      expect(readAuthPageData(html).appName).toBe("Dispatch");
      expect(html).toContain('href="/dispatch/icon-180.svg"');
      expect(html).not.toContain("/dispatch/auth-marketing/");
    });

    it("renders app marketing beside Google sign-in", async () => {
      const { getOnboardingHtml: renderOnboardingHtml } =
        await import("./onboarding-html.js");
      const getOnboardingHtml = withAuthPageRenderer(renderOnboardingHtml);
      const html = getOnboardingHtml({
        marketing: {
          appName: "Agent-Native Mail",
          tagline: "Manage email with an agent.",
        },
      });

      expect(readAuthPageData(html).marketing).toMatchObject({
        appName: "Agent-Native Mail",
        tagline: "Manage email with an agent.",
      });
    });

    it("defaults the active tab from the login or signup path", async () => {
      const { getOnboardingHtml: renderOnboardingHtml } =
        await import("./onboarding-html.js");
      const getOnboardingHtml = withAuthPageRenderer(renderOnboardingHtml);

      expect(
        readAuthPageData(getOnboardingHtml({ requestPath: "/login" }))
          .initialView,
      ).toBe("login");
      expect(
        readAuthPageData(getOnboardingHtml({ requestPath: "/signup" }))
          .initialView,
      ).toBe("signup");
    });
  });

  describe("onboarding signup verification flow", () => {
    it("passes signup state to the injected auth renderer", async () => {
      const { getOnboardingHtml: renderOnboardingHtml } =
        await import("./onboarding-html.js");
      const getOnboardingHtml = withAuthPageRenderer(renderOnboardingHtml);
      const html = getOnboardingHtml();

      expect(readAuthPageData(html)).toMatchObject({
        authMode: "password",
        initialView: "signup",
      });
      expect(html).toContain('src="/assets/auth-client.js"');
      expect(html).not.toContain(
        "Account created! Check your email to verify, then sign in.",
      );
    });

    it("keeps auth data in the serialized shell instead of inline response logic", async () => {
      const { getOnboardingHtml: renderOnboardingHtml } =
        await import("./onboarding-html.js");
      const getOnboardingHtml = withAuthPageRenderer(renderOnboardingHtml);
      const html = getOnboardingHtml();

      expect(html).toContain(
        'type="application/json" id="agent-native-auth-data"',
      );
      expect(readAuthPageData(html).initialView).toBe("signup");
    });

    it("silently signs in after verification completes outside the app", async () => {
      const { getOnboardingHtml: renderOnboardingHtml } =
        await import("./onboarding-html.js");
      const getOnboardingHtml = withAuthPageRenderer(renderOnboardingHtml);
      const html = getOnboardingHtml({ requestPath: "/sign-in?verified=1" });

      expect(readAuthPageData(html).initialView).toBe("login");
      expect(html).toContain('<main data-auth-view="login" />');
      expect(html).toContain('src="/assets/auth-client.js"');
    });

    it("keeps the auth client bundle available for verification flows", async () => {
      const { getOnboardingHtml: renderOnboardingHtml } =
        await import("./onboarding-html.js");
      const getOnboardingHtml = withAuthPageRenderer(renderOnboardingHtml);
      const html = getOnboardingHtml();

      expect(html).toContain('src="/assets/auth-client.js"');
      expect(readAuthPageData(html).initialView).toBe("signup");
    });
  });

  describe("OAuth session creation", () => {
    it.each([
      { isNewUser: true, shouldSetCookie: true },
      { isNewUser: false, shouldSetCookie: false },
      { isNewUser: undefined, shouldSetCookie: true },
    ])(
      "sets first-run onboarding unless trackSignup.isNewUser is false",
      async ({ isNewUser, shouldSetCookie }) => {
        vi.stubEnv("NODE_ENV", "production");
        vi.stubEnv("BETTER_AUTH_SECRET", "test-auth-secret");

        const mockExecute = vi.fn(async () => ({ rows: [] }));
        vi.doMock("../db/client.js", () => ({
          getEnclosingTransactionDbExec: () => undefined,
          getDbExec: () => ({ execute: mockExecute }),
          isLocalDatabase: () => false,
          retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        }));
        vi.doMock("./better-auth-instance.js", () => ({
          getAuthSecret: vi.fn(() => "test-auth-secret"),
          getBetterAuth: vi.fn(),
          getBetterAuthSync: vi.fn(),
          getBetterAuthUserIdForEmail: vi.fn(async () => "better-auth-user-id"),
          hasBetterAuthUserEmail: vi.fn(async () => false),
          trackSignupEvent: vi.fn(async () => {}),
        }));

        const { createOAuthSession } = await import("./google-oauth.js");
        const event = createMockEvent({
          headers: { "x-forwarded-proto": "https" },
        });

        await createOAuthSession(event, "user@gmail.com", {
          hasProductionSession: false,
          trackSignup: {
            authProvider: "google",
            isNewUser,
          },
        });

        const setCookie = event.res.headers.get("set-cookie") ?? "";
        expect(setCookie.includes(`${FIRST_RUN_ONBOARDING_COOKIE}=1`)).toBe(
          shouldSetCookie,
        );
      },
      20_000,
    );

    it("uses cross-site cookie attributes for HTTPS Google sign-in sessions", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("BETTER_AUTH_SECRET", "test-auth-secret");

      const mockExecute = vi.fn(async () => ({ rows: [] }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => false,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { createOAuthSession } = await import("./google-oauth.js");
      const event = createMockEvent({
        headers: { "x-forwarded-proto": "https" },
      });
      delete event.node.req.headers["x-forwarded-proto"];

      const result = await createOAuthSession(event, "user@gmail.com", {
        hasProductionSession: false,
      });

      expect(result.sessionToken).toBeTypeOf("string");
      const setCookie = event.res.headers.get("set-cookie") ?? "";
      expect(setCookie).toContain(result.sessionToken);
      expect(setCookie).toContain("SameSite=None");
      expect(setCookie).toContain("Secure");
      expect(setCookie).not.toContain(`${FIRST_RUN_ONBOARDING_COOKIE}=1`);
    });

    it("clears stale host-only cookies before setting a custom-domain shared session", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("COOKIE_DOMAIN", ".example.com");
      vi.stubEnv("APP_NAME", "slides");
      vi.stubEnv("BETTER_AUTH_SECRET", "test-auth-secret");

      const mockExecute = vi.fn(async () => ({ rows: [] }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => false,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { createOAuthSession } = await import("./google-oauth.js");
      const event = createMockEvent({
        headers: {
          "x-forwarded-proto": "https",
          host: "slides.example.com",
        },
      });

      const result = await createOAuthSession(event, "user@gmail.com", {
        hasProductionSession: false,
      });

      const setCookie = event.res.headers.get("set-cookie") ?? "";
      expect(setCookie).toContain("an_session=");
      expect(setCookie).toContain("Max-Age=0");
      expect(setCookie).toContain("Domain=.example.com");
      expect(setCookie).toContain(result.sessionToken);
      expect(setCookie).toContain("an_session_slides=");
    });

    it("tracks a first-time Google OAuth session as a signup with first-touch attribution", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("APP_NAME", "plan");

      const mockExecute = vi.fn(async (query: { sql?: string } | string) => {
        const sql = typeof query === "string" ? query : query.sql || "";
        if (/SELECT 1 FROM sessions WHERE email = \?/i.test(sql)) {
          return { rows: [] };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => false,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const trackSignupEvent = vi.fn(async () => {});
      const getBetterAuthUserIdForEmail = vi.fn(
        async () => "better-auth-user-id",
      );
      const hasBetterAuthUserEmail = vi.fn(async () => false);
      vi.doMock("./better-auth-instance.js", () => ({
        getAuthSecret: vi.fn(() => "test-auth-secret"),
        getBetterAuth: vi.fn(),
        getBetterAuthSync: vi.fn(),
        getBetterAuthUserIdForEmail,
        hasBetterAuthUserEmail,
        trackSignupEvent,
      }));

      const { createOAuthSession } = await import("./google-oauth.js");
      const firstTouch = encodeURIComponent(
        JSON.stringify({
          ref: "plan_share",
          via: "owner_42",
          utm_source: "social",
          landing_path: "/p/example",
          landing_referrer: "t.co",
        }),
      );
      const event = createMockEvent({
        headers: {
          "x-forwarded-proto": "https",
          "x-country": "US",
          cookie: `an_ft=${firstTouch}; an_aid=anon_google_1; an_sid=session_google_1`,
        },
      });

      await createOAuthSession(event, "user@gmail.com", {
        hasProductionSession: false,
        trackSignup: {
          authProvider: "google",
          authUserId: "google-user-1",
          name: "Google User",
        },
      });

      expect(hasBetterAuthUserEmail).toHaveBeenCalledWith("user@gmail.com");
      expect(getBetterAuthUserIdForEmail).toHaveBeenCalledWith(
        "user@gmail.com",
      );
      expect(trackSignupEvent).toHaveBeenCalledWith({
        authProvider: "google",
        origin: "google_oauth",
        signupMethod: "google",
        authUserId: "better-auth-user-id",
        email: "user@gmail.com",
        emailVerified: true,
        name: "Google User",
        attribution: {
          referral_source: "plan_share",
          referrer_user: "owner_42",
          utm_source: "social",
          first_touch_path: "/p/example",
          landing_referrer: "t.co",
        },
        anonymousId: "anon_google_1",
        sessionId: "session_google_1",
        consent: { performance: "allowed", targeting: "allowed" },
      });
    });

    it("tracks Google OAuth signup with signed state attribution when callback cookies are absent", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("APP_NAME", "plan");

      const mockExecute = vi.fn(async (query: { sql?: string } | string) => {
        const sql = typeof query === "string" ? query : query.sql || "";
        if (/SELECT 1 FROM sessions WHERE email = \?/i.test(sql)) {
          return { rows: [] };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => false,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const trackSignupEvent = vi.fn(async () => {});
      const hasBetterAuthUserEmail = vi.fn(async () => false);
      vi.doMock("./better-auth-instance.js", () => ({
        getAuthSecret: vi.fn(() => "test-auth-secret"),
        getBetterAuth: vi.fn(),
        getBetterAuthSync: vi.fn(),
        getBetterAuthUserIdForEmail: vi.fn(async () => "better-auth-user-id"),
        hasBetterAuthUserEmail,
        trackSignupEvent,
      }));

      const { createOAuthSession } = await import("./google-oauth.js");
      const event = createMockEvent({
        headers: { "x-forwarded-proto": "https", "x-country": "US" },
      });

      await createOAuthSession(event, "user@gmail.com", {
        hasProductionSession: false,
        desktop: true,
        trackSignup: {
          authProvider: "google",
          authUserId: "google-user-1",
          name: "Google User",
          attribution: {
            referral_source: "docs",
            referrer_user: "owner_123",
            utm_source: "newsletter",
            first_touch_path: "/docs/actions",
          },
          signupAnonymousId: "anon_state_1",
          signupSessionId: "session_state_1",
          mcpSignupAttribution: {
            vendor: "openai",
            anonymousId: "anon_state_1",
            sessionId: "session_state_1",
          },
        },
      });

      expect(trackSignupEvent).toHaveBeenCalledWith({
        authProvider: "google",
        origin: "mcp_oauth",
        signupMethod: "google",
        authUserId: "better-auth-user-id",
        email: "user@gmail.com",
        emailVerified: true,
        name: "Google User",
        attribution: {
          referral_source: "docs",
          referrer_user: "owner_123",
          utm_source: "newsletter",
          first_touch_path: "/docs/actions",
          $mcp_vendor_client_hint: "openai",
        },
        anonymousId: "anon_state_1",
        sessionId: "session_state_1",
        consent: { performance: "allowed", targeting: "allowed" },
      });
    });

    it("drops signed Google OAuth visitor ids when callback performance consent is denied", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("APP_NAME", "plan");

      const mockExecute = vi.fn(async (query: { sql?: string } | string) => {
        const sql = typeof query === "string" ? query : query.sql || "";
        if (/SELECT 1 FROM sessions WHERE email = \?/i.test(sql)) {
          return { rows: [] };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => false,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const trackSignupEvent = vi.fn(async () => {});
      vi.doMock("./better-auth-instance.js", () => ({
        getAuthSecret: vi.fn(() => "test-auth-secret"),
        getBetterAuth: vi.fn(),
        getBetterAuthSync: vi.fn(),
        getBetterAuthUserIdForEmail: vi.fn(async () => "better-auth-user-id"),
        hasBetterAuthUserEmail: vi.fn(async () => false),
        trackSignupEvent,
      }));

      const { createOAuthSession } = await import("./google-oauth.js");
      const event = createMockEvent({
        headers: {
          "x-forwarded-proto": "https",
          cookie: "an_consent=1.p0.t0",
        },
      });

      await createOAuthSession(event, "user@gmail.com", {
        hasProductionSession: false,
        trackSignup: {
          authProvider: "google",
          authUserId: "google-user-1",
          name: "Google User",
          attribution: { first_touch_path: "/mcp/oauth/authorize" },
          signupAnonymousId: "anon_state_denied",
          signupSessionId: "session_state_denied",
          mcpSignupAttribution: {
            vendor: "openai",
            anonymousId: "anon_state_denied",
            sessionId: "session_state_denied",
          },
        },
      });

      expect(trackSignupEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          origin: "mcp_oauth",
          anonymousId: undefined,
          sessionId: undefined,
          consent: { performance: "withheld", targeting: "withheld" },
        }),
      );
      expect(trackSignupEvent.mock.calls[0]?.[0].attribution).toBeUndefined();
    });

    it("drops signed first touch and MCP vendor after targeting consent is revoked", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("APP_NAME", "plan");

      const mockExecute = vi.fn(async (query: { sql?: string } | string) => {
        const sql = typeof query === "string" ? query : query.sql || "";
        if (/SELECT 1 FROM sessions WHERE email = \?/i.test(sql)) {
          return { rows: [] };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => false,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const trackSignupEvent = vi.fn(async () => {});
      vi.doMock("./better-auth-instance.js", () => ({
        getAuthSecret: vi.fn(() => "test-auth-secret"),
        getBetterAuth: vi.fn(),
        getBetterAuthSync: vi.fn(),
        getBetterAuthUserIdForEmail: vi.fn(async () => "better-auth-user-id"),
        hasBetterAuthUserEmail: vi.fn(async () => false),
        trackSignupEvent,
      }));

      const { createOAuthSession } = await import("./google-oauth.js");
      const event = createMockEvent({
        headers: {
          "x-forwarded-proto": "https",
          cookie: "an_consent=1.p1.t0",
        },
      });

      await createOAuthSession(event, "user@gmail.com", {
        hasProductionSession: false,
        trackSignup: {
          authProvider: "google",
          authUserId: "google-user-1",
          attribution: {
            utm_source: "newsletter",
            first_touch_path: "/mcp/oauth/authorize",
          },
          signupAnonymousId: "anon_state_targeting_revoked",
          signupSessionId: "session_state_targeting_revoked",
          mcpSignupAttribution: {
            vendor: "openai",
            anonymousId: "anon_state_targeting_revoked",
            sessionId: "session_state_targeting_revoked",
            firstTouchPathAllowed: true,
          },
        },
      });

      expect(trackSignupEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          origin: "mcp_oauth",
          attribution: undefined,
          anonymousId: "anon_state_targeting_revoked",
          sessionId: "session_state_targeting_revoked",
          consent: { performance: "allowed", targeting: "withheld" },
        }),
      );
    });

    it("does not track Google OAuth signup for an existing legacy session email", async () => {
      vi.stubEnv("NODE_ENV", "production");

      const mockExecute = vi.fn(async (query: { sql?: string } | string) => {
        const sql = typeof query === "string" ? query : query.sql || "";
        if (/SELECT 1 FROM sessions WHERE email = \?/i.test(sql)) {
          return { rows: [{ exists: 1 }] };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => false,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const trackSignupEvent = vi.fn(async () => {});
      const hasBetterAuthUserEmail = vi.fn(async () => false);
      vi.doMock("./better-auth-instance.js", () => ({
        getAuthSecret: vi.fn(() => "test-auth-secret"),
        getBetterAuth: vi.fn(),
        getBetterAuthSync: vi.fn(),
        getBetterAuthUserIdForEmail: vi.fn(async () => "better-auth-user-id"),
        hasBetterAuthUserEmail,
        trackSignupEvent,
      }));

      const { createOAuthSession } = await import("./google-oauth.js");
      const event = createMockEvent({
        headers: { "x-forwarded-proto": "https" },
      });

      await createOAuthSession(event, "user@gmail.com", {
        hasProductionSession: false,
        trackSignup: {
          authProvider: "google",
          authUserId: "google-user-1",
          name: "Google User",
        },
      });

      expect(trackSignupEvent).not.toHaveBeenCalled();
    });

    it("ignores first-party shared cookie domains and sets an isolated app session", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("COOKIE_DOMAIN", ".agent-native.com");
      vi.stubEnv("APP_NAME", "slides");
      vi.stubEnv("BETTER_AUTH_SECRET", "test-auth-secret");

      const mockExecute = vi.fn(async () => ({ rows: [] }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => false,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { createOAuthSession } = await import("./google-oauth.js");
      const event = createMockEvent({
        headers: {
          "x-forwarded-proto": "https",
          host: "slides.agent-native.com",
        },
      });

      const result = await createOAuthSession(event, "user@gmail.com", {
        hasProductionSession: false,
      });

      const setCookie = event.res.headers.get("set-cookie") ?? "";
      expect(setCookie).toContain("an_session=");
      expect(setCookie).toContain("Max-Age=0");
      expect(setCookie).toContain("Domain=.agent-native.com");
      expect(setCookie).toContain(`an_session_slides=${result.sessionToken}`);
      const sessionCookie = setCookie
        .split(/,(?=\s*[^=]+=)/)
        .map((value) => value.trim())
        .find((value) =>
          value.startsWith(`an_session_slides=${result.sessionToken}`),
        );
      expect(sessionCookie).toBeTruthy();
      expect(sessionCookie).not.toContain("Domain=.agent-native.com");
    });
  });

  describe("OAuth callback copy", () => {
    it("uses the requested app name for desktop exchange completion", async () => {
      const { oauthCallbackResponse } = await import("./google-oauth.js");
      const response = await Promise.resolve(
        oauthCallbackResponse(createMockEvent(), "steve@example.com", {
          desktop: true,
          flowId: "flow-1",
          sessionToken: "token-1",
          appName: "Mail",
        }),
      );
      expect(response).toBeInstanceOf(Response);
      const html = await (response as Response).text();
      expect(html).toContain("return to Mail");
      expect(html).toContain("window.close()");
      expect(html).toContain("Debug flow: flow-1");
      expect(html).toContain(
        "[agent-native][google-oauth] success page loaded",
      );
      expect(html).not.toContain("return to Clips");
    });

    it("uses a deep link for Agent-Native desktop exchange completion", async () => {
      const { oauthCallbackResponse } = await import("./google-oauth.js");
      const response = await Promise.resolve(
        oauthCallbackResponse(
          createMockEvent({
            headers: {
              "user-agent":
                "Mozilla/5.0 ... Electron/41.2.2 AgentNativeDesktop/0.1.7",
            },
            query: { state: "state-1" },
          }),
          "steve@example.com",
          {
            desktop: true,
            flowId: "flow-1",
            sessionToken: "token-1",
            appName: "Mail",
          },
        ),
      );

      expect(response).toBeInstanceOf(Response);
      const html = await (response as Response).text();
      expect(html).toContain("agentnative://oauth-complete");
      expect(html).toContain("token=token-1");
      expect(html).toContain("state=state-1");
      expect(html).not.toContain("return to Mail");
    });

    it("uses the Nightly deep link for Nightly desktop exchange completion", async () => {
      const { oauthCallbackResponse } = await import("./google-oauth.js");
      const response = await Promise.resolve(
        oauthCallbackResponse(
          createMockEvent({
            headers: {
              "user-agent":
                "Mozilla/5.0 ... Electron/41.2.2 AgentNativeDesktop/0.1.7 AgentNativeDesktopNightly/0.1.7",
            },
            query: { state: "state-1" },
          }),
          "steve@example.com",
          {
            desktop: true,
            flowId: "flow-1",
            sessionToken: "token-1",
          },
        ),
      );

      expect(response).toBeInstanceOf(Response);
      const html = await (response as Response).text();
      expect(html).toContain("agentnative-nightly://oauth-complete");
      expect(html).toContain("token=token-1");
      expect(html).toContain("state=state-1");
      expect(html).not.toContain("agentnative://oauth-complete");
    });

    it("returns a staged session cookie to a bound native WebView", async () => {
      const { oauthCallbackResponse } = await import("./google-oauth.js");
      const event = createMockEvent({ query: { state: "state-1" } });
      event.res.headers.append(
        "set-cookie",
        "an_session=bound-session; Path=/; HttpOnly; SameSite=Lax",
      );
      const response = await Promise.resolve(
        oauthCallbackResponse(event, "steve@example.com", {
          desktop: true,
          desktopWebview: true,
          flowId: "flow-1",
          returnUrl: "/?desktop_auth=complete",
          sessionToken: "bound-session",
          appName: "Clips",
        }),
      );

      expect(response).toBeInstanceOf(Response);
      const html = await (response as Response).text();
      expect(html).toContain(
        'window.location.replace("/?desktop_auth=complete")',
      );
      expect(html).not.toContain("window.close()");
      expect(html).not.toContain("agentnative://oauth-complete");
      const setCookie = (response as Response).headers.getSetCookie?.() ?? [
        (response as Response).headers.get("set-cookie") ?? "",
      ];
      expect(setCookie.join("\n")).toContain("an_session=bound-session");
    });

    it("does not deep-link from generic Electron webviews (e.g. Builder Fusion)", async () => {
      const { oauthCallbackResponse } = await import("./google-oauth.js");
      const response = await Promise.resolve(
        oauthCallbackResponse(
          createMockEvent({
            headers: {
              "user-agent":
                "Mozilla/5.0 ... Chrome/138.0 Electron/41.2.2 Safari/537.36",
            },
            query: { state: "state-1" },
          }),
          "steve@example.com",
          {
            desktop: true,
            flowId: "flow-1",
            sessionToken: "token-1",
            appName: "Mail",
          },
        ),
      );

      expect(response).toBeInstanceOf(Response);
      const html = await (response as Response).text();
      expect(html).not.toContain("agentnative://oauth-complete");
      expect(html).toContain("return to Mail");
      expect(html).toContain("window.close()");
    });

    it("uses a deep link for the no-flowId desktop login when UA marks AgentNativeDesktop", async () => {
      const { oauthCallbackResponse } = await import("./google-oauth.js");
      const event = createMockEvent({
        headers: {
          "user-agent":
            "Mozilla/5.0 ... Electron/41.2.2 AgentNativeDesktop/0.1.7",
        },
        query: { state: "state-1" },
      });
      const response = await Promise.resolve(
        oauthCallbackResponse(event, "steve@example.com", {
          desktop: true,
          sessionToken: "token-1",
        }),
      );
      expect(response).toBeInstanceOf(Response);
      const html = await (response as Response).text();
      expect(html).toContain("agentnative://oauth-complete");
      expect(html).toContain("token=token-1");
    });

    it("falls through to the web 302 when desktop=true but UA isn't AgentNativeDesktop (no flowId)", async () => {
      const { oauthCallbackResponse } = await import("./google-oauth.js");
      const event = createMockEvent({
        headers: {
          "user-agent":
            "Mozilla/5.0 ... Chrome/138.0 Electron/41.2.2 Safari/537.36",
        },
        query: { state: "state-1" },
      });
      const response = await Promise.resolve(
        oauthCallbackResponse(event, "steve@example.com", {
          desktop: true,
          sessionToken: "token-1",
          returnUrl: "/dashboard",
        }),
      );
      expect(response).toBeInstanceOf(Response);
      expect((response as Response).status).toBe(302);
      expect((response as Response).headers.get("Location")).toBe("/dashboard");
      expect(event.res.status).toBe(302);
      expect(event.res.headers.get("Location")).toBe("/dashboard");
    });

    it("returns a native web redirect that drops callback query parameters", async () => {
      const { oauthCallbackResponse } = await import("./google-oauth.js");
      const event = createMockEvent({
        path: "/_agent-native/google/callback",
        query: {
          code: "oauth-code",
          state: "signed-state",
          scope: "email profile openid",
          authuser: "1",
        },
      });

      const response = await Promise.resolve(
        oauthCallbackResponse(event, "steve@example.com", {
          returnUrl: "/",
        }),
      );

      expect(response).toBeInstanceOf(Response);
      expect((response as Response).status).toBe(302);
      expect((response as Response).headers.get("Location")).toBe("/");
      expect((response as Response).headers.get("Location")).not.toContain(
        "code=",
      );
      expect((response as Response).headers.get("Referrer-Policy")).toBe(
        "no-referrer",
      );
    });

    it("bridges hosted OAuth completion back to the local workspace gateway", async () => {
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "http://127.0.0.1:8080/");
      const { oauthCallbackResponse } = await import("./google-oauth.js");
      const event = createMockEvent();
      const response = await Promise.resolve(
        oauthCallbackResponse(event, "steve@example.com", {
          sessionToken: "token-1",
          returnUrl: "http://127.0.0.1:8080/dispatch",
        }),
      );

      expect(response).toBeInstanceOf(Response);
      expect((response as Response).status).toBe(302);
      expect((response as Response).headers.get("Location")).toBe(
        "http://127.0.0.1:8080/dispatch?_session=token-1",
      );
      expect(event.res.status).toBe(302);
      expect(event.res.headers.get("Location")).toBe(
        "http://127.0.0.1:8080/dispatch?_session=token-1",
      );
      expect((response as Response).headers.get("Referrer-Policy")).toBe(
        "no-referrer",
      );
    });

    it("carries the session cookie staged on the event into the 302 redirect", async () => {
      const { oauthCallbackResponse } = await import("./google-oauth.js");
      const event = createMockEvent();
      event.res.headers.append(
        "set-cookie",
        "an_session=session-token; Path=/; HttpOnly; SameSite=Lax",
      );

      const response = await Promise.resolve(
        oauthCallbackResponse(event, "steve@example.com", { returnUrl: "/" }),
      );

      expect(response).toBeInstanceOf(Response);
      expect((response as Response).status).toBe(302);
      // h3 hands a non-2xx web Response back without merging the staged
      // Set-Cookie, so the redirect itself must carry it — otherwise the
      // sign-in succeeds but the browser arrives back logged out.
      const setCookie = (response as Response).headers.getSetCookie?.() ?? [
        (response as Response).headers.get("set-cookie") ?? "",
      ];
      expect(setCookie.join("\n")).toContain("an_session=session-token");
    });

    it("mobile callback deep-links to the native app but falls back to the return URL, not the homepage", async () => {
      const { oauthCallbackResponse } = await import("./google-oauth.js");
      const event = createMockEvent({
        headers: {
          "user-agent":
            "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
        },
        query: { state: "state-1" },
      });
      event.res.headers.append(
        "set-cookie",
        "an_session=mobile-session; Path=/; HttpOnly; SameSite=Lax",
      );
      const response = await Promise.resolve(
        oauthCallbackResponse(event, "steve@example.com", {
          sessionToken: "token-1",
          returnUrl: "/recaps/recap-abc",
        }),
      );

      expect(response).toBeInstanceOf(Response);
      const html = await (response as Response).text();
      expect(html).toContain("agentnative://oauth-complete");
      expect(html).toContain("token=token-1");
      expect(html).toContain('window.location.href="/recaps/recap-abc"');
      expect(html).not.toContain('window.location.href="/"');
      const setCookie = (response as Response).headers.getSetCookie?.() ?? [
        (response as Response).headers.get("set-cookie") ?? "",
      ];
      expect(setCookie.join("\n")).toContain("an_session=mobile-session");
    });

    it("mobile callback fallback defaults to the app root when there is no return URL", async () => {
      const { oauthCallbackResponse } = await import("./google-oauth.js");
      const response = await Promise.resolve(
        oauthCallbackResponse(
          createMockEvent({
            headers: {
              "user-agent":
                "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36",
            },
            query: { state: "state-1" },
          }),
          "steve@example.com",
          { sessionToken: "token-1" },
        ),
      );

      expect(response).toBeInstanceOf(Response);
      const html = await (response as Response).text();
      expect(html).toContain("agentnative://oauth-complete");
      expect(html).toContain('window.location.href="/"');
    });

    it("deep-links when signed native mobile intent is present even with a desktop-style callback UA", async () => {
      const { oauthCallbackResponse } = await import("./google-oauth.js");
      const response = await Promise.resolve(
        oauthCallbackResponse(
          createMockEvent({
            headers: {
              "user-agent":
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15",
            },
            query: { state: "state-1" },
          }),
          "steve@example.com",
          {
            sessionToken: "token-1",
            mobile: true,
          },
        ),
      );

      expect(response).toBeInstanceOf(Response);
      const html = await (response as Response).text();
      expect(html).toContain("agentnative://oauth-complete");
      expect(html).toContain("token=token-1");
    });
  });

  describe("redirectWithStagedCookies", () => {
    it("copies staged cookies and the no-referrer policy onto the redirect response", async () => {
      const { redirectWithStagedCookies } = await import("./auth.js");
      const event = createMockEvent();
      event.res.headers.append(
        "set-cookie",
        "an_session=example-session; Path=/; HttpOnly; SameSite=Lax",
      );
      event.res.headers.set("Referrer-Policy", "no-referrer");

      const response = redirectWithStagedCookies(event, "/design/design_1");

      expect(response.status).toBe(302);
      expect(response.headers.get("Location")).toBe("/design/design_1");
      expect(response.headers.get("set-cookie")).toContain(
        "an_session=example-session",
      );
      expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
    });

    // Deep-link and embed routes rebuild this response from its status and
    // headers, so only callbacks that consumed a one-time query opt into the
    // HTML landing page.
    it("stays a redirect for a navigation that carries a query", async () => {
      const { redirectWithStagedCookies } = await import("./auth.js");
      const event = createMockEvent({
        path: "/_agent-native/open",
        query: { view: "inbox" },
        headers: { "sec-fetch-mode": "navigate" },
      });

      const response = redirectWithStagedCookies(event, "/inbox");

      expect(response.status).toBe(302);
      expect(response.headers.get("Location")).toBe("/inbox");
    });
  });

  describe("getAppUrl", () => {
    it("preserves APP_BASE_PATH for framework callback URLs", async () => {
      vi.stubEnv("APP_BASE_PATH", "/docs/");
      const { getAppUrl } = await import("./google-oauth.js");
      const event = createMockEvent({
        headers: {
          host: "app.example.test",
          "x-forwarded-proto": "https",
        },
      });

      expect(getAppUrl(event, "/_agent-native/google/callback")).toBe(
        "https://app.example.test/docs/_agent-native/google/callback",
      );
    });
  });

  describe("configured origin allowlist", () => {
    it("shares exact trusted aliases with OAuth origin resolution", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("APP_URL", "https://starter.agent-native.com");
      vi.stubEnv(
        "BETTER_AUTH_TRUSTED_ORIGINS",
        " https://chat.agent-native.com,https://*.example.test,ftp://untrusted.example",
      );
      const { getOrigin } = await import("./google-oauth.js");
      const { getConfiguredOriginAllowlist } =
        await import("./origin-allowlist.js");

      const allowlist = getConfiguredOriginAllowlist();
      expect(allowlist).toContain("https://starter.agent-native.com");
      expect(allowlist).toContain("https://chat.agent-native.com");
      expect(allowlist).not.toContain("https://*.example.test");
      expect(allowlist).not.toContain("ftp://untrusted.example");
      expect(
        getOrigin(
          createMockEvent({
            headers: {
              host: "chat.agent-native.com",
              "x-forwarded-proto": "https",
            },
          }),
        ),
      ).toBe("https://chat.agent-native.com");
    });
  });

  describe("getAppProductionUrl", () => {
    it("uses the workspace OAuth origin ahead of a loopback gateway", async () => {
      vi.stubEnv("WORKSPACE_OAUTH_ORIGIN", "https://auth.agent.example");
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "http://127.0.0.1:8080");
      const { getAppProductionUrl } = await import("./app-url.js");

      expect(getAppProductionUrl()).toBe("https://auth.agent.example");
    });

    it("uses platform URLs ahead of loopback workspace gateways in production", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("URL", "https://workspace.example.test");
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "http://127.0.0.1:8080");
      const { getAppProductionUrl } = await import("./app-url.js");

      expect(getAppProductionUrl()).toBe("https://workspace.example.test");
    });

    it("ignores loopback APP_URL values in hosted production", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("APP_URL", "http://localhost:8094");
      vi.stubEnv("URL", "https://clips.agent-native.com");
      const { getAppProductionUrl } = await import("./app-url.js");

      expect(getAppProductionUrl()).toBe("https://clips.agent-native.com");
    });
  });

  describe("resolveOAuthRedirectUri", () => {
    it("uses the fixed beta callback for immutable Netlify preview OAuth", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("SITE_NAME", "agent-native-mail");
      const { resolveOAuthRedirectUri } = await import("./google-oauth.js");
      const event = createMockEvent({
        path: "/_agent-native/google/auth-url",
        headers: {
          host: `${"a".repeat(24)}--agent-native-mail.netlify.app`,
          "x-forwarded-proto": "https",
        },
      });

      expect(
        resolveOAuthRedirectUri(event, "/_agent-native/google/callback", {
          useNetlifyPreviewGoogleOAuthRelay: true,
        }),
      ).toBe(
        "https://beta.dispatch.agent-native.com/_agent-native/google/callback",
      );
      expect(
        resolveOAuthRedirectUri(
          createMockEvent({
            path: "/_agent-native/google/auth-url",
            query: {
              redirect_uri: `https://${"a".repeat(24)}--agent-native-mail.netlify.app/_agent-native/google/callback`,
            },
            headers: {
              host: `${"a".repeat(24)}--agent-native-mail.netlify.app`,
              "x-forwarded-proto": "https",
            },
          }),
          "/_agent-native/google/callback",
          { useNetlifyPreviewGoogleOAuthRelay: true },
        ),
      ).toBe(
        "https://beta.dispatch.agent-native.com/_agent-native/google/callback",
      );
      expect(
        resolveOAuthRedirectUri(
          createMockEvent({
            path: "/_agent-native/google/auth-url",
            query: { redirect_uri: "https://evil.example/callback" },
            headers: {
              host: `${"a".repeat(24)}--agent-native-mail.netlify.app`,
              "x-forwarded-proto": "https",
            },
          }),
          "/_agent-native/google/callback",
          { useNetlifyPreviewGoogleOAuthRelay: true },
        ),
      ).toBeNull();

      expect(resolveOAuthRedirectUri(event)).toBe(
        `https://${"a".repeat(24)}--agent-native-mail.netlify.app/_agent-native/google/callback`,
      );
    });

    it("accepts the fixed beta callback only for immutable preview completion", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("SITE_NAME", "agent-native-mail");
      const {
        isAllowedOAuthRedirectUri,
        NETLIFY_PREVIEW_GOOGLE_OAUTH_CALLBACK_URL,
      } = await import("./google-oauth.js");
      const previewEvent = createMockEvent({
        path: "/_agent-native/google/callback",
        headers: {
          host: `${"a".repeat(24)}--agent-native-mail.netlify.app`,
          "x-forwarded-proto": "https",
        },
      });

      expect(
        isAllowedOAuthRedirectUri(
          NETLIFY_PREVIEW_GOOGLE_OAUTH_CALLBACK_URL,
          previewEvent,
          undefined,
          { useNetlifyPreviewGoogleOAuthRelay: true },
        ),
      ).toBe(true);
      expect(
        isAllowedOAuthRedirectUri(
          NETLIFY_PREVIEW_GOOGLE_OAUTH_CALLBACK_URL,
          previewEvent,
        ),
      ).toBe(false);
      expect(
        isAllowedOAuthRedirectUri(
          NETLIFY_PREVIEW_GOOGLE_OAUTH_CALLBACK_URL,
          createMockEvent({
            path: "/_agent-native/google/callback",
            headers: {
              host: "deploy-preview-42--agent-native-mail.netlify.app",
              "x-forwarded-proto": "https",
            },
          }),
          undefined,
          { useNetlifyPreviewGoogleOAuthRelay: true },
        ),
      ).toBe(false);
    });

    it("defaults root workspace framework-route requests to the root callback", async () => {
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      const { resolveOAuthRedirectUri } = await import("./google-oauth.js");
      const event = createMockEvent({
        path: "/_agent-native/google/auth-url",
        headers: {
          host: "agent-workspace.builder.io",
          "x-forwarded-proto": "https",
        },
      });

      expect(resolveOAuthRedirectUri(event)).toBe(
        "https://agent-workspace.builder.io/_agent-native/google/callback",
      );
    });

    it("defaults app-base framework-route requests to the app-base callback", async () => {
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      const { resolveOAuthRedirectUri } = await import("./google-oauth.js");
      const event = createMockEvent({
        path: "/dispatch/_agent-native/google/auth-url",
        headers: {
          host: "agent-workspace.builder.io",
          "x-forwarded-proto": "https",
        },
      });

      expect(resolveOAuthRedirectUri(event)).toBe(
        "https://agent-workspace.builder.io/dispatch/_agent-native/google/callback",
      );
    });

    it("allows managed Google callbacks to use the registered root path when mounted", async () => {
      vi.stubEnv("APP_BASE_PATH", "/calendar");
      const { resolveOAuthRedirectUri } = await import("./google-oauth.js");
      const event = createMockEvent({
        path: "/calendar/_agent-native/connections/oauth/google_calendar/start",
        headers: {
          host: "calendar.agent-native.com",
          "x-forwarded-proto": "https",
        },
      });

      expect(
        resolveOAuthRedirectUri(event, "/_agent-native/google/callback", {
          allowRootCallback: true,
        }),
      ).toBe("https://calendar.agent-native.com/_agent-native/google/callback");
    });

    it("defaults app-base OAuth requests to the root callback relay in workspace mode", async () => {
      vi.stubEnv("APP_BASE_PATH", "/calendar");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      const { resolveOAuthRedirectUri } = await import("./google-oauth.js");
      const event = createMockEvent({
        path: "/calendar/_agent-native/google/auth-url",
        headers: {
          host: "agent-workspace.builder.io",
          "x-forwarded-proto": "https",
        },
      });

      expect(resolveOAuthRedirectUri(event)).toBe(
        "https://agent-workspace.builder.io/_agent-native/google/callback",
      );
    });

    it("uses the root callback when the workspace app id survives without the relay flag", async () => {
      vi.stubEnv("APP_BASE_PATH", "/coach");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "coach");
      const { resolveOAuthRedirectUri } = await import("./google-oauth.js");
      const event = createMockEvent({
        path: "/coach/_agent-native/google/auth-url",
        headers: {
          host: "agent-workspace.builder.io",
          "x-forwarded-proto": "https",
        },
      });

      expect(resolveOAuthRedirectUri(event)).toBe(
        "https://agent-workspace.builder.io/_agent-native/google/callback",
      );
    });

    it("uses the configured public app URL instead of the local workspace gateway for workspace OAuth redirects", async () => {
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      vi.stubEnv("APP_URL", "https://agent-workspace.builder.io");
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "http://127.0.0.1:8080");
      const { resolveOAuthRedirectUri } = await import("./google-oauth.js");
      const event = createMockEvent({
        path: "/_agent-native/google/auth-url",
        headers: {
          host: "127.0.0.1:8080",
          referer:
            "https://940ebc5a83164aa6a37dde445e494f3a-thunder-handle-xmq6tgfy.builderio.xyz/?builder.preview=interact",
        },
      });

      expect(resolveOAuthRedirectUri(event)).toBe(
        "https://agent-workspace.builder.io/_agent-native/google/callback",
      );
    });

    it("uses the configured workspace OAuth origin instead of the local gateway", async () => {
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      vi.stubEnv("WORKSPACE_OAUTH_ORIGIN", "https://auth.agent.example");
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "http://127.0.0.1:8080");
      const { resolveOAuthRedirectUri } = await import("./google-oauth.js");
      const event = createMockEvent({
        path: "/_agent-native/google/auth-url",
        headers: {
          host: "127.0.0.1:8080",
          referer:
            "https://940ebc5a83164aa6a37dde445e494f3a-thunder-handle-xmq6tgfy.builderio.xyz/?builder.preview=interact",
        },
      });

      expect(resolveOAuthRedirectUri(event)).toBe(
        "https://auth.agent.example/_agent-native/google/callback",
      );
    });

    it("prefers platform public URLs over loopback workspace gateways in production", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      vi.stubEnv("URL", "https://workspace.example.test");
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "http://127.0.0.1:8080");
      const { resolveOAuthRedirectUri } = await import("./google-oauth.js");
      const event = createMockEvent({
        path: "/_agent-native/google/auth-url",
        headers: {
          host: "127.0.0.1:8080",
          "x-forwarded-proto": "http",
        },
      });

      expect(resolveOAuthRedirectUri(event)).toBe(
        "https://workspace.example.test/_agent-native/google/callback",
      );
    });

    it("uses a public workspace gateway when no app URL is configured", async () => {
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "https://agent-workspace.builder.io");
      const { resolveOAuthRedirectUri } = await import("./google-oauth.js");
      const event = createMockEvent({
        path: "/_agent-native/google/auth-url",
        headers: {
          host: "940ebc5a83164aa6a37dde445e494f3a-thunder-handle-xmq6tgfy.builderio.xyz",
          "x-forwarded-proto": "https",
        },
      });

      expect(resolveOAuthRedirectUri(event)).toBe(
        "https://agent-workspace.builder.io/_agent-native/google/callback",
      );
    });

    it("uses the configured public app URL instead of Builder preview hosts for workspace OAuth redirects", async () => {
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      vi.stubEnv("APP_URL", "https://agent-workspace.builder.io");
      vi.stubEnv("WORKSPACE_GATEWAY_URL", "http://127.0.0.1:8080");
      const { resolveOAuthRedirectUri } = await import("./google-oauth.js");
      const event = createMockEvent({
        path: "/_agent-native/google/auth-url",
        headers: {
          host: "940ebc5a83164aa6a37dde445e494f3a-thunder-handle-xmq6tgfy.builderio.xyz",
          "x-forwarded-proto": "https",
        },
      });

      expect(resolveOAuthRedirectUri(event)).toBe(
        "https://agent-workspace.builder.io/_agent-native/google/callback",
      );
    });

    it("does not use Builder preview origins as OAuth redirect URIs", async () => {
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      const { resolveOAuthRedirectUri } = await import("./google-oauth.js");
      const event = createMockEvent({
        path: "/_agent-native/google/auth-url",
        headers: {
          host: "127.0.0.1:8080",
          referer:
            "https://940ebc5a83164aa6a37dde445e494f3a-thunder-handle-xmq6tgfy.builderio.xyz/?builder.preview=interact",
        },
      });

      expect(resolveOAuthRedirectUri(event)).toBe(
        "http://127.0.0.1:8080/_agent-native/google/callback",
      );
    });

    it("allows same-origin root and app-base framework redirect overrides", async () => {
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      const { resolveOAuthRedirectUri } = await import("./google-oauth.js");
      const headers = {
        host: "agent-workspace.builder.io",
        "x-forwarded-proto": "https",
      };

      expect(
        resolveOAuthRedirectUri(
          createMockEvent({
            path: "/_agent-native/google/auth-url",
            headers,
            query: {
              redirect_uri:
                "https://agent-workspace.builder.io/_agent-native/google/callback",
            },
          }),
        ),
      ).toBe(
        "https://agent-workspace.builder.io/_agent-native/google/callback",
      );
      expect(
        resolveOAuthRedirectUri(
          createMockEvent({
            path: "/dispatch/_agent-native/google/auth-url",
            headers,
            query: {
              redirect_uri:
                "https://agent-workspace.builder.io/dispatch/_agent-native/google/callback",
            },
          }),
        ),
      ).toBe(
        "https://agent-workspace.builder.io/dispatch/_agent-native/google/callback",
      );
    });

    it("rejects cross-origin redirect overrides", async () => {
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      const { resolveOAuthRedirectUri } = await import("./google-oauth.js");
      const event = createMockEvent({
        path: "/_agent-native/google/auth-url",
        headers: {
          host: "agent-workspace.builder.io",
          "x-forwarded-proto": "https",
        },
        query: {
          redirect_uri: "https://evil.example/_agent-native/google/callback",
        },
      });

      expect(resolveOAuthRedirectUri(event)).toBeNull();
    });

    it("rejects root redirect overrides from app-base framework-route requests", async () => {
      vi.stubEnv("APP_BASE_PATH", "/dispatch");
      const { resolveOAuthRedirectUri } = await import("./google-oauth.js");
      const event = createMockEvent({
        path: "/dispatch/_agent-native/google/auth-url",
        headers: {
          host: "agent-workspace.builder.io",
          "x-forwarded-proto": "https",
        },
        query: {
          redirect_uri:
            "https://agent-workspace.builder.io/_agent-native/google/callback",
        },
      });

      expect(resolveOAuthRedirectUri(event)).toBeNull();
    });

    it("allows root callback relay overrides from app-base requests in workspace mode", async () => {
      vi.stubEnv("APP_BASE_PATH", "/calendar");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      const { resolveOAuthRedirectUri } = await import("./google-oauth.js");
      const event = createMockEvent({
        path: "/calendar/_agent-native/google/auth-url",
        headers: {
          host: "agent-workspace.builder.io",
          "x-forwarded-proto": "https",
        },
        query: {
          redirect_uri:
            "https://agent-workspace.builder.io/_agent-native/google/callback",
        },
      });

      expect(resolveOAuthRedirectUri(event)).toBe(
        "https://agent-workspace.builder.io/_agent-native/google/callback",
      );
    });
  });

  describe("local dev auth convenience", () => {
    it("mounts the route and reuses the existing auto dev account session", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("COOKIE_DOMAIN", ".example.com");
      delete process.env.AUTH_DISABLED;
      delete process.env.AGENT_NATIVE_BUILD_DEPLOY_CONTEXT;

      const createBetterAuthSessionForEmail = vi.fn(async (email: string) =>
        email === "dev@local.test"
          ? { email, token: "better-auth-dev-session", userId: "dev-user" }
          : null,
      );
      const signUpEmail = vi.fn();
      vi.doMock("./better-auth-instance.js", () => ({
        createBetterAuthSessionForEmail,
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail,
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
        isDeployPreview: vi.fn(() => false),
      }));
      const mockExecute = vi.fn(async () => ({ rows: [] }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));

      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);

      const localDevHandler = app.use.mock.calls.find(
        (call: any[]) => call[0] === "/_agent-native/auth/local-dev",
      )?.[1];
      expect(localDevHandler).toBeTypeOf("function");

      const event = createMockEvent({
        path: "/_agent-native/auth/local-dev",
      });
      const socket = { remoteAddress: "127.0.0.1" };
      event.req.context = { clientAddress: "127.0.0.1" };
      event.req.ip = "127.0.0.1";
      event.node.req.socket = socket;
      event.node.req.connection = socket;

      await expect(localDevHandler(event)).resolves.toEqual({
        available: true,
      });
      expect(event.res.headers.get("cache-control")).toBe("no-store");

      event.req.method = "POST";
      event.node.req.method = "POST";

      await expect(localDevHandler(event)).resolves.toEqual({ ok: true });
      expect(createBetterAuthSessionForEmail).toHaveBeenCalledWith(
        "dev@local.test",
        expect.any(Object),
      );
      expect(signUpEmail).not.toHaveBeenCalled();
      expect(event.res.headers.get("set-cookie")).toContain(
        "better-auth-dev-session",
      );
      expect(event.res.headers.get("set-cookie")).toContain(
        "agent-native-first-run=1; Max-Age=86400; Domain=.example.com",
      );

      mockExecute.mockImplementation(async (query: { sql?: string }) => ({
        rows: query.sql?.includes("NOT IN")
          ? [{ email: "existing@example.com" }]
          : [],
      }));
      const unavailableEvent = createMockEvent({
        path: "/_agent-native/auth/local-dev",
      });
      unavailableEvent.req.context = { clientAddress: "127.0.0.1" };
      unavailableEvent.req.ip = "127.0.0.1";
      unavailableEvent.node.req.socket = socket;
      unavailableEvent.node.req.connection = socket;

      await expect(localDevHandler(unavailableEvent)).resolves.toEqual({
        available: false,
        reason: "existing-user",
      });
    });

    it("refuses local-dev sign-in to proxied requests and in a public dev container", async () => {
      vi.stubEnv("NODE_ENV", "development");
      delete process.env.AUTH_DISABLED;
      delete process.env.AGENT_NATIVE_BUILD_DEPLOY_CONTEXT;
      delete process.env.AGENT_NATIVE_DISABLE_AUTO_DEV_ACCOUNT;
      delete process.env.AGENT_NATIVE_ALLOW_BUILDER_PREVIEW_LOCAL_DEV;
      delete process.env.FUSION_ENVIRONMENT;
      delete process.env.FUSION_POD_UID;
      const createBetterAuthSessionForEmail = vi.fn(async (email: string) => ({
        email,
        token: "better-auth-dev-session",
        userId: "dev-user",
      }));
      vi.doMock("./better-auth-instance.js", () => ({
        createBetterAuthSessionForEmail,
        getBetterAuth: vi.fn(async () => ({
          handler: vi.fn(async () => new Response("{}")),
          api: {
            getSession: vi.fn(async () => null),
            signInEmail: vi.fn(),
            signUpEmail: vi.fn(),
            signOut: vi.fn(),
          },
        })),
        getBetterAuthSync: vi.fn(() => undefined),
        isDeployPreview: vi.fn(() => false),
      }));
      vi.doMock("../db/client.js", () => ({
        getEnclosingTransactionDbExec: () => undefined,
        getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
        withDbExec: (_exec: unknown, fn: () => Promise<unknown>) => fn(),
      }));
      const { autoMountAuth } = await import("./auth.js");
      const app = createMockApp();
      await autoMountAuth(app);
      const localDevHandler = app.use.mock.calls.find(
        (call: unknown[]) => call[0] === "/_agent-native/auth/local-dev",
      )?.[1];

      const signIn = (headers: Record<string, string> = {}) => {
        const event = createMockEvent({
          path: "/_agent-native/auth/local-dev",
          headers: { host: "localhost:8080", ...headers },
        });
        event.req.method = "POST";
        event.node.req.method = "POST";
        const socket = { remoteAddress: "127.0.0.1" };
        event.req.context = { clientAddress: "127.0.0.1" };
        event.req.ip = "127.0.0.1";
        event.node.req.socket = socket;
        event.node.req.connection = socket;
        return localDevHandler(event);
      };

      for (const headers of [
        { "x-forwarded-for": "203.0.113.7" },
        { "x-forwarded-host": "preview.example.dev" },
        { forwarded: "for=203.0.113.7" },
        { "x-real-ip": "203.0.113.7" },
        { host: "preview.example.dev" },
      ]) {
        await expect(signIn(headers)).resolves.toEqual({ error: "Not found" });
      }

      vi.stubEnv("FUSION_ENVIRONMENT", "cloud-v2");
      await expect(signIn()).resolves.toEqual({ error: "Not found" });
      expect(createBetterAuthSessionForEmail).not.toHaveBeenCalled();

      vi.stubEnv("AGENT_NATIVE_ALLOW_BUILDER_PREVIEW_LOCAL_DEV", "1");
      await expect(signIn()).resolves.toEqual({ ok: true });

      vi.stubEnv("FUSION_ENVIRONMENT", "");
      vi.stubEnv("AGENT_NATIVE_ALLOW_BUILDER_PREVIEW_LOCAL_DEV", "");
      await expect(signIn()).resolves.toEqual({ ok: true });
    });

    it("keeps the endpoint out of custom auth and rejects production, previews, and remote peers", async () => {
      vi.stubEnv("NODE_ENV", "development");
      delete process.env.AUTH_DISABLED;
      delete process.env.AGENT_NATIVE_BUILD_DEPLOY_CONTEXT;
      delete process.env.CONTEXT;
      delete process.env.AGENT_NATIVE_DISABLE_AUTO_DEV_ACCOUNT;
      delete process.env.AGENT_NATIVE_ALLOW_BUILDER_PREVIEW_LOCAL_DEV;
      const authModule = await import("./auth.js");
      const localEvent = createMockEvent({
        path: "/_agent-native/auth/local-dev",
      });
      const localSocket = { remoteAddress: "127.0.0.1" };
      localEvent.req.context = { clientAddress: "127.0.0.1" };
      localEvent.req.ip = "127.0.0.1";
      localEvent.node.req.socket = localSocket;
      localEvent.node.req.connection = localSocket;

      expect(authModule.isLocalDevAuthAllowed(localEvent)).toBe(true);

      vi.stubEnv("NODE_ENV", "production");
      expect(authModule.isLocalDevAuthAllowed(localEvent)).toBe(false);

      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("AGENT_NATIVE_BUILD_DEPLOY_CONTEXT", "deploy-preview");
      expect(authModule.isLocalDevAuthAllowed(localEvent)).toBe(false);

      delete process.env.AGENT_NATIVE_BUILD_DEPLOY_CONTEXT;
      const remoteEvent = createMockEvent({
        path: "/_agent-native/auth/local-dev",
      });
      remoteEvent.node.req.socket = { remoteAddress: "203.0.113.5" };
      remoteEvent.node.req.connection = remoteEvent.node.req.socket;
      expect(authModule.isLocalDevAuthAllowed(remoteEvent)).toBe(false);

      const builderPreviewEvent = createMockEvent({
        path: "/_agent-native/auth/local-dev",
        headers: { host: "7ab4a09c60a34fdd93b2.projects.builder.my" },
      });
      const builderPreviewSocket = { remoteAddress: "203.0.113.5" };
      builderPreviewEvent.node.req.socket = builderPreviewSocket;
      builderPreviewEvent.node.req.connection = builderPreviewSocket;
      expect(authModule.isLocalDevAuthAllowed(builderPreviewEvent)).toBe(false);

      vi.stubEnv("AGENT_NATIVE_ALLOW_BUILDER_PREVIEW_LOCAL_DEV", "1");
      expect(authModule.isLocalDevAuthAllowed(builderPreviewEvent)).toBe(true);

      vi.stubEnv("NODE_ENV", "production");
      expect(authModule.isLocalDevAuthAllowed(builderPreviewEvent)).toBe(false);
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("AGENT_NATIVE_BUILD_DEPLOY_CONTEXT", "deploy-preview");
      expect(authModule.isLocalDevAuthAllowed(builderPreviewEvent)).toBe(false);
      delete process.env.AGENT_NATIVE_BUILD_DEPLOY_CONTEXT;
      delete process.env.AGENT_NATIVE_ALLOW_BUILDER_PREVIEW_LOCAL_DEV;

      const app = createMockApp();
      await authModule.autoMountAuth(app, {
        getSession: async () => null,
      });
      expect(
        app.use.mock.calls.some(
          (call: any[]) => call[0] === "/_agent-native/auth/local-dev",
        ),
      ).toBe(false);
    });

    it("mounts the local-dev route in the fallback route set", async () => {
      vi.stubEnv("NODE_ENV", "development");
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => {
          throw new Error("auth init failed");
        }),
        getBetterAuthSync: vi.fn(() => undefined),
        isDeployPreview: vi.fn(() => false),
      }));
      const authModule = await import("./auth.js");
      const app = createMockApp();
      await authModule.autoMountAuth(app);

      expect(
        app.use.mock.calls.some(
          (call: any[]) => call[0] === "/_agent-native/auth/local-dev",
        ),
      ).toBe(true);
    });
  });

  describe("auto dev account email format", () => {
    const AUTO_DEV_ACCOUNT_EMAIL = "dev@local.test";
    const LEGACY_AUTO_DEV_ACCOUNT_EMAIL = "dev@local";

    it("uses an address that passes better-auth's z.email() validator", async () => {
      const z = await import("zod");
      expect(z.email().safeParse(AUTO_DEV_ACCOUNT_EMAIL).success).toBe(true);
      expect(z.email().safeParse(LEGACY_AUTO_DEV_ACCOUNT_EMAIL).success).toBe(
        false,
      );
    });

    it("keeps the new and legacy emails distinct so both are excluded as the dev account", () => {
      expect(AUTO_DEV_ACCOUNT_EMAIL).not.toBe(LEGACY_AUTO_DEV_ACCOUNT_EMAIL);
      expect(AUTO_DEV_ACCOUNT_EMAIL).toMatch(/\.test$/);
    });
  });

  describe("isLoopbackAddress", () => {
    it("accepts loopback peers (IPv4, IPv6, IPv4-mapped, 127/8, zone id)", async () => {
      const { isLoopbackAddress } = await import("./auth.js");
      for (const ip of [
        "127.0.0.1",
        "127.5.6.7",
        "::1",
        "::1%lo0",
        "::ffff:127.0.0.1",
      ]) {
        expect(isLoopbackAddress(ip)).toBe(true);
      }
    });

    it("rejects every non-loopback / unknown peer (the dev auto-account + desktop-SSO gate)", async () => {
      const { isLoopbackAddress } = await import("./auth.js");
      for (const ip of [
        "203.0.113.5",
        "192.168.4.70",
        "10.0.0.2",
        "169.254.1.1",
        "0.0.0.0",
        "::",
        "::ffff:192.168.4.70",
        "1.127.0.0", // must NOT match the 127/8 prefix check
        "localhost",
        "",
        undefined,
      ]) {
        expect(isLoopbackAddress(ip)).toBe(false);
      }
    });
  });

  describe("org selection on a new session", () => {
    it("starts every new session from a fresh org selection", async () => {
      const { setFrameworkSessionCookie } = await import("./auth.js");
      const selection = (event: any) =>
        event.res.headers
          .getSetCookie()
          .find((cookie: string) => cookie.startsWith("an_org_selection="));

      const first = createMockEvent();
      setFrameworkSessionCookie(first, "session-token-1");
      const second = createMockEvent();
      setFrameworkSessionCookie(second, "session-token-2");

      expect(selection(first)).toMatch(
        /^an_org_selection=[\w-]{16,64}; Path=\/; HttpOnly/,
      );
      expect(selection(second)?.split(";")[0]).not.toBe(
        selection(first)?.split(";")[0],
      );
    });
  });

  describe("legacy cookie session user reads", () => {
    async function resolveLegacySession(userRows: {
      combined: Record<string, unknown> | undefined;
      verification?: Record<string, unknown>;
      canonicalEmail?: string;
    }) {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.ACCESS_TOKEN;
      delete process.env.ACCESS_TOKENS;
      const betterAuth = { api: { getSession: vi.fn(async () => null) } };
      vi.doMock("./better-auth-instance.js", () => ({
        getBetterAuth: vi.fn(async () => betterAuth),
        getBetterAuthSync: vi.fn(() => betterAuth),
      }));
      const userQueries: string[] = [];
      const mockExecute = vi.fn(async (query: any) => {
        const sql: string = typeof query === "string" ? query : query.sql;
        if (sql.includes("FROM sessions WHERE token")) {
          return {
            rows: [{ email: "person@example.com", created_at: Date.now() }],
          };
        }
        if (sql.includes('FROM "user"')) {
          userQueries.push(sql);
          if (sql.startsWith("SELECT id, email, name, image, email_verified")) {
            return { rows: userRows.combined ? [userRows.combined] : [] };
          }
          return {
            rows: userRows.verification ? [userRows.verification] : [],
          };
        }
        return { rows: [] };
      });
      vi.doMock("../db/client.js", async (importOriginal) => ({
        ...(await importOriginal<typeof import("../db/client.js")>()),
        getDbExec: () => ({ execute: mockExecute }),
        isLocalDatabase: () => true,
        retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
      }));
      const resolveCanonicalUserForLegacySession = vi.fn(async () => ({
        user: {
          id: "user-1",
          email: userRows.canonicalEmail ?? "person@example.com",
          name: "Canonical",
        },
        accounts: [],
      }));
      vi.doMock("./legacy-auth-migration.js", () => ({
        resolveCanonicalUserForLegacySession,
      }));
      vi.doMock("../org/context.js", () => ({
        resolveOrgIdForEmailViaEvent: vi.fn(async () => null),
      }));

      const { getSession } = await import("./auth.js");
      const session = await getSession(
        createMockEvent({ headers: { cookie: "an_session=legacy-token" } }),
      );
      return { session, userQueries, resolveCanonicalUserForLegacySession };
    }

    it("answers verification and the canonical profile from one user read", async () => {
      const { session, userQueries, resolveCanonicalUserForLegacySession } =
        await resolveLegacySession({
          combined: {
            id: "user-1",
            email: "person@example.com",
            name: "Person",
            image: null,
            email_verified: true,
          },
        });

      expect(session).toEqual({
        email: "person@example.com",
        authUserId: "user-1",
        userId: "user-1",
        emailVerified: true,
        token: "legacy-token",
        name: "Person",
      });
      expect(userQueries).toHaveLength(1);
      expect(resolveCanonicalUserForLegacySession).not.toHaveBeenCalled();
    });

    it("keeps both reads when the stored address is not the normalized one", async () => {
      const { session, userQueries, resolveCanonicalUserForLegacySession } =
        await resolveLegacySession({
          combined: {
            id: "user-legacy",
            email: "Person@Example.com",
            name: "Differently Cased",
            image: null,
            email_verified: true,
          },
          verification: { email_verified: false },
        });

      expect(session).toEqual({
        email: "person@example.com",
        authUserId: "user-1",
        userId: "user-1",
        emailVerified: false,
        token: "legacy-token",
        name: "Canonical",
      });
      expect(userQueries).toHaveLength(2);
      expect(resolveCanonicalUserForLegacySession).toHaveBeenCalledWith(
        "person@example.com",
      );
    });

    it("keeps both reads, and backfills, when no user row exists yet", async () => {
      const { session, resolveCanonicalUserForLegacySession } =
        await resolveLegacySession({ combined: undefined });

      expect(session).toEqual({
        email: "person@example.com",
        authUserId: "user-1",
        userId: "user-1",
        token: "legacy-token",
        name: "Canonical",
      });
      expect(resolveCanonicalUserForLegacySession).toHaveBeenCalledWith(
        "person@example.com",
      );
    });

    it("does not attach a canonical ID for a different email", async () => {
      const { session } = await resolveLegacySession({
        combined: undefined,
        verification: { email_verified: true },
        canonicalEmail: "another-person@example.com",
      });

      expect(session).toEqual({
        email: "person@example.com",
        emailVerified: true,
        token: "legacy-token",
      });
    });
  });
});

function createMockApp(): any {
  return {
    use: vi.fn(),
  };
}

function createMockEvent(opts?: {
  cookies?: Record<string, string>;
  query?: Record<string, string | string[]>;
  headers?: Record<string, string>;
  path?: string;
}): any {
  const query = opts?.query || {};
  const headers = opts?.headers || {};
  const qs = Object.entries(query)
    .flatMap(([key, value]) =>
      (Array.isArray(value) ? value : [value]).map((item) => `${key}=${item}`),
    )
    .join("&");
  const pathname = opts?.path || "/";
  const url = qs ? `${pathname}?${qs}` : pathname;
  const requestHeaders = new Headers({ host: "localhost", ...headers });
  return {
    req: {
      method: "GET",
      url: `http://localhost${url}`,
      headers: requestHeaders,
    },
    url: new URL(`http://localhost${url}`),
    res: {
      headers: new Headers(),
      status: 200,
    },
    node: {
      req: {
        headers: { host: "localhost", ...headers },
        url,
        method: "GET",
      },
      res: {
        setHeader: vi.fn(),
        getHeader: vi.fn(),
        appendHeader: vi.fn(),
      },
    },
    headers: requestHeaders,
    context: {},
    path: url,
    _cookies: opts?.cookies || {},
  };
}

function createJsonPostEvent(
  path: string,
  body: unknown,
  headers?: Record<string, string>,
  origin = "http://localhost",
): any {
  const request = new Request(`${origin}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });
  const requestHeaders = Object.fromEntries(request.headers.entries());
  const event = createMockEvent({ path, headers: requestHeaders });
  event.url = new URL(`${origin}${path}`);
  event.req = request;
  event.headers = request.headers;
  event.node.req.method = "POST";
  event.node.req.headers = requestHeaders;
  return event;
}

function createJsonMethodEvent(path: string, method: string): any {
  const request = new Request(`http://localhost${path}`, {
    method,
    headers: { "content-type": "application/json" },
    ...(method === "GET" ? {} : { body: "{}" }),
  });
  const requestHeaders = Object.fromEntries(request.headers.entries());
  const event = createMockEvent({ path, headers: requestHeaders });
  event.url = new URL(`http://localhost${path}`);
  event.req = request;
  event.headers = request.headers;
  event.node.req.method = method;
  event.node.req.headers = requestHeaders;
  return event;
}

function createFormPostEvent(
  path: string,
  body: Record<string, string>,
  origin = "http://localhost",
): any {
  const request = new Request(`${origin}${path}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
  });
  const requestHeaders = Object.fromEntries(request.headers.entries());
  const event = createMockEvent({ path, headers: requestHeaders });
  event.url = new URL(`${origin}${path}`);
  event.req = request;
  event.headers = request.headers;
  event.node.req.method = "POST";
  event.node.req.headers = requestHeaders;
  return event;
}
