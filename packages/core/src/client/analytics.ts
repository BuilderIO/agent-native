import type * as amplitude from "@amplitude/analytics-browser";
import type * as Sentry from "@sentry/browser";

import { recordTrackingEvent } from "../observability/tracing.js";
import {
  AGENT_NATIVE_LIFECYCLE_EVENTS,
  AGENT_SIGNALS_PAGEVIEW_PROPERTY,
  AGENT_SIGNALS_VERSION,
  canonicalTrackingEvent,
  legacyLifecycleEvent,
  normalizeTrackingDimension,
  PAGE_LOAD_PAGEVIEW_PROPERTY,
  isWaitedActionResponse,
  SLOW_ACTION_RESPONSE_MS,
  TRACKING_EVENT_ALIAS_ID_PROPERTY,
  withCanonicalTrackingProperties,
  type AgentNativeLifecycleEventName,
} from "../shared/analytics-events.js";
import {
  ANALYTICS_CLIENT_PLATFORM_PROPERTY,
  type AnalyticsClientPlatform,
} from "../shared/analytics-platform.js";
import {
  hasAttributionSource,
  type AttributionTouch,
} from "../shared/attribution-source.js";
import { resolveLaneEndpoint } from "../shared/environment-lanes.js";
import {
  classifyErrorNoise,
  type ErrorNoiseFrame,
} from "../shared/error-noise.js";
import {
  FIRST_TOUCH_SERVER_COOKIE_NAME,
  FIRST_TOUCH_SERVER_COOKIE_VERSION,
  FIRST_TOUCH_SERVER_PATH,
  firstTouchServerExpiry,
  isSameFirstTouch,
  preferFirstTouch,
} from "../shared/first-touch-persistence.js";
import {
  llmConnectionTrackingProperties,
  type LlmConnectionStatus,
} from "../shared/llm-connection.js";
import { loadOptionalPeer } from "../shared/optional-peer.js";
import { isTestIdentityEmail } from "../shared/qa-test-email.js";
import { EXTERNAL_EMBED_WINDOW_KEY } from "../shared/route-chunk-recovery-bootstrap.js";
import { redactSecretsInValue } from "../shared/secret-redaction.js";
import { isSyntheticTrafficValue } from "../shared/test-traffic.js";
import { toPostHogExceptionProperties } from "../tracking/posthog-exception.js";
import { postAnalyticsBeacon } from "./analytics-beacon.js";
import { getAnalyticsClientPlatform } from "./analytics-platform.js";
import {
  getAnalyticsPageLoadId,
  getOrCreateAnalyticsAnonymousId,
  getOrCreateAnalyticsSessionId,
} from "./analytics-session.js";
import { agentNativePath } from "./api-path.js";
import { agentNativeApiDisabledReason } from "./api-surface.js";
import { injectedAgentNativeConfig } from "./app-config.js";
import { clientBuildId } from "./build-compatibility.js";
import { installAgentChatPageLeaveTracking } from "./chat/page-leave-telemetry.js";
import {
  consentAllowsNow,
  consentDecision,
  flushHeldConsentDecisions,
  getConsentChoice,
  whenConsentAllows,
  whenConsentDecided,
} from "./consent.js";
import { clientFailureContext } from "./failure-report.js";
import { replayEndpointFromAnalyticsEndpoint } from "./session-replay-endpoint.js";
import { scheduleAfterPaint } from "./use-after-paint.js";
export {
  clearAnalyticsSessionId,
  setAnalyticsSessionId,
} from "./analytics-session.js";
export { getAnalyticsPageLoadId };
import {
  fetchAgentEngineStatus,
  fetchAuthSessionStatus,
} from "./client-status-requests.js";
import {
  firstPartyHosts,
  installErrorCapture,
  redactSecrets,
  type CapturedExceptionEvent,
} from "./error-capture.js";
import {
  buildRecorderReport,
  recorderSentryEnabled,
  type RecorderEvent,
} from "./recorder.js";
import { currentRouteTemplate } from "./route-template.js";
import type {
  SessionReplayOptions,
  SessionReplayStartResult,
} from "./session-replay.js";
import {
  FIRST_TOUCH_QUERY_FIELDS,
  routePathname,
  scrubQueryString,
  scrubUrl,
} from "./url-scrub.js";
import {
  installWebVitals,
  type PageViewVitals,
  type WebVitalsController,
  type WebVitalsLocation,
} from "./web-vitals.js";
export { scrubUrl } from "./url-scrub.js";
export {
  addErrorBreadcrumb,
  captureException,
  captureMessage,
  isErrorCaptureInstalled,
  type CaptureExceptionContext,
  type CapturedExceptionEvent,
  type ExceptionBreadcrumb,
  type ExceptionLevel,
} from "./error-capture.js";
export type {
  SessionReplayConsoleOptions,
  SessionReplayNetworkOptions,
  SessionReplayOptions,
  SessionReplayStartResult,
  SessionReplayUrlMatcher,
} from "./session-replay.js";
export {
  getSessionReplayContext,
  getSessionReplayUrl,
} from "./session-replay-context.js";
export type {
  SessionReplayContext,
  SessionReplayLinkOptions,
} from "./session-replay-context.js";

declare global {
  interface Window {
    gtag?: (...args: any[]) => void;
    __AGENT_NATIVE_GA_GTAG__?: (...args: any[]) => void;
    __AGENT_NATIVE_SYNTHETIC_TRAFFIC__?: string;
    __AGENT_NATIVE_CONFIG__?: {
      appHomePath?: string;
      appUrl?: string;
      workspaceGatewayUrl?: string;
      workspaceOAuthOrigin?: string;
      workspaceRuntime?: boolean;
      workspaceAppPath?: string;
      workspaceAppMountPaths?: string[];
      sentryDsn?: string;
      sentryEnvironment?: string;
      deploymentEnvironment?: string;
      posthogKey?: string;
      posthogHost?: string;
      posthogErrorTracking?: boolean;
      agentNativeAnalyticsPublicKey?: string;
      agentNativeAnalyticsEndpoint?: string;
      realtime?: { transport?: string; gatewayBaseUrl?: string };
    };
  }
}

type GetDefaultProps = (
  name: string,
  properties: Record<string, unknown>,
) => Record<string, unknown>;

type PageviewTrackingState = {
  installed: boolean;
  lastPageviewKey: string | null;
  /** Pageviews scheduled but not yet emitted; flushed when the page hides. */
  pendingPageviews?: PageviewSnapshot[];
  webVitalsInstalled?: boolean;
  webVitals?: WebVitalsController | null;
};

type AppEntryTrackingState = {
  entryKey?: string | null;
  entryKeys?: Set<string>;
};

type AgentChatTrackingState = {
  seen: Map<string, number>;
};

export type ErrorCaptureConfigOptions = {
  release?: string;
  environment?: string;
  captureGlobalErrors?: boolean;
  captureUnhandledRejections?: boolean;
  maxBreadcrumbs?: number;
};

export type ConfigureTrackingOptions = {
  clientPlatform?: AnalyticsClientPlatform;
  key?: string;
  publicKey?: string;
  endpoint?: string;
  getDefaultProps?: GetDefaultProps;
  contentCapture?: boolean;
  contentCaptureForPath?: (pathname: string) => boolean;
  llmConnectionStatus?: boolean;
  authSessionRefresh?: boolean;
  pageviewTracking?: boolean;
  webVitals?: boolean;
  /**
   * Report each page by its route template (`/share/:shareId`) instead of its
   * path. Defaults to true; a public content site whose slugs are the point of
   * its analytics sets it to false. Query and hash values are scrubbed either way.
   */
  routeTemplates?: boolean;
  sessionReplay?: boolean | SessionReplayOptions;
  errorCapture?: boolean | ErrorCaptureConfigOptions;
};

export type TrackingIdentityUser = {
  id?: string;
  email?: string;
  username?: string;
  authUserId?: string;
  /**
   * The session endpoint's `testIdentity`: covers identities the deployment
   * configured, which the built-in matcher here cannot see.
   */
  testIdentity?: boolean;
};

type TrackingIdentity = {
  userId?: string;
  authUserId?: string;
  userEmail?: string;
  userName?: string;
  orgId?: string | null;
  testIdentity?: boolean;
};

let _getDefaultProps: GetDefaultProps | null = null;
let _configuredAnalyticsClientPlatform: AnalyticsClientPlatform | null = null;
let _agentNativeAnalyticsPublicKey: string | null = null;
let _agentNativeAnalyticsEndpoint: string | null = null;
let _amplitudeInitialized = false;
let _amplitudeModule: typeof amplitude | null = null;
let _amplitudeLoadPromise: Promise<typeof amplitude | null> | null = null;
let _amplitudeApiKey: string | null = null;
let _pendingAmplitudeEvents: Array<[string, Record<string, unknown>]> = [];
let _amplitudeConsent: "unasked" | "waiting" | "granted" | "revoked" =
  "unasked";
let _sentryInitialized = false;
let _sentryModule: typeof Sentry | null = null;
let _sentryLoadPromise: Promise<typeof Sentry | null> | null = null;
let _pendingSentryCaptures: Array<{
  error: unknown;
  context: ClientCaptureContext;
}> = [];
let _llmConnectionStatus: LlmConnectionStatus | null = null;
let _llmConnectionRefresh: Promise<void> | null = null;
let _llmConnectionRefreshInstalled = false;
let _llmConnectionBootRefresh: Promise<void> | null = null;
let _trackingIdentity: TrackingIdentity | null = null;
let _trackingIdentityResolved = false;
let _trackingSessionRefresh: Promise<void> | null = null;
let _trackingSessionRefreshInstalled = false;
let _sessionReplayOptions: SessionReplayOptions | null = null;
let _sessionReplayIdentitySnapshot: TrackingIdentity | null = null;
let _sessionReplayStartPromise: Promise<SessionReplayStartResult | null> | null =
  null;
let _errorCaptureInstalled = false;
let _errorCaptureDisposer: (() => void) | null = null;
let _sessionReplayModuleForCapture:
  | typeof import("./session-replay.js")
  | null = null;
let _trackingContentCaptureEnabled = true;
let _contentCaptureForPath: ((pathname: string) => boolean) | null = null;
let _routeTemplates = true;
let _pendingSentryUser: TrackingIdentityUser | null | undefined = undefined;
let _pendingSentryOrgId: string | null | undefined = undefined;

const AGENT_NATIVE_ANALYTICS_DEFAULT_ENDPOINT =
  "https://analytics.agent-native.com/track";
export const AGENT_NATIVE_EXCEPTION_EVENT_NAME = "$exception";
const PAGEVIEW_TRACKING_STATE_KEY = Symbol.for(
  "agent-native.client.pageviewTracking",
);
const APP_ENTRY_TRACKING_STATE_KEY = Symbol.for(
  "agent-native.client.appEntryTracking",
);
const AGENT_CHAT_TRACKING_STATE_KEY = Symbol.for(
  "agent-native.client.agentChatTracking",
);
const AGENT_CHAT_LIFECYCLE_DEDUPE_TTL_MS = 10 * 60 * 1_000;
const MAX_AGENT_CHAT_LIFECYCLE_DEDUPE_KEYS = 1_000;
const PAGEVIEW_STARTUP_WAIT_MS = 250;

const LLM_CONNECTION_STORAGE_KEY = "agent-native.llm_connection_status";
const LLM_CONNECTION_CACHE_TTL_MS = 5 * 60 * 1000;

const FIRST_TOUCH_STORAGE_KEY = "an_attribution";
const FIRST_TOUCH_COOKIE_NAME = "an_ft";
const APP_ENTRY_STORAGE_KEY = "agent-native.app_entry";
const APP_LAST_ENTRY_STORAGE_KEY_PREFIX = "agent-native.app_last_entry";
const MAX_APP_ENTRY_KEYS = 100;
const RETURN_USAGE_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000;
const FIRST_TOUCH_COOKIE_MAX_AGE_SECONDS = 2592000;
const FIRST_TOUCH_MAX_FIELD_LENGTH = 120;
const FIRST_TOUCH_MAX_COOKIE_BYTES = 1500;
const FIRST_TOUCH_COOKIE_FIELD_PRIORITY = [
  "gclid",
  "msclkid",
  "vector_source",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "ref",
  "via",
  "utm_content",
  "utm_term",
  "landing_path",
  "landing_referrer",
  "site_referrer",
  "site_landing_path",
  "landed_at",
] as const satisfies readonly (keyof FirstTouchAttribution)[];
const LAST_TOUCH_STORAGE_KEY = "an_last_touch";
const LAST_TOUCH_COOKIE_NAME = "an_lt";
// Small enough that both cookies still fit the signup handoff header.
const LAST_TOUCH_MAX_COOKIE_BYTES = 700;
// What a sourced visit keeps as last touch, besides its path and time.
const LAST_TOUCH_SOURCE_FIELDS = [
  "ref",
  "via",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "gclid",
  "msclkid",
  "vector_source",
  "landing_referrer",
  "site_referrer",
] as const satisfies readonly (keyof LastTouchAttribution)[];
// Which fields the cookie keeps first when they don't all fit.
const LAST_TOUCH_COOKIE_FIELD_PRIORITY = [
  "ref",
  "gclid",
  "msclkid",
  "vector_source",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "via",
  "utm_content",
  "utm_term",
  "landing_referrer",
  "site_referrer",
  "landing_path",
  "touched_at",
  "site_landing_path",
] as const satisfies readonly (keyof LastTouchAttribution)[];
// The marketing site forwards its own last touch under these names when it
// differs from the first touch it forwards as plain campaign params.
const FORWARDED_LAST_TOUCH_FIELDS = {
  last_ref: "ref",
  last_via: "via",
  last_utm_source: "utm_source",
  last_utm_medium: "utm_medium",
  last_utm_campaign: "utm_campaign",
  last_utm_content: "utm_content",
  last_utm_term: "utm_term",
  last_gclid: "gclid",
  last_msclkid: "msclkid",
  last_vector_source: "vector_source",
  last_referrer: "site_referrer",
  last_landing_path: "site_landing_path",
} as const satisfies Record<string, keyof LastTouchAttribution>;
// When the site's latest sourced visit happened, so an older site visit can't
// replace a newer one the app already has.
const FORWARDED_LAST_TOUCH_AT_PARAM = "last_at";

interface AttributionCookieSpec {
  name: string;
  maxBytes: number;
  priority: readonly string[];
}

const FIRST_TOUCH_COOKIE: AttributionCookieSpec = {
  name: FIRST_TOUCH_COOKIE_NAME,
  maxBytes: FIRST_TOUCH_MAX_COOKIE_BYTES,
  priority: FIRST_TOUCH_COOKIE_FIELD_PRIORITY,
};
const LAST_TOUCH_COOKIE: AttributionCookieSpec = {
  name: LAST_TOUCH_COOKIE_NAME,
  maxBytes: LAST_TOUCH_MAX_COOKIE_BYTES,
  priority: LAST_TOUCH_COOKIE_FIELD_PRIORITY,
};

let _firstTouchCaptured = false;
// Bounds the resend after a response race; see `syncFirstTouchToServer`.
let _firstTouchSyncsLeft = 2;
// Set when this page wrote `an_ft` or `an_lt`, which the server then writes
// again: Safari keeps a cookie page JavaScript wrote for seven days at most.
let _attributionCookieWritten = false;

export interface FirstTouchAttribution {
  ref?: string;
  via?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  gclid?: string;
  msclkid?: string;
  vector_source?: string;
  landing_path?: string;
  landing_referrer?: string;
  site_referrer?: string;
  site_landing_path?: string;
  landed_at?: string;
  capture_truncated?: string;
}

/** The latest visit that had a source; see `captureLastTouchAttribution`. */
export interface LastTouchAttribution {
  ref?: string;
  via?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  gclid?: string;
  msclkid?: string;
  vector_source?: string;
  landing_referrer?: string;
  site_referrer?: string;
  site_landing_path?: string;
  landing_path?: string;
  touched_at?: string;
  capture_truncated?: string;
}

function safeStorageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // private browsing / storage disabled — best-effort
  }
}

function safeStorageRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // coercion-ok: storage that can't be read holds nothing to remove.
  }
}

function readCachedLlmConnectionStatus(): LlmConnectionStatus | null {
  if (typeof window === "undefined") return null;
  const raw = safeStorageGet(LLM_CONNECTION_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as LlmConnectionStatus & {
      cachedAt?: number;
    };
    if (
      typeof parsed.cachedAt !== "number" ||
      Date.now() - parsed.cachedAt > LLM_CONNECTION_CACHE_TTL_MS
    ) {
      return null;
    }
    return {
      configured: parsed.configured,
      ...(typeof parsed.chatEligible === "boolean"
        ? { chatEligible: parsed.chatEligible }
        : {}),
      engine: parsed.engine,
      model: parsed.model,
      source: parsed.source,
      envVar: parsed.envVar,
    };
  } catch {
    return null;
  }
}

function cacheLlmConnectionStatus(status: LlmConnectionStatus): void {
  if (typeof window === "undefined") return;
  safeStorageSet(
    LLM_CONNECTION_STORAGE_KEY,
    JSON.stringify({ ...status, cachedAt: Date.now() }),
  );
}

function normalizeAgentEngineStatus(data: unknown): LlmConnectionStatus {
  const value = data as Record<string, unknown> | null;
  if (!value) return { configured: false };
  return {
    configured: value.configured === true,
    ...(typeof value.chatEligible === "boolean"
      ? { chatEligible: value.chatEligible }
      : {}),
    ...(value.configured === true
      ? {
          engine: typeof value.engine === "string" ? value.engine : null,
          model: typeof value.model === "string" ? value.model : null,
          source: typeof value.source === "string" ? value.source : null,
          envVar: typeof value.envVar === "string" ? value.envVar : null,
        }
      : {}),
  };
}

function refreshLlmConnectionStatus(): Promise<void> {
  if (typeof window === "undefined" || typeof fetch !== "function") {
    return Promise.resolve();
  }
  if (_llmConnectionRefresh) return _llmConnectionRefresh;
  _llmConnectionRefresh = fetchAgentEngineStatus()
    .then((result) => {
      if (result.state === "available") {
        _llmConnectionStatus = normalizeAgentEngineStatus(result.value);
        cacheLlmConnectionStatus(_llmConnectionStatus);
      } else if (!_llmConnectionStatus) {
        _llmConnectionStatus = readCachedLlmConnectionStatus();
      }
    })
    .finally(() => {
      _llmConnectionRefresh = null;
    });
  return _llmConnectionRefresh;
}

function installLlmConnectionRefresh(): void {
  if (typeof window === "undefined" || _llmConnectionRefreshInstalled) return;
  _llmConnectionRefreshInstalled = true;
  _llmConnectionStatus = readCachedLlmConnectionStatus();
  _llmConnectionBootRefresh = new Promise<void>((resolve) => {
    scheduleAfterPaint(() => {
      void Promise.race([
        refreshLlmConnectionStatus(),
        new Promise<void>((resolve) => window.setTimeout(resolve, 250)),
      ]).finally(resolve);
    });
  });
  window.addEventListener("focus", () => {
    void refreshLlmConnectionStatus();
  });
  window.addEventListener("agent-engine:configured-changed", () => {
    void refreshLlmConnectionStatus();
  });
}

function readTrackingString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function isQaTrackingIdentity(identity: TrackingIdentity | null): boolean {
  return Boolean(
    identity &&
    (identity.testIdentity === true ||
      isTestIdentityEmail(identity.userId) ||
      isTestIdentityEmail(identity.userEmail)),
  );
}

function isQaTrackingUser(user: TrackingIdentityUser | null): boolean {
  return Boolean(
    user &&
    (user.testIdentity === true ||
      isTestIdentityEmail(user.id) ||
      isTestIdentityEmail(user.email)),
  );
}

function stopSessionReplayForAuthClear(
  previousIdentity: TrackingIdentity | null,
): void {
  if (!_sessionReplayOptions?.requireSignedInUser) {
    _sessionReplayIdentitySnapshot = null;
    return;
  }
  if (!previousIdentity?.userEmail) return;
  _sessionReplayIdentitySnapshot = previousIdentity;
  void import("./session-replay.js")
    .then((mod) => mod.stopSessionReplay("auth-cleared"))
    .catch(() => {
      // Auth clearing should never fail because replay cleanup failed.
    })
    .finally(() => {
      if (_sessionReplayIdentitySnapshot === previousIdentity) {
        _sessionReplayIdentitySnapshot = null;
      }
    });
}

function clearTrackingIdentity(): void {
  const previousIdentity = _trackingIdentity;
  stopSessionReplayForAuthClear(previousIdentity);
  _trackingIdentity = null;
}

function setTrackingIdentityFromSession(data: unknown): void {
  const session = data as Record<string, unknown> | null;
  if (!session || typeof session !== "object" || session.error) {
    clearTrackingIdentity();
    return;
  }
  const email = readTrackingString(session.email);
  const canonicalAuthUserId = readTrackingString(session.authUserId);
  const authUserId = readTrackingString(session.userId);
  const userId = email || canonicalAuthUserId || authUserId;
  if (!userId) {
    clearTrackingIdentity();
    return;
  }
  const userName = readTrackingString(session.name);
  _trackingIdentity = {
    userId,
    ...(canonicalAuthUserId ? { authUserId: canonicalAuthUserId } : {}),
    ...(email ? { userEmail: email } : {}),
    ...(userName ? { userName } : {}),
    orgId: readTrackingString(session.orgId) ?? null,
    ...(session.testIdentity === true ? { testIdentity: true } : {}),
  };
}

function refreshTrackingAuthSession(): Promise<void> {
  if (typeof window === "undefined") {
    _trackingIdentityResolved = true;
    return Promise.resolve();
  }
  if (typeof fetch !== "function") return Promise.resolve();
  if (_trackingSessionRefresh) return _trackingSessionRefresh;
  _trackingSessionRefresh = fetchAuthSessionStatus()
    .then((result) => {
      if (result.state === "available") {
        setTrackingIdentityFromSession(result.value);
        _trackingIdentityResolved = true;
      }
    })
    .finally(() => {
      _trackingSessionRefresh = null;
    });
  return _trackingSessionRefresh;
}

function installTrackingAuthSessionRefresh(): void {
  if (typeof window === "undefined" || _trackingSessionRefreshInstalled) return;
  _trackingSessionRefreshInstalled = true;
  void refreshTrackingAuthSession();
  window.addEventListener("focus", () => {
    void refreshTrackingAuthSession();
  });
}

function applyTrackingIdentity(
  properties: Record<string, unknown>,
  identity: TrackingIdentity | null = _trackingIdentity,
): Record<string, unknown> {
  let next = { ...properties };
  delete next.auth_user_id;
  delete next.authUserId;
  if (!identity) return next;
  const assign = (key: string, value: unknown) => {
    if (value !== undefined && value !== null && next[key] === undefined) {
      next[key] = value;
    }
  };
  assign("userId", identity.userId);
  assign("userEmail", identity.userEmail);
  assign("userName", identity.userName);
  assign("orgId", identity.orgId);
  return next;
}

function getTrackingUserId(): string | undefined {
  return _trackingIdentity?.userId;
}

function getTrackingAuthUserId(): string | undefined {
  return _trackingIdentity?.authUserId;
}

export function getAnalyticsIdentityKey(): string | undefined {
  return getTrackingUserId() || getOrCreateAnonymousId();
}

export async function resolveAnalyticsIdentityKey(): Promise<
  string | undefined
> {
  if (!_trackingIdentityResolved) {
    await (_trackingSessionRefresh ?? refreshTrackingAuthSession());
  }
  return _trackingIdentityResolved ? getAnalyticsIdentityKey() : undefined;
}

function getOrCreateAnonymousId(): string | undefined {
  return getOrCreateAnalyticsAnonymousId();
}

export function getAnalyticsAnonymousId(): string | undefined {
  return getOrCreateAnonymousId();
}

function getOrCreateSessionId(): string | undefined {
  return getOrCreateAnalyticsSessionId();
}

export function getAnalyticsSessionId(): string | undefined {
  return getOrCreateSessionId();
}

function pagePath(pathname: string): string {
  return _routeTemplates ? routePathname(pathname) : pathname;
}

function truncateFirstTouchField(value: string | null | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.slice(0, FIRST_TOUCH_MAX_FIELD_LENGTH);
}

function scrubReferrerHost(referrer: string | undefined): string {
  if (!referrer) return "";
  try {
    const url = new URL(referrer);
    const host = url.host;
    if (!host) return "";
    if (
      typeof window !== "undefined" &&
      host.toLowerCase() === window.location.host.toLowerCase()
    ) {
      return "";
    }
    return truncateFirstTouchField(host);
  } catch {
    return "";
  }
}

function hasLandingSource(params: URLSearchParams): boolean {
  return [
    ...FIRST_TOUCH_QUERY_FIELDS,
    ...Object.keys(FORWARDED_LAST_TOUCH_FIELDS),
  ].some((field) => truncateFirstTouchField(params.get(field)));
}

function readLandingParams(landingSearch: string | undefined): {
  params: URLSearchParams | null;
  continued: boolean;
} {
  try {
    const own = new URLSearchParams(window.location.search);
    if (landingSearch === undefined || hasLandingSource(own)) {
      return { params: own, continued: false };
    }
    const continued = new URLSearchParams(landingSearch);
    return hasLandingSource(continued)
      ? { params: continued, continued: true }
      : { params: own, continued: false };
  } catch {
    return { params: null, continued: false };
  }
}

function buildFirstTouchAttribution(
  landingPathname: string,
  params: URLSearchParams | null,
): FirstTouchAttribution {
  const attribution: FirstTouchAttribution = {};
  if (params) {
    for (const field of FIRST_TOUCH_QUERY_FIELDS) {
      const value = truncateFirstTouchField(params.get(field));
      if (value) attribution[field] = value;
    }
  }
  const landingPath = truncateFirstTouchField(pagePath(landingPathname));
  if (landingPath) attribution.landing_path = landingPath;
  const landingReferrer =
    typeof document !== "undefined" ? scrubReferrerHost(document.referrer) : "";
  if (landingReferrer) attribution.landing_referrer = landingReferrer;
  attribution.landed_at = new Date().toISOString();
  return attribution;
}

function readAttributionCookie(cookieName: string): string | null {
  if (typeof document === "undefined") return null;
  try {
    const cookies = document.cookie ? document.cookie.split(";") : [];
    for (const part of cookies) {
      const eq = part.indexOf("=");
      if (eq === -1) continue;
      const name = part.slice(0, eq).trim();
      if (name === cookieName) {
        return part.slice(eq + 1).trim();
      }
    }
  } catch {
    // document.cookie can throw in sandboxed iframes — best-effort.
  }
  return null;
}

function attributionCookieAssignment(
  cookieName: string,
  encodedValue: string,
): string {
  return (
    `${cookieName}=${encodedValue}; path=/; ` +
    `max-age=${FIRST_TOUCH_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`
  );
}

function fitAttributionCookieValue(
  value: string,
  spec: AttributionCookieSpec,
): string {
  const source = JSON.parse(value) as Record<string, unknown>;
  const compact: Record<string, string> = {};
  let truncated = false;
  const fits = (encoded: string) =>
    attributionCookieAssignment(spec.name, encoded).length <= spec.maxBytes;

  for (const field of spec.priority) {
    const rawValue = source[field];
    if (typeof rawValue !== "string" || !rawValue) continue;
    const candidate = {
      ...compact,
      [field]: rawValue.slice(0, FIRST_TOUCH_MAX_FIELD_LENGTH),
    };
    if (fits(encodeURIComponent(JSON.stringify(candidate)))) {
      compact[field] = candidate[field];
    } else {
      truncated = true;
    }
  }

  if (truncated) {
    compact.capture_truncated = "1";
    // Keep the auth handoff under its 4 KB header limit after re-encoding.
    for (const field of [...spec.priority].reverse()) {
      const encoded = encodeURIComponent(JSON.stringify(compact));
      if (fits(encoded)) return encoded;
      delete compact[field];
    }
  }

  const encoded = encodeURIComponent(JSON.stringify(compact));
  if (!fits(encoded)) {
    throw new Error(`Attribution exceeded the ${spec.name} cookie budget`);
  }
  return encoded;
}

function writeAttributionCookie(
  value: string,
  spec: AttributionCookieSpec,
): void {
  if (typeof document === "undefined") return;
  const encodedValue = fitAttributionCookieValue(value, spec);
  try {
    document.cookie = attributionCookieAssignment(spec.name, encodedValue);
    _attributionCookieWritten = true;
  } catch {
    // best-effort
  }
}

function storeAttribution(
  storageKey: string,
  spec: AttributionCookieSpec,
  attribution: object,
): void {
  const json = JSON.stringify(attribution);
  safeStorageSet(storageKey, json);
  writeAttributionCookie(json, spec);
}

/**
 * Restore a cookie that expired or was cleared from its stored value, so the
 * signup boundary still sees it.
 */
function backfillAttributionCookie(
  storageKey: string,
  spec: AttributionCookieSpec,
): void {
  if (readAttributionCookie(spec.name)) return;
  const stored = safeStorageGet(storageKey);
  if (!stored) return;
  try {
    writeAttributionCookie(stored, spec);
  } catch {
    // coercion-ok: localStorage still holds the value; only this page's
    // signup handoff goes without it.
  }
}

/** Remove every stored touch, in storage and cookies. */
function clearStoredAttribution(): void {
  safeStorageRemove(FIRST_TOUCH_STORAGE_KEY);
  safeStorageRemove(LAST_TOUCH_STORAGE_KEY);
  if (typeof document === "undefined") return;
  for (const name of [
    FIRST_TOUCH_COOKIE_NAME,
    LAST_TOUCH_COOKIE_NAME,
    FIRST_TOUCH_SERVER_COOKIE_NAME,
  ]) {
    try {
      document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
    } catch {
      // coercion-ok: a sandboxed iframe can't read or write cookies, so
      // there is none here to clear.
    }
  }
}

/** The year-long copy our server keeps in `an_fts`. */
function readServerFirstTouch(): FirstTouchAttribution | null {
  const touch = readAttributionCookieValue<
    FirstTouchAttribution & { v?: string }
  >(FIRST_TOUCH_SERVER_COOKIE_NAME);
  if (!touch || touch.v !== FIRST_TOUCH_SERVER_COOKIE_VERSION) return null;
  const { v: _version, ...firstTouch } = touch;
  return firstTouch;
}

/**
 * The browser's own copies: localStorage, then the 30-day `an_ft` cookie. A
 * visit more than a year old no longer counts, or the cookie it's copied back
 * into would keep it going.
 */
function readLocalFirstTouch(): FirstTouchAttribution | null {
  const touch = readStoredAttribution<FirstTouchAttribution>(
    FIRST_TOUCH_STORAGE_KEY,
    FIRST_TOUCH_COOKIE_NAME,
  );
  return touch && firstTouchServerExpiry(touch) ? touch : null;
}

/**
 * The server writes `an_lt` again from each request's cookies, so a slow
 * response from an older page can put back an older last touch. The newest
 * one is in localStorage. Returns whether it had to write it back.
 */
function restoreNewestLastTouchCookie(): boolean {
  const stored = safeStorageGet(LAST_TOUCH_STORAGE_KEY);
  const newest = parseAttribution<LastTouchAttribution>(stored);
  if (!stored || !newest) return false;
  const cookie = readAttributionCookieValue<LastTouchAttribution>(
    LAST_TOUCH_COOKIE_NAME,
  );
  if (
    Date.parse(cookie?.touched_at ?? "") >= Date.parse(newest.touched_at ?? "")
  ) {
    return false;
  }
  writeAttributionCookie(stored, LAST_TOUCH_COOKIE);
  return true;
}

/**
 * Ask our server to keep `firstTouch` in its year-long cookie, unless it
 * already holds that visit and this page wrote no attribution cookie; the
 * same request has the server write `an_ft` and `an_lt` again. Two tabs can each send a touch before either
 * response lands, and the later response wins the cookie, so when ours
 * leaves a worse touch there than this browser holds, send the better one
 * again. Until the server holds it, signup still reads `an_ft`.
 */
function isExternalEmbed(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(
      (window as unknown as Record<string, unknown>)[EXTERNAL_EMBED_WINDOW_KEY],
    )
  );
}

function syncFirstTouchToServer(firstTouch: FirstTouchAttribution): void {
  if (
    !_attributionCookieWritten &&
    isSameFirstTouch(readServerFirstTouch(), firstTouch)
  ) {
    return;
  }
  // An embed that must not call our API (the Builder shell canvas) keeps only
  // the browser's copies. So does an app running in an MCP host's panel: its
  // requests go to our origin without cookies, so the server refuses them and
  // could not set this cookie anyway.
  if (agentNativeApiDisabledReason() || isExternalEmbed()) return;
  if (_firstTouchSyncsLeft <= 0 || typeof fetch !== "function") return;
  _firstTouchSyncsLeft -= 1;
  _attributionCookieWritten = false;
  void fetch(agentNativePath(FIRST_TOUCH_SERVER_PATH), {
    method: "POST",
    credentials: "same-origin",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ firstTouch }),
  })
    .then(async (response) => {
      if (!response.ok) return;
      const result = (await response.json()) as { reason?: string };
      // The visitor may have rejected while this request was out.
      if (
        result.reason === "consent_required" ||
        !consentAllowsNow("targeting")
      ) {
        clearStoredAttribution();
        return;
      }
      // Written back by page JavaScript, Safari would keep it a week.
      const repaired = restoreNewestLastTouchCookie();
      const server = readServerFirstTouch();
      const local = readLocalFirstTouch();
      if (!server) return;
      if (isSameFirstTouch(server, local)) {
        if (repaired && local) syncFirstTouchToServer(local);
        return;
      }
      if (preferFirstTouch(server, local) === server) {
        storeAttribution(FIRST_TOUCH_STORAGE_KEY, FIRST_TOUCH_COOKIE, server);
      } else if (local) {
        syncFirstTouchToServer(local);
      }
    })
    .catch(() => {
      // coercion-ok: the 30-day `an_ft` cookie still carries first touch to
      // signup; the next page load tries again.
    });
}

/**
 * Capture the visitor's referral attribution once per page load, into
 * `localStorage`, a first-party cookie the signup boundary reads, and the
 * server's year-long copy. Fully defensive and SSR-safe — any failure is
 * swallowed so it can never break app boot.
 *
 * First touch (`an_attribution` / `an_ft` / `an_fts`) is the first visit that
 * said where this person came from, else the first visit; see
 * `preferFirstTouch`. Without that, an untagged first visit would hide every
 * tagged visit after it. When the browser's copies are gone, as Safari clears
 * them, the server's copy restores them.
 */
function captureFirstTouchAttribution(
  options: CaptureAttributionOptions = {},
): void {
  if (_firstTouchCaptured) return;
  _firstTouchCaptured = true;
  if (typeof window === "undefined") return;
  try {
    // Read the visit now: the URL can change before the visitor consents.
    const { params, continued } = readLandingParams(options.landingSearch);
    const current = buildFirstTouchAttribution(
      options.landingPath ?? window.location.pathname,
      params,
    );
    const forwarded = readForwardedLastTouch(params);
    const forwardedAt = readForwardedLastTouchAt(params);
    // Where the banner applies, nothing is stored until the visitor accepts
    // targeting cookies, and a later "reject" clears it again.
    whenConsentAllows(
      "targeting",
      () => storeTouches(current, forwarded, forwardedAt),
      { optimistic: !continued, revoke: clearStoredAttribution },
    );
  } catch {
    // coercion-ok: attribution is best-effort telemetry; never let it break
    // boot.
  }
}

function storeTouches(
  current: FirstTouchAttribution,
  forwarded: LastTouchAttribution | null,
  forwardedAt: string | undefined,
): void {
  try {
    const local = readLocalFirstTouch();
    // The same visit in both keeps the local copy, which was never trimmed.
    const firstTouch = preferFirstTouch(
      preferFirstTouch(local, readServerFirstTouch()),
      current,
    )!;
    if (firstTouch === local) {
      backfillAttributionCookie(FIRST_TOUCH_STORAGE_KEY, FIRST_TOUCH_COOKIE);
    } else {
      storeAttribution(FIRST_TOUCH_STORAGE_KEY, FIRST_TOUCH_COOKIE, firstTouch);
    }
    captureLastTouchAttribution(current, forwarded, forwardedAt);
    syncFirstTouchToServer(firstTouch);
  } catch {
    // Attribution is best-effort telemetry; never let it break boot.
  }
}

/**
 * Last touch (`an_last_touch` / `an_lt`) is the latest visit that had a
 * source. When the marketing site forwards its own last touch, that visit is
 * the one to keep, not the site's first touch riding on the same link. A site
 * visit keeps the time it happened, and loses to a newer visit the app has
 * already recorded.
 */
function captureLastTouchAttribution(
  current: FirstTouchAttribution,
  forwarded: LastTouchAttribution | null,
  forwardedAt: string | undefined,
): void {
  const source = forwarded ?? (hasAttributionSource(current) ? current : null);
  const existing = getLastTouchAttribution();
  const existingAt = Date.parse(existing?.touched_at ?? "");
  if (
    !source ||
    (forwardedAt &&
      hasAttributionSource(existing) &&
      existingAt > Date.parse(forwardedAt))
  ) {
    backfillAttributionCookie(LAST_TOUCH_STORAGE_KEY, LAST_TOUCH_COOKIE);
    return;
  }
  const lastTouch: LastTouchAttribution = {};
  for (const field of LAST_TOUCH_SOURCE_FIELDS) {
    const value = source[field];
    if (value) lastTouch[field] = value;
  }
  // As for first touch, `landing_path` is where the visitor entered this app
  // and `site_landing_path` the marketing-site page the touch landed on.
  if (current.landing_path) lastTouch.landing_path = current.landing_path;
  if (source.site_landing_path) {
    lastTouch.site_landing_path = source.site_landing_path;
  }
  lastTouch.touched_at = forwardedAt ?? current.landed_at;
  storeAttribution(LAST_TOUCH_STORAGE_KEY, LAST_TOUCH_COOKIE, lastTouch);
}

function readForwardedLastTouchAt(
  params: URLSearchParams | null,
): string | undefined {
  const raw = params?.get(FORWARDED_LAST_TOUCH_AT_PARAM);
  const time = Date.parse(raw ?? "");
  // A visit can't be in the future; a bad clock or value means "now".
  if (!Number.isFinite(time) || time > Date.now()) return undefined;
  return new Date(time).toISOString();
}

function readForwardedLastTouch(
  params: URLSearchParams | null,
): LastTouchAttribution | null {
  if (!params) return null;
  const forwarded: LastTouchAttribution = {};
  for (const [param, field] of Object.entries(FORWARDED_LAST_TOUCH_FIELDS)) {
    const value = truncateFirstTouchField(params.get(param));
    if (value) forwarded[field] = value;
  }
  return hasAttributionSource(forwarded) ? forwarded : null;
}

function parseAttribution<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    // Every field is a string; a corrupted non-string one would make source
    // detection throw, so it is dropped like any unreadable value.
    const touch: Record<string, string> = {};
    for (const [field, value] of Object.entries(parsed)) {
      if (typeof value === "string") touch[field] = value;
    }
    return touch as T;
  } catch {
    // coercion-ok: an unparseable value holds no touch; the caller tries the
    // next source.
    return null;
  }
}

function readAttributionCookieValue<T>(cookieName: string): T | null {
  const cookie = readAttributionCookie(cookieName);
  if (!cookie) return null;
  try {
    return parseAttribution<T>(decodeURIComponent(cookie));
  } catch {
    // coercion-ok: a malformed cookie encoding holds no touch.
    return null;
  }
}

/**
 * The stored touch, unless only its cookie says where the visitor came from:
 * storage can be blocked, cleared, or hold an unreadable or empty value. The
 * cookie is what signup reads, so a source that survives only there still
 * counts, and capture must not overwrite it as if this were a first visit.
 */
function readStoredAttribution<T extends AttributionTouch>(
  storageKey: string,
  cookieName: string,
): T | null {
  if (typeof window === "undefined") return null;
  const stored = parseAttribution<T>(safeStorageGet(storageKey));
  if (hasAttributionSource(stored)) return stored;
  const cookie = readAttributionCookieValue<T>(cookieName);
  return hasAttributionSource(cookie) ? cookie : (stored ?? cookie);
}

export function getFirstTouchAttribution(): FirstTouchAttribution | null {
  if (typeof window === "undefined") return null;
  return preferFirstTouch(readLocalFirstTouch(), readServerFirstTouch());
}

export function getLastTouchAttribution(): LastTouchAttribution | null {
  return readStoredAttribution<LastTouchAttribution>(
    LAST_TOUCH_STORAGE_KEY,
    LAST_TOUCH_COOKIE_NAME,
  );
}

export interface CaptureAttributionOptions {
  /**
   * The app path this visit entered, when the page isn't it. The sign-in page
   * stands in front of the path the visitor asked for, and `landing_path`
   * must name that path, not the sign-in page.
   */
  landingPath?: string;
  /**
   * That path's query string. A visitor sent to the sign-in page brings the
   * query of the page they asked for, with its `utm_*` fields, only inside
   * the continuation. It is read only when the page's own query has no source
   * field, so a link straight to the sign-in page keeps its own.
   */
  landingSearch?: string;
}

/**
 * Store the visitor's first and last touch now instead of in
 * `configureTracking()`, for a page that reads them before tracking starts,
 * or that never starts tracking, like the sign-in page. It runs once per page
 * load, so tracking's own capture is then a no-op.
 */
export function captureAttribution(
  options: CaptureAttributionOptions = {},
): void {
  if (isSyntheticBrowserTraffic()) return;
  captureFirstTouchAttribution(options);
}

function isLocalAnalyticsHostname(hostname: string | undefined): boolean {
  const h = (hostname || "").toLowerCase();
  return (
    h === "localhost" ||
    h === "127.0.0.1" ||
    h === "::1" ||
    h === "[::1]" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local")
  );
}

function isSyntheticBrowserTraffic(): boolean {
  return (
    typeof window !== "undefined" &&
    isSyntheticTrafficValue(window.__AGENT_NATIVE_SYNTHETIC_TRAFFIC__)
  );
}

/**
 * Amplitude keeps its device id in a cookie on the widest domain it can set,
 * and its marketing touch and unsent events beside it, all named from the
 * API key. A reject clears them at every level of this host.
 */
function clearAmplitudeStorage(apiKey: string): void {
  const key = apiKey.slice(0, 10);
  const names = [
    `AMP_${key}`,
    `AMP_MKTG_${key}`,
    `AMP_MKTG_ORIGINAL_${key}`,
    `AMP_unsent_${key}`,
    `amp_${apiKey.slice(0, 6)}`,
  ];
  try {
    const labels = window.location.hostname.split(".");
    const domains = [""];
    for (let i = 0; i < labels.length - 1; i += 1) {
      domains.push(`; domain=.${labels.slice(i).join(".")}`);
    }
    for (const name of names) {
      for (const domain of domains) {
        document.cookie = `${name}=; path=/; max-age=0${domain}`;
      }
    }
  } catch {
    // coercion-ok: a sandboxed iframe can't read or write cookies, so
    // Amplitude stored none here.
  }
  for (const name of names) safeStorageRemove(name);
}

function ensureAmplitude(): boolean {
  if (isSyntheticBrowserTraffic()) return false;
  const key = (import.meta.env as Record<string, string | undefined>)
    ?.VITE_AMPLITUDE_API_KEY;
  if (!key) return false;
  _amplitudeApiKey = key;
  if (_amplitudeConsent !== "granted") {
    if (_amplitudeConsent === "unasked") {
      _amplitudeConsent = "waiting";
      // Amplitude keeps a device id in the browser, so where the banner
      // applies it waits for performance cookies.
      whenConsentAllows(
        "performance",
        () => {
          _amplitudeConsent = "granted";
          // Held before the region answered: with a choice on record, the
          // visitor had to choose, so what came before it never goes out.
          if (getConsentChoice()) _pendingAmplitudeEvents = [];
          _amplitudeModule?.setOptOut(false);
          ensureAmplitude();
        },
        {
          revoke: () => {
            _amplitudeConsent = "revoked";
            _pendingAmplitudeEvents = [];
            _amplitudeModule?.setOptOut(true);
            // A later accept starts a new device id, not the one in memory.
            _amplitudeModule?.reset();
            clearAmplitudeStorage(key);
          },
        },
      );
    }
    return false;
  }
  if (_amplitudeInitialized) return true;
  if (_amplitudeLoadPromise) return false;

  _amplitudeLoadPromise = loadOptionalPeer(
    "@amplitude/analytics-browser",
    () => import("@amplitude/analytics-browser"),
  )
    .then((module) => {
      // A reject while the SDK loaded: the next accept initializes it.
      if (_amplitudeConsent !== "granted") return null;
      module.init(key, { autocapture: false });
      _amplitudeModule = module;
      _amplitudeInitialized = true;
      for (const [name, properties] of _pendingAmplitudeEvents) {
        module.track(name, properties);
      }
      _pendingAmplitudeEvents = [];
      return module;
    })
    .catch((error: unknown) => {
      _pendingAmplitudeEvents = [];
      console.error("[agent-native] Browser analytics failed to load.", error);
      return null;
    })
    .finally(() => {
      _amplitudeLoadPromise = null;
    });
  return false;
}

/**
 * True when browser events reach the Agent-Native analytics sink that the
 * first-party dashboards read: a public key is configured and the host is not
 * local. `getAnalyticsAnonymousId()` returns an id regardless, so experiments
 * must check this before assigning an arm they could never measure.
 */
export function isAgentNativeAnalyticsConfigured(): boolean {
  if (typeof window === "undefined") return false;
  if (isLocalAnalyticsHostname(window.location.hostname)) return false;
  return Boolean(
    _agentNativeAnalyticsPublicKey ||
    window.__AGENT_NATIVE_CONFIG__?.agentNativeAnalyticsPublicKey ||
    (import.meta.env as Record<string, string | undefined>)
      ?.VITE_AGENT_NATIVE_ANALYTICS_PUBLIC_KEY,
  );
}

function hasBrowserTrackingDestination(): boolean {
  const env = import.meta.env as Record<string, string | undefined>;
  return Boolean(
    _agentNativeAnalyticsPublicKey ||
    window.__AGENT_NATIVE_CONFIG__?.agentNativeAnalyticsPublicKey ||
    env.VITE_AGENT_NATIVE_ANALYTICS_PUBLIC_KEY ||
    env.VITE_AMPLITUDE_API_KEY,
  );
}

function sentryFramesInnermostFirst(
  value: Sentry.Exception,
): ErrorNoiseFrame[] {
  // Sentry orders frames oldest first; the shared rules read them like V8 does.
  return [...(value.stacktrace?.frames ?? [])].reverse().map((frame) => ({
    function: frame.function ?? undefined,
    filename: frame.filename ?? frame.abs_path,
    lineno: frame.lineno,
    colno: frame.colno,
  }));
}

// Sentry's `beforeSend` is a second door to the same noise: it applies the one
// shared rule set (`shared/error-noise`) rather than keeping a list of its own.
function shouldDropBrowserSentryNoise(event: Sentry.Event): boolean {
  const taggedUrl =
    typeof event.tags?.url === "string" ? event.tags.url : undefined;
  const requestUrl = event.request?.url ?? taggedUrl ?? "";
  const breadcrumbText = (event.breadcrumbs ?? [])
    .map((crumb) => {
      const data = crumb.data as Record<string, unknown> | undefined;
      return [
        crumb.category,
        crumb.message,
        typeof data?.url === "string" ? data.url : "",
      ].join(" ");
    })
    .join(" ");
  const tags: Record<string, string> = {};
  for (const [key, tag] of Object.entries(event.tags ?? {})) {
    if (typeof tag === "string") tags[key] = tag;
  }
  // `values` is the linked-error chain, causes first: the last entry is the
  // exception that was thrown. A noisy cause (Safari's stackless `Load failed`)
  // under a first-party wrapper is a first-party error, not noise.
  const primary = event.exception?.values?.at(-1);
  if (!primary) return false;
  return classifyErrorNoise({
    surface: "browser",
    type: primary.type,
    value: primary.value,
    frames: sentryFramesInnermostFirst(primary),
    pageUrl: requestUrl,
    contextText: `${requestUrl} ${breadcrumbText}`,
    tags,
    firstPartyHosts: firstPartyHosts(),
  }).drop;
}

// Sentry keeps 100 breadcrumbs by default; the attachment carries the whole report.
const SENTRY_RECORDER_BREADCRUMBS = 100;

function recorderBreadcrumb(recorded: RecorderEvent): Sentry.Breadcrumb {
  const { t: _t, at, type, name, data: _data, ...outcome } = recorded;
  return {
    category: `recorder.${type}`,
    message: [
      name,
      outcome.ok === undefined ? undefined : outcome.ok ? "ok" : "failed",
      outcome.status,
      outcome.errorCode,
      outcome.ms === undefined ? undefined : `${outcome.ms}ms`,
    ]
      .filter((part) => part !== undefined)
      .join(" "),
    level:
      type === "error" || (type === "toast" && name === "error")
        ? "error"
        : type === "toast" || outcome.ok === false
          ? "warning"
          : "info",
    timestamp: at / 1000,
    data: outcome,
  };
}

function addRecorderContext(
  event: Sentry.ErrorEvent,
  hint: Sentry.EventHint,
): void {
  if (!recorderSentryEnabled()) return;
  const report = buildRecorderReport("error");
  if (report.events.length > 0) {
    event.breadcrumbs = [
      ...(event.breadcrumbs ?? []),
      ...report.events
        .slice(-SENTRY_RECORDER_BREADCRUMBS)
        .map(recorderBreadcrumb),
    ].sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0));
  }
  hint.attachments = [
    ...(hint.attachments ?? []),
    {
      filename: "recorder.json",
      data: JSON.stringify(report),
      contentType: "application/json",
    },
  ];
}

function firstNonEmpty(...values: Array<string | undefined>): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return "";
}

function resolveClientSentryDsnFromKeyProject(
  env: Record<string, string | undefined>,
): string | undefined {
  const key = firstNonEmpty(env.VITE_SENTRY_CLIENT_KEY);
  const projectId = firstNonEmpty(env.VITE_SENTRY_PROJECT_ID);
  const host = firstNonEmpty(env.VITE_SENTRY_INGEST_HOST);
  if (!key || !projectId || !host) return undefined;
  return `https://${key}@${host}/${projectId}`;
}

function getClientSentryDsn(): string | undefined {
  const env = (import.meta.env as Record<string, string | undefined>) ?? {};
  return (
    env.VITE_SENTRY_CLIENT_DSN ||
    env.VITE_SENTRY_DSN ||
    window.__AGENT_NATIVE_CONFIG__?.sentryDsn ||
    resolveClientSentryDsnFromKeyProject(env)
  );
}

function resolveClientDeploymentEnvironment(): string {
  const env = (import.meta.env as Record<string, string | undefined>) ?? {};
  return (
    window.__AGENT_NATIVE_CONFIG__?.deploymentEnvironment ||
    injectedAgentNativeConfig().deployment?.environment ||
    env.VITE_AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT ||
    env.VITE_SENTRY_ENVIRONMENT ||
    window.__AGENT_NATIVE_CONFIG__?.sentryEnvironment ||
    env.MODE ||
    "production"
  );
}

function resolveClientRelease(): string {
  return `agent-native-client@${clientBuildId() || "development"}`;
}

function captureWithSentry(
  module: typeof Sentry,
  error: unknown,
  context: ClientCaptureContext,
): string | undefined {
  return module.withScope((scope) => {
    if (context.tags) {
      for (const [k, v] of Object.entries(context.tags)) {
        if (typeof v === "string") scope.setTag(k, v);
      }
    }
    if (context.extra) {
      for (const [k, v] of Object.entries(context.extra)) {
        if (v !== undefined) scope.setExtra(k, v);
      }
    }
    if (context.contexts) {
      for (const [k, v] of Object.entries(context.contexts)) {
        scope.setContext(k, v);
      }
    }
    return module.captureException(error);
  });
}

function redactSentryValue<T>(value: T): T {
  return redactSecretsInValue(value, { placeholder: "<redacted>" }) as T;
}

// Sentry gathers exception text, breadcrumbs and extras itself, so none of it
// has passed through the capture redactor.
function redactBrowserSentryEvent(event: Sentry.Event): void {
  for (const exception of event.exception?.values ?? []) {
    if (typeof exception.value === "string") {
      exception.value = redactSecrets(exception.value);
    }
  }
  if (typeof event.message === "string") {
    event.message = redactSecrets(event.message);
  }
  if (event.extra) event.extra = redactSentryValue(event.extra);
  if (event.contexts) event.contexts = redactSentryValue(event.contexts);
  if (event.tags) event.tags = redactSentryValue(event.tags);
  if (event.request?.query_string !== undefined) {
    event.request.query_string =
      scrubQueryString(event.request.query_string) ?? "";
  }
  for (const crumb of event.breadcrumbs ?? []) {
    if (typeof crumb.message === "string") {
      crumb.message = redactSecrets(crumb.message);
    }
    if (crumb.data) crumb.data = redactSentryValue(crumb.data);
  }
}

function ensureSentry(loadWithoutDsn = false): void {
  if (isSyntheticBrowserTraffic()) return;
  if (_sentryInitialized || _sentryLoadPromise) return;
  const dsn = getClientSentryDsn();
  if (!dsn && !loadWithoutDsn) return;
  _sentryLoadPromise = loadOptionalPeer(
    "@sentry/browser",
    () => import("@sentry/browser"),
  )
    .then((module) => {
      _sentryModule = module;
      if (!dsn) {
        for (const pending of _pendingSentryCaptures) {
          captureWithSentry(module, pending.error, pending.context);
        }
        _pendingSentryCaptures = [];
        return module;
      }
      module.init({
        dsn,
        environment: resolveClientDeploymentEnvironment(),
        release: resolveClientRelease(),
        beforeSend(event, hint = {}) {
          if (isSyntheticBrowserTraffic()) return null;
          event.tags = {
            ...event.tags,
            deployment_environment: resolveClientDeploymentEnvironment(),
          };
          if (shouldDropBrowserSentryNoise(event)) {
            return null;
          }
          if (event.request?.url) {
            event.request.url =
              scrubUrl(event.request.url, { routePath: _routeTemplates }) ?? "";
          }
          if (Array.isArray(event.breadcrumbs)) {
            for (const crumb of event.breadcrumbs) {
              if (crumb && typeof crumb === "object" && "data" in crumb) {
                const data = crumb.data as Record<string, unknown> | undefined;
                if (data && typeof data.url === "string") {
                  data.url = scrubUrl(data.url, { routePath: _routeTemplates });
                }
                if (data && typeof data.from === "string") {
                  data.from = scrubUrl(data.from, {
                    routePath: _routeTemplates,
                  });
                }
                if (data && typeof data.to === "string") {
                  data.to = scrubUrl(data.to, { routePath: _routeTemplates });
                }
              }
            }
          }
          redactBrowserSentryEvent(event);
          addRecorderContext(event, hint);
          return event;
        },
      });
      module.setTag("runtime", "browser");
      module.setTag(
        "deployment_environment",
        resolveClientDeploymentEnvironment(),
      );
      _sentryInitialized = true;
      if (_pendingSentryUser !== undefined) {
        module.setUser(_pendingSentryUser);
        _pendingSentryUser = undefined;
      }
      if (_pendingSentryOrgId !== undefined) {
        module.setTag("orgId", _pendingSentryOrgId);
        _pendingSentryOrgId = undefined;
      }
      for (const pending of _pendingSentryCaptures) {
        captureWithSentry(module, pending.error, pending.context);
      }
      _pendingSentryCaptures = [];
      return module;
    })
    .catch((error: unknown) => {
      console.error("[agent-native] Browser Sentry failed to load.", error);
      return null;
    })
    .finally(() => {
      _sentryLoadPromise = null;
    });
}

export function setSentryUser(
  user: TrackingIdentityUser | null,
  orgId?: string | null,
): void {
  const previousIdentity = _trackingIdentity;
  const suppressTracking = isQaTrackingUser(user);
  let shouldRetryReplay = false;
  let sentryUser: TrackingIdentityUser | null = null;
  if (user) {
    sentryUser = {
      id: user.id,
      email: user.email,
      username: user.username,
    };
    const userId = user.email || user.id;
    if (userId) {
      const authUserId = readTrackingString(user.authUserId);
      _trackingIdentity = {
        userId,
        ...(authUserId ? { authUserId } : {}),
        ...(user.email ? { userEmail: user.email } : {}),
        ...(user.username ? { userName: user.username } : {}),
        orgId: orgId ?? null,
        ...(user.testIdentity === true ? { testIdentity: true } : {}),
      };
    } else {
      clearTrackingIdentity();
    }
    shouldRetryReplay = Boolean(user.email) && !suppressTracking;
  } else {
    clearTrackingIdentity();
  }
  if (suppressTracking) {
    _pendingSentryCaptures = [];
    stopSessionReplayForAuthClear(previousIdentity);
  }
  _trackingIdentityResolved = true;
  if (
    shouldRetryReplay &&
    _trackingContentCaptureEnabled &&
    _sessionReplayOptions?.requireSignedInUser
  ) {
    void startConfiguredSessionReplay(_sessionReplayOptions);
  }
  if (_sentryInitialized && _sentryModule) {
    _sentryModule.setUser(suppressTracking ? null : sentryUser);
    if (orgId !== undefined) {
      _sentryModule.setTag("orgId", orgId ?? null);
    }
    return;
  }
  _pendingSentryUser = suppressTracking ? null : sentryUser;
  if (orgId !== undefined) {
    _pendingSentryOrgId = orgId ?? null;
  }
}

export function setTrackingIdentity(
  user: TrackingIdentityUser | null,
  orgId?: string | null,
): void {
  setSentryUser(user, orgId);
}

export interface ClientCaptureContext {
  tags?: Record<string, string | undefined>;
  extra?: Record<string, unknown>;
  contexts?: Record<string, Record<string, unknown>>;
}

export function captureClientException(
  error: unknown,
  context: ClientCaptureContext = {},
): string | undefined {
  if (typeof window === "undefined") return undefined;
  if (isSyntheticBrowserTraffic()) return undefined;
  if (isQaTrackingIdentity(_trackingIdentity)) return undefined;
  try {
    ensureSentry(true);
    if (_sentryModule) return captureWithSentry(_sentryModule, error, context);
    if (_pendingSentryCaptures.length < 50) {
      _pendingSentryCaptures.push({ error, context });
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function captureError(
  error: unknown,
  context: ClientCaptureContext = {},
): string | undefined {
  return captureClientException(error, context);
}

function getPageviewTrackingState(): PageviewTrackingState {
  const g = globalThis as typeof globalThis & {
    [PAGEVIEW_TRACKING_STATE_KEY]?: PageviewTrackingState;
  };
  if (!g[PAGEVIEW_TRACKING_STATE_KEY]) {
    g[PAGEVIEW_TRACKING_STATE_KEY] = {
      installed: false,
      lastPageviewKey: null,
    };
  }
  return g[PAGEVIEW_TRACKING_STATE_KEY];
}

function getAppEntryTrackingState(): AppEntryTrackingState {
  const g = globalThis as typeof globalThis & {
    [APP_ENTRY_TRACKING_STATE_KEY]?: AppEntryTrackingState;
  };
  if (!g[APP_ENTRY_TRACKING_STATE_KEY]) {
    g[APP_ENTRY_TRACKING_STATE_KEY] = { entryKeys: new Set() };
  } else if (!g[APP_ENTRY_TRACKING_STATE_KEY].entryKeys) {
    const entryKey = g[APP_ENTRY_TRACKING_STATE_KEY].entryKey;
    g[APP_ENTRY_TRACKING_STATE_KEY].entryKeys = entryKey
      ? new Set([entryKey])
      : new Set();
  }
  return g[APP_ENTRY_TRACKING_STATE_KEY];
}

function getAgentChatTrackingState(): AgentChatTrackingState {
  const g = globalThis as typeof globalThis & {
    [AGENT_CHAT_TRACKING_STATE_KEY]?: AgentChatTrackingState;
  };
  if (!g[AGENT_CHAT_TRACKING_STATE_KEY]) {
    g[AGENT_CHAT_TRACKING_STATE_KEY] = { seen: new Map() };
  }
  return g[AGENT_CHAT_TRACKING_STATE_KEY];
}

export type AgentChatLifecycleEvent = {
  phase: "surface-mounted" | "run-observed" | "run-stopped";
  surface?: string;
  threadId?: string;
  runId?: string;
  tabId?: string;
};

export function trackAgentChatLifecycle(input: AgentChatLifecycleEvent): void {
  if (typeof window === "undefined") return;
  if (isSyntheticBrowserTraffic()) return;
  const surface = input.surface?.trim() || "app";
  const dedupeKey = [
    input.phase,
    surface,
    input.threadId ?? "",
    input.runId ?? "",
    input.tabId ?? "",
  ].join(":");
  const state = getAgentChatTrackingState();
  const now = Date.now();
  for (const [key, seenAt] of state.seen) {
    if (now - seenAt >= AGENT_CHAT_LIFECYCLE_DEDUPE_TTL_MS) {
      state.seen.delete(key);
    }
  }
  if (state.seen.has(dedupeKey)) return;
  state.seen.set(dedupeKey, now);
  while (state.seen.size > MAX_AGENT_CHAT_LIFECYCLE_DEDUPE_KEYS) {
    const oldestKey = state.seen.keys().next().value;
    if (oldestKey === undefined) break;
    state.seen.delete(oldestKey);
  }

  void (async () => {
    const replayResult =
      _sessionReplayOptions && _trackingContentCaptureEnabled
        ? await startConfiguredSessionReplay(_sessionReplayOptions)
        : null;
    const properties = {
      phase: input.phase,
      chat_surface: surface,
      ...(input.threadId ? { thread_id: input.threadId } : {}),
      ...(input.runId ? { run_id: input.runId } : {}),
      ...(input.tabId ? { chat_tab_id: input.tabId } : {}),
      replay_status: replayResult?.started
        ? "active"
        : (replayResult?.reason ?? "not-configured"),
    };
    trackEvent("agent_chat_lifecycle", properties);
    if (!isQaTrackingIdentity(_trackingIdentity)) {
      _sessionReplayModuleForCapture?.emitSessionReplayAgentChatEvent?.({
        phase: input.phase,
        surface,
        ...(input.threadId ? { threadId: input.threadId } : {}),
        ...(input.runId ? { runId: input.runId } : {}),
        ...(input.tabId ? { tabId: input.tabId } : {}),
      });
    }
  })();
}

export function configureTracking(options: ConfigureTrackingOptions): void {
  if (isSyntheticBrowserTraffic()) {
    _trackingContentCaptureEnabled = false;
    return;
  }
  if (options.clientPlatform) {
    _configuredAnalyticsClientPlatform = options.clientPlatform;
  }
  const publicKey = options.key || options.publicKey;
  if (publicKey) {
    _agentNativeAnalyticsPublicKey = publicKey;
  }
  if (options.endpoint) {
    _agentNativeAnalyticsEndpoint = options.endpoint;
  }
  if (options.getDefaultProps) {
    _getDefaultProps = options.getDefaultProps;
  }
  _routeTemplates = options.routeTemplates !== false;
  _contentCaptureForPath = options.contentCaptureForPath ?? null;
  _trackingContentCaptureEnabled =
    _contentCaptureForPath && typeof window !== "undefined"
      ? _contentCaptureForPath(window.location.pathname)
      : options.contentCapture !== false;
  if (typeof window !== "undefined") {
    installAgentChatPageLeaveTracking(trackEvent);
    ensureSentry();
    ensureAmplitude();
    captureFirstTouchAttribution();
    if (options.llmConnectionStatus !== false) {
      installLlmConnectionRefresh();
    }
    if (options.authSessionRefresh !== false) {
      installTrackingAuthSessionRefresh();
    }
    maybeInstallSessionReplay(
      options.sessionReplay,
      {
        endpoint: options.endpoint,
        publicKey,
      },
      _trackingContentCaptureEnabled,
    );
    if (options.pageviewTracking !== false) {
      installPageviewTracking();
      if (options.webVitals !== false) installWebVitalsTracking();
    }
    maybeInstallErrorCapture(options.errorCapture);
  }
}

export function setTrackingContentCaptureEnabled(enabled: boolean): void {
  if (_trackingContentCaptureEnabled === enabled) return;
  _trackingContentCaptureEnabled = enabled;
  if (enabled) {
    if (_sessionReplayOptions) {
      void startConfiguredSessionReplay(_sessionReplayOptions);
    }
  } else {
    void stopSessionReplay("content-capture-disabled");
  }
}

export function isTrackingContentCaptureEnabled(): boolean {
  return _trackingContentCaptureEnabled;
}

function syncTrackingContentCaptureForLocation(): void {
  if (!_contentCaptureForPath) return;
  setTrackingContentCaptureEnabled(
    _contentCaptureForPath(window.location.pathname),
  );
}

function loadSessionReplayModuleForCapture(): void {
  if (_sessionReplayModuleForCapture) return;
  import("./session-replay.js")
    .then((mod) => {
      _sessionReplayModuleForCapture = mod;
    })
    .catch(() => {
      // Session linkage is best-effort; capture still works without it.
    });
}

function errorCaptureSessionContext(): {
  sessionId?: string;
  anonymousId?: string;
  replayId?: string;
} {
  return {
    sessionId: getOrCreateSessionId(),
    anonymousId: getOrCreateAnonymousId(),
    replayId:
      _sessionReplayModuleForCapture?.getSessionReplayId?.() ?? undefined,
  };
}

/**
 * An exception that happened in a chat thread names it: the issue page links
 * `extra.failureContext.threadUrl`. A caller's own packet wins, and an error
 * outside any thread carries none (the page URL and release are already on
 * the event).
 */
function exceptionExtra(
  event: CapturedExceptionEvent,
): Record<string, unknown> | undefined {
  try {
    const failure = clientFailureContext();
    if (!failure.threadId) return event.extra;
    return { failureContext: failure, ...event.extra };
  } catch {
    // coercion-ok: the event is reported without its thread link.
    return event.extra;
  }
}

function exceptionEventProperties(
  event: CapturedExceptionEvent,
): Record<string, unknown> {
  const extra = exceptionExtra(event);
  return {
    exceptionType: event.type,
    exceptionMessage: event.message,
    ...(event.stack ? { exceptionStack: event.stack } : {}),
    handled: event.handled,
    level: event.level,
    occurredAt: event.occurredAt,
    ...(event.url ? { errorUrl: event.url } : {}),
    ...(event.release ? { release: event.release } : {}),
    ...(event.environment ? { environment: event.environment } : {}),
    ...(event.sessionReplayId
      ? { sessionReplayId: event.sessionReplayId }
      : {}),
    ...(event.breadcrumbs?.length ? { breadcrumbs: event.breadcrumbs } : {}),
    ...(event.tags ? { exceptionTags: event.tags } : {}),
    ...(extra ? { exceptionExtra: extra } : {}),
  };
}

function amplitudeEventProperties(
  name: string,
  properties: Record<string, unknown>,
): Record<string, unknown> {
  if (name !== AGENT_NATIVE_EXCEPTION_EVENT_NAME) return properties;
  const {
    exceptionTags: _exceptionTags,
    exceptionExtra: _exceptionExtra,
    ...stableProperties
  } = properties;
  return stableProperties;
}

function posthogErrorConfig(): { key: string; host: string } | undefined {
  const shell = window.__AGENT_NATIVE_CONFIG__;
  if (shell?.posthogErrorTracking === false) return undefined;
  const env = import.meta.env as Record<string, string | undefined>;
  if (env?.VITE_POSTHOG_ERROR_TRACKING?.trim().toLowerCase() === "false") {
    return undefined;
  }
  const key = shell?.posthogKey || env?.VITE_POSTHOG_KEY;
  if (!key) return undefined;
  const host = (
    shell?.posthogHost ||
    env?.VITE_POSTHOG_HOST ||
    "https://us.i.posthog.com"
  ).replace(/\/+$/, "");
  return { key, host };
}

function sendPostHogExceptionEvent(event: CapturedExceptionEvent): void {
  if (isSyntheticBrowserTraffic()) return;
  const config = posthogErrorConfig();
  if (!config) return;

  try {
    const session = errorCaptureSessionContext();
    const body = JSON.stringify({
      api_key: config.key,
      event: AGENT_NATIVE_EXCEPTION_EVENT_NAME,
      properties: {
        distinct_id: getTrackingUserId() || session.anonymousId || "anonymous",
        ...toPostHogExceptionProperties({
          type: event.type,
          value: event.message,
          stack: event.stack,
          handled: event.handled,
          level: event.level,
        }),
        $current_url: event.url,
        $session_id: session.sessionId,
        ...(session.replayId ? { $replay_id: session.replayId } : {}),
        ...(event.release ? { release: event.release } : {}),
        ...(event.environment ? { environment: event.environment } : {}),
        ...(event.tags ? { exceptionTags: event.tags } : {}),
        source: "browser",
      },
      timestamp: event.occurredAt,
    });
    postAnalyticsBeacon(`${config.host}/i/v0/e/`, body);
    // coercion-ok: throwing would replace the page's real error
  } catch {
    // Error reporting must never mask the original failure.
  }
}

function sendExceptionEvent(event: CapturedExceptionEvent): void {
  if (isSyntheticBrowserTraffic()) return;
  if (isQaTrackingIdentity(_trackingIdentity)) return;
  trackEvent(
    AGENT_NATIVE_EXCEPTION_EVENT_NAME,
    exceptionEventProperties(event),
  );
  sendPostHogExceptionEvent(event);
}

function emitExceptionToReplay(event: CapturedExceptionEvent): void {
  if (isSyntheticBrowserTraffic()) return;
  if (isQaTrackingIdentity(_trackingIdentity)) return;
  _sessionReplayModuleForCapture?.emitSessionReplayException?.({
    type: event.type,
    message: event.message,
    level: event.level,
    ...(event.stack ? { stack: event.stack } : {}),
    ...(event.url ? { url: event.url } : {}),
  });
}

function errorCaptureAutoEnabled(): boolean {
  const publicKey =
    _agentNativeAnalyticsPublicKey ||
    window.__AGENT_NATIVE_CONFIG__?.agentNativeAnalyticsPublicKey ||
    (import.meta.env as Record<string, string | undefined>)
      ?.VITE_AGENT_NATIVE_ANALYTICS_PUBLIC_KEY;
  return !!publicKey || !!posthogErrorConfig();
}

function maybeInstallErrorCapture(
  config: boolean | ErrorCaptureConfigOptions | undefined,
): void {
  if (typeof window === "undefined") return;
  if (config === false) {
    _errorCaptureDisposer?.();
    _errorCaptureDisposer = null;
    _errorCaptureInstalled = false;
    return;
  }
  if (_errorCaptureInstalled && config === undefined) return;
  const enabled = config === undefined ? errorCaptureAutoEnabled() : true;
  if (!enabled) return;
  const options = typeof config === "object" ? config : {};
  loadSessionReplayModuleForCapture();
  _errorCaptureDisposer = installErrorCapture({
    send: sendExceptionEvent,
    getSessionContext: errorCaptureSessionContext,
    emitReplayEvent: emitExceptionToReplay,
    environment: options.environment || resolveClientDeploymentEnvironment(),
    // Without a release, a regression cannot be tied to the deploy that
    // introduced it; the first-party event used to carry `null` here.
    release: options.release || resolveClientRelease(),
    ...(options.captureGlobalErrors !== undefined
      ? { captureGlobalErrors: options.captureGlobalErrors }
      : {}),
    ...(options.captureUnhandledRejections !== undefined
      ? { captureUnhandledRejections: options.captureUnhandledRejections }
      : {}),
    ...(options.maxBreadcrumbs !== undefined
      ? { maxBreadcrumbs: options.maxBreadcrumbs }
      : {}),
  });
  _errorCaptureInstalled = true;
}

function sessionReplayEnabledFromEnv(): boolean {
  const env = (import.meta.env as Record<string, string | undefined>) ?? {};
  const value =
    env.VITE_AGENT_NATIVE_SESSION_REPLAY_ENABLED ||
    env.VITE_SESSION_REPLAY_ENABLED;
  return /^(1|true|yes|on)$/i.test((value ?? "").trim());
}

function sessionReplayRequiresSignedInUserFromEnv(): boolean | undefined {
  const env = (import.meta.env as Record<string, string | undefined>) ?? {};
  const value =
    env.VITE_AGENT_NATIVE_SESSION_REPLAY_REQUIRE_AUTH ||
    env.VITE_SESSION_REPLAY_REQUIRE_AUTH;
  const normalized = (value ?? "").trim();
  if (!normalized) return undefined;
  if (/^(1|true|yes|on)$/i.test(normalized)) return true;
  if (/^(0|false|no|off)$/i.test(normalized)) return false;
  return undefined;
}

function configuredSessionReplayOptions(
  config: boolean | SessionReplayOptions | undefined,
  tracking: { endpoint?: string; publicKey?: string } = {},
): SessionReplayOptions | null {
  const env = (import.meta.env as Record<string, string | undefined>) ?? {};
  const runtimeConfig =
    typeof window === "undefined" ? undefined : window.__AGENT_NATIVE_CONFIG__;
  const publicKey =
    tracking.publicKey ||
    _agentNativeAnalyticsPublicKey ||
    runtimeConfig?.agentNativeAnalyticsPublicKey ||
    env.VITE_AGENT_NATIVE_ANALYTICS_PUBLIC_KEY;
  const trackingEndpoint =
    tracking.endpoint ||
    _agentNativeAnalyticsEndpoint ||
    runtimeConfig?.agentNativeAnalyticsEndpoint ||
    env.VITE_AGENT_NATIVE_ANALYTICS_ENDPOINT ||
    (publicKey ? AGENT_NATIVE_ANALYTICS_DEFAULT_ENDPOINT : undefined);
  const endpoint = trackingEndpoint
    ? (replayEndpointFromAnalyticsEndpoint(
        trackingEndpoint,
        typeof document === "undefined" ? undefined : document.baseURI,
      ) ?? undefined)
    : undefined;
  const withTrackingDefaults = (
    options: SessionReplayOptions,
  ): SessionReplayOptions => {
    const extraProperties = replayExtraPropertiesWithDefaults(
      options.extraProperties,
    );
    return {
      ...(publicKey && !options.publicKey ? { publicKey } : {}),
      ...(endpoint && !options.endpoint ? { endpoint } : {}),
      ...options,
      onRecordingStarted: (recordingAttemptId) => {
        try {
          trackEvent("session_replay_started", {
            recording_attempt_id: recordingAttemptId,
          });
        } catch {
          // coercion-ok: keep capture running if optional telemetry fails.
        }
        options.onRecordingStarted?.(recordingAttemptId);
      },
      onUploadRejected: options.onUploadRejected,
      onUploadRejectedWithAttemptId: (details, recordingAttemptId) => {
        try {
          trackEvent("session replay upload rejected", {
            recording_attempt_id: recordingAttemptId,
            status: details.status,
            restart_attempted: details.restartAttempted,
            restart_succeeded: details.restartSucceeded,
            ...(details.failureReason
              ? { failure_reason: details.failureReason }
              : {}),
            ...(details.retryAfterSeconds !== undefined
              ? { retry_after_seconds: details.retryAfterSeconds }
              : {}),
            ...(details.restartReason
              ? { restart_reason: details.restartReason }
              : {}),
          });
        } finally {
          options.onUploadRejectedWithAttemptId?.(details, recordingAttemptId);
        }
      },
      requireSignedInUser:
        options.requireSignedInUser ??
        sessionReplayRequiresSignedInUserFromEnv() ??
        true,
      ...(extraProperties ? { extraProperties } : {}),
    };
  };

  if (config === false) return null;
  if (config === true) return withTrackingDefaults({});
  if (config && typeof config === "object") {
    if (config.enabled === false) return null;
    return withTrackingDefaults(config);
  }
  const autoEnabledByAnalyticsKey =
    !!publicKey &&
    (typeof window === "undefined" ||
      !isLocalAnalyticsHostname(window.location.hostname));
  return sessionReplayEnabledFromEnv() || autoEnabledByAnalyticsKey
    ? withTrackingDefaults({})
    : null;
}

function replayExtraPropertiesWithDefaults(
  source: SessionReplayOptions["extraProperties"],
): SessionReplayOptions["extraProperties"] {
  return () => {
    const rawProps =
      typeof source === "function"
        ? source()
        : source && typeof source === "object"
          ? source
          : {};
    const props = rawProps && typeof rawProps === "object" ? rawProps : {};
    const withDefaults = _getDefaultProps?.("session_replay", props) ?? props;
    const identity = _trackingIdentity ?? _sessionReplayIdentitySnapshot;
    return applyTrackingIdentity(
      withDefaults,
      isQaTrackingIdentity(identity) ? null : identity,
    );
  };
}

function maybeInstallSessionReplay(
  config: boolean | SessionReplayOptions | undefined,
  tracking?: { endpoint?: string; publicKey?: string },
  start = true,
): void {
  if (typeof window === "undefined") return;
  const options = configuredSessionReplayOptions(config, tracking);
  _sessionReplayOptions = options;
  if (!options || !start) return;
  void startConfiguredSessionReplay(options);
}

async function waitForSessionReplayAuthIfRequired(
  options: SessionReplayOptions,
): Promise<boolean> {
  if (isQaTrackingIdentity(_trackingIdentity)) return false;
  if (!options.requireSignedInUser) return true;
  if (_trackingIdentity?.userEmail) return true;
  try {
    if (_trackingSessionRefresh) {
      await _trackingSessionRefresh;
    } else if (!_trackingIdentityResolved) {
      await refreshTrackingAuthSession();
    }
  } catch {
    // best-effort; missing identity below keeps replay off
  }
  return (
    !!_trackingIdentity?.userEmail && !isQaTrackingIdentity(_trackingIdentity)
  );
}

async function startConfiguredSessionReplay(
  options: SessionReplayOptions,
): Promise<SessionReplayStartResult | null> {
  if (isSyntheticBrowserTraffic()) {
    return { started: false, reason: "disabled" };
  }
  if (_sessionReplayStartPromise) return _sessionReplayStartPromise;
  _sessionReplayStartPromise = (async () => {
    if (!_trackingContentCaptureEnabled) {
      return { started: false, reason: "disabled" as const };
    }
    if (!(await waitForSessionReplayAuthIfRequired(options))) {
      return { started: false, reason: "missing-user-id" as const };
    }
    if (!_trackingContentCaptureEnabled) {
      return { started: false, reason: "disabled" as const };
    }
    const mod = await import("./session-replay.js");
    _sessionReplayModuleForCapture = mod;
    if (!_trackingContentCaptureEnabled) {
      return { started: false, reason: "disabled" as const };
    }
    return mod.startSessionReplay({
      ...options,
      shouldStart: () =>
        _trackingContentCaptureEnabled &&
        !isQaTrackingIdentity(_trackingIdentity) &&
        (options.shouldStart?.() ?? true),
    });
  })()
    .catch(() => ({ started: false, reason: "import-failed" as const }))
    .finally(() => {
      _sessionReplayStartPromise = null;
    });
  return _sessionReplayStartPromise;
}

export async function startSessionReplay(
  options: SessionReplayOptions = {},
): Promise<SessionReplayStartResult> {
  if (isSyntheticBrowserTraffic()) {
    return { started: false, reason: "disabled" };
  }
  if (!_trackingContentCaptureEnabled) {
    return { started: false, reason: "disabled" };
  }
  const configured = configuredSessionReplayOptions(options) ?? options;
  if (!(await waitForSessionReplayAuthIfRequired(configured))) {
    return { started: false, reason: "missing-user-id" };
  }
  const mod = await import("./session-replay.js");
  _sessionReplayModuleForCapture = mod;
  return mod.startSessionReplay({
    ...configured,
    shouldStart: () =>
      _trackingContentCaptureEnabled &&
      !isQaTrackingIdentity(_trackingIdentity) &&
      (configured.shouldStart?.() ?? true),
  });
}

export async function maybeStartSessionReplay(
  options: SessionReplayOptions = {},
): Promise<SessionReplayStartResult> {
  if (isSyntheticBrowserTraffic()) {
    return { started: false, reason: "disabled" };
  }
  if (!_trackingContentCaptureEnabled) {
    return { started: false, reason: "disabled" };
  }
  const configured = configuredSessionReplayOptions(options) ?? options;
  if (!(await waitForSessionReplayAuthIfRequired(configured))) {
    return { started: false, reason: "missing-user-id" };
  }
  const mod = await import("./session-replay.js");
  return mod.maybeStartSessionReplay({
    ...configured,
    shouldStart: () =>
      _trackingContentCaptureEnabled &&
      !isQaTrackingIdentity(_trackingIdentity) &&
      (configured.shouldStart?.() ?? true),
  });
}

export async function stopSessionReplay(reason = "manual"): Promise<void> {
  const mod = await import("./session-replay.js");
  await mod.stopSessionReplay(reason);
}

function inferTemplateName(properties: Record<string, unknown>): string | null {
  const envTemplate =
    (import.meta.env as Record<string, string | undefined>)
      ?.VITE_AGENT_NATIVE_TEMPLATE ||
    (import.meta.env as Record<string, string | undefined>)?.VITE_APP_TEMPLATE;
  if (envTemplate) return envTemplate;

  const app = typeof properties.app === "string" ? properties.app.trim() : "";
  if (!app || app === "localhost") return null;
  if (app.startsWith("agent-native-")) {
    return app.slice("agent-native-".length);
  }
  return app;
}

/**
 * Events that name their page only by route template. A path can hold a slug
 * or an email, so it never rides along, not even from an app's default props.
 */
const ROUTE_ONLY_EVENT_NAMES = new Set(["agent_chat_page_left", "web_vitals"]);

function resolveProps(
  name: string,
  params?: Record<string, unknown>,
): Record<string, unknown> {
  if (name === "session_replay_started") {
    return params?.recording_attempt_id === undefined
      ? {}
      : { recording_attempt_id: params.recording_attempt_id };
  }
  if (
    name === "session replay upload rejected" ||
    name === "session_replay_upload_rejected"
  ) {
    const allowed = [
      "recording_attempt_id",
      "status",
      "restart_attempted",
      "restart_succeeded",
      "failure_reason",
      "retry_after_seconds",
      "restart_reason",
    ];
    return Object.fromEntries(
      Object.entries(params ?? {}).filter(([key]) => allowed.includes(key)),
    );
  }
  if (typeof window === "undefined") return { ...params };
  const base: Record<string, unknown> = {
    url: window.location.origin + pagePath(window.location.pathname),
    app: window.location.hostname.split(".")[0] || "localhost",
    ...params,
  };
  const props = _getDefaultProps ? _getDefaultProps(name, base) : base;
  let withTemplate = props;
  if (withTemplate.template === undefined) {
    const template = inferTemplateName(props);
    if (template) {
      withTemplate = { ...props, template };
    }
  }
  const llmProps = llmConnectionTrackingProperties(_llmConnectionStatus);
  const enriched = { ...withTemplate };
  enriched.deployment_environment = resolveClientDeploymentEnvironment();
  for (const [key, value] of Object.entries(llmProps)) {
    if (enriched[key] === undefined) enriched[key] = value;
  }
  const replayProps = sessionReplayTrackingProperties();
  for (const [key, value] of Object.entries(replayProps)) {
    if (enriched[key] === undefined) enriched[key] = value;
  }
  const sessionId = hasBrowserTrackingDestination()
    ? getOrCreateSessionId()
    : undefined;
  const standard = withCanonicalTrackingProperties({
    ...enriched,
    ...(sessionId ? { session_id: sessionId } : {}),
  });
  const withIdentity = applyTrackingIdentity(standard);
  const identity = _trackingIdentity;
  const resolved: Record<string, unknown> = {
    ...withIdentity,
    ...(getTrackingUserId() ? { user_id: getTrackingUserId() } : {}),
    ...(identity?.userEmail ? { user_email: identity.userEmail } : {}),
    ...(identity?.orgId ? { workspace_id: identity.orgId } : {}),
    [ANALYTICS_CLIENT_PLATFORM_PROPERTY]: getAnalyticsClientPlatform(
      _configuredAnalyticsClientPlatform ?? undefined,
    ),
  };
  if (ROUTE_ONLY_EVENT_NAMES.has(name)) {
    delete resolved.url;
    delete resolved.path;
  }
  return resolved;
}

function sessionReplayTrackingProperties(): Record<string, unknown> {
  const module = _sessionReplayModuleForCapture;
  if (!module) return {};
  const context = module.getSessionReplayContext?.();
  if (!context?.active) return {};
  const occurredAt = new Date().toISOString();
  return {
    sessionReplayId: context.replayId,
    sessionReplayStartedAt: context.startedAt,
    sessionReplayAt: occurredAt,
    ...(module.getSessionReplayUrl
      ? {
          sessionReplayUrl: module.getSessionReplayUrl({ at: occurredAt }),
        }
      : {}),
  };
}

type PageviewSnapshot = {
  key: string;
  pathname: string;
  hostname: string;
  properties: Record<string, unknown>;
};

function snapshotPageview(reason: string): PageviewSnapshot {
  const { href, origin, pathname, hostname, search } = window.location;
  const contentCaptureEnabled = _trackingContentCaptureEnabled;
  const path = pagePath(pathname);
  const properties: Record<string, unknown> = {
    url: !contentCaptureEnabled
      ? origin + path
      : scrubUrl(href, { routePath: _routeTemplates }),
    path,
    hostname,
    navigation_type: reason,
    [AGENT_SIGNALS_PAGEVIEW_PROPERTY]: AGENT_SIGNALS_VERSION,
    [PAGE_LOAD_PAGEVIEW_PROPERTY]: getAnalyticsPageLoadId(),
  };
  if (contentCaptureEnabled && search) {
    properties.search = scrubUrl(`/${search}`)?.slice(1);
  }
  if (contentCaptureEnabled && typeof document !== "undefined") {
    if (document.referrer) {
      properties.referrer = scrubUrl(document.referrer, {
        routePath: _routeTemplates,
      });
    }
    if (document.title) {
      properties.title = document.title;
    }
  }
  return { key: href, pathname, hostname, properties };
}

function readAppEntryKeys(): string[] {
  const stored = safeStorageGet(APP_ENTRY_STORAGE_KEY);
  if (!stored) return [];
  try {
    const parsed = JSON.parse(stored) as unknown;
    if (Array.isArray(parsed)) {
      return parsed
        .filter((value): value is string => typeof value === "string")
        .slice(-MAX_APP_ENTRY_KEYS);
    }
    // coercion-ok: invalid JSON is treated as the legacy single entry marker.
  } catch {
    // Migrate the previous single-key value below.
  }
  return [stored];
}

function rememberAppEntryKey(entryKey: string): boolean {
  const state = getAppEntryTrackingState();
  const keys = new Set(state.entryKeys ?? []);
  for (const storedKey of readAppEntryKeys()) keys.add(storedKey);
  if (keys.has(entryKey)) {
    state.entryKeys = new Set([...keys].slice(-MAX_APP_ENTRY_KEYS));
    state.entryKey = entryKey;
    return false;
  }

  keys.add(entryKey);
  const boundedKeys = [...keys].slice(-MAX_APP_ENTRY_KEYS);
  state.entryKeys = new Set(boundedKeys);
  state.entryKey = entryKey;
  safeStorageSet(APP_ENTRY_STORAGE_KEY, JSON.stringify(boundedKeys));
  return true;
}

function rememberLastAppEntry(appName: string, now: number): number | null {
  const key = `${APP_LAST_ENTRY_STORAGE_KEY_PREFIX}:${appName}`;
  const stored = safeStorageGet(key);
  const previous = stored ? Number(stored) : NaN;
  safeStorageSet(key, String(now));
  return Number.isFinite(previous) ? previous : null;
}

let _appEntryAuthRetry: Promise<void> | null = null;

function waitForTrackingIdentityBeforeAppEntry(entryPath: string): boolean {
  const pending = _trackingSessionRefresh;
  if (!pending || _trackingIdentityResolved) return false;
  if (!_appEntryAuthRetry) {
    _appEntryAuthRetry = pending
      .catch(() => {})
      .then(() => {
        _appEntryAuthRetry = null;
        emitAppEntered(entryPath);
      });
  }
  return true;
}

function emitAppEntered(entryPath?: string): void {
  if (typeof window === "undefined" || !_getDefaultProps) return;
  const scheduledEntryPath = entryPath ?? window.location.pathname;
  if (waitForTrackingIdentityBeforeAppEntry(scheduledEntryPath)) return;
  const entryRoute = pagePath(scheduledEntryPath);
  const properties = resolveProps(AGENT_NATIVE_LIFECYCLE_EVENTS.appEntered, {
    entry_path: entryRoute,
  });
  const appName = normalizeTrackingDimension(
    properties.app_name ?? properties.app,
  );
  const sessionId =
    typeof properties.session_id === "string"
      ? properties.session_id
      : undefined;
  if (!appName) return;
  const entryKey = sessionId ? `${appName}:${sessionId}` : appName;
  if (!rememberAppEntryKey(entryKey)) return;
  const now = Date.now();
  const previousEntryAt = rememberLastAppEntry(appName, now);
  const attribution = getFirstTouchAttribution();
  trackEvent(AGENT_NATIVE_LIFECYCLE_EVENTS.appEntered, {
    app_name: appName,
    entry_path: entryRoute,
    ...(attribution?.ref ? { source: attribution.ref } : {}),
    ...(attribution?.landing_referrer
      ? { referrer: attribution.landing_referrer }
      : {}),
  });
  if (previousEntryAt !== null) {
    const daysSinceLast = Math.floor((now - previousEntryAt) / 86_400_000);
    if (now - previousEntryAt >= RETURN_USAGE_THRESHOLD_MS) {
      trackEvent(AGENT_NATIVE_LIFECYCLE_EVENTS.returnUsage, {
        app_name: appName,
        days_since_last: daysSinceLast,
      });
    }
  }
}

function emitPageview(snapshot: PageviewSnapshot): void {
  if (typeof window === "undefined") return;
  if (isLocalAnalyticsHostname(snapshot.hostname)) return;
  const state = getPageviewTrackingState();
  if (state.lastPageviewKey === snapshot.key) return;
  state.lastPageviewKey = snapshot.key;
  trackEvent("pageview", snapshot.properties);
  emitAppEntered(snapshot.pathname);
}

function schedulePageview(reason: string): void {
  if (!_trackingContentCaptureEnabled) {
    void stopSessionReplay("local-plan-privacy");
  }
  const snapshot = snapshotPageview(reason);
  const pageviewState = getPageviewTrackingState();
  (pageviewState.pendingPageviews ??= []).push(snapshot);
  const run = () => {
    const pending = pageviewState.pendingPageviews;
    if (pending) {
      const index = pending.indexOf(snapshot);
      if (index !== -1) pending.splice(index, 1);
    }
    emitPageview(snapshot);
  };
  const deferredBootRefresh =
    _llmConnectionBootRefresh && !_llmConnectionStatus
      ? _llmConnectionBootRefresh
      : null;
  const replayStart = _sessionReplayStartPromise;
  const pendingStartupContext: Array<Promise<void>> = [];
  if (_llmConnectionRefresh && !_llmConnectionStatus) {
    pendingStartupContext.push(_llmConnectionRefresh);
  }
  if (_trackingSessionRefresh && !_trackingIdentityResolved) {
    pendingStartupContext.push(_trackingSessionRefresh);
  }
  if (deferredBootRefresh !== null) {
    if (pendingStartupContext.length > 0 || replayStart) {
      const timeout = new Promise<void>((resolve) =>
        window.setTimeout(resolve, PAGEVIEW_STARTUP_WAIT_MS),
      );
      const startupContext = [
        ...pendingStartupContext,
        ...(replayStart ? [replayStart.then(() => undefined)] : []),
      ];
      void Promise.all([
        deferredBootRefresh,
        Promise.race([Promise.allSettled(startupContext), timeout]),
      ]).finally(run);
      return;
    }
    void deferredBootRefresh.finally(run);
    return;
  }
  if (replayStart) {
    const timeout = new Promise<void>((resolve) =>
      window.setTimeout(resolve, PAGEVIEW_STARTUP_WAIT_MS),
    );
    void Promise.race([replayStart.then(() => undefined), timeout]).finally(
      run,
    );
    return;
  }
  if (typeof queueMicrotask === "function") {
    queueMicrotask(run);
    return;
  }
  window.setTimeout(run, 0);
}

function installPageviewTracking(): void {
  const state = getPageviewTrackingState();
  if (state.installed) return;
  state.installed = true;

  schedulePageview("load");

  const originalPushState = window.history.pushState.bind(window.history);
  const originalReplaceState = window.history.replaceState.bind(window.history);

  window.history.pushState = function pushState(...args) {
    const result = originalPushState.apply(this, args);
    syncTrackingContentCaptureForLocation();
    state.webVitals?.navigate("push");
    schedulePageview("pushState");
    return result;
  };

  window.history.replaceState = function replaceState(...args) {
    const result = originalReplaceState.apply(this, args);
    syncTrackingContentCaptureForLocation();
    state.webVitals?.navigate("replace");
    schedulePageview("replaceState");
    return result;
  };

  window.addEventListener("popstate", () => {
    syncTrackingContentCaptureForLocation();
    state.webVitals?.navigate("push");
    schedulePageview("popstate");
  });

  // A pageview still waiting on startup context (the boot refresh, the auth
  // session, replay start) dies with the page unless it goes now: a fast
  // redirect to sign-in is exactly the navigation that follows it. Flushing
  // held consent decisions after emitting covers events queued during this
  // same pagehide, too late for the consent module's own listener.
  window.addEventListener("pagehide", () => {
    const pending = getPageviewTrackingState().pendingPageviews;
    if (pending?.length) {
      for (const snapshot of pending.splice(0)) emitPageview(snapshot);
    }
    flushHeldConsentDecisions();
  });
}

function webVitalsLocation(): WebVitalsLocation {
  return {
    route: currentRouteTemplate(),
    pathname: window.location.pathname,
  };
}

function reportPageViewVitals(vitals: PageViewVitals): void {
  _sessionReplayModuleForCapture?.emitSessionReplayWebVitals?.(vitals);
  trackEvent("web_vitals", {
    ...(vitals.route ? { route: vitals.route } : {}),
    navigation_type: vitals.navigationType,
    ttfb_ms: vitals.ttfbMs,
    lcp_ms: vitals.lcpMs,
    inp_ms: vitals.inpMs,
    cls: vitals.cls,
  });
}

function installWebVitalsTracking(): void {
  const state = getPageviewTrackingState();
  if (state.webVitalsInstalled) return;
  state.webVitalsInstalled = true;
  if (isLocalAnalyticsHostname(window.location.hostname)) return;
  try {
    state.webVitals = installWebVitals(webVitalsLocation, reportPageViewVitals);
  } catch (error) {
    console.warn("[analytics] Web Vitals capture is unavailable:", error);
  }
}

function sendAgentNativeAnalytics(
  name: string,
  properties: Record<string, unknown>,
): void {
  if (isSyntheticBrowserTraffic()) return;
  if (isLocalAnalyticsHostname(window.location.hostname)) return;

  const publicKey =
    _agentNativeAnalyticsPublicKey ||
    window.__AGENT_NATIVE_CONFIG__?.agentNativeAnalyticsPublicKey ||
    (import.meta.env as Record<string, string | undefined>)
      ?.VITE_AGENT_NATIVE_ANALYTICS_PUBLIC_KEY;
  if (!publicKey) return;

  const endpoint = resolveLaneEndpoint(
    _agentNativeAnalyticsEndpoint ||
      window.__AGENT_NATIVE_CONFIG__?.agentNativeAnalyticsEndpoint ||
      (import.meta.env as Record<string, string | undefined>)
        ?.VITE_AGENT_NATIVE_ANALYTICS_ENDPOINT ||
      AGENT_NATIVE_ANALYTICS_DEFAULT_ENDPOINT,
    window.location.hostname,
  );
  const userId =
    typeof properties.userId === "string" ? properties.userId : undefined;
  const sessionId = getOrCreateSessionId();
  const timestamp = new Date().toISOString();
  whenConsentDecided((decided) => {
    const anonymousId = decided ? getOrCreateAnonymousId() : undefined;
    postAnalyticsBeacon(
      endpoint,
      JSON.stringify({
        publicKey,
        event: name,
        // The visitor id waits for analytics consent; mark the event so
        // reports can tell it from one that lost its id some other way, and
        // a refusal from a page that closed before the region was known.
        properties: anonymousId
          ? properties
          : {
              ...properties,
              analytics_consent: decided ? "withheld" : "unknown",
            },
        userId,
        anonymousId,
        sessionId,
        timestamp,
      }),
    );
  });
}

function createTrackingAliasId(): string | undefined {
  return typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : undefined;
}

function pageHasGoogleTags(): boolean {
  const holder = window as Window & { __AN_CONSENT_LAYERS__?: unknown };
  return Boolean(
    holder.__AN_CONSENT_LAYERS__ ||
    window.__AGENT_NATIVE_GA_GTAG__ ||
    window.gtag,
  );
}

function emitBrowserTrackingEvent(
  name: string,
  props: Record<string, unknown>,
  options: {
    gtagProperties?: Record<string, unknown>;
    agentNativeProperties?: Record<string, unknown>;
    sendGtag?: boolean;
  } = {},
): void {
  const {
    agentNativeProperties = props,
    gtagProperties = props,
    sendGtag = true,
  } = options;
  const amplitudeProps = amplitudeEventProperties(name, props);
  // Without Google tags there is nothing to hold, and asking for the region
  // would be a request a scoped embed (an MCP App widget) may not make.
  if (sendGtag && pageHasGoogleTags()) {
    whenConsentDecided(() => {
      if (consentDecision("performance") !== true) return;
      const gtag = window.__AGENT_NATIVE_GA_GTAG__ ?? window.gtag;
      gtag?.("event", name.replace(/\s+/g, "_"), gtagProperties);
    });
  }
  if (ensureAmplitude()) {
    _amplitudeModule?.track(name, amplitudeProps);
  } else if (
    _amplitudeApiKey &&
    // Only while it loads after an accept, or before the region is known;
    // the region's answer clears what's held if the visitor must choose.
    (_amplitudeConsent === "granted" ||
      (_amplitudeConsent !== "revoked" &&
        consentDecision("performance") === null))
  ) {
    if (_pendingAmplitudeEvents.length < 100) {
      _pendingAmplitudeEvents.push([name, amplitudeProps]);
    }
  }
  const authUserId = getTrackingAuthUserId();
  sendAgentNativeAnalytics(
    name,
    authUserId
      ? { ...agentNativeProperties, auth_user_id: authUserId }
      : agentNativeProperties,
  );
}

// Browser events that are telemetry or already have their own replay marker.
const REPLAY_UNMARKED_EVENT_NAMES = new Set([
  "pageview",
  "session status",
  "session_status",
  "action.response",
  "web_vitals",
  "agent_chat_lifecycle",
  "session_replay_started",
  "session replay upload rejected",
  "session_replay_upload_rejected",
  AGENT_NATIVE_EXCEPTION_EVENT_NAME,
]);

function markTrackedEventInSessionReplay(
  name: string,
  props: Record<string, unknown>,
): void {
  if (
    name === "action.response" &&
    typeof props.duration_ms === "number" &&
    props.duration_ms >= SLOW_ACTION_RESPONSE_MS &&
    isWaitedActionResponse(props)
  ) {
    _sessionReplayModuleForCapture?.emitSessionReplaySlowRequest?.(props);
  }
  if (REPLAY_UNMARKED_EVENT_NAMES.has(name)) return;
  _sessionReplayModuleForCapture?.emitSessionReplayAnalyticsEvent?.(name);
}

export function trackEvent(
  name: string,
  params?: Record<string, unknown>,
): void {
  trackBrowserEvent(name, params, true);
}

function trackBrowserEvent(
  name: string,
  params: Record<string, unknown> | undefined,
  markInReplay: boolean,
): void {
  if (typeof window === "undefined") return;
  if (isSyntheticBrowserTraffic()) return;
  if (isQaTrackingIdentity(_trackingIdentity)) return;
  ensureSentry();
  const props = resolveProps(name, params);
  const canonical = canonicalTrackingEvent(name, props);
  const aliasId = canonical ? createTrackingAliasId() : undefined;
  const gtagNameMatchesCanonical =
    canonical !== null && name.replace(/\s+/g, "_") === canonical.name;
  emitBrowserTrackingEvent(name, props, {
    agentNativeProperties: aliasId
      ? { ...props, [TRACKING_EVENT_ALIAS_ID_PROPERTY]: aliasId }
      : props,
    gtagProperties: gtagNameMatchesCanonical ? canonical.properties : props,
  });
  if (canonical) {
    emitBrowserTrackingEvent(canonical.name, canonical.properties, {
      agentNativeProperties: aliasId
        ? {
            ...canonical.properties,
            [TRACKING_EVENT_ALIAS_ID_PROPERTY]: aliasId,
          }
        : canonical.properties,
      sendGtag: !gtagNameMatchesCanonical,
    });
  }
  if (markInReplay) {
    markTrackedEventInSessionReplay(canonical?.name ?? name, props);
  }
  void recordTrackingEvent(name, props, "client");
  const lifecycle = legacyLifecycleEvent(name, props);
  // The alias describes the same moment, so it gets no second replay marker.
  if (lifecycle) trackBrowserEvent(lifecycle.name, lifecycle.properties, false);
}

export function trackAnonymousEvent(
  name: string,
  properties: Record<string, unknown>,
): void {
  if (
    typeof window === "undefined" ||
    isSyntheticBrowserTraffic() ||
    isQaTrackingIdentity(_trackingIdentity)
  ) {
    return;
  }
  sendAgentNativeAnalytics(name, properties);
}

export function trackLifecycleEvent(
  name: AgentNativeLifecycleEventName,
  params?: Record<string, unknown>,
): void {
  trackEvent(name, params);
}

/**
 * What made the tab read the session: its first read in the page (`"load"`,
 * which the page's first answer always says, even when it comes on a retry, a
 * later return to the tab, or a read a sign-in change or 401 started), a
 * return to the tab, by focus or by becoming visible, once the answer was
 * stale (`"focus"`), a component mounting after the answer expired
 * (`"expired"`), a sign-in, sign-out, or account or organization switch in
 * this tab or another (`"auth_change"`), a request answered 401
 * (`"unauthorized"`), or requests moving to another transport, such as an
 * embed's token arriving (`"transport_change"`). Only `"load"` is a page load.
 */
export type SessionStatusTrigger =
  | "load"
  | "focus"
  | "expired"
  | "auth_change"
  | "unauthorized"
  | "transport_change";

export function trackSessionStatus(
  signedIn: boolean,
  trigger?: SessionStatusTrigger,
): void {
  trackEvent("session status", {
    signed_in: signedIn,
    ...(trigger !== undefined ? { trigger } : {}),
  });
}
