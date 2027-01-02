import crypto from "node:crypto";

import {
  defineEventHandler,
  getMethod,
  getQuery,
  setResponseHeader,
  setResponseStatus,
  getCookie,
  setCookie,
  deleteCookie,
  getHeader,
  normalizeRoute,
} from "h3";
import type { H3Event } from "h3";

import { getAppConfig, resolveAppHomePath } from "../app-config/index.js";
import { acceptPendingInvitationsForEmail } from "../org/accept-pending.js";
import {
  newOrgSelection,
  ORG_SELECTION_COOKIE,
} from "../org/request-org-cache.js";
import {
  isDeploymentEmailAllowed,
  isDeploymentEmailDomainAllowed,
} from "../org/signup-admission.js";
import {
  isWorkspaceAppAccessUnavailable,
  workspaceAppAccessFailure,
  workspaceAppAccessUnavailableBody,
} from "../org/workspace-app-access-outcome.js";
import { checkWorkspaceAppAccessForRequest } from "../org/workspace-app-access-request.js";
import { UI_RETURN_PATH } from "../shared/api-base-url.js";
import { CONSENT_PATH, CONSENT_REGION_PATH } from "../shared/consent.js";
import {
  EMBED_SESSION_COOKIE,
  EMBED_START_PATH,
  EMBED_TARGET_HEADER,
  isMcpDirectoryWidgetCapabilityScope,
} from "../shared/embed-auth.js";
import {
  FIRST_RUN_ONBOARDING_COOKIE,
  FIRST_RUN_ONBOARDING_MAX_AGE,
} from "../shared/first-run-onboarding.js";
import { FIRST_TOUCH_SERVER_PATH } from "../shared/first-touch-persistence.js";
import { isGoogleProfileImageUrl } from "../shared/google-profile-image.js";
import {
  corsAllowHeadersFor,
  EMBED_TRANSPLANT_HEADER,
  isExplicitCorsAllowedOrigin,
  isMcpEmbedCorsOrigin,
  AGENT_NATIVE_CORS_EXPOSE_HEADERS,
  MCP_EMBED_CORS_ALLOW_HEADERS,
  shouldAllowMcpEmbedCredentials,
} from "../shared/mcp-embed-headers.js";
import { isWorkspaceAppChatScope } from "../shared/workspace-app-chat-capability.js";
import {
  bindBuilderSignupAttempt,
  confirmMagicLinkLandingBuilderSignup,
  deleteDeferredGoogleSignupReceipt,
  isBuilderSignupExperimentEnabled,
  prepareMagicLinkLandingBuilderSignup,
  readDeferredGoogleSignupReceipt,
  recordDeferredGoogleSignupReceipt,
  startBuilderSignupForVerifiedSession,
  withMagicLinkBuilderSignupRecorder,
  builderSignupAssignmentCookieName,
} from "./builder-signup-experiment.js";
import {
  createConsentHandler,
  createConsentRegionHandler,
  requestAllowsConsentCategory,
} from "./consent-route.js";
import { readDevActionDiscoveryFile } from "./dev-action-discovery.js";
import { devLoopbackAuthHint } from "./dev-origin-hint.js";
import { documentBuildIdMetaTag } from "./document-build-id.js";
import {
  EMAIL_AUTH_LINK_LANDING_PATH,
  emailAuthLinkFields,
  emailAuthLinkLandingPage,
  emailAuthVerificationPath,
  emailAuthVerificationUrl,
} from "./email-auth-links.js";
import {
  isEmbedCapabilityScope,
  declaresWorkspaceAppChatCredential,
  revokeEmbedSessionsForOwners,
  requestHasEmbedAuthMarker,
  resolveEmbedSessionCookieOwners,
  resolveEmbedSessionFromRequest,
  verifyEmbedSessionToken,
} from "./embed-session.js";
import {
  getEmbeddedHostOrgScope,
  preserveEmbeddedHostOrgScope,
} from "./embedded-org-scope.js";
import { createFirstTouchHandler } from "./first-touch-route.js";
import { getPublicFrameworkPathname } from "./framework-request-context.js";
import type { H3AppShim } from "./framework-request-handler.js";
import {
  FRAMEWORK_INTERNAL_ROUTE_PREFIX,
  canonicalFrameworkPathname,
  getFrameworkRoutePrefix,
  publicFrameworkPath,
} from "./framework-route-prefix.js";
import { isHttpsRequest } from "./https-request.js";
import { sessionResolutionFailure } from "./session-resolution-errors.js";

function toWebRequest(event: H3Event): Request {
  const req = (event as any).req as Request;
  const ctx = (event as any).context as
    | { _mountedPathname?: string; _mountPrefix?: string }
    | undefined;
  if (ctx?._mountedPathname && ctx._mountPrefix) {
    try {
      const url = new URL(req.url);
      const mountedPathname =
        getPublicFrameworkPathname(event) ??
        publicFrameworkPath(ctx._mountedPathname);
      if (url.pathname !== mountedPathname) {
        url.pathname = mountedPathname;
        const method = req.method.toUpperCase();
        const hasBody = method !== "GET" && method !== "HEAD";
        return new Request(url.href, {
          method: req.method,
          headers: req.headers,
          ...(hasBody ? { body: req.body, duplex: "half" } : {}),
        } as any);
      }
    } catch {
      // URL reconstruction failed — fall through and use original req.
    }
  }
  return req;
}

type H3App = H3AppShim;
import { getDbExec, describeDbError, type DbExec } from "../db/client.js";
import { ensureColumnExists, ensureTableExists } from "../db/ddl-guard.js";
import { releaseOwnedSchemaRuntime } from "../db/migration-policy.js";
import { defineStore } from "../db/store-registry.js";
import { widenIntColumnsToBigInt } from "../db/widen-columns.js";
import { resolveLocaleFromRequest } from "../localization/server.js";
import { readMcpOAuthFlowCookiePayload } from "../mcp-client/oauth-flow-cookie.js";
import {
  MCP_DIRECTORY_ROUTE_PREFIX,
  MCP_LEGACY_ROUTE_PREFIX,
  MCP_PUBLIC_ROUTE_PREFIX,
  isMcpProtocolPath,
} from "../mcp/route-paths.js";
import {
  authProviderRequiredMessage,
  getRequiredAuthProviderForEmail,
  isGoogleSignInRequiredForEmail,
} from "../org/auth-policy.js";
import type { ResolvedRequiredAuthProvider } from "../org/auth-policy.js";
import { readBody } from "../server/h3-helpers.js";
import { putSetting } from "../settings/store.js";
import {
  AUTH_SIGNUP_DOMAIN_NOT_ALLOWED_CODE,
  AUTH_SIGNUP_UNAVAILABLE_CODE,
  AUTH_SIGNUP_INVITE_ONLY_CODE,
  AUTH_SIGNUP_VERIFIED_EMAIL_REQUIRED_CODE,
  resolveNativeAuthCopy,
  signupDomainNotAllowedMessage,
} from "../shared/auth-copy.js";
import { isAuthDisabled } from "../shared/auth-disabled.js";
import type {
  AuthPageProps,
  ResetPasswordPageProps,
} from "../shared/auth-page-types.js";
import {
  DISABLED_SSR_CACHE_HEADERS,
  resolveSsrCacheHeaders,
  SSR_QUERY_CACHE_KEY_HEADER,
} from "../shared/cache-control.js";
import {
  extractOAuthStateAppId,
  extractOAuthStateProvider,
} from "../shared/oauth-state.js";
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MAX_LENGTH_MESSAGE,
  PASSWORD_MIN_LENGTH_MESSAGE,
} from "../shared/password-policy.js";
import { DEPLOY_SETTINGS_REQUIRED_CODE } from "../shared/runtime-config.js";
import {
  SIGN_IN_CONTINUATION_PARAM,
  SIGN_IN_ENTRY_PATH,
  SIGN_IN_LEGACY_ENTRY_PATH,
  SIGN_IN_LEGACY_RETURN_PARAM,
  decodeContinuation,
  normalizeAppPath,
  signInJourney,
} from "../shared/sign-in-journey.js";
import {
  AGENT_NATIVE_SOCIAL_IMAGE_ALT,
  AGENT_NATIVE_SOCIAL_IMAGE_HEIGHT,
  AGENT_NATIVE_SOCIAL_IMAGE_PATH,
  AGENT_NATIVE_SOCIAL_IMAGE_TYPE,
  AGENT_NATIVE_SOCIAL_IMAGE_WIDTH,
  withAgentNativeSocialImageCacheBuster,
} from "../shared/social-meta.js";
import { getSsrAuthRedirectScript } from "../shared/ssr-auth-redirect.js";
import {
  normalizeWorkspaceAppAudience,
  workspaceAppAudienceFromEnv,
  workspaceAppRouteAccessFromEnv,
  type WorkspaceAppAudience,
} from "../shared/workspace-app-audience.js";
import { isValidWorkspaceAppIdFormat } from "../shared/workspace-app-id.js";
import { injectAnalyticsIntoHtml } from "./analytics.js";
import {
  getConfiguredAppBasePath,
  stripAppBasePath as stripConfiguredAppBasePath,
} from "./app-base-path.js";
import { getAppOriginClientConfigScript } from "./app-origin-config.js";
import { getAppProductionUrl } from "./app-url.js";
import {
  addSignupAttributionHeader,
  readAnalyticsAnonymousId,
  readAnalyticsSessionId,
  signupAttributionContextFromCookieHeader,
  signupAttributionFromCookieHeader,
  type SignupAttributionContext,
} from "./attribution.js";
import { MagicLinkDeliveryError } from "./auth-email-logging.js";
import { getAuthGuardPath } from "./auth-guard-path.js";
import { getAuthLoginMode } from "./auth-login-mode.js";
import {
  markBearerCredentialRefused,
  respondBearerCredentialRefused,
} from "./bearer-credential-refusal.js";
import { injectBetaOptOutPersistence } from "./beta-opt-out-html.js";
import {
  createBetterAuthSessionForEmail,
  ensureGoogleAuthIdentity,
  getBetterAuthInternalAdapter,
  getBetterAuthUserIdForEmail,
  getAuthSecret,
  getBetterAuth,
  getBetterAuthSync,
  isDeployPreview,
} from "./better-auth-instance.js";
import type {
  BetterAuthConfig,
  BetterAuthInstance,
} from "./better-auth-instance.js";
import {
  BUILDER_CONNECT_PARAM,
  BUILDER_RELAY_PATH,
  BUILDER_RELAY_STATE_PARAM,
  verifyBuilderConnectTokenAndGetOwner,
  verifyBuilderPreviewRelayStateForCallback,
} from "./builder-browser.js";
import {
  frameworkSessionHintCookieName,
  resolveAuthCookieNamespace,
} from "./cookie-namespace.js";
import {
  getAllowedCorsOrigin,
  readCorsAllowedOrigins,
} from "./cors-origins.js";
import {
  isCredentialMembershipUnavailable,
  markCredentialMembershipUnavailable,
  respondCredentialMembershipUnavailable,
} from "./credential-membership-unavailable.js";
import { resolveDeployEnvironment } from "./deploy-environment.js";
import { getSignInBlockingSettingKeys } from "./deploy-settings.js";
import {
  readDesktopSso,
  writeDesktopSso,
  clearDesktopSso,
} from "./desktop-sso.js";
import { getDeploymentEmailReadiness } from "./email.js";
import type { GoogleAuthMode } from "./google-auth-mode.js";
import { resolveGoogleSignInCredentials } from "./google-oauth-credentials.js";
import {
  isElectron as isElectronRequest,
  getAppBasePath,
  getAppUrl,
  getOrigin,
  encodeOAuthState,
  decodeOAuthState,
  DESKTOP_OAUTH_HANDOFF_HEADER,
  desktopOAuthHandoffPage,
  desktopOAuthHandoffScheme,
  workspaceOAuthFlowCookieName,
  logOAuthStateDecodeFailure,
  createOAuthSession,
  oauthCallbackResponse,
  oauthDesktopExchangePage,
  oauthErrorPage,
  googleCallbackErrorPage,
  resolveOAuthRedirectUri,
  isAllowedOAuthRedirectUri,
  decodeNetlifyPreviewGoogleOAuthRelayState,
  isNetlifyPreviewGoogleOAuthCallbackUrl,
  isNetlifyPreviewGoogleOAuthRelayState,
  wrapNetlifyPreviewGoogleOAuthState,
} from "./google-oauth.js";
import {
  verificationConfig,
  finishVerification,
  bindVerificationGrant,
  googleVerificationCookie,
} from "./google-verification.js";
import { clearIdentityGoogleAuthCookie } from "./identity-auth-provider.js";
import {
  isCanonicalAgentNativeAppRequest,
  isCanonicalIdentitySsoClientRequest,
  isDesktopSsoUserAgent,
  isIdentitySsoAvailableForRequest,
  isIdentitySsoExplicitlyEnabled,
  isNetlifyDeployPermalinkIdentitySsoClientRequest,
} from "./identity-sso-store.js";
import { healUndecryptableJwks } from "./jwks-secret-rotation.js";
import {
  resolveCanonicalUserForLegacySession,
  type CanonicalLegacyUser,
} from "./legacy-auth-migration.js";
import {
  isLocalDevIdentityEmail,
  LEGACY_LOCAL_DEV_IDENTITY_EMAIL,
  LOCAL_DEV_IDENTITY_EMAIL,
} from "./local-dev-identity.js";
import * as loopback from "./loopback.js";
import {
  encodeMagicLinkSignupAttribution,
  MAGIC_LINK_ATTRIBUTION_PARAM,
} from "./magic-link-attribution.js";
import {
  filterMcpSignupAttributionByConsent,
  hasMcpSignupAttributionCookie,
  MCP_SIGNUP_ATTRIBUTION_COOKIE_NAME,
  readMcpSignupContextFromCookieHeader,
} from "./mcp-signup-attribution.js";
import { isDevEnvironment, safeOAuthReturnUrl } from "./oauth-return-url.js";
import {
  getDeploySettingsRequiredHtml,
  getOnboardingHtml,
  getResetPasswordHtml,
  type OnboardingHtmlOptions,
} from "./onboarding-html.js";
import { queryEchoSafeRedirect } from "./query-echo-safe-redirect.js";
import {
  getRequestContext,
  markRequestIdentityAuthenticatedAtMs,
  markVerifiedMcpCredentialForEvent,
  markVerifiedServiceIdentityForEvent,
  hasContinuationLocalRequestContext,
  hasExplicitPersonalOrgScope,
  markExplicitPersonalOrgScope,
  runWithRequestContext,
} from "./request-context.js";
import { getForwardedRequestOrigin } from "./request-origin.js";
import {
  RUNNER_SESSION_PATH,
  createRunnerSessionHandler,
} from "./runner-session.js";
import { captureAuthError } from "./sentry.js";
import {
  isSessionResolutionUnavailable,
  markSessionResolutionUnavailable,
  reportSessionResolutionUnavailable,
} from "./session-resolution-unavailable.js";
import { withoutSharedCacheWhenCookiesStaged } from "./staged-cookie-cache-guard.js";
import { isTestIdentity } from "./test-identity.js";
import { uiReturnHandler } from "./ui-return.js";
import { isWorkspaceOAuthCallbackRelayEnabled } from "./workspace-oauth.js";

function stripAppBasePath(pathname: string): string {
  return stripConfiguredAppBasePath(pathname, getAppBasePath());
}

export function getSessionMaxAge(): number {
  return sessionMaxAge;
}

function withSignupAttributionContext<T>(
  cookieHeader: string | null | undefined,
  fn: () => T | Promise<T>,
): T | Promise<T> {
  const signupAttribution =
    signupAttributionContextFromCookieHeader(cookieHeader);
  if (!hasContinuationLocalRequestContext()) return fn();
  return runWithRequestContext(
    {
      ...(getRequestContext() ?? {}),
      signupAttribution,
    },
    fn,
  );
}

/**
 * Replace the internal attribution handoff on a request bound for Better
 * Auth. Call this on every such request, including the ones with no
 * attribution to add — the header is unsigned and outranks the request cookie
 * inside the user-create hook, so an inbound copy is a stranger writing the
 * `anonymous_id` and campaign of somebody else's signup.
 */
function requestWithSignupAttribution(
  request: Request,
  signupAttribution: SignupAttributionContext | undefined,
): Request {
  const init = new Proxy(request, {
    get(target, key) {
      if (key === "headers") {
        return addSignupAttributionHeader(target.headers, signupAttribution);
      }
      if (key === "duplex") return "half";
      return Reflect.get(target, key, target);
    },
  });
  const copy = new Request(request.url, init as RequestInit);
  // Worker-added properties are not part of a Request copy, so carry them over.
  const { cf, waitUntil } = request as Request & {
    cf?: unknown;
    waitUntil?: unknown;
  };
  if (cf !== undefined) {
    Object.defineProperty(copy, "cf", { configurable: true, value: cf });
  }
  if (typeof waitUntil === "function") {
    Object.defineProperty(copy, "waitUntil", {
      configurable: true,
      value: waitUntil,
      writable: true,
    });
  }
  return copy;
}

function headersWithSignupAttribution(
  headers: HeadersInit | undefined,
  cookieHeader: string | null | undefined,
): Headers {
  return addSignupAttributionHeader(
    headers,
    signupAttributionContextFromCookieHeader(cookieHeader),
  );
}

export async function recordBuilderSignupBinding(
  event: H3Event,
  attemptId: unknown,
  method: "password" | "magic-link" | "google",
  email: string,
  verifiedSession?: AuthSession,
): Promise<boolean> {
  if (
    typeof attemptId !== "string" &&
    !getCookie(event, builderSignupAssignmentCookieName())
  )
    return false;
  try {
    const bound = await bindBuilderSignupAttempt(
      event,
      attemptId,
      method,
      email,
    );
    if (
      bound &&
      verifiedSession?.emailVerified === true &&
      verifiedSession.token &&
      verifiedSession.email.trim().toLowerCase() === email.trim().toLowerCase()
    ) {
      // The callback just issued this session; its cookie is in the response,
      // not the incoming request. Org/credential checks must see that identity.
      const signupSession = { ...verifiedSession, userId: bound.userId };
      event.context.__anSessionCache = Promise.resolve(signupSession);
      delete event.context.__anOrgContextCache;
      markRequestIdentityAuthenticatedAtMs(
        event,
        verifiedSession.email,
        Date.now(),
        verifiedSession.token,
      );
      await startBuilderSignupForVerifiedSession(event, signupSession);
      return true;
    } else if (
      !bound &&
      method === "google" &&
      !getCookie(event, builderSignupAssignmentCookieName()) &&
      typeof attemptId === "string" &&
      verifiedSession?.emailVerified === true &&
      verifiedSession.token &&
      verifiedSession.email.trim().toLowerCase() === email.trim().toLowerCase()
    ) {
      await recordDeferredGoogleSignupReceipt(
        event,
        verifiedSession.token,
        attemptId,
        email,
      );
    }
  } catch (error) {
    captureAuthError(error, { route: "signup", email });
  }
  return false;
}

export interface AuthSession {
  email: string;
  userId?: string;
  authUserId?: string;
  token?: string;
  name?: string;
  image?: string;
  emailVerified?: boolean;
  orgId?: string;
  orgRole?: string;
  /** Explicit personal scope on a server-issued chat capability. */
  orgScope?: "personal";
}

/**
 * `AuthSession` as `/_agent-native/auth/session` returns it. The browser
 * cannot read `testIdentity.emails`, and that list must never be sent to it,
 * so the server resolves `isTestIdentity` here for browser telemetry to honor.
 */
export interface AuthSessionResponse extends AuthSession {
  testIdentity: boolean;
  identitySsoEnabled?: boolean;
}

export interface AuthOptions {
  maxAge?: number;
  getSession?: (event: H3Event) => Promise<AuthSession | null>;
  /**
   * With custom authentication, resolve browser identity from cookies only.
   * Never accept bearer tokens, query tokens, or other request headers here.
   */
  getBrowserSession?: (event: H3Event) => Promise<AuthSession | null>;
  /**
   * An extra identity source, consulted before the built-in sessions. Unlike
   * `getSession`, it does not replace them: a request it does not recognize
   * (returns `null`) resolves exactly as it would without it, and the built-in
   * sign-in routes stay mounted. Use it to let a host product vouch for its
   * own users on a deployment that also serves everyone else. If it throws, the
   * request is refused as session-unavailable (503) rather than falling
   * through, so a browser holding two identities cannot silently become the
   * other one. Ignored when `getSession` is set, which already takes over every
   * session.
   */
  getAdditionalSession?: (event: H3Event) => Promise<AuthSession | null>;
  /**
   * The cookie-only counterpart of `getAdditionalSession`, for browser UI
   * capabilities and approvals. Never accept bearer tokens, query tokens, or
   * other request headers here.
   */
  getAdditionalBrowserSession?: (event: H3Event) => Promise<AuthSession | null>;
  /**
   * Called on sign-out to end the additional provider's own session (clear its
   * cookie, drop any server-side state), which the built-in sign-out knows
   * nothing about. Without it a user would still resolve as signed in on the
   * next request.
   */
  clearAdditionalSession?: (event: H3Event) => void | Promise<void>;
  /**
   * Set only when the custom provider (`getSession` or
   * `getAdditionalSession`) independently verifies email ownership. Without
   * this opt-in, an omitted `emailVerified` value remains unknown.
   */
  trustCustomEmailVerification?: boolean;
  publicPaths?: string[];
  /**
   * Routes whose handlers authenticate a query token. These bypass session
   * auth only when the named query parameter is present; without it, normal
   * session and workspace-app authorization runs.
   */
  publicPathsWithQueryToken?: Array<{ path: string; queryParam: string }>;
  /**
   * Public, unauthenticated ingest paths that may receive cross-origin
   * requests when CORS_ALLOWED_ORIGINS is unset. These routes must perform
   * their own request validation and must not rely on cookies for auth.
   */
  publicCorsPaths?: string[];
  workspaceAppAudience?: WorkspaceAppAudience;
  workspaceAppPublicPaths?: string[];
  workspaceAppProtectedPaths?: string[];
  loginHtml?: string;
  /**
   * Server-render the sign-in page. Returning `undefined` serves core's
   * fallback markup, which the auth client script replaces in the browser.
   */
  renderSignInPage?: (props: AuthPageProps) => string | undefined;
  /** Trusted HTML appended to the sign-in document head. */
  authHeadHtml?: string;
  renderResetPasswordPage?: (
    props: ResetPasswordPageProps,
  ) => string | undefined;
  /**
   * Replaces the sign-in page's title and subtitle, by locale, for the page a
   * signed-out visitor asked for.
   */
  signInDestinationCopy?: OnboardingHtmlOptions["signInDestinationCopy"];
  rootAuth?: boolean;
  googleOnly?: boolean;
  mountGoogleOAuthRoutes?: boolean;
  googleScopes?: string[];
  marketing?:
    | false
    | {
        appName: string;
        tagline: string;
        description?: string;
        features?: string[];
        learnMoreUrl?: string;
      };
  signupLegalNotice?: OnboardingHtmlOptions["signupLegalNotice"];
  googleAuthMode?: GoogleAuthMode;
  betterAuth?: BetterAuthConfig;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/**
 * Cookie name for the framework's session cookie.
 *
 * Browsers scope cookies by host (NOT host+port — RFC 6265), so two apps
 * running on different localhost ports share one cookie jar. When multiple
 * templates run side-by-side (eager repo dev, the desktop app, multi-template
 * deploys on a shared domain), they would otherwise stomp on each other's
 * `an_session` cookie and ping-pong each other into a logged-out state.
 *
 * When an isolated app slug is resolved, suffix the cookie so each app gets
 * its own slot.
 *
 * Workspace exception: in workspace mode (`AGENT_NATIVE_WORKSPACE=1`),
 * every app shares the same origin AND the same DB, and cross-app SSO is
 * the desired behavior — signing into Dispatch should mean you're signed
 * in across the workspace's other apps too. Per-app suffixes break that.
 * Use a single workspace-wide cookie so the legacy `an_session_*` token
 * flow set by `setFrameworkSessionCookie` (which the Builder OAuth popup
 * exchange relies on — see `desktop-exchange` and `oauthCallbackResponse`)
 * is recognised by every app in the workspace.
 *
 * Cross-subdomain exception: when `COOKIE_DOMAIN` is set for a custom domain,
 * use the unsuffixed `an_session` and emit `Domain=<COOKIE_DOMAIN>` so the
 * cookie is shared across every subdomain. First-party `*.agent-native.com`
 * apps are deliberately excluded from that behavior by default because each
 * hosted app has its own auth database; they use Dispatch identity federation
 * instead of a shared browser cookie.
 */
const AUTH_COOKIE_NAMESPACE = resolveAuthCookieNamespace();

export function getCookieDomain(): string | undefined {
  return AUTH_COOKIE_NAMESPACE.frameworkCookieDomain;
}

export const COOKIE_NAME = AUTH_COOKIE_NAMESPACE.frameworkCookieName;
export const SESSION_HINT_COOKIE = frameworkSessionHintCookieName(COOKIE_NAME);
export const BETTER_AUTH_COOKIE_PREFIX =
  AUTH_COOKIE_NAMESPACE.betterAuthCookiePrefix;
const AUTH_DISABLED_OPT_OUT_COOKIE = `${COOKIE_NAME}_auth_disabled_opt_out`;

export function cookieDomainAttrs(): { domain?: string } {
  const domain = getCookieDomain();
  return domain ? { domain } : {};
}

export function sharedFirstPartyCookieDomainAttrs(): { domain?: string } {
  const domain = AUTH_COOKIE_NAMESPACE.configuredCookieDomain;
  return domain ? { domain } : {};
}

function getCookieValues(event: H3Event, name: string): string[] {
  const values: string[] = [];
  const raw = getHeader(event, "cookie");

  if (raw) {
    for (const part of String(raw).split(";")) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      if (trimmed.slice(0, eq).trim() !== name) continue;

      let value = trimmed.slice(eq + 1).trim();
      if (value.startsWith('"') && value.endsWith('"')) {
        value = value.slice(1, -1);
      }
      try {
        value = decodeURIComponent(value);
      } catch {
        // Keep the raw cookie value if it was not percent-encoded.
      }
      if (value && !values.includes(value)) values.push(value);
    }
  }

  // H3's cookie parser keeps only the first duplicate name. Preserve it as a
  // fallback for mock/runtime shapes that do not expose the raw Cookie header.
  const parsed = getCookie(event, name);
  if (parsed && !values.includes(parsed)) values.push(parsed);

  return values;
}

export function getFrameworkSessionCookieValues(event: H3Event): string[] {
  return getFrameworkSessionCookieEntries(event).map((entry) => entry.value);
}

function betterAuthSessionCookieNames(): string[] {
  return ["session_token", "session_data", "dont_remember"].flatMap(
    (suffix) => {
      const name = `${BETTER_AUTH_COOKIE_PREFIX}.${suffix}`;
      return [name, `__Secure-${name}`];
    },
  );
}

function getBetterAuthSessionTokenValues(event: H3Event): string[] {
  const cookie = `${BETTER_AUTH_COOKIE_PREFIX}.session_token`;
  return [cookie, `__Secure-${cookie}`].flatMap((name) =>
    getCookieValues(event, name),
  );
}

function getFrameworkSessionCookieEntries(
  event: H3Event,
  names = frameworkSessionCookieNamesToClear(),
): Array<{ name: string; value: string }> {
  const entries: Array<{ name: string; value: string }> = [];
  const seenValues = new Set<string>();

  for (const name of names) {
    for (const value of getCookieValues(event, name)) {
      if (seenValues.has(value)) continue;
      seenValues.add(value);
      entries.push({ name, value });
    }
  }

  return entries;
}

function frameworkSessionCookieNamesToClear(): string[] {
  return AUTH_COOKIE_NAMESPACE.frameworkCookieNamesToClear;
}

function frameworkSessionCookieNamesToRead(): string[] {
  return AUTH_COOKIE_NAMESPACE.frameworkCookieNamesToRead;
}

async function enrichLegacySessionIdentity(
  session: AuthSession,
  canonicalUser?: CanonicalLegacyUser | null,
): Promise<AuthSession> {
  if (!getBetterAuthSync() || !session.email) return session;
  let existing = canonicalUser;
  if (existing === undefined) {
    const adapter = await getBetterAuthInternalAdapter().catch(() => undefined);
    if (!adapter) return session;
    existing = await adapter
      .findUserByEmail(session.email, { includeAccounts: false })
      // coercion-ok: preserve the valid legacy session when optional profile enrichment is unreadable.
      .catch(() => null);
  }
  if (
    !existing ||
    existing.user.email.trim().toLowerCase() !==
      session.email.trim().toLowerCase()
  ) {
    return session;
  }
  return {
    ...session,
    authUserId: session.authUserId ?? existing.user.id,
    userId: session.userId ?? existing.user.id,
    ...(!session.name?.trim() && existing.user.name?.trim()
      ? { name: existing.user.name.trim() }
      : {}),
    ...(!session.image?.trim() && existing.user.image?.trim()
      ? { image: existing.user.image.trim() }
      : {}),
  };
}

/**
 * Delete one framework auth cookie from every jar this app could have written
 * it into.
 *
 * A cookie's identity is name + domain + path + partition key, and a delete
 * only removes an exact match, so two axes have to be swept:
 *
 * - **Domain**: a host-only cookie and a `Domain=` cookie of the same name are
 *   separate entries, so a stale shared-domain cookie keeps shadowing the
 *   isolated app session.
 * - **Partition**: under CHIPS a `Partitioned` cookie lives in a jar keyed by
 *   the top-level site, entirely separate from the unpartitioned cookie of the
 *   same name. Framework auth cookies are written through
 *   `crossSiteCookieAttrs`, which sets `Partitioned` on HTTPS, so a delete
 *   without it empties the wrong jar and the browser keeps sending a revoked
 *   session token. The reverse misses too: a cookie stored before CHIPS, or
 *   over plain HTTP on a host later served over HTTPS, sits unpartitioned and
 *   survives a `Partitioned`-only delete.
 *
 * `crossSiteCookieAttrs` is applied here rather than left to callers because a
 * mismatched delete fails silently: the logout response still looks
 * successful, and the surviving cookie only surfaces later as the previous
 * account coming back for as long as any instance's session-email cache still
 * resolves the revoked token.
 */
function deleteCookieFromEveryScope(
  event: H3Event,
  name: string,
  attributes: Parameters<typeof deleteCookie>[2] = {},
): void {
  const scoped = { ...crossSiteCookieAttrs(event), ...attributes, path: "/" };
  deleteCookieFromBothPartitions(event, name, scoped);
  for (const domain of AUTH_COOKIE_NAMESPACE.frameworkCookieDomainsToClear) {
    deleteCookieFromBothPartitions(event, name, { ...scoped, domain });
  }
}

/**
 * Emit the partitioned AND unpartitioned delete for one name/domain/path.
 *
 * h3 dedupes `set-cookie` on name/domain/path and ignores `Partitioned`, so
 * two `deleteCookie` calls that differ only by partition can collapse into
 * one. It is not consistent about it — the eviction fires for a host-only
 * cookie and misses when a `Domain` is present, because the scan side of the
 * dedupe recovers the key from a re-parsed header rather than from the
 * options — so this cannot rely on either outcome. Let h3 serialize the
 * unpartitioned delete (cookie-es validates the name, the domain, and the
 * `Partitioned`-requires-`Secure` pairing), then put it back only if the
 * partitioned delete actually evicted it.
 */
function deleteCookieFromBothPartitions(
  event: H3Event,
  name: string,
  scope: Parameters<typeof deleteCookie>[2],
): void {
  if (!scope?.partitioned) {
    deleteCookie(event, name, scope);
    return;
  }
  deleteCookie(event, name, { ...scope, partitioned: false });
  const unpartitioned = event.res.headers.getSetCookie().at(-1);
  deleteCookie(event, name, scope);
  if (
    unpartitioned &&
    !event.res.headers.getSetCookie().includes(unpartitioned)
  ) {
    event.res.headers.append("set-cookie", unpartitioned);
  }
}

export function clearFrameworkSessionHintCookies(event: H3Event): void {
  for (const name of frameworkSessionCookieNamesToClear()) {
    deleteCookieFromEveryScope(event, frameworkSessionHintCookieName(name));
  }
}

export function clearFrameworkSessionCookies(event: H3Event): void {
  clearFrameworkSessionHintCookies(event);
  for (const name of frameworkSessionCookieNamesToClear()) {
    deleteCookieFromEveryScope(event, name);
  }
  deleteCookieFromEveryScope(event, EMBED_SESSION_COOKIE);
}

function clearBetterAuthSessionCookies(event: H3Event): void {
  for (const name of betterAuthSessionCookieNames()) {
    const attributes = name.startsWith("__Secure-") ? { secure: true } : {};
    deleteCookieFromEveryScope(event, name, attributes);
  }
}

const SESSION_ROLL_INTERVAL_MS = 24 * 60 * 60 * 1000;

async function getLegacyCookieSession(
  event: H3Event,
): Promise<AuthSession | null> {
  for (const { name, value } of getFrameworkSessionCookieEntries(
    event,
    frameworkSessionCookieNamesToRead(),
  )) {
    let resolvedToken: string | undefined;
    let email: string | null = null;
    let rolled = false;
    for (const candidate of sessionTokenLookupCandidates(value)) {
      const legacy = await resolveLegacySessionEmail(candidate);
      if (legacy) {
        email = legacy.email;
        resolvedToken = candidate;
        rolled = legacy.rolled;
        break;
      }
      const ba = await resolveActiveBetterAuthSessionToken(candidate);
      if (ba) {
        email = ba.email;
        resolvedToken = candidate;
        rolled = ba.rolled;
        break;
      }
    }
    if (email && resolvedToken) {
      if (rolled || name !== COOKIE_NAME || resolvedToken !== value) {
        setFrameworkSessionCookie(event, resolvedToken);
      }
      const known = await readLegacySessionUser(email);
      if (known.kind === "canonical") {
        return enrichLegacySessionIdentity(
          legacySessionWithVerification(
            email,
            resolvedToken,
            known.verification,
          ),
          known.canonicalUser,
        );
      }
      let canonicalUser: CanonicalLegacyUser | null | undefined;
      try {
        canonicalUser = await resolveCanonicalUserForLegacySession(email);
      } catch (error) {
        console.warn(
          "[auth] legacy session canonical-user backfill failed:",
          error instanceof Error ? error.message : error,
        );
      }
      return enrichLegacySessionIdentity(
        await mapLegacySession(email, resolvedToken),
        canonicalUser,
      );
    }
  }
  return null;
}
function getOAuthStateAppId(): string | undefined {
  const { app } = getAppConfig();
  const raw = app.workspaceId || app.name || process.env.npm_package_name;
  if (!raw) return undefined;
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || undefined;
}

function oauthDebugFlowId(flowId: unknown): string | undefined {
  return typeof flowId === "string" && flowId ? flowId.slice(-10) : undefined;
}

function oauthDebugUrlPath(value: unknown): string | undefined {
  if (typeof value !== "string" || !value) return undefined;
  try {
    const url = new URL(value);
    return url.pathname;
  } catch {
    // coercion-ok: invalid OAuth URLs cannot safely derive an app id.
    return undefined;
  }
}

function isBuilderOAuthRequest(event: H3Event): boolean {
  const userAgent = getHeader(event, "user-agent") || "";
  const referer = getHeader(event, "referer") || "";
  return (
    /Electron/i.test(userAgent) ||
    /builder\.(io|my)|builderio\.(xyz|dev)|builder\.codes/i.test(referer)
  );
}

function builderPreviewReturnOrigin(event: H3Event): string | undefined {
  if (!isDevEnvironment()) return undefined;
  const referer = getHeader(event, "referer") || "";
  if (!referer) return undefined;
  try {
    const url = new URL(referer);
    const hostname = url.hostname.toLowerCase();
    if (
      url.protocol === "https:" &&
      (hostname === "builderio.xyz" ||
        hostname.endsWith(".builderio.xyz") ||
        hostname === "builderio.dev" ||
        hostname.endsWith(".builderio.dev") ||
        hostname === "builder.codes" ||
        hostname.endsWith(".builder.codes") ||
        hostname === "builder.my" ||
        hostname.endsWith(".builder.my"))
    ) {
      return url.origin;
    }
  } catch {}
  return undefined;
}

function logGoogleOAuthDebug(
  event: H3Event,
  phase: string,
  details: Record<string, unknown> = {},
): void {
  const { flowId, ...rest } = details;
  const reqUrl = event.node?.req?.url ?? event.path ?? "";
  const path = reqUrl.split("?")[0] || undefined;
  const userAgent = getHeader(event, "user-agent") || "";
  const referer = getHeader(event, "referer") || "";
  console.info("[agent-native][google-oauth]", {
    phase,
    app: getOAuthStateAppId(),
    path,
    flow: oauthDebugFlowId(flowId),
    electron: /Electron/i.test(userAgent),
    agentNativeDesktop: /AgentNativeDesktop/i.test(userAgent),
    builderReferrer:
      /builder\.(io|my)|builderio\.(xyz|dev)|builder\.codes/i.test(referer),
    ...rest,
  });
}
const DEFAULT_MAX_AGE = 60 * 60 * 24 * 30;

export { isDevEnvironment };

/**
 * @deprecated Prefer `normalizeAppPath` from `@agent-native/core/shared`,
 * which returns `null` for a rejected path instead of a `"/"` a caller cannot
 * distinguish from a genuine request for the home page.
 *
 * Retained because eight template call sites use it for PROVIDER OAuth
 * returns (Google Calendar, Slack, Google Docs, …), which is a legitimately
 * separate concern from the sign-in journey. Deliberately passes NO base path:
 * provider return targets are not guaranteed to be base-path prefixed, and
 * tightening that here would silently collapse working provider returns to
 * "/" on base-path deploys. Base-path containment belongs to `signInJourney`.
 */
export function safeReturnPath(raw: string | null | undefined): string {
  return normalizeAppPath(raw) ?? "/";
}

const BETTER_AUTH_RELATIVE_CALLBACK_PATH_RE =
  /^\/(?!\/|\\|%2f|%5c)[\w\-.+/@]*(?:\?[\w\-.+/=&%@]*)?$/i;

function magicLinkCallbackOrigin(event: H3Event): string {
  try {
    return new URL(getAppProductionUrl(event)).origin;
  } catch {
    // coercion-ok: an unparseable app URL means callbacks were built from the request origin.
    return getOrigin(event);
  }
}

function betterAuthCallbackURL(
  raw: string | null | undefined,
  forceAbsolute = false,
  event?: H3Event,
): string {
  const safePath = safeReturnPath(raw);
  if (!forceAbsolute && BETTER_AUTH_RELATIVE_CALLBACK_PATH_RE.test(safePath)) {
    return safePath;
  }

  try {
    return new URL(safePath, getAppProductionUrl(event)).toString();
  } catch {
    return "/";
  }
}

/**
 * Better Auth's magic-link verify decodes its callback URLs once more than the
 * query string needs. Without this a return nested in one, such as
 * `?return=%2Fdesign%2Fx%3Fa%3D1%26b%3D2`, comes out unescaped and loses every
 * parameter after its first `&`.
 */
function magicLinkCallbackURL(url: string): string {
  return url.replaceAll("%", "%25");
}

export interface ConfiguredLoginPage {
  html: string;
  /** 503 while the deploy is missing a setting sign-in needs. */
  status: 200 | 503;
}

export function getConfiguredLoginHtml(
  event: H3Event,
): ConfiguredLoginPage | null {
  const config = _authGuardConfig;
  if (!config) return null;
  const { rawPath, search } = getRequestPathAndSearch(event);
  const requestPath = `${rawPath}${search}`;
  const setupRequiredHtml = config.getSetupRequiredHtml?.(event, requestPath);
  if (setupRequiredHtml) return { html: setupRequiredHtml, status: 503 };
  const loginHtml = config.getLoginHtml(event, requestPath);
  if (!loginHtml) return null;

  const appOriginConfigScript = getAppOriginClientConfigScript();
  const html =
    appOriginConfigScript &&
    !loginHtml.includes("data-agent-native-app-origin-config")
      ? injectHeadScript(loginHtml, appOriginConfigScript)
      : loginHtml;
  return {
    html: injectLoginSocialImageMeta(
      injectBetaOptOutPersistence(html, requestPath),
      event,
    ),
    status: 200,
  };
}

/**
 * True only when the request originates from the local machine — the raw
 * socket peer is `127.0.0.0/8`, `::1`, or the IPv4-mapped `::ffff:127.0.0.1`
 * (an optional IPv6 zone id like `fe80::1%en0` is stripped first).
 *
 * `getRequestIP(event)` is called WITHOUT `{ xForwardedFor: true }`, so it
 * returns the real connection peer and never an attacker-controlled
 * `X-Forwarded-For` value — a remote client cannot spoof its way past this.
 * Used to scope local-only conveniences (the desktop SSO broker and the dev
 * auto-account) so a directly network-reachable dev server never exposes
 * them to a remote visitor. NOTE: a peer address alone does not prove a
 * local caller — a same-host proxy or tunnel connects over loopback too.
 * Gate on `isLoopbackRequest(event)`, which also checks the headers and the
 * environment.
 */
export function isLoopbackAddress(ip: string | undefined): boolean {
  return loopback.isLoopbackAddress(ip);
}
/**
 * True when the request comes from the developer's own machine: the real
 * socket peer is loopback, `Host` and any forwarding headers name only
 * loopback, and this is not a dev container whose preview URL is public.
 * Use this — not a parsed `Host`-header origin — for any "is this local
 * dev?" security gate (MCP/connect dev-open).
 */
export function isLoopbackRequest(event: H3Event): boolean {
  return loopback.isLoopbackRequest(event);
}
/**
 * Read the desktop-SSO broker file, but only if the request is plausibly
 * from the Electron desktop app *and* coming from the local machine.
 *
 * The broker file lives in the user's home directory and trusts the local
 * trust boundary — a non-loopback request that pretends to be Electron
 * via User-Agent must NEVER be allowed to read it. We additionally refuse
 * any read in production builds: the desktop app launches with
 * `NODE_ENV=development` (or unset), and any web-hosted production deploy
 * has no business consulting a per-user file on the server's homedir
 * even if one exists.
 *
 * Returns null when the safety checks fail or the file isn't present.
 */
async function readDesktopSsoSafely(
  event: H3Event,
): Promise<Awaited<ReturnType<typeof readDesktopSso>>> {
  if (process.env.NODE_ENV === "production") return null;
  if (getAppConfig().auth.disableDesktopSsoFallbackInDevelopment) return null;
  if (!isElectronRequest(event)) return null;
  if (!isLoopbackRequest(event)) return null;
  return await readDesktopSso();
}

function isDesktopSessionCookieOnlyCheck(event: H3Event): boolean {
  return getHeader(event, "x-agent-native-session-check") === "cookie-only";
}

function getSetCookieHeaders(headers: Headers): string[] {
  const responseHeaders = headers as Headers & {
    getSetCookie?: () => string[];
  };
  return typeof responseHeaders.getSetCookie === "function"
    ? responseHeaders.getSetCookie()
    : (responseHeaders.get("set-cookie") ?? "")
        .split(/,(?=[^;]+=)/)
        .map((value) => value.trim())
        .filter(Boolean);
}

function cookieNames(header: string | null | undefined): string[] {
  return (header ?? "")
    .split(";")
    .map((part) => part.split("=", 1)[0]?.trim() ?? "")
    .filter(Boolean);
}

function setCookieNames(headers: Headers): string[] {
  return getSetCookieHeaders(headers)
    .map((cookie) => cookie.split("=", 1)[0]?.trim() ?? "")
    .filter(Boolean);
}

function extractSessionTokenFromSetCookies(
  response: Pick<Response, "headers">,
): string | undefined {
  try {
    for (const sc of getSetCookieHeaders(response.headers)) {
      const match = sc.match(
        /(?:^|\s|;)(an_session|[\w.-]*session_token)=([^;]+)/i,
      );
      if (match) return match[2];
    }
  } catch {
    // Best-effort; treat as no token.
  }
  return undefined;
}

function extractSessionTokenFromAuthResponse(
  response: Response,
): string | undefined {
  const bearer = response.headers.get("set-auth-token")?.trim();
  if (bearer) return bearer;
  const cookie = extractSessionTokenFromSetCookies(response);
  return cookie ? decodeSessionCookieValue(cookie) : undefined;
}

/**
 * Better Auth fixes cookie attributes at construction from an env-derived URL,
 * which is `http://localhost:3000` in a cloud dev container behind an https
 * proxy. That Lax cookie is dropped inside a cross-site iframe (the Builder
 * editor), bouncing a fresh signup back to sign-in. Upgrade the attributes per
 * request, and never rename the cookie: Better Auth reads it by name.
 */
function upgradeBetterAuthCookieForRequest(
  event: H3Event,
  cookie: string,
): string[] {
  if (crossSiteCookieAttrs(event).sameSite !== "none") return [cookie];
  if (/(?:^|;)\s*SameSite=None/i.test(cookie)) return [cookie];
  const [nameValue, ...attrs] = cookie.split(";").map((part) => part.trim());
  const kept = attrs.filter(
    (attr) => !/^(SameSite|Secure|Partitioned)(?:=|$)/i.test(attr),
  );
  const upgraded = [
    nameValue,
    ...kept,
    "Secure",
    "SameSite=None",
    "Partitioned",
  ].join("; ");
  return isCookieDeletion(attrs) ? [cookie, upgraded] : [upgraded];
}

function isCookieDeletion(attrs: string[]): boolean {
  return attrs.some((attr) => {
    const [key, value = ""] = attr.split("=").map((part) => part.trim());
    if (/^max-age$/i.test(key)) return Number(value) <= 0;
    if (/^expires$/i.test(key)) return Date.parse(value) <= Date.now();
    return false;
  });
}

function upgradeBetterAuthSetCookies(event: H3Event, headers: Headers): void {
  const cookies = getSetCookieHeaders(headers);
  const upgraded = cookies.flatMap((cookie) =>
    upgradeBetterAuthCookieForRequest(event, cookie),
  );
  if (
    upgraded.length === cookies.length &&
    upgraded.every((cookie, i) => cookie === cookies[i])
  ) {
    return;
  }
  headers.delete("set-cookie");
  for (const cookie of upgraded) headers.append("set-cookie", cookie);
}

function forwardBetterAuthSetCookies(
  event: H3Event,
  result: unknown,
  options: { excludeSessionCookies?: boolean } = {},
): void {
  if (!result || typeof result !== "object") return;
  const headers = (result as { headers?: Headers }).headers;
  if (!headers || typeof headers.get !== "function") return;
  for (const cookie of getSetCookieHeaders(headers)) {
    if (options.excludeSessionCookies && isBetterAuthSessionCookie(cookie)) {
      continue;
    }
    for (const upgraded of upgradeBetterAuthCookieForRequest(event, cookie)) {
      event.res?.headers?.append("set-cookie", upgraded);
    }
  }
}

function isBetterAuthSessionCookie(cookie: string): boolean {
  return /(?:^|;\s*)(?:__Secure-)?[^=;\s]+(?:[.-])(?:session_token|session_data)=/i.test(
    cookie,
  );
}

function betterAuthChallengeCookieHeader(result: unknown): string {
  if (!result || typeof result !== "object") return "";
  const headers = (result as { headers?: Headers }).headers;
  if (!headers || typeof headers.get !== "function") return "";
  return getSetCookieHeaders(headers)
    .filter((cookie) => !isBetterAuthSessionCookie(cookie))
    .map((cookie) => cookie.split(";", 1)[0]?.trim() ?? "")
    .filter((cookie) => cookie.includes("="))
    .join("; ");
}

async function rotateTwoFactorSession(
  event: H3Event,
  session: AuthSession,
  result: unknown,
): Promise<void> {
  const headers = (result as { headers?: Headers } | null)?.headers;
  const cookieToken = headers && extractSessionTokenFromSetCookies({ headers });
  if (!cookieToken) return;
  if (!session.token) throw new Error("The current session token is missing.");

  const replacement = await resolveBetterAuthSessionToken(cookieToken);
  if (!replacement) {
    throw new Error(
      "Better Auth replaced the session without a resolvable token.",
    );
  }
  if (replacement.token === session.token) return;
  await replaceSession(session.token, replacement.token, replacement.email);
  setFrameworkSessionCookie(event, replacement.token);
}

function betterAuthApiBody(result: unknown): Record<string, any> {
  if (!result || typeof result !== "object") return {};
  const response = (result as { response?: unknown }).response;
  if (response && typeof response === "object") {
    return response as Record<string, any>;
  }
  return result as Record<string, any>;
}

function betterAuthHeadersForSession(event: H3Event, token?: string): Headers {
  const headers = betterAuthRequestHeaders(event);
  if (token) headers.set("authorization", `Bearer ${token}`);
  return headers;
}

async function signInWithEmailPassword(
  event: H3Event,
  auth: BetterAuthInstance,
  email: string,
  password: string,
): Promise<Record<string, any>> {
  const result = await auth.api.signInEmail({
    body: { email, password },
    headers: betterAuthRequestHeaders(event),
    returnHeaders: true,
  });
  const body = betterAuthApiBody(result);
  if (body.twoFactorRedirect === true) {
    // Keep the short-lived Better Auth challenge cookie, but never expose the
    // Better Auth session/cache cookies to the browser. The framework mirrors
    // the verified token into its own session cookie after the second factor.
    forwardBetterAuthSetCookies(event, result, {
      excludeSessionCookies: true,
    });
  }
  return body;
}

async function completePasswordSignIn(
  event: H3Event,
  token: string,
  email: string,
): Promise<void> {
  await addSession(token, email);
  if (isElectronRequest(event)) {
    await writeDesktopSso({
      email,
      token,
      expiresAt: Date.now() + sessionMaxAge * 1000,
    });
  }
  setSignInCookies(event, token);
}

function setSignInCookies(event: H3Event, token: string): void {
  if (
    betterAuthSessionCookieNames().some(
      (name) => getCookieValues(event, name).length > 0,
    )
  ) {
    clearBetterAuthSessionCookies(event);
  }
  setFrameworkSessionCookie(event, token);
  clearIdentityGoogleAuthCookie(event);
  setFirstRunOnboardingCookie(event);
}

function getAccessTokens(): string[] {
  const single = process.env.ACCESS_TOKEN;
  const multi = process.env.ACCESS_TOKENS;
  const tokens: string[] = [];
  if (single) tokens.push(single);
  if (multi) {
    for (const t of multi.split(",")) {
      const trimmed = t.trim();
      if (trimmed && !tokens.includes(trimmed)) tokens.push(trimmed);
    }
  }
  return tokens;
}

function getBearerSessionToken(event: H3Event): string | undefined {
  const auth = getHeader(event, "authorization");
  if (!auth) return undefined;
  const match = /^Bearer\s+(.+)$/i.exec(auth.trim());
  return match?.[1]?.trim() || undefined;
}

async function getBearerLegacySession(
  event: H3Event,
): Promise<AuthSession | null> {
  const bearerToken = getBearerSessionToken(event);
  if (!bearerToken) return null;
  // /auth/session hands out the Better Auth token; sign-in paths that skip the
  // legacy `sessions` mirror, or a mirror row past its max age, would otherwise
  // make that token worthless as a bearer.
  const email =
    (await getSessionEmail(bearerToken)) ??
    (await emailFromActiveBetterAuthSessionToken(bearerToken));
  return email
    ? enrichLegacySessionIdentity(await mapLegacySession(email, bearerToken))
    : null;
}

/**
 * Verify a connect-minted MCP OAuth access token presented as
 * `Authorization: Bearer <jwt>` and resolve it to a session.
 *
 * `agent-native connect` mints this token for the local Plans publish flow and
 * POSTs it to the HOSTED action route
 * `/_agent-native/actions/import-visual-plan-source`. That token is audience-
 * bound to the app's canonical MCP resource (`{appUrl}/mcp`; the legacy
 * `/_agent-native/mcp` resource is also accepted), not to the legacy `sessions`
 * table — so the legacy bearer lookup above never matches it.
 * Reuse the MCP surface's canonical `verifyAuth` here so the HTTP action surface
 * honors EXACTLY the tokens the MCP endpoint honors: same signature check, same
 * audience binding to THIS app's resource, same connect-token revocation gate.
 * It resolves to the same `{ userEmail, orgId }` identity the MCP path uses, so
 * downstream `accessFilter` / ownable-data scoping is identical.
 *
 * `allowDevOpen: false` and the `userEmail` guard ensure an invalid token (or a
 * bare ACCESS_TOKEN with no owner hint) never escalates to an unauthenticated
 * or unscoped identity on this path — it strictly adds acceptance of verified,
 * audience-bound caller tokens, nothing more. Custom routes can opt in by
 * calling this helper explicitly; generic `getSession` calls keep this token
 * limited to action routes by default.
 */
export async function getMcpOAuthBearerSession(
  event: H3Event,
): Promise<AuthSession | null> {
  const authHeader = getHeader(event, "authorization");
  if (!authHeader) return null;
  const bearerToken = getBearerSessionToken(event);
  if (!bearerToken) return null;

  let identityVerificationUnavailableErrorClass:
    | typeof import("../mcp/build-server.js").McpIdentityVerificationUnavailableError
    | undefined;
  let identityVerificationRefusedErrorClass:
    | typeof import("../mcp/build-server.js").McpIdentityVerificationRefusedError
    | undefined;
  let connectUrl: string | undefined;
  try {
    const [oauthRoute, mcp] = await Promise.all([
      import("../mcp/oauth-route.js"),
      import("../mcp/build-server.js"),
    ]);
    connectUrl = oauthRoute.getMcpConnectUrl(event);
    identityVerificationUnavailableErrorClass =
      mcp.McpIdentityVerificationUnavailableError;
    identityVerificationRefusedErrorClass =
      mcp.McpIdentityVerificationRefusedError;
    const { getMcpOAuthAudiences } = oauthRoute;
    const { verifyAuth, resolveMcpIdentityOrgId } = mcp;
    const result = await verifyAuth(authHeader, undefined, {
      resourceUrl: getMcpOAuthAudiences(event),
      allowDevOpen: false,
      requestOrigin: getOrigin(event),
      event,
    });
    if (!result.authed && result.unavailable) {
      markCredentialMembershipUnavailable(event);
      return null;
    }
    if (!result.authed) {
      if (result.refusal) {
        markBearerCredentialRefused(event, result.refusal, connectUrl);
      }
      return null;
    }
    const identity = result.identity;
    if (
      !identity?.userEmail ||
      !isDeploymentEmailDomainAllowed(identity.userEmail)
    )
      return null;
    if (identity.orgId === null) markExplicitPersonalOrgScope(event);
    const orgId = await resolveMcpIdentityOrgId(identity);
    markVerifiedMcpCredentialForEvent(event, {
      userEmail: identity.userEmail,
      ...(identity.oauthClientId
        ? { oauthClientId: identity.oauthClientId }
        : {}),
    });
    if (
      identity.identityAssurance === "service" &&
      identity.orgId &&
      orgId === identity.orgId
    ) {
      markVerifiedServiceIdentityForEvent(event, {
        userEmail: identity.userEmail,
        orgId: identity.orgId,
      });
    }
    return {
      email: identity.userEmail,
      token: bearerToken,
      ...(orgId ? { orgId } : {}),
    };
  } catch (e) {
    if (
      identityVerificationRefusedErrorClass &&
      e instanceof identityVerificationRefusedErrorClass
    ) {
      markBearerCredentialRefused(event, "invalid", connectUrl);
      return null;
    }
    if (
      identityVerificationUnavailableErrorClass &&
      e instanceof identityVerificationUnavailableErrorClass
    ) {
      if (e.retryable === false) throw e;
      markCredentialMembershipUnavailable(event);
      return null;
    }
    console.error("[auth] MCP OAuth bearer verification error:", e);
    return null;
  }
}

function isFrameworkActionRoute(event: H3Event): boolean {
  const { rawPath } = getRequestPathAndSearch(event);
  const path = stripAppBasePath(rawPath);
  return (
    path === "/_agent-native/actions" ||
    path.startsWith("/_agent-native/actions/")
  );
}

async function getBearerSession(event: H3Event): Promise<AuthSession | null> {
  const legacy = await getBearerLegacySession(event);
  if (legacy) return legacy;
  if (!isFrameworkActionRoute(event)) return null;
  return getMcpOAuthBearerSession(event);
}

function shouldExposeSessionTokenInBody(event: H3Event): boolean {
  const origin = getHeader(event, "origin");
  if (origin && DESKTOP_AUTH_TOKEN_BODY_ORIGINS.has(origin)) return true;

  // Some native WebViews do not consistently emit an Origin header for
  // programmatic fetches. The desktop app marks same-server requests with
  // X-Request-Source; browsers can only use that cross-origin after our CORS
  // allowlist has approved the origin, and same-origin pages already receive
  // an equivalent httpOnly session cookie on successful login.
  const requestSource = getHeader(event, "x-request-source");
  return (
    !origin && (requestSource === "clips-desktop" || requestSource === "mobile")
  );
}

function isClipsDesktopAuthRequest(event: H3Event): boolean {
  return (
    getHeader(event, "x-request-source") === "clips-desktop" &&
    shouldExposeSessionTokenInBody(event)
  );
}

function authLoginResponse(
  event: H3Event,
  token: string,
  email?: string,
): { ok: true; token?: string; email?: string } {
  if (!shouldExposeSessionTokenInBody(event)) return { ok: true };
  return email ? { ok: true, token, email } : { ok: true, token };
}

function decodeEmailVerificationTokenEmail(request: Request): string | null {
  try {
    const token = new URL(request.url).searchParams.get("token");
    const payloadSegment = token?.split(".")[1];
    if (!payloadSegment) return null;
    const payload = JSON.parse(
      Buffer.from(payloadSegment, "base64url").toString("utf8"),
    ) as { email?: unknown; updateTo?: unknown };
    return normalizeAuthEmail(payload.updateTo ?? payload.email);
  } catch {
    return null;
  }
}

function verifyEmailRedirectHasError(
  location: string,
  requestUrl: string,
): boolean {
  try {
    return new URL(location, requestUrl).searchParams.has("error");
  } catch {
    return /[?&]error=/.test(location);
  }
}

function sanitizeVerificationErrorRedirect(
  location: string,
  requestUrl: string,
): string {
  const basePath = getAppBasePath();
  const config = getAppConfig();
  const homePath = resolveAppHomePath(config.app, config.workspace);
  const request = new URL(requestUrl);
  let callback: URL;
  try {
    callback = new URL(location, request);
  } catch {
    return `${basePath}${SIGN_IN_ENTRY_PATH}?error=verification_link_invalid`;
  }
  callback.searchParams.delete("error");
  callback.searchParams.delete("verified");
  const sameOrigin = callback.origin === request.origin;
  const journey = signInJourney({
    at: sameOrigin
      ? `${callback.pathname}${callback.search}${callback.hash}`
      : "",
    continuation: sameOrigin
      ? callback.searchParams.get(SIGN_IN_CONTINUATION_PARAM)
      : null,
    legacyReturn: sameOrigin
      ? callback.searchParams.get(SIGN_IN_LEGACY_RETURN_PARAM)
      : null,
    basePath,
    homePath,
  });
  const resume = new URL(journey.resumeHref, request);
  resume.searchParams.delete("error");
  resume.searchParams.delete("verified");
  const signInHref =
    journey.signInHref ??
    signInJourney({
      at: `${resume.pathname}${resume.search}${resume.hash}`,
      basePath,
      homePath,
    }).signInHref ??
    `${basePath}${SIGN_IN_ENTRY_PATH}`;
  const recovery = new URL(signInHref, request);
  recovery.searchParams.set("error", "verification_link_invalid");
  return `${recovery.pathname}${recovery.search}`;
}

/**
 * The sign-in page for the app the request came from, carrying the path the
 * user was trying to reach as the continuation. A cancelled provider login used
 * to offer "Back to login" pointing at "/", which on the workspace deploy
 * landed on /dispatch/chat and dropped the app and its `?c=` continuation
 * (QA AUTH-04).
 */
function signInReturnHref(returnUrl: string | null | undefined): string {
  const basePath = getAppBasePath();
  const at = safeReturnPath(returnUrl);
  const { homePath, workspaceId } = getAppConfig().app;
  const journey = signInJourney({
    at: at === "/" ? "" : at,
    basePath,
    homePath: resolveAppHomePath(
      {
        ...(homePath === undefined ? {} : { homePath }),
        ...(workspaceId === undefined ? {} : { workspaceId }),
      },
      getAppConfig().workspace,
    ),
  });
  return journey.signInHref ?? `${basePath}${SIGN_IN_ENTRY_PATH}`;
}

function appendVerifiedParamToLocation(location: string): string {
  const hashIndex = location.indexOf("#");
  const beforeHash = hashIndex >= 0 ? location.slice(0, hashIndex) : location;
  const hash = hashIndex >= 0 ? location.slice(hashIndex) : "";
  const sep = beforeHash.includes("?") ? "&" : "?";
  return `${beforeHash}${sep}verified=1${hash}`;
}

async function ensureEmailVerifiedForRedirect(
  request: Request,
  response: Response,
): Promise<void> {
  let email = decodeEmailVerificationTokenEmail(request);
  try {
    email = (await emailFromVerificationResponseSession(response)) ?? email;
  } catch (error) {
    console.warn(
      "[auth] could not resolve the magic-link session for verification repair:",
      error instanceof Error ? error.constructor.name : typeof error,
    );
  }
  if (!email) return;
  try {
    const db = getDbExec();
    await db.execute({
      sql: 'UPDATE "user" SET email_verified = TRUE WHERE email = ? AND (email_verified = FALSE OR email_verified IS NULL)',
      args: [email],
    });

    const verified = await db.execute({
      sql: 'SELECT 1 FROM "user" WHERE email = ? AND email_verified = TRUE LIMIT 1',
      args: [email],
    });
    if (verified.rows.length === 0) return;
  } catch (error) {
    captureAuthError(error, { route: "verify-email", email });
    return;
  }
  try {
    await acceptPendingInvitationsForEmail(email);
  } catch (error) {
    console.error(
      "[auth] failed to reconcile pending invitations after email verification",
      error,
    );
  }
}

async function emailFromBetterAuthSessionToken(
  token: string,
): Promise<string | null> {
  const db = getDbExec();
  try {
    const { rows } = await db.execute({
      sql: 'SELECT u.email FROM "session" s JOIN "user" u ON u.id = s.user_id WHERE s.token = ? LIMIT 1',
      args: [token],
    });
    return normalizeAuthEmail(rows[0]?.email ?? rows[0]?.[0]);
  } catch (error) {
    if (
      isMissingBetterAuthTable(error, "session") ||
      isMissingBetterAuthTable(error, "user")
    ) {
      return null;
    }
    throw error;
  }
}

function parseTimestampMs(raw: unknown): number {
  if (raw instanceof Date) return raw.getTime();
  if (typeof raw === "number") return raw;
  if (typeof raw === "string" && raw.trim() !== "") return Date.parse(raw);
  return Number.NaN;
}

async function resolveActiveBetterAuthSessionToken(
  token: string,
): Promise<{ email: string; rolled: boolean } | null> {
  try {
    const client = getDbExec();
    const { rows } = await retrySessionRead(() =>
      client.execute({
        sql: 'SELECT u.email, s.expires_at, s.created_at, s.updated_at FROM "session" s JOIN "user" u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > NOW() LIMIT 1',
        args: [token],
      }),
    );
    const email = normalizeAuthEmail(rows[0]?.email ?? rows[0]?.[0]);
    if (!email) return null;
    const expiresMs = parseTimestampMs(rows[0]?.expires_at ?? rows[0]?.[1]);
    const createdMs = parseTimestampMs(rows[0]?.created_at ?? rows[0]?.[2]);
    const updatedMs = parseTimestampMs(rows[0]?.updated_at ?? rows[0]?.[3]);
    const lastRefreshedMs = Number.isFinite(updatedMs) ? updatedMs : createdMs;
    const now = Date.now();
    const intendedLifetimeMs =
      Number.isFinite(expiresMs) && Number.isFinite(lastRefreshedMs)
        ? expiresMs - lastRefreshedMs
        : Number.NaN;
    let rolled = false;
    if (
      Number.isFinite(intendedLifetimeMs) &&
      intendedLifetimeMs > SESSION_ROLL_INTERVAL_MS &&
      now - lastRefreshedMs >= SESSION_ROLL_INTERVAL_MS
    ) {
      const nextExpires = new Date(now + sessionMaxAge * 1000).toISOString();
      const updatedAt = new Date(now).toISOString();
      try {
        await client.execute({
          sql: 'UPDATE "session" SET expires_at = ?, updated_at = ? WHERE token = ?',
          args: [nextExpires, updatedAt, token],
        });
        rolled = true;
      } catch (error) {
        console.warn(
          "[auth] failed to roll Better Auth session expiry:",
          error instanceof Error ? error.message : error,
        );
      }
    }
    return { email, rolled };
  } catch (error) {
    if (
      isMissingBetterAuthTable(error, "session") ||
      isMissingBetterAuthTable(error, "user")
    ) {
      return null;
    }
    throw error;
  }
}

async function emailFromActiveBetterAuthSessionToken(
  token: string,
): Promise<string | null> {
  const resolved = await resolveActiveBetterAuthSessionToken(token);
  return resolved ? resolved.email : null;
}

function isMissingBetterAuthTable(error: unknown, table: string): boolean {
  return (
    !!error &&
    typeof error === "object" &&
    (error as { code?: unknown }).code === "42P01" &&
    describeDbError(error).includes(`relation "${table}" does not exist`)
  );
}

function getPresentedCookieSessionToken(
  event: H3Event,
  sessionToken: string | undefined,
): string | undefined {
  if (!sessionToken) return undefined;
  const presented = [
    ...getFrameworkSessionCookieValues(event),
    ...getBetterAuthSessionTokenValues(event),
  ].flatMap(sessionTokenLookupCandidates);
  return presented.includes(sessionToken) ? sessionToken : undefined;
}

function getPresentedSessionTokenCandidates(event: H3Event): string[] {
  const bearerToken = getBearerSessionToken(event);
  return [
    ...new Set(
      [
        ...getFrameworkSessionCookieValues(event),
        ...getBetterAuthSessionTokenValues(event),
        ...(bearerToken ? [bearerToken] : []),
      ].flatMap(sessionTokenLookupCandidates),
    ),
  ];
}

async function getPresentedSessionIdentities(
  event: H3Event,
  tokens: string[],
  resolveBetterAuthTokens: boolean,
): Promise<Set<string>> {
  const identities = new Set<string>();
  const addIdentity = (email: string | null | undefined) => {
    const normalized = normalizeAuthEmail(email);
    if (normalized) identities.add(normalized);
  };

  addIdentity((await resolveSessionUncached(event))?.email);
  addIdentity(
    (await resolveSessionUncached(event, { ignoreEmbedSession: true }))?.email,
  );
  for (const email of await resolveEmbedSessionCookieOwners(
    getCookieValues(event, EMBED_SESSION_COOKIE),
  )) {
    addIdentity(email);
  }
  for (const token of tokens) {
    const legacyEmail = await getSessionEmail(token);
    addIdentity(legacyEmail);
    if (!legacyEmail && resolveBetterAuthTokens) {
      addIdentity(await emailFromBetterAuthSessionToken(token));
    }
  }
  return identities;
}

async function emailFromVerificationResponseSession(
  response: Response,
): Promise<string | null> {
  const sessionToken = extractSessionTokenFromAuthResponse(response);
  if (!sessionToken) return null;
  const resolved = await resolveBetterAuthSessionToken(sessionToken);
  if (!resolved) return null;
  return resolved.email;
}

function decodeSessionCookieValue(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function sessionTokenLookupCandidates(value: string): string[] {
  const decoded = decodeSessionCookieValue(value);
  const tokens: string[] = [];
  for (const token of [value, decoded]) {
    if (token && !tokens.includes(token)) tokens.push(token);
    const cut = token.lastIndexOf(".");
    if (cut > 0) {
      const unsigned = token.slice(0, cut);
      if (unsigned && !tokens.includes(unsigned)) tokens.push(unsigned);
    }
  }
  return tokens;
}

async function resolveBetterAuthSessionToken(
  value: string,
): Promise<{ token: string; email: string } | null> {
  for (const token of sessionTokenLookupCandidates(value)) {
    const email = await emailFromBetterAuthSessionToken(token);
    if (email) return { token, email };
  }
  return null;
}

const UNSAFE_DECODED_COOKIE_VALUE = /[^\u0000-\u00ff]|[\0\r\n]/;

function decodeCookieHeader(raw: string): string {
  return raw
    .split(";")
    .map((part) => {
      const trimmed = part.trim();
      const eq = trimmed.indexOf("=");
      if (eq <= 0) return trimmed;
      const name = trimmed.slice(0, eq).trim();
      const raw = trimmed.slice(eq + 1).trim();
      const value = decodeSessionCookieValue(raw);
      return `${name}=${UNSAFE_DECODED_COOKIE_VALUE.test(value) ? raw : value}`;
    })
    .filter(Boolean)
    .join("; ");
}

function betterAuthRequestHeaders(event: H3Event): Headers {
  const headers = new Headers();
  const cookie = getHeader(event, "cookie");
  if (cookie) headers.set("cookie", decodeCookieHeader(cookie));
  const authorization = getHeader(event, "authorization");
  if (authorization) headers.set("authorization", authorization);
  return headers;
}

function mergeStagedCookies(event: H3Event, response: Response): Response {
  const staged = event.res?.headers?.getSetCookie?.() ?? [];
  if (staged.length === 0) return response;
  const headers = new Headers();
  for (const [key, value] of response.headers.entries()) {
    if (key.toLowerCase() === "set-cookie") continue;
    headers.append(key, value);
  }
  for (const cookie of getSetCookieHeaders(response.headers)) {
    headers.append("set-cookie", cookie);
  }
  for (const cookie of staged) headers.append("set-cookie", cookie);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function persistMagicLinkLegacySession(
  event: H3Event,
  response: Response,
): Promise<void> {
  const rawToken = extractSessionTokenFromAuthResponse(response);
  if (!rawToken) return;
  let resolved: { token: string; email: string } | null;
  try {
    resolved = await resolveBetterAuthSessionToken(rawToken);
  } catch (error) {
    console.error(
      "[auth] failed to resolve magic-link session:",
      error instanceof Error ? error.constructor.name : typeof error,
    );
    setFrameworkSessionCookie(event, decodeSessionCookieValue(rawToken));
    return;
  }
  const token = resolved?.token ?? decodeSessionCookieValue(rawToken);
  setFrameworkSessionCookie(event, token);
  if (!resolved) return;
  clearIdentityGoogleAuthCookie(event);
  try {
    await addSession(resolved.token, resolved.email);
  } catch (error) {
    console.error("[auth] failed to persist magic-link session", error);
  }
}

/**
 * Bad-credential / already-registered errors are normal user behavior, not
 * bugs we want to investigate. Filtering them out keeps Sentry signal
 * actionable — a real anomaly (DB error, Better Auth init crash, missing
 * table) shows up clearly because it doesn't match any of these patterns.
 */
const EXPECTED_AUTH_FAILURE_PATTERNS: RegExp[] = [
  /invalid\s+(email|password|credentials)/i,
  /\[?body\.email\]?\s+invalid input/i,
  /password.*incorrect/i,
  /user\s+(not\s+found|already\s+exists)/i,
  /email\s+already/i,
  /already\s+(exists|registered|in\s+use)/i,
  /not\s+verified/i,
  /INVITE_ONLY|invite-only/i,
  /SIGNUP_UNAVAILABLE/i,
  /SIGNUP_DOMAIN_NOT_ALLOWED|SIGNUP_VERIFIED_EMAIL_REQUIRED/i,
  /sign[_ -]?up.*disabled|SIGNUP_DISABLED/i,
];

const VALID_AUTH_EMAIL_MESSAGE =
  "Enter a valid email address, like you@example.com.";
const AUTH_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AUTH_CREDENTIALS_REQUIRED_MESSAGE = "Enter your email and password.";
const AUTH_EMAIL_NOT_VERIFIED_MESSAGE =
  "Your email isn't verified yet. Check your inbox for a verification link.";
const AUTH_ACCOUNT_EXISTS_MESSAGE =
  "An account with this email already exists. Sign in instead or reset your password.";
const AUTH_PASSWORD_REQUIRED_MESSAGE = "Enter a password.";
const CUSTOM_AUTH_LOGIN_UNSUPPORTED_MESSAGE =
  "This app uses a custom auth provider. Sign in through that provider instead of the built-in email and password login.";
const AUTH_LOGIN_FALLBACK =
  "We couldn't sign you in right now. Please try again.";
const AUTH_MAGIC_LINK_FALLBACK =
  "We couldn't send a sign-in link right now. Please try again.";
const AUTH_MAGIC_LINK_UNAVAILABLE =
  "Magic-link sign-in requires a configured email provider.";
const AUTH_EMAIL_VERIFICATION_UNAVAILABLE =
  "Email verification requires a configured email provider.";
const AUTH_EMAIL_CHANGE_UNAVAILABLE =
  "Changing your email requires a configured email provider.";
// A reset email cannot be delivered without a provider. Say so instead of the
// success message, which told the user to check an inbox that will never get a
// link (QA AUTH-03). The fact is deployment-wide, so it reveals nothing about
// whether a given address has an account.
const AUTH_PASSWORD_RECOVERY_UNAVAILABLE =
  "Password recovery isn't available on this deployment because no email provider is configured. Ask an administrator to reset your password.";
const AUTH_SIGNUP_FALLBACK =
  "We couldn't create your account right now. Please try again.";
const AUTH_VERIFICATION_LINK_FALLBACK =
  "This verification link is invalid or expired. Request a new one.";
const AUTH_RESET_PASSWORD_FALLBACK =
  "We couldn't update your password. The link may have expired; request a new one.";
const AUTH_RESET_EMAIL_FALLBACK =
  "We couldn't send a password reset email. Check your email and try again.";
const AUTH_GENERIC_FALLBACK =
  "We couldn't complete that request right now. Please try again.";
const AUTH_GOOGLE_FALLBACK =
  "We couldn't sign you in with Google right now. Please try again.";
const AUTH_GOOGLE_CANCELLED =
  "Google sign-in was cancelled. Try again when you're ready.";
const AUTH_GOOGLE_START_FALLBACK =
  "We couldn't start Google sign-in. Please try again.";
const AUTH_GOOGLE_LINK_EXPIRED =
  "This sign-in link is invalid or has expired. Start the sign-in process again.";

function isTechnicalAuthErrorMessage(message: string): boolean {
  return /failed query|\bselect\b.*\bfrom\b|\binsert\b.*\binto\b|\bupdate\b.*\bset\b|\bdelete\b.*\bfrom\b|\bsql\b|database|relation .* does not exist|column .* does not exist|syntax error|constraint|connection refused|econn|timeout/i.test(
    message,
  );
}

function isAuthPasswordTooShortMessage(message: string): boolean {
  return /password.*(?:at least|minimum|min(?:imum)?|too short)/i.test(message);
}

function isAuthPasswordTooLongMessage(message: string): boolean {
  return /password.*(?:at most|maximum|max(?:imum)?|too long)/i.test(message);
}

function isAuthPasswordRequiredMessage(message: string): boolean {
  return /password.*(?:required|missing)/i.test(message);
}

function isAuthEmailNotVerifiedMessage(message: string): boolean {
  return /(?:email|account).*(?:not verified|unverified)|not verified/i.test(
    message,
  );
}

function isAuthAccountExistsMessage(message: string): boolean {
  return /(?:already exists|already registered|already in use|user exists|user already|duplicate key|unique constraint|unique.*(?:email|constraint))/i.test(
    message,
  );
}

function isAuthInvalidCredentialsMessage(message: string): boolean {
  return /(?:invalid|incorrect|wrong).*?(?:email|password|credentials)|(?:email|password|credentials).*?(?:invalid|incorrect|wrong)/i.test(
    message,
  );
}

function normalizeAuthEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return AUTH_EMAIL_PATTERN.test(email) ? email : null;
}

async function requiredAuthProviderForEmail(
  email: string,
): Promise<ResolvedRequiredAuthProvider> {
  const provider = await getRequiredAuthProviderForEmail(email);
  if (provider) return provider;
  return (await isGoogleSignInRequiredForEmail(email)) ? "google" : null;
}

async function resumeIdentityRekeyForSession(email: string): Promise<void> {
  try {
    const module = (await import("./better-auth-instance.js")) as {
      resumeIdentityRekeysForEmail?: (value: string) => Promise<void>;
    };
    if (typeof module.resumeIdentityRekeysForEmail !== "function") return;
    await module.resumeIdentityRekeysForEmail(email);
  } catch (error) {
    if (/No "resumeIdentityRekeysForEmail" export/.test(String(error))) {
      return;
    }
    console.error("[identity] failed to resume pending email rekey", error);
  }
}

export function publicAuthError(
  error: unknown,
  fallback: string,
  event?: H3Event,
): { message: string; statusCode?: number; code?: string } {
  const authError = error as { code?: unknown; message?: unknown };
  const message =
    typeof authError?.message === "string" ? authError.message : "";
  const code = typeof authError?.code === "string" ? authError.code : "";
  const details = `${code} ${message}`.trim();

  // Matched by code, not by the refusal error classes: many specs mock
  // ../db/client.js, and an unmocked class import would break them. On a
  // deploy without a database or auth secret, Better Auth fails at startup
  // and the fallback auth routes answer every request through this helper.
  if (code === DEPLOY_SETTINGS_REQUIRED_CODE) {
    return {
      message:
        "This deployment is missing required settings. Set them in the host's environment, then redeploy.",
      statusCode: 503,
      code: DEPLOY_SETTINGS_REQUIRED_CODE,
    };
  }
  if (details.includes(AUTH_SIGNUP_DOMAIN_NOT_ALLOWED_CODE)) {
    return {
      message: signupDomainNotAllowedMessage(
        getAppConfig().access.allowedEmailDomains,
      ),
      statusCode: 403,
      code: AUTH_SIGNUP_DOMAIN_NOT_ALLOWED_CODE,
    };
  }
  if (details.includes(AUTH_SIGNUP_VERIFIED_EMAIL_REQUIRED_CODE)) {
    const copy = event
      ? requestAuthCopy(event)
      : resolveNativeAuthCopy(undefined);
    return {
      message: copy.signupVerifiedEmailRequired,
      statusCode: 403,
      code: AUTH_SIGNUP_VERIFIED_EMAIL_REQUIRED_CODE,
    };
  }
  if (details.includes(AUTH_SIGNUP_UNAVAILABLE_CODE)) {
    return {
      message: "We couldn't create an account with this email address.",
      statusCode: 403,
      code: AUTH_SIGNUP_UNAVAILABLE_CODE,
    };
  }
  if (details.includes(AUTH_SIGNUP_INVITE_ONLY_CODE)) {
    return {
      message:
        "This workspace is invite-only. Ask an administrator for an invitation.",
      statusCode: 403,
      code: AUTH_SIGNUP_INVITE_ONLY_CODE,
    };
  }
  // Better Auth refuses the sign-up when the deployment disables it (for
  // example a hosted deployment that requires verified email without an email
  // provider configured). Name that instead of the generic fallback.
  if (/sign[_ -]?up.*disabled|SIGNUP_DISABLED/i.test(details)) {
    return {
      message:
        "This workspace isn't accepting new accounts right now. Ask an administrator for an invitation.",
      statusCode: 403,
      code: "SIGNUP_DISABLED",
    };
  }
  if (
    isAuthEmailValidationMessage(details) ||
    /invalid[_ -]?email/i.test(code)
  ) {
    return { message: VALID_AUTH_EMAIL_MESSAGE, statusCode: 400 };
  }
  if (
    isAuthPasswordTooShortMessage(details) ||
    /password[_ -]?(too[_ -]?short|minimum)/i.test(code)
  ) {
    return { message: PASSWORD_MIN_LENGTH_MESSAGE, statusCode: 400 };
  }
  if (
    isAuthPasswordTooLongMessage(details) ||
    /password[_ -]?(too[_ -]?long|maximum)/i.test(code)
  ) {
    return { message: PASSWORD_MAX_LENGTH_MESSAGE, statusCode: 400 };
  }
  if (isAuthPasswordRequiredMessage(details)) {
    return { message: AUTH_PASSWORD_REQUIRED_MESSAGE, statusCode: 400 };
  }
  if (isAuthEmailNotVerifiedMessage(details)) {
    return { message: AUTH_EMAIL_NOT_VERIFIED_MESSAGE, statusCode: 403 };
  }
  if (
    isAuthAccountExistsMessage(details) ||
    /user[_ -]?already[_ -]?exists/i.test(code)
  ) {
    return { message: AUTH_ACCOUNT_EXISTS_MESSAGE, statusCode: 409 };
  }
  if (isAuthInvalidCredentialsMessage(details)) {
    return { message: "The email or password is incorrect.", statusCode: 401 };
  }
  if (isTechnicalAuthErrorMessage(details)) {
    return { message: fallback, statusCode: 500 };
  }
  return { message: fallback };
}

function publicAuthErrorFromPayload(
  payload: Record<string, unknown>,
  fallback: string,
  event?: H3Event,
): { message: string; statusCode?: number; code?: string } {
  const payloadError =
    typeof payload.error === "string" ? payload.error : undefined;
  const code =
    typeof payload.code === "string"
      ? payload.code
      : typeof payload.errorCode === "string"
        ? payload.errorCode
        : payloadError && /^[A-Z0-9_ -]+$/.test(payloadError)
          ? payloadError
          : undefined;
  const message =
    typeof payload.message === "string"
      ? payload.message
      : payloadError && code !== payloadError
        ? payloadError
        : undefined;
  return publicAuthError({ code, message }, fallback, event);
}

function betterAuthErrorFallback(path: string): string {
  if (path.includes("reset-password")) return AUTH_RESET_PASSWORD_FALLBACK;
  if (path.includes("request-password-reset")) return AUTH_RESET_EMAIL_FALLBACK;
  if (path.includes("verify-email")) return AUTH_VERIFICATION_LINK_FALLBACK;
  if (path.includes("send-verification-email")) {
    return "We couldn't resend the verification email. Please try again.";
  }
  if (path.includes("sign-in/magic-link")) return AUTH_MAGIC_LINK_FALLBACK;
  if (path.includes("sign-in/email")) {
    return "The email or password is incorrect.";
  }
  if (path.includes("sign-up/email")) return AUTH_SIGNUP_FALLBACK;
  return AUTH_GENERIC_FALLBACK;
}

async function sanitizeBetterAuthErrorResponse(
  response: Response,
  fallback: string,
  request: { path: string; method: string; event: H3Event },
): Promise<Response> {
  if (response.status < 400) return response;
  const payload = await response
    .clone()
    .json()
    .catch(() => undefined);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return response;
  }
  const rawPayload = payload as Record<string, unknown>;

  const authError = publicAuthErrorFromPayload(
    rawPayload,
    fallback,
    request.event,
  );
  if (
    authError.code !== AUTH_SIGNUP_UNAVAILABLE_CODE &&
    authError.code !== AUTH_SIGNUP_INVITE_ONLY_CODE &&
    authError.code !== AUTH_SIGNUP_VERIFIED_EMAIL_REQUIRED_CODE &&
    authError.code !== AUTH_SIGNUP_DOMAIN_NOT_ALLOWED_CODE
  ) {
    const code =
      typeof rawPayload.code === "string"
        ? rawPayload.code
        : typeof rawPayload.errorCode === "string"
          ? rawPayload.errorCode
          : typeof rawPayload.error === "string"
            ? rawPayload.error
            : undefined;
    const message =
      typeof rawPayload.message === "string" ? rawPayload.message : undefined;
    console.error("[agent-native][auth] better-auth error", {
      status: response.status,
      code,
      message,
      path: request.path,
      method: request.method,
    });
    captureAuthError(
      new Error(
        `Better Auth ${response.status} ${code ?? "UNKNOWN"}: ${message ?? "no message"}`,
      ),
      { route: "better-auth", path: request.path },
    );
  }
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.set("content-type", "application/json");
  return new Response(
    JSON.stringify({
      error: authError.message,
      message: authError.message,
      ...(authError.code ? { code: authError.code } : {}),
    }),
    {
      status:
        authError.message === fallback
          ? response.status
          : (authError.statusCode ?? response.status),
      statusText: response.statusText,
      headers,
    },
  );
}

function isAuthEmailValidationMessage(message: string): boolean {
  if (/password|credential/i.test(message)) return false;
  return (
    /\bemail\b/i.test(message) &&
    /(invalid|input|required|format)/i.test(message)
  );
}

export function isExpectedAuthFailure(error: unknown): boolean {
  const msg = (error as { message?: unknown })?.message;
  if (typeof msg !== "string") return false;
  return EXPECTED_AUTH_FAILURE_PATTERNS.some((re) => re.test(msg));
}

let sessionMaxAge = DEFAULT_MAX_AGE;

export const authSessionsStore = defineStore({
  id: "auth_sessions",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        const createSql = `
          CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            email TEXT,
            created_at BIGINT NOT NULL
          )
        `;
        await ensureTableExists("sessions", createSql);
        await ensureColumnExists(
          "sessions",
          "email",
          `ALTER TABLE sessions ADD COLUMN IF NOT EXISTS email TEXT`,
        );
      },
    },
    {
      name: "widen-bigint",
      run: async () => {
        await widenIntColumnsToBigInt("sessions", ["created_at"]);
      },
    },
  ],
});

export function ensureSessionTable(): Promise<void> {
  return authSessionsStore.ready();
}

async function retryIfSessionsMissing<T>(op: () => Promise<T>): Promise<T> {
  try {
    return await op();
  } catch (e: any) {
    if (e?.code !== "42P01") throw e;
    const msg = String(e?.message ?? "");
    if (!msg.includes("sessions")) throw e;
    authSessionsStore.reset();
    await ensureSessionTable();
    return await op();
  }
}

export async function addSession(token: string, email?: string): Promise<void> {
  await ensureSessionTable();
  const client = getDbExec();
  await retryIfSessionsMissing(() =>
    client.execute({
      sql: `INSERT INTO sessions (token, email, created_at) VALUES (?, ?, ?) ON CONFLICT (token) DO UPDATE SET email=EXCLUDED.email, created_at=EXCLUDED.created_at`,
      args: [token, email ?? null, Date.now()],
    }),
  );
}

async function replaceSession(
  oldToken: string,
  newToken: string,
  email?: string,
): Promise<void> {
  await ensureSessionTable();
  const client = getDbExec();
  if (!client.transaction) {
    throw new Error("Session rotation requires database transactions.");
  }
  await retryIfSessionsMissing(() =>
    client.transaction!(async (tx) => {
      await tx.execute({
        sql: `INSERT INTO sessions (token, email, created_at) VALUES (?, ?, ?) ON CONFLICT (token) DO UPDATE SET email=EXCLUDED.email, created_at=EXCLUDED.created_at`,
        args: [newToken, email ?? null, Date.now()],
      });
      await tx.execute({
        sql: `DELETE FROM sessions WHERE token = ?`,
        args: [oldToken],
      });
    }),
  );
}

export async function hasLegacySessionForEmail(
  email: string,
): Promise<boolean> {
  await ensureSessionTable();
  const client = getDbExec();
  const result = await retryIfSessionsMissing(() =>
    client.execute({
      sql: `SELECT 1 FROM sessions WHERE email = ? LIMIT 1`,
      args: [email],
    }),
  );
  return result.rows.length > 0;
}

export async function removeSession(token: string): Promise<void> {
  await ensureSessionTable();
  const client = getDbExec();
  await retryIfSessionsMissing(() =>
    client.execute({
      sql: `DELETE FROM sessions WHERE token = ?`,
      args: [token],
    }),
  );
}

/**
 * The one logout implementation, shared by every auth mode's route.
 *
 * Login mints a session by mirroring one token into the framework's
 * `an_session` cookie, the legacy `sessions` table (`addSession`), AND
 * Better Auth's own `"session"` table. The framework sign-in path does not
 * issue Better Auth's session cookie, so `auth.api.signOut()` may not find the
 * token. Deleting the `"session"` row directly by tokens from either cookie
 * family closes that gap. Better Auth's own cookies are also cleared across
 * host/domain and partition scopes because its signOut only clears the current
 * scope. Failed revocation preserves session cookies so the same token can be
 * retried instead of making the browser appear signed out while it stays live.
 * Embed sessions use a server-side cutoff because CHIPS copies in other
 * top-level-site partitions cannot be deleted from this response.
 */
async function betterAuthTablesAvailable(tx: DbExec): Promise<boolean> {
  const { rows } = await tx.execute({
    sql: `SELECT to_regclass('"user"') AS user_table, to_regclass('"session"') AS session_table`,
    args: [],
  });
  const tables = rows[0] as
    | {
        user_table?: unknown;
        session_table?: unknown;
        0?: unknown;
        1?: unknown;
      }
    | undefined;
  if (!tables) throw new Error("Could not inspect Better Auth tables.");
  return (
    Boolean(tables.user_table ?? tables[0]) &&
    Boolean(tables.session_table ?? tables[1])
  );
}

async function performLogout(
  event: H3Event,
  getAuth: () => Promise<BetterAuthInstance | null> | BetterAuthInstance | null,
): Promise<{ ok: true } | { error: string }> {
  const candidates = getPresentedSessionTokenCandidates(event);
  let revocationFailed = false;
  let auth: BetterAuthInstance | null = null;
  try {
    auth = await getAuth();
  } catch (error) {
    revocationFailed = true;
    captureAuthError(error, { route: "logout" });
  }

  try {
    const identities = await getPresentedSessionIdentities(
      event,
      candidates,
      Boolean(auth || revocationFailed),
    );
    await ensureSessionTable();
    await revokeEmbedSessionsForOwners([...identities], async (tx) => {
      const canRevokeBetterAuth = auth
        ? await betterAuthTablesAvailable(tx)
        : false;
      for (const token of candidates) {
        await tx.execute({
          sql: "DELETE FROM sessions WHERE token = ?",
          args: [token],
        });
        if (canRevokeBetterAuth) {
          await tx.execute({
            sql: 'DELETE FROM "session" WHERE token = ?',
            args: [token],
          });
        }
      }
    });
  } catch (error) {
    captureAuthError(error, { route: "logout" });
    setResponseStatus(event, 503);
    return { error: "Unable to revoke session" };
  }

  if (!revocationFailed) {
    clearFrameworkSessionCookies(event);
    clearIdentityGoogleAuthCookie(event);
    clearFirstRunOnboardingCookie(event);
    optOutOfAuthDisabledSession(event);

    if (additionalClearSession) {
      try {
        await additionalClearSession(event);
      } catch (error) {
        // The user would still resolve as signed in through the additional
        // provider, so sign-out has not worked.
        revocationFailed = true;
        captureAuthError(error, { route: "logout" });
      }
    }

    if (auth) {
      try {
        const result = await auth.api.signOut({
          headers: event.headers,
          returnHeaders: true,
        });
        forwardBetterAuthSetCookies(event, result);
      } catch (error) {
        // Better Auth's own signOut looks for its own session cookie, which
        // this framework never issues to the browser (see the doc comment
        // above) — expected to fail on essentially every call today, so this
        // is logged for local debugging rather than tracked as an anomaly.
        console.warn("[auth] Better Auth signOut failed during logout:", error);
      }
    }

    clearBetterAuthSessionCookies(event);

    if (isElectronRequest(event)) await clearDesktopSso();
  }

  if (revocationFailed) {
    setResponseStatus(event, 503);
    return { error: "Unable to revoke session" };
  }
  return { ok: true };
}

export async function logout(
  event: H3Event,
): Promise<{ ok: true } | { error: string }> {
  return performLogout(event, () => getBetterAuth());
}

async function resolveLegacySessionEmail(
  token: string,
): Promise<{ email: string; rolled: boolean } | null> {
  // Only a release-owned server runtime reads the migration ledger here and
  // issues no DDL; retrying anywhere else would wrap request-time migrations.
  if (releaseOwnedSchemaRuntime() === "server") {
    await retrySessionRead(ensureSessionTable);
  } else {
    await ensureSessionTable();
  }
  const client = getDbExec();
  const { rows } = await retryIfSessionsMissing(() =>
    retrySessionRead(() =>
      client.execute({
        sql: `SELECT email, created_at FROM sessions WHERE token = ?`,
        args: [token],
      }),
    ),
  );
  if (rows.length === 0) return null;
  const rawCreatedAt = rows[0].created_at;
  const createdAt =
    typeof rawCreatedAt === "number"
      ? rawCreatedAt
      : typeof rawCreatedAt === "string" && rawCreatedAt.trim() !== ""
        ? Number(rawCreatedAt)
        : Number.NaN;
  const now = Date.now();
  if (Number.isFinite(createdAt) && now - createdAt > sessionMaxAge * 1000) {
    await client.execute({
      sql: `DELETE FROM sessions WHERE token = ?`,
      args: [token],
    });
    return null;
  }
  const email = (rows[0].email as string) ?? null;
  if (!email) return null;
  let rolled = false;
  if (
    Number.isFinite(createdAt) &&
    now - createdAt >= SESSION_ROLL_INTERVAL_MS
  ) {
    try {
      await client.execute({
        sql: `UPDATE sessions SET created_at = ? WHERE token = ?`,
        args: [now, token],
      });
      rolled = true;
    } catch (error) {
      console.warn(
        "[auth] failed to roll legacy session expiry:",
        error instanceof Error ? error.message : error,
      );
    }
  }
  return { email, rolled };
}

export async function getSessionEmail(token: string): Promise<string | null> {
  const resolved = await resolveLegacySessionEmail(token);
  return resolved ? resolved.email : null;
}

type LegacySessionEmailVerification =
  | "verified"
  | "unverified"
  | "absent"
  | "unreadable";

async function resolveLegacySessionEmailVerification(
  email: string,
): Promise<LegacySessionEmailVerification> {
  try {
    const { rows } = await getDbExec().execute({
      sql: 'SELECT email_verified FROM "user" WHERE LOWER(email) = LOWER(?) LIMIT 1',
      args: [email],
    });
    if (rows.length === 0) return "absent";
    return emailVerificationFromColumn(rows[0].email_verified);
  } catch (error) {
    console.warn(
      "[auth] failed to resolve legacy session email verification:",
      error instanceof Error ? error.message : error,
    );
    return "unreadable";
  }
}

function emailVerificationFromColumn(
  value: unknown,
): LegacySessionEmailVerification {
  if (value === true || value === 1 || value === "1") return "verified";
  if (value === false || value === 0 || value === "0") return "unverified";
  return "unreadable";
}

type LegacySessionUserRead =
  | {
      kind: "canonical";
      canonicalUser: CanonicalLegacyUser;
      verification: LegacySessionEmailVerification;
    }
  | { kind: "two-step" };

/**
 * One `"user"` read for both legacy-session lookups: it is the verification
 * query widened to the profile columns. Its row is also the canonical Better
 * Auth user only when the stored address is already the normalized one, since
 * Better Auth's adapter matches that exact value and `"user".email` is unique.
 * Anything else keeps the two-step path, which also backfills a missing user.
 */
async function readLegacySessionUser(
  email: string,
): Promise<LegacySessionUserRead> {
  if (!getBetterAuthSync()) return { kind: "two-step" };
  let row: Record<string, unknown> | undefined;
  try {
    const { rows } = await getDbExec().execute({
      sql: 'SELECT id, email, name, image, email_verified FROM "user" WHERE LOWER(email) = LOWER(?) LIMIT 1',
      args: [email],
    });
    row = rows[0] as Record<string, unknown> | undefined;
  } catch {
    // The two-step path repeats both reads and reports their failures.
    return { kind: "two-step" };
  }
  if (
    !row ||
    typeof row.id !== "string" ||
    row.email !== email.trim().toLowerCase()
  ) {
    return { kind: "two-step" };
  }
  return {
    kind: "canonical",
    canonicalUser: {
      user: {
        id: row.id,
        email: row.email,
        ...(typeof row.name === "string" ? { name: row.name } : {}),
        image: typeof row.image === "string" ? row.image : null,
      },
      accounts: [],
    },
    verification: emailVerificationFromColumn(row.email_verified),
  };
}

function legacySessionWithVerification(
  email: string,
  token: string,
  verification: LegacySessionEmailVerification,
): AuthSession {
  return {
    email,
    ...(verification === "verified"
      ? { emailVerified: true }
      : verification === "unverified"
        ? { emailVerified: false }
        : {}),
    token,
  };
}

async function mapLegacySession(
  email: string,
  token: string,
): Promise<AuthSession> {
  return legacySessionWithVerification(
    email,
    token,
    await resolveLegacySessionEmailVerification(email),
  );
}

let customGetSession: ((event: H3Event) => Promise<AuthSession | null>) | null =
  null;
let customGetBrowserSession: AuthOptions["getBrowserSession"] | null = null;
let additionalGetSession: AuthOptions["getAdditionalSession"] | null = null;
let additionalGetBrowserSession:
  | AuthOptions["getAdditionalBrowserSession"]
  | null = null;
let additionalClearSession: AuthOptions["clearAdditionalSession"] | null = null;
let warnedMissingBrowserSession = false;
let trustCustomEmailVerification = false;

interface AuthGuardConfig {
  getLoginHtml: (event: H3Event, rawPath: string) => string;
  /**
   * The page served instead of sign-in, or null when sign-in can work. Set
   * only where the framework's own accounts sign people in; a custom
   * `getSession` has its own requirements.
   */
  getSetupRequiredHtml?: (event: H3Event, rawPath: string) => string | null;
  authMode?: OnboardingHtmlOptions["authMode"];
  rootAuth: boolean;
  publicPaths: string[];
  publicPathsWithQueryToken: Array<{ path: string; queryParam: string }>;
  publicCorsPaths: string[];
  workspaceAppAudience: WorkspaceAppAudience;
  workspaceAppPublicPaths: string[];
  workspaceAppProtectedPaths: string[];
}
let _authGuardConfig: AuthGuardConfig | null = null;
// Pin the registry to globalThis so template plugins and framework routes that
// load Core through different SSR bundle or pnpm peer graphs still share it.
// Scope entries by H3 app so a route registered by one app cannot become public
// in another app that happens to share the same Node realm.
const AUTH_PUBLIC_PATHS_REGISTRY_KEY = Symbol.for(
  "@agent-native/core/auth.publicPaths",
);
export { isSessionResolutionUnavailable };

/**
 * How long to wait before re-reading a session after a database connect failure,
 * or null when the failure is not one that a brief wait can fix.
 *
 * A shared database can refuse logins for a few seconds at a time under the
 * load of the deployment's own background functions ("partial pkt in login phase", WebSocket
 * connect failures). The db layer already gates reconnects (DbConnectCooldownError
 * says how much of its cooldown is left) and times a connect out after 8s, but the
 * session path gave up on the first error and answered 503 "Session unavailable",
 * which is a broken page for someone who is signed in. Waiting out a cooldown that
 * short is cheaper than that page, so the wait is bounded by the cooldown the error
 * reports, and never longer than the budget below.
 */
const SESSION_READ_RETRY_BUDGET_MS = 1_200;

export function sessionReadRetryDelayMs(error: unknown): number | null {
  const message = error instanceof Error ? error.message : String(error ?? "");
  const cooldown = /not attempting again for (\d+)ms/.exec(message);
  if (cooldown) {
    const remaining = Number(cooldown[1]);
    return remaining > 0 && remaining <= SESSION_READ_RETRY_BUDGET_MS
      ? remaining
      : null;
  }
  if (
    /DB \w+ timed out after \d+ms|WebSocket ErrorEvent|server login has been failing|"neon:retryable":true/i.test(
      message,
    )
  )
    return 250;
  return null;
}

/** Run a session read, retrying once when the database was briefly unreachable. */
async function retrySessionRead<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    const delay = sessionReadRetryDelayMs(error);
    if (delay === null) throw error;
    console.warn(
      `[auth] session read hit a database connect failure, retrying in ${delay}ms:`,
      error instanceof Error ? error.name : "unknown",
    );
    await new Promise((resolve) => setTimeout(resolve, delay));
    return await read();
  }
}

function readBetterAuthSession(
  ba: Pick<BetterAuthInstance, "api">,
  headers: Headers,
): ReturnType<BetterAuthInstance["api"]["getSession"]> {
  return retrySessionRead(() => ba.api.getSession({ headers }));
}

async function getLegacyCookieSessionSafely(
  event: H3Event,
): Promise<AuthSession | null> {
  try {
    return await getLegacyCookieSession(event);
  } catch (error) {
    console.error("[auth] legacy cookie session resolution error:", error);
    markSessionResolutionUnavailable(event, "legacy-cookie", error);
    return null;
  }
}

interface AuthPublicPathRegistry {
  exactPathsByApp: WeakMap<object, Set<string>>;
}
interface GlobalWithAuthPublicPaths {
  [AUTH_PUBLIC_PATHS_REGISTRY_KEY]?: AuthPublicPathRegistry;
}

const _registeredAuthExactPublicPaths = new Set<string>();

function getAuthPublicPathRegistry(): AuthPublicPathRegistry {
  const globals = globalThis as unknown as GlobalWithAuthPublicPaths;
  return (globals[AUTH_PUBLIC_PATHS_REGISTRY_KEY] ??= {
    exactPathsByApp: new WeakMap(),
  });
}

function getRegisteredAuthExactPaths(app?: object): Set<string> {
  if (!app) return _registeredAuthExactPublicPaths;
  const registry = getAuthPublicPathRegistry();
  let paths = registry.exactPathsByApp.get(app);
  if (!paths) {
    paths = new Set();
    registry.exactPathsByApp.set(app, paths);
  }
  return paths;
}

const _genericGoogleOAuthRoutesEnabled = new WeakMap<object, boolean>();

/**
 * Allow framework routes with their own non-cookie authentication to reach
 * the handler. The handler remains responsible for verifying the credential.
 *
 * Registered paths are exact matches, where a `:name` segment stands for any
 * one segment: `/x/:id` admits `/x/abc`, never `/x` or `/x/abc/more`.
 * `/x/:id(uuidv4)` restricts that segment to a lowercase UUID v4.
 * These are registered separately from
 * template auth options because framework routes can be mounted after the auth
 * plugin and must also work in custom workspace deployments that do not own a
 * template auth file.
 */
export function registerAuthPublicPaths(
  paths: readonly string[],
  app?: object,
): void {
  const registeredPaths = getRegisteredAuthExactPaths(app);
  for (const path of paths) {
    const normalized = typeof path === "string" ? path.trim() : "";
    if (!normalized.startsWith("/")) continue;
    registeredPaths.add(normalized);
  }
}

function resolveAuthPublicPaths(
  paths: readonly string[] | undefined,
): string[] {
  return [...new Set(paths ?? [])];
}

function resolveAuthExactPublicPaths(app?: object): string[] {
  return [
    ...new Set([
      ..._registeredAuthExactPublicPaths,
      ...(app ? getRegisteredAuthExactPaths(app) : []),
    ]),
  ];
}

function getRequestHost(event: H3Event): string | undefined {
  return (
    getHeader(event, "x-forwarded-host") ??
    getHeader(event, "host") ??
    undefined
  );
}

function parseRequestUrl(rawUrl: string | undefined): URL | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl, "http://an.invalid");
  } catch {
    // coercion-ok: an invalid request URL has no query context to classify.
    return null;
  }
}

function hasInitialPromptQuery(rawUrl: string | undefined): boolean {
  return !!parseRequestUrl(rawUrl)?.searchParams.get("initialPrompt")?.trim();
}

function requestHasInitialPrompt(event: H3Event): boolean {
  const rawUrl = event.node?.req?.url ?? event.path ?? "/";
  if (hasInitialPromptQuery(rawUrl)) return true;

  const requestUrl = parseRequestUrl(rawUrl);
  if (!requestUrl) return false;
  const continuation = requestUrl.searchParams.get(SIGN_IN_CONTINUATION_PARAM);
  if (
    continuation &&
    hasInitialPromptQuery(
      decodeContinuation(continuation, getConfiguredAppBasePath()) ?? undefined,
    )
  ) {
    return true;
  }

  const legacyReturn = requestUrl.searchParams.get(SIGN_IN_LEGACY_RETURN_PARAM);
  return legacyReturn ? hasInitialPromptQuery(legacyReturn) : false;
}

function getOnboardingHtmlOptions(
  options: AuthOptions,
  event?: H3Event,
  rawPath?: string,
  authMode?: OnboardingHtmlOptions["authMode"],
): OnboardingHtmlOptions {
  return {
    authMode,
    googleOnly: options.googleOnly,
    googleScopes: options.googleScopes,
    marketing: options.marketing,
    signupLegalNotice: options.signupLegalNotice,
    googleAuthMode: options.googleAuthMode,
    renderSignInPage: options.renderSignInPage,
    authHeadHtml: options.authHeadHtml,
    signInDestinationCopy: options.signInDestinationCopy,
    requestHost: event ? getRequestHost(event) : undefined,
    requestPath: rawPath,
    requestOrigin: event ? getOrigin(event) : undefined,
    initialPrompt: event ? requestHasInitialPrompt(event) : false,
    builderSignupEnabled: event
      ? isBuilderSignupExperimentEnabled(event)
      : false,
  };
}

function getAuthOnboardingHtml(
  options: AuthOptions,
  event?: H3Event,
  rawPath?: string,
  authMode?: OnboardingHtmlOptions["authMode"],
): string {
  return getOnboardingHtml(
    getOnboardingHtmlOptions(options, event, rawPath, authMode),
  );
}

function getDeploySettingsRequiredPage(
  event: H3Event,
  rawPath: string,
): string | null {
  const keys = getSignInBlockingSettingKeys();
  if (keys.length === 0) return null;
  const { locale, dir } = resolveLocaleFromRequest({
    acceptLanguage: getHeader(event, "accept-language"),
  });
  return getDeploySettingsRequiredHtml({
    keys,
    locale,
    dir,
    requestPath: rawPath,
  });
}

function getOnboardingLoginHtmlConfig(
  options: AuthOptions,
  authMode?: OnboardingHtmlOptions["authMode"],
): Pick<
  AuthGuardConfig,
  "getLoginHtml" | "getSetupRequiredHtml" | "authMode" | "rootAuth"
> {
  const { loginHtml } = options;
  if (loginHtml) {
    return {
      getLoginHtml: () => loginHtml,
      getSetupRequiredHtml: getDeploySettingsRequiredPage,
      authMode,
      rootAuth: options.rootAuth ?? true,
    };
  }
  // Rendered only for a request that shows it: rendering a copy up front cost
  // every cold instance's first request.
  return {
    authMode,
    rootAuth: options.rootAuth ?? options.marketing !== undefined,
    getLoginHtml: (event, rawPath) =>
      getAuthOnboardingHtml(options, event, rawPath, authMode),
    getSetupRequiredHtml: getDeploySettingsRequiredPage,
  };
}

function resolveWorkspaceAppAudience(
  options: Pick<AuthOptions, "workspaceAppAudience"> = {},
): WorkspaceAppAudience {
  return normalizeWorkspaceAppAudience(
    options.workspaceAppAudience ?? workspaceAppAudienceFromEnv(),
  );
}

function resolveWorkspaceAppRouteAccess(
  options: Pick<
    AuthOptions,
    "workspaceAppPublicPaths" | "workspaceAppProtectedPaths"
  > = {},
): { publicPaths: string[]; protectedPaths: string[] } {
  const env = workspaceAppRouteAccessFromEnv();
  return {
    publicPaths: options.workspaceAppPublicPaths ?? env.publicPaths,
    protectedPaths: options.workspaceAppProtectedPaths ?? env.protectedPaths,
  };
}

function setGenericGoogleOAuthRoutesEnabled(
  app: H3App,
  enabled: boolean,
): void {
  if (app && typeof app === "object") {
    _genericGoogleOAuthRoutesEnabled.set(app, enabled);
  }
}

function areGenericGoogleOAuthRoutesEnabled(app: H3App): boolean {
  return _genericGoogleOAuthRoutesEnabled.get(app as object) !== false;
}

// Desktop OAuth exchange store — holds session tokens keyed by a unique flow
// ID so native apps (Tauri, Electron) that open OAuth in the system browser
// can retrieve the token after the callback completes on the server.
//
// The sessions table with a "dex:" prefixed key is authoritative across
// instances. The in-memory Map tracks local challenges and error fallback.
// Exchange entries carry a verifier hash so a flow id alone can never retrieve
// a session token.
export interface DesktopExchangeErrorPayload {
  message: string;
  code?: string;
  accountId?: string;
  existingOwner?: string;
  attemptedOwner?: string;
}

type DesktopExchangeEntry =
  | {
      challenge: true;
      verifierHash: string;
      browserBindingHash?: string;
      expiresAt: number;
    }
  | { error: DesktopExchangeErrorPayload; expiresAt: number };
type DesktopExchangeStoredEntry =
  | {
      challenge: true;
      verifierHash: string;
      browserBindingHash?: string;
    }
  | { token: string; email: string; verifierHash?: string }
  | { error: DesktopExchangeErrorPayload };

type DesktopExchangeDbReadResult =
  | { status: "missing" }
  | { status: "unavailable" }
  | { status: "malformed"; packed: string | null }
  | { status: "entry"; entry: DesktopExchangeStoredEntry; packed: string };

type DesktopExchangeDbConsumeResult =
  | { status: "missing" }
  | { status: "unavailable" }
  | { status: "malformed"; packed: string | null }
  | { status: "entry"; entry: DesktopExchangeStoredEntry };

const _desktopExchanges = new Map<string, DesktopExchangeEntry>();
const DESKTOP_EXCHANGE_ERROR_PREFIX = "__error__::";
const DESKTOP_MAGIC_LINK_CHALLENGE_PREFIX = "__magic-link-challenge__::";
const DESKTOP_MAGIC_LINK_EXCHANGE_PREFIX = "__magic-link-exchange__::";
export const DESKTOP_OAUTH_BROWSER_BINDING_COOKIE = "an_desktop_oauth_binding";
const DESKTOP_AUTH_TOKEN_BODY_ORIGINS = new Set([
  "tauri://localhost",
  "http://tauri.localhost",
  "https://tauri.localhost",
  "http://localhost:1420",
]);

const DESKTOP_EXCHANGE_TTL_MS = 10 * 60 * 1000;

function normalizeDesktopFlowId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const flowId = value.trim();
  return /^[A-Za-z0-9_-]{1,128}$/.test(flowId) ? flowId : null;
}

function normalizeDesktopFlowVerifier(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const verifier = value.trim();
  return /^[A-Za-z0-9_-]{32,128}$/.test(verifier) ? verifier : null;
}

function desktopFlowVerifierHash(verifier: string): string {
  return crypto.createHash("sha256").update(verifier).digest("base64url");
}

function matchesDesktopHash(actualHash: string, expectedHash: string): boolean {
  const actual = Buffer.from(actualHash);
  const expected = Buffer.from(expectedHash);
  return (
    actual.length === expected.length &&
    crypto.timingSafeEqual(actual, expected)
  );
}

function matchesDesktopFlowVerifier(
  verifier: string,
  expectedHash: string,
): boolean {
  const actual = Buffer.from(desktopFlowVerifierHash(verifier));
  const expected = Buffer.from(expectedHash);
  return (
    actual.length === expected.length &&
    crypto.timingSafeEqual(actual, expected)
  );
}

function parseDesktopExchangeStoredEntry(
  packed: string,
): DesktopExchangeStoredEntry | null {
  try {
    if (packed.startsWith(DESKTOP_MAGIC_LINK_CHALLENGE_PREFIX)) {
      const raw = packed.slice(DESKTOP_MAGIC_LINK_CHALLENGE_PREFIX.length);
      const parts = raw.split("::");
      if (parts.length > 2) return null;
      const [verifierHash, browserBindingHash] = parts;
      if (!isValidDesktopFlowVerifierHash(verifierHash)) return null;
      if (
        browserBindingHash !== undefined &&
        !isValidDesktopFlowVerifierHash(browserBindingHash)
      ) {
        return null;
      }
      return {
        challenge: true,
        verifierHash,
        ...(browserBindingHash ? { browserBindingHash } : {}),
      };
    }
    if (packed.startsWith(DESKTOP_EXCHANGE_ERROR_PREFIX)) {
      const raw = packed.slice(DESKTOP_EXCHANGE_ERROR_PREFIX.length);
      const parsed: unknown = JSON.parse(
        Buffer.from(raw, "base64url").toString(),
      );
      if (
        !parsed ||
        typeof parsed !== "object" ||
        typeof (parsed as { message?: unknown }).message !== "string"
      ) {
        return null;
      }
      return { error: parsed as DesktopExchangeErrorPayload };
    }
    const isMagicLinkExchange = packed.startsWith(
      DESKTOP_MAGIC_LINK_EXCHANGE_PREFIX,
    );
    const encoded = isMagicLinkExchange
      ? packed.slice(DESKTOP_MAGIC_LINK_EXCHANGE_PREFIX.length)
      : packed;
    const verifierSeparator = isMagicLinkExchange ? encoded.indexOf("::") : -1;
    const verifierHash =
      verifierSeparator >= 0 ? encoded.slice(0, verifierSeparator) : undefined;
    if (
      verifierHash !== undefined &&
      !isValidDesktopFlowVerifierHash(verifierHash)
    ) {
      return null;
    }
    const tokenAndEmail =
      verifierSeparator >= 0 ? encoded.slice(verifierSeparator + 2) : encoded;
    const sepIdx = tokenAndEmail.indexOf("::");
    if (sepIdx <= 0 || sepIdx === tokenAndEmail.length - 2) return null;
    const token = tokenAndEmail.slice(0, sepIdx);
    const email = tokenAndEmail.slice(sepIdx + 2);
    if (!token || !email) return null;
    return {
      token,
      email,
      ...(verifierHash ? { verifierHash } : {}),
    };
  } catch {
    // coercion-ok: malformed desktop exchange payloads are rejected as absent.
    return null;
  }
}

function isDesktopMagicLinkCallbackPath(value: string): boolean {
  try {
    return canonicalFrameworkPathname(
      new URL(value, "http://agent-native.invalid").pathname,
    ).endsWith("/_agent-native/auth/magic-link/desktop-callback");
  } catch {
    // coercion-ok: malformed callback URLs are treated as non-desktop callbacks.
    return false;
  }
}

function withDesktopMagicLinkFlow(
  callbackURL: string,
  flow: { flowId: string; verifier: string },
): string {
  const url = new URL(callbackURL, "http://agent-native.invalid");
  url.searchParams.set("flow_id", flow.flowId);
  url.searchParams.set("verifier", flow.verifier);
  return `${url.pathname}${url.search}${url.hash}`;
}

async function persistDesktopMagicLinkChallenge(
  flowId: string,
  verifierHash: string,
  browserBindingHash?: string,
): Promise<void> {
  await addSession(
    `dex:${flowId}`,
    `${DESKTOP_MAGIC_LINK_CHALLENGE_PREFIX}${verifierHash}${
      browserBindingHash ? `::${browserBindingHash}` : ""
    }`,
  );
}

function isValidDesktopFlowVerifierHash(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function prepareDesktopOAuthBrowserBinding(event: H3Event): string {
  let binding = getCookie(event, DESKTOP_OAUTH_BROWSER_BINDING_COOKIE);
  if (!binding || !/^[A-Za-z0-9_-]{43}$/.test(binding)) {
    binding = crypto.randomBytes(32).toString("base64url");
    setCookie(event, DESKTOP_OAUTH_BROWSER_BINDING_COOKIE, binding, {
      ...desktopOAuthBrowserBindingCookieAttrs(event),
      httpOnly: true,
      path: "/",
      maxAge: Math.floor(DESKTOP_EXCHANGE_TTL_MS / 1_000),
    });
  }
  return desktopFlowVerifierHash(binding);
}

export function matchesDesktopOAuthBrowserBinding(
  event: H3Event,
  expectedHash: string,
): boolean {
  const binding = getCookie(event, DESKTOP_OAUTH_BROWSER_BINDING_COOKIE);
  return Boolean(
    binding &&
    isValidDesktopFlowVerifierHash(expectedHash) &&
    matchesDesktopFlowVerifier(binding, expectedHash),
  );
}

async function issueDesktopMagicLinkFlow(): Promise<{
  flowId: string;
  verifier: string;
}> {
  const flowId = crypto.randomBytes(32).toString("base64url");
  const verifier = crypto.randomBytes(32).toString("base64url");
  const verifierHash = desktopFlowVerifierHash(verifier);
  try {
    await persistDesktopMagicLinkChallenge(flowId, verifierHash);
    _desktopExchanges.set(flowId, {
      challenge: true,
      verifierHash,
      expiresAt: Date.now() + DESKTOP_EXCHANGE_TTL_MS,
    });
  } catch (error) {
    _desktopExchanges.delete(flowId);
    throw error;
  }
  return { flowId, verifier };
}

export async function setDesktopExchange(
  flowId: string,
  token: string,
  email: string,
  verifierHash: string,
): Promise<void> {
  if (!isValidDesktopFlowVerifierHash(verifierHash)) {
    throw new Error("Invalid desktop exchange challenge.");
  }
  await persistDesktopExchangeToDB(flowId, token, email, verifierHash);
  _desktopExchanges.delete(flowId);
}

export async function registerDesktopExchange(
  flowId: string,
  verifier: string,
  browserBindingHash?: string,
): Promise<string> {
  const normalizedFlowId = normalizeDesktopFlowId(flowId);
  const normalizedVerifier = normalizeDesktopFlowVerifier(verifier);
  if (!normalizedFlowId || !normalizedVerifier) {
    throw new Error("Invalid desktop exchange challenge.");
  }
  if (
    browserBindingHash !== undefined &&
    !isValidDesktopFlowVerifierHash(browserBindingHash)
  ) {
    throw new Error("Invalid desktop exchange browser binding.");
  }
  const verifierHash = desktopFlowVerifierHash(normalizedVerifier);
  const current = _desktopExchanges.get(normalizedFlowId);
  if (current && current.expiresAt >= Date.now()) {
    if (
      "challenge" in current &&
      matchesDesktopFlowVerifier(normalizedVerifier, current.verifierHash)
    ) {
      if (
        browserBindingHash !== undefined &&
        (!current.browserBindingHash ||
          !matchesDesktopHash(current.browserBindingHash, browserBindingHash))
      ) {
        throw new Error("Desktop exchange flow is already in use.");
      }
      return current.verifierHash;
    }
    throw new Error("Desktop exchange flow is already in use.");
  }

  const stored = await readDesktopExchangeFromDB(normalizedFlowId);
  if (stored.status === "unavailable") {
    throw new Error("Desktop exchange storage is unavailable.");
  }
  if (stored.status === "malformed") {
    throw new Error("Desktop exchange storage is invalid.");
  }
  if (stored.status === "entry") {
    const storedEntry = stored.entry;
    if (
      "challenge" in storedEntry &&
      matchesDesktopFlowVerifier(normalizedVerifier, storedEntry.verifierHash)
    ) {
      if (
        browserBindingHash !== undefined &&
        (!storedEntry.browserBindingHash ||
          !matchesDesktopHash(
            storedEntry.browserBindingHash,
            browserBindingHash,
          ))
      ) {
        throw new Error("Desktop exchange flow is already in use.");
      }
      _desktopExchanges.set(normalizedFlowId, {
        challenge: true,
        verifierHash: storedEntry.verifierHash,
        ...(storedEntry.browserBindingHash
          ? { browserBindingHash: storedEntry.browserBindingHash }
          : {}),
        expiresAt: Date.now() + DESKTOP_EXCHANGE_TTL_MS,
      });
      return storedEntry.verifierHash;
    }
    throw new Error("Desktop exchange flow is already in use.");
  }

  try {
    await persistDesktopMagicLinkChallenge(
      normalizedFlowId,
      verifierHash,
      browserBindingHash,
    );
    _desktopExchanges.set(normalizedFlowId, {
      challenge: true,
      verifierHash,
      ...(browserBindingHash ? { browserBindingHash } : {}),
      expiresAt: Date.now() + DESKTOP_EXCHANGE_TTL_MS,
    });
  } catch (error) {
    _desktopExchanges.delete(normalizedFlowId);
    throw error;
  }
  return verifierHash;
}

export function setDesktopExchangeError(
  flowId: string,
  error: DesktopExchangeErrorPayload,
) {
  _desktopExchanges.set(flowId, {
    error,
    expiresAt: Date.now() + DESKTOP_EXCHANGE_TTL_MS,
  });
  void persistDesktopExchangeErrorToDB(flowId, error);
}

/**
 * Persist a desktop exchange entry to the sessions table so it survives
 * cross-instance routing (e.g. Cloudflare Workers). Stored under a synthetic
 * token key "dex:{flowId}"; the `email` column packs both the real session
 * token and the user email so they can be recovered in one query.
 * Fail closed when the durable exchange cannot be written. A token must not
 * be published only in memory because the callback and poll can land on
 * different instances.
 */
async function persistDesktopExchangeToDB(
  flowId: string,
  token: string,
  email: string,
  verifierHash?: string,
): Promise<void> {
  const packed = verifierHash
    ? `${DESKTOP_MAGIC_LINK_EXCHANGE_PREFIX}${verifierHash}::${token}::${email}`
    : `${token}::${email}`;
  await addSession(`dex:${flowId}`, packed);
}

async function persistDesktopExchangeErrorToDB(
  flowId: string,
  error: DesktopExchangeErrorPayload,
): Promise<void> {
  try {
    const payload = Buffer.from(JSON.stringify(error)).toString("base64url");
    await addSession(
      `dex:${flowId}`,
      `${DESKTOP_EXCHANGE_ERROR_PREFIX}${payload}`,
    );
  } catch {
    // coercion-ok: local polling can still deliver the error when durable storage is unavailable.
  }
}

async function readDesktopExchangeFromDB(
  flowId: string,
): Promise<DesktopExchangeDbReadResult> {
  try {
    const client = getDbExec();
    const { rows } = await client.execute({
      sql: `SELECT email FROM sessions WHERE token = ? AND created_at > ? LIMIT 1`,
      args: [`dex:${flowId}`, Date.now() - DESKTOP_EXCHANGE_TTL_MS],
    });
    if (rows.length === 0) return { status: "missing" };
    const packed = (rows[0].email ?? rows[0][0]) as string | null;
    if (packed === null) return { status: "malformed", packed };
    const entry = parseDesktopExchangeStoredEntry(packed);
    return entry
      ? { status: "entry", entry, packed }
      : { status: "malformed", packed };
  } catch {
    return { status: "unavailable" };
  }
}

async function consumeDesktopExchangeFromDB(
  flowId: string,
): Promise<DesktopExchangeDbConsumeResult> {
  try {
    const client = getDbExec();
    const { rows } = await client.execute({
      sql: `SELECT email FROM sessions WHERE token = ? AND created_at > ? LIMIT 1`,
      args: [`dex:${flowId}`, Date.now() - DESKTOP_EXCHANGE_TTL_MS],
    });
    if (rows.length === 0) return { status: "missing" };
    const packed = (rows[0].email ?? rows[0][0]) as string | null;
    const entry = packed ? parseDesktopExchangeStoredEntry(packed) : null;
    if (!entry) return { status: "malformed", packed };

    const deleted = await client.execute({
      sql: `DELETE FROM sessions WHERE token = ? AND created_at > ? AND email = ? RETURNING email`,
      args: [`dex:${flowId}`, Date.now() - DESKTOP_EXCHANGE_TTL_MS, packed],
    });
    if (deleted.rows.length === 0) return { status: "missing" };
    return { status: "entry", entry };
  } catch {
    // coercion-ok: a DB fallback outage leaves the exchange pending so polling can retry without consuming a token.
    return { status: "unavailable" };
  }
}

async function claimDesktopMagicLinkFlow(
  flowId: string,
  verifier: string,
  token: string,
  email: string,
): Promise<boolean> {
  const verifierHash = desktopFlowVerifierHash(verifier);
  const entry = _desktopExchanges.get(flowId);
  if (entry) {
    if (
      !("challenge" in entry) ||
      entry.expiresAt < Date.now() ||
      !matchesDesktopFlowVerifier(verifier, entry.verifierHash)
    ) {
      return false;
    }
    try {
      await persistDesktopExchangeToDB(flowId, token, email, verifierHash);
      _desktopExchanges.delete(flowId);
      return true;
    } catch {
      // coercion-ok: a failed persistence claim must not issue a native session token.
      return false;
    }
  }

  try {
    const client = getDbExec();
    const packed = `${DESKTOP_MAGIC_LINK_EXCHANGE_PREFIX}${verifierHash}::${token}::${email}`;
    const { rows } = await client.execute({
      sql: `UPDATE sessions SET email = ?, created_at = ? WHERE token = ? AND created_at > ? AND email = ? RETURNING email`,
      args: [
        packed,
        Date.now(),
        `dex:${flowId}`,
        Date.now() - DESKTOP_EXCHANGE_TTL_MS,
        `${DESKTOP_MAGIC_LINK_CHALLENGE_PREFIX}${verifierHash}`,
      ],
    });
    return rows.length > 0;
  } catch {
    // coercion-ok: a failed DB claim must not issue a native session token.
    return false;
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of _desktopExchanges) {
    if (v.expiresAt < now) _desktopExchanges.delete(k);
  }
}, 60_000).unref?.();

let _authGuardFn:
  | ((event: H3Event) => Promise<Response | object | string | void>)
  | null = null;

let _mountedApp: H3App | null = null;

export async function runAuthGuard(
  event: H3Event,
): Promise<Response | object | string | void> {
  if (!_authGuardFn) return;
  return _authGuardFn(event);
}

const MCP_DIRECTORY_CORS_ORIGINS = new Set([
  "https://chatgpt.com",
  "https://chat.openai.com",
  "https://platform.openai.com",
]);

const MCP_DIRECTORY_CORS_METHODS = "POST, GET, DELETE, OPTIONS";
const MCP_DIRECTORY_CORS_HEADERS =
  "Authorization, Content-Type, Accept, MCP-Protocol-Version, MCP-Session-Id, Last-Event-Id";

function applyCorsHeaders(
  event: H3Event,
  publicCorsPaths: string[] = [],
  requestPath?: string,
): {
  hasOrigin: boolean;
  allowed: boolean;
} {
  const origin = getHeader(event, "origin");
  if (!origin) return { hasOrigin: false, allowed: true };
  const requestedHeaders = String(
    getHeader(event, "access-control-request-headers") ?? "",
  )
    .toLowerCase()
    .split(",")
    .map((header) => header.trim());
  const mcpEmbedCorsRequest =
    isMcpEmbedCorsOrigin(origin) &&
    (requestHasEmbedAuthMarker(event) ||
      requestedHeaders.includes("authorization") ||
      requestedHeaders.includes(EMBED_TARGET_HEADER.toLowerCase()) ||
      requestedHeaders.includes(EMBED_TRANSPLANT_HEADER) ||
      Boolean(getHeader(event, EMBED_TARGET_HEADER)) ||
      Boolean(getHeader(event, EMBED_TRANSPLANT_HEADER)) ||
      Boolean(getHeader(event, "authorization")));
  const isPublicCorsPath = Boolean(
    requestPath && matchesPathList(requestPath, publicCorsPaths),
  );
  const allowedOrigin = getAllowedCorsOrigin(origin, {
    allowedOrigins: readCorsAllowedOrigins(),
    allowAnyOriginWhenNoAllowlist: isPublicCorsPath,
  });
  const responseOrigin = mcpEmbedCorsRequest ? origin : allowedOrigin;
  if (!responseOrigin) return { hasOrigin: true, allowed: false };
  setResponseHeader(event, "Access-Control-Allow-Origin", responseOrigin);
  setResponseHeader(event, "Vary", "Origin");
  // Public paths answer any origin without credentials, except an origin the
  // operator listed: that is the app's own UI on another origin, and its
  // client sends every request to this server with credentials.
  const credentialed = isPublicCorsPath
    ? isExplicitCorsAllowedOrigin(responseOrigin)
    : !mcpEmbedCorsRequest || shouldAllowMcpEmbedCredentials(responseOrigin);
  if (credentialed) {
    setResponseHeader(event, "Access-Control-Allow-Credentials", "true");
  }
  setResponseHeader(
    event,
    "Access-Control-Allow-Methods",
    "GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS",
  );
  setResponseHeader(
    event,
    "Access-Control-Allow-Headers",
    corsAllowHeadersFor(
      getHeader(event, "access-control-request-headers"),
      mcpEmbedCorsRequest
        ? MCP_EMBED_CORS_ALLOW_HEADERS
        : [
            "Content-Type",
            "Authorization",
            "X-Requested-With",
            "X-Request-Source",
            "X-Content-Save-Origin",
            "X-Agent-Native-CSRF",
            "X-User-Timezone",
            "X-User-Locale",
            "X-Agent-Native-Desktop-Verifier",
            "X-Agent-Native-Test-Traffic",
            EMBED_TARGET_HEADER,
          ].join(","),
    ),
  );
  setResponseHeader(
    event,
    "Access-Control-Expose-Headers",
    AGENT_NATIVE_CORS_EXPOSE_HEADERS,
  );
  return { hasOrigin: true, allowed: true };
}

function createAuthCorsHandler() {
  return defineEventHandler((event) => {
    const cors = applyCorsHeaders(event, _authGuardConfig?.publicCorsPaths);
    if (getMethod(event) !== "OPTIONS") return;

    if (cors.hasOrigin && !cors.allowed) {
      setResponseStatus(event, 403);
      return "";
    }

    setResponseStatus(event, 204);
    return "";
  });
}

function mountAuthCorsMiddleware(app: H3App): void {
  const handler = createAuthCorsHandler();
  app.use("/_agent-native/auth", handler);
  app.use("/_agent-native/google", handler);
}

function isFrameworkOAuthCallbackPath(pathname: string): boolean {
  return (
    pathname.startsWith("/_agent-native/") &&
    (pathname.endsWith("/callback") || pathname.includes("/callback/"))
  );
}

function getRequestPathAndSearch(event: H3Event): {
  rawPath: string;
  search: string;
} {
  const mountedPathname = (event as any).context?._mountedPathname;
  if (typeof mountedPathname === "string" && mountedPathname) {
    return { rawPath: mountedPathname, search: event.url?.search || "" };
  }
  return {
    rawPath: event.url.pathname,
    search: event.url.search,
  };
}

const NETLIFY_PREVIEW_GOOGLE_OAUTH_RELAY_HOST =
  "beta.dispatch.agent-native.com";

function previewGoogleOAuthRelayError(status: number): Response {
  return new Response("Preview Google sign-in could not be completed.", {
    status,
    headers: {
      "cache-control": "no-store",
      "content-type": "text/plain; charset=utf-8",
      "referrer-policy": "no-referrer",
    },
  });
}

function netlifyPreviewGoogleOAuthCallbackRelayResponse(
  event: H3Event,
): Response | undefined {
  const { rawPath, search } = getRequestPathAndSearch(event);
  const normalizedPath = stripAppBasePath(rawPath);
  if (
    getHeader(event, "host")?.trim().toLowerCase() !==
      NETLIFY_PREVIEW_GOOGLE_OAUTH_RELAY_HOST ||
    getHeader(event, "x-forwarded-proto") !== "https" ||
    normalizedPath !== "/_agent-native/google/callback"
  ) {
    return undefined;
  }

  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  );
  const outerState = params.get("state");
  if (!isNetlifyPreviewGoogleOAuthRelayState(outerState)) return undefined;

  const relay = decodeNetlifyPreviewGoogleOAuthRelayState(outerState);
  if (!relay || !isNetlifyPreviewGoogleOAuthCallbackUrl(relay.callbackUri)) {
    return previewGoogleOAuthRelayError(400);
  }

  params.set("state", relay.state);
  const target = new URL(relay.callbackUri);
  target.search = params.toString();

  return new Response(null, {
    status: 302,
    headers: {
      "cache-control": "no-store",
      location: target.href,
      "referrer-policy": "no-referrer",
    },
  });
}

export function desktopOAuthHandoffResponse(
  event: H3Event,
): Response | undefined {
  const { rawPath, search } = getRequestPathAndSearch(event);
  if (stripAppBasePath(rawPath) !== "/_agent-native/google/callback") {
    return undefined;
  }
  const query = search.startsWith("?") ? search.slice(1) : search;
  const state = decodeOAuthState(
    new URLSearchParams(query).get("state") ?? undefined,
    "",
  );
  if (!state.ok || !state.handoffScheme) return undefined;

  if (isWorkspaceGoogleOAuthProvider(state.provider)) {
    if (
      !state.flowId ||
      getCookie(
        event,
        workspaceOAuthFlowCookieName(state.provider, state.flowId),
      )
    ) {
      return undefined;
    }
  } else if (
    state.provider !== undefined ||
    !state.desktop ||
    state.mobile ||
    (state.flowId !== undefined
      ? !isValidDesktopFlowVerifierHash(state.desktopVerifierHash)
      : state.desktopVerifierHash !== undefined) ||
    !isValidDesktopFlowVerifierHash(state.desktopBrowserBindingHash) ||
    matchesDesktopOAuthBrowserBinding(event, state.desktopBrowserBindingHash)
  ) {
    return undefined;
  }
  return desktopOAuthHandoffPage(state.handoffScheme, query);
}

function workspaceOAuthCallbackRelayResponse(
  event: H3Event,
): Response | undefined {
  const { rawPath, search } = getRequestPathAndSearch(event);
  const normalizedPath = stripAppBasePath(rawPath);
  const basePath = getAppBasePath();
  if (
    !isFrameworkOAuthCallbackPath(normalizedPath) ||
    (basePath && rawPath === `${basePath}/_agent-native`) ||
    (basePath && rawPath.startsWith(`${basePath}/_agent-native/`))
  ) {
    return undefined;
  }

  const state = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  ).get("state");
  const appId = extractOAuthStateAppId(state);
  const provider = extractOAuthStateProvider(state);
  const isWorkspaceCallbackRelay = isWorkspaceOAuthCallbackRelayEnabled();
  const isStandaloneGoogleProviderCallback =
    !isWorkspaceCallbackRelay &&
    normalizedPath === "/_agent-native/google/callback" &&
    isWorkspaceGoogleOAuthProvider(provider);
  if (!isWorkspaceCallbackRelay && !isStandaloneGoogleProviderCallback) {
    return undefined;
  }
  const cookieAppId =
    !appId && !provider && normalizedPath === "/_agent-native/google/callback"
      ? extractMcpOAuthCookieAppId(event, state)
      : undefined;
  const effectiveAppId = appId ?? cookieAppId;
  const effectiveProvider = provider ?? (cookieAppId ? "mcp" : undefined);
  const providerCallbackPath =
    normalizedPath === "/_agent-native/google/callback" &&
    effectiveProvider === "mcp"
      ? "/_agent-native/mcp/servers/oauth/callback"
      : normalizedPath === "/_agent-native/google/callback" &&
          isWorkspaceGoogleOAuthProvider(effectiveProvider)
        ? `/_agent-native/connections/oauth/${effectiveProvider}/callback`
        : normalizedPath;
  if (
    !effectiveAppId ||
    (effectiveAppId === getOAuthStateAppId() &&
      providerCallbackPath === normalizedPath) ||
    !isValidWorkspaceAppIdFormat(effectiveAppId)
  ) {
    return undefined;
  }

  return new Response("", {
    status: 302,
    headers: {
      Location: `${isWorkspaceCallbackRelay ? `/${effectiveAppId}` : basePath || ""}${providerCallbackPath}${search}`,
    },
  });
}

function extractMcpOAuthCookieAppId(
  event: H3Event,
  state: string | null,
): string | undefined {
  if (!state) return undefined;
  const result = readMcpOAuthFlowCookiePayload(event);
  if (result.status !== "ok") return undefined;
  if (
    result.value.state !== state ||
    typeof result.value.redirectUri !== "string"
  ) {
    return undefined;
  }

  let redirectUri: URL;
  let requestOrigin: URL;
  try {
    redirectUri = new URL(result.value.redirectUri);
    requestOrigin = new URL(getOrigin(event));
  } catch {
    // coercion-ok: invalid OAuth URLs cannot safely derive an app id.
    return undefined;
  }
  if (
    redirectUri.origin !== requestOrigin.origin ||
    redirectUri.search ||
    redirectUri.hash
  ) {
    return undefined;
  }

  const match = canonicalFrameworkPathname(redirectUri.pathname).match(
    /^\/([a-z0-9][a-z0-9-]*)\/_agent-native\/mcp\/servers\/oauth\/callback$/,
  );
  const appId = match?.[1];
  return appId && isValidWorkspaceAppIdFormat(appId) ? appId : undefined;
}

function isWorkspaceGoogleOAuthProvider(
  provider: string | undefined,
): provider is
  | "gmail"
  | "google_calendar"
  | "google_docs"
  | "google_drive"
  | "bigquery"
  | "google_sheets"
  | "google_slides" {
  return (
    provider === "gmail" ||
    provider === "google_calendar" ||
    provider === "google_docs" ||
    provider === "google_drive" ||
    provider === "bigquery" ||
    provider === "google_sheets" ||
    provider === "google_slides"
  );
}

function verifiedBuilderConnectOwnerFromUrl(url: string): string | null {
  const queryStart = url.indexOf("?");
  if (queryStart < 0) return null;
  const token = new URLSearchParams(url.slice(queryStart + 1)).get(
    BUILDER_CONNECT_PARAM,
  );
  return verifyBuilderConnectTokenAndGetOwner(token);
}

export function shouldBypassAuthForBuilderConnect(
  event: H3Event,
  p: string,
): boolean {
  if (p === BUILDER_RELAY_PATH) return true;

  if (p === "/_agent-native/builder/connect") {
    const url = event.node?.req?.url ?? event.path ?? "/";
    return Boolean(verifiedBuilderConnectOwnerFromUrl(url));
  }

  if (p === "/_agent-native/builder/callback") {
    const url = event.node?.req?.url ?? event.path ?? "/";
    const queryStart = url.indexOf("?");
    const relayState =
      queryStart >= 0
        ? new URLSearchParams(url.slice(queryStart + 1)).get(
            BUILDER_RELAY_STATE_PARAM,
          )
        : null;
    if (relayState) {
      try {
        if (verifyBuilderPreviewRelayStateForCallback(relayState)) return true;
      } catch {
        // Dedicated relay secret missing: let the auth guard fail closed.
      }
    }
    // Builder OAuth callback requires the signed-in session that started the
    // flow; the handler verifies state + pending row + session owner. Do not
    // bypass on legacy CLI `_an_state` or owner cookies.
  }

  return false;
}

const LOGIN_OG_IMAGE_META_RE =
  /<meta\b(?=[^>]*\bproperty=(["'])og:image\1)[^>]*>/i;
const LOGIN_TWITTER_CARD_META_RE =
  /<meta\b(?=[^>]*\bname=(["'])twitter:card\1)[^>]*>/i;
const LOGIN_TWITTER_IMAGE_META_RE =
  /<meta\b(?=[^>]*\bname=(["'])twitter:image\1)[^>]*>/i;

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const DESKTOP_MAGIC_LINK_CALLBACK_PATH =
  "/_agent-native/auth/magic-link/desktop-callback";
const DESKTOP_MAGIC_LINK_LANDING_PATH =
  "/_agent-native/auth/magic-link/desktop-landing";
const BETTER_AUTH_MAGIC_LINK_VERIFY_PATH =
  "/_agent-native/auth/ba/magic-link/verify";

type MagicLinkVerificationRecord = {
  expiresAt?: unknown;
  value?: unknown;
};

type BetterAuthMagicLinkAdapter = {
  findVerificationValue?: (
    identifier: string,
  ) => Promise<MagicLinkVerificationRecord | null>;
};

type BetterAuthWithMagicLinkContext = {
  $context?: Promise<{
    internalAdapter?: BetterAuthMagicLinkAdapter;
  }>;
};

function magicLinkDigest(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 16);
}

function magicLinkStoredIdentifier(token: string): string {
  return crypto.createHash("sha256").update(token).digest("base64url");
}

function redactMagicLinkUrl(value: string, baseURL?: string): string {
  const redactUrl = (url: URL, depth: number): void => {
    for (const key of ["token", "flow_id", "verifier", "state"]) {
      if (url.searchParams.has(key)) url.searchParams.set(key, "[redacted]");
    }
    if (depth >= 4) return;
    for (const key of [
      "callbackURL",
      "newUserCallbackURL",
      "errorCallbackURL",
      "return",
    ]) {
      const callback = url.searchParams.get(key);
      if (!callback) continue;
      try {
        const callbackURL = new URL(callback, url.origin);
        redactUrl(callbackURL, depth + 1);
        url.searchParams.set(key, callbackURL.toString());
      } catch {
        url.searchParams.set(key, "[invalid]");
      }
    }
  };

  try {
    const url = new URL(value, baseURL);
    redactUrl(url, 0);
    return `${url.pathname}${url.search}`;
  } catch {
    return "[invalid-url]";
  }
}

function magicLinkRequestDetails(
  event: H3Event,
  values: Record<string, unknown>,
  verificationURL?: URL,
): Record<string, unknown> {
  const token = typeof values.token === "string" ? values.token.trim() : "";
  const callbackValue =
    typeof values.callbackURL === "string" ? values.callbackURL : "";
  let callback: URL | undefined;
  try {
    callback = callbackValue
      ? new URL(callbackValue, getOrigin(event))
      : undefined;
  } catch {
    callback = undefined;
  }
  return {
    requestMethod: getMethod(event),
    requestUrl: redactMagicLinkUrl(
      event.node?.req?.url ?? event.path ?? "",
      getOrigin(event),
    ),
    verificationUrl: verificationURL
      ? redactMagicLinkUrl(verificationURL.toString(), getOrigin(event))
      : undefined,
    verificationMethod: verificationURL ? "GET" : undefined,
    tokenPresent: Boolean(token),
    tokenLength: token.length || undefined,
    tokenDigest: token ? magicLinkDigest(token) : undefined,
    expectedStoredIdentifierPrefix: token
      ? magicLinkStoredIdentifier(token).slice(0, 16)
      : undefined,
    callbackURLPresent: Boolean(callbackValue),
    callbackPath: callback?.pathname,
    hasFlowId: Boolean(callback?.searchParams.get("flow_id")),
    hasVerifier: Boolean(callback?.searchParams.get("verifier")),
    hasState: Boolean(callback?.searchParams.get("state") || values.state),
  };
}

async function inspectMagicLinkVerification(
  auth: BetterAuthWithMagicLinkContext,
  token: string,
): Promise<Record<string, unknown>> {
  const storedIdentifier = magicLinkStoredIdentifier(token);
  try {
    const context = await auth.$context;
    const findVerificationValue =
      context?.internalAdapter?.findVerificationValue;
    if (typeof findVerificationValue !== "function") {
      return {
        lookup: "adapter-unavailable",
        lookupKeyPrefix: storedIdentifier.slice(0, 16),
      };
    }
    const record = await findVerificationValue(storedIdentifier);
    if (!record) {
      return {
        lookup: "absent",
        lookupKeyPrefix: storedIdentifier.slice(0, 16),
      };
    }
    const expiresAt = new Date(String(record.expiresAt ?? ""));
    const expiryState = Number.isFinite(expiresAt.getTime())
      ? expiresAt.getTime() <= Date.now()
        ? "expired"
        : "valid"
      : "invalid-expiry";
    return {
      lookup: "present",
      lookupKeyPrefix: storedIdentifier.slice(0, 16),
      expiryState,
      expiresAt: Number.isFinite(expiresAt.getTime())
        ? expiresAt.toISOString()
        : undefined,
      valuePresent: "value" in record,
    };
  } catch (error) {
    return {
      lookup: "lookup-error",
      lookupKeyPrefix: storedIdentifier.slice(0, 16),
      errorType: error instanceof Error ? error.constructor.name : "unknown",
    };
  }
}

function logMagicLinkDebug(
  event: H3Event,
  phase: string,
  details: Record<string, unknown> = {},
): void {
  console.info("[agent-native][magic-link]", {
    phase,
    app: getOAuthStateAppId(),
    agentNativeDesktop: /AgentNativeDesktop/i.test(
      getHeader(event, "user-agent") || "",
    ),
    ...details,
  });
}

function magicLinkResponseError(
  response: Response,
  baseURL: string,
): string | undefined {
  const location = response.headers.get("location");
  if (!location) return undefined;
  try {
    return new URL(location, baseURL).searchParams.get("error") || undefined;
    // coercion-ok: a malformed redirect cannot contain a diagnostic error code.
  } catch {
    return undefined;
  }
}

function requestAuthCopy(event: H3Event) {
  return resolveNativeAuthCopy(
    resolveLocaleFromRequest({
      acceptLanguage: getHeader(event, "accept-language") ?? null,
    }).locale,
  );
}

/**
 * Better Auth creates a magic-link user inside verify, so on an invite-only
 * workspace a stranger's link is refused there, and Better Auth answers that
 * refusal with JSON instead of its error redirect. The link was opened from
 * an email, so answer with a page: the desktop flow gets the error redirect to
 * its callback, which tells the waiting app, and a browser gets the
 * invite-only page Google sign-in shows. A verify without a callbackURL is an
 * API call and keeps its JSON.
 */
async function inviteOnlyMagicLinkResponse(
  event: H3Event,
  verificationURL: URL,
  response: Response,
): Promise<Response> {
  if (response.status !== 403) return response;
  const callbackURL = verificationURL.searchParams.get("callbackURL");
  if (!callbackURL) return response;
  const payload = await response
    .clone()
    .json()
    .catch(() => undefined);
  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    publicAuthErrorFromPayload(payload as Record<string, unknown>, "").code !==
      AUTH_SIGNUP_INVITE_ONLY_CODE
  ) {
    return response;
  }

  let errorCallback: URL | undefined;
  try {
    errorCallback = new URL(
      verificationURL.searchParams.get("errorCallbackURL") || callbackURL,
      getOrigin(event),
    );
    // coercion-ok: a malformed callback gets the browser page, not a redirect.
  } catch {
    errorCallback = undefined;
  }
  if (
    errorCallback &&
    errorCallback.origin === new URL(getOrigin(event)).origin &&
    isDesktopMagicLinkCallbackPath(errorCallback.pathname)
  ) {
    errorCallback.searchParams.set("error", AUTH_SIGNUP_INVITE_ONLY_CODE);
    return new Response(null, {
      status: 302,
      headers: {
        "cache-control": "no-store",
        location: errorCallback.toString(),
        "referrer-policy": "no-referrer",
      },
    });
  }

  const copy = requestAuthCopy(event);
  return oauthErrorPage(copy.signupInviteOnly, 403, {
    backHref: `${getAppBasePath()}${SIGN_IN_ENTRY_PATH}`,
    backLabel: copy.signIn,
  });
}

function logMagicLinkVerificationResponse(
  event: H3Event,
  source: string,
  response: Response,
  preConsume: Record<string, unknown> | undefined,
): void {
  const error = magicLinkResponseError(response, getOrigin(event));
  const invalidToken = error === "INVALID_TOKEN";
  logMagicLinkDebug(event, "verify-response", {
    source,
    responseStatus: response.status,
    responseLocation: redactMagicLinkUrl(
      response.headers.get("location") || "",
      getOrigin(event),
    ),
    producer: invalidToken ? "better-auth.magic-link.verify" : undefined,
    reason: invalidToken ? "consumeVerificationValue returned null" : undefined,
    requestCookieNames: cookieNames(getHeader(event, "cookie")),
    responseSetCookieCount: getSetCookieHeaders(response.headers).length,
    responseSetCookieNames: setCookieNames(response.headers),
    preConsume,
    classification: invalidToken
      ? preConsume?.lookup === "present" && preConsume.expiryState === "valid"
        ? "valid-row-before-consume"
        : preConsume?.lookup === "present" &&
            preConsume.expiryState === "expired"
          ? "expired-row"
          : preConsume?.lookup === "absent"
            ? "row-absent-before-consume"
            : "unresolved"
      : undefined,
  });
}

function desktopMagicLinkVerificationUrl(
  event: H3Event,
  values: Record<string, unknown>,
): URL | undefined {
  const value = (key: string): string =>
    typeof values[key] === "string" ? values[key] : "";
  const token = value("token").trim();
  const callbackURL = value("callbackURL");
  if (!token || !callbackURL) return undefined;

  try {
    const callback = new URL(callbackURL, getOrigin(event));
    if (
      callback.origin !== new URL(getOrigin(event)).origin ||
      !canonicalFrameworkPathname(callback.pathname).endsWith(
        DESKTOP_MAGIC_LINK_CALLBACK_PATH,
      ) ||
      !normalizeDesktopFlowId(callback.searchParams.get("flow_id")) ||
      !normalizeDesktopFlowVerifier(callback.searchParams.get("verifier"))
    ) {
      return undefined;
    }

    const verificationURL = new URL(
      getAppUrl(event, BETTER_AUTH_MAGIC_LINK_VERIFY_PATH),
    );
    verificationURL.searchParams.set("token", token);
    for (const key of [
      "callbackURL",
      "newUserCallbackURL",
      "errorCallbackURL",
    ]) {
      const queryValue = value(key);
      if (queryValue) verificationURL.searchParams.set(key, queryValue);
    }
    return verificationURL;
    // coercion-ok: malformed user-supplied callback data is rejected as absent.
  } catch {
    return undefined;
  }
}

function injectLoginSocialImageMeta(
  loginHtml: string,
  event?: H3Event,
): string {
  const headCloseMatch = /<\/head\s*>/i.exec(loginHtml);
  if (!headCloseMatch || headCloseMatch.index === undefined) return loginHtml;
  const headCloseIdx = headCloseMatch.index;

  const hasAnySocialImage =
    LOGIN_OG_IMAGE_META_RE.test(loginHtml) ||
    LOGIN_TWITTER_IMAGE_META_RE.test(loginHtml);
  const imageUrl = escapeHtmlAttr(
    withAgentNativeSocialImageCacheBuster(
      event
        ? getAppUrl(event, AGENT_NATIVE_SOCIAL_IMAGE_PATH)
        : `${getAppBasePath()}${AGENT_NATIVE_SOCIAL_IMAGE_PATH}`,
    ),
  );
  const tags: string[] = [];

  if (!hasAnySocialImage) {
    tags.push(`<meta property="og:image" content="${imageUrl}">`);
    tags.push(`<meta property="og:image:secure_url" content="${imageUrl}">`);
    tags.push(
      `<meta property="og:image:type" content="${AGENT_NATIVE_SOCIAL_IMAGE_TYPE}">`,
    );
    tags.push(
      `<meta property="og:image:width" content="${AGENT_NATIVE_SOCIAL_IMAGE_WIDTH}">`,
    );
    tags.push(
      `<meta property="og:image:height" content="${AGENT_NATIVE_SOCIAL_IMAGE_HEIGHT}">`,
    );
    tags.push(
      `<meta property="og:image:alt" content="${AGENT_NATIVE_SOCIAL_IMAGE_ALT}">`,
    );
  }
  if (!LOGIN_TWITTER_CARD_META_RE.test(loginHtml)) {
    tags.push(`<meta name="twitter:card" content="summary_large_image">`);
  }
  if (!hasAnySocialImage) {
    tags.push(`<meta name="twitter:image" content="${imageUrl}">`);
    tags.push(
      `<meta name="twitter:image:alt" content="${AGENT_NATIVE_SOCIAL_IMAGE_ALT}">`,
    );
  }

  if (tags.length === 0) return loginHtml;
  return (
    loginHtml.slice(0, headCloseIdx) +
    tags.join("") +
    loginHtml.slice(headCloseIdx)
  );
}

function injectHeadScript(html: string, script: string): string {
  const headCloseMatch = /<\/head\s*>/i.exec(html);
  if (headCloseMatch?.index !== undefined) {
    return (
      html.slice(0, headCloseMatch.index) +
      script +
      html.slice(headCloseMatch.index)
    );
  }

  const headOpenMatch = /<head\b[^>]*>/i.exec(html);
  if (headOpenMatch?.index !== undefined) {
    const headEnd = headOpenMatch.index + headOpenMatch[0].length;
    return html.slice(0, headEnd) + script + html.slice(headEnd);
  }

  const bodyOpenMatch = /<body\b[^>]*>/i.exec(html);
  if (bodyOpenMatch?.index !== undefined) {
    return (
      html.slice(0, bodyOpenMatch.index) +
      `<head>${script}</head>` +
      html.slice(bodyOpenMatch.index)
    );
  }

  const htmlOpenMatch = /<html\b[^>]*>/i.exec(html);
  if (htmlOpenMatch?.index !== undefined) {
    const htmlEnd = htmlOpenMatch.index + htmlOpenMatch[0].length;
    return (
      html.slice(0, htmlEnd) + `<head>${script}</head>` + html.slice(htmlEnd)
    );
  }

  return `<!doctype html><html><head>${script}</head><body>${html}</body></html>`;
}

function setupRequiredResponse(html: string): Response {
  // Never cached, unlike the sign-in page: once the setting is added and the
  // app redeployed, the next visit must reach sign-in.
  return new Response(html, {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      ...DISABLED_SSR_CACHE_HEADERS,
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

function loginHtmlResponse(
  config: AuthGuardConfig,
  event: H3Event,
  requestPath: string,
  options: {
    includeRootAuthRedirect?: boolean;
    requestIndependent?: boolean;
  } = {},
): Response {
  const setupRequiredHtml = config.getSetupRequiredHtml?.(event, requestPath);
  if (setupRequiredHtml) return setupRequiredResponse(setupRequiredHtml);
  const { search } = getRequestPathAndSearch(event);
  const appOriginConfigScript = getAppOriginClientConfigScript();
  let html = config.getLoginHtml(event, requestPath);
  if (
    appOriginConfigScript &&
    !html.includes("data-agent-native-app-origin-config")
  ) {
    html = injectHeadScript(html, appOriginConfigScript);
  }
  html = injectLoginSocialImageMeta(
    injectBetaOptOutPersistence(html),
    options.requestIndependent ? undefined : event,
  );
  if (options.includeRootAuthRedirect) {
    html = injectHeadScript(
      html,
      getSsrAuthRedirectScript(
        SESSION_HINT_COOKIE,
        resolveAppHomePath(getAppConfig().app, getAppConfig().workspace),
        getFrameworkRoutePrefix(),
      ),
    );
  }
  const response = new Response(injectAnalyticsIntoHtml(html), {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      // The sign-in document is part of the public server shell. Keep it on the
      // same long-fresh/long-SWR CDN policy as React Router SSR so hosted
      // template roots do not invoke origin just to render anonymous login UI.
      // The login markup reflects deployment-wide auth configuration; the
      // analytics script is public build configuration, not user/session
      // state. Never vary this per request by cookie or session.
      ...resolveSsrCacheHeaders(),
      ...(!options.requestIndependent && search
        ? { [SSR_QUERY_CACHE_KEY_HEADER]: "query" }
        : {}),
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
  withoutSharedCacheWhenCookiesStaged(event, response.headers);
  return response;
}

function isHtmlDocumentRequest(event: H3Event, pathname: string): boolean {
  if (!isReadMethod(event)) return false;
  if (pathname.endsWith(".data")) return false;

  const fetchDest = getHeader(event, "sec-fetch-dest")?.toLowerCase();
  if (fetchDest === "document" || fetchDest === "iframe") return true;

  const accept = getHeader(event, "accept")?.toLowerCase();
  return !accept || accept.includes("text/html") || accept.includes("*/*");
}

function isBrowserNavigationRequest(event: H3Event): boolean {
  const fetchDest = getHeader(event, "sec-fetch-dest")?.toLowerCase();
  if (fetchDest === "document" || fetchDest === "iframe") return true;
  const accept = getHeader(event, "accept")?.toLowerCase();
  return accept !== undefined && accept.includes("text/html");
}

function createAuthGuardFn(
  app?: object,
): (event: H3Event) => Promise<Response | object | string | void> {
  return async (event: H3Event) => {
    const config = _authGuardConfig;
    if (!config) return;
    const p = getAuthGuardPath(event);
    if (p === null) return new Response(null, { status: 400 });
    const publicPaths = resolveAuthPublicPaths(config.publicPaths);
    const exactPublicPaths = resolveAuthExactPublicPaths(app);

    // h3 mounts can mutate both event.url and the Node request's parsed URL.
    const requestUrl = new URL(
      event.node?.req?.url ?? event.req.url,
      "http://agent-native.invalid",
    );
    const url = `${normalizeRoute(requestUrl.pathname)}${requestUrl.search}`;
    const requestPath = url;
    const previewCallbackRelay =
      await netlifyPreviewGoogleOAuthCallbackRelayResponse(event);
    if (previewCallbackRelay) return previewCallbackRelay;
    const desktopHandoff = desktopOAuthHandoffResponse(event);
    if (desktopHandoff) return desktopHandoff;
    const callbackRelay = workspaceOAuthCallbackRelayResponse(event);
    if (callbackRelay) return callbackRelay;

    const isDirectoryMcpPath =
      p === MCP_DIRECTORY_ROUTE_PREFIX ||
      p === `${MCP_DIRECTORY_ROUTE_PREFIX}/`;
    const directoryPreflightOrigin =
      getMethod(event) === "OPTIONS" && isDirectoryMcpPath
        ? getHeader(event, "origin")
        : undefined;
    if (directoryPreflightOrigin) {
      if (!MCP_DIRECTORY_CORS_ORIGINS.has(directoryPreflightOrigin)) {
        setResponseStatus(event, 403);
        return "";
      }
      setResponseHeader(
        event,
        "Access-Control-Allow-Origin",
        directoryPreflightOrigin,
      );
      setResponseHeader(event, "Vary", "Origin");
      setResponseHeader(
        event,
        "Access-Control-Allow-Methods",
        MCP_DIRECTORY_CORS_METHODS,
      );
      setResponseHeader(
        event,
        "Access-Control-Allow-Headers",
        MCP_DIRECTORY_CORS_HEADERS,
      );
      setResponseStatus(event, 204);
      return "";
    }

    const directoryResponseOrigin =
      isDirectoryMcpPath && getHeader(event, "origin");
    if (
      directoryResponseOrigin &&
      MCP_DIRECTORY_CORS_ORIGINS.has(directoryResponseOrigin)
    ) {
      setResponseHeader(
        event,
        "Access-Control-Allow-Origin",
        directoryResponseOrigin,
      );
      setResponseHeader(event, "Vary", "Origin");
    }

    const cors = applyCorsHeaders(event, config.publicCorsPaths, p);
    if (getMethod(event) === "OPTIONS") {
      if (cors.hasOrigin && !cors.allowed) {
        setResponseStatus(event, 403);
        return "";
      }
      setResponseStatus(event, 204);
      return "";
    }

    if (
      p.startsWith("/_agent-native/auth/") ||
      p === "/_agent-native/google/callback" ||
      p === "/_agent-native/google/auth-url" ||
      p === "/_agent-native/google/add-account/callback"
    ) {
      return;
    }

    if (p === "/_agent-native/open" || p === EMBED_START_PATH) {
      return;
    }

    if (/^\/_agent-native\/integrations\/[^/]+\/webhook$/.test(p)) {
      return;
    }

    if (/^\/_agent-native\/automations\/webhook\/[^/]+$/.test(p)) {
      return;
    }

    if (p === "/_agent-native/integrations/process-task") {
      return;
    }

    if (p === "/_agent-native/integrations/retry-stuck-tasks") {
      return;
    }

    // Internal processor endpoint for deferred A2A continuations created by
    // integration tasks. It uses the same HMAC internal-token scheme as the
    // primary integration processor, so it must bypass cookie/session auth.
    if (p === "/_agent-native/integrations/process-a2a-continuation") {
      return;
    }

    if (
      p === "/_agent-native/creative-context/process-import" ||
      p === "/_agent-native/creative-context/process-background"
    ) {
      return;
    }

    // Scheduled recurring-job sweeps are fired by the platform scheduler
    // (Netlify's scheduled function, a Cloudflare Cron Trigger, or Vercel Cron)
    // and authenticate with a short-lived HMAC token or Vercel's CRON_SECRET.
    // They do not carry a browser session, so let the route check them itself.
    if (p === "/_agent-native/jobs/_process-sweep") {
      return;
    }

    if (p === "/_agent-native/agent-teams/_process-run") {
      return;
    }

    // Durable-background AGENT-CHAT processor. The foreground POST self-dispatches
    // a long chat turn here (through the Netlify `-background` function, which
    // rewrites its default url to this path); the route HMAC-verifies the
    // dispatch (same internal-token scheme as agent-teams above) plus an atomic
    // SQL claim. The self-dispatch carries ONLY a Bearer HMAC token and NO
    // session cookie, so without this bypass the blanket 401-for-/_agent-native/*
    // gate below blocks the worker before `prepareProcessRunRequest` ever runs —
    // the run is never claimed, its heartbeat never starts, and it times out with
    // no visible progress. Exact path only (mirrors agent-teams).
    if (p === "/_agent-native/agent-chat/_process-run") {
      return;
    }

    if (p === "/_agent-native/sandbox/_process-execution") {
      return;
    }

    if (p.startsWith("/_agent-native/agent-chat/shared/")) {
      return;
    }

    if (p === "/_agent-native/a2a") {
      return;
    }

    if (
      isMcpProtocolPath(p) ||
      p === `${MCP_PUBLIC_ROUTE_PREFIX}/` ||
      p === `${MCP_LEGACY_ROUTE_PREFIX}/`
    ) {
      return;
    }

    // MCP connect — frictionless external-agent connection. Like /open
    // above, the connect *page* resolves the browser session itself and
    // serves its own login form when unauthenticated (so the post-login
    // reload returns to the same URL, carrying the device user_code in the
    // query). The two unauthenticated device endpoints below are the CLI's
    // OAuth-style polling pair: `device/start` (mint a device+user code) and
    // `device/poll` (exchange an approved code for the token) — both must be
    // reachable without a browser session because the CLI has none. They are
    // protected by short-TTL, single-use, crypto-random codes + a creation
    // rate-limit, not cookies. `identity` is public too: it returns only the
    // server name and MCP URL a client config stores, and the CLI reads it
    // before any sign-in.
    //
    // The standard remote-MCP OAuth endpoints also bypass here: metadata and
    // dynamic client registration are public by design; `/oauth/token` is
    // protected by single-use auth codes / refresh tokens; and
    // `/oauth/authorize` resolves the browser session itself so it can serve
    // the login form at the original authorization URL.
    //
    // The legacy Connect endpoints that MINT or MUTATE on behalf of the user
    // (`/connect/token`, `/device/authorize`, `/tokens`, `/tokens/revoke`) are
    // intentionally NOT bypassed: they are POSTed by the in-page fetch with a
    // session cookie and the handler re-checks the session itself.
    if (
      p === "/_agent-native/mcp/connect" ||
      p === "/_agent-native/mcp/connect/device/start" ||
      p === "/_agent-native/mcp/connect/device/poll" ||
      p === "/_agent-native/mcp/connect/identity" ||
      p === "/_agent-native/mcp/connect/llms.txt" ||
      p === "/_agent-native/mcp/oauth/authorize" ||
      p === "/_agent-native/mcp/oauth/token" ||
      p === "/_agent-native/mcp/oauth/register" ||
      p === `${MCP_PUBLIC_ROUTE_PREFIX}/connect` ||
      p === `${MCP_PUBLIC_ROUTE_PREFIX}/connect/device/start` ||
      p === `${MCP_PUBLIC_ROUTE_PREFIX}/connect/device/poll` ||
      p === `${MCP_PUBLIC_ROUTE_PREFIX}/connect/identity` ||
      p === `${MCP_PUBLIC_ROUTE_PREFIX}/connect/llms.txt` ||
      p === `${MCP_PUBLIC_ROUTE_PREFIX}/oauth/authorize` ||
      p === `${MCP_PUBLIC_ROUTE_PREFIX}/oauth/token` ||
      p === `${MCP_PUBLIC_ROUTE_PREFIX}/oauth/register`
    ) {
      return;
    }

    if (
      p === "/_agent-native/integrations/remote/unregister" ||
      p === "/_agent-native/integrations/remote/heartbeat" ||
      p === "/_agent-native/integrations/remote/poll" ||
      p === "/_agent-native/integrations/remote/result" ||
      p === "/_agent-native/integrations/remote/run-events"
    ) {
      return;
    }

    // Cross-app SSO ("Sign in with Agent-Native") — CLIENT side. Both the
    // `/login` entry point and the `/callback` (hit by a user who is, by
    // definition, NOT yet signed in to THIS app) must bypass the blanket
    // 401-for-/_agent-native/*: they resolve / mint the browser session
    // themselves and verify a signature-bound, single-use, CSRF-stated
    // hub token — not a cookie. The handler fails closed with 404 unless
    // direct web SSO is configured, the request is from an exact canonical
    // hosted app origin, or it is an entry request on an immutable Netlify
    // deploy URL. Keeping the bypass exact avoids exposing other subpaths.
    const isIdentitySsoEntryPath =
      p === "/_agent-native/identity/login" ||
      p === "/_agent-native/identity/callback" ||
      p === "/_agent-native/identity/bootstrap" ||
      p === "/_agent-native/identity/bootstrap/binding" ||
      p === "/_agent-native/identity/bootstrap/continue" ||
      p === "/_agent-native/identity/bootstrap/activate";
    const isDesktopIdentityRequest =
      isDesktopSsoUserAgent(getHeader(event, "user-agent")) &&
      isCanonicalAgentNativeAppRequest(
        getHeader(event, "host"),
        getHeader(event, "x-forwarded-proto"),
      );
    const isCanonicalHostedIdentityRequest =
      isCanonicalIdentitySsoClientRequest(
        getHeader(event, "host"),
        getHeader(event, "x-forwarded-proto"),
      );
    const isNetlifyPreviewFederationEntry =
      (p === "/_agent-native/identity/login" ||
        p === "/_agent-native/identity/callback") &&
      isNetlifyDeployPermalinkIdentitySsoClientRequest(
        getHeader(event, "host"),
        getHeader(event, "x-forwarded-proto"),
      );
    if (
      isIdentitySsoEntryPath &&
      (isIdentitySsoExplicitlyEnabled() ||
        isDesktopIdentityRequest ||
        isCanonicalHostedIdentityRequest ||
        isNetlifyPreviewFederationEntry)
    ) {
      return;
    }

    if (p === "/_agent-native/a2a/_process-task") {
      return;
    }

    if (p === "/_agent-native/org/a2a-secret/receive") {
      return;
    }

    // Recap-image upload (POST /_agent-native/recap-image). The PR visual-recap
    // GitHub Action uploads a PNG here with the SAME `agent-native connect`
    // bearer token the MCP / action surface accepts — a connect-minted MCP
    // OAuth access token that `getSession` only honors on the action surface.
    // The handler re-runs the canonical `verifyAuth` itself (audience-bound to
    // this app's MCP resource) and 401s unauthenticated callers, so — exactly
    // like /_agent-native/a2a and the MCP endpoints above — it must bypass the
    // guard's blanket 401-for-/_agent-native/*. The anonymous read route
    // (`/recap-image/<token>.png`) is already public via the `.png` static-asset
    // branch below; this bypass is for the upload path only.
    if (p === "/_agent-native/recap-image") {
      return;
    }

    if (
      config.rootAuth &&
      p === "/" &&
      // Shared workspace roots must reach their app loader. Rendering the
      // separate sign-in bundle first makes one login boot two interfaces.
      !(
        getAppConfig().workspace.isWorkspace === true &&
        getAppConfig().workspace.authMode === "shared"
      ) &&
      resolveAppHomePath(getAppConfig().app, getAppConfig().workspace) !==
        "/" &&
      isHtmlDocumentRequest(event, p)
    ) {
      return loginHtmlResponse(config, event, requestPath, {
        includeRootAuthRedirect: true,
        requestIndependent: true,
      });
    }

    if (p === SIGN_IN_ENTRY_PATH || p === SIGN_IN_LEGACY_ENTRY_PATH) {
      if (getMethod(event) === "GET") {
        const query = event.url.searchParams;
        const { resumeHref } = signInJourney({
          at: url,
          continuation: query.get(SIGN_IN_CONTINUATION_PARAM),
          legacyReturn: query.get(SIGN_IN_LEGACY_RETURN_PARAM),
          basePath: getAppBasePath(),
          homePath: resolveAppHomePath(
            getAppConfig().app,
            getAppConfig().workspace,
          ),
        });
        const autoSession = await maybeAutoCreateDevSession(event, resumeHref);
        if (autoSession) return autoSession;
      }
      return loginHtmlResponse(config, event, requestPath);
    }

    if (p === "/login" || p === "/signup") {
      return loginHtmlResponse(config, event, requestPath);
    }

    if (
      p.startsWith("/assets/") ||
      p.startsWith("/_build/") ||
      p.endsWith(".js") ||
      p.endsWith(".css") ||
      p.endsWith(".map") ||
      p.endsWith(".ico") ||
      p.endsWith(".png") ||
      p.endsWith(".svg") ||
      p.endsWith(".webp") ||
      p.endsWith(".woff2") ||
      p.endsWith(".woff")
    ) {
      return;
    }

    if (p === "/__manifest") return;
    if (p === "/_agent-native/speculation-rules.json") return;
    if (getMethod(event) === "GET" && p === "/_agent-native/oauth/popup") {
      return;
    }
    if (
      p === "/_agent-native/dev/action" &&
      resolveDeployEnvironment() !== "production" &&
      loopback.isLoopbackPeerRequest(event)
    ) {
      return;
    }
    if (
      p === "/_agent-native/dev/db-query" &&
      resolveDeployEnvironment() !== "production" &&
      loopback.isLoopbackPeerRequest(event)
    ) {
      return;
    }
    if (
      p === "/_agent-native/dev/db-migrate" &&
      resolveDeployEnvironment() !== "production" &&
      loopback.isLoopbackPeerRequest(event)
    ) {
      return;
    }
    if (
      p === "/_agent-native/ping" ||
      (getMethod(event) === "GET" && p === "/_agent-native/manifest.json") ||
      p === "/_agent-native/health" ||
      // The credential self-check is read by an unauthenticated monitor. Without
      // this the gate 401s it, the monitor reads a non-JSON body as "route not
      // deployed", and the check silently never runs.
      p === "/_agent-native/health/google"
    ) {
      return;
    }
    if (getMethod(event) === "GET" && p.startsWith("/_agent-native/avatar/")) {
      return;
    }
    const tokenPublicPaths = config.publicPathsWithQueryToken.filter(
      ({ path }) => matchesPathList(p, [path]),
    );
    if (tokenPublicPaths.length > 0) {
      const query = getQuery(event);
      if (
        tokenPublicPaths.some(({ queryParam }) => {
          const value = query[queryParam];
          if (typeof value === "string") return Boolean(value.trim());
          return (
            Array.isArray(value) &&
            typeof value[0] === "string" &&
            Boolean(value[0].trim())
          );
        })
      ) {
        return;
      }
    } else if (isPublicPath(p, publicPaths, exactPublicPaths)) {
      return;
    }
    if (shouldBypassAuthForBuilderConnect(event, p)) return;
    if (isPublicWorkspacePageRequest(event, p, config)) {
      return;
    }

    // Normal app documents and React Router page-data requests are an
    // impersonal SSR shell. `createH3SSRHandler` renders both under an
    // explicitly anonymous request context and gives them one shared public
    // cache policy, so production requests must not vary either response by
    // cookie. `AppProviders` resolves the browser session and gates private UI
    // after hydration.
    const isAppPageRequest =
      p !== "/api" &&
      !p.startsWith("/api/") &&
      p !== "/_agent-native" &&
      !p.startsWith("/_agent-native/") &&
      (isHtmlDocumentRequest(event, p) ||
        (isReadMethod(event) && p.endsWith(".data")));
    if (isAppPageRequest) {
      if (getMethod(event) === "GET") {
        const { resumeHref } = signInJourney({
          at: url,
          basePath: getAppBasePath(),
          homePath: resolveAppHomePath(
            getAppConfig().app,
            getAppConfig().workspace,
          ),
        });
        const autoSession = await maybeAutoCreateDevSession(event, resumeHref);
        if (autoSession) return autoSession;
      }
      return;
    }

    const session = await getSession(event);
    if (session) {
      const method = getMethod(event);
      if (p.startsWith("/api/") || p.startsWith("/_agent-native/")) {
        // A fresh loopback dev workspace has no session org yet, and the
        // read-only session resolver never creates one, so the app-access check
        // below can deny before the ordinary org initializer runs. Resolve (or
        // create) the existing default org through the normal policy first and
        // hand its id to the unchanged check. The check still owns the verdict;
        // a missing or failed org initialization also denies protected requests,
        // while null keeps the wrapper's org-recovery exemption.
        let workspaceOrgId = session.orgId;
        let workspaceOrgInitializationFailed = false;
        if (
          !workspaceOrgId &&
          !hasExplicitPersonalOrgScope(event) &&
          isLocalDevIdentityEmail(session.email) &&
          isLoopbackDevRequest(event) &&
          getAppConfig().access.orgCreation === "open" &&
          getAppConfig().access.autoCreateDefaultOrg
        ) {
          const { getOrgContext } = await import("../org/context.js");
          try {
            const org = await getOrgContext(event);
            if (org.orgId) workspaceOrgId = org.orgId;
            else workspaceOrgInitializationFailed = true;
          } catch {
            workspaceOrgInitializationFailed = true;
          }
        }
        let workspaceAppAccess = await checkWorkspaceAppAccessForRequest({
          path: p,
          method,
          email: session.email,
          ...(workspaceOrgId === undefined ? {} : { orgId: workspaceOrgId }),
        });
        if (
          workspaceAppAccess === false &&
          !session.orgId &&
          session.emailVerified === true &&
          !hasExplicitPersonalOrgScope(event) &&
          getAppConfig().access.orgCreation === "closed"
        ) {
          const { isBootstrapAdmin } =
            await import("../org/signup-admission.js");
          if (isBootstrapAdmin(session.email)) {
            const orgs = await getDbExec().execute({
              sql: "SELECT id FROM organizations LIMIT 1",
              args: [],
            });
            if (orgs.rows.length === 0) {
              const { getOrgContext } = await import("../org/context.js");
              const org = await getOrgContext(event);
              if (org.orgId) {
                workspaceAppAccess = await checkWorkspaceAppAccessForRequest({
                  path: p,
                  method,
                  email: session.email,
                  orgId: org.orgId,
                });
              }
            }
          }
        }
        if (isWorkspaceAppAccessUnavailable(workspaceAppAccess)) {
          setResponseStatus(
            event,
            workspaceAppAccessFailure(workspaceAppAccess.reason).statusCode,
          );
          return workspaceAppAccessUnavailableBody(workspaceAppAccess);
        }
        if (
          (workspaceOrgInitializationFailed && workspaceAppAccess !== null) ||
          workspaceAppAccess === false
        ) {
          setResponseStatus(event, 403);
          return { error: "You do not have access to this workspace app." };
        }
      }
      return;
    }

    if (isCredentialMembershipUnavailable(event)) {
      return respondCredentialMembershipUnavailable(event);
    }
    const refused = respondBearerCredentialRefused(event);
    if (refused) return refused;

    if (p.startsWith("/api/") || p.startsWith("/_agent-native/")) {
      setResponseStatus(event, 401);
      // Dev-only breadcrumb for the loopback origin-label trap: the session
      // cookie is host-scoped, so a session minted on the printed origin
      // (localhost) never reaches the other loopback label, and every
      // /_agent-native/* call 401s silently until the app redirects to
      // sign-in. Non-dev and non-loopback requests keep the bare 401.
      if (
        p.startsWith("/_agent-native/") &&
        isDevEnvironment() &&
        isLoopbackRequest(event)
      ) {
        const hint = devLoopbackAuthHint(
          event,
          readDevActionDiscoveryFile(process.cwd())?.origin,
        );
        setResponseHeader(event, "x-agent-native-dev-auth-hint", hint);
        return { error: "Unauthorized", hint };
      }
      return { error: "Unauthorized" };
    }

    setResponseStatus(event, 401);
    return { error: "Unauthorized" };
  };
}

// No fixed password: maybeAutoCreateDevSession mints a random one per DB and
// never emits it to logs.

let authDisabledWarningLogged = false;

function getAuthDisabledSession(event: H3Event): AuthSession | null {
  if (!isAuthDisabled()) return null;
  if (getCookieValues(event, AUTH_DISABLED_OPT_OUT_COOKIE).includes("1")) {
    return null;
  }
  if (!authDisabledWarningLogged) {
    authDisabledWarningLogged = true;
    console.warn(
      `[agent-native] AUTH_DISABLED — login/signup disabled; all requests run as ${LOCAL_DEV_IDENTITY_EMAIL}`,
    );
  }
  return { email: LOCAL_DEV_IDENTITY_EMAIL };
}

function optOutOfAuthDisabledSession(event: H3Event): void {
  if (!isAuthDisabled()) return;
  setCookie(event, AUTH_DISABLED_OPT_OUT_COOKIE, "1", {
    httpOnly: true,
    ...crossSiteCookieAttrs(event),
    ...cookieDomainAttrs(),
    path: "/",
    maxAge: sessionMaxAge,
  });
}

async function hasAutoDevAccountUser(
  db: ReturnType<typeof getDbExec>,
): Promise<boolean> {
  const { rows } = await db.execute({
    sql: 'SELECT 1 FROM "user" WHERE email IN (?, ?) LIMIT 1',
    args: [LOCAL_DEV_IDENTITY_EMAIL, LEGACY_LOCAL_DEV_IDENTITY_EMAIL],
  });
  return rows.length > 0;
}

async function hasRealUser(db: ReturnType<typeof getDbExec>): Promise<boolean> {
  const { rows } = await db.execute({
    sql: 'SELECT 1 FROM "user" WHERE email NOT IN (?, ?) LIMIT 1',
    args: [LOCAL_DEV_IDENTITY_EMAIL, LEGACY_LOCAL_DEV_IDENTITY_EMAIL],
  });
  return rows.length > 0;
}

type AutoDevAccountCreationResult = { password: string } | null;

const autoDevAccountCreationPromises = new Map<
  string,
  Promise<AutoDevAccountCreationResult>
>();

function getAutoDevAccountCreationKey(): string {
  return `${process.cwd()}:${process.env.APP_BASE_PATH ?? ""}`;
}

async function createAutoDevAccountForSession(
  auth: NonNullable<Awaited<ReturnType<typeof getBetterAuth>>>,
  db: ReturnType<typeof getDbExec>,
): Promise<string | null> {
  const key = getAutoDevAccountCreationKey();
  let creationPromise = autoDevAccountCreationPromises.get(key);

  if (!creationPromise) {
    const devPassword = crypto.randomBytes(18).toString("base64url");

    creationPromise = (async () => {
      try {
        await auth.api.signUpEmail({
          body: {
            email: LOCAL_DEV_IDENTITY_EMAIL,
            password: devPassword,
            name: "Dev",
          },
        });
      } catch (e) {
        // Another process can still win the create race after our SELECT.
        // In-process first-page races share this promise and do not issue a
        // duplicate Better Auth signup, which keeps local development logs quiet.
        if (await hasAutoDevAccountUser(db)) return null;
        if (!isExpectedAuthFailure(e)) throw e;
        return null;
      }

      console.log(
        "[agent-native] Local dev auto-login ready. " +
          "Set AGENT_NATIVE_DISABLE_AUTO_DEV_ACCOUNT=1 to disable.",
      );

      return { password: devPassword };
    })();

    autoDevAccountCreationPromises.set(key, creationPromise);
    creationPromise
      .finally(() => {
        if (autoDevAccountCreationPromises.get(key) === creationPromise) {
          autoDevAccountCreationPromises.delete(key);
        }
      })
      .catch(() => {});
  }

  const result = await creationPromise;
  return result?.password ?? null;
}

function isHostedPreviewRequest(event: H3Event): boolean {
  const host = getRequestHost(event)?.split(",")[0]?.trim().toLowerCase() ?? "";
  return (
    host.endsWith(".agent-native.com") ||
    isBuilderPreviewHost(host) ||
    host.includes("deploy-preview")
  );
}

function isBuilderPreviewHost(host: string): boolean {
  return (
    host.endsWith(".builderio.xyz") ||
    host.endsWith(".builderio.dev") ||
    host.endsWith(".builder.codes") ||
    host.endsWith(".builder.my")
  );
}

function isBuilderPreviewLocalDevRequest(event: H3Event): boolean {
  if (!getAppConfig().auth.allowBuilderPreviewLocalDev) return false;
  const host = getRequestHost(event)?.split(",")[0]?.trim().toLowerCase() ?? "";
  return isBuilderPreviewHost(host);
}

export function isLocalDevAuthAllowed(event: H3Event): boolean {
  const deployPreview =
    typeof isDeployPreview === "function" && isDeployPreview();
  return (
    isDevEnvironment() &&
    !deployPreview &&
    !isAuthDisabled() &&
    process.env.AGENT_NATIVE_DISABLE_AUTO_DEV_ACCOUNT !== "1" &&
    ((!isHostedPreviewRequest(event) && isLoopbackRequest(event)) ||
      isBuilderPreviewLocalDevRequest(event))
  );
}

/**
 * A real loopback dev/test request. `isLocalDevAuthAllowed` also admits the
 * Builder-preview branch, which does not require loopback, so org
 * auto-initialization additionally requires the actual socket peer and
 * excludes hosted-preview hosts. Builder preview keeps the ordinary
 * app-access path.
 */
function isLoopbackDevRequest(event: H3Event): boolean {
  return (
    isLocalDevAuthAllowed(event) &&
    isLoopbackRequest(event) &&
    !isHostedPreviewRequest(event)
  );
}

async function createOrReuseAutoDevSession(
  auth: NonNullable<Awaited<ReturnType<typeof getBetterAuth>>>,
  config?: BetterAuthConfig,
): Promise<{ email: string; token: string } | null> {
  let session = await createBetterAuthSessionForEmail(
    LOCAL_DEV_IDENTITY_EMAIL,
    config,
  );
  if (!session) {
    session = await createBetterAuthSessionForEmail(
      LEGACY_LOCAL_DEV_IDENTITY_EMAIL,
      config,
    );
  }
  if (session) return { email: session.email, token: session.token };

  const db = getDbExec();
  if (await hasRealUser(db)) return null;

  const devPassword = await createAutoDevAccountForSession(auth, db);
  if (!devPassword && !(await hasAutoDevAccountUser(db))) return null;

  session = await createBetterAuthSessionForEmail(
    LOCAL_DEV_IDENTITY_EMAIL,
    config,
  );
  if (!session) {
    session = await createBetterAuthSessionForEmail(
      LEGACY_LOCAL_DEV_IDENTITY_EMAIL,
      config,
    );
  }
  return session ? { email: session.email, token: session.token } : null;
}

type LocalDevAuthAvailability =
  | { available: true }
  | {
      available: false;
      reason: "not-allowed" | "existing-user" | "unreadable";
    };

async function getLocalDevAuthAvailability(
  event: H3Event,
  config?: BetterAuthConfig,
): Promise<LocalDevAuthAvailability> {
  if (!isLocalDevAuthAllowed(event)) {
    return { available: false, reason: "not-allowed" };
  }

  try {
    const db = getDbExec();
    await getBetterAuth(config);
    if (await hasAutoDevAccountUser(db)) return { available: true };
    if (await hasRealUser(db)) {
      return { available: false, reason: "existing-user" };
    }
    return { available: true };
  } catch {
    return { available: false, reason: "unreadable" };
  }
}

function createLocalDevAuthHandler(config?: BetterAuthConfig) {
  return defineEventHandler(async (event) => {
    if (getMethod(event) === "GET") {
      setResponseHeader(event, "Cache-Control", "no-store");
      return getLocalDevAuthAvailability(event, config);
    }
    if (getMethod(event) !== "POST") {
      setResponseStatus(event, 405);
      return { error: "Method not allowed" };
    }
    if (!isLocalDevAuthAllowed(event)) {
      setResponseStatus(event, 404);
      return { error: "Not found" };
    }

    try {
      const auth = await getBetterAuth(config);
      const session = await createOrReuseAutoDevSession(auth, config);
      if (!session) {
        setResponseStatus(event, 404);
        return { error: "Local development sign-in is unavailable" };
      }
      setFrameworkSessionCookie(event, session.token);
      clearIdentityGoogleAuthCookie(event);
      setFirstRunOnboardingCookie(event);
      await addSession(session.token, session.email);
      return authLoginResponse(event, session.token, session.email);
    } catch {
      // The local convenience must fail closed without exposing adapter or
      // generated credential details to the browser or terminal.
      setResponseStatus(event, 503);
      return { error: "Local development sign-in is unavailable" };
    }
  });
}

/**
 * Local-dev convenience: skip the sign-up wall on first run.
 *
 * When NODE_ENV=development AND the `user` table has no rows for any
 * email other than the dev account (`dev@local.test`, or the legacy
 * `dev@local` on pre-fix DBs), transparently sign up (or sign back in
 * to) the auto-managed dev account and return a 302 to the original URL
 * with a session cookie set. A developer who just ran `pnpm dev` lands
 * in the app immediately instead of being asked to fill in name + email
 * + password to try the framework.
 *
 * Auto-create fires exactly once per local DB: as soon as the dev
 * account (or any real user) exists in the `user` table, the helper
 * returns null and the normal login flow takes over. Signing out then
 * leaves the user on the regular sign-in form; without this guard the
 * post-logout reload would silently re-create the session.
 *
 * Hardening (this is a convenience, not an auth bypass — it uses the
 * real Better Auth sign-up/sign-in, but a known-credential local account
 * is still worth not shipping):
 *  - **Loopback only.** Gated on `isLoopbackRequest`, so a tunnelled /
 *    reverse-proxied / misconfigured-non-prod dev server never auto-signs
 *    in a directly-remote visitor (mirrors the desktop SSO broker).
 *  - **Random per-DB password.** The account password is freshly
 *    generated on creation and never logged — there is no
 *    source-code-known credential. After logout the auto-flow won't refire
 *    (dev row exists); use normal signup or reset the local DB to start over.
 *  - **NODE_ENV.** Still gated on development/test.
 *  - **Browser navigations only.** A probe (curl, a health check, an agent
 *    polling for the dev server) accepts any content type and sends no
 *    Sec-Fetch headers. Letting it claim the one-time account would leave
 *    the first real browser on the sign-in form, so only document
 *    navigations and requests that ask for HTML create it, and never
 *    while `AUTH_DISABLED` is on.
 *
 * Set `AGENT_NATIVE_DISABLE_AUTO_DEV_ACCOUNT=1` to opt out entirely
 * (useful for tests that exercise the unauthenticated branch).
 */
async function maybeAutoCreateDevSession(
  event: H3Event,
  redirectTo: string,
): Promise<Response | null> {
  if (!isDevEnvironment()) return null;
  if (process.env.AGENT_NATIVE_DISABLE_AUTO_DEV_ACCOUNT === "1") return null;
  if (!isLoopbackRequest(event)) return null;
  if (!isBrowserNavigationRequest(event)) return null;
  // Every request already runs as the dev account; creating it now would
  // spend the one-time sign-in before AUTH_DISABLED is removed.
  if (isAuthDisabled()) return null;

  try {
    const db = getDbExec();
    if (await hasRealUser(db)) return null;

    if (await hasAutoDevAccountUser(db)) return null;

    const auth = await getBetterAuth();
    if (!auth) return null;

    const devPassword = await createAutoDevAccountForSession(auth, db);
    if (!devPassword) return null;

    const result = await auth.api.signInEmail({
      body: {
        email: LOCAL_DEV_IDENTITY_EMAIL,
        password: devPassword,
      },
    });
    if (!result?.token) return null;

    setFrameworkSessionCookie(event, result.token);
    clearIdentityGoogleAuthCookie(event);
    setFirstRunOnboardingCookie(event);
    await addSession(result.token, LOCAL_DEV_IDENTITY_EMAIL);

    return redirectWithStagedCookies(event, redirectTo);
  } catch (e) {
    console.warn("[agent-native] auto dev account skipped:", e);
    return null;
  }
}

function mapBetterAuthSession(baSession: {
  user: {
    id: string;
    email: string;
    name?: string;
    image?: string | null;
    emailVerified?: boolean;
  };
  session: { token: string };
}): AuthSession {
  return {
    email: baSession.user.email,
    authUserId: baSession.user.id,
    ...(typeof baSession.user.emailVerified === "boolean"
      ? { emailVerified: baSession.user.emailVerified }
      : {}),
    userId: baSession.user.id,
    name: baSession.user.name,
    ...(baSession.user.image ? { image: baSession.user.image } : {}),
    ...(typeof baSession.user.emailVerified === "boolean"
      ? { emailVerified: baSession.user.emailVerified }
      : {}),
    token: baSession.session?.token,
  };
}

async function backfillSessionOrg(
  session: AuthSession,
  event: H3Event,
): Promise<AuthSession> {
  if (
    session.orgId ||
    session.orgScope === "personal" ||
    hasExplicitPersonalOrgScope(event) ||
    getEmbeddedHostOrgScope(event, session)
  )
    return session;
  const { resolveOrgIdForEmailViaEvent } = await import("../org/context.js");
  try {
    const orgId = await resolveOrgIdForEmailViaEvent(event, session.email);
    return orgId ? { ...session, orgId } : session;
  } catch (cause) {
    throw sessionResolutionFailure(cause);
  }
}

export { SessionResolutionUnavailableError } from "./session-resolution-errors.js";
async function applyDeploymentSessionPolicy(
  session: AuthSession | null,
): Promise<AuthSession | null> {
  if (!session || getAppConfig().access.allowedEmailDomains.length === 0)
    return session;
  if (!isDeploymentEmailDomainAllowed(session.email)) return null;
  if (
    session.emailVerified === undefined &&
    (await resolveLegacySessionEmailVerification(session.email)) === "verified"
  ) {
    return { ...session, emailVerified: true };
  }
  return isDeploymentEmailAllowed(session) ? session : null;
}

export async function getSession(event: H3Event): Promise<AuthSession | null> {
  const ctx = event.context as {
    __anSessionCache?: Promise<AuthSession | null>;
  };
  if (!ctx.__anSessionCache) {
    ctx.__anSessionCache = (async () => {
      const identityResolutionStartedAtMs = Date.now();
      const rawSession = await resolveSessionUncached(event);
      const session = await applyDeploymentSessionPolicy(rawSession);
      if (rawSession && !session) return null;
      if (!session?.email) reportSessionResolutionUnavailable(event);
      if (session?.email) {
        // A logout racing any credential lookup must win over work using its result.
        const embedCredential = verifyEmbedSessionToken(session.token);
        const authenticatedAtMs = embedCredential.ok
          ? Math.min(
              identityResolutionStartedAtMs,
              embedCredential.claims.issuedAtMs ??
                embedCredential.claims.iat * 1000,
              embedCredential.claims.ticketCreatedAtMs ??
                Number.MAX_SAFE_INTEGER,
            )
          : identityResolutionStartedAtMs;
        markRequestIdentityAuthenticatedAtMs(
          event,
          session.email,
          authenticatedAtMs,
          getPresentedCookieSessionToken(event, session.token),
        );
      }
      const resolved = session?.email
        ? await backfillSessionOrg(session, event)
        : session;
      if (resolved?.email) await resumeIdentityRekeyForSession(resolved.email);
      if (resolved && getCookie(event, googleVerificationCookie))
        bindVerificationGrant(event, resolved, getOrigin(event));
      return resolved;
    })();
  }
  return ctx.__anSessionCache;
}

/**
 * The browser's signed-in user, read only from the session cookies sign-in
 * sets: Better Auth's and the framework's own. No other credential counts:
 * not a bearer or embed token, a query token, a generic custom resolver, or the
 * desktop fallback, nor any credential `getSession` accepts in future. For
 * pages whose decisions only the person may make. An app with a custom
 * resolver must supply the explicit cookie-only `getBrowserSession` hook,
 * since the framework can't tell which credentials `getSession` reads.
 * The framework cookie takes a raw login
 * token, so a desktop or mobile app can present its own login here; that app
 * is the user. With AUTH_DISABLED every request is the dev account, here too.
 */
export async function getBrowserCookieSession(
  event: H3Event,
): Promise<AuthSession | null> {
  const rawSession = await resolveBrowserCookieSession(event);
  const session = await applyDeploymentSessionPolicy(rawSession);
  if (rawSession && !session) return null;
  if (!session?.email) {
    reportSessionResolutionUnavailable(event);
    return null;
  }
  const resolved = await backfillSessionOrg(session, event);
  await resumeIdentityRekeyForSession(resolved.email);
  return resolved;
}

export function getBrowserSessionConfigurationError(): string | undefined {
  if (customGetSession && !customGetBrowserSession) {
    return "Custom authentication requires AuthOptions.getBrowserSession for browser UI capabilities and approvals.";
  }
  return undefined;
}

/** The additional provider could not answer; the request must not resolve at all. */
const ADDITIONAL_SESSION_FAILED = Symbol("additional-session-failed");

/**
 * The additional provider's verdict: a session, null to fall through to the
 * built-in sessions, or a failure. A provider that cannot answer (a store
 * outage, unreadable state) is not "no session": falling through would let a
 * browser holding two identities silently become the other one, so the
 * request is marked unavailable (503) instead.
 */
async function resolveAdditionalSession(
  event: H3Event,
  resolve: ((event: H3Event) => Promise<AuthSession | null>) | null | undefined,
): Promise<AuthSession | null | typeof ADDITIONAL_SESSION_FAILED> {
  if (!resolve || customGetSession) return null;
  try {
    const session = await resolve(event);
    return session ? normalizeCustomSession(session, event) : null;
  } catch (error) {
    markSessionResolutionUnavailable(event, "additional-session", error);
    return ADDITIONAL_SESSION_FAILED;
  }
}

function hasBearerAuthorization(event: H3Event): boolean {
  return /^bearer\s/i.test(getHeader(event, "authorization") ?? "");
}

async function resolveBrowserCookieSession(
  event: H3Event,
): Promise<AuthSession | null> {
  if (additionalGetBrowserSession && getHeader(event, "cookie")) {
    const additional = await resolveAdditionalSession(
      event,
      additionalGetBrowserSession,
    );
    if (additional === ADDITIONAL_SESSION_FAILED) return null;
    if (additional) return additional;
  }
  if (customGetSession) {
    if (!customGetBrowserSession) {
      if (!warnedMissingBrowserSession) {
        console.warn(`[auth] ${getBrowserSessionConfigurationError()}`);
        warnedMissingBrowserSession = true;
      }
      return null;
    }
    if (!getHeader(event, "cookie")) return null;
    const session = await customGetBrowserSession(event);
    return session ? normalizeCustomSession(session, event) : null;
  }
  const cookie = getHeader(event, "cookie");
  if (cookie) {
    try {
      const ba = getBetterAuthSync() ?? (await getBetterAuth());
      const baSession = await readBetterAuthSession(
        ba,
        new Headers({ cookie: decodeCookieHeader(cookie) }),
      );
      if (baSession?.user.email) return mapBetterAuthSession(baSession);
    } catch (e) {
      console.error("[auth] ba.api.getSession error:", e);
      markSessionResolutionUnavailable(event, "better-auth", e);
    }
    const cookieSession = await getLegacyCookieSessionSafely(event);
    if (cookieSession) return cookieSession;
  }
  return getAuthDisabledSession(event);
}

function normalizeCustomSession(
  session: AuthSession,
  event: H3Event,
): AuthSession {
  const safeSession = { ...session };
  delete safeSession.authUserId;
  const normalized =
    trustCustomEmailVerification && session.emailVerified === undefined
      ? { ...safeSession, emailVerified: true }
      : safeSession;
  preserveEmbeddedHostOrgScope(event, session, normalized);
  return normalized;
}

async function resolveSessionUncached(
  event: H3Event,
  options: { ignoreEmbedSession?: boolean } = {},
): Promise<AuthSession | null> {
  const cookieOnlyDesktopCheck = isDesktopSessionCookieOnlyCheck(event);
  if (!options.ignoreEmbedSession) {
    const embedSession = await resolveEmbedSessionFromRequest(event);
    if (
      isMcpDirectoryWidgetCapabilityApplicationStateRequest(
        event,
        embedSession?.scope,
      )
    ) {
      return null;
    }
    if (
      embedSession &&
      (!isEmbedCapabilityScope(embedSession.scope) ||
        isWorkspaceAppChatScope(embedSession.scope))
    ) {
      return {
        email: embedSession.email,
        token: embedSession.token,
        ...(embedSession.orgId
          ? { orgId: embedSession.orgId }
          : isWorkspaceAppChatScope(embedSession.scope)
            ? { orgScope: "personal" as const }
            : {}),
      };
    }
  }

  // A host chat credential explicitly selects its identity and narrow authority.
  // A rejected grant must never turn into a cookie/custom-provider session.
  const chatBearer = /^Bearer\s+(\S+)$/i.exec(
    getHeader(event, "authorization") ?? "",
  )?.[1];
  if (chatBearer && declaresWorkspaceAppChatCredential(chatBearer)) return null;

  // First, like the browser-cookie resolver, so a request carrying both an
  // additional-provider session and a legacy cookie resolves to the same owner
  // in every check. Not when the request names an explicit bearer credential:
  // that is the caller's choice and wins over a cookie.
  const additionalSession = hasBearerAuthorization(event)
    ? null
    : await resolveAdditionalSession(event, additionalGetSession);
  if (additionalSession === ADDITIONAL_SESSION_FAILED) return null;
  if (additionalSession) return additionalSession;

  const accessTokens = getAccessTokens();
  if (accessTokens.length > 0) {
    const cookieSession = await getLegacyCookieSessionSafely(event);
    if (cookieSession) return cookieSession;
  }

  if (customGetSession) {
    const session = await customGetSession(event);
    if (session) {
      return normalizeCustomSession(session, event);
    }

    const bearerSession = await getBearerSession(event);
    if (bearerSession) return bearerSession;

    if (!cookieOnlyDesktopCheck) {
      const sso = await readDesktopSsoSafely(event);
      if (sso?.email) return mapLegacySession(sso.email, sso.token);
    }
    // Fall through to mobile _session check
  } else {
    const bearerSession = await getBearerSession(event);
    if (bearerSession) return bearerSession;

    try {
      const ba = getBetterAuthSync() ?? (await getBetterAuth());
      if (ba) {
        const baSession = await readBetterAuthSession(
          ba,
          betterAuthRequestHeaders(event),
        );
        if (baSession?.user?.email) {
          return mapBetterAuthSession(baSession);
        }
      }
    } catch (e) {
      console.error("[auth] ba.api.getSession error:", e);
      markSessionResolutionUnavailable(event, "better-auth", e);
    }

    const cookieSession = await getLegacyCookieSessionSafely(event);
    if (cookieSession) return cookieSession;

    // 7. Desktop SSO broker fallback.
    // Each template in the Electron desktop app has its own database, so
    // a session token created by one template doesn't resolve in another.
    // When an Electron request has no resolvable session, trust the
    // home-dir SSO record written by whichever template the user signed
    // into. Gated on `readDesktopSsoSafely`: requires Electron User-Agent,
    // a loopback (127.0.0.1 / ::1) source IP, and a non-production NODE_ENV
    // — anything else is rejected so a hostile network request cannot
    // impersonate whichever email last signed into the desktop app.
    if (!cookieOnlyDesktopCheck) {
      const sso = await readDesktopSsoSafely(event);
      if (sso?.email) return mapLegacySession(sso.email, sso.token);
    }
  }

  const querySession = await promoteQuerySession(event);
  if (querySession) return querySession;

  const authDisabledSession = getAuthDisabledSession(event);
  if (authDisabledSession) return authDisabledSession;

  return null;
}

function isMcpDirectoryWidgetCapabilityApplicationStateRequest(
  event: H3Event,
  scope: string | undefined,
): boolean {
  if (!isMcpDirectoryWidgetCapabilityScope(scope)) return false;

  const { rawPath: pathname } = getRequestPathAndSearch(event);

  const canonicalPath = canonicalFrameworkPathname(pathname);
  const statePath = `${FRAMEWORK_INTERNAL_ROUTE_PREFIX}/application-state`;
  return (
    canonicalPath === statePath || canonicalPath.startsWith(`${statePath}/`)
  );
}

async function promoteQuerySession(
  event: H3Event,
): Promise<AuthSession | null> {
  const qToken = getQuery(event)?._session as string | undefined;
  if (!qToken) return null;
  const email = await getSessionEmail(qToken);
  if (!email) return null;
  setFrameworkSessionCookie(event, qToken);
  setResponseHeader(event, "Referrer-Policy", "no-referrer");
  return mapLegacySession(email, qToken);
}

function isReadMethod(event: H3Event): boolean {
  const method = getMethod(event);
  return method === "GET" || method === "HEAD";
}

/**
 * Cookie attributes that work in both same-site and third-party iframe
 * contexts. Over HTTPS we emit `SameSite=None; Secure; Partitioned` —
 * `None`+`Secure` is required by browsers to ship the cookie back inside a
 * cross-origin iframe at all; `Partitioned` keeps the cookie working under
 * Chrome's third-party-cookie deprecation by binding it to the embedding
 * site's storage partition. (Better Auth already sets the same trio on its
 * own session cookie; this matches so the framework's legacy cookie —
 * which the Builder OAuth popup exchange writes via
 * `setFrameworkSessionCookie` — survives iframe contexts too.) Plain-HTTP
 * dev keeps the default `SameSite=Lax`; `None` requires Secure, and
 * `Partitioned` only takes effect alongside `Secure`.
 */
export function crossSiteCookieAttrs(event: H3Event): {
  sameSite: "lax" | "none";
  secure: boolean;
  partitioned?: boolean;
} {
  return isHttpsRequest(event)
    ? { sameSite: "none", secure: true, partitioned: true }
    : { sameSite: "lax", secure: false };
}

function desktopOAuthBrowserBindingCookieAttrs(event: H3Event): {
  sameSite: "lax" | "none";
  secure: boolean;
} {
  return isHttpsRequest(event)
    ? { sameSite: "none", secure: true }
    : { sameSite: "lax", secure: false };
}

export function setFirstRunOnboardingCookie(event: H3Event): void {
  setCookie(event, FIRST_RUN_ONBOARDING_COOKIE, "1", {
    ...crossSiteCookieAttrs(event),
    ...cookieDomainAttrs(),
    httpOnly: false,
    path: "/",
    maxAge: FIRST_RUN_ONBOARDING_MAX_AGE,
  });
}

function clearFirstRunOnboardingCookie(event: H3Event): void {
  deleteCookie(event, FIRST_RUN_ONBOARDING_COOKIE, {
    ...crossSiteCookieAttrs(event),
    ...cookieDomainAttrs(),
    path: "/",
  });
}

function setFrameworkSessionHintCookie(event: H3Event): void {
  setCookie(event, SESSION_HINT_COOKIE, "1", {
    ...crossSiteCookieAttrs(event),
    ...cookieDomainAttrs(),
    httpOnly: false,
    path: "/",
    maxAge: sessionMaxAge,
  });
}

function identitySsoEnabledForRequest(event: H3Event): boolean {
  const requestOrigin = new URL(getForwardedRequestOrigin(event));
  return isIdentitySsoAvailableForRequest({
    requestHost: requestOrigin.host,
    requestProtocol: requestOrigin.protocol.slice(0, -1),
  });
}

export const authSessionHandler = defineEventHandler(async (event: H3Event) => {
  if (getAuthGuardPath(event) === null) {
    return new Response(null, { status: 400 });
  }
  setResponseHeader(event, "Cache-Control", "no-store");
  if (!isReadMethod(event)) {
    setResponseStatus(event, 405);
    return { error: "Method not allowed" };
  }
  const session = await getSession(event);
  if (!session && isSessionResolutionUnavailable(event)) {
    setResponseStatus(event, 503);
    return { error: "Session unavailable" };
  }
  if (!session) {
    clearFrameworkSessionHintCookies(event);
    return { error: "Not authenticated" };
  }
  setFrameworkSessionHintCookie(event);
  const response: AuthSessionResponse = {
    ...session,
    testIdentity: isTestIdentity(session.email),
    identitySsoEnabled: identitySsoEnabledForRequest(event),
  };
  return response;
});

export const mobileSessionHandler = defineEventHandler(
  async (event: H3Event) => {
    setResponseHeader(event, "Cache-Control", "no-store");
    setResponseHeader(event, "Referrer-Policy", "no-referrer");
    if (getMethod(event) !== "POST") {
      setResponseStatus(event, 405);
      return { error: "Method not allowed" };
    }
    const origin = getHeader(event, "origin");
    if (
      (origin
        ? origin !== getForwardedRequestOrigin(event)
        : getHeader(event, "x-request-source") !== "mobile") ||
      getHeader(event, "sec-fetch-site") === "cross-site"
    ) {
      setResponseStatus(event, 403);
      return { error: "Invalid session handoff origin." };
    }
    const token = getBearerSessionToken(event);
    if (!token) {
      setResponseStatus(event, 401);
      return { error: "Not authenticated" };
    }
    try {
      const email = await getSessionEmail(token);
      if (!email) {
        setResponseStatus(event, 401);
        return { error: "Not authenticated" };
      }
      setFrameworkSessionCookie(event, token);
      try {
        const deferredAttemptId = await readDeferredGoogleSignupReceipt(
          event,
          token,
          email,
        );
        if (
          deferredAttemptId &&
          (await recordBuilderSignupBinding(
            event,
            deferredAttemptId,
            "google",
            email,
            { email, token, emailVerified: true },
          ))
        ) {
          await deleteDeferredGoogleSignupReceipt(token);
        }
      } catch (error) {
        captureAuthError(error, { route: "signup", email });
      }
      return { ok: true };
    } catch {
      setResponseStatus(event, 503);
      return { error: "Session unavailable" };
    }
  },
);

export function setFrameworkSessionCookie(event: H3Event, token: string): void {
  clearFrameworkSessionCookies(event);
  setCookie(event, COOKIE_NAME, token, {
    httpOnly: true,
    ...crossSiteCookieAttrs(event),
    ...cookieDomainAttrs(),
    path: "/",
    maxAge: sessionMaxAge,
  });
  setFrameworkSessionHintCookie(event);
  // Signing in can assign an organization (invitations, domain join, SSO), so
  // a new session starts from a fresh org selection on every instance.
  setCookie(event, ORG_SELECTION_COOKIE, newOrgSelection(), {
    httpOnly: true,
    ...crossSiteCookieAttrs(event),
    path: "/",
  });
}

export function redirectWithStagedCookies(
  event: H3Event,
  location: string,
  status = 302,
): Response {
  const headers = new Headers({ Location: location });
  const staged = event.res?.headers?.getSetCookie?.() ?? [];
  for (const cookie of staged) headers.append("set-cookie", cookie);
  const referrerPolicy = event.res?.headers?.get?.("Referrer-Policy");
  if (referrerPolicy) headers.set("Referrer-Policy", referrerPolicy);
  return new Response("", { status, headers });
}

export { isHttpsRequest };

function isPublicPath(
  path: string,
  publicPaths: string[],
  exactPublicPaths: string[] = [],
): boolean {
  if (
    exactPublicPaths.some((candidate) => matchesPathPattern(path, candidate))
  ) {
    return true;
  }
  return matchesPathList(path, publicPaths);
}

/** `path` is `pattern`, where a `:name` segment stands for any one segment. */
function matchesPathPattern(path: string, pattern: string): boolean {
  const expectedSegments = normalizePath(pattern).split("/");
  const actualSegments = path.split("/");
  return (
    expectedSegments.length === actualSegments.length &&
    expectedSegments.every((segment, index) => {
      const parameter = /^:[A-Za-z][A-Za-z0-9_]*(\(uuidv4\))?$/.exec(segment);
      if (parameter) {
        const value = actualSegments.at(index);
        return (
          value !== undefined &&
          (parameter[1]
            ? /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
                value,
              )
            : value.length > 0)
        );
      }
      return segment === actualSegments[index];
    })
  );
}

function normalizePath(path: string): string {
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

function matchesPathList(path: string, paths: string[]): boolean {
  return paths.some((candidate) => {
    const normalized = normalizePath(candidate);
    if (normalized.includes("/:")) return matchesPathPattern(path, normalized);
    return path === normalized || path.startsWith(normalized + "/");
  });
}

function isPublicWorkspacePageRequest(
  event: H3Event,
  path: string,
  config: AuthGuardConfig,
): boolean {
  if (!isReadMethod(event)) return false;
  if (
    path === "/_agent-native" ||
    path.startsWith("/_agent-native/") ||
    path === "/api" ||
    path.startsWith("/api/") ||
    path === "/.well-known" ||
    path.startsWith("/.well-known/")
  ) {
    return false;
  }
  if (matchesPathList(path, config.workspaceAppProtectedPaths)) return false;
  if (matchesPathList(path, config.workspaceAppPublicPaths)) return true;
  return config.workspaceAppAudience === "public";
}

function getCustomAuthRequiredHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
${documentBuildIdMetaTag()}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Authentication required</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    color-scheme: dark;
    --bg: #09090b;
    --panel: #141417;
    --panel-soft: #1b1b20;
    --border: rgba(255,255,255,0.1);
    --border-strong: rgba(255,255,255,0.18);
    --text: #f4f4f5;
    --muted: #a1a1aa;
    --subtle: #71717a;
  }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    background: linear-gradient(180deg, #111114 0%, var(--bg) 58%);
    color: var(--text);
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
    padding: 1rem;
  }
  .card {
    width: 100%;
    max-width: 420px;
    padding: 2rem;
    background: color-mix(in srgb, var(--panel) 94%, transparent);
    border: 1px solid var(--border);
    border-radius: 12px;
    box-shadow: 0 24px 80px rgba(0,0,0,0.35);
  }
  .eyebrow {
    display: inline-flex;
    align-items: center;
    min-height: 1.5rem;
    padding: 0 0.625rem;
    margin-bottom: 1rem;
    border: 1px solid var(--border);
    border-radius: 999px;
    color: var(--muted);
    background: rgba(255,255,255,0.04);
    font-size: 0.75rem;
    font-weight: 500;
  }
  h1 {
    font-size: 1.375rem;
    line-height: 1.2;
    font-weight: 650;
    margin-bottom: 0.5rem;
    color: var(--text);
    letter-spacing: 0;
  }
  .intro {
    margin-bottom: 1.5rem;
    color: var(--muted);
    font-size: 0.9375rem;
    line-height: 1.55;
  }
  .hint {
    margin-top: 1rem;
    color: var(--subtle);
    font-size: 0.8125rem;
    line-height: 1.45;
  }
  @media (max-width: 480px) {
    .card { padding: 1.5rem; }
    h1 { font-size: 1.25rem; }
  }
</style>
</head>
<body>
<div class="card">
  <div class="eyebrow">Authentication required</div>
  <h1>Sign in is not configured</h1>
  <p class="intro">This route requires an authenticated session, but this app's custom auth plugin did not provide a sign-in page.</p>
  <p class="hint">If this route should be public, add it to the auth plugin's public route configuration. Otherwise configure a custom sign-in page for this app.</p>
</div>
</body>
</html>`;
}

/** Shared opt-in path for apps that mount their own Google routes. */
export async function startGoogleVerification(
  event: H3Event,
  redirectUri: string,
) {
  const q = getQuery(event);
  const method = getMethod(event);
  const desktop =
    isElectronRequest(event) || q.desktop === "1" || q.desktop === "true";
  const mobile = q.mobile === "1" || q.mobile === "true";
  const config =
    method === "GET" &&
    !desktop &&
    !mobile &&
    redirectUri === getOrigin(event) + "/_agent-native/google/callback" &&
    getAppConfig().auth.googleVerificationEmail
      ? verificationConfig(
          await getBrowserCookieSession(event),
          getOrigin(event),
        )
      : null;
  if (!config) return new Response(null, { status: 403 });
  const appId = getOAuthStateAppId();
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: config.scopes.join(" "),
    access_type: "online",
    prompt: "consent select_account",
    state: encodeOAuthState({
      redirectUri,
      ...(appId ? { app: appId } : {}),
      provider: "google-verification",
      oauthTargetId: config.binding,
    }),
  });
  return new Response(null, {
    status: 302,
    headers: {
      Location: "https://accounts.google.com/o/oauth2/v2/auth?" + params,
      "Cache-Control": "no-store",
    },
  });
}

async function exchangeGoogleIdentity(
  code: string,
  redirectUri: string,
  credentials: { clientId: string; clientSecret: string },
) {
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      code,
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const tokens = await tokenRes.json();
  if (!tokenRes.ok) {
    throw new Error(
      tokens.error_description || tokens.error || "Token exchange failed",
    );
  }

  const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  const user = await userRes.json();
  const email = user.email as string;
  if (!email) throw new Error("Could not get email from Google");
  if (user.verified_email !== true) {
    throw new Error(
      "Google account email is not verified. Please verify your email with Google and try again.",
    );
  }

  return { user, email, tokens, ok: userRes.ok };
}

/** Accept only a decoded, signed verification state from this browser. */
export async function completeGoogleVerification(
  event: H3Event,
  state: import("./google-oauth.js").OAuthStatePayload,
) {
  const code = getQuery(event).code;
  const origin = getOrigin(event);
  if (
    state.provider !== "google-verification" ||
    state.redirectUri !== origin + "/_agent-native/google/callback" ||
    typeof code !== "string" ||
    !code
  )
    return oauthErrorPage(AUTH_GOOGLE_LINK_EXPIRED, 403);
  const config = verificationConfig(
    await getBrowserCookieSession(event),
    origin,
  );
  if (!config || config.binding !== state.oauthTargetId)
    return oauthErrorPage(AUTH_GOOGLE_LINK_EXPIRED, 403);
  try {
    const { email, tokens, ok } = await exchangeGoogleIdentity(
      code,
      state.redirectUri,
      config,
    );
    if (!ok || email.toLowerCase() !== config.email)
      return oauthErrorPage(AUTH_GOOGLE_FALLBACK, 403);
    const requiredProvider = await requiredAuthProviderForEmail(email);
    if (requiredProvider && requiredProvider !== "google") {
      return oauthErrorPage(authProviderRequiredMessage(requiredProvider), 403);
    }

    return (
      finishVerification(event, config, tokens) ??
      oauthErrorPage(AUTH_GOOGLE_FALLBACK, 403)
    );
  } catch {
    return oauthErrorPage(AUTH_GOOGLE_FALLBACK, 403);
  }
}

async function mountBetterAuthRoutes(
  app: H3App,
  options: AuthOptions,
): Promise<void> {
  const publicPaths = resolveAuthPublicPaths(options.publicPaths);
  const workspaceAppAudience = resolveWorkspaceAppAudience(options);
  const workspaceAppRouteAccess = resolveWorkspaceAppRouteAccess(options);

  for (const pp of ["/.well-known", "/favicon.ico", "/favicon.png"]) {
    if (!publicPaths.includes(pp)) publicPaths.push(pp);
  }

  const googleSignInCredentials = resolveGoogleSignInCredentials();
  if (googleSignInCredentials && options.mountGoogleOAuthRoutes !== false) {
    setGenericGoogleOAuthRoutesEnabled(app, true);
    for (const gp of [
      "/_agent-native/google/callback",
      "/_agent-native/google/auth-url",
    ]) {
      if (!publicPaths.includes(gp)) publicPaths.push(gp);
    }

    const googleScopes = "openid email profile";

    app.use(
      "/_agent-native/google/auth-url",
      defineEventHandler(async (event) => {
        if (!areGenericGoogleOAuthRoutesEnabled(app)) return undefined;
        const method = getMethod(event);
        if (method !== "GET" && method !== "POST") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const redirectUri = resolveOAuthRedirectUri(
          event,
          "/_agent-native/google/callback",
          {
            useNetlifyPreviewGoogleOAuthRelay: true,
          },
        );
        if (redirectUri === null) {
          setResponseStatus(event, 400);
          return { error: AUTH_GOOGLE_START_FALLBACK };
        }
        const q = getQuery(event);
        const desktop =
          isElectronRequest(event) || q.desktop === "1" || q.desktop === "true";
        const mobile = q.mobile === "1" || q.mobile === "true";
        const flowId =
          desktop && typeof q.flow_id === "string"
            ? normalizeDesktopFlowId(q.flow_id)
            : undefined;
        if (method === "POST" && (!desktop || !flowId)) {
          setResponseStatus(event, 400);
          return { error: "Invalid desktop exchange challenge." };
        }
        const requestedVerifier = desktop
          ? getHeader(event, "x-agent-native-desktop-verifier")
          : undefined;
        let desktopVerifierHash: string | undefined;
        let desktopBrowserBindingHash: string | undefined;
        if (desktop && (q.flow_id !== undefined || q.verifier !== undefined)) {
          if (
            method !== "POST" ||
            !flowId ||
            !requestedVerifier ||
            q.verifier !== undefined ||
            q.redirect !== undefined
          ) {
            setResponseStatus(event, 400);
            return { error: "Invalid desktop exchange challenge." };
          }
          try {
            desktopBrowserBindingHash =
              prepareDesktopOAuthBrowserBinding(event);
            desktopVerifierHash = await registerDesktopExchange(
              flowId,
              requestedVerifier,
              desktopBrowserBindingHash,
            );
          } catch {
            setResponseStatus(event, 400);
            return { error: "Invalid desktop exchange challenge." };
          }
        }
        if (q.verification === "1")
          return startGoogleVerification(event, redirectUri);
        const requestedHandoffScheme =
          desktop && !mobile
            ? desktopOAuthHandoffScheme(
                getHeader(event, DESKTOP_OAUTH_HANDOFF_HEADER),
              )
            : undefined;
        if (requestedHandoffScheme && !desktopBrowserBindingHash) {
          desktopBrowserBindingHash = prepareDesktopOAuthBrowserBinding(event);
        }
        const returnQuery = q.return;
        const validated =
          typeof returnQuery === "string"
            ? safeOAuthReturnUrl(returnQuery, {
                allowDefaultLoopback: isBuilderOAuthRequest(event),
                allowedOrigins: [builderPreviewReturnOrigin(event)],
              })
            : "/";
        const returnUrl = validated !== "/" ? validated : undefined;
        const signupCookieHeader = getHeader(event, "cookie") ?? null;
        const targetingAllowed = requestAllowsConsentCategory(
          event,
          "targeting",
        );
        const performanceAllowed = requestAllowsConsentCategory(
          event,
          "performance",
        );
        const signupAttribution = targetingAllowed
          ? signupAttributionFromCookieHeader(signupCookieHeader)
          : undefined;
        const signupAnonymousId = performanceAllowed
          ? readAnalyticsAnonymousId(signupCookieHeader)
          : undefined;
        const signupSessionId = performanceAllowed
          ? readAnalyticsSessionId(signupCookieHeader)
          : undefined;
        const mcpSignupAttribution = filterMcpSignupAttributionByConsent(
          hasMcpSignupAttributionCookie(signupCookieHeader)
            ? readMcpSignupContextFromCookieHeader(
                signupCookieHeader,
                getAuthSecret(),
              )
            : undefined,
          signupCookieHeader,
          { performance: performanceAllowed, targeting: targetingAllowed },
        );
        const state = encodeOAuthState({
          redirectUri,
          desktop,
          mobile,
          addAccount: false,
          app: getOAuthStateAppId(),
          returnUrl,
          flowId: flowId ?? undefined,
          desktopVerifierHash,
          desktopBrowserBindingHash,
          handoffScheme:
            requestedHandoffScheme &&
            desktopBrowserBindingHash &&
            (!flowId || desktopVerifierHash)
              ? requestedHandoffScheme
              : undefined,
          builderSignupAttemptId:
            typeof q.builder_signup_attempt === "string" &&
            q.builder_signup_attempt.length <= 128
              ? q.builder_signup_attempt
              : undefined,
          signupAttribution,
          signupAnonymousId,
          signupSessionId,
          mcpSignupAttribution: mcpSignupAttribution ?? undefined,
        });
        if (hasMcpSignupAttributionCookie(signupCookieHeader)) {
          deleteCookie(event, MCP_SIGNUP_ATTRIBUTION_COOKIE_NAME, {
            path: "/",
          });
        }
        const oauthState = wrapNetlifyPreviewGoogleOAuthState(event, state);
        logGoogleOAuthDebug(event, "auth-url", {
          flowId,
          desktop,
          mobile,
          redirectPath: oauthDebugUrlPath(redirectUri),
          returnUrl,
          redirect: q.redirect === "1",
          workspace:
            getAppConfig().workspace.isWorkspace === true ||
            typeof getAppConfig().workspace.appsJson === "string",
        });
        const params = new URLSearchParams({
          client_id: googleSignInCredentials.clientId,
          redirect_uri: redirectUri,
          response_type: "code",
          scope: googleScopes,
          access_type: "online",
          prompt: "select_account",
          state: oauthState,
        });
        const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
        if (q.redirect === "1") {
          // Return a native web Response — NOT h3 v2's `sendRedirect`. Under
          // h3 `2.0.1-rc.20`, `sendRedirect = (_, loc, code) => redirect(...)`
          // ignores the event and returns a non-standard `HTTPResponse` class
          // instance; the framework request-handler shim doesn't unwrap it and
          // String()-coerces it to the literal text "[object Object]" with a
          // 200 status (no Location header), which broke the popup-based
          // Google sign-in in production. Web `Response` is the proven idiom
          // here — `oauthCallbackResponse`/`oauthErrorPage` use it and work.
          const headers = new Headers({ Location: authUrl });
          for (const cookie of event.res.headers.getSetCookie()) {
            headers.append("Set-Cookie", cookie);
          }
          return new Response(null, {
            status: 302,
            headers,
          });
        }
        return { url: authUrl };
      }),
    );

    app.use(
      "/_agent-native/google/callback",
      defineEventHandler(async (event) => {
        if (!areGenericGoogleOAuthRoutesEnabled(app)) return undefined;
        if (getMethod(event) !== "GET") {
          setResponseStatus(event, 405);
          return { error: "Method not allowed" };
        }
        const previewCallbackRelay =
          await netlifyPreviewGoogleOAuthCallbackRelayResponse(event);
        if (previewCallbackRelay) return previewCallbackRelay;
        const desktopHandoff = desktopOAuthHandoffResponse(event);
        if (desktopHandoff) return desktopHandoff;
        const callbackRelay = workspaceOAuthCallbackRelayResponse(event);
        if (callbackRelay) return callbackRelay;
        let callbackFlowId: string | undefined;
        let callbackDesktop = false;
        let callbackMobile = false;
        let callbackReturnUrl: string | undefined;
        const callbackError = (message: string, status = 400) =>
          googleCallbackErrorPage(message, status, {
            flowId: callbackFlowId,
            desktop: callbackDesktop,
            mobile: callbackMobile,
            signInHref: () => signInReturnHref(callbackReturnUrl),
          });
        try {
          const query = getQuery(event);
          const code = query.code as string;
          const state = decodeOAuthState(
            query.state as string | undefined,
            getAppUrl(event, "/_agent-native/google/callback"),
          );
          if (!state.ok) {
            const msg =
              state.reason === "bad-signature" ||
              state.reason === "malformed-payload"
                ? AUTH_GOOGLE_LINK_EXPIRED
                : AUTH_GOOGLE_START_FALLBACK;
            logOAuthStateDecodeFailure(event, state.reason, "google");
            logGoogleOAuthDebug(event, "callback-error", {
              message: msg,
              code: state.reason,
            });
            return callbackError(msg);
          }
          const {
            redirectUri,
            desktop,
            mobile,
            returnUrl,
            flowId,
            desktopVerifierHash,
            desktopBrowserBindingHash,
            builderSignupAttemptId,
            signupAttribution,
            signupAnonymousId,
            signupSessionId,
            mcpSignupAttribution,
          } = state;
          callbackFlowId = flowId;
          callbackDesktop = desktop ?? false;
          callbackMobile = mobile ?? false;
          callbackReturnUrl = returnUrl;
          logGoogleOAuthDebug(event, "callback-start", {
            flowId,
            desktop,
            mobile,
            redirectPath: oauthDebugUrlPath(redirectUri),
            hasCode: !!code,
            returnUrl,
          });
          if (!code) {
            const providerError =
              typeof query.error === "string" && query.error
                ? query.error
                : undefined;
            const providerDescription =
              typeof query.error_description === "string" &&
              query.error_description
                ? query.error_description
                : undefined;
            const msg =
              providerError === "access_denied"
                ? AUTH_GOOGLE_CANCELLED
                : AUTH_GOOGLE_FALLBACK;
            if (flowId) {
              setDesktopExchangeError(flowId, {
                message: msg,
                code: providerError || "missing_authorization_code",
              });
            }
            logGoogleOAuthDebug(event, "callback-error", {
              flowId,
              desktop,
              message: providerDescription || providerError || msg,
              code: providerError,
            });
            // Desktop and mobile keep the status page: they read the exchange
            // error and close the window themselves. A browser sign-in goes
            // back to the app's own sign-in page with the continuation intact.
            return callbackError(msg);
          }
          // Defence in depth: the state is HMAC-signed, but if the signing
          // key ever leaked an attacker could mint state with their own
          // redirect_uri. Re-validate against the same allowlist used at
          // auth-url time so the token exchange is always sent to a URI we
          // own.
          if (
            !isAllowedOAuthRedirectUri(redirectUri, event, getOrigin(event), {
              useNetlifyPreviewGoogleOAuthRelay: true,
            })
          ) {
            const msg = AUTH_GOOGLE_START_FALLBACK;
            if (flowId) {
              setDesktopExchangeError(flowId, {
                message: msg,
                code: "invalid_redirect_uri",
              });
            }
            logGoogleOAuthDebug(event, "callback-error", {
              flowId,
              desktop,
              message: msg,
            });
            return callbackError(msg);
          }

          if (flowId) {
            if (
              !desktopVerifierHash ||
              !desktopBrowserBindingHash ||
              !matchesDesktopOAuthBrowserBinding(
                event,
                desktopBrowserBindingHash,
              )
            ) {
              throw new Error("Desktop OAuth browser binding is invalid.");
            }
          } else if (
            desktopBrowserBindingHash &&
            !matchesDesktopOAuthBrowserBinding(event, desktopBrowserBindingHash)
          ) {
            throw new Error("Desktop OAuth browser binding is invalid.");
          }

          if (state.provider === "google-verification")
            return completeGoogleVerification(event, state);
          const { user, email } = await exchangeGoogleIdentity(
            code,
            redirectUri,
            googleSignInCredentials,
          );
          const requiredProvider = await requiredAuthProviderForEmail(email);
          if (requiredProvider && requiredProvider !== "google") {
            return callbackError(
              authProviderRequiredMessage(requiredProvider),
              403,
            );
          }
          const googleAccountId =
            typeof user.id === "string" ? user.id.trim() : "";
          if (!googleAccountId) {
            throw new Error("Could not get Google account id");
          }
          const isNewGoogleUser = await ensureGoogleAuthIdentity({
            email,
            accountId: googleAccountId,
            name: typeof user.name === "string" ? user.name : undefined,
            image: typeof user.picture === "string" ? user.picture : undefined,
          });
          if (isGoogleProfileImageUrl(user.picture)) {
            await putSetting(
              `avatar:${email}`,
              {
                image: user.picture.trim(),
              },
              { owner: email.trim().toLowerCase() },
            ).catch((error) => {
              console.warn(
                "[auth] failed to store Google profile image:",
                error,
              );
            });
          }

          const signupUserId = isNewGoogleUser
            ? await getBetterAuthUserIdForEmail(email)
            : undefined;
          const { sessionToken } = await createOAuthSession(event, email, {
            hasProductionSession: false,
            desktop,
            mobile,
            trackSignup: {
              authProvider: "google",
              ...(signupUserId ? { canonicalAuthUserId: signupUserId } : {}),
              name: typeof user.name === "string" ? user.name : undefined,
              attribution: signupAttribution,
              signupAnonymousId,
              signupSessionId,
              mcpSignupAttribution: mcpSignupAttribution ?? undefined,
              isNewUser: isNewGoogleUser,
            },
          });
          if (isNewGoogleUser) {
            await recordBuilderSignupBinding(
              event,
              builderSignupAttemptId,
              "google",
              email,
              {
                email,
                ...(sessionToken ? { token: sessionToken } : {}),
                ...(typeof user.name === "string" ? { name: user.name } : {}),
                emailVerified: true,
              },
            );
          }
          logGoogleOAuthDebug(event, "callback-session-created", {
            flowId,
            desktop,
            mobile,
            hasSessionToken: !!sessionToken,
            emailDomain: email.split("@")[1] || "",
          });

          if (flowId && sessionToken) {
            if (!desktopVerifierHash) {
              throw new Error("Missing desktop exchange challenge.");
            }
            await setDesktopExchange(
              flowId,
              sessionToken,
              email,
              desktopVerifierHash,
            );
            logGoogleOAuthDebug(event, "callback-exchange-stored", {
              flowId,
              desktop,
            });
          }

          if (state.handoffScheme) {
            return oauthCallbackResponse(
              event,
              email,
              returnUrl ? { returnUrl } : {},
            );
          }
          return oauthCallbackResponse(event, email, {
            sessionToken,
            desktop,
            mobile,
            returnUrl,
            flowId,
          });
        } catch (error: any) {
          const authError = publicAuthError(error, AUTH_GOOGLE_FALLBACK, event);
          const msg = authError.message;
          if (callbackFlowId) {
            setDesktopExchangeError(callbackFlowId, {
              message: msg,
              code: authError.code ?? "callback_error",
            });
          }
          logGoogleOAuthDebug(event, "callback-error", {
            flowId: callbackFlowId,
            desktop: callbackDesktop,
            mobile: callbackMobile,
            message: error?.message || msg,
          });
          return callbackError(msg, authError.statusCode ?? 400);
        }
      }),
    );
  }

  app.use(
    "/_agent-native/auth/desktop-exchange",
    defineEventHandler(async (event) => {
      if (getMethod(event) !== "GET") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }
      const query = getQuery(event);
      const flowId = normalizeDesktopFlowId(query.flow_id);
      if (!flowId) {
        setResponseStatus(event, 400);
        return { error: "Missing flow_id" };
      }
      if (query.verifier !== undefined) {
        setResponseStatus(event, 400);
        return {
          error: "Desktop exchange verifier must use a request header.",
        };
      }
      const verifier = normalizeDesktopFlowVerifier(
        getHeader(event, "x-agent-native-desktop-verifier"),
      );
      const cached = _desktopExchanges.get(flowId);
      if (cached && cached.expiresAt < Date.now()) {
        _desktopExchanges.delete(flowId);
      }
      const current = _desktopExchanges.get(flowId);
      if (current && "challenge" in current) {
        if (
          !verifier ||
          !matchesDesktopFlowVerifier(verifier, current.verifierHash)
        ) {
          setResponseStatus(event, 403);
          return { error: "Invalid desktop exchange verifier." };
        }
      }

      // The DB is authoritative for token exchanges. Read and validate before
      // the conditional delete so malformed rows remain available for
      // diagnosis and two instances cannot both redeem the same payload.
      const fromDb = await readDesktopExchangeFromDB(flowId);
      if (
        current &&
        "error" in current &&
        (fromDb.status === "missing" ||
          fromDb.status === "unavailable" ||
          (fromDb.status === "entry" && "challenge" in fromDb.entry))
      ) {
        _desktopExchanges.delete(flowId);
        logGoogleOAuthDebug(event, "exchange-error", {
          flowId,
          message: current.error.message,
          code: current.error.code,
        });
        setResponseStatus(event, 400);
        return { error: current.error.message, ...current.error };
      }
      if (fromDb.status === "missing" || fromDb.status === "unavailable") {
        return { pending: true, flow: oauthDebugFlowId(flowId) };
      }
      if (fromDb.status === "malformed") {
        setResponseStatus(event, 500);
        return {
          error: "Desktop exchange storage is invalid.",
          code: "exchange_storage_invalid",
        };
      }
      if ("challenge" in fromDb.entry) {
        if (
          !verifier ||
          !matchesDesktopFlowVerifier(verifier, fromDb.entry.verifierHash)
        ) {
          setResponseStatus(event, 403);
          return { error: "Invalid desktop exchange verifier." };
        }
        return { pending: true, flow: oauthDebugFlowId(flowId) };
      }

      if (
        "token" in fromDb.entry &&
        (!fromDb.entry.verifierHash ||
          !verifier ||
          !matchesDesktopFlowVerifier(verifier, fromDb.entry.verifierHash))
      ) {
        setResponseStatus(event, 403);
        return { error: "Invalid desktop exchange verifier." };
      }

      _desktopExchanges.delete(flowId);
      const consumed = await consumeDesktopExchangeFromDB(flowId);
      if (consumed.status === "missing" || consumed.status === "unavailable") {
        return { pending: true, flow: oauthDebugFlowId(flowId) };
      }
      if (consumed.status === "malformed") {
        setResponseStatus(event, 500);
        return {
          error: "Desktop exchange storage is invalid.",
          code: "exchange_storage_invalid",
        };
      }
      if ("challenge" in consumed.entry) {
        if (
          !verifier ||
          !matchesDesktopFlowVerifier(verifier, consumed.entry.verifierHash)
        ) {
          setResponseStatus(event, 403);
          return { error: "Invalid desktop exchange verifier." };
        }
        return { pending: true, flow: oauthDebugFlowId(flowId) };
      }
      if ("error" in consumed.entry) {
        logGoogleOAuthDebug(event, "exchange-error", {
          flowId,
          message: consumed.entry.error.message,
          code: consumed.entry.error.code,
        });
        setResponseStatus(event, 400);
        return {
          error: consumed.entry.error.message,
          ...consumed.entry.error,
        };
      }

      const entry = consumed.entry;
      if (
        !verifier ||
        !entry.verifierHash ||
        !matchesDesktopFlowVerifier(verifier, entry.verifierHash)
      ) {
        setResponseStatus(event, 403);
        return { error: "Invalid desktop exchange verifier." };
      }
      setFrameworkSessionCookie(event, entry.token);
      try {
        const deferredAttemptId = await readDeferredGoogleSignupReceipt(
          event,
          entry.token,
          entry.email,
        );
        if (
          deferredAttemptId &&
          (await recordBuilderSignupBinding(
            event,
            deferredAttemptId,
            "google",
            entry.email,
            { email: entry.email, token: entry.token, emailVerified: true },
          ))
        ) {
          await deleteDeferredGoogleSignupReceipt(entry.token);
        }
      } catch (error) {
        captureAuthError(error, {
          route: "signup",
          email: entry.email,
        });
      }
      const expiresAt = Date.now() + sessionMaxAge * 1000;
      if (isElectronRequest(event)) {
        await writeDesktopSso({
          email: entry.email,
          token: entry.token,
          expiresAt,
        });
      }
      setResponseHeader(event, "Referrer-Policy", "no-referrer");
      logGoogleOAuthDebug(event, "exchange-success", {
        flowId,
        emailDomain: entry.email.split("@")[1] || "",
      });
      return { token: entry.token, email: entry.email, expiresAt };
    }),
  );

  app.use(
    EMAIL_AUTH_LINK_LANDING_PATH,
    defineEventHandler(async (event) => {
      const setupRequiredHtml = getDeploySettingsRequiredPage(
        event,
        getRequestPathAndSearch(event).rawPath,
      );
      if (setupRequiredHtml) return setupRequiredResponse(setupRequiredHtml);

      const method = getMethod(event);
      if (method !== "GET" && method !== "POST") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }

      const values =
        method === "POST"
          ? await readBody<Record<string, unknown>>(event)
          : getQuery(event);
      const verificationPath = emailAuthVerificationPath(values.kind);
      const fields = emailAuthLinkFields(values);
      const verificationURL = verificationPath
        ? emailAuthVerificationUrl(getAppUrl(event, verificationPath), values)
        : undefined;
      if (!verificationURL || !fields) {
        setResponseStatus(event, 400);
        return { error: "Invalid or expired email link." };
      }

      if (method === "POST") {
        const magicToken =
          fields.kind === "magic-link" ? fields.token : undefined;
        if (magicToken) {
          try {
            await confirmMagicLinkLandingBuilderSignup(
              event,
              magicToken,
              fields.newUserCallbackURL,
              getOrigin(event),
              async () => {
                const inspected = await inspectMagicLinkVerification(
                  auth as unknown as BetterAuthWithMagicLinkContext,
                  magicToken,
                );
                return (
                  inspected.lookup === "present" &&
                  inspected.expiryState === "valid"
                );
              },
              magicLinkCallbackOrigin(event),
            );
          } catch (error) {
            captureAuthError(error, { route: "magic-link" });
          }
        }
        return mergeStagedCookies(
          event,
          new Response(null, {
            status: 303,
            headers: {
              "cache-control": "no-store",
              location: verificationURL.toString(),
              "referrer-policy": "no-referrer",
            },
          }),
        );
      }

      const { locale, dir } = resolveLocaleFromRequest({
        acceptLanguage: getHeader(event, "accept-language"),
      });
      const copy = resolveNativeAuthCopy(locale);
      let showBuilderDisclosure = false;
      const landingMagicToken =
        fields.kind === "magic-link" ? fields.token : undefined;
      if (landingMagicToken) {
        try {
          showBuilderDisclosure = await prepareMagicLinkLandingBuilderSignup(
            event,
            landingMagicToken,
            fields.newUserCallbackURL,
            magicLinkCallbackOrigin(event),
          );
        } catch (error) {
          captureAuthError(error, { route: "magic-link" });
        }
      }
      return mergeStagedCookies(
        event,
        emailAuthLinkLandingPage(
          getAppUrl(event, EMAIL_AUTH_LINK_LANDING_PATH),
          fields,
          {
            title: copy.emailLinkContinueTitle,
            message: copy.emailLinkContinueMessage,
            action: copy.emailLinkContinueAction,
            ...(showBuilderDisclosure
              ? {
                  builderDisclosure: {
                    prefix: copy.builderSignupDisclosure,
                    termsLabel: copy.legalTerms,
                    connector: copy.legalConnector,
                    privacyLabel: copy.legalPrivacy,
                    suffix: copy.legalSuffix,
                  },
                }
              : {}),
          },
          locale,
          dir,
        ),
      );
    }),
  );

  app.use(
    DESKTOP_MAGIC_LINK_LANDING_PATH,
    defineEventHandler(async (event) => {
      // Mounted before Better Auth starts, so it outlives an init failure; its
      // form could never sign anyone in on a deploy missing a setting.
      const setupRequiredHtml = getDeploySettingsRequiredPage(
        event,
        getRequestPathAndSearch(event).rawPath,
      );
      if (setupRequiredHtml) return setupRequiredResponse(setupRequiredHtml);
      if (getMethod(event) === "POST") {
        const body = await readBody<Record<string, unknown>>(event);
        const verificationURL = desktopMagicLinkVerificationUrl(event, body);
        const requestDetails = magicLinkRequestDetails(
          event,
          body,
          verificationURL,
        );
        if (!verificationURL) {
          logMagicLinkDebug(event, "verify-rejected-before-better-auth", {
            source: "desktop-landing",
            ...requestDetails,
            reason: "invalid-desktop-verification-url",
          });
          setResponseStatus(event, 400);
          return { error: "Invalid desktop magic-link" };
        }
        const token = typeof body.token === "string" ? body.token.trim() : "";
        const preConsume = await inspectMagicLinkVerification(
          auth as unknown as BetterAuthWithMagicLinkContext,
          token,
        );
        logMagicLinkDebug(event, "verify-request", {
          source: "desktop-landing",
          ...requestDetails,
          preConsume,
        });
        try {
          await confirmMagicLinkLandingBuilderSignup(
            event,
            token,
            typeof body.newUserCallbackURL === "string"
              ? body.newUserCallbackURL
              : undefined,
            getOrigin(event),
            async () =>
              preConsume.lookup === "present" &&
              preConsume.expiryState === "valid",
            magicLinkCallbackOrigin(event),
          );
        } catch (error) {
          captureAuthError(error, { route: "magic-link" });
        }
        try {
          // Better Auth decodes callbacks again after parsing the query. Keep
          // &verifier inside the new-user redirect's nested return parameter.
          const signup = verificationURL.searchParams.get("newUserCallbackURL");
          if (signup) {
            verificationURL.searchParams.set(
              "newUserCallbackURL",
              encodeURIComponent(signup),
            );
          }
          const verificationRequest = new Request(verificationURL, {
            method: "GET",
            headers: event.headers,
          });
          const response = await auth.handler(verificationRequest);
          if (response instanceof Response) {
            upgradeBetterAuthSetCookies(event, response.headers);
            logMagicLinkVerificationResponse(
              event,
              "desktop-landing",
              response,
              preConsume,
            );
            if (
              response.status >= 200 &&
              response.status < 400 &&
              extractSessionTokenFromSetCookies(response)
            ) {
              await ensureEmailVerifiedForRedirect(
                verificationRequest,
                response,
              );
            }
            return mergeStagedCookies(
              event,
              await inviteOnlyMagicLinkResponse(
                event,
                verificationURL,
                response,
              ),
            );
          }
          return response;
        } catch (error) {
          logMagicLinkDebug(event, "verify-exception", {
            source: "desktop-landing",
            ...requestDetails,
            preConsume,
            errorType:
              error instanceof Error ? error.constructor.name : "unknown",
          });
          throw error;
        }
      }
      if (!isReadMethod(event)) {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }
      const query = getQuery(event);
      const verificationURL = desktopMagicLinkVerificationUrl(event, query);
      if (!verificationURL) {
        setResponseStatus(event, 400);
        return { error: "Invalid desktop magic-link" };
      }
      const fields: Record<string, string> = {};
      for (const key of [
        "token",
        "callbackURL",
        "newUserCallbackURL",
        "errorCallbackURL",
      ]) {
        if (typeof query[key] === "string" && query[key]) {
          fields[key] = query[key];
        }
      }
      let showBuilderDisclosure = false;
      if (fields.token) {
        try {
          showBuilderDisclosure = await prepareMagicLinkLandingBuilderSignup(
            event,
            fields.token,
            fields.newUserCallbackURL,
            magicLinkCallbackOrigin(event),
          );
        } catch (error) {
          captureAuthError(error, { route: "magic-link" });
        }
      }
      const desktopAcceptLanguage = getHeader(event, "accept-language");
      const { locale, dir } = resolveLocaleFromRequest(
        desktopAcceptLanguage ? { acceptLanguage: desktopAcceptLanguage } : {},
      );
      const copy = resolveNativeAuthCopy(locale);
      return mergeStagedCookies(
        event,
        emailAuthLinkLandingPage(
          getAppUrl(event, DESKTOP_MAGIC_LINK_LANDING_PATH),
          fields,
          {
            title: copy.emailLinkContinueTitle,
            message: copy.emailLinkContinueMessage,
            action: copy.emailLinkContinueAction,
            ...(showBuilderDisclosure
              ? {
                  builderDisclosure: {
                    prefix: copy.builderSignupDisclosure,
                    termsLabel: copy.legalTerms,
                    connector: copy.legalConnector,
                    privacyLabel: copy.legalPrivacy,
                    suffix: copy.legalSuffix,
                  },
                }
              : {}),
          },
          locale,
          dir,
        ),
      );
    }),
  );

  app.use(
    "/_agent-native/auth/magic-link/desktop-callback",
    defineEventHandler(async (event) => {
      if (!isReadMethod(event)) {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }
      const flowId = normalizeDesktopFlowId(getQuery(event).flow_id);
      const verifier = normalizeDesktopFlowVerifier(getQuery(event).verifier);
      const callbackError = getQuery(event).error;
      if (!flowId) {
        setResponseStatus(event, 400);
        return { error: "Missing flow_id" };
      }
      if (!verifier) {
        setDesktopExchangeError(flowId, {
          message: AUTH_MAGIC_LINK_FALLBACK,
          code: "missing_verifier",
        });
        return oauthErrorPage(AUTH_MAGIC_LINK_FALLBACK);
      }
      if (typeof callbackError === "string" && callbackError.trim()) {
        const code = callbackError
          .trim()
          .replace(/[^a-z0-9_-]/gi, "_")
          .slice(0, 64);
        const inviteOnly = code === AUTH_SIGNUP_INVITE_ONLY_CODE;
        const message = inviteOnly
          ? requestAuthCopy(event).signupInviteOnly
          : AUTH_MAGIC_LINK_FALLBACK;
        setDesktopExchangeError(flowId, {
          message,
          code: code || "callback_error",
        });
        logMagicLinkDebug(event, "callback-error", {
          source: "desktop-callback",
          flow: oauthDebugFlowId(flowId),
          callbackError: code || "callback_error",
          producer:
            code === "INVALID_TOKEN"
              ? "better-auth.magic-link.verify"
              : "desktop-callback",
          reason:
            code === "INVALID_TOKEN"
              ? "upstream-verifier-reported-invalid-token"
              : "callback-carried-error",
        });
        logGoogleOAuthDebug(event, "magic-link-callback-error", {
          flowId,
          message: callbackError,
          code: code || "callback_error",
        });
        return oauthErrorPage(message, inviteOnly ? 403 : 400);
      }

      logMagicLinkDebug(event, "callback-session-lookup", {
        source: "desktop-callback",
        flow: oauthDebugFlowId(flowId),
        requestCookieNames: cookieNames(getHeader(event, "cookie")),
      });
      const session = await getSession(event);
      if (!session?.email || !session.token) {
        setDesktopExchangeError(flowId, {
          message: AUTH_MAGIC_LINK_FALLBACK,
          code: "callback_session_missing",
        });
        logGoogleOAuthDebug(event, "magic-link-callback-session-missing", {
          flowId,
        });
        return oauthErrorPage(AUTH_MAGIC_LINK_FALLBACK);
      }

      try {
        await addSession(session.token, session.email);
      } catch (error) {
        captureAuthError(error, {
          route: "magic-link",
          email: session.email,
        });
        setDesktopExchangeError(flowId, {
          message: AUTH_MAGIC_LINK_FALLBACK,
          code: "callback_session_persist_failed",
        });
        logGoogleOAuthDebug(
          event,
          "magic-link-callback-session-persist-failed",
          {
            flowId,
          },
        );
        return oauthErrorPage(AUTH_MAGIC_LINK_FALLBACK);
      }

      const claimed = await claimDesktopMagicLinkFlow(
        flowId,
        verifier,
        session.token,
        session.email,
      );
      if (!claimed) {
        logGoogleOAuthDebug(event, "magic-link-callback-flow-claim-failed", {
          flowId,
        });
        return oauthErrorPage(AUTH_MAGIC_LINK_FALLBACK);
      }
      return oauthDesktopExchangePage(
        "Sign-in complete. You can return to the app.",
        !isElectronRequest(event),
      );
    }),
  );

  const betterAuthConfig: BetterAuthConfig = {
    ...(options.betterAuth ?? {}),
    ...(options.maxAge !== undefined ? { sessionMaxAge: options.maxAge } : {}),
    ...(options.googleScopes ? { googleScopes: options.googleScopes } : {}),
  };
  const auth = await getBetterAuth(betterAuthConfig);
  const authLoginMode =
    typeof getAuthLoginMode === "function"
      ? await getAuthLoginMode()
      : ("password" as const);

  app.use(
    "/_agent-native/auth/local-dev",
    createLocalDevAuthHandler(betterAuthConfig),
  );
  app.use(
    RUNNER_SESSION_PATH,
    createRunnerSessionHandler({ betterAuthConfig, setSignInCookies }),
  );

  const requireTwoFactorSession = async (
    event: H3Event,
  ): Promise<AuthSession | null> => {
    const session = await getSession(event);
    if (session?.email && session.token) return session;
    setResponseStatus(event, 401);
    return null;
  };

  const twoFactorError = (event: H3Event, error: unknown) => {
    if (!isExpectedAuthFailure(error)) {
      captureAuthError(error, { route: "better-auth" });
    }
    const publicError = publicAuthError(
      error,
      "Two-factor authentication could not be completed.",
    );
    setResponseStatus(event, publicError.statusCode ?? 400);
    return {
      error: publicError.message,
      ...(publicError.code ? { code: publicError.code } : {}),
    };
  };

  app.use(
    "/_agent-native/auth/two-factor/status",
    defineEventHandler(async (event) => {
      if (getMethod(event) !== "GET") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }
      const session = await requireTwoFactorSession(event);
      if (!session) return { error: "Not authenticated" };
      try {
        const authSession = await auth.api.getSession({
          headers: betterAuthHeadersForSession(event, session.token),
        });
        return {
          enabled: Boolean(
            (authSession?.user as { twoFactorEnabled?: unknown } | undefined)
              ?.twoFactorEnabled,
          ),
        };
      } catch (error) {
        return twoFactorError(event, error);
      }
    }),
  );

  app.use(
    "/_agent-native/auth/two-factor/enable",
    defineEventHandler(async (event) => {
      if (getMethod(event) !== "POST") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }
      const session = await requireTwoFactorSession(event);
      if (!session) return { error: "Not authenticated" };
      const body = await readBody<Record<string, unknown>>(event);
      const password = typeof body?.password === "string" ? body.password : "";
      try {
        const result = await auth.api.enableTwoFactor({
          body: { method: "totp", ...(password ? { password } : {}) },
          headers: betterAuthHeadersForSession(event, session.token),
          returnHeaders: true,
        });
        await rotateTwoFactorSession(event, session, result);
        forwardBetterAuthSetCookies(event, result);
        return betterAuthApiBody(result);
      } catch (error) {
        return twoFactorError(event, error);
      }
    }),
  );

  app.use(
    "/_agent-native/auth/two-factor/disable",
    defineEventHandler(async (event) => {
      if (getMethod(event) !== "POST") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }
      const session = await requireTwoFactorSession(event);
      if (!session) return { error: "Not authenticated" };
      const body = await readBody<Record<string, unknown>>(event);
      const password = typeof body?.password === "string" ? body.password : "";
      try {
        const result = await auth.api.disableTwoFactor({
          body: password ? { password } : {},
          headers: betterAuthHeadersForSession(event, session.token),
          returnHeaders: true,
        });
        await rotateTwoFactorSession(event, session, result);
        forwardBetterAuthSetCookies(event, result);
        return betterAuthApiBody(result);
      } catch (error) {
        return twoFactorError(event, error);
      }
    }),
  );

  app.use(
    "/_agent-native/auth/two-factor/verify",
    defineEventHandler(async (event) => {
      if (getMethod(event) !== "POST") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }
      const body = await readBody<Record<string, unknown>>(event);
      const code = typeof body?.code === "string" ? body.code.trim() : "";
      if (!/^\d{6,8}$/.test(code)) {
        setResponseStatus(event, 400);
        return { error: "Enter the six-digit code from your authenticator." };
      }
      const desktopChallengeRequest =
        isClipsDesktopAuthRequest(event) &&
        !!body &&
        ("email" in body || "password" in body);
      const existingSession = desktopChallengeRequest
        ? null
        : await getSession(event);
      try {
        let verifyHeaders: Headers | undefined;
        let challengeEmail: string | undefined;
        if (desktopChallengeRequest) {
          const rawEmail = typeof body.email === "string" ? body.email : "";
          const email = normalizeAuthEmail(rawEmail);
          const password =
            typeof body.password === "string" ? body.password : "";
          if (!rawEmail.trim() || !password) {
            setResponseStatus(event, 400);
            return { error: AUTH_CREDENTIALS_REQUIRED_MESSAGE };
          }
          if (!email) {
            setResponseStatus(event, 400);
            return { error: VALID_AUTH_EMAIL_MESSAGE };
          }

          const requiredProvider = await requiredAuthProviderForEmail(email);
          if (requiredProvider) {
            setResponseStatus(event, 403);
            return { error: authProviderRequiredMessage(requiredProvider) };
          }

          const signInResult = await auth.api.signInEmail({
            body: { email, password },
            headers: new Headers(),
            returnHeaders: true,
          });
          const signInBody = betterAuthApiBody(signInResult);
          if (signInBody.twoFactorRedirect !== true) {
            const token =
              typeof signInBody.token === "string" ? signInBody.token : "";
            if (!token) {
              setResponseStatus(event, 403);
              return { error: AUTH_EMAIL_NOT_VERIFIED_MESSAGE };
            }
            setFrameworkSessionCookie(event, token);
            clearIdentityGoogleAuthCookie(event);
            setFirstRunOnboardingCookie(event);
            await addSession(token, email);
            if (isElectronRequest(event)) {
              await writeDesktopSso({
                email,
                token,
                expiresAt: Date.now() + sessionMaxAge * 1000,
              });
            }
            return authLoginResponse(event, token, email);
          }

          const challengeCookies =
            betterAuthChallengeCookieHeader(signInResult);
          if (!challengeCookies) {
            setResponseStatus(event, 500);
            return {
              error: "Couldn't create a two-factor sign-in challenge.",
            };
          }
          verifyHeaders = new Headers({ cookie: challengeCookies });
          challengeEmail = email;
        }

        const result = await auth.api.verifyTOTP({
          body: {
            code,
            ...(body?.trustDevice === true ? { trustDevice: true } : {}),
          },
          headers:
            verifyHeaders ??
            betterAuthHeadersForSession(event, existingSession?.token),
          returnHeaders: true,
        });
        const responseBody = betterAuthApiBody(result);
        const token =
          typeof responseBody.token === "string" ? responseBody.token : "";
        const email =
          typeof responseBody.user?.email === "string"
            ? responseBody.user.email
            : (existingSession?.email ?? challengeEmail);
        if (!existingSession) {
          if (!token || !email) {
            setResponseStatus(event, 500);
            return {
              error: "Two-factor authentication did not create a session.",
            };
          }
          setFrameworkSessionCookie(event, token);
          clearIdentityGoogleAuthCookie(event);
          setFirstRunOnboardingCookie(event);
          await addSession(token, email);
          if (isElectronRequest(event)) {
            await writeDesktopSso({
              email,
              token,
              expiresAt: Date.now() + sessionMaxAge * 1000,
            });
          }
        }
        forwardBetterAuthSetCookies(event, result, {
          excludeSessionCookies: true,
        });
        return existingSession
          ? { ok: true }
          : authLoginResponse(event, token, email);
      } catch (error) {
        return twoFactorError(event, error);
      }
    }),
  );

  app.use(
    "/_agent-native/auth/ba",
    defineEventHandler(async (event) => {
      const reqPath = event.url?.pathname ?? event.path ?? "";
      const isResetPassword =
        reqPath.includes("reset-password") && getMethod(event) === "POST";
      const isSendVerificationEmail =
        reqPath.includes("send-verification-email") &&
        getMethod(event) === "POST";
      const isMagicLinkRequest =
        reqPath.includes("/sign-in/magic-link") && getMethod(event) === "POST";
      const isMagicLinkVerification =
        reqPath.includes("/magic-link/verify") && getMethod(event) === "GET";
      if (
        isMagicLinkRequest &&
        getDeploymentEmailReadiness().status !== "ready"
      ) {
        return new Response(
          JSON.stringify({ error: AUTH_MAGIC_LINK_UNAVAILABLE }),
          {
            status: 503,
            headers: { "content-type": "application/json" },
          },
        );
      }
      const isPasswordResetRequest =
        reqPath.includes("request-password-reset") &&
        getMethod(event) === "POST";
      if (
        isPasswordResetRequest &&
        getDeploymentEmailReadiness().status !== "ready"
      ) {
        return new Response(
          JSON.stringify({ error: AUTH_PASSWORD_RECOVERY_UNAVAILABLE }),
          {
            status: 503,
            headers: { "content-type": "application/json" },
          },
        );
      }
      // Changing an address is a mailed confirmation, so a deployment with no
      // email provider cannot start one. Without this gate the auth server
      // rejects the request as unauthorized and the user reads a generic
      // "couldn't complete that request", which names neither the cause nor a
      // next step.
      const isChangeEmail =
        reqPath.includes("/change-email") && getMethod(event) === "POST";
      if (isChangeEmail && getDeploymentEmailReadiness().status !== "ready") {
        return new Response(
          JSON.stringify({ error: AUTH_EMAIL_CHANGE_UNAVAILABLE }),
          {
            status: 503,
            headers: { "content-type": "application/json" },
          },
        );
      }
      if (
        isSendVerificationEmail &&
        getDeploymentEmailReadiness().status !== "ready"
      ) {
        return new Response(
          JSON.stringify({ error: AUTH_EMAIL_VERIFICATION_UNAVAILABLE }),
          {
            status: 503,
            headers: { "content-type": "application/json" },
          },
        );
      }
      const isEmailSignup =
        reqPath.includes("/sign-up/email") && getMethod(event) === "POST";
      const isSignOut =
        reqPath.includes("sign-out") && getMethod(event) === "POST";
      if (isSignOut) optOutOfAuthDisabledSession(event);
      const authRequest = toWebRequest(event);
      let requestForAuth = authRequest;
      let emailAuthEmail: string | undefined;
      const signupCookieHeader = isEmailSignup
        ? authRequest.headers.get("cookie")
        : undefined;
      const signupAttribution = isEmailSignup
        ? signupAttributionContextFromCookieHeader(signupCookieHeader)
        : undefined;
      let magicLinkPreConsume: Record<string, unknown> | undefined;

      if (isMagicLinkVerification) {
        const verificationURL = new URL(authRequest.url);
        const values = Object.fromEntries(
          verificationURL.searchParams.entries(),
        );
        const requestDetails = magicLinkRequestDetails(
          event,
          values,
          verificationURL,
        );
        const token =
          typeof values.token === "string" ? values.token.trim() : "";
        magicLinkPreConsume = token
          ? await inspectMagicLinkVerification(
              auth as unknown as BetterAuthWithMagicLinkContext,
              token,
            )
          : undefined;
        logMagicLinkDebug(event, "verify-request", {
          source: "better-auth-catch-all",
          ...requestDetails,
          preConsume: magicLinkPreConsume,
        });
      }

      // Better Auth is also reachable directly, outside the legacy login
      // wrapper. Check its password endpoints before handing the request to
      // Better Auth so an org policy cannot be bypassed through the raw API.
      if (
        reqPath.includes("/sign-in/email") ||
        reqPath.includes("/sign-up/email") ||
        isMagicLinkRequest
      ) {
        const body = (await authRequest
          .clone()
          .json()
          .catch(() => undefined)) as { email?: unknown } | undefined;
        const email = typeof body?.email === "string" ? body.email : "";
        if (reqPath.includes("/sign-in/email")) {
          emailAuthEmail = normalizeAuthEmail(email) ?? undefined;
        }
        const requiredProvider = email
          ? await requiredAuthProviderForEmail(email)
          : null;
        if (requiredProvider) {
          return new Response(
            JSON.stringify({
              error: authProviderRequiredMessage(requiredProvider),
            }),
            {
              status: 403,
              headers: { "content-type": "application/json" },
            },
          );
        }
      }

      let resetToken: string | undefined;
      let resetUserId: string | undefined;
      if (isResetPassword) {
        try {
          const cloned = authRequest.clone();
          const body = (await cloned.json().catch(() => undefined)) as
            | { token?: string }
            | undefined;
          resetToken = body?.token;
        } catch {
          // ignore — Better Auth will handle validation
        }
        if (resetToken) {
          try {
            const { getDbExec } = await import("../db/client.js");
            const db = getDbExec();
            const rows = await db.execute({
              sql: "SELECT value FROM verification WHERE identifier = ?",
              args: [`reset-password:${resetToken}`],
            });
            resetUserId = rows.rows[0]?.value as string | undefined;
          } catch {
            // Best-effort — if we can't read the verification row we just
            // skip auto-verify; the user can verify normally.
          }
        }
      }

      if (
        isSendVerificationEmail ||
        isMagicLinkRequest ||
        reqPath.includes("/sign-up/email") ||
        reqPath.includes("/sign-in/email")
      ) {
        try {
          const body = (await authRequest
            .clone()
            .json()
            .catch(() => undefined)) as Record<string, unknown> | undefined;
          if (body) {
            const callbackKeys = isMagicLinkRequest
              ? ["callbackURL", "newUserCallbackURL", "errorCallbackURL"]
              : ["callbackURL"];
            const sanitizedBody = { ...body };
            let changed = false;
            for (const key of callbackKeys) {
              if (typeof body[key] !== "string") continue;
              const callbackURL = betterAuthCallbackURL(body[key], true, event);
              if (callbackURL !== body[key]) {
                sanitizedBody[key] = callbackURL;
                changed = true;
              }
            }
            if (changed) {
              const headers = new Headers(authRequest.headers);
              headers.delete("content-length");
              headers.set("content-type", "application/json");
              requestForAuth = new Request(authRequest.url, {
                method: authRequest.method,
                headers,
                body: JSON.stringify(sanitizedBody),
                duplex: "half",
              } as RequestInit & { duplex: "half" });
            }
          }
        } catch {
          // Let Better Auth handle malformed bodies and return its normal
          // validation error.
        }
      }

      requestForAuth = requestWithSignupAttribution(
        requestForAuth,
        signupAttribution,
      );

      let response: Response;
      try {
        response = await (isEmailSignup
          ? withSignupAttributionContext(signupCookieHeader, () =>
              auth.handler(requestForAuth),
            )
          : auth.handler(requestForAuth));
      } catch (error) {
        if (isMagicLinkVerification) {
          logMagicLinkDebug(event, "verify-exception", {
            source: "better-auth-catch-all",
            errorType:
              error instanceof Error ? error.constructor.name : "unknown",
            preConsume: magicLinkPreConsume,
          });
        }
        throw error;
      }
      const isResponse =
        response != null &&
        typeof (response as any).status === "number" &&
        typeof (response as any).headers?.get === "function";
      if (isResponse) {
        upgradeBetterAuthSetCookies(event, (response as Response).headers);
      }

      if (
        isSignOut &&
        isResponse &&
        (response as Response).status >= 200 &&
        (response as Response).status < 400
      ) {
        const stagedHeaders = event.res?.headers;
        const stagedCookieCount = stagedHeaders
          ? getSetCookieHeaders(stagedHeaders).length
          : 0;
        clearFrameworkSessionHintCookies(event);
        clearIdentityGoogleAuthCookie(event);
        if (stagedHeaders) {
          for (const cookie of getSetCookieHeaders(stagedHeaders).slice(
            stagedCookieCount,
          )) {
            (response as Response).headers.append("set-cookie", cookie);
          }
        }
      }

      if (
        isResponse &&
        (response as Response).status >= 200 &&
        (response as Response).status < 400 &&
        extractSessionTokenFromSetCookies(response as Response)
      ) {
        const stagedHeaders = event.res?.headers;
        const stagedCookieCount = stagedHeaders
          ? getSetCookieHeaders(stagedHeaders).length
          : 0;
        setFrameworkSessionHintCookie(event);
        if (stagedHeaders) {
          for (const cookie of getSetCookieHeaders(stagedHeaders).slice(
            stagedCookieCount,
          )) {
            (response as Response).headers.append("set-cookie", cookie);
          }
        }
      }

      if (
        emailAuthEmail &&
        isResponse &&
        (response as Response).status >= 200 &&
        (response as Response).status < 400 &&
        extractSessionTokenFromAuthResponse(response as Response)
      ) {
        clearIdentityGoogleAuthCookie(event);
        response = mergeStagedCookies(event, response as Response);
      }

      if (isMagicLinkVerification && isResponse) {
        logMagicLinkVerificationResponse(
          event,
          "better-auth-catch-all",
          response,
          magicLinkPreConsume,
        );
        if (
          (response as Response).status >= 200 &&
          (response as Response).status < 400 &&
          extractSessionTokenFromAuthResponse(response as Response)
        ) {
          await ensureEmailVerifiedForRedirect(
            authRequest,
            response as Response,
          );
          await persistMagicLinkLegacySession(event, response as Response);
          response = mergeStagedCookies(event, response as Response);
        }
      }

      // A rotated BETTER_AUTH_SECRET leaves the persisted JWKS key
      // undecryptable, and Better Auth turns that into a 500 on any endpoint
      // that signs a JWT (e.g. /token). The session response does not mint an
      // optional JWT header, so it cannot turn a valid cookie session into a
      // 500 when a key is stale. This backstop covers the endpoints that sign
      // directly. healUndecryptableJwks verifies the key against the live
      // secret before expiring anything, so a coincidental 500 is a no-op
      // here. Magic-link verify is excluded: its one-time token is already
      // consumed, so a replay can only produce a worse redirect.
      if (
        isResponse &&
        (response as Response).status >= 500 &&
        !isMagicLinkVerification &&
        getMethod(event) === "GET" &&
        (await healUndecryptableJwks())
      ) {
        response = await auth.handler(
          new Request(requestForAuth.url, {
            method: "GET",
            headers: requestForAuth.headers,
          }),
        );
        upgradeBetterAuthSetCookies(event, response.headers);
      }

      if (isResponse && (response as Response).status >= 400) {
        response = await sanitizeBetterAuthErrorResponse(
          response as Response,
          betterAuthErrorFallback(reqPath),
          { path: reqPath, method: getMethod(event), event },
        );
        if (isMagicLinkVerification) {
          response = await inviteOnlyMagicLinkResponse(
            event,
            new URL(authRequest.url),
            response as Response,
          );
        }
      }

      // After email verification, add ?verified=1 to the redirect so the
      // login page can show "Email verified!". MUTATE the response in
      // place — `new Response(null, { headers: new Headers(response.headers) })`
      // collapses multiple Set-Cookie headers into one comma-joined value,
      // which browsers reject. With `autoSignInAfterVerification: true`
      // Better Auth emits 2–3 Set-Cookie headers (session token + cookie
      // cache + dontRememberToken); losing them strands the user on the
      // login page even though verification succeeded.
      if (
        reqPath.includes("verify-email") &&
        isResponse &&
        (response as Response).status >= 300 &&
        (response as Response).status < 400
      ) {
        const loc = response.headers.get("location");
        if (loc && verifyEmailRedirectHasError(loc, authRequest.url)) {
          response.headers.set(
            "location",
            sanitizeVerificationErrorRedirect(loc, authRequest.url),
          );
        } else if (loc && !/[?&]verified=/.test(loc)) {
          await ensureEmailVerifiedForRedirect(
            authRequest,
            response as Response,
          );
          response.headers.set("location", appendVerifiedParamToLocation(loc));
        }
      }

      if (
        isResetPassword &&
        resetUserId &&
        isResponse &&
        (response as Response).status >= 200 &&
        (response as Response).status < 300
      ) {
        try {
          const { getDbExec } = await import("../db/client.js");
          const db = getDbExec();
          await db.execute({
            sql: 'UPDATE "user" SET email_verified = TRUE WHERE id = ? AND (email_verified = FALSE OR email_verified IS NULL)',
            args: [resetUserId],
          });

          const newSessionToken = extractSessionTokenFromSetCookies(
            response as Response,
          );

          if (newSessionToken) {
            await db.execute({
              sql: 'DELETE FROM "session" WHERE user_id = ? AND token <> ?',
              args: [resetUserId, newSessionToken],
            });
          } else {
            await db.execute({
              sql: 'DELETE FROM "session" WHERE user_id = ?',
              args: [resetUserId],
            });
          }

          try {
            const { rows } = await db.execute({
              sql: 'SELECT email FROM "user" WHERE id = ?',
              args: [resetUserId],
            });
            const userEmail = (rows[0]?.email ?? rows[0]?.[0]) as
              | string
              | undefined;
            if (userEmail) {
              if (newSessionToken) {
                await db.execute({
                  sql: "DELETE FROM sessions WHERE email = ? AND token <> ?",
                  args: [userEmail, newSessionToken],
                });
              } else {
                await db.execute({
                  sql: "DELETE FROM sessions WHERE email = ?",
                  args: [userEmail],
                });
              }
            }
          } catch {
            // Best-effort — don't block the response
          }
        } catch {
          // Best-effort — don't block the response
        }
      }

      if (
        (reqPath.includes("/sign-up/email") ||
          reqPath.includes("/sign-in/email")) &&
        isResponse &&
        (response as Response).status >= 200 &&
        (response as Response).status < 300
      ) {
        setFirstRunOnboardingCookie(event);
      }

      return isResponse
        ? queryEchoSafeRedirect(event, response as Response)
        : response;
    }),
  );

  app.use(
    "/_agent-native/auth/login",
    defineEventHandler(async (event) => {
      if (getMethod(event) !== "POST") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }

      const body = await readBody(event);

      const rawEmail = typeof body?.email === "string" ? body.email : "";
      const email = normalizeAuthEmail(rawEmail);
      const password = body?.password;

      if (!rawEmail.trim() || !password) {
        setResponseStatus(event, 400);
        return { error: AUTH_CREDENTIALS_REQUIRED_MESSAGE };
      }
      if (!email) {
        setResponseStatus(event, 400);
        return { error: VALID_AUTH_EMAIL_MESSAGE };
      }

      const requiredProvider = await requiredAuthProviderForEmail(email);
      if (requiredProvider) {
        setResponseStatus(event, 403);
        return { error: authProviderRequiredMessage(requiredProvider) };
      }

      try {
        const result = await signInWithEmailPassword(
          event,
          auth,
          email,
          password,
        );
        if (result.twoFactorRedirect === true) return result;
        if (typeof result.token === "string" && result.token) {
          await completePasswordSignIn(event, result.token, email);
          return authLoginResponse(event, result.token, email);
        }
        setResponseStatus(event, 403);
        return { error: AUTH_EMAIL_NOT_VERIFIED_MESSAGE };
      } catch (e: any) {
        if (!isExpectedAuthFailure(e)) {
          captureAuthError(e, { route: "login", email });
        }
        const authError = publicAuthError(e, AUTH_LOGIN_FALLBACK);
        setResponseStatus(event, authError.statusCode ?? 401);
        return {
          error: authError.message,
          ...(authError.code ? { code: authError.code } : {}),
        };
      }
    }),
  );

  app.use(
    "/_agent-native/auth/magic-link/new-user",
    defineEventHandler(async (event) => {
      if (!isReadMethod(event)) {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }
      const query = getQuery(event);
      const rawReturn = Array.isArray(query.return)
        ? query.return[0]
        : query.return;
      const signupSession = await getSession(event);
      if (signupSession?.emailVerified)
        await recordBuilderSignupBinding(
          event,
          query.builder_signup_attempt,
          "magic-link",
          signupSession.email,
          signupSession,
        );
      setFirstRunOnboardingCookie(event);
      return queryEchoSafeRedirect(
        event,
        redirectWithStagedCookies(event, safeReturnPath(rawReturn), 302),
      );
    }),
  );

  app.use(
    "/_agent-native/auth/magic-link",
    defineEventHandler(async (event) => {
      if (
        getMethod(event) === "POST" &&
        getDeploymentEmailReadiness().status !== "ready"
      ) {
        setResponseStatus(event, 503);
        return { error: AUTH_MAGIC_LINK_UNAVAILABLE };
      }

      if (getMethod(event) === "GET") {
        const query = getQuery(event);
        if (typeof query.token === "string") {
          const verificationUrl = new URL(
            `${getAppBasePath()}${publicFrameworkPath("/_agent-native/auth/ba/magic-link/verify")}`,
            getOrigin(event),
          );
          for (const key of [
            "token",
            "callbackURL",
            "newUserCallbackURL",
            "errorCallbackURL",
          ]) {
            const value = query[key];
            if (typeof value === "string") {
              verificationUrl.searchParams.set(key, value);
            }
          }
          return redirectWithStagedCookies(event, verificationUrl.toString());
        }
      }

      if (getMethod(event) !== "POST") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }

      const body = await readBody(event);
      const rawEmail = typeof body?.email === "string" ? body.email : "";
      const email = normalizeAuthEmail(rawEmail);
      let callbackPath =
        typeof body?.callbackURL === "string"
          ? safeReturnPath(body.callbackURL)
          : "/";
      let desktopFlow: { flowId: string; verifier: string } | undefined;

      if (!email) {
        setResponseStatus(event, 400);
        return { error: VALID_AUTH_EMAIL_MESSAGE };
      }

      const requiredProvider = await requiredAuthProviderForEmail(email);
      if (requiredProvider) {
        setResponseStatus(event, 403);
        return { error: authProviderRequiredMessage(requiredProvider) };
      }

      try {
        if (isDesktopMagicLinkCallbackPath(callbackPath)) {
          desktopFlow = await issueDesktopMagicLinkFlow();
          callbackPath = withDesktopMagicLinkFlow(callbackPath, desktopFlow);
        }
        const callbackURL = betterAuthCallbackURL(callbackPath, true, event);
        const signupCookieHeader = getHeader(event, "cookie") ?? null;
        const performanceAllowed = requestAllowsConsentCategory(
          event,
          "performance",
        );
        const targetingAllowed = requestAllowsConsentCategory(
          event,
          "targeting",
        );
        const browserSignupContext =
          signupAttributionContextFromCookieHeader(signupCookieHeader);
        const signupContext = browserSignupContext
          ? {
              ...(performanceAllowed
                ? {
                    ...(browserSignupContext.anonymousId
                      ? { anonymousId: browserSignupContext.anonymousId }
                      : {}),
                    ...(browserSignupContext.sessionId
                      ? { sessionId: browserSignupContext.sessionId }
                      : {}),
                  }
                : {}),
              ...(targetingAllowed
                ? { attribution: browserSignupContext.attribution }
                : {}),
            }
          : undefined;
        const hasSignupContext =
          signupContext && Object.keys(signupContext).length > 0;
        const hasMcpSignupCookie =
          hasMcpSignupAttributionCookie(signupCookieHeader);
        const mcpSignupAttribution = hasMcpSignupCookie
          ? filterMcpSignupAttributionByConsent(
              readMcpSignupContextFromCookieHeader(
                signupCookieHeader,
                getAuthSecret(),
              ),
              signupCookieHeader,
              {
                performance: performanceAllowed,
                targeting: targetingAllowed,
              },
            )
          : undefined;
        const attributionToken =
          hasSignupContext || mcpSignupAttribution
            ? encodeMagicLinkSignupAttribution(
                {
                  ...(hasSignupContext ? signupContext : {}),
                  ...(mcpSignupAttribution ? { mcpSignupAttribution } : {}),
                },
                getAuthSecret(),
              )
            : undefined;
        const newUserCallbackUrl = new URL(
          `${getAppBasePath()}${publicFrameworkPath("/_agent-native/auth/magic-link/new-user")}?return=${encodeURIComponent(callbackPath)}`,
          getOrigin(event),
        );
        if (typeof body?.builderSignupAttemptId === "string")
          newUserCallbackUrl.searchParams.set(
            "builder_signup_attempt",
            body.builderSignupAttemptId,
          );
        if (attributionToken) {
          newUserCallbackUrl.searchParams.set(
            MAGIC_LINK_ATTRIBUTION_PARAM,
            attributionToken,
          );
        }
        await withMagicLinkBuilderSignupRecorder(
          event,
          body?.builderSignupAttemptId,
          email,
          () =>
            auth.api.signInMagicLink({
              body: {
                email,
                callbackURL: magicLinkCallbackURL(callbackURL),
                newUserCallbackURL: magicLinkCallbackURL(
                  betterAuthCallbackURL(
                    `${newUserCallbackUrl.pathname}${newUserCallbackUrl.search}`,
                    true,
                    event,
                  ),
                ),
              },
              headers: event.headers,
            }),
        );
        if (hasMcpSignupCookie) {
          deleteCookie(event, MCP_SIGNUP_ATTRIBUTION_COOKIE_NAME, {
            path: "/",
          });
        }
        return {
          ok: true,
          ...(desktopFlow ?? {}),
        };
      } catch (e: any) {
        if (e instanceof MagicLinkDeliveryError) {
          setResponseStatus(event, 503);
          return {
            error: AUTH_MAGIC_LINK_FALLBACK,
            code: "MAGIC_LINK_DELIVERY_FAILED",
          };
        }
        if (!isExpectedAuthFailure(e)) {
          captureAuthError(e, { route: "magic-link", email });
        }
        const authError = publicAuthError(e, AUTH_MAGIC_LINK_FALLBACK);
        const upstreamStatus = e?.statusCode;
        setResponseStatus(
          event,
          authError.statusCode ??
            (Number.isInteger(upstreamStatus) &&
            upstreamStatus >= 400 &&
            upstreamStatus <= 599
              ? upstreamStatus
              : 500),
        );
        return {
          error: authError.message,
          ...(authError.code ? { code: authError.code } : {}),
        };
      }
    }),
  );

  app.use(
    "/_agent-native/auth/register",
    defineEventHandler(async (event) => {
      if (getMethod(event) !== "POST") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }

      const body = await readBody(event);
      const rawEmail = typeof body?.email === "string" ? body.email : "";
      const email = normalizeAuthEmail(rawEmail);
      const password = body?.password;
      const callbackURL =
        typeof body?.callbackURL === "string"
          ? betterAuthCallbackURL(body.callbackURL, true, event)
          : betterAuthCallbackURL("/", true, event);

      if (!email) {
        setResponseStatus(event, 400);
        return { error: VALID_AUTH_EMAIL_MESSAGE };
      }
      if (!password || typeof password !== "string") {
        setResponseStatus(event, 400);
        return { error: AUTH_PASSWORD_REQUIRED_MESSAGE };
      }
      if (password.length < PASSWORD_MIN_LENGTH) {
        setResponseStatus(event, 400);
        return { error: PASSWORD_MIN_LENGTH_MESSAGE };
      }
      if (password.length > PASSWORD_MAX_LENGTH) {
        setResponseStatus(event, 400);
        return { error: PASSWORD_MAX_LENGTH_MESSAGE };
      }

      const requiredProvider = await requiredAuthProviderForEmail(email);
      if (requiredProvider) {
        setResponseStatus(event, 403);
        return { error: authProviderRequiredMessage(requiredProvider) };
      }

      try {
        await withSignupAttributionContext(
          getHeader(event, "cookie") ?? null,
          () =>
            auth.api.signUpEmail({
              body: {
                email,
                password,
                name: email.split("@")[0],
                callbackURL,
              },
              headers: headersWithSignupAttribution(
                event.headers,
                getHeader(event, "cookie") ?? null,
              ),
            }),
        );
        await recordBuilderSignupBinding(
          event,
          body?.builderSignupAttemptId,
          "password",
          email,
        );
        setFirstRunOnboardingCookie(event);
        return { ok: true };
      } catch (e: any) {
        if (!isExpectedAuthFailure(e)) {
          captureAuthError(e, { route: "signup", email });
        }
        const authError = publicAuthError(e, AUTH_SIGNUP_FALLBACK, event);
        setResponseStatus(event, authError.statusCode ?? 500);
        return {
          error: authError.message,
          ...(authError.code ? { code: authError.code } : {}),
        };
      }
    }),
  );

  app.use(
    "/_agent-native/auth/logout",
    defineEventHandler(async (event) => {
      return performLogout(event, () => auth);
    }),
  );

  app.use(
    "/_agent-native/auth/logout-all",
    defineEventHandler(async (event) => {
      if (getMethod(event) !== "POST") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }
      const session = await getSession(event);
      if (!session?.email) {
        setResponseStatus(event, 401);
        return { error: "Not authenticated" };
      }
      try {
        const identities = await getPresentedSessionIdentities(
          event,
          getPresentedSessionTokenCandidates(event),
          true,
        );
        const sessionEmail = normalizeAuthEmail(session.email);
        if (sessionEmail) identities.add(sessionEmail);
        await ensureSessionTable();
        await revokeEmbedSessionsForOwners([...identities], async (tx) => {
          const canRevokeBetterAuth = await betterAuthTablesAvailable(tx);
          for (const email of identities) {
            if (canRevokeBetterAuth) {
              const { rows } = await tx.execute({
                sql: 'SELECT id FROM "user" WHERE email = ?',
                args: [email],
              });
              const userId = (rows[0]?.id ?? rows[0]?.[0]) as
                | string
                | undefined;
              if (userId) {
                await tx.execute({
                  sql: 'DELETE FROM "session" WHERE user_id = ?',
                  args: [userId],
                });
              }
            }
            await tx.execute({
              sql: "DELETE FROM sessions WHERE email = ?",
              args: [email],
            });
          }
        });
        // The additional provider's own session ends with the rest.
        if (additionalClearSession) await additionalClearSession(event);
        clearFrameworkSessionCookies(event);
        clearFirstRunOnboardingCookie(event);
        optOutOfAuthDisabledSession(event);
        try {
          const result = await auth.api.signOut({
            headers: event.headers,
            returnHeaders: true,
          });
          forwardBetterAuthSetCookies(event, result);
        } catch {
          // Ignore — sessions are already gone in DB.
        }

        if (isElectronRequest(event)) await clearDesktopSso();
        return { ok: true };
      } catch (e: any) {
        setResponseStatus(event, 500);
        return { error: e?.message || "Failed to revoke sessions" };
      }
    }),
  );

  app.use("/_agent-native/auth/session", authSessionHandler);
  app.use("/_agent-native/auth/mobile-session", mobileSessionHandler);
  app.use(UI_RETURN_PATH, uiReturnHandler);

  app.use(
    "/_agent-native/auth/reset",
    defineEventHandler((event) => {
      if (!isReadMethod(event)) {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }
      const requestPath =
        (event as any).context?._mountedPathname ??
        event.node?.req?.url ??
        event.path ??
        "/";
      return new Response(
        getResetPasswordHtml(requestPath, options.renderResetPasswordPage),
        {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        },
      );
    }),
  );

  const loginHtmlConfig = getOnboardingLoginHtmlConfig(options, authLoginMode);
  _authGuardConfig = {
    ...loginHtmlConfig,
    publicPaths,
    publicPathsWithQueryToken: options.publicPathsWithQueryToken ?? [],
    publicCorsPaths: options.publicCorsPaths ?? [],
    workspaceAppAudience,
    workspaceAppPublicPaths: workspaceAppRouteAccess.publicPaths,
    workspaceAppProtectedPaths: workspaceAppRouteAccess.protectedPaths,
  };
  const guardFn = createAuthGuardFn(app);
  _authGuardFn = guardFn;
  app.use(defineEventHandler(guardFn));
}

function mountAuthFallbackRoutes(app: H3App): void {
  app.use("/_agent-native/auth/local-dev", createLocalDevAuthHandler());

  app.use(
    "/_agent-native/auth/login",
    defineEventHandler(async (event) => {
      if (getMethod(event) !== "POST") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }

      const body = await readBody(event);
      const rawEmail = typeof body?.email === "string" ? body.email : "";
      const email = normalizeAuthEmail(rawEmail);
      const password = body?.password;

      if (!rawEmail.trim() || !password) {
        setResponseStatus(event, 400);
        return { error: AUTH_CREDENTIALS_REQUIRED_MESSAGE };
      }
      if (!email) {
        setResponseStatus(event, 400);
        return { error: VALID_AUTH_EMAIL_MESSAGE };
      }

      try {
        // Inside the try: on a deploy without a database this policy read is
        // the first database access, and its refusal must reach
        // publicAuthError() to keep its code for the sign-in page.
        const requiredProvider = await requiredAuthProviderForEmail(email);
        if (requiredProvider) {
          setResponseStatus(event, 403);
          return { error: authProviderRequiredMessage(requiredProvider) };
        }

        const auth = await getBetterAuth();
        const result = await signInWithEmailPassword(
          event,
          auth,
          email,
          password,
        );
        if (result.twoFactorRedirect === true) return result;
        if (typeof result.token === "string" && result.token) {
          await completePasswordSignIn(event, result.token, email);
          return authLoginResponse(event, result.token, email);
        }
        setResponseStatus(event, 403);
        return { error: AUTH_EMAIL_NOT_VERIFIED_MESSAGE };
      } catch (e: any) {
        if (!isExpectedAuthFailure(e)) {
          captureAuthError(e, { route: "login", email });
        }
        const authError = publicAuthError(e, AUTH_LOGIN_FALLBACK);
        setResponseStatus(event, authError.statusCode ?? 401);
        return {
          error: authError.message,
          ...(authError.code ? { code: authError.code } : {}),
        };
      }
    }),
  );

  app.use(
    "/_agent-native/auth/register",
    defineEventHandler(async (event) => {
      if (getMethod(event) !== "POST") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed" };
      }

      const body = await readBody(event);
      const rawEmail = typeof body?.email === "string" ? body.email : "";
      const email = normalizeAuthEmail(rawEmail);
      const password = body?.password;

      if (!email) {
        setResponseStatus(event, 400);
        return { error: VALID_AUTH_EMAIL_MESSAGE };
      }
      if (!password || typeof password !== "string") {
        setResponseStatus(event, 400);
        return { error: AUTH_PASSWORD_REQUIRED_MESSAGE };
      }
      if (password.length < PASSWORD_MIN_LENGTH) {
        setResponseStatus(event, 400);
        return { error: PASSWORD_MIN_LENGTH_MESSAGE };
      }
      if (password.length > PASSWORD_MAX_LENGTH) {
        setResponseStatus(event, 400);
        return { error: PASSWORD_MAX_LENGTH_MESSAGE };
      }

      try {
        // Inside the try for the same reason as the login fallback above.
        const requiredProvider = await requiredAuthProviderForEmail(email);
        if (requiredProvider) {
          setResponseStatus(event, 403);
          return { error: authProviderRequiredMessage(requiredProvider) };
        }

        const auth = await getBetterAuth();
        await withSignupAttributionContext(
          getHeader(event, "cookie") ?? null,
          () =>
            auth.api.signUpEmail({
              body: { email, password, name: email.split("@")[0] },
              headers: headersWithSignupAttribution(
                event.headers,
                getHeader(event, "cookie") ?? null,
              ),
            }),
        );
        await recordBuilderSignupBinding(
          event,
          body?.builderSignupAttemptId,
          "password",
          email,
        );
        setFirstRunOnboardingCookie(event);
        return { ok: true };
      } catch (e: any) {
        if (!isExpectedAuthFailure(e)) {
          captureAuthError(e, { route: "signup", email });
        }
        const authError = publicAuthError(e, AUTH_SIGNUP_FALLBACK, event);
        setResponseStatus(event, authError.statusCode ?? 500);
        return {
          error: authError.message,
          ...(authError.code ? { code: authError.code } : {}),
        };
      }
    }),
  );

  app.use(
    "/_agent-native/auth/logout",
    defineEventHandler(async (event) => {
      return performLogout(event, () => getBetterAuth());
    }),
  );

  app.use("/_agent-native/auth/session", authSessionHandler);
  app.use("/_agent-native/auth/mobile-session", mobileSessionHandler);
  app.use(UI_RETURN_PATH, uiReturnHandler);
}

export async function autoMountAuth(
  app: H3App,
  options: AuthOptions = {},
): Promise<boolean> {
  if (_authGuardFn && _mountedApp === app) {
    if (options.mountGoogleOAuthRoutes === false) {
      setGenericGoogleOAuthRoutesEnabled(app, false);
    }
    if (options.getSession) {
      customGetSession = options.getSession;
      customGetBrowserSession = options.getBrowserSession ?? null;
      trustCustomEmailVerification =
        options.trustCustomEmailVerification === true;
    }
    if (options.getAdditionalSession) {
      additionalGetSession = options.getAdditionalSession;
      additionalGetBrowserSession = options.getAdditionalBrowserSession ?? null;
      additionalClearSession = options.clearAdditionalSession ?? null;
      trustCustomEmailVerification =
        options.trustCustomEmailVerification === true;
    }
    if (_authGuardConfig) {
      if (
        options.googleOnly ||
        options.loginHtml ||
        options.marketing !== undefined ||
        options.renderSignInPage
      ) {
        const loginHtmlConfig = getOnboardingLoginHtmlConfig(
          options,
          _authGuardConfig.authMode,
        );
        _authGuardConfig.getLoginHtml = loginHtmlConfig.getLoginHtml;
      }
      if (options.rootAuth !== undefined) {
        _authGuardConfig.rootAuth = options.rootAuth;
      } else if (options.loginHtml || options.marketing !== undefined) {
        _authGuardConfig.rootAuth = true;
      }
      if (options.publicPaths) {
        _authGuardConfig.publicPaths = [
          ...(_authGuardConfig.publicPaths ?? []),
          ...options.publicPaths,
        ];
      }
      if (options.publicPathsWithQueryToken) {
        _authGuardConfig.publicPathsWithQueryToken = [
          ..._authGuardConfig.publicPathsWithQueryToken,
          ...options.publicPathsWithQueryToken,
        ];
      }
      if (options.publicCorsPaths) {
        _authGuardConfig.publicCorsPaths = [
          ...new Set([
            ...(_authGuardConfig.publicCorsPaths ?? []),
            ...options.publicCorsPaths,
          ]),
        ];
      }
      if (options.workspaceAppAudience) {
        _authGuardConfig.workspaceAppAudience =
          resolveWorkspaceAppAudience(options);
      }
      if (options.workspaceAppPublicPaths) {
        _authGuardConfig.workspaceAppPublicPaths =
          options.workspaceAppPublicPaths;
      }
      if (options.workspaceAppProtectedPaths) {
        _authGuardConfig.workspaceAppProtectedPaths =
          options.workspaceAppProtectedPaths;
      }
    }
    return true;
  }

  _authGuardFn = null;
  _authGuardConfig = null;
  _mountedApp = app;

  if (!app) {
    if (isDevEnvironment()) {
      customGetSession = null;
      customGetBrowserSession = null;
      additionalGetSession = null;
      additionalGetBrowserSession = null;
      additionalClearSession = null;
      trustCustomEmailVerification = false;
      return false;
    }
    throw new Error(
      "autoMountAuth: H3 app is required. In Nitro plugins, pass nitroApp.h3App.",
    );
  }

  customGetSession = null;
  customGetBrowserSession = null;
  additionalGetSession = null;
  additionalGetBrowserSession = null;
  additionalClearSession = null;
  trustCustomEmailVerification = false;
  sessionMaxAge = options.maxAge ?? DEFAULT_MAX_AGE;
  const publicPaths = resolveAuthPublicPaths(options.publicPaths);
  const workspaceAppAudience = resolveWorkspaceAppAudience(options);
  const workspaceAppRouteAccess = resolveWorkspaceAppRouteAccess(options);

  app.use(
    "",
    defineEventHandler((event) => {
      if (getAuthGuardPath(event) === null) {
        return new Response(null, { status: 400 });
      }
    }),
  );
  mountAuthCorsMiddleware(app);
  app.use(FIRST_TOUCH_SERVER_PATH, createFirstTouchHandler());
  app.use(CONSENT_REGION_PATH, createConsentRegionHandler());
  app.use(CONSENT_PATH, createConsentHandler());

  if (options.getSession) {
    customGetSession = options.getSession;
    customGetBrowserSession = options.getBrowserSession ?? null;
    trustCustomEmailVerification =
      options.trustCustomEmailVerification === true;
  } else if (options.getAdditionalSession) {
    additionalGetSession = options.getAdditionalSession;
    additionalGetBrowserSession = options.getAdditionalBrowserSession ?? null;
    additionalClearSession = options.clearAdditionalSession ?? null;
    trustCustomEmailVerification =
      options.trustCustomEmailVerification === true;
  }

  if (customGetSession) {
    app.use("/_agent-native/auth/session", authSessionHandler);
    app.use("/_agent-native/auth/mobile-session", mobileSessionHandler);
    app.use(UI_RETURN_PATH, uiReturnHandler);
    app.use(
      "/_agent-native/auth/login",
      defineEventHandler((event) => {
        setResponseStatus(event, 501);
        return { error: CUSTOM_AUTH_LOGIN_UNSUPPORTED_MESSAGE };
      }),
    );
    app.use(
      "/_agent-native/auth/logout",
      defineEventHandler(async (event) => {
        return performLogout(event, () => null);
      }),
    );

    const { loginHtml } = options;
    _authGuardConfig = {
      getLoginHtml: loginHtml
        ? () => loginHtml
        : () => getCustomAuthRequiredHtml(),
      rootAuth: options.rootAuth ?? Boolean(options.loginHtml),
      publicPaths,
      publicPathsWithQueryToken: options.publicPathsWithQueryToken ?? [],
      publicCorsPaths: options.publicCorsPaths ?? [],
      workspaceAppAudience,
      workspaceAppPublicPaths: workspaceAppRouteAccess.publicPaths,
      workspaceAppProtectedPaths: workspaceAppRouteAccess.protectedPaths,
    };
    const guardFn = createAuthGuardFn(app);
    _authGuardFn = guardFn;
    app.use(defineEventHandler(guardFn));

    if (process.env.DEBUG)
      console.log("[agent-native] Auth enabled — custom getSession provider.");
    return true;
  }

  try {
    await mountBetterAuthRoutes(app, options);
    if (process.env.DEBUG)
      console.log(
        "[agent-native] Auth enabled — Better Auth (accounts + organizations).",
      );
  } catch (err) {
    console.error("[agent-native] Failed to initialize Better Auth:", err);
    mountAuthFallbackRoutes(app);
    // CRITICAL: Even if Better Auth fails, register the auth guard so
    // unauthenticated users can't access the app. They'll see the login
    // page but won't be able to sign in until the DB is available.
    const loginHtmlConfig = getOnboardingLoginHtmlConfig(options);
    _authGuardConfig = {
      ...loginHtmlConfig,
      publicPaths,
      publicPathsWithQueryToken: options.publicPathsWithQueryToken ?? [],
      publicCorsPaths: options.publicCorsPaths ?? [],
      workspaceAppAudience,
      workspaceAppPublicPaths: workspaceAppRouteAccess.publicPaths,
      workspaceAppProtectedPaths: workspaceAppRouteAccess.protectedPaths,
    };
    const guardFn = createAuthGuardFn(app);
    _authGuardFn = guardFn;
    app.use(defineEventHandler(guardFn));
    console.log(
      "[agent-native] Auth guard registered despite init failure — app is locked.",
    );
  }
  return true;
}

// ---------------------------------------------------------------------------
// Deprecated — kept for backward compat
// ---------------------------------------------------------------------------

/**
 * @deprecated Use `autoMountAuth(app, options?)` instead.
 */
export function mountAuthMiddleware(app: H3App, accessToken: string): void {
  void app;
  void accessToken;
  throw new Error(
    "mountAuthMiddleware(accessToken) has been removed. Use createAuthPlugin() or autoMountAuth() with Better Auth, or a custom getSession provider.",
  );
}
