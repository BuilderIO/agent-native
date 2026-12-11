import {
  captureAttribution,
  getAnalyticsAnonymousId,
  getAnalyticsSessionId,
} from "@agent-native/core/client/analytics";
import { postAnalyticsBeacon } from "@agent-native/core/client/analytics-beacon";
import { frameworkRoutePrefix } from "@agent-native/core/client/api-path";
import {
  identityBootstrapCallbackHref,
  isAgentNativeDesktop,
  isBuilderDesktop,
  normalizeOAuthReturnPath,
  shouldRetryAuthSessionProbe,
} from "@agent-native/core/client/auth/auth-page-helpers";
import {
  acceptBuilderSignupAssignment,
  getBuilderSignupAssignment,
  type BuilderSignupAssignment,
} from "@agent-native/core/client/auth/builder-signup";
import { whenConsentDecided } from "@agent-native/core/client/consent";
import { startMobileGoogleAuth } from "@agent-native/core/client/mobile-auth";
import { openOAuthPopup } from "@agent-native/core/client/oauth-popup";
import { navigateForSession } from "@agent-native/core/client/use-session";
import { consentBannerMessagesForLocale } from "@agent-native/core/localization/privacy-choice-messages";
import { normalizeLocaleCode } from "@agent-native/core/localization/shared";
import { canonicalTrackingEvent } from "@agent-native/core/shared/analytics-events";
import { getAppStatus } from "@agent-native/core/shared/app-status";
import { AUTH_SIGNUP_INVITE_ONLY_CODE } from "@agent-native/core/shared/auth-copy";
import type {
  AuthLocaleOption,
  AuthPageProps,
  AuthView,
} from "@agent-native/core/shared/auth-page-types";
import { resolveLaneEndpoint } from "@agent-native/core/shared/environment-lanes";
import { toPublicFrameworkPath } from "@agent-native/core/shared/framework-route-prefix";
import { isTestIdentityEmail } from "@agent-native/core/shared/qa-test-email";
import { DEPLOY_SETTINGS_REQUIRED_CODE } from "@agent-native/core/shared/runtime-config";
import {
  decodeContinuation,
  isVerificationLinkInvalid,
  signInJourney,
  type SignInJourney,
} from "@agent-native/core/shared/sign-in-journey";
import { isSyntheticTrafficValue } from "@agent-native/core/shared/test-traffic";
import {
  AuthForm,
  PreHydrationFieldset,
} from "@agent-native/toolkit/onboarding";
import * as React from "react";

import { Button } from "../../ui/base-ui/button.js";
import { GridBackdrop } from "../../ui/base-ui/grid-backdrop.js";
import { LoadingScreen } from "../../ui/base-ui/loading-screen.js";
import {
  SignInForm,
  SignInFormDivider,
  SignInFormField,
  SignInFormProvider,
} from "../../ui/base-ui/sign-in-form.js";
import { AgentNativeIcon } from "../shared/AgentNativeIcon.js";
import { ConsentBannerPanel } from "../shared/ConsentBanner.js";

export type {
  AuthLegalNotice,
  AuthLocaleOption,
  AuthMarketingProps,
  AuthPageProps,
  AuthView,
} from "@agent-native/core/shared/auth-page-types";
export {
  isAgentNativeDesktop,
  isBuilderDesktop,
  isElectron,
  normalizeOAuthReturnPath,
  shouldRetryAuthSessionProbe,
} from "@agent-native/core/client/auth/auth-page-helpers";

type Notice = { kind: "error" | "success"; text: string } | null;
type AuthRequestResult = {
  response: Response;
  data: Record<string, unknown>;
  readable: boolean;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TAB_STORAGE_KEY = "an.onboarding.tab";
const PENDING_SIGNUP_EMAIL_STORAGE_KEY = "an.onboarding.pendingSignupEmail";
const GOOGLE_AUTH_URL_PATH = "/_agent-native/google/auth-url";
const BUILDER_DESKTOP_RETURN_ORIGIN = "http://127.0.0.1:8080";
// Re-enable the sign-in button this long after an OAuth exchange starts even
// if the popup handle never reports closed and a session probe hangs.
const OAUTH_EXCHANGE_BUSY_BOUND_MS = 30_000;
const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

export { isVerificationLinkInvalid };

export function hasInvalidVerificationLinkInSearch(search: string): boolean {
  const params = new URLSearchParams(search);
  if (isVerificationLinkInvalid(params.get("error"))) return true;

  const continuation = decodeContinuation(params.get("c"));
  return continuation
    ? isVerificationLinkInvalid(
        new URL(continuation, "https://agent-native.invalid").searchParams.get(
          "error",
        ),
      )
    : false;
}

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(normalizeEmail(value));
}

function copyText(
  locales: Record<string, Record<string, string>>,
  defaultLocale: string,
  locale: string,
  key: string,
): string {
  return locales[locale]?.[key] ?? locales[defaultLocale]?.[key] ?? key;
}

function resolveLocale(
  value: string | undefined,
  localeOptions: AuthLocaleOption[],
  defaultLocale: string,
): string {
  if (!value || value === "system") return defaultLocale;
  return (
    normalizeLocaleCode(
      value,
      localeOptions.map((option) => option.value),
    ) ?? defaultLocale
  );
}

function resolveSystemLocale(
  localeOptions: AuthLocaleOption[],
  defaultLocale: string,
): string {
  if (typeof navigator === "undefined") return defaultLocale;
  const candidates = navigator.languages?.length
    ? navigator.languages
    : [navigator.language];
  for (const candidate of candidates) {
    const locale = resolveLocale(candidate, localeOptions, defaultLocale);
    if (locale !== defaultLocale || candidate?.startsWith(defaultLocale)) {
      return locale;
    }
  }
  return defaultLocale;
}

function inferWorkspaceBasePath(pathname: string): string {
  const firstSegment = pathname.split("/").find(Boolean);
  if (
    !firstSegment ||
    ["_agent-native", "api", "sign-in", "login", "signup"].includes(
      firstSegment,
    )
  ) {
    return "";
  }
  return `/${firstSegment}`;
}

export function resolveAuthPageBasePath(
  appBasePath: string,
  workspaceRuntime: boolean,
  pathname: string,
): string {
  if (appBasePath || !workspaceRuntime) return appBasePath;
  return inferWorkspaceBasePath(pathname);
}

function readStorage(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    // coercion-ok: localStorage is optional; an empty value means no saved state.
    return "";
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // coercion-ok: browser storage is optional and auth has in-memory fallbacks.
  }
}

function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // coercion-ok: browser storage is optional.
  }
}

function authErrorText(
  data: Record<string, unknown>,
  fallback: string,
  inviteOnlyMessage = fallback,
): string {
  if (
    data.code === AUTH_SIGNUP_INVITE_ONLY_CODE ||
    data.error === AUTH_SIGNUP_INVITE_ONLY_CODE
  ) {
    return inviteOnlyMessage;
  }
  const candidate = data.error ?? data.message;
  if (typeof candidate !== "string" || !candidate.trim()) return fallback;
  const message = candidate.trim();
  if (
    /failed query|\bselect\b.*\bfrom\b|\binsert\b.*\binto\b|\bupdate\b.*\bset\b|\bdelete\b.*\bfrom\b|\bsql\b|database|relation .* does not exist|column .* does not exist|syntax error|constraint|connection refused|econn|timeout/i.test(
      message,
    )
  ) {
    return fallback;
  }
  return message;
}

export function isConfirmedAnonymousAuthSession(
  response: Pick<Response, "ok" | "status">,
  data: Record<string, unknown>,
  readable: boolean,
): boolean {
  return (
    response.ok &&
    response.status === 200 &&
    readable &&
    data.error === "Not authenticated"
  );
}

export function isAuthenticatedAuthSession(
  response: Pick<Response, "ok">,
  data: Record<string, unknown>,
): boolean {
  return response.ok && typeof data.email === "string" && !data.error;
}

async function requestJson(
  url: string,
  init: RequestInit = {},
): Promise<AuthRequestResult> {
  const headers = new Headers(init.headers);
  if (typeof window !== "undefined") {
    const requestUrl = new URL(url, window.location.href);
    const sessionId = getAnalyticsSessionId();
    if (
      requestUrl.origin === window.location.origin &&
      sessionId &&
      /^[!-~]{1,127}$/.test(sessionId)
    ) {
      headers.set("X-Agent-Native-Session-Id", sessionId);
    }
  }
  const response = await fetch(url, {
    credentials: "include",
    ...init,
    headers,
  });
  let data: Record<string, unknown> = {};
  let readable = false;
  try {
    const parsed: unknown = await response.json();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      data = parsed as Record<string, unknown>;
      readable = true;
    }
  } catch {
    // coercion-ok: a non-JSON response still has a status the caller can inspect.
  }
  return { response, data, readable };
}

let builderSignupTelemetry: Record<string, unknown> = {};

function trackAuth(
  app: string,
  name: string,
  properties: Record<string, unknown> = {},
  email?: string,
): void {
  if (email && (!isValidEmail(email) || isTestIdentityEmail(email))) return;
  if (
    isSyntheticTrafficValue(
      (
        window as Window & {
          __AGENT_NATIVE_SYNTHETIC_TRAFFIC__?: unknown;
        }
      ).__AGENT_NATIVE_SYNTHETIC_TRAFFIC__,
    )
  ) {
    return;
  }
  try {
    const config = (
      window as Window & {
        __AGENT_NATIVE_CONFIG__?: {
          agentNativeAnalyticsPublicKey?: string;
          agentNativeAnalyticsEndpoint?: string;
        };
      }
    ).__AGENT_NATIVE_CONFIG__;
    if (!config?.agentNativeAnalyticsPublicKey) return;
    const sessionId = getAnalyticsSessionId();
    const timestamp = new Date().toISOString();
    const endpoint = resolveLaneEndpoint(
      config.agentNativeAnalyticsEndpoint ??
        "https://analytics.agent-native.com/track",
      window.location.hostname,
    );
    const legacyProperties = {
      app,
      hostname: window.location.hostname,
      ...builderSignupTelemetry,
      ...properties,
    };
    const events: Array<{
      name: string;
      properties: Record<string, unknown>;
    }> = [{ name, properties: legacyProperties }];
    const canonical = canonicalTrackingEvent(name, legacyProperties);
    if (canonical) events.push(canonical);
    const publicKey = config.agentNativeAnalyticsPublicKey;
    // The visitor id waits for analytics consent, as in the app bundle.
    whenConsentDecided((decided) => {
      const anonymousId = decided ? getAnalyticsAnonymousId() : undefined;
      for (const event of events) {
        const body = JSON.stringify({
          publicKey,
          event: event.name,
          properties: anonymousId
            ? event.properties
            : {
                ...event.properties,
                analytics_consent: decided ? "withheld" : "unknown",
              },
          anonymousId,
          sessionId,
          timestamp,
        });
        postAnalyticsBeacon(endpoint, body);
      }
    });
  } catch {
    // coercion-ok: analytics is best effort and cannot block authentication.
  }
}

function isLoopbackHostname(): boolean {
  if (typeof window === "undefined") return false;
  const hostname = window.location.hostname.toLowerCase();
  return (
    hostname === "localhost" ||
    hostname === "::1" ||
    hostname === "127.0.0.1" ||
    hostname.startsWith("127.")
  );
}

function isBuilderPreviewHostname(): boolean {
  if (typeof window === "undefined") return false;
  const hostname = window.location.hostname.toLowerCase();
  return (
    hostname.endsWith(".builderio.xyz") ||
    hostname.endsWith(".builderio.dev") ||
    hostname.endsWith(".builder.codes") ||
    hostname.endsWith(".builder.my")
  );
}

function isBuilderPreview(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (
      params.has("builder.preview") ||
      params.has("builder.frameEditing") ||
      params.has("__builder_editing__")
    ) {
      window.sessionStorage.setItem("__an_builder_preview_seen", "1");
      return true;
    }
    if (window.sessionStorage.getItem("__an_builder_preview_seen") === "1") {
      return true;
    }
  } catch {
    // coercion-ok: preview storage is optional; referrer detection remains available.
  }
  const referrer = document.referrer;
  return /builder\.io|builder\.my|builderio\.xyz|builderio\.dev|builder\.codes/i.test(
    referrer,
  );
}

export function shouldAutoFederateIdentitySso(input: {
  identitySsoAuto: boolean;
  publicOAuthOrigin: string;
  currentOrigin: string;
}): boolean {
  if (!input.identitySsoAuto || !input.publicOAuthOrigin) return false;
  try {
    return (
      new URL(input.publicOAuthOrigin).origin ===
      new URL(input.currentOrigin).origin
    );
  } catch {
    // coercion-ok: malformed optional origin metadata fails closed for auto SSO.
    return false;
  }
}

function isInFrame(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    // coercion-ok: cross-origin frame inspection can be denied; assume embedded.
    return true;
  }
}

function configuredOAuthOrigin(
  value: string,
  currentOrigin = typeof window === "undefined" ? "" : window.location.origin,
): string {
  if (!value) return "";
  try {
    const origin = new URL(value).origin;
    return origin !== currentOrigin ? origin : "";
  } catch {
    // coercion-ok: malformed optional OAuth configuration uses same-origin behavior.
    return "";
  }
}

function builderPreviewReturnOrigin(): string {
  if (typeof window === "undefined") return "";
  const candidates = [window.location.href, document.referrer];
  try {
    if (window.location.ancestorOrigins) {
      for (const origin of window.location.ancestorOrigins)
        candidates.push(origin);
    }
  } catch {
    // coercion-ok: ancestor frame metadata is optional and may be inaccessible.
  }
  for (const candidate of candidates) {
    try {
      const url = new URL(candidate);
      const hostname = url.hostname.toLowerCase();
      const isBuilderHost =
        hostname === "builderio.xyz" ||
        hostname.endsWith(".builderio.xyz") ||
        hostname === "builderio.dev" ||
        hostname.endsWith(".builderio.dev") ||
        hostname === "builder.codes" ||
        hostname.endsWith(".builder.codes") ||
        hostname === "builder.my" ||
        hostname.endsWith(".builder.my");
      if (url.protocol === "https:" && isBuilderHost) return url.origin;
    } catch {
      // coercion-ok: malformed frame metadata is ignored.
    }
  }
  return "";
}

function isLoopbackOrigin(origin: string): boolean {
  try {
    const hostname = new URL(origin).hostname.toLowerCase();
    return (
      hostname === "localhost" ||
      hostname === "[::1]" ||
      /^127(?:\.\d{1,3}){3}$/.test(hostname)
    );
  } catch {
    // coercion-ok: an unreadable origin is treated as hosted.
    return false;
  }
}

export function resolveOAuthReturnOrigin(input: {
  previewOrigin: string;
  workspaceGatewayReturnOrigin: string;
  userAgent: string;
  currentOrigin?: string;
}): string {
  const currentOrigin =
    input.currentOrigin ??
    (typeof window === "undefined" ? "" : window.location.origin);
  const desktopGatewayReturn =
    (isAgentNativeDesktop(input.userAgent) ||
      isBuilderDesktop(input.userAgent)) &&
    isLoopbackOrigin(currentOrigin);
  return (
    input.previewOrigin ||
    input.workspaceGatewayReturnOrigin ||
    (desktopGatewayReturn ? BUILDER_DESKTOP_RETURN_ORIGIN : "")
  );
}

export function oauthReturnTarget(
  target: string,
  workspaceGatewayReturnOrigin: string,
  userAgent = typeof navigator === "undefined" ? "" : navigator.userAgent,
  currentOrigin = typeof window === "undefined" ? "" : window.location.origin,
): string {
  const path = normalizeOAuthReturnPath(target);
  const origin = resolveOAuthReturnOrigin({
    previewOrigin: builderPreviewReturnOrigin(),
    workspaceGatewayReturnOrigin,
    userAgent,
    currentOrigin,
  });
  return origin ? origin + path : path;
}

export function buildChatGptSignInRequestBody(
  callbackURL: string,
  currentHref: string,
): {
  provider: "chatgpt";
  callbackURL: string;
  errorCallbackURL: string;
} {
  const errorUrl = new URL(currentHref);
  errorUrl.searchParams.delete("error");
  errorUrl.searchParams.delete("error_description");
  errorUrl.searchParams.set("chatgpt_error", "1");
  return {
    provider: "chatgpt",
    callbackURL,
    errorCallbackURL: errorUrl.toString(),
  };
}

export function resolveGoogleAuthUrlPath(input: {
  builderPreview: boolean;
  currentOrigin: string;
  publicOAuthOrigin: string;
  runtimeAppBasePath: string;
}): string {
  const previewOrigin = input.builderPreview
    ? configuredOAuthOrigin(input.publicOAuthOrigin, input.currentOrigin)
    : "";
  return previewOrigin
    ? `${previewOrigin}${GOOGLE_AUTH_URL_PATH}`
    : `${input.runtimeAppBasePath}${GOOGLE_AUTH_URL_PATH}`;
}

export function shouldUseIdentitySsoForGoogle(input: {
  googleViaIdentitySso: boolean;
  currentOrigin: string;
}): boolean {
  if (!input.googleViaIdentitySso) return false;
  try {
    const url = new URL(input.currentOrigin);
    return (
      url.protocol === "https:" &&
      /^[a-f0-9]{24}--agent-native-[a-z0-9-]+\.netlify\.app$/.test(url.hostname)
    );
  } catch {
    // coercion-ok: an invalid browser origin cannot select the preview flow.
    return false;
  }
}

function createFlowId(): string {
  try {
    if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch {
    // coercion-ok: the browser fallback remains usable when crypto is unavailable.
  }
  return `agent-native-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function createVerifier(): string {
  try {
    if (typeof crypto.randomUUID === "function") {
      return crypto.randomUUID() + crypto.randomUUID();
    }
    if (typeof crypto.getRandomValues === "function") {
      const bytes = new Uint8Array(32);
      crypto.getRandomValues(bytes);
      let binary = "";
      for (const byte of bytes) binary += String.fromCharCode(byte);
      return btoa(binary)
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
    }
  } catch {
    // coercion-ok: no verifier is a typed failure handled by the OAuth caller.
    return "";
  }
  return "";
}

const GOOGLE_BRAND_COLORS = {
  // guard:allow-raw-color - Google brand mark must retain provider colors.
  blue: "#4285F4",
  // guard:allow-raw-color - Google brand mark must retain provider colors.
  green: "#34A853",
  // guard:allow-raw-color - Google brand mark must retain provider colors.
  yellow: "#FBBC05",
  // guard:allow-raw-color - Google brand mark must retain provider colors.
  red: "#EA4335",
} as const;

function googleSvg(): React.ReactNode {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill={GOOGLE_BRAND_COLORS.blue}
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
      />
      <path
        fill={GOOGLE_BRAND_COLORS.green}
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill={GOOGLE_BRAND_COLORS.yellow}
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill={GOOGLE_BRAND_COLORS.red}
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function chatgptSvg(): React.ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z" />
    </svg>
  );
}

function headingKeys(view: AuthView): { heading: string; subtitle: string } {
  if (view === "login") {
    return { heading: "welcomeBackTitle", subtitle: "signInSubtitle" };
  }
  if (view === "forgot") {
    return { heading: "resetPasswordTitle", subtitle: "resetPasswordSubtitle" };
  }
  if (view === "twoFactor") {
    return { heading: "twoFactorTitle", subtitle: "twoFactorSubtitle" };
  }
  if (view === "verification") {
    return { heading: "checkEmailTitle", subtitle: "finishAccountSubtitle" };
  }
  if (view === "googleOnly") {
    return { heading: "signInTitle", subtitle: "googleOnlySubtitle" };
  }
  if (view === "magicLinkSent") {
    return { heading: "magicLinkSent", subtitle: "magicLinkSentCopy" };
  }
  if (view === "magicLink") {
    return { heading: "magicLinkTitle", subtitle: "magicLinkSubtitle" };
  }
  return { heading: "welcomeTitle", subtitle: "createAccountSubtitle" };
}

export function shouldHideAuthSubtitle(
  view: AuthView,
  localDevAvailable: boolean,
): boolean {
  return view === "signup" && localDevAvailable;
}

export function shouldStartWithLocalDev(
  pathname: string,
  search: string,
): boolean {
  const params = new URLSearchParams(search);
  const path = pathname.replace(/\/+$/, "") || "/";
  return (
    !params.has("tab") &&
    !params.has("verified") &&
    !hasInvalidVerificationLinkInSearch(search) &&
    !path.endsWith("/login") &&
    !path.endsWith("/signup")
  );
}

export function AuthPage(props: AuthPageProps) {
  const {
    authMode,
    googleOnly,
    initialPrompt,
    appBasePath,
    homePath,
    initialResumeHref,
    workspaceRuntime,
    trackingApp,
    defaultLocale,
    localeStorageKey,
    locales,
    localeMetadata,
    localeOptions,
    marketing,
    marketingLocales,
    brandMarkSrc,
    brandMarkLightSrc,
    githubUrl,
    appName,
    showGoogle,
    showChatgpt = false,
    chatgptClientId,
    organizationSsoEnabled = false,
    googleViaIdentitySso = false,
    signupLegalNotice,
    signupLocalModeNote,
    docsAuthUrl,
    identitySsoEnabled = false,
    identitySsoAuto = false,
    publicOAuthOrigin,
    workspaceGatewayReturnOrigin,
    googleAuthMode,
    builderPreviewLocalDevEnabled,
    builderSignupEnabled,
  } = props;
  const [builderSignup, setBuilderSignup] =
    React.useState<BuilderSignupAssignment | null>(
      builderSignupEnabled ? null : { status: "disabled" },
    );
  const builderSignupRequest =
    React.useRef<Promise<BuilderSignupAssignment> | null>(null);
  React.useEffect(() => {
    if (!builderSignupEnabled) return;
    builderSignupTelemetry = {};
    let disposed = false;
    builderSignupRequest.current ??= getBuilderSignupAssignment();
    void builderSignupRequest.current.then(
      (assignment) => {
        if (disposed) return;
        setBuilderSignup(assignment);
      },
      () => {
        if (!disposed) {
          builderSignupTelemetry = {};
          setBuilderSignup({ status: "unavailable" });
          trackAuth(trackingApp, "auth.builder_signup_experiment_unavailable", {
            stage: "assignment",
          });
        }
      },
    );
    return () => {
      disposed = true;
    };
  }, [builderSignupEnabled, trackingApp]);
  const [localePreference, setLocalePreference] = React.useState("system");
  const [locale, setLocale] = React.useState(defaultLocale);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const [localeMenuOpen, setLocaleMenuOpen] = React.useState(false);
  const [view, setView] = React.useState<AuthView>(props.initialView);
  const loginTabSelected = view === "login" || view === "forgot";
  const builderSignupExposure = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (
      builderSignup?.status !== "assigned" ||
      (!["signup", "magicLink", "googleOnly"].includes(view) &&
        !(view === "login" && showGoogle)) ||
      builderSignupExposure.current === builderSignup.id
    )
      return;
    builderSignupExposure.current = builderSignup.id;
    builderSignupTelemetry = {
      experiment_id:
        builderSignup.experimentId ?? `${trackingApp}_builder_signup_v1`,
      experiment_variant: builderSignup.variant,
      assignment_id: builderSignup.id,
    };
    trackAuth(trackingApp, "auth.builder_signup_experiment_exposed", {
      ...builderSignupTelemetry,
      exposure_view: view,
    });
  }, [builderSignup, showGoogle, trackingApp, view]);

  const [messages, setMessages] = React.useState<Record<string, Notice>>({});
  const [submitting, setSubmitting] = React.useState<string | null>(null);
  const [localDevAvailable, setLocalDevAvailable] = React.useState(false);
  const [localDevBusy, setLocalDevBusy] = React.useState(false);
  const [fullAuthOptionsVisible, setFullAuthOptionsVisible] =
    React.useState(true);
  const [upgradeVisible, setUpgradeVisible] = React.useState(false);
  const [magicLinkEmail, setMagicLinkEmail] = React.useState("");
  const [signupEmail, setSignupEmail] = React.useState("");
  const [signupPassword, setSignupPassword] = React.useState("");
  const [signupPasswordConfirmation, setSignupPasswordConfirmation] =
    React.useState("");
  const [loginEmail, setLoginEmail] = React.useState("");
  const [loginPassword, setLoginPassword] = React.useState("");
  const [twoFactorCode, setTwoFactorCode] = React.useState("");
  const [forgotEmail, setForgotEmail] = React.useState("");
  const [forgotSent, setForgotSent] = React.useState(false);
  const [verificationEmail, setVerificationEmail] = React.useState("");
  const [verificationResendUntil, setVerificationResendUntil] =
    React.useState(0);
  const [verificationResendNow, setVerificationResendNow] = React.useState(0);
  const clearVerificationResendCooldown = React.useCallback(() => {
    setVerificationResendUntil(0);
    setVerificationResendNow((current) =>
      current === 0 ? current : Date.now(),
    );
  }, []);
  const [googleBusy, setGoogleBusy] = React.useState(false);
  const [chatgptBusy, setChatgptBusy] = React.useState(false);
  const [magicLinkBusy, setMagicLinkBusy] = React.useState(false);
  const [ssoEmail, setSsoEmail] = React.useState("");
  const [ssoBusy, setSsoBusy] = React.useState(false);
  const [copiedLocalMode, setCopiedLocalMode] = React.useState(false);
  const signupViewTrackedRef = React.useRef(false);
  const pendingSignupPassword = React.useRef("");
  const oauthPollTimer = React.useRef<number | null>(null);
  const oauthPollInFlight = React.useRef(false);
  const oauthPopupTimer = React.useRef<number | null>(null);
  const oauthPopupGraceTimer = React.useRef<number | null>(null);
  const oauthBusyBoundTimer = React.useRef<number | null>(null);
  const oauthFlowId = React.useRef<string | null>(null);
  const nativeOAuthFlowId = React.useRef<string | null>(null);
  const nativeOAuthRequestPending = React.useRef(false);
  const nativeOAuthAbandonTimer = React.useRef<number | null>(null);
  const verificationCheckInFlight = React.useRef(false);
  const verifiedReturnHandled = React.useRef(false);
  const verificationStepStartedRef = React.useRef(false);
  const [sessionProbeComplete, setSessionProbeComplete] = React.useState(false);
  const [sessionProbeAnonymous, setSessionProbeAnonymous] =
    React.useState(false);

  const [runtimeAppBasePath, setRuntimeAppBasePath] =
    React.useState(appBasePath);
  const [runtimeBasePathResolved, setRuntimeBasePathResolved] = React.useState(
    Boolean(appBasePath || !workspaceRuntime),
  );

  React.useEffect(() => {
    setRuntimeAppBasePath(
      resolveAuthPageBasePath(
        appBasePath,
        workspaceRuntime,
        window.location.pathname,
      ),
    );
    setRuntimeBasePathResolved(true);
  }, [appBasePath, workspaceRuntime]);

  const t = React.useCallback(
    (key: string) => copyText(locales, defaultLocale, locale, key),
    [defaultLocale, locale, locales],
  );
  const apiPath = React.useCallback(
    (path: string) =>
      `${runtimeAppBasePath}${toPublicFrameworkPath(path, { publicPrefix: frameworkRoutePrefix() })}`,
    [runtimeAppBasePath],
  );
  const identityHref = React.useMemo(
    () => apiPath("/_agent-native/identity/login"),
    [apiPath],
  );
  const journey = React.useCallback((): SignInJourney => {
    if (typeof window === "undefined" || !mounted) {
      return signInJourney({
        at: initialResumeHref ?? `${runtimeAppBasePath}/`,
        basePath: runtimeAppBasePath,
        homePath,
      });
    }
    return signInJourney({
      at:
        window.location.pathname +
        window.location.search +
        window.location.hash,
      continuation: new URLSearchParams(window.location.search).get("c"),
      legacyReturn: new URLSearchParams(window.location.search).get("return"),
      basePath: runtimeAppBasePath,
      homePath,
    });
  }, [mounted, homePath, initialResumeHref, runtimeAppBasePath]);
  const resumeHref = React.useCallback(() => journey().resumeHref, [journey]);
  const identityLoginHref = React.useMemo(
    () =>
      `${identityHref}?${new URLSearchParams({ return: resumeHref() }).toString()}`,
    [identityHref, resumeHref],
  );
  const identityBootstrapHref = React.useCallback(
    (target?: string) => {
      const safeTarget = target || resumeHref();
      return identityBootstrapCallbackHref(safeTarget, {
        enabled: identitySsoEnabled,
        bootstrapPath: apiPath("/_agent-native/identity/bootstrap"),
      });
    },
    [apiPath, identitySsoEnabled, resumeHref],
  );
  const redirectToSignedInApp = React.useCallback(
    (target?: string) => {
      navigateForSession(identityBootstrapHref(target), "signed_in_app");
    },
    [identityBootstrapHref],
  );
  const setNotice = React.useCallback((key: string, notice: Notice) => {
    setMessages((current) => ({ ...current, [key]: notice }));
  }, []);
  const notice = React.useCallback(
    (key: string) => {
      const current = messages[key];
      if (!current) return null;
      return (
        <p
          className={`msg ${current.kind} show`}
          role="status"
          aria-live="polite"
        >
          {current.text}
        </p>
      );
    },
    [messages],
  );
  // The server serves a setup page instead of this one while sign-in cannot
  // work, but a copy of this page cached before a setting went missing can
  // still submit, and the refusal should say why.
  const accountFailureText = React.useCallback(
    (data: Record<string, unknown>, fallback: string) =>
      data.code === DEPLOY_SETTINGS_REQUIRED_CODE
        ? t("deploySettingsMissingError")
        : authErrorText(data, fallback, t("signupInviteOnly")),
    [t],
  );

  const pendingEmailStorageKey = React.useCallback(
    () => `${PENDING_SIGNUP_EMAIL_STORAGE_KEY}:${runtimeAppBasePath || "/"}`,
    [runtimeAppBasePath],
  );
  const rememberPendingSignupEmail = React.useCallback(
    (email: string) => {
      if (email) writeStorage(pendingEmailStorageKey(), normalizeEmail(email));
      else removeStorage(pendingEmailStorageKey());
    },
    [pendingEmailStorageKey],
  );
  const readPendingSignupEmail = React.useCallback(() => {
    const email = readStorage(pendingEmailStorageKey());
    return isValidEmail(email) ? normalizeEmail(email) : "";
  }, [pendingEmailStorageKey]);

  React.useEffect(() => {
    const stored = readStorage(localeStorageKey);
    const preference = stored || "system";
    const nextLocale =
      preference === "system"
        ? resolveSystemLocale(localeOptions, defaultLocale)
        : resolveLocale(preference, localeOptions, defaultLocale);
    setLocalePreference(preference);
    setLocale(nextLocale);
    document.documentElement.lang = nextLocale;
    document.documentElement.dir = localeMetadata[nextLocale]?.dir || "ltr";
    document.documentElement.dataset.locale = nextLocale;
  }, [defaultLocale, localeMetadata, localeOptions, localeStorageKey]);

  React.useEffect(() => {
    const closeMenu = (event: MouseEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        document.querySelector(".locale-picker")?.contains(target)
      ) {
        return;
      }
      setLocaleMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLocaleMenuOpen(false);
    };
    document.addEventListener("click", closeMenu);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("click", closeMenu);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  React.useEffect(() => {
    const nextTitle = appName
      ? `${appName} — ${t("pageTitleSignIn")}`
      : t("pageTitleWelcome");
    document.title = nextTitle;
    document.documentElement.lang = locale;
    document.documentElement.dir = localeMetadata[locale]?.dir || "ltr";
    document.documentElement.dataset.locale = locale;
  }, [appName, locale, localeMetadata, t]);

  React.useEffect(() => {
    if (googleOnly) return;
    const path = window.location.pathname.replace(/\/+$/, "") || "/";
    const params = new URLSearchParams(window.location.search);
    const verificationError = hasInvalidVerificationLinkInSearch(
      window.location.search,
    );
    if (params.get("verified") || verificationError) {
      setView("login");
      const rememberedEmail = readPendingSignupEmail();
      if (rememberedEmail) setLoginEmail(rememberedEmail);
      if (verificationError) {
        setNotice("login", {
          kind: "error",
          text: t("verificationLinkInvalid"),
        });
      }
      return;
    }
    if (params.get("tab") === "login" || path.endsWith("/login")) {
      setView("login");
      return;
    }
    if (params.get("tab") === "signup" || path.endsWith("/signup")) {
      setView("signup");
      return;
    }
    if (authMode === "magic-link") {
      setView("magicLink");
      return;
    }
    if (params.get("c")) {
      setView("login");
      return;
    }
    const storedTab = readStorage(TAB_STORAGE_KEY);
    if (storedTab === "login" || storedTab === "signup") setView(storedTab);
  }, [authMode, googleOnly, readPendingSignupEmail, setNotice, t]);

  React.useEffect(() => {
    if (!runtimeBasePathResolved) return;
    const probe = async () => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        let retry = false;
        try {
          const { response, data, readable } = await requestJson(
            apiPath("/_agent-native/auth/session"),
            {
              headers: { Accept: "application/json" },
              cache: "no-store",
            },
          );
          if (isAuthenticatedAuthSession(response, data)) {
            if (
              !isVerificationLinkInvalid(
                new URLSearchParams(window.location.search).get("error"),
              )
            ) {
              redirectToSignedInApp();
            }
            return;
          }
          if (isConfirmedAnonymousAuthSession(response, data, readable)) {
            setSessionProbeAnonymous(true);
            return;
          }
          retry = shouldRetryAuthSessionProbe(response, readable);
        } catch {
          retry = true;
        }
        if (!retry || attempt === 2) return;
        await new Promise<void>((resolve) =>
          window.setTimeout(resolve, 250 * (attempt + 1)),
        );
      }
    };
    void probe().finally(() => setSessionProbeComplete(true));
  }, [apiPath, redirectToSignedInApp, runtimeBasePathResolved]);

  React.useEffect(() => {
    if (
      !shouldAutoFederateIdentitySso({
        identitySsoAuto,
        publicOAuthOrigin,
        currentOrigin: window.location.origin,
      }) ||
      !runtimeBasePathResolved ||
      !sessionProbeComplete ||
      !sessionProbeAnonymous ||
      isAgentNativeDesktop() ||
      (view !== "login" && view !== "signup")
    ) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.has("sso") || params.has("error") || params.has("verified")) {
      return;
    }
    const probeParams = new URLSearchParams({
      return: resumeHref(),
      prompt: "none",
    });
    navigateForSession(
      `${identityHref}?${probeParams.toString()}`,
      "sso_probe",
    );
  }, [
    identityHref,
    identitySsoAuto,
    publicOAuthOrigin,
    resumeHref,
    runtimeBasePathResolved,
    sessionProbeAnonymous,
    sessionProbeComplete,
    view,
  ]);

  React.useEffect(() => {
    if (!runtimeBasePathResolved || view !== "magicLinkSent") return;
    let cancelled = false;
    let inFlight = false;

    const probe = async () => {
      if (cancelled || inFlight || document.visibilityState === "hidden") {
        return;
      }
      inFlight = true;
      try {
        const { response, data } = await requestJson(
          apiPath("/_agent-native/auth/session"),
          {
            headers: { Accept: "application/json" },
            cache: "no-store",
          },
        );
        if (!cancelled && isAuthenticatedAuthSession(response, data)) {
          redirectToSignedInApp();
        }
      } catch {
        // coercion-ok: a transient probe failure leaves the completion view in place; the
        // next visibility event or interval retries it.
      } finally {
        inFlight = false;
      }
    };
    const probeOnReturn = () => {
      if (document.visibilityState === "visible") void probe();
    };
    const timer = window.setInterval(() => void probe(), 1000);
    window.addEventListener("focus", probeOnReturn);
    document.addEventListener("visibilitychange", probeOnReturn);
    void probe();
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", probeOnReturn);
      document.removeEventListener("visibilitychange", probeOnReturn);
    };
  }, [apiPath, redirectToSignedInApp, runtimeBasePathResolved, view]);

  React.useEffect(() => {
    // Stores `an_aid` only with analytics consent, and asks for the region.
    getAnalyticsAnonymousId();
    // Capture is once per page load, so it must wait for a workspace's
    // inferred base path or `landing_path` falls back to the wrong home.
    if (runtimeBasePathResolved) {
      const params = new URLSearchParams(window.location.search);
      const resumeHref = signInJourney({
        at: window.location.pathname,
        continuation: params.get("c"),
        legacyReturn: params.get("return"),
        basePath: runtimeAppBasePath,
        homePath,
      }).resumeHref;
      const landing = new URL(resumeHref, window.location.origin);
      captureAttribution({
        landingPath: landing.pathname,
        landingSearch: landing.search,
      });
    }
    const identity = normalizeEmail(signupEmail);
    if (
      view !== "signup" ||
      signupViewTrackedRef.current ||
      !isValidEmail(identity)
    ) {
      return;
    }
    signupViewTrackedRef.current = true;
    trackAuth(
      trackingApp,
      "auth.signup_viewed",
      {
        surface: "signup",
        auth_mode: authMode,
        auth_view: view,
      },
      identity,
    );
  }, [
    authMode,
    homePath,
    runtimeAppBasePath,
    runtimeBasePathResolved,
    signupEmail,
    trackingApp,
    view,
  ]);

  const localDevAllowed = React.useMemo(
    () =>
      isLoopbackHostname() ||
      (builderPreviewLocalDevEnabled && isBuilderPreviewHostname()),
    [builderPreviewLocalDevEnabled],
  );

  useIsomorphicLayoutEffect(() => {
    if (
      !localDevAllowed ||
      verificationStepStartedRef.current ||
      !shouldStartWithLocalDev(window.location.pathname, window.location.search)
    ) {
      return;
    }
    setLocalDevAvailable(true);
    setFullAuthOptionsVisible(false);
  }, [localDevAllowed]);

  React.useEffect(() => {
    if (!runtimeBasePathResolved || !localDevAllowed) return;
    let active = true;
    const loadAvailability = async () => {
      try {
        const { response, data } = await requestJson(
          apiPath("/_agent-native/auth/local-dev"),
          {
            method: "GET",
            cache: "no-store",
            headers: { Accept: "application/json" },
          },
        );
        if (!active) return;
        const available = response.ok && data.available === true;
        setLocalDevAvailable(available);
        if (!available) {
          setFullAuthOptionsVisible(true);
          return;
        }
        if (verificationStepStartedRef.current) {
          setFullAuthOptionsVisible(true);
          return;
        }
        const startWithLocalDev = shouldStartWithLocalDev(
          window.location.pathname,
          window.location.search,
        );
        setFullAuthOptionsVisible((visible) => visible || !startWithLocalDev);
      } catch {
        if (active) {
          setLocalDevAvailable(false);
          setFullAuthOptionsVisible(true);
        }
      }
    };
    void loadAvailability();
    return () => {
      active = false;
    };
  }, [apiPath, localDevAllowed, runtimeBasePathResolved]);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    let shouldShow =
      params.get("signin") === "1" || params.get("upgrade-from-local") === "1";
    if (!shouldShow) shouldShow = readStorage("an_migrate_from_local") === "1";
    setUpgradeVisible(shouldShow);
  }, []);

  React.useEffect(() => {
    if (window.parent !== window) return;
    try {
      if (localDevAllowed) {
        const forceUrl = new URL(window.location.href);
        if (forceUrl.searchParams.get(props.betaForceQueryParam) === "true") {
          window.sessionStorage.setItem(props.betaForceSessionStorageKey, "1");
        }
      }
      const optOutUrl = new URL(window.location.href);
      const optOutValue = optOutUrl.searchParams.get(
        props.betaOptOutQueryParam,
      );
      if (optOutValue !== null) {
        const expiry = Number(optOutValue);
        if (Number.isFinite(expiry) && expiry > Date.now()) {
          window.localStorage.setItem(
            props.betaOptOutStorageKey,
            String(expiry),
          );
        }
        optOutUrl.searchParams.delete(props.betaOptOutQueryParam);
        window.history.replaceState(null, "", optOutUrl.toString());
      }
    } catch {
      // coercion-ok: beta controls are optional.
    }
  }, [localDevAllowed, props]);

  const stopOAuthPolling = React.useCallback(() => {
    if (oauthPollTimer.current !== null) {
      window.clearInterval(oauthPollTimer.current);
      oauthPollTimer.current = null;
    }
    if (oauthPopupTimer.current !== null) {
      window.clearInterval(oauthPopupTimer.current);
      oauthPopupTimer.current = null;
    }
    if (oauthPopupGraceTimer.current !== null) {
      window.clearTimeout(oauthPopupGraceTimer.current);
      oauthPopupGraceTimer.current = null;
    }
    if (oauthBusyBoundTimer.current !== null) {
      window.clearTimeout(oauthBusyBoundTimer.current);
      oauthBusyBoundTimer.current = null;
    }
    oauthPollInFlight.current = false;
  }, []);

  const clearNativeOAuthRecovery = React.useCallback(() => {
    if (nativeOAuthAbandonTimer.current !== null) {
      window.clearTimeout(nativeOAuthAbandonTimer.current);
      nativeOAuthAbandonTimer.current = null;
    }
  }, []);

  const stopNativeOAuth = React.useCallback(() => {
    clearNativeOAuthRecovery();
    nativeOAuthFlowId.current = null;
    nativeOAuthRequestPending.current = false;
  }, [clearNativeOAuthRecovery]);

  React.useEffect(() => stopOAuthPolling, [stopOAuthPolling]);

  React.useEffect(() => {
    if (!isAgentNativeDesktop()) return;
    const recoverAfterReturn = () => {
      const flowId = nativeOAuthFlowId.current;
      if (
        !flowId ||
        nativeOAuthRequestPending.current ||
        oauthPollTimer.current === null
      ) {
        return;
      }
      clearNativeOAuthRecovery();
      nativeOAuthAbandonTimer.current = window.setTimeout(() => {
        nativeOAuthAbandonTimer.current = null;
        if (
          flowId !== nativeOAuthFlowId.current ||
          nativeOAuthRequestPending.current ||
          oauthPollTimer.current === null
        ) {
          return;
        }
        stopOAuthPolling();
        nativeOAuthFlowId.current = null;
        nativeOAuthRequestPending.current = false;
        setGoogleBusy(false);
      }, 5000);
    };
    const clearRecoveryWhileHidden = () => clearNativeOAuthRecovery();
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") recoverAfterReturn();
      else clearRecoveryWhileHidden();
    };
    window.addEventListener("focus", recoverAfterReturn);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("focus", recoverAfterReturn);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      clearNativeOAuthRecovery();
    };
  }, [clearNativeOAuthRecovery, stopOAuthPolling]);

  const finishOAuthExchange = React.useCallback(
    (target: string, sessionToken?: string) => {
      stopOAuthPolling();
      stopNativeOAuth();
      setGoogleBusy(false);
      setMagicLinkBusy(false);
      if (isBuilderPreview() && sessionToken) {
        try {
          const url = new URL(target, window.location.origin);
          url.searchParams.set("_session", sessionToken);
          window.location.replace(url.pathname + url.search + url.hash);
          return;
        } catch {
          // coercion-ok: same-origin continuation remains safe if preview parsing fails.
        }
      }
      redirectToSignedInApp(target);
    },
    [redirectToSignedInApp, stopNativeOAuth, stopOAuthPolling],
  );

  const startOAuthExchange = React.useCallback(
    (
      flowId: string,
      target: string,
      verifier: string,
      kind: "google" | "magic-link",
      popup?: Window | null,
      onAuthenticated?: (email?: string) => void,
    ) => {
      const startedAt = Date.now();
      // Re-enable the button with a retry notice without stopping the
      // exchange poll: a closed handle or a slow session probe is not proof
      // the user gave up, so a late completion still finishes the flow.
      const clearBusyForRetry = () => {
        if (flowId !== oauthFlowId.current) return;
        if (oauthBusyBoundTimer.current !== null) {
          window.clearTimeout(oauthBusyBoundTimer.current);
          oauthBusyBoundTimer.current = null;
        }
        setGoogleBusy(false);
        setMagicLinkBusy(false);
        if (kind === "magic-link") setView("magicLink");
        setNotice(kind, {
          kind: "error",
          text:
            kind === "magic-link"
              ? t("magicLinkFailed")
              : t("googleNeverFinished"),
        });
      };
      const check = async () => {
        if (oauthPollInFlight.current) return;
        oauthPollInFlight.current = true;
        try {
          const { data } = await requestJson(
            `${apiPath("/_agent-native/auth/desktop-exchange")}?flow_id=${encodeURIComponent(flowId)}`,
            {
              headers: verifier
                ? { "X-Agent-Native-Desktop-Verifier": verifier }
                : undefined,
            },
          );
          if (flowId !== oauthFlowId.current) return;
          if (
            typeof data.email === "string" ||
            typeof data.token === "string"
          ) {
            onAuthenticated?.(
              typeof data.email === "string" ? data.email : undefined,
            );
            finishOAuthExchange(
              target,
              typeof data.token === "string" ? data.token : undefined,
            );
            return;
          }
          if (data.error) {
            stopOAuthPolling();
            stopNativeOAuth();
            setGoogleBusy(false);
            setMagicLinkBusy(false);
            if (kind === "magic-link") setView("magicLink");
            setNotice(kind, {
              kind: "error",
              text: authErrorText(
                data,
                kind === "magic-link"
                  ? t("magicLinkFailed")
                  : t("googleNotConfigured"),
                t("signupInviteOnly"),
              ),
            });
            return;
          }
        } catch {
          // coercion-ok: external OAuth completion may transiently fail while polling.
        } finally {
          oauthPollInFlight.current = false;
        }
        if (flowId !== oauthFlowId.current) return;
        if (Date.now() - startedAt > 5 * 60 * 1000) {
          stopOAuthPolling();
          stopNativeOAuth();
          clearBusyForRetry();
        }
      };
      stopOAuthPolling();
      oauthPollTimer.current = window.setInterval(() => void check(), 1000);
      if (popup) {
        // `popup.closed` is not proof the user gave up: once the popup reaches
        // a provider page that sets Cross-Origin-Opener-Policy, the opener's
        // handle reads `closed` while sign-in is still in progress. So a
        // closed popup only re-enables the button; the exchange poll keeps
        // running and finishes the flow whenever the sign-in completes.
        oauthPopupTimer.current = window.setInterval(() => {
          let closed = false;
          try {
            closed = popup.closed;
          } catch {
            closed = true;
          }
          if (!closed) return;
          if (oauthPopupTimer.current !== null) {
            window.clearInterval(oauthPopupTimer.current);
            oauthPopupTimer.current = null;
          }
          oauthPopupGraceTimer.current = window.setTimeout(() => {
            oauthPopupGraceTimer.current = null;
            if (flowId !== oauthFlowId.current) return;
            void requestJson(apiPath("/_agent-native/auth/session"), {
              headers: { Accept: "application/json" },
            })
              .then(({ response, data }) => {
                if (flowId !== oauthFlowId.current) return;
                if (
                  response.ok &&
                  typeof data.email === "string" &&
                  !data.error
                ) {
                  onAuthenticated?.(data.email);
                  finishOAuthExchange(target);
                  return;
                }
                clearBusyForRetry();
              })
              .catch(() => {
                clearBusyForRetry();
              });
          }, 5000);
        }, 500);
        // Independent of `popup.closed` and of the session probe: a fixed
        // bound keeps a hung exchange from spinning forever. Polling keeps
        // running so a late finish still completes.
        oauthBusyBoundTimer.current = window.setTimeout(() => {
          oauthBusyBoundTimer.current = null;
          clearBusyForRetry();
        }, OAUTH_EXCHANGE_BUSY_BOUND_MS);
      }
      window.setTimeout(() => void check(), 500);
    },
    [
      apiPath,
      finishOAuthExchange,
      setNotice,
      stopNativeOAuth,
      stopOAuthPolling,
      t,
    ],
  );

  const resolveGoogleFlow = React.useCallback(() => {
    const preview = isBuilderPreview();
    if (preview) return isInFrame() ? "popup" : "redirect";
    const requested = new URLSearchParams(window.location.search).get(
      "authMode",
    );
    if (requested === "popup" || requested === "redirect") return requested;
    if (googleAuthMode === "popup" || googleAuthMode === "redirect") {
      return googleAuthMode;
    }
    return isInFrame() && !isAgentNativeDesktop() ? "popup" : "redirect";
  }, [googleAuthMode]);

  const googleAuthUrlPath = React.useCallback(
    () =>
      resolveGoogleAuthUrlPath({
        builderPreview: isBuilderPreview(),
        currentOrigin: window.location.origin,
        publicOAuthOrigin,
        runtimeAppBasePath,
      }),
    [publicOAuthOrigin, runtimeAppBasePath],
  );

  const prepareBuilderSignup = React.useCallback(
    async (
      method: "password" | "magic-link" | "google",
      email?: string,
      flowId = createFlowId(),
    ): Promise<string | undefined> => {
      if (
        builderSignup?.status !== "assigned" ||
        builderSignup.variant !== "automatic" ||
        (view === "login" && method !== "google")
      )
        return undefined;
      try {
        await acceptBuilderSignupAssignment(
          builderSignup.id,
          flowId,
          method,
          email,
        );
        return flowId;
      } catch {
        trackAuth(
          trackingApp,
          "auth.builder_signup_experiment_unavailable",
          { stage: "acceptance" },
          email,
        );
        return undefined;
      }
    },
    [builderSignup, trackingApp, view],
  );

  const startGoogle = React.useCallback(async () => {
    if (!showGoogle || googleBusy || !builderSignup) return;
    setGoogleBusy(true);
    setNotice("google", null);
    const flowId = createFlowId();
    const redirectAfterAcceptance = async (url: string) => {
      const attemptId = await prepareBuilderSignup("google", undefined, flowId);
      const targetUrl = new URL(url, window.location.origin);
      if (attemptId)
        targetUrl.searchParams.set("builder_signup_attempt", attemptId);
      window.location.replace(targetUrl.toString());
    };
    try {
      window.sessionStorage.setItem("__an_signin", "1");
    } catch {
      // coercion-ok: analytics session storage is optional.
    }
    const target = resumeHref();
    if (
      !isBuilderPreview() &&
      !isAgentNativeDesktop() &&
      shouldUseIdentitySsoForGoogle({
        googleViaIdentitySso,
        currentOrigin: window.location.origin,
      })
    ) {
      const params = new URLSearchParams({ return: target });
      await redirectAfterAcceptance(`${identityHref}?${params.toString()}`);
      return;
    }
    oauthFlowId.current = flowId;
    const flow = resolveGoogleFlow();
    const nativeDesktop = flow === "redirect" && isAgentNativeDesktop();
    const oauthTarget = oauthReturnTarget(
      flow === "redirect" && !nativeDesktop
        ? identityBootstrapHref(target)
        : target,
      workspaceGatewayReturnOrigin,
    );
    if (nativeDesktop) {
      stopNativeOAuth();
      nativeOAuthFlowId.current = flowId;
      nativeOAuthRequestPending.current = true;
    } else {
      stopNativeOAuth();
    }
    const authUrl = googleAuthUrlPath();
    if (typeof window !== "undefined" && window.__agentNativeMobileOAuth) {
      const attemptId = await prepareBuilderSignup("google", undefined, flowId);
      const mobileAuthUrl = new URL(authUrl, window.location.origin);
      if (attemptId) {
        mobileAuthUrl.searchParams.set("builder_signup_attempt", attemptId);
      }
      const mobileAuth = startMobileGoogleAuth(
        mobileAuthUrl.toString(),
        oauthTarget,
      );
      if (mobileAuth) {
        stopOAuthPolling();
        const showRetry = () => {
          if (flowId !== oauthFlowId.current) return;
          setGoogleBusy(false);
          setNotice("google", {
            kind: "error",
            text: t("googleNeverFinished"),
          });
        };
        oauthBusyBoundTimer.current = window.setTimeout(
          showRetry,
          OAUTH_EXCHANGE_BUSY_BOUND_MS,
        );
        try {
          const result = await mobileAuth;
          if (flowId !== oauthFlowId.current) return;
          if (result === "signed-in") finishOAuthExchange(target);
          else {
            stopOAuthPolling();
            showRetry();
          }
        } catch {
          if (flowId !== oauthFlowId.current) return;
          stopOAuthPolling();
          showRetry();
        }
        return;
      }
    }
    if (flow === "redirect" && !nativeDesktop) {
      const params = new URLSearchParams({
        return: oauthTarget,
        redirect: "1",
      });
      await redirectAfterAcceptance(`${authUrl}?${params.toString()}`);
      return;
    }
    const verifier = createVerifier();
    if (!verifier) {
      stopNativeOAuth();
      setGoogleBusy(false);
      setNotice("google", { kind: "error", text: t("failedToConnect") });
      return;
    }
    let popup: Window | null = null;
    if (flow === "popup") {
      const redirectFallbackUnsafe = isInFrame();
      try {
        popup = openOAuthPopup({
          initialUrl: new URL(
            apiPath("/_agent-native/oauth/popup"),
            window.location.origin,
          ).href,
          features: "width=640,height=760",
        });
        if (!popup) {
          if (redirectFallbackUnsafe) {
            setGoogleBusy(false);
            setNotice("google", {
              kind: "error",
              text: t("googlePopupHelp"),
            });
            return;
          }
          const params = new URLSearchParams({
            return: oauthTarget,
            redirect: "1",
          });
          await redirectAfterAcceptance(`${authUrl}?${params.toString()}`);
          return;
        }
        try {
          popup.opener = null;
        } catch {
          // coercion-ok: some browsers expose popup.opener as read-only.
        }
      } catch {
        if (redirectFallbackUnsafe) {
          setGoogleBusy(false);
          setNotice("google", {
            kind: "error",
            text: t("googlePopupHelp"),
          });
          return;
        }
        const params = new URLSearchParams({
          return: oauthTarget,
          redirect: "1",
        });
        await redirectAfterAcceptance(`${authUrl}?${params.toString()}`);
        return;
      }
    }
    try {
      const attemptId = await prepareBuilderSignup("google", undefined, flowId);
      const params = new URLSearchParams({
        return: oauthTarget,
        desktop: "1",
        flow_id: flowId,
        ...(attemptId ? { builder_signup_attempt: attemptId } : {}),
      });
      const { response, data } = await requestJson(
        `${authUrl}?${params.toString()}`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "X-Agent-Native-Desktop-Verifier": verifier,
          },
        },
      );
      if (!response.ok || typeof data.url !== "string" || !data.url) {
        throw new Error(
          authErrorText(data, t("failedToConnect"), t("signupInviteOnly")),
        );
      }
      if (nativeDesktop) nativeOAuthRequestPending.current = false;
      startOAuthExchange(flowId, target, verifier, "google", popup, (email) => {
        if (!email) return;
        trackAuth(
          trackingApp,
          view === "login" ? "auth.login_clicked" : "auth.signup_clicked",
          {
            surface: view === "login" ? "login" : "signup",
            method: "google",
            auth_view: view,
          },
          email,
        );
      });
      if (popup) {
        popup.location.href = data.url;
      } else {
        window.location.href = data.url;
      }
    } catch {
      try {
        popup?.close();
      } catch {
        // Ignore a popup that has already closed.
      }
      stopNativeOAuth();
      setGoogleBusy(false);
      setNotice("google", {
        kind: "error",
        text: t("failedToConnect"),
      });
    }
  }, [
    apiPath,
    googleAuthUrlPath,
    googleBusy,
    builderSignup,
    prepareBuilderSignup,
    identityHref,
    identityBootstrapHref,
    googleViaIdentitySso,
    resolveGoogleFlow,
    resumeHref,
    setNotice,
    showGoogle,
    startOAuthExchange,
    finishOAuthExchange,
    stopOAuthPolling,
    stopNativeOAuth,
    t,
    trackingApp,
    view,
    workspaceGatewayReturnOrigin,
  ]);

  React.useEffect(() => {
    if (!showChatgpt || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("chatgpt_error") === "1" && params.get("error")) {
      setNotice("chatgpt", { kind: "error", text: t("failedToConnect") });
    }
  }, [setNotice, showChatgpt, t]);

  const startChatgpt = React.useCallback(async () => {
    if (!showChatgpt || chatgptBusy || !builderSignup) return;
    setChatgptBusy(true);
    setNotice("chatgpt", null);
    try {
      window.sessionStorage.setItem("__an_signin", "1");
    } catch {
      // coercion-ok: analytics session storage is optional.
    }
    const target = resumeHref();
    const oauthTarget = oauthReturnTarget(
      identityBootstrapHref(target),
      workspaceGatewayReturnOrigin,
    );
    try {
      const res = await fetch(
        apiPath("/_agent-native/auth/ba/sign-in/social"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(
            buildChatGptSignInRequestBody(oauthTarget, window.location.href),
          ),
        },
      );
      if (!res.ok) {
        setChatgptBusy(false);
        setNotice("chatgpt", { kind: "error", text: t("failedToConnect") });
        return;
      }
      const data = (await res.json()) as {
        url?: unknown;
      } | null;
      if (typeof data?.url !== "string" || !data.url) {
        setChatgptBusy(false);
        setNotice("chatgpt", { kind: "error", text: t("failedToConnect") });
        return;
      }
      window.location.assign(data.url);
    } catch {
      setChatgptBusy(false);
      setNotice("chatgpt", { kind: "error", text: t("failedToConnect") });
    }
  }, [
    apiPath,
    builderSignup,
    chatgptBusy,
    identityBootstrapHref,
    resumeHref,
    setNotice,
    showChatgpt,
    t,
    workspaceGatewayReturnOrigin,
  ]);

  const handleLocalDev = React.useCallback(async () => {
    if (localDevBusy) return;
    setLocalDevBusy(true);
    setNotice("local-dev", null);
    try {
      const { response } = await requestJson(
        apiPath("/_agent-native/auth/local-dev"),
        {
          method: "POST",
          headers: { Accept: "application/json" },
        },
      );
      if (!response.ok) throw new Error("local-dev-auth-failed");
      redirectToSignedInApp();
    } catch {
      setLocalDevBusy(false);
      setLocalDevAvailable(false);
      setFullAuthOptionsVisible(true);
      setNotice("local-dev", { kind: "error", text: t("localDevFailed") });
    }
  }, [apiPath, localDevBusy, redirectToSignedInApp, setNotice, t]);

  const showVerificationStep = React.useCallback(
    (email: string, password: string) => {
      const normalized = normalizeEmail(email);
      pendingSignupPassword.current = password;
      clearVerificationResendCooldown();
      setVerificationEmail(normalized);
      rememberPendingSignupEmail(normalized);
      setNotice("verification", null);
      verificationStepStartedRef.current = true;
      setFullAuthOptionsVisible(true);
      setView("verification");
      writeStorage(TAB_STORAGE_KEY, "signup");
    },
    [clearVerificationResendCooldown, rememberPendingSignupEmail, setNotice],
  );

  const tryPendingSignupLogin = React.useCallback(async () => {
    const email = verificationEmail || readPendingSignupEmail();
    const password = pendingSignupPassword.current;
    if (!email || !password) return { ok: false, needsManualSignIn: true };
    const { response, data } = await requestJson(
      apiPath("/_agent-native/auth/login"),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      },
    );
    if (response.ok) {
      removeStorage(pendingEmailStorageKey());
      redirectToSignedInApp();
      return { ok: true, needsManualSignIn: false };
    }
    const error = authErrorText(
      data,
      t("finishSignInFailed"),
      t("signupInviteOnly"),
    );
    return {
      ok: false,
      needsManualSignIn: false,
      error,
      isWaitingForVerification: /not verified|verification/i.test(error),
    };
  }, [
    apiPath,
    pendingEmailStorageKey,
    readPendingSignupEmail,
    redirectToSignedInApp,
    t,
    verificationEmail,
  ]);

  const checkVerification = React.useCallback(
    async (fallbackText?: string) => {
      if (verificationCheckInFlight.current) return;
      verificationCheckInFlight.current = true;
      setNotice("verification", {
        kind: "success",
        text: t("checkingVerification"),
      });
      try {
        const { response, data } = await requestJson(
          apiPath("/_agent-native/auth/session"),
          {
            headers: { Accept: "application/json" },
          },
        );
        if (response.ok && typeof data.email === "string" && !data.error) {
          removeStorage(pendingEmailStorageKey());
          redirectToSignedInApp();
          return;
        }
        const loginResult = await tryPendingSignupLogin();
        if (loginResult.ok) return;
        if (
          loginResult.needsManualSignIn ||
          !loginResult.isWaitingForVerification
        ) {
          setLoginEmail(verificationEmail || readPendingSignupEmail());
          setView("login");
          setNotice("login", {
            kind: "success",
            text: fallbackText || t("enterPasswordAfterVerification"),
          });
          return;
        }
        setNotice("verification", {
          kind: "error",
          text: fallbackText || t("stillWaitingVerification"),
        });
      } catch {
        setNotice("verification", {
          kind: "error",
          text: t("checkVerificationFailed"),
        });
      } finally {
        verificationCheckInFlight.current = false;
      }
    },
    [
      apiPath,
      pendingEmailStorageKey,
      readPendingSignupEmail,
      redirectToSignedInApp,
      setNotice,
      t,
      tryPendingSignupLogin,
      verificationEmail,
    ],
  );

  React.useEffect(() => {
    if (
      !runtimeBasePathResolved ||
      googleOnly ||
      verifiedReturnHandled.current
    ) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get("verified") !== "1") return;
    verifiedReturnHandled.current = true;
    setNotice("login", {
      kind: "success",
      text: t("emailVerifiedFinishing"),
    });
    void checkVerification(t("emailVerifiedSignIn"));
  }, [checkVerification, googleOnly, runtimeBasePathResolved, setNotice, t]);

  React.useEffect(() => {
    if (view !== "verification") return;
    const onFocus = () => void checkVerification();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [checkVerification, view]);

  React.useEffect(() => {
    if (view !== "verification") {
      clearVerificationResendCooldown();
    }
  }, [clearVerificationResendCooldown, view]);

  React.useEffect(() => {
    if (!verificationResendUntil) return;
    const refreshCooldown = () => {
      const now = Date.now();
      setVerificationResendNow(now);
      if (now >= verificationResendUntil) setVerificationResendUntil(0);
    };
    refreshCooldown();
    const timer = window.setInterval(refreshCooldown, 1000);
    window.addEventListener("focus", refreshCooldown);
    document.addEventListener("visibilitychange", refreshCooldown);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshCooldown);
      document.removeEventListener("visibilitychange", refreshCooldown);
    };
  }, [verificationResendUntil]);

  const verificationResendActive =
    verificationResendUntil > verificationResendNow;

  const handleSignup = React.useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const email = normalizeEmail(signupEmail);
      if (!isValidEmail(email)) {
        setNotice("signup", { kind: "error", text: t("invalidEmail") });
        return;
      }
      if (signupPassword !== signupPasswordConfirmation) {
        setNotice("signup", { kind: "error", text: t("passwordsMismatch") });
        return;
      }
      setSubmitting("signup");
      setNotice("signup", null);
      trackAuth(
        trackingApp,
        "auth.signup_clicked",
        {
          surface: "signup",
          method: "password",
          auth_view: view,
        },
        email,
      );
      try {
        const builderSignupAttemptId = await prepareBuilderSignup(
          "password",
          email,
        );
        const { response, data } = await requestJson(
          apiPath("/_agent-native/auth/register"),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email,
              ...(builderSignupAttemptId ? { builderSignupAttemptId } : {}),
              password: signupPassword,
              callbackURL: identityBootstrapHref(resumeHref()),
            }),
          },
        );
        if (!response.ok) {
          setNotice("signup", {
            kind: "error",
            text: accountFailureText(data, t("registrationFailed")),
          });
          return;
        }
        const loginResult = await requestJson(
          apiPath("/_agent-native/auth/login"),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password: signupPassword }),
          },
        );
        if (loginResult.response.ok) {
          removeStorage(pendingEmailStorageKey());
          setNotice("signup", {
            kind: "success",
            text: t("accountCreatedSigningIn"),
          });
          redirectToSignedInApp();
          return;
        }
        const loginError = accountFailureText(
          loginResult.data,
          t("registrationFailed"),
        );
        if (
          loginResult.response.status === 403 &&
          /not verified|verification/i.test(loginError)
        ) {
          showVerificationStep(email, signupPassword);
          return;
        }
        setNotice("signup", { kind: "error", text: loginError });
      } catch {
        setNotice("signup", {
          kind: "error",
          text: t("networkErrorDashRetry"),
        });
      } finally {
        setSubmitting(null);
      }
    },
    [
      accountFailureText,
      apiPath,
      identityBootstrapHref,
      pendingEmailStorageKey,
      redirectToSignedInApp,
      resumeHref,
      setNotice,
      showVerificationStep,
      signupEmail,
      signupPassword,
      signupPasswordConfirmation,
      prepareBuilderSignup,
      t,
      trackingApp,
      view,
    ],
  );

  const handleLogin = React.useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const email = normalizeEmail(loginEmail);
      if (!isValidEmail(email)) {
        setNotice("login", { kind: "error", text: t("invalidEmail") });
        return;
      }
      setSubmitting("login");
      setNotice("login", null);
      trackAuth(
        trackingApp,
        "auth.login_clicked",
        {
          surface: "login",
          method: "password",
          auth_view: view,
        },
        email,
      );
      try {
        const { response, data } = await requestJson(
          apiPath("/_agent-native/auth/login"),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password: loginPassword }),
          },
        );
        if (response.ok) {
          if (data.twoFactorRedirect === true) {
            setTwoFactorCode("");
            setView("twoFactor");
            return;
          }
          removeStorage(pendingEmailStorageKey());
          redirectToSignedInApp();
          return;
        }
        setNotice("login", {
          kind: "error",
          text: accountFailureText(data, t("invalidLogin")),
        });
      } catch {
        setNotice("login", { kind: "error", text: t("networkErrorDashRetry") });
      } finally {
        setSubmitting(null);
      }
    },
    [
      accountFailureText,
      apiPath,
      loginEmail,
      loginPassword,
      pendingEmailStorageKey,
      redirectToSignedInApp,
      setNotice,
      t,
      trackingApp,
      view,
    ],
  );

  const handleTwoFactor = React.useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const code = twoFactorCode.trim();
      if (!/^\d{6,8}$/.test(code)) {
        setNotice("twoFactor", { kind: "error", text: t("twoFactorInvalid") });
        return;
      }
      setSubmitting("twoFactor");
      setNotice("twoFactor", null);
      try {
        const { response, data } = await requestJson(
          apiPath("/_agent-native/auth/two-factor/verify"),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code }),
          },
        );
        if (response.ok && data.ok === true) {
          removeStorage(pendingEmailStorageKey());
          redirectToSignedInApp();
          return;
        }
        setNotice("twoFactor", {
          kind: "error",
          text: authErrorText(data, t("twoFactorInvalid")),
        });
      } catch {
        setNotice("twoFactor", {
          kind: "error",
          text: t("networkErrorDashRetry"),
        });
      } finally {
        setSubmitting(null);
      }
    },
    [
      apiPath,
      pendingEmailStorageKey,
      redirectToSignedInApp,
      setNotice,
      t,
      twoFactorCode,
    ],
  );

  const handleForgot = React.useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const email = normalizeEmail(forgotEmail);
      if (!isValidEmail(email)) {
        setNotice("forgot", { kind: "error", text: t("invalidEmail") });
        return;
      }
      setSubmitting("forgot");
      setNotice("forgot", null);
      try {
        const { response, data } = await requestJson(
          apiPath("/_agent-native/auth/ba/request-password-reset"),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email }),
          },
        );
        if (response.ok) {
          setForgotSent(true);
          setNotice("forgot", { kind: "success", text: t("resetEmailSent") });
          return;
        }
        setNotice("forgot", {
          kind: "error",
          text: authErrorText(
            data,
            t("resetEmailFailed"),
            t("signupInviteOnly"),
          ),
        });
      } catch {
        setNotice("forgot", {
          kind: "error",
          text: t("networkErrorDashRetry"),
        });
      } finally {
        setSubmitting(null);
      }
    },
    [apiPath, forgotEmail, setNotice, t],
  );

  const handleMagicLink = React.useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const email = normalizeEmail(magicLinkEmail);
      if (!isValidEmail(email)) {
        setNotice("magic-link", { kind: "error", text: t("invalidEmail") });
        return;
      }
      setMagicLinkBusy(true);
      setNotice("magic-link", null);
      trackAuth(
        trackingApp,
        "auth.signup_clicked",
        {
          surface: "signup",
          method: "magic_link",
          auth_view: view,
        },
        email,
      );
      const desktop = isAgentNativeDesktop();
      try {
        const builderSignupAttemptId = await prepareBuilderSignup(
          "magic-link",
          email,
        );
        const { response, data } = await requestJson(
          apiPath("/_agent-native/auth/magic-link"),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email,
              ...(builderSignupAttemptId ? { builderSignupAttemptId } : {}),
              callbackURL: desktop
                ? apiPath("/_agent-native/auth/magic-link/desktop-callback")
                : identityBootstrapHref(resumeHref()),
            }),
          },
        );
        if (!response.ok) {
          setNotice("magic-link", {
            kind: "error",
            text: authErrorText(
              data,
              t("magicLinkFailed"),
              t("signupInviteOnly"),
            ),
          });
          return;
        }
        setMagicLinkEmail(email);
        setView("magicLinkSent");
        if (
          desktop &&
          typeof data.flowId === "string" &&
          typeof data.verifier === "string"
        ) {
          oauthFlowId.current = data.flowId;
          startOAuthExchange(
            data.flowId,
            resumeHref(),
            data.verifier,
            "magic-link",
          );
        }
      } catch {
        setNotice("magic-link", {
          kind: "error",
          text: t("networkErrorDashRetry"),
        });
      } finally {
        setMagicLinkBusy(false);
      }
    },
    [
      apiPath,
      identityBootstrapHref,
      magicLinkEmail,
      prepareBuilderSignup,
      resumeHref,
      setNotice,
      startOAuthExchange,
      t,
      trackingApp,
      view,
    ],
  );

  const handleOrganizationSso = React.useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const email = normalizeEmail(ssoEmail);
      if (!isValidEmail(email)) {
        setNotice("sso", { kind: "error", text: t("invalidEmail") });
        return;
      }
      setSsoBusy(true);
      setNotice("sso", null);
      try {
        const callbackURL = new URL(
          resumeHref(),
          window.location.origin,
        ).toString();
        const { response, data } = await requestJson(
          apiPath("/_agent-native/auth/ba/sign-in/sso"),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email,
              callbackURL,
              errorCallbackURL: callbackURL,
              newUserCallbackURL: callbackURL,
            }),
          },
        );
        if (!response.ok || typeof data.url !== "string" || !data.url) {
          setNotice("sso", {
            kind: "error",
            text: authErrorText(data, t("ssoFailed"), t("signupInviteOnly")),
          });
          return;
        }
        window.location.assign(data.url);
      } catch {
        setNotice("sso", { kind: "error", text: t("networkErrorDashRetry") });
      } finally {
        setSsoBusy(false);
      }
    },
    [apiPath, resumeHref, setNotice, ssoEmail, t],
  );

  const resendVerification = React.useCallback(async () => {
    const email = verificationEmail || readPendingSignupEmail();
    if (!email || verificationResendUntil > Date.now()) return;
    setNotice("verification", null);
    try {
      const { response, data } = await requestJson(
        apiPath("/_agent-native/auth/ba/send-verification-email"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            callbackURL: identityBootstrapHref(resumeHref()),
          }),
        },
      );
      if (response.ok) {
        const resendUntil = Date.now() + 60_000;
        setVerificationResendNow(Date.now());
        setVerificationResendUntil(resendUntil);
        setNotice("verification", {
          kind: "success",
          text: t("sentVerification"),
        });
        return;
      }
      setNotice("verification", {
        kind: "error",
        text: authErrorText(
          data,
          t("resendVerificationFailed"),
          t("signupInviteOnly"),
        ),
      });
    } catch {
      setNotice("verification", {
        kind: "error",
        text: t("networkErrorRetry"),
      });
    }
  }, [
    apiPath,
    identityBootstrapHref,
    readPendingSignupEmail,
    resumeHref,
    setNotice,
    t,
    verificationEmail,
    verificationResendUntil,
  ]);

  const selectLocale = React.useCallback(
    (preference: string) => {
      const nextLocale =
        preference === "system"
          ? resolveSystemLocale(localeOptions, defaultLocale)
          : resolveLocale(preference, localeOptions, defaultLocale);
      writeStorage(localeStorageKey, preference);
      setLocalePreference(preference);
      setLocale(nextLocale);
      setLocaleMenuOpen(false);
    },
    [defaultLocale, localeOptions, localeStorageKey],
  );

  const handlePasswordInvalid = React.useCallback(
    (event: React.FormEvent<HTMLInputElement>) => {
      const input = event.currentTarget;
      if (input.validity.tooShort)
        input.setCustomValidity(t("passwordMinPlaceholder"));
      else if (input.validity.tooLong)
        input.setCustomValidity(props.passwordMaxCopy);
    },
    [props.passwordMaxCopy, t],
  );
  const clearPasswordValidity = React.useCallback(
    (event: React.FormEvent<HTMLInputElement>) =>
      event.currentTarget.setCustomValidity(""),
    [],
  );

  const copySignupLocalMode = React.useCallback(async () => {
    if (!signupLocalModeNote) return;
    try {
      await navigator.clipboard?.writeText(signupLocalModeNote.command);
      setCopiedLocalMode(true);
      window.setTimeout(() => setCopiedLocalMode(false), 1600);
    } catch {
      // coercion-ok: clipboard permission is optional.
    }
  }, [signupLocalModeNote]);

  const keys = headingKeys(view);
  const localizedMarketing = marketingLocales[locale];
  const marketingCopy = marketing
    ? localizedMarketing?.authHeadline && localizedMarketing.authDescription
      ? { ...marketing, ...localizedMarketing }
      : marketing
    : undefined;
  const marketingAppName =
    marketingCopy?.appName.replace(/^Agent-Native\s+/i, "") ?? "";
  const isSharedAccount = marketingCopy?.appName === "Agent-Native";
  const marketingStatus = isSharedAccount
    ? undefined
    : getAppStatus(trackingApp || marketingAppName);
  const usesMarketingWelcome =
    !!marketingCopy &&
    (view === "signup" ||
      view === "login" ||
      view === "magicLink" ||
      view === "googleOnly");
  const cardClassName = [
    "hosted-sign-in-card",
    localDevAvailable ? "local-dev-available" : "",
    view === "verification" ? "verifying" : "",
    view === "magicLinkSent" ? "magic-link-complete" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const localModeNote = signupLocalModeNote ? (
    <div
      className="signup-local-mode-note"
      id="signup-local-mode-note"
      data-command={signupLocalModeNote.command}
    >
      <p>{signupLocalModeNote.text}</p>
      <code>{signupLocalModeNote.command}</code>
      <button
        type="button"
        className="copy-run-local"
        id="copy-signup-local-mode"
        data-copy-signup-local-mode="true"
        data-i18n="copyCommand"
        onClick={() => void copySignupLocalMode()}
      >
        {copiedLocalMode ? t("copied") : t("copyCommand")}
      </button>
    </div>
  ) : null;
  const builderLegalNote =
    (view !== "login" || showGoogle) &&
    builderSignup?.status === "assigned" &&
    builderSignup.variant === "automatic" ? (
      <span>
        {t(
          view === "login"
            ? "builderSignupNewAccountDisclosure"
            : "builderSignupDisclosure",
        )}{" "}
        <a
          href="https://www.builder.io/legal/terms"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("legalTerms")}
        </a>{" "}
        {t("legalConnector")}{" "}
        <a
          href="https://www.builder.io/legal/privacy"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("legalPrivacy")}
        </a>
        {t("legalSuffix")}
      </span>
    ) : null;
  const legalNote = signupLegalNotice ? (
    <p className="legal-note">
      <span data-i18n="legalPrefix">
        {signupLegalNotice.prefix ?? t("legalPrefix")}
      </span>{" "}
      <a
        href={signupLegalNotice.termsUrl}
        target="_blank"
        rel="noreferrer"
        data-i18n={signupLegalNotice.termsLabel ? undefined : "legalTerms"}
      >
        {signupLegalNotice.termsLabel ?? t("legalTerms")}
      </a>{" "}
      <span data-i18n="legalConnector">
        {signupLegalNotice.connector ?? t("legalConnector")}
      </span>{" "}
      <a
        href={signupLegalNotice.privacyUrl}
        target="_blank"
        rel="noreferrer"
        data-i18n={signupLegalNotice.privacyLabel ? undefined : "legalPrivacy"}
      >
        {signupLegalNotice.privacyLabel ?? t("legalPrivacy")}
      </a>
      <span data-i18n="legalSuffix">
        {signupLegalNotice.suffix ?? t("legalSuffix")}
      </span>
      {builderLegalNote && <> {builderLegalNote}</>}
    </p>
  ) : builderLegalNote ? (
    <p className="legal-note">{builderLegalNote}</p>
  ) : null;
  const signupForm = (
    <PreHydrationFieldset ready={mounted}>
      <AuthForm
        id="signup-form"
        className={`auth-legacy-form ${view === "signup" ? "active" : ""}`}
        onSubmit={(event) => void handleSignup(event)}
        fields={[
          {
            id: "s-email",
            label: t("email"),
            labelProps: { "data-i18n": "email" },
            inputProps: {
              type: "email",
              autoComplete: "email",
              placeholder: t("emailPlaceholder"),
              required: true,
              value: signupEmail,
              onChange: (event) => setSignupEmail(event.currentTarget.value),
            },
          },
          {
            id: "s-pass",
            label: t("password"),
            labelProps: { "data-i18n": "password" },
            inputProps: {
              type: "password",
              autoComplete: "new-password",
              placeholder: t("passwordMinPlaceholder"),
              "data-i18n-placeholder": "passwordMinPlaceholder",
              required: true,
              minLength: props.passwordMinLength,
              maxLength: props.passwordMaxLength,
              value: signupPassword,
              onChange: (event) => setSignupPassword(event.currentTarget.value),
              onInvalid: handlePasswordInvalid,
              onInput: clearPasswordValidity,
            },
          },
          {
            id: "s-pass2",
            label: t("confirmPassword"),
            labelProps: { "data-i18n": "confirmPassword" },
            inputProps: {
              type: "password",
              autoComplete: "new-password",
              placeholder: t("confirmPasswordPlaceholder"),
              "data-i18n-placeholder": "confirmPasswordPlaceholder",
              required: true,
              minLength: props.passwordMinLength,
              maxLength: props.passwordMaxLength,
              value: signupPasswordConfirmation,
              onChange: (event) =>
                setSignupPasswordConfirmation(event.currentTarget.value),
              onInvalid: handlePasswordInvalid,
              onInput: clearPasswordValidity,
            },
          },
        ]}
        submitLabel={t("createAccount")}
        submitProps={{
          "data-i18n": "createAccount",
          disabled: submitting === "signup" || !builderSignup,
        }}
        footer={
          <>
            {legalNote}

            {localModeNote}
          </>
        }
        messageId="s-msg"
        messageClassName={`msg ${messages.signup ? `${messages.signup.kind} show` : ""}`}
        message={messages.signup?.text}
      />
    </PreHydrationFieldset>
  );
  const authCard = (
    <SignInForm className={cardClassName}>
      <AgentNativeIcon
        className="hosted-sign-in-mark"
        size={40}
        aria-hidden="true"
      />
      <h1
        id="heading"
        data-i18n={usesMarketingWelcome ? "welcomeToApp" : keys.heading}
        data-auth-marketing-title={usesMarketingWelcome ? "true" : undefined}
      >
        {usesMarketingWelcome
          ? t("welcomeToApp").replace("{appName}", marketingAppName)
          : t(keys.heading)}
      </h1>
      <p
        id="subtitle"
        className="subtitle"
        data-i18n={usesMarketingWelcome ? undefined : keys.subtitle}
        data-auth-marketing-subtitle={usesMarketingWelcome ? "true" : undefined}
        hidden={
          usesMarketingWelcome
            ? false
            : shouldHideAuthSubtitle(view, localDevAvailable)
        }
      >
        {usesMarketingWelcome ? t("welcomeSubtitle") : t(keys.subtitle)}
      </p>
      <p
        className={`upgrade-note ${upgradeVisible ? "show" : ""}`}
        id="upgrade-note"
        data-upgrade-copy={t("upgradeCopy")}
        data-i18n-data-upgrade-copy="upgradeCopy"
      >
        {upgradeVisible ? t("upgradeCopy") : null}
      </p>
      {identitySsoEnabled && !identitySsoAuto && !googleOnly ? (
        <div className="identity-sso-entry" id="identity-sso-entry">
          <a
            className="btn-primary btn-identity-sso"
            id="identity-sso-btn"
            href={identityLoginHref}
            aria-describedby="identity-sso-hint"
            data-i18n="continueWithAgentNative"
          >
            {t("continueWithAgentNative")}
          </a>
          <p
            className="identity-sso-hint"
            id="identity-sso-hint"
            data-i18n="identitySsoHint"
          >
            {t("identitySsoHint")}
          </p>
        </div>
      ) : null}
      <div
        className="local-dev-signin"
        id="local-dev-signin"
        hidden={!localDevAvailable}
      >
        <button
          type="button"
          className="btn-local-dev btn-primary"
          id="local-dev-btn"
          title={t("localDevDescription")}
          data-i18n="localDevButton"
          data-i18n-title="localDevDescription"
          aria-describedby="local-dev-description"
          disabled={localDevBusy}
          onClick={() => void handleLocalDev()}
        >
          {localDevBusy ? t("localDevSigningIn") : t("localDevButton")}
        </button>
        <p className="local-dev-description" id="local-dev-description">
          <span data-i18n="localDevDescription">
            {t("localDevDescription")}
          </span>
          <a
            className="local-dev-help"
            id="local-dev-help"
            href={docsAuthUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={t("localDevHelp")}
            title={t("localDevHelp")}
            data-i18n-title="localDevHelp"
            data-i18n-aria-label="localDevHelp"
          >
            <span className="local-dev-help-glyph" aria-hidden="true">
              ?
            </span>
          </a>
        </p>
        <button
          type="button"
          className="local-dev-full-options"
          id="local-dev-full-options"
          hidden={!localDevAvailable}
          aria-controls="full-auth-options"
          aria-expanded={fullAuthOptionsVisible}
          data-i18n={
            fullAuthOptionsVisible
              ? "localDevHideFullOptions"
              : "localDevFullOptions"
          }
          onClick={() => setFullAuthOptionsVisible((visible) => !visible)}
        >
          {t(
            fullAuthOptionsVisible
              ? "localDevHideFullOptions"
              : "localDevFullOptions",
          )}
        </button>
        {notice("local-dev")}
      </div>
      <div
        id="full-auth-options"
        className="full-auth-options"
        hidden={!fullAuthOptionsVisible}
      >
        {googleOnly && !showGoogle ? (
          <p
            className="google-error show"
            id="google-err"
            role="status"
            data-i18n="googleNotConfigured"
          >
            {t("googleNotConfigured")}
          </p>
        ) : null}
        {organizationSsoEnabled && !googleOnly ? (
          <form
            id="organization-sso-form"
            className="sso-signin auth-legacy-form"
            onSubmit={handleOrganizationSso}
          >
            <PreHydrationFieldset ready={mounted}>
              <label htmlFor="sso-email" data-i18n="email">
                {t("email")}
              </label>
              <input
                id="sso-email"
                type="email"
                autoComplete="email"
                placeholder={t("ssoEmailPlaceholder")}
                required
                value={ssoEmail}
                onChange={(event) => setSsoEmail(event.currentTarget.value)}
              />
              <button
                type="submit"
                id="organization-sso-submit"
                disabled={!builderSignup || ssoBusy || !isValidEmail(ssoEmail)}
                data-i18n="ssoButton"
              >
                {ssoBusy ? t("checking") : t("ssoButton")}
              </button>
              {notice("sso")}
            </PreHydrationFieldset>
          </form>
        ) : null}
        {!googleOnly && authMode === "magic-link" ? (
          <form
            id="magic-link-form"
            className="form auth-fields"
            hidden={view !== "magicLink"}
            onSubmit={handleMagicLink}
          >
            <PreHydrationFieldset ready={mounted}>
              <SignInFormField
                label={t("email")}
                id="m-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder={t("emailPlaceholder")}
                required
                value={magicLinkEmail}
                onChange={(event) =>
                  setMagicLinkEmail(event.currentTarget.value)
                }
              />
              <Button
                type="submit"
                size="lg"
                id="magic-link-submit"
                loading={magicLinkBusy}
                disabled={!builderSignup || !isValidEmail(magicLinkEmail)}
                data-i18n="sendMagicLink"
              >
                {magicLinkBusy ? t("sending") : t("sendMagicLink")}
              </Button>
              {notice("magic-link")}
            </PreHydrationFieldset>
          </form>
        ) : null}
        {authMode === "magic-link" ? (
          <div
            className={`magic-link-success ${view === "magicLinkSent" ? "is-visible" : ""}`}
            id="magic-link-success"
            aria-live="polite"
            hidden={view !== "magicLinkSent"}
          >
            <p className="magic-link-success-copy">
              <span data-i18n="magicLinkSentCopy">
                {t("magicLinkSentCopy")}
              </span>{" "}
              <strong id="magic-link-success-email">{magicLinkEmail}</strong>.
            </p>
            <button
              type="button"
              className="link-button magic-link-back"
              id="magic-link-back"
              data-i18n="back"
              onClick={() => {
                setMagicLinkEmail("");
                setView("magicLink");
              }}
            >
              {t("back")}
            </button>
          </div>
        ) : null}
        {!googleOnly ? (
          <div
            className="auth-tabs"
            id="auth-tabs"
            role="tablist"
            onKeyDown={(event) => {
              const tabs = Array.from(
                event.currentTarget.querySelectorAll<HTMLButtonElement>(
                  '[role="tab"]',
                ),
              );
              const focused = tabs.findIndex((tab) => tab === event.target);
              if (focused < 0) return;
              let next: number;
              switch (event.key) {
                case "ArrowLeft":
                case "ArrowRight":
                  next = (focused + 1) % tabs.length;
                  break;
                case "Home":
                  next = 0;
                  break;
                case "End":
                  next = tabs.length - 1;
                  break;
                default:
                  return;
              }
              event.preventDefault();
              tabs[next]?.click();
              tabs[next]?.focus();
            }}
            hidden={
              view === "magicLink" ||
              view === "magicLinkSent" ||
              view === "twoFactor"
            }
          >
            <button
              className={`tab ${view === "signup" ? "active" : ""}`}
              type="button"
              id="auth-signup-tab"
              disabled={!mounted}
              role="tab"
              aria-selected={view === "signup"}
              aria-controls="auth-signup-panel"
              tabIndex={view === "signup" ? 0 : -1}
              data-tab="signup"
              data-i18n="createAccount"
              onClick={() => {
                setView("signup");
                writeStorage(TAB_STORAGE_KEY, "signup");
              }}
            >
              {t("createAccount")}
            </button>
            <button
              className={`tab ${view === "login" || view === "forgot" ? "active" : ""}`}
              type="button"
              id="auth-login-tab"
              disabled={!mounted}
              role="tab"
              aria-selected={loginTabSelected}
              aria-controls={view === "forgot" ? "forgot-form" : "login-form"}
              tabIndex={loginTabSelected ? 0 : -1}
              data-tab="login"
              data-i18n="signIn"
              onClick={() => {
                setView("login");
                writeStorage(TAB_STORAGE_KEY, "login");
              }}
            >
              {t("signIn")}
            </button>
          </div>
        ) : null}
        {!googleOnly ? (
          <div
            id="auth-signup-panel"
            role="tabpanel"
            aria-labelledby="auth-signup-tab"
            hidden={view !== "signup"}
          >
            {signupForm}
          </div>
        ) : null}
        <div
          id="verification-step"
          className={`form verification-step ${view === "verification" ? "active" : ""}`}
          aria-live="polite"
        >
          <div
            className="step-progress"
            aria-label={t("signupProgress")}
            data-i18n-aria-label="signupProgress"
          >
            <div className="progress-step complete">
              <span>1</span>
              <strong data-i18n="progressAccount">
                {t("progressAccount")}
              </strong>
            </div>
            <div className="progress-step current">
              <span>2</span>
              <strong data-i18n="progressVerify">{t("progressVerify")}</strong>
            </div>
            <div className="progress-step">
              <span>3</span>
              <strong data-i18n="progressStart">{t("progressStart")}</strong>
            </div>
          </div>
          <div className="verification-panel">
            <p className="verification-kicker" data-i18n="verificationSent">
              {t("verificationSent")}
            </p>
            <p className="verification-copy">
              <span data-i18n="verifyCopyPrefix">{t("verifyCopyPrefix")}</span>{" "}
              <strong id="verify-email">{verificationEmail}</strong>
              <span data-i18n="verifyCopySuffix">{t("verifyCopySuffix")}</span>
            </p>
            <p className="verification-note" data-i18n="verificationNote">
              {t("verificationNote")}
            </p>
          </div>
          <button
            type="button"
            className="btn-primary"
            id="verify-continue"
            data-i18n="continue"
            onClick={() => void checkVerification()}
          >
            {t("continue")}
          </button>
          <div className="inline-actions">
            <button
              type="button"
              className="link-button"
              id="resend-verification"
              disabled={verificationResendActive}
              data-i18n="resendEmail"
              onClick={() => void resendVerification()}
            >
              {t("resendEmail")}
              {verificationResendActive
                ? ` (${Math.ceil((verificationResendUntil - Date.now()) / 1000)}s)`
                : ""}
            </button>
            <button
              type="button"
              className="link-button"
              id="back-to-signup"
              data-i18n="back"
              onClick={() => {
                clearVerificationResendCooldown();
                removeStorage(pendingEmailStorageKey());
                setView("signup");
              }}
            >
              {t("back")}
            </button>
          </div>
          {notice("verification")}
        </div>
        <form
          id="two-factor-form"
          className={`form auth-legacy-form ${view === "twoFactor" ? "active" : ""}`}
          onSubmit={handleTwoFactor}
        >
          <PreHydrationFieldset ready={mounted}>
            <label htmlFor="two-factor-code" data-i18n="twoFactorCodeLabel">
              {t("twoFactorCodeLabel")}
            </label>
            <input
              id="two-factor-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6,8}"
              maxLength={8}
              placeholder={t("twoFactorCodePlaceholder")}
              value={twoFactorCode}
              onChange={(event) =>
                setTwoFactorCode(event.currentTarget.value.replace(/\D/g, ""))
              }
              required
            />
            <button
              type="submit"
              data-i18n="twoFactorVerify"
              disabled={submitting === "twoFactor"}
            >
              {submitting === "twoFactor"
                ? t("twoFactorVerifying")
                : t("twoFactorVerify")}
            </button>
            {notice("twoFactor")}
            <button
              type="button"
              className="link-button"
              data-i18n="twoFactorBack"
              onClick={() => {
                setTwoFactorCode("");
                setNotice("twoFactor", null);
                setView("login");
              }}
            >
              {t("twoFactorBack")}
            </button>
          </PreHydrationFieldset>
        </form>
        <form
          id="login-form"
          role={googleOnly ? undefined : "tabpanel"}
          aria-labelledby={googleOnly ? undefined : "auth-login-tab"}
          hidden={view !== "login"}
          className="form auth-fields"
          onSubmit={handleLogin}
        >
          <PreHydrationFieldset ready={mounted}>
            <SignInFormField
              label={t("email")}
              id="l-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder={t("emailPlaceholder")}
              required
              value={loginEmail}
              onChange={(event) => setLoginEmail(event.currentTarget.value)}
            />
            <SignInFormField
              label={t("password")}
              id="l-pass"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder={t("enterPasswordPlaceholder")}
              data-i18n-placeholder="enterPasswordPlaceholder"
              required
              value={loginPassword}
              onChange={(event) => setLoginPassword(event.currentTarget.value)}
              onInvalid={handlePasswordInvalid}
              onInput={clearPasswordValidity}
            />
            <Button
              type="submit"
              size="lg"
              data-i18n="signIn"
              loading={submitting === "login"}
            >
              {submitting === "login" ? t("signingIn") : t("signIn")}
            </Button>
            {notice("login")}
            <p
              style={{
                marginTop: "0.75rem",
                fontSize: "0.75rem",
                textAlign: "right",
              }}
            >
              <button
                type="button"
                id="forgot-link"
                className="link-button"
                data-i18n="forgotPassword"
                onClick={() => {
                  setForgotEmail(loginEmail);
                  setView("forgot");
                }}
              >
                {t("forgotPassword")}
              </button>
            </p>
            {authMode === "magic-link" ? (
              <p
                style={{
                  marginTop: "0.5rem",
                  fontSize: "0.75rem",
                  textAlign: "center",
                }}
              >
                <button
                  type="button"
                  className="link-button"
                  id="back-to-magic-link"
                  data-i18n="backToMagicLink"
                  onClick={() => setView("magicLink")}
                >
                  {t("backToMagicLink")}
                </button>
              </p>
            ) : null}
            {view === "login" && showGoogle && builderLegalNote ? (
              <p className="legal-note">{builderLegalNote}</p>
            ) : null}
          </PreHydrationFieldset>
        </form>
        <form
          id="forgot-form"
          role={googleOnly ? undefined : "tabpanel"}
          aria-labelledby={googleOnly ? undefined : "auth-login-tab"}
          hidden={view !== "forgot"}
          className={`form auth-legacy-form ${view === "forgot" ? "active" : ""}`}
          onSubmit={handleForgot}
        >
          <PreHydrationFieldset ready={mounted}>
            <label htmlFor="f-email" data-i18n="email">
              {t("email")}
            </label>
            <input
              id="f-email"
              type="email"
              autoComplete="email"
              placeholder={t("emailPlaceholder")}
              required
              value={forgotEmail}
              onChange={(event) => setForgotEmail(event.currentTarget.value)}
            />
            <button
              type="submit"
              data-i18n="sendResetLink"
              disabled={forgotSent || submitting === "forgot"}
            >
              {forgotSent
                ? t("sent")
                : submitting === "forgot"
                  ? t("sending")
                  : t("sendResetLink")}
            </button>
            {notice("forgot")}
            <p
              style={{
                marginTop: "0.75rem",
                fontSize: "0.75rem",
                textAlign: "center",
              }}
            >
              <button
                type="button"
                className="link-button"
                id="back-to-login"
                data-i18n="backToSignIn"
                onClick={() => setView("login")}
              >
                {t("backToSignIn")}
              </button>
            </p>
          </PreHydrationFieldset>
        </form>
        {!googleOnly &&
        (showGoogle || showChatgpt) &&
        view !== "verification" &&
        view !== "magicLinkSent" ? (
          <SignInFormDivider id="auth-divider" data-i18n="dividerOr">
            {t("dividerOr")}
          </SignInFormDivider>
        ) : null}
        {showGoogle ? (
          <div className="google-signin" id="google-signin">
            <SignInFormProvider
              id="google-btn"
              disabled={!builderSignup || !mounted}
              loading={googleBusy}
              aria-busy={googleBusy}
              data-i18n="googleButton"
              onClick={() => void startGoogle()}
            >
              {googleSvg()}
              {t("googleButton")}
            </SignInFormProvider>
            {notice("google")}
            <p className="google-debug" id="google-debug" />
          </div>
        ) : null}
        {!googleOnly && showChatgpt ? (
          <div className="chatgpt-signin" id="chatgpt-signin">
            <SignInFormProvider
              id="chatgpt-btn"
              disabled={!builderSignup || !mounted}
              loading={chatgptBusy}
              aria-busy={chatgptBusy}
              data-i18n="chatgptButton"
              data-oai-siwc-button=""
              data-oai-siwc-button-client={chatgptClientId || undefined}
              onClick={() => void startChatgpt()}
            >
              {chatgptSvg()}
              {t("chatgptButton")}
            </SignInFormProvider>
            {notice("chatgpt")}
          </div>
        ) : null}
        {googleOnly && builderLegalNote ? (
          <p className="legal-note">{builderLegalNote}</p>
        ) : null}
        {view === "magicLink" ? (
          <>
            <p className="auth-mode-switch">
              <button
                type="button"
                className="link-button auth-mode-link"
                id="use-password-link"
                disabled={!mounted}
                data-i18n="usePasswordInstead"
                onClick={() => setView("login")}
              >
                {t("usePasswordInstead")}
              </button>
            </p>
            {legalNote}
          </>
        ) : null}
        {mounted &&
        !builderSignup &&
        (view === "signup" || view === "magicLink" || view === "googleOnly") ? (
          <LoadingScreen
            className="hosted-sign-in-pending"
            label={t("checking")}
          >
            <AgentNativeIcon />
          </LoadingScreen>
        ) : null}
      </div>
    </SignInForm>
  );
  const marketingContent = marketingCopy ? (
    <div className="marketing-content">
      <h2 className="app-name">
        <picture>
          {brandMarkLightSrc ? (
            <source
              media="(prefers-color-scheme: light)"
              srcSet={brandMarkLightSrc}
            />
          ) : null}
          <img
            className="brand-mark"
            src={brandMarkSrc}
            alt=""
            aria-hidden="true"
          />
        </picture>
        <span className="app-name-label">{marketingAppName}</span>
        {marketingStatus === "alpha" ? (
          <span className="app-status-badge">{marketingStatus}</span>
        ) : null}
      </h2>
      <div className="marketing-copy">
        <p className="auth-marketing-headline" data-marketing-field="headline">
          {isSharedAccount
            ? t("sharedAccountHeadline")
            : (marketingCopy.authHeadline ?? marketingCopy.tagline)}
        </p>
        {(marketingCopy.authDescription ?? marketingCopy.description) ||
        marketingCopy.learnMoreUrl ? (
          <p
            className="auth-marketing-description"
            data-marketing-field="description"
          >
            {marketingCopy.authDescription ?? marketingCopy.description}
            {marketingCopy.learnMoreUrl ? (
              <>
                {" "}
                <a
                  className="auth-marketing-description-link"
                  href={marketingCopy.learnMoreUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("learnMore")}
                </a>
              </>
            ) : null}
          </p>
        ) : null}
        <div className="marketing-actions">
          <a
            className="oss-badge"
            href={githubUrl}
            target="_blank"
            rel="noreferrer"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width={16}
              height={16}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 19c-4.3 1.4 -4.3 -2.5 -6 -3m12 5v-3.5c0 -1 .1 -1.4 -.5 -2c2.8 -.3 5.5 -1.4 5.5 -6a4.6 4.6 0 0 0 -1.3 -3.2a4.2 4.2 0 0 0 -.1 -3.2s-1.1 -.3 -3.5 1.3a12.3 12.3 0 0 0 -6.2 0c-2.4 -1.6 -3.5 -1.3 -3.5 -1.3a4.2 4.2 0 0 0 -.1 3.2a4.6 4.6 0 0 0 -1.3 3.2c0 4.6 2.7 5.7 5.5 6c-.6 .6 -.6 1.2 -.5 2v3.5" />
            </svg>
            <span data-i18n="openSource">{t("openSource")}</span>
          </a>
        </div>
      </div>
    </div>
  ) : null;
  const consentBanner = (
    <ConsentBannerPanel messages={consentBannerMessagesForLocale(locale)} />
  );
  const marketingSurface = marketingCopy ? (
    <main className="auth-marketing-home" data-agent-native-marketing-home>
      <div className="auth-marketing-shell">
        <div className="split auth-marketing-layout">
          <aside className="form-panel w-full max-w-md justify-self-end">
            {authCard}
            {consentBanner}
          </aside>
          <section className="marketing-panel">
            <div className="auth-marketing-visual">{marketingContent}</div>
          </section>
        </div>
      </div>
    </main>
  ) : (
    <div className="auth-centered">
      {authCard}
      {consentBanner}
    </div>
  );
  const localePicker = (
    <div className="locale-picker">
      <button
        type="button"
        className="locale-trigger"
        id="auth-locale-trigger"
        aria-haspopup="menu"
        aria-expanded={localeMenuOpen}
        aria-controls="auth-locale-menu"
        aria-label={t("languageLabel")}
        title={t("languageLabel")}
        data-i18n-aria-label="languageLabel"
        data-i18n-title="languageLabel"
        onClick={() => setLocaleMenuOpen((open) => !open)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 5h7" />
          <path d="M7.5 4v1" />
          <path d="M9.5 5c-.8 4.4-2.6 7.2-5.5 9" />
          <path d="M5 9c1.2 2.1 3.2 3.8 6 5" />
          <path d="M13 20l4-9 4 9" />
          <path d="M14.5 17h5" />
        </svg>
      </button>
      <div
        className="locale-menu"
        id="auth-locale-menu"
        role="menu"
        aria-labelledby="auth-locale-trigger"
        hidden={!localeMenuOpen}
      >
        <button
          type="button"
          className="locale-menu-item"
          role="menuitemradio"
          aria-checked={localePreference === "system"}
          data-locale-value="system"
          onClick={() => selectLocale("system")}
        >
          <span className="locale-menu-check" aria-hidden="true">
            ✓
          </span>
          <span data-system-language>{t("systemLanguage")}</span>
        </button>
        {localeOptions.map((option) => (
          <button
            type="button"
            className="locale-menu-item"
            role="menuitemradio"
            aria-checked={localePreference === option.value}
            data-locale-value={option.value}
            key={option.value}
            onClick={() => selectLocale(option.value)}
          >
            <span className="locale-menu-check" aria-hidden="true">
              ✓
            </span>
            <span>{option.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <div
      className="auth-page hosted-sign-in"
      data-app-theme="baseline"
      data-auth-marketing={marketingCopy && !initialPrompt ? "true" : undefined}
    >
      <GridBackdrop pattern="grid" />
      <div className="auth-page-content">
        {localePicker}
        {initialPrompt ? (
          <div className="auth-centered">
            {authCard}
            {consentBanner}
          </div>
        ) : (
          marketingSurface
        )}
      </div>
    </div>
  );
}
