import { trackEvent } from "@agent-native/core/client/analytics";
import { agentNativePath } from "@agent-native/core/client/api-path";
import { injectedAgentNativeAppId } from "@agent-native/core/client/app-config";
import { getCallbackOrigin } from "@agent-native/core/client/frame";
import {
  callAction,
  scheduleAfterPaint,
} from "@agent-native/core/client/hooks";
import { usePollLoop } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { openMcpAppHostLink } from "@agent-native/core/client/mcp-app-host";
import {
  fetchOAuthRelayStart,
  getOAuthRelayEndpoints,
  oauthPopupWaitingUrl,
  runOAuthRelayFlow,
  shouldUseOAuthRelay,
} from "@agent-native/core/client/oauth-popup";
import { applyBuilderUtmTrackingParams } from "@agent-native/core/shared/builder-link-tracking";
import { useState, useEffect, useCallback, useRef } from "react";

import { toast } from "../shared/toast.js";

/**
 * A Builder.io connection: the organization's shared one, or the caller's
 * personal one. A member's personal connection wins over the org's for that
 * member only.
 */
export type BuilderConnectionScope = "org" | "personal";

export interface BuilderGrantStatus {
  /** When the grant was saved; null for grants saved before that was recorded. */
  connectedAt: number | null;
  /** Stored but unusable until someone reconnects it. */
  needsReconnect: boolean;
  /**
   * An OAuth grant, or a key pair from account activation or an older connect
   * flow. Absent from servers that reported OAuth grants only.
   */
  kind?: "oauth" | "keys";
}

export interface BuilderGrantsStatus {
  org?: BuilderGrantStatus;
  personal?: BuilderGrantStatus & {
    /** Stored, but the org's personal-key restriction keeps it unused. */
    restricted: boolean;
  };
}

/** Which connection powers this caller's Builder.io requests. */
export type BuilderEffectiveConnection =
  | "personal"
  | "org"
  | "workspace"
  | "env";

export interface BuilderStatus {
  configured: boolean;
  builderReauthorizationRequired?: boolean;
  /**
   * The caller's stored Builder.io connections, org and personal each read on
   * its own. `{}` means none exist; `null` means the server could not read
   * them. Absent from servers older than this field.
   */
  grants?: BuilderGrantsStatus | null;
  /** The connection in effect for this caller, or null when none is. */
  effective?: BuilderEffectiveConnection | null;
  /**
   * Which connection this caller may connect or reconnect. Disconnecting the
   * org connection needs `org`; anyone may disconnect their own personal one.
   */
  canConnect?: Record<BuilderConnectionScope, boolean>;
  builderEnabled: boolean;
  agentNativeProvisioningEnabled?: boolean;
  agentNativeProvisioningToken?: string;
  envManaged?: boolean;
  /** @deprecated Read `effective` and `grants`; kept for one release. */
  credentialSource?: "user" | "org" | "workspace" | "env";
  /**
   * Server-authorized ability to revoke the effective Builder grant.
   * @deprecated Read `grants` and `canConnect`; kept for one release.
   */
  canDisconnect?: boolean;
  connectUrl: string;
  appHost: string;
  apiHost: string;
  branchProjectIdConfigured?: boolean;
  branchProjectId?: string;
  publicKeyConfigured: boolean;
  privateKeyConfigured: boolean;
  /** A credential lookup failed while determining Builder connection status. */
  keyLookupFailed?: boolean;
  /** Optional Builder profile metadata could not be read from its saved row. */
  optionalMetadataLookupFailure?: "unreadable" | "unavailable";
  userId?: string;
  orgName?: string;
  spaces?: Array<{ id: string; name: string }>;
  orgKind?: string;
  subscription?: string;
  subscriptionLevel?: string;
  subscriptionName?: string;
  isEnterprise?: boolean;
  isFreeAccount?: boolean;
  connectError?: { message: string; at: number; code?: string };
  /** This connect attempt linked an existing Builder account to AN Studio. */
  anStudioLinked?: boolean;
  /** An existing Builder credential doesn't finish a connect until the AN Studio link lands. */
  anStudioLinkPending?: boolean;
  authError?: { message: string; at: number };
}

export function hasBuilderOAuthCredential(
  status: Pick<BuilderStatus, "configured" | "envManaged"> & {
    credentialSource?: BuilderStatus["credentialSource"] | null;
  },
): boolean {
  return (
    status.configured &&
    status.credentialSource !== "env" &&
    (!status.envManaged || status.credentialSource != null)
  );
}

export function useBuilderStatus({
  enabled = true,
}: { enabled?: boolean } = {}) {
  const [status, setStatus] = useState<BuilderStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const lastGoodStatusRef = useRef<BuilderStatus | null>(null);
  const requestGenerationRef = useRef(0);

  const fetchStatus = useCallback(async () => {
    if (!enabled) return;
    const requestGeneration = ++requestGenerationRef.current;
    const isCurrentRequest = () =>
      requestGeneration === requestGenerationRef.current;
    const keepLastGoodStatus = (message: string) => {
      if (!isCurrentRequest()) return;
      const lastGoodStatus = lastGoodStatusRef.current;
      setStatus(lastGoodStatus);
      setStale(!!lastGoodStatus);
      setError(message);
    };

    try {
      const res = await fetch(
        agentNativePath("/_agent-native/connection-status/builder"),
        {
          headers: {
            "x-agent-native-preview-origin": window.location.origin,
          },
        },
      );
      if (!res.ok) {
        keepLastGoodStatus(`Builder status unavailable (${res.status})`);
        return;
      }
      const nextStatus = (await res.json()) as BuilderStatus;
      if (!isCurrentRequest()) return;
      lastGoodStatusRef.current = nextStatus;
      setStatus(nextStatus);
      setStale(false);
      setError(null);
    } catch (err) {
      const message =
        err instanceof Error
          ? `Builder status unavailable: ${err.message}`
          : "Builder status unavailable";
      keepLastGoodStatus(message);
    } finally {
      if (isCurrentRequest()) setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      requestGenerationRef.current += 1;
      setStatus(null);
      setLoading(false);
      setError(null);
      setStale(false);
      lastGoodStatusRef.current = null;
      return;
    }
    setLoading(true);
    let initialFetchRan = false;
    const cancelInitialFetch = scheduleAfterPaint(() => {
      initialFetchRan = true;
      void fetchStatus();
    });
    const refreshNow = () => {
      if (!initialFetchRan) {
        initialFetchRan = true;
        cancelInitialFetch();
      }
      void fetchStatus();
    };

    function onFocus() {
      refreshNow();
    }
    function onVisibility() {
      if (document.visibilityState === "visible") refreshNow();
    }
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("agent-engine:configured-changed", refreshNow);
    return () => {
      requestGenerationRef.current += 1;
      cancelInitialFetch();
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("agent-engine:configured-changed", refreshNow);
    };
  }, [enabled, fetchStatus]);

  return { status, loading, error, stale, refetch: fetchStatus };
}

export interface BuilderConnectTransport {
  readStatus: (input: {
    connectAttemptId?: string;
    signal?: AbortSignal;
  }) => Promise<BuilderStatus | null>;
  activateAccount: (input: {
    provisioningToken: string;
    scope?: BuilderConnectionScope | null;
    connectToken?: string | null;
    source?: string;
    flow?: string;
    signal?: AbortSignal;
  }) => Promise<BuilderAccountActivationResult>;
  openConnectUrl?: (input: {
    connectAttemptId: string;
    scope?: BuilderConnectionScope;
    source?: string;
    flow?: string;
  }) => Promise<{ ok: true } | { ok: false; error: string }>;
}

export interface BuilderConnectFlowOptions {
  enabled?: boolean;
  popupUrl?: string;
  provisionAccount?: boolean;
  trackingSource?: string;
  trackingFlow?: string;
  transport?: BuilderConnectTransport;
  onConnected?: (state: { orgName: string | null }) => void | Promise<void>;
}

export interface BuilderConnectStartOptions {
  trackingSource?: string;
  trackingFlow?: string;
  provisionAccount?: boolean;
  /**
   * Connect or reconnect exactly this connection. The attempt then finishes
   * only when that grant is saved, not when any connection is configured.
   * Omit to let the server pick by role (owner/admin: org; member: personal).
   */
  scope?: BuilderConnectionScope;
}

export type BuilderConnectErrorKind = "status-read" | "connection" | "launch";

export interface BuilderConnectFlow {
  configured: boolean;
  provisionAccount?: boolean;
  statusCheckEnabled: boolean;
  statusResolved: boolean;
  statusReadSettledCount: number;
  envManaged: boolean;
  /** @deprecated Read `effective` and `grants`; kept for one release. */
  credentialSource?: BuilderStatus["credentialSource"] | null;
  /** @deprecated Read `grants` and `canConnect`; kept for one release. */
  canDisconnect?: boolean;
  /**
   * The caller's org and personal Builder.io grants. Null until a status read
   * returns them, or when the server could not read them.
   */
  grants: BuilderGrantsStatus | null;
  /** The connection in effect for this caller, or null when none is known. */
  effective: BuilderEffectiveConnection | null;
  /** Which connection this caller may connect or reconnect. */
  canConnect: Record<BuilderConnectionScope, boolean>;
  agentNativeProvisioningEnabled: boolean;
  codeChangeConfigured: boolean;
  builderEnabled: boolean;
  orgName: string | null;
  connecting: boolean;
  error: string | null;
  errorKind: BuilderConnectErrorKind | null;
  /** The most recent terminal Builder connection attempt error, if any. */
  terminalError: string | null;
  /** Durable credential rejection, separate from a failed reconnect attempt. */
  authError?: BuilderStatus["authError"] | null;
  /** The most recent Builder connection-status read failed. */
  statusUnavailable: boolean;
  accountExists: boolean;
  hasFetchedStatus: boolean;
  start: (options?: BuilderConnectStartOptions) => void;
  disconnect?: (scope: BuilderConnectionScope) => Promise<void>;
  cancel: () => void;
  retry: () => boolean;
}

const POLL_INTERVAL_MS = 2000;
const MAX_POLL_INTERVAL_MS = 30_000;
const POLL_TIMEOUT_MS = 5 * 60 * 1000;
export const POPUP_CLOSED_CONFIRMATION_GRACE_MS = 20_000;
const POPUP_LOAD_TIMEOUT_MS = 20_000;
const STATUS_FETCH_ABORT_MS = 10_000;
const CALLBACK_SUCCESS_STATUS_RETRY_MS = 500;
const CALLBACK_SUCCESS_STATUS_RETRIES = 10;
const BUILDER_CONNECT_PARAM = "_an_connect";
const BUILDER_CONNECT_ATTEMPT_PARAM = "_an_connect_attempt";
const BUILDER_SIGNUP_SOURCE_PARAM = "signupSource";
const BUILDER_AGENT_NATIVE_FLOW_PARAM = "agentNativeFlow";
const BUILDER_AGENT_NATIVE_CONNECT_SOURCE_PARAM = "agentNativeConnectSource";
const BUILDER_AGENT_NATIVE_APP_PARAM = "agentNativeApp";
const BUILDER_AGENT_NATIVE_TEMPLATE_PARAM = "agentNativeTemplate";
declare const __AGENT_NATIVE_TEMPLATE__: string | undefined;
const BUILDER_SIGNUP_SOURCE = "agent-native";
const STATUS_CONNECT_URL_TTL_MS = 9 * 60 * 1000;

function cleanTrackingParam(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, 120) : null;
}

function inferBuilderConnectTrackingFlow(source: string | undefined): string {
  const normalized = source?.toLowerCase() ?? "";
  if (normalized.includes("background_agent")) return "background_agent";
  if (
    normalized.includes("code_required") ||
    normalized.includes("code_access") ||
    normalized.includes("connect_builder_card")
  ) {
    return "background_agent";
  }
  if (normalized.includes("browser")) return "browser_automation";
  if (normalized.includes("voice") || normalized.includes("transcription")) {
    return "voice_transcription";
  }
  if (normalized.includes("upload")) return "file_upload";
  if (normalized.includes("hosting")) return "hosting";
  if (normalized.includes("database")) return "database";
  if (normalized.includes("auth_settings")) return "auth";
  return "connect_llm";
}

function normalizeTrackingSlug(
  value: string | null | undefined,
): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const unscoped = trimmed.startsWith("@")
    ? (trimmed.split("/").pop() ?? trimmed)
    : trimmed;
  const slug = unscoped
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || null;
}

function inferBuilderConnectTrackingIdentity(options: {
  app?: string;
  template?: string;
}): { app: string | null; template: string | null } {
  const env =
    (
      import.meta as ImportMeta & {
        env?: Record<string, string | undefined>;
      }
    ).env ?? {};
  const app =
    normalizeTrackingSlug(options.app) ??
    normalizeTrackingSlug(env.VITE_AGENT_NATIVE_APP) ??
    normalizeTrackingSlug(injectedAgentNativeAppId());
  const template =
    normalizeTrackingSlug(options.template) ??
    normalizeTrackingSlug(env.VITE_AGENT_NATIVE_TEMPLATE) ??
    normalizeTrackingSlug(env.VITE_APP_TEMPLATE) ??
    normalizeTrackingSlug(
      typeof __AGENT_NATIVE_TEMPLATE__ === "string"
        ? __AGENT_NATIVE_TEMPLATE__
        : undefined,
    );

  return { app, template };
}

function applyBuilderConnectTrackingParams(
  params: URLSearchParams,
  tracking: {
    source?: string | null;
    flow: string;
    app?: string | null;
    template?: string | null;
  },
) {
  params.set(BUILDER_SIGNUP_SOURCE_PARAM, BUILDER_SIGNUP_SOURCE);
  params.set(BUILDER_AGENT_NATIVE_FLOW_PARAM, tracking.flow);
  if (tracking.source) {
    params.set(BUILDER_AGENT_NATIVE_CONNECT_SOURCE_PARAM, tracking.source);
  }
  if (tracking.app) {
    params.set(BUILDER_AGENT_NATIVE_APP_PARAM, tracking.app);
  }
  if (tracking.template) {
    params.set(BUILDER_AGENT_NATIVE_TEMPLATE_PARAM, tracking.template);
  }
}

export function withBuilderConnectTrackingParams(
  url: string,
  options: {
    source?: string;
    flow?: string;
    app?: string;
    template?: string;
  } = {},
): string {
  const source = cleanTrackingParam(options.source);
  const flow =
    cleanTrackingParam(options.flow) ??
    inferBuilderConnectTrackingFlow(source ?? undefined);
  const { app, template } = inferBuilderConnectTrackingIdentity(options);
  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost";

  try {
    const parsed = new URL(url, origin);
    applyBuilderConnectTrackingParams(parsed.searchParams, {
      source,
      flow,
      app,
      template,
    });

    const redirectUrl = parsed.searchParams.get("redirect_url");
    if (redirectUrl) {
      const parsedRedirect = new URL(redirectUrl);
      applyBuilderConnectTrackingParams(parsedRedirect.searchParams, {
        source,
        flow,
        app,
        template,
      });
      parsed.searchParams.set("redirect_url", parsedRedirect.toString());
    }

    applyBuilderUtmTrackingParams(parsed.searchParams, { content: source });

    return parsed.toString();
  } catch {
    return url;
  }
}

function isAgentNativeDesktop() {
  if (typeof navigator === "undefined") return false;
  return /AgentNativeDesktop/i.test(navigator.userAgent || "");
}

function isDesktopHostRenderer() {
  if (typeof window === "undefined") return false;
  return Boolean((window as Window & { electronAPI?: unknown }).electronAPI);
}

function hasSignedConnectToken(url: string | null | undefined): boolean {
  if (!url || typeof window === "undefined") return false;
  try {
    return new URL(url, window.location.origin).searchParams.has(
      BUILDER_CONNECT_PARAM,
    );
  } catch {
    return false;
  }
}

function isFreshSignedConnectUrl(
  url: string | null,
  fetchedAt: number | null,
): url is string {
  return (
    hasSignedConnectToken(url) &&
    typeof fetchedAt === "number" &&
    Date.now() - fetchedAt < STATUS_CONNECT_URL_TTL_MS
  );
}

function createBuilderConnectAttemptId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function isCurrentConnectError(
  error: { message: string; at: number } | undefined,
  startedAt: number | null,
  reauthorizationRequired = false,
): error is { message: string; at: number } {
  // An expired existing grant is status, not a failure of the new callback.
  if (reauthorizationRequired || !error?.message) return false;
  if (!startedAt) return true;
  return typeof error.at !== "number" || error.at >= startedAt - 1000;
}

function isCodeChangeConfigured(
  status:
    | Pick<BuilderStatus, "privateKeyConfigured" | "publicKeyConfigured">
    | null
    | undefined,
): boolean {
  return !!status?.privateKeyConfigured && !!status?.publicKeyConfigured;
}

function showBuilderConnectPopupPlaceholder(opened: Window) {
  try {
    opened.document.title = "Opening Builder.io";
    opened.document.body.style.margin = "0";
    opened.document.body.style.background = "#111";
    opened.document.body.style.color = "#ddd";
    opened.document.body.style.fontFamily =
      '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    opened.document.body.style.display = "flex";
    opened.document.body.style.alignItems = "center";
    opened.document.body.style.justifyContent = "center";
    opened.document.body.style.height = "100vh";
    opened.document.body.textContent = "Opening Builder.io...";
  } catch {
    // Popup may already be cross-origin or browser may block document writes.
  }
}

function navigateBuilderConnectPopup(opened: Window, url: string): boolean {
  try {
    opened.location.href = url;
    return true;
  } catch {
    try {
      opened.close();
    } catch {
      // Ignore close failures.
    }
    return false;
  }
}

function waitForBuilderConnectPopupLoad(
  opened: Window,
  shouldCancel: () => boolean,
): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    let cancellationTimer: ReturnType<typeof setInterval> | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const onLoad = () => finish(true);
    const finish = (ready: boolean) => {
      if (settled) return;
      settled = true;
      if (cancellationTimer !== null) clearInterval(cancellationTimer);
      if (timeoutId !== null) clearTimeout(timeoutId);
      try {
        opened.removeEventListener("load", onLoad);
      } catch {
        // coercion-ok: cleanup is best effort after a popup becomes unavailable.
        // Ignore a popup that became unavailable before cleanup.
      }
      resolve(ready);
    };
    try {
      if (shouldCancel()) {
        finish(false);
        return;
      }
      cancellationTimer = setInterval(() => {
        if (shouldCancel()) finish(false);
      }, POLL_INTERVAL_MS);
      timeoutId = setTimeout(() => finish(false), POPUP_LOAD_TIMEOUT_MS);
      opened.addEventListener("load", onLoad);
    } catch {
      finish(false);
    }
  });
}

export function isPopupClosed(popup: Window | null): boolean {
  if (!popup) return false;
  try {
    return popup.closed === true;
  } catch {
    // coercion-ok: `.closed` is readable cross-origin in every supported
    // browser; a throw here means the reference itself is unusable, which is
    // indistinguishable from "still open" for this check's purpose.
    return false;
  }
}

function isEmbeddedWindow(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

async function openBuilderConnectViaMcpHost(url: string): Promise<boolean> {
  const request = openMcpAppHostLink(url);
  if (!request) return false;
  try {
    return await request;
  } catch {
    return false;
  }
}

function notifyAgentEngineConfiguredChanged(source: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("agent-engine:configured-changed", {
      detail: { source },
    }),
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTrustedBuilderConnectMessageOrigin(origin: string): boolean {
  if (typeof window !== "undefined" && origin === window.location.origin) {
    return true;
  }
  try {
    const hostname = new URL(origin).hostname.toLowerCase();
    return (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "::1" ||
      hostname === "builder.io" ||
      hostname.endsWith(".builder.io") ||
      hostname === "builder.my" ||
      hostname.endsWith(".builder.my") ||
      hostname === "builderio.xyz" ||
      hostname.endsWith(".builderio.xyz") ||
      hostname === "builderio.dev" ||
      hostname.endsWith(".builderio.dev") ||
      hostname === "builder.codes" ||
      hostname.endsWith(".builder.codes") ||
      hostname === "agent-native.com" ||
      hostname.endsWith(".agent-native.com")
    );
  } catch {
    return false;
  }
}

export interface OpenBuilderConnectPopupOptions {
  url?: string;
  source?: string;
  flow?: string;
  features?: string;
}

export function openBuilderConnectPopup(
  options: OpenBuilderConnectPopupOptions = {},
): Window | null {
  return openConnectWindow(options);
}

function openConnectWindow(
  {
    url,
    source = "builder_connect",
    flow,
    features = "noopener,noreferrer",
  }: OpenBuilderConnectPopupOptions,
  fallback?: { url: string; onOpened: () => void },
): Window | null {
  if (typeof window === "undefined") return null;
  const origin = getCallbackOrigin() || window.location.origin;
  const href =
    url ??
    new URL(agentNativePath("/_agent-native/builder/connect"), origin).href;
  const trackedHref =
    href === "about:blank"
      ? href
      : withBuilderConnectTrackingParams(href, { source, flow });
  const connectUrlKind = url ? "provided" : "default";
  const trackingFlow =
    cleanTrackingParam(flow) ?? inferBuilderConnectTrackingFlow(source);
  trackEvent("builder connect clicked", {
    feature: "builder",
    stage: "client",
    source,
    flow: trackingFlow,
    connect_url_kind: connectUrlKind,
  });
  try {
    let opened = window.open(trackedHref, "_blank", features);
    if (!opened && fallback) {
      opened = window.open(
        withBuilderConnectTrackingParams(fallback.url, {
          source,
          ...(flow !== undefined ? { flow } : {}),
        }),
        "_blank",
        features,
      );
      if (opened) fallback.onOpened();
    }
    if (!opened && !/AgentNativeDesktop/i.test(navigator.userAgent || "")) {
      trackEvent("builder connect popup blocked", {
        feature: "builder",
        stage: "client",
        source,
        flow: trackingFlow,
        connect_url_kind: connectUrlKind,
      });
    }
    return opened;
  } catch {
    trackEvent("builder connect failed", {
      feature: "builder",
      stage: "client",
      reason: "popup_open_exception",
      source,
      flow: trackingFlow,
      connect_url_kind: connectUrlKind,
    });
    return null;
  }
}

export type BuilderAccountActivationResult =
  | { ok: true }
  | {
      ok: false;
      /** The server's code, or `network_error` / `http_<status>` without one. */
      code: string;
      /** The server's message; null when it sent none. */
      message: string | null;
    };

/**
 * Create and connect a Builder.io account in one server request. Unlike
 * signing in to an existing account, this needs no popup.
 */
export async function requestBuilderAccountActivation({
  provisioningToken,
  scope,
  connectToken,
  source,
  flow,
  signal,
}: {
  provisioningToken: string;
  scope?: BuilderConnectionScope | null;
  connectToken?: string | null;
  source?: string;
  flow?: string;
  signal?: AbortSignal;
}): Promise<BuilderAccountActivationResult> {
  const origin = getCallbackOrigin() || window.location.origin;
  const { app, template } = inferBuilderConnectTrackingIdentity({});
  const url = withBuilderConnectTrackingParams(
    new URL(agentNativePath("/_agent-native/builder/provision"), origin).href,
    {
      source,
      flow,
      app: app ?? undefined,
      template: template ?? undefined,
    },
  );
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provisioningToken,
        ...(scope ? { scope } : {}),
        ...(connectToken ? { connectToken } : {}),
      }),
      signal,
    });
  } catch {
    return { ok: false, code: "network_error", message: null };
  }
  const body = (await response.json().catch(
    () => null, // coercion-ok: a non-JSON answer is reported below as http_<status>
  )) as { ok?: unknown; code?: unknown; message?: unknown } | null;
  if (response.ok && body?.ok === true) return { ok: true };
  return {
    ok: false,
    code:
      typeof body?.code === "string" ? body.code : `http_${response.status}`,
    message: typeof body?.message === "string" ? body.message : null,
  };
}

const BUILDER_CONNECTION_SCOPE_PARAM = "scope";

interface BuilderConnectionsState {
  authError: BuilderStatus["authError"] | null;
  grants: BuilderGrantsStatus | null;
  effective: BuilderEffectiveConnection | null;
  canConnect: Record<BuilderConnectionScope, boolean>;
}

const NO_BUILDER_CONNECTIONS: BuilderConnectionsState = {
  authError: null,
  grants: null,
  effective: null,
  canConnect: { org: false, personal: false },
};

function builderConnectionsFromStatus(
  s: Pick<BuilderStatus, "grants" | "effective" | "canConnect" | "authError">,
): BuilderConnectionsState {
  return {
    authError: s.authError ?? null,
    grants: s.grants ?? null,
    effective: s.effective ?? null,
    canConnect: {
      org: s.canConnect?.org === true,
      personal: s.canConnect?.personal === true,
    },
  };
}

/** The grant a scoped connect attempt is waiting for, as it was at start. */
export interface BuilderConnectTarget {
  scope: BuilderConnectionScope;
  hadGrant: boolean;
  connectedAtAtStart: number | null;
}

/**
 * Whether a status read finishes the running connect attempt. An unscoped
 * attempt finishes once an OAuth credential is configured. A scoped one waits
 * for its own grant to be newly saved: a member already riding the org grant
 * is "configured" before their personal connect has even begun.
 */
export function isBuilderConnectComplete(
  s: Pick<
    BuilderStatus,
    | "configured"
    | "envManaged"
    | "grants"
    | "anStudioLinked"
    | "anStudioLinkPending"
  > & {
    credentialSource?: BuilderStatus["credentialSource"] | null;
  },
  target: BuilderConnectTarget | null,
): boolean {
  if (s.anStudioLinked) return true;
  if (!target) return !s.anStudioLinkPending && hasBuilderOAuthCredential(s);
  const grant = s.grants?.[target.scope];
  if (!grant || grant.needsReconnect) return false;
  return !target.hadGrant || grant.connectedAt !== target.connectedAtAtStart;
}

export function useBuilderConnectFlow(
  opts: BuilderConnectFlowOptions = {},
): BuilderConnectFlow {
  const t = useT();
  const {
    enabled = true,
    popupUrl,
    provisionAccount = false,
    trackingSource = "builder_connect_flow",
    trackingFlow,
    transport,
    onConnected,
  } = opts;
  const [configured, setConfigured] = useState(false);
  const [codeChangeConfigured, setCodeChangeConfigured] = useState(false);
  const [envManaged, setEnvManaged] = useState(false);
  const [credentialSource, setCredentialSource] = useState<
    BuilderStatus["credentialSource"] | null
  >(null);
  const [canDisconnect, setCanDisconnect] = useState(false);
  const [connections, setConnectionsState] = useState<BuilderConnectionsState>(
    NO_BUILDER_CONNECTIONS,
  );
  // Mirrors `connections` so start() can record the target grant as it was at
  // click time without re-creating the callback on every status read.
  const disconnectPendingRef = useRef(false);
  const connectionMutationRevisionRef = useRef(0);
  const connectionsRef = useRef<BuilderConnectionsState>(
    NO_BUILDER_CONNECTIONS,
  );
  const setConnections = useCallback((next: BuilderConnectionsState) => {
    connectionsRef.current = next;
    setConnectionsState(next);
  }, []);
  const connectTargetRef = useRef<BuilderConnectTarget | null>(null);
  const [agentNativeProvisioningEnabled, setAgentNativeProvisioningEnabled] =
    useState(false);
  const [agentNativeProvisioningToken, setAgentNativeProvisioningToken] =
    useState<string | null>(null);
  const [builderEnabled, setBuilderEnabled] = useState(false);
  const [orgName, setOrgName] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [reconciling, setReconciling] = useState<string | null>(null);
  const pollEpochRef = useRef(0);
  const [pollEpoch, setPollEpoch] = useState(0);
  const pendingPollRef = useRef<number | null>(null);
  const errorRevisionRef = useRef(0);
  const [errorState, setErrorState] = useState<{
    kind: BuilderConnectErrorKind;
    message: string;
    revision: number;
  } | null>(null);
  const error = errorState?.message ?? null;
  const errorKind = errorState?.kind ?? null;
  const setError = useCallback(
    (message: string | null, kind: BuilderConnectErrorKind = "connection") => {
      setErrorState(
        message
          ? { kind, message, revision: ++errorRevisionRef.current }
          : null,
      );
    },
    [],
  );
  const [statusUnavailableRevision, setStatusUnavailableRevision] = useState<
    number | null
  >(null);
  const statusUnavailable = statusUnavailableRevision !== null;
  const [accountExists, setAccountExists] = useState(false);
  const [hasFetchedStatus, setHasFetchedStatus] = useState(false);
  const [statusResolved, setStatusResolved] = useState(false);
  const [statusReadSettledCount, setStatusReadSettledCount] = useState(0);
  const [statusConnectUrl, setStatusConnectUrl] = useState<string | null>(null);
  const statusConnectUrlAtRef = useRef<number | null>(null);
  const connectStartedAtRef = useRef<number | null>(null);
  const provisionAccountAttemptRef = useRef(false);
  const connectAttemptIdRef = useRef<string | null>(null);
  const cancelledConnectAttemptIdRef = useRef<string | null>(null);
  const blockedLaunchRef = useRef<{
    from: string | null;
    to: string;
    revision: number;
  } | null>(null);
  const activePopupRef = useRef<Window | null>(null);
  const confirmConnectSuccessRef = useRef<(attemptId: string) => Promise<void>>(
    async () => {},
  );
  const popupClosedAtRef = useRef<number | null>(null);
  const callbackSuccessStartedAtRef = useRef<number | null>(null);
  const callbackSuccessInFlightAtRef = useRef<number | null>(null);
  const callbackSuccessCancelRef = useRef<{
    started: number;
    cancel: () => void;
  } | null>(null);
  const callbackSuccessRequestControllerRef = useRef<{
    started: number;
    controller: AbortController;
  } | null>(null);
  const retryStatusRef = useRef<() => boolean>(() => false);
  const statusUnavailableRef = useRef(false);
  const markStatusUnavailable = useCallback(() => {
    statusUnavailableRef.current = true;
    setStatusUnavailableRevision(++errorRevisionRef.current);
  }, []);
  const markStatusAvailable = useCallback(() => {
    statusUnavailableRef.current = false;
    setStatusUnavailableRevision(null);
  }, []);
  const statusPollFailuresRef = useRef(0);
  const mountedRef = useRef(true);
  const notifiedConnectedRef = useRef(false);
  const notifyProvisionedAccount = useCallback(() => {
    if (!provisionAccountAttemptRef.current) return;
    provisionAccountAttemptRef.current = false;
    toast.success(t("agentChat.onboarding.builderAccountCreated"));
  }, [t]);
  const onConnectedRef = useRef(onConnected);
  onConnectedRef.current = onConnected;
  const activeTrackingRef = useRef<{ source: string; flow?: string }>({
    source: trackingSource,
    flow: trackingFlow,
  });
  // A new generation must not wait for a transport that ignores abort.
  const getConnectPollInterval = useCallback(
    () =>
      Math.min(
        MAX_POLL_INTERVAL_MS,
        POLL_INTERVAL_MS * 2 ** statusPollFailuresRef.current,
      ),
    [pollEpoch],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const desktopBridge = (
      window as Window & {
        agentNativeDesktop?: {
          oauth?: {
            onSystemBrowserReturned?: (
              callback: (attemptId: string | null) => void,
            ) => () => void;
            onPopupClosed: (
              callback: (attemptId: string | null) => void,
            ) => () => void;
          };
        };
      }
    ).agentNativeDesktop;
    const removeSystemBrowserReturn =
      desktopBridge?.oauth?.onSystemBrowserReturned?.((attemptId) => {
        if (!attemptId || attemptId !== connectAttemptIdRef.current) return;
        retryStatusRef.current();
      });
    const removePopupClosed = desktopBridge?.oauth?.onPopupClosed(
      (attemptId) => {
        if (!attemptId || attemptId !== connectAttemptIdRef.current) return;
        const started = connectStartedAtRef.current;
        if (
          started !== null &&
          callbackSuccessStartedAtRef.current === started
        ) {
          popupClosedAtRef.current ??= Date.now();
          return;
        }
        popupClosedAtRef.current ??= Date.now();
        if (callbackSuccessCancelRef.current?.started === started) {
          callbackSuccessCancelRef.current.cancel();
        }
        if (callbackSuccessRequestControllerRef.current?.started === started) {
          callbackSuccessRequestControllerRef.current.controller.abort();
        }
      },
    );
    return () => {
      removeSystemBrowserReturn?.();
      removePopupClosed?.();
    };
  }, []);

  const fetchStatus = useCallback(
    async (signal?: AbortSignal, connectAttemptId?: string) => {
      if (!enabled) return null;
      const origin = getCallbackOrigin() || window.location.origin;
      const ownController =
        !signal && typeof AbortController !== "undefined"
          ? new AbortController()
          : null;
      const timeoutId = ownController
        ? setTimeout(() => ownController.abort(), STATUS_FETCH_ABORT_MS)
        : null;
      try {
        if (transport) {
          return await transport.readStatus({
            connectAttemptId,
            signal: signal ?? ownController?.signal,
          });
        }
        const statusUrl = new URL(
          agentNativePath("/_agent-native/connection-status/builder"),
          origin,
        );
        if (connectAttemptId) {
          statusUrl.searchParams.set(
            BUILDER_CONNECT_ATTEMPT_PARAM,
            connectAttemptId,
          );
        }
        const r = await fetch(statusUrl.href, {
          headers: {
            "x-agent-native-preview-origin": window.location.origin,
          },
          signal: signal ?? ownController?.signal,
        });
        if (!r.ok) return null;
        return (await r.json()) as Pick<
          BuilderStatus,
          | "configured"
          | "agentNativeProvisioningEnabled"
          | "agentNativeProvisioningToken"
          | "envManaged"
          | "canDisconnect"
          | "builderEnabled"
          | "orgName"
          | "connectUrl"
          | "credentialSource"
          | "grants"
          | "effective"
          | "canConnect"
          | "builderReauthorizationRequired"
          | "connectError"
          | "authError"
          | "privateKeyConfigured"
          | "publicKeyConfigured"
        >;
      } catch {
        // coercion-ok: null means "status unknown this tick" and callers hold
        // their previous state rather than rendering a disconnected Builder.
        return null;
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
      }
    },
    [enabled, transport],
  );

  useEffect(() => {
    if (!enabled) {
      setConfigured(false);
      setCodeChangeConfigured(false);
      setEnvManaged(false);
      setCredentialSource(null);
      setConnections(NO_BUILDER_CONNECTIONS);
      connectTargetRef.current = null;
      setCanDisconnect(false);
      setAgentNativeProvisioningEnabled(false);
      setAgentNativeProvisioningToken(null);
      setBuilderEnabled(false);
      setOrgName(null);
      setConnecting(false);
      setReconciling(null);
      setError(null);
      markStatusAvailable();
      setAccountExists(false);
      setHasFetchedStatus(false);
      setStatusResolved(false);
      setStatusReadSettledCount(0);
      setStatusConnectUrl(null);
      statusConnectUrlAtRef.current = null;
      connectAttemptIdRef.current = null;
      retryStatusRef.current = () => false;
      return;
    }
    mountedRef.current = true;
    let cancelled = false;
    let refreshGeneration = 0;
    const refresh = async () => {
      const errorRevisionAtStart = errorRevisionRef.current;
      const attemptIdAtStart = connectAttemptIdRef.current;
      const generation = ++refreshGeneration;
      const mutationRevision = connectionMutationRevisionRef.current;
      const isCurrentRefresh = () =>
        generation === refreshGeneration &&
        !disconnectPendingRef.current &&
        mutationRevision === connectionMutationRevisionRef.current;
      const s = await fetchStatus();
      const blocked = blockedLaunchRef.current;
      const sameBlockedLaunch =
        blocked?.from === attemptIdAtStart &&
        blocked.to === connectAttemptIdRef.current &&
        blocked.revision === errorRevisionRef.current;
      if (
        cancelled ||
        !mountedRef.current ||
        !isCurrentRefresh() ||
        (!sameBlockedLaunch &&
          (connectAttemptIdRef.current !== attemptIdAtStart ||
            errorRevisionRef.current !== errorRevisionAtStart))
      )
        return;
      setHasFetchedStatus(true);
      setStatusReadSettledCount((count) => count + 1);
      if (!s) {
        if (sameBlockedLaunch) {
          statusUnavailableRef.current = true;
          setStatusUnavailableRevision(errorRevisionAtStart);
        } else markStatusUnavailable();
        return;
      }
      if (statusUnavailableRef.current) {
        markStatusAvailable();
      }
      setStatusResolved(true);
      setConfigured(!!s.configured);
      setCodeChangeConfigured(isCodeChangeConfigured(s));
      setEnvManaged(!!s.envManaged);
      setCredentialSource(s.credentialSource ?? null);
      setConnections(builderConnectionsFromStatus(s));
      setCanDisconnect(!!s.canDisconnect);
      setAgentNativeProvisioningEnabled(!!s.agentNativeProvisioningEnabled);
      setAgentNativeProvisioningToken(s.agentNativeProvisioningToken ?? null);
      if (
        !connectAttemptIdRef.current ||
        cancelledConnectAttemptIdRef.current !== connectAttemptIdRef.current
      )
        setAccountExists(s.connectError?.code === "account_exists");
      setBuilderEnabled(!!s.builderEnabled);
      const nextConnectUrl = s.connectUrl ?? null;
      setStatusConnectUrl(nextConnectUrl);
      statusConnectUrlAtRef.current = nextConnectUrl ? Date.now() : null;
      const org = s.orgName ?? null;
      setOrgName(org);
      const connectComplete = isBuilderConnectComplete(
        s,
        connectTargetRef.current,
      );
      if (connectComplete) {
        connectStartedAtRef.current = null;
        setConnecting(false);
        setReconciling(null);
      }
      if (connectComplete && !notifiedConnectedRef.current) {
        notifiedConnectedRef.current = true;
        notifyProvisionedAccount();
        notifyAgentEngineConfiguredChanged("builder-status");
        try {
          await onConnectedRef.current?.({ orgName: org });
        } catch {
          // The caller's callback is a UI convenience; status is already set.
        }
      } else if (!connectComplete) {
        notifiedConnectedRef.current = false;
      }
      if (errorRevisionRef.current === errorRevisionAtStart) {
        const activeConnectStartedAt = connectStartedAtRef.current;
        if (
          !activeConnectStartedAt &&
          s.builderReauthorizationRequired &&
          s.connectError?.message
        ) {
          setError(s.connectError.message);
        } else if (
          (!connectAttemptIdRef.current ||
            cancelledConnectAttemptIdRef.current !==
              connectAttemptIdRef.current) &&
          isCurrentConnectError(
            s.connectError,
            activeConnectStartedAt,
            s.builderReauthorizationRequired,
          )
        ) {
          setError(s.connectError.message);
        } else if (!activeConnectStartedAt && s.authError?.message) {
          setError(s.authError.message);
        } else if (s.configured) {
          setError(null);
        }
      }
    };
    retryStatusRef.current = () => {
      void refresh();
      return true;
    };
    let initialRefreshRan = false;
    const cancelInitialRefresh = scheduleAfterPaint(() => {
      initialRefreshRan = true;
      void refresh();
    });
    const refreshNow = () => {
      if (!initialRefreshRan) {
        initialRefreshRan = true;
        cancelInitialRefresh();
      }
      void refresh();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshNow();
    };
    window.addEventListener("focus", refreshNow);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("agent-engine:configured-changed", refreshNow);
    return () => {
      cancelled = true;
      mountedRef.current = false;
      cancelInitialRefresh();
      retryStatusRef.current = () => false;
      window.removeEventListener("focus", refreshNow);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("agent-engine:configured-changed", refreshNow);
    };
  }, [
    enabled,
    fetchStatus,
    markStatusAvailable,
    markStatusUnavailable,
    notifyProvisionedAccount,
    setError,
  ]);

  useEffect(() => {
    if (!reconciling) return;
    const timer = setTimeout(
      () => {
        if (connectAttemptIdRef.current !== reconciling) return;
        callbackSuccessCancelRef.current?.cancel();
        callbackSuccessRequestControllerRef.current?.controller.abort();
        connectStartedAtRef.current = null;
        setReconciling(null);
        if (pendingPollRef.current === pollEpochRef.current)
          markStatusUnavailable();
      },
      POPUP_CLOSED_CONFIRMATION_GRACE_MS +
        CALLBACK_SUCCESS_STATUS_RETRIES *
          (STATUS_FETCH_ABORT_MS + CALLBACK_SUCCESS_STATUS_RETRY_MS),
    );
    return () => clearTimeout(timer);
  }, [reconciling, markStatusUnavailable]);

  const retry = useCallback(() => retryStatusRef.current(), []);
  const cancel = useCallback(() => {
    const started = connectStartedAtRef.current;
    if (started === null) return;
    const attemptId = connectAttemptIdRef.current;
    setConnecting(false);
    setReconciling(attemptId);
    setPollEpoch(++pollEpochRef.current);
    provisionAccountAttemptRef.current = false;
    cancelledConnectAttemptIdRef.current = attemptId;
    popupClosedAtRef.current ??= Date.now();
    if (callbackSuccessCancelRef.current?.started === started)
      callbackSuccessCancelRef.current.cancel();
    if (callbackSuccessRequestControllerRef.current?.started === started)
      callbackSuccessRequestControllerRef.current.controller.abort();
    callbackSuccessStartedAtRef.current = null;
    try {
      activePopupRef.current?.close();
    } catch {
      // coercion-ok: cancellation state is already recorded.
      // The bounded cancellation path still applies if the browser refuses.
    }
    if (typeof window !== "undefined" && attemptId) {
      try {
        (
          window as Window & {
            agentNativeDesktop?: {
              oauth?: { cancelPopup?: (id: string) => void };
            };
          }
        ).agentNativeDesktop?.oauth?.cancelPopup?.(attemptId);
      } catch {
        // coercion-ok: cancellation state is already recorded.
        // The bounded cancellation path still applies if the desktop bridge is unavailable.
      }
    }
  }, []);

  const start = useCallback(
    (startOptions?: BuilderConnectStartOptions) => {
      if (!enabled) return;
      if (disconnectPendingRef.current) {
        setError(
          "Disconnect is still in progress. Try connecting again when it finishes.",
        );
        return;
      }
      const started = Date.now();
      const previousAttemptId = connectAttemptIdRef.current;
      const connectAttemptId = createBuilderConnectAttemptId();
      blockedLaunchRef.current = null;
      const clickTrackingSource =
        startOptions?.trackingSource ?? trackingSource;
      const clickTrackingFlow = startOptions?.trackingFlow ?? trackingFlow;
      const scopeForStart = startOptions?.scope ?? null;
      const provisionAccountForStart =
        startOptions?.provisionAccount ?? provisionAccount;
      const restoreExistingAccount = () => {
        if (!provisionAccountForStart && accountExists) {
          setAccountExists(true);
        }
      };
      const targetGrantAtStart = scopeForStart
        ? connectionsRef.current.grants?.[scopeForStart]
        : undefined;
      connectTargetRef.current = scopeForStart
        ? {
            scope: scopeForStart,
            hadGrant: targetGrantAtStart !== undefined,
            connectedAtAtStart: targetGrantAtStart?.connectedAt ?? null,
          }
        : null;
      callbackSuccessCancelRef.current?.cancel();
      callbackSuccessRequestControllerRef.current?.controller.abort();
      connectStartedAtRef.current = started;
      connectAttemptIdRef.current = connectAttemptId;
      setReconciling(null);
      setPollEpoch(++pollEpochRef.current);
      provisionAccountAttemptRef.current = provisionAccountForStart;
      cancelledConnectAttemptIdRef.current = null;
      statusPollFailuresRef.current = 0;
      callbackSuccessStartedAtRef.current = null;
      callbackSuccessInFlightAtRef.current = null;
      callbackSuccessCancelRef.current = null;
      callbackSuccessRequestControllerRef.current = null;
      activePopupRef.current = null;
      popupClosedAtRef.current = null;
      activeTrackingRef.current = {
        source: clickTrackingSource,
        flow: clickTrackingFlow,
      };
      setConnecting(true);
      setError(null);
      setAccountExists(false);

      const origin = getCallbackOrigin() || window.location.origin;
      const cachedFreshUrl = isFreshSignedConnectUrl(
        statusConnectUrl,
        statusConnectUrlAtRef.current,
      )
        ? statusConnectUrl
        : null;

      if (provisionAccountForStart) {
        const trackedFlow =
          cleanTrackingParam(clickTrackingFlow) ??
          inferBuilderConnectTrackingFlow(clickTrackingSource);
        trackEvent("builder_connect_clicked", {
          feature: "builder",
          stage: "client",
          source: clickTrackingSource,
          flow: trackedFlow,
          connect_url_kind: "provision",
        });
        const connectToken = cachedFreshUrl
          ? new URL(cachedFreshUrl, origin).searchParams.get(
              BUILDER_CONNECT_PARAM,
            )
          : null;
        const isCurrentAttempt = () =>
          mountedRef.current &&
          connectAttemptIdRef.current === connectAttemptId &&
          cancelledConnectAttemptIdRef.current !== connectAttemptId;
        const activate = async (credentials: {
          provisioningToken: string | null;
          connectToken: string | null;
        }): Promise<BuilderAccountActivationResult> =>
          credentials.provisioningToken
            ? transport
              ? transport.activateAccount({
                  provisioningToken: credentials.provisioningToken,
                  scope: scopeForStart,
                  connectToken: credentials.connectToken,
                  source: clickTrackingSource,
                  flow: clickTrackingFlow,
                })
              : requestBuilderAccountActivation({
                  provisioningToken: credentials.provisioningToken,
                  scope: scopeForStart,
                  connectToken: credentials.connectToken,
                  source: clickTrackingSource,
                  flow: clickTrackingFlow,
                })
            : { ok: false, code: "provision_token_invalid", message: null };
        // Provisioning and connect tokens expire; refresh both from one status read.
        const freshProvisioningCredentials = async () => {
          // coercion-ok: no fresh token is sent as none and refused as provision_token_invalid
          const status = await fetchStatus();
          if (!isCurrentAttempt()) return null;
          if (!status) {
            markStatusUnavailable();
            return null;
          }
          markStatusAvailable();
          if (!status?.agentNativeProvisioningEnabled) return null;
          const freshUrl = status?.connectUrl ?? null;
          const freshConnectToken = freshUrl
            ? new URL(freshUrl, origin).searchParams.get(BUILDER_CONNECT_PARAM)
            : null;
          return status.agentNativeProvisioningToken && freshConnectToken
            ? {
                provisioningToken: status.agentNativeProvisioningToken,
                connectToken: freshConnectToken,
              }
            : null;
        };
        void (async () => {
          // The provisioning token outlives the signed connect URL by a
          // minute, so cached credentials count only when both are usable.
          const cachedCredentials =
            agentNativeProvisioningEnabled &&
            agentNativeProvisioningToken &&
            connectToken
              ? {
                  provisioningToken: agentNativeProvisioningToken,
                  connectToken,
                }
              : null;
          const credentials =
            cachedCredentials ?? (await freshProvisioningCredentials());
          if (!isCurrentAttempt()) return;
          if (!credentials) {
            connectStartedAtRef.current = null;
            setConnecting(false);
            if (!statusUnavailableRef.current) {
              setError(t("agentChat.settingsShell.builder.setupStartFailed"));
            }
            return;
          }
          let result = await activate(credentials);
          let statusReadFailed = false;
          if (
            !result.ok &&
            cachedCredentials &&
            (result.code === "provision_token_invalid" ||
              result.code === "cross_origin") &&
            isCurrentAttempt()
          ) {
            const freshCredentials = await freshProvisioningCredentials();
            statusReadFailed = statusUnavailableRef.current;
            result = freshCredentials
              ? await activate(freshCredentials)
              : {
                  ok: false,
                  code: "provisioning_unavailable",
                  message: null,
                };
          }
          if (!isCurrentAttempt()) {
            notifyAgentEngineConfiguredChanged("builder-connect");
            return;
          }
          if (result.ok) {
            await confirmConnectSuccessRef.current(connectAttemptId);
            return;
          }
          if (result.code === "network_error") {
            // The server may have finished before the response was lost, so
            // look once; only a status that shows no connection ends the
            // attempt with a retryable error.
            const status = await fetchStatus();
            if (!isCurrentAttempt()) return;
            if (status) markStatusAvailable();
            else {
              markStatusUnavailable();
              statusReadFailed = true;
            }
            if (
              status &&
              isBuilderConnectComplete(status, connectTargetRef.current)
            ) {
              await confirmConnectSuccessRef.current(connectAttemptId);
              return;
            }
          }
          connectStartedAtRef.current = null;
          setConnecting(false);
          if (result.code === "account_exists") {
            setAccountExists(true);
            return;
          }
          if (!result.message) {
            trackEvent("builder_connect_failed", {
              feature: "builder",
              stage: "client",
              reason: result.code,
              source: clickTrackingSource,
              flow: trackedFlow,
              connect_url_kind: "provision",
            });
          }
          if (statusReadFailed) return;
          setError(
            result.message && result.code !== "provision_token_invalid"
              ? result.message
              : t("agentChat.settingsShell.builder.setupStartFailed"),
          );
        })();
        return;
      }

      // popupUrl props and statusConnectUrl are signed URLs minted before the
      // click. Top-level browsers use about:blank so the waiting document
      // cannot race the refreshed signed URL navigation. Embedded hosts use
      // the inert HTTP page because their popup policy can reject about:blank.
      // Desktop keeps the direct path because the Electron shell owns the popup.
      const signedPropUrl = hasSignedConnectToken(popupUrl) ? popupUrl : null;
      const fallbackUrl = new URL(
        agentNativePath("/_agent-native/builder/connect"),
        origin,
      ).href;
      const withConnectAttempt = (url: string): string => {
        const connectUrl = new URL(url, origin);
        connectUrl.searchParams.set(
          BUILDER_CONNECT_ATTEMPT_PARAM,
          connectAttemptId,
        );
        if (scopeForStart) {
          connectUrl.searchParams.set(
            BUILDER_CONNECTION_SCOPE_PARAM,
            scopeForStart,
          );
        }
        return connectUrl.toString();
      };
      const directUrl = withConnectAttempt(
        cachedFreshUrl ?? signedPropUrl ?? fallbackUrl,
      );

      if (isAgentNativeDesktop() && (transport || isDesktopHostRenderer())) {
        const openDesktopConnectUrl = transport?.openConnectUrl;
        if (!openDesktopConnectUrl) {
          connectStartedAtRef.current = null;
          setConnecting(false);
          restoreExistingAccount();
          setError(t("agentChat.settingsShell.builder.setupStartFailed"));
          return;
        }
        void (async () => {
          const status = await fetchStatus(undefined, connectAttemptId);
          const isCurrentAttempt = () =>
            mountedRef.current &&
            connectAttemptIdRef.current === connectAttemptId &&
            cancelledConnectAttemptIdRef.current !== connectAttemptId;
          if (!isCurrentAttempt()) return;
          if (!status) {
            markStatusUnavailable();
            connectStartedAtRef.current = null;
            setConnecting(false);
            restoreExistingAccount();
            return;
          }
          markStatusAvailable();
          setHasFetchedStatus(true);
          setStatusResolved(true);
          setConfigured(!!status.configured);
          setCodeChangeConfigured(isCodeChangeConfigured(status));
          setEnvManaged(!!status.envManaged);
          setCredentialSource(status.credentialSource ?? null);
          setConnections(builderConnectionsFromStatus(status));
          setCanDisconnect(!!status.canDisconnect);
          setAgentNativeProvisioningEnabled(
            !!status.agentNativeProvisioningEnabled,
          );
          setAgentNativeProvisioningToken(
            status.agentNativeProvisioningToken ?? null,
          );
          setAccountExists(status.connectError?.code === "account_exists");
          setBuilderEnabled(!!status.builderEnabled);
          setOrgName(status.orgName ?? null);
          const nextConnectUrl = status.connectUrl ?? null;
          setStatusConnectUrl(nextConnectUrl);
          statusConnectUrlAtRef.current = nextConnectUrl ? Date.now() : null;
          let signedHttpsUrl = false;
          try {
            signedHttpsUrl =
              !!nextConnectUrl && new URL(nextConnectUrl).protocol === "https:";
          } catch {
            signedHttpsUrl = false;
          }
          if (
            !nextConnectUrl ||
            !hasSignedConnectToken(nextConnectUrl) ||
            !signedHttpsUrl
          ) {
            connectStartedAtRef.current = null;
            setConnecting(false);
            setError(t("agentChat.settingsShell.builder.setupStartFailed"));
            return;
          }
          const result = await openDesktopConnectUrl({
            connectAttemptId,
            scope: scopeForStart ?? undefined,
            source: clickTrackingSource,
            flow: clickTrackingFlow,
          });
          if (!isCurrentAttempt()) return;
          if (!result?.ok) {
            connectStartedAtRef.current = null;
            setConnecting(false);
            setError(
              result?.error ??
                t("agentChat.settingsShell.builder.setupStartFailed"),
              "launch",
            );
          }
        })();
      } else if (isAgentNativeDesktop()) {
        const openDesktopWebviewUrl = (url: string) => {
          const opened = openBuilderConnectPopup({
            url,
            source: clickTrackingSource,
            ...(clickTrackingFlow !== undefined
              ? { flow: clickTrackingFlow }
              : {}),
          });
          if (opened) activePopupRef.current = opened;
        };

        if (cachedFreshUrl || signedPropUrl) {
          openDesktopWebviewUrl(directUrl);
        } else {
          void (async () => {
            const status = await fetchStatus(undefined, connectAttemptId);
            const isCurrentAttempt = () =>
              mountedRef.current &&
              connectAttemptIdRef.current === connectAttemptId &&
              cancelledConnectAttemptIdRef.current !== connectAttemptId;
            if (!isCurrentAttempt()) return;
            if (!status) {
              markStatusUnavailable();
              connectStartedAtRef.current = null;
              setConnecting(false);
              restoreExistingAccount();
              return;
            }
            markStatusAvailable();
            setHasFetchedStatus(true);
            setStatusResolved(true);
            setConfigured(!!status.configured);
            setCodeChangeConfigured(isCodeChangeConfigured(status));
            setEnvManaged(!!status.envManaged);
            setCredentialSource(status.credentialSource ?? null);
            setConnections(builderConnectionsFromStatus(status));
            setCanDisconnect(!!status.canDisconnect);
            setAgentNativeProvisioningEnabled(
              !!status.agentNativeProvisioningEnabled,
            );
            setAgentNativeProvisioningToken(
              status.agentNativeProvisioningToken ?? null,
            );
            setAccountExists(status.connectError?.code === "account_exists");
            setBuilderEnabled(!!status.builderEnabled);
            setOrgName(status.orgName ?? null);
            const nextConnectUrl = status.connectUrl || null;
            setStatusConnectUrl(nextConnectUrl);
            statusConnectUrlAtRef.current = nextConnectUrl ? Date.now() : null;
            openDesktopWebviewUrl(
              withConnectAttempt(nextConnectUrl || fallbackUrl),
            );
          })();
        }
      } else if (shouldUseOAuthRelay()) {
        const relay = getOAuthRelayEndpoints();
        const opened = relay
          ? openConnectWindow({
              url: "about:blank",
              source: clickTrackingSource,
              ...(clickTrackingFlow !== undefined
                ? { flow: clickTrackingFlow }
                : {}),
              features: "width=600,height=700",
            })
          : null;
        if (!relay || !opened) {
          connectStartedAtRef.current = null;
          setConnecting(false);
          restoreExistingAccount();
          setError(
            "Couldn't open Builder. Allow popups and try again.",
            "launch",
          );
          return;
        }
        const isCurrentRelayAttempt = () =>
          mountedRef.current &&
          connectAttemptIdRef.current === connectAttemptId &&
          connectStartedAtRef.current === started &&
          cancelledConnectAttemptIdRef.current !== connectAttemptId;
        showBuilderConnectPopupPlaceholder(opened);
        void (async () => {
          const result = await runOAuthRelayFlow({
            popup: opened,
            relay,
            isCancelled: () => !isCurrentRelayAttempt(),
            start: async () => {
              const s = await fetchStatus(undefined, connectAttemptId);
              if (s) markStatusAvailable();
              else markStatusUnavailable();
              const startUrl = withConnectAttempt(
                s?.connectUrl ?? cachedFreshUrl ?? signedPropUrl ?? fallbackUrl,
              );
              return fetchOAuthRelayStart(
                withBuilderConnectTrackingParams(startUrl, {
                  source: clickTrackingSource,
                  ...(clickTrackingFlow !== undefined
                    ? { flow: clickTrackingFlow }
                    : {}),
                }),
              );
            },
            redeemUrl: new URL(
              agentNativePath("/_agent-native/builder/callback"),
              origin,
            ).href,
          });
          if (
            !isCurrentRelayAttempt() ||
            result.status === "connected" ||
            result.status === "cancelled"
          ) {
            return;
          }
          connectStartedAtRef.current = null;
          setConnecting(false);
          restoreExistingAccount();
          trackEvent("builder_connect_failed", {
            feature: "builder",
            stage: "client",
            reason: `oauth_relay_${result.status === "failed" ? result.stage : result.status}`,
            source: clickTrackingSource,
            flow:
              cleanTrackingParam(clickTrackingFlow) ??
              inferBuilderConnectTrackingFlow(clickTrackingSource),
          });
          setError(
            result.status === "failed" && result.message
              ? result.message
              : t("agentChat.settingsShell.builder.setupFailed"),
            result.status === "failed" && result.stage === "start"
              ? "launch"
              : "connection",
          );
        })();
      } else {
        const embeddedWindow = isEmbeddedWindow();
        let popupLoadsWaitingPage = embeddedWindow;
        const opened = openConnectWindow(
          {
            url: embeddedWindow ? oauthPopupWaitingUrl() : "about:blank",
            source: clickTrackingSource,
            ...(clickTrackingFlow !== undefined
              ? { flow: clickTrackingFlow }
              : {}),
            features: "width=600,height=700",
          },
          embeddedWindow
            ? undefined
            : {
                url: oauthPopupWaitingUrl(),
                onOpened: () => {
                  popupLoadsWaitingPage = true;
                },
              },
        );
        if (opened) activePopupRef.current = opened;
        if (!opened) {
          if (!embeddedWindow) {
            connectStartedAtRef.current = null;
            setConnecting(false);
            restoreExistingAccount();
            setError(
              "Couldn't open Builder. Allow popups and try again.",
              "launch",
            );
            blockedLaunchRef.current = {
              from: previousAttemptId,
              to: connectAttemptId,
              revision: errorRevisionRef.current,
            };
            return;
          }

          const isCurrentHostAttempt = () =>
            mountedRef.current &&
            connectAttemptIdRef.current === connectAttemptId &&
            cancelledConnectAttemptIdRef.current !== connectAttemptId;
          void (async () => {
            const s = await fetchStatus(undefined, connectAttemptId);
            if (!isCurrentHostAttempt()) return;
            if (s) markStatusAvailable();
            else markStatusUnavailable();
            if (s) {
              setHasFetchedStatus(true);
              setStatusResolved(true);
              setConfigured(!!s.configured);
              setCodeChangeConfigured(isCodeChangeConfigured(s));
              setEnvManaged(!!s.envManaged);
              setCredentialSource(s.credentialSource ?? null);
              setConnections(builderConnectionsFromStatus(s));
              setCanDisconnect(!!s.canDisconnect);
              setAgentNativeProvisioningEnabled(
                !!s.agentNativeProvisioningEnabled,
              );
              setAgentNativeProvisioningToken(
                s.agentNativeProvisioningToken ?? null,
              );
              setAccountExists(s.connectError?.code === "account_exists");
              setBuilderEnabled(!!s.builderEnabled);
              const nextConnectUrl = s.connectUrl ?? null;
              setStatusConnectUrl(nextConnectUrl);
              statusConnectUrlAtRef.current = nextConnectUrl
                ? Date.now()
                : null;
              setOrgName(s.orgName ?? null);
            }

            const hostUrl = withConnectAttempt(
              s?.connectUrl ?? cachedFreshUrl ?? directUrl,
            );
            const trackedHostUrl = withBuilderConnectTrackingParams(hostUrl, {
              source: clickTrackingSource,
              flow: clickTrackingFlow,
            });
            const openedByHost =
              await openBuilderConnectViaMcpHost(trackedHostUrl);
            if (!isCurrentHostAttempt() || openedByHost) return;
            connectStartedAtRef.current = null;
            setConnecting(false);
            if (!s) restoreExistingAccount();
            setError(
              t("agentChat.settingsShell.builder.setupHostFailed"),
              "launch",
            );
          })();
        } else {
          const isCurrentConnectAttempt = () =>
            mountedRef.current &&
            connectAttemptIdRef.current === connectAttemptId &&
            connectStartedAtRef.current === started &&
            cancelledConnectAttemptIdRef.current !== connectAttemptId;
          const popupReady = popupLoadsWaitingPage
            ? waitForBuilderConnectPopupLoad(
                opened,
                () => !isCurrentConnectAttempt() || isPopupClosed(opened),
              )
            : Promise.resolve(true);
          showBuilderConnectPopupPlaceholder(opened);
          void (async () => {
            const s = await fetchStatus(undefined, connectAttemptId);
            if (!isCurrentConnectAttempt()) {
              try {
                opened.close();
              } catch {
                // coercion-ok: closing a popup from a superseded attempt is
                // best effort.
              }
              return;
            }
            if (s) markStatusAvailable();
            else markStatusUnavailable();
            if (s) {
              setHasFetchedStatus(true);
              setStatusResolved(true);
              setConfigured(!!s.configured);
              setCodeChangeConfigured(isCodeChangeConfigured(s));
              setEnvManaged(!!s.envManaged);
              setCredentialSource(s.credentialSource ?? null);
              setConnections(builderConnectionsFromStatus(s));
              setCanDisconnect(!!s.canDisconnect);
              setAgentNativeProvisioningEnabled(
                !!s.agentNativeProvisioningEnabled,
              );
              setAgentNativeProvisioningToken(
                s.agentNativeProvisioningToken ?? null,
              );
              setAccountExists(s.connectError?.code === "account_exists");
              setBuilderEnabled(!!s.builderEnabled);
              const nextConnectUrl = s.connectUrl ?? null;
              setStatusConnectUrl(nextConnectUrl);
              statusConnectUrlAtRef.current = nextConnectUrl
                ? Date.now()
                : null;
              setOrgName(s.orgName ?? null);
            }

            const freshUrl = withConnectAttempt(
              s?.connectUrl ?? cachedFreshUrl ?? signedPropUrl ?? fallbackUrl,
            );
            if (!freshUrl) {
              try {
                opened.close();
              } catch {
                // Ignore close failures.
              }
              connectStartedAtRef.current = null;
              setConnecting(false);
              setError(t("agentChat.settingsShell.builder.setupStartFailed"));
              return;
            }
            const popupLoaded = await popupReady;
            if (!isCurrentConnectAttempt()) {
              try {
                opened.close();
              } catch {
                // coercion-ok: closing a popup from a superseded attempt is
                // best effort.
              }
              return;
            }
            if (!popupLoaded) {
              try {
                opened.close();
              } catch {
                // coercion-ok: closing a failed popup is best effort.
                // Ignore close failures.
              }
              connectStartedAtRef.current = null;
              setConnecting(false);
              if (!s) restoreExistingAccount();
              setError(
                "Couldn't navigate the Builder popup. Allow popups and try again.",
                "launch",
              );
              return;
            }
            const trackedFreshUrl = withBuilderConnectTrackingParams(freshUrl, {
              source: clickTrackingSource,
              flow: clickTrackingFlow,
            });
            if (!navigateBuilderConnectPopup(opened, trackedFreshUrl)) {
              connectStartedAtRef.current = null;
              setConnecting(false);
              if (!s) restoreExistingAccount();
              setError(
                "Couldn't navigate the Builder popup. Allow popups and try again.",
                "launch",
              );
            }
          })();
        }
      }
    },
    [
      enabled,
      t,
      fetchStatus,
      markStatusAvailable,
      markStatusUnavailable,
      setError,
      transport,
      agentNativeProvisioningEnabled,
      agentNativeProvisioningToken,
      provisionAccount,
      popupUrl,
      statusConnectUrl,
      trackingFlow,
      trackingSource,
      accountExists,
    ],
  );

  usePollLoop(
    async (signal) => {
      const started = connectStartedAtRef.current;
      const attemptId = connectAttemptIdRef.current;
      const epoch = pollEpochRef.current;
      if (started == null || !attemptId) return;
      pendingPollRef.current = epoch;
      const s = await fetchStatus(signal, attemptId);
      if (pendingPollRef.current === epoch) pendingPollRef.current = null;
      if (
        !mountedRef.current ||
        connectStartedAtRef.current !== started ||
        connectAttemptIdRef.current !== attemptId ||
        pollEpochRef.current !== epoch
      ) {
        return;
      }
      if (s) {
        statusPollFailuresRef.current = 0;
      } else {
        statusPollFailuresRef.current += 1;
        markStatusUnavailable();
      }
      const orgName = s?.orgName ?? null;
      if (s) {
        if (statusUnavailableRef.current) {
          markStatusAvailable();
        }
        setHasFetchedStatus(true);
        setStatusResolved(true);
        setConfigured(!!s.configured);
        setCodeChangeConfigured(isCodeChangeConfigured(s));
        setEnvManaged(!!s.envManaged);
        setCredentialSource(s.credentialSource ?? null);
        setConnections(builderConnectionsFromStatus(s));
        setCanDisconnect(!!s.canDisconnect);
        setAgentNativeProvisioningEnabled(!!s.agentNativeProvisioningEnabled);
        setAgentNativeProvisioningToken(s.agentNativeProvisioningToken ?? null);
        if (cancelledConnectAttemptIdRef.current !== attemptId)
          setAccountExists(s.connectError?.code === "account_exists");
        setBuilderEnabled(!!s.builderEnabled);
        const nextConnectUrl = s.connectUrl ?? null;
        setStatusConnectUrl(nextConnectUrl);
        statusConnectUrlAtRef.current = nextConnectUrl ? Date.now() : null;
        setOrgName(orgName);
      }
      if (s && isBuilderConnectComplete(s, connectTargetRef.current)) {
        setAccountExists(false);
        setConnecting(false);
        setReconciling(null);
        connectStartedAtRef.current = null;
        notifiedConnectedRef.current = true;
        notifyProvisionedAccount();
        notifyAgentEngineConfiguredChanged("builder-connect");
        try {
          await onConnectedRef.current?.({ orgName });
        } catch {
          // coercion-ok: the connection itself succeeded and the UI state is
          // already flipped; re-arming the flow on a consumer callback failure
          // would reconnect an account that is connected.
        }
      } else if (
        cancelledConnectAttemptIdRef.current !== attemptId &&
        isCurrentConnectError(
          s?.connectError,
          started,
          s?.builderReauthorizationRequired,
        )
      ) {
        connectStartedAtRef.current = null;
        setConnecting(false);
        setAccountExists(s.connectError.code === "account_exists");
        setError(
          s.connectError.code === "account_exists"
            ? null
            : `Couldn't save Builder credentials: ${s.connectError.message}. Try again or contact support.`,
        );
      } else if (
        cancelledConnectAttemptIdRef.current !== attemptId &&
        (isPopupClosed(activePopupRef.current) ||
          popupClosedAtRef.current !== null) &&
        callbackSuccessInFlightAtRef.current !== started
      ) {
        popupClosedAtRef.current ??= Date.now();
        if (
          Date.now() - popupClosedAtRef.current >
          POPUP_CLOSED_CONFIRMATION_GRACE_MS
        ) {
          connectStartedAtRef.current = null;
          setConnecting(false);
          const { source, flow } = activeTrackingRef.current;
          trackEvent("builder connect failed", {
            feature: "builder",
            stage: "client",
            reason: "popup_closed_without_status",
            source,
            flow:
              cleanTrackingParam(flow) ??
              inferBuilderConnectTrackingFlow(source),
          });
          if (s) setError(t("agentChat.settingsShell.builder.setupFailed"));
        }
      } else if (
        cancelledConnectAttemptIdRef.current !== attemptId &&
        Date.now() - started > POLL_TIMEOUT_MS
      ) {
        connectStartedAtRef.current = null;
        setConnecting(false);
        const { source, flow } = activeTrackingRef.current;
        trackEvent("builder connect failed", {
          feature: "builder",
          stage: "client",
          reason: "timeout",
          source,
          flow:
            cleanTrackingParam(flow) ?? inferBuilderConnectTrackingFlow(source),
        });
        if (s) {
          setError(
            "Didn't hear back from Builder in 5 minutes. Allow popups and try again.",
            "connection",
          );
        }
      }
    },
    {
      intervalMs: getConnectPollInterval,
      leading: false,
      enabled: enabled && (connecting || !!reconciling),
    },
  );

  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    const isCurrentConnectAttempt = (attemptId: string | undefined): boolean =>
      typeof attemptId === "string" &&
      attemptId === connectAttemptIdRef.current &&
      connectStartedAtRef.current !== null;
    const handleError = (
      message: string,
      code: string | undefined,
      attemptId: string | undefined,
    ) => {
      if (
        !isCurrentConnectAttempt(attemptId) ||
        cancelledConnectAttemptIdRef.current === attemptId
      )
        return;
      connectStartedAtRef.current = null;
      setConnecting(false);
      setAccountExists(code === "account_exists");
      setError(
        code === "account_exists"
          ? null
          : `Couldn't save Builder credentials: ${message}.`,
      );
    };
    const handleSuccess = async (attemptId: string | undefined) => {
      if (!isCurrentConnectAttempt(attemptId)) return;
      const started = connectStartedAtRef.current;
      if (started == null || callbackSuccessStartedAtRef.current === started) {
        return;
      }
      callbackSuccessStartedAtRef.current = started;
      callbackSuccessInFlightAtRef.current = started;
      popupClosedAtRef.current = null;
      let s: Awaited<ReturnType<typeof fetchStatus>> = null;
      let cancelled = false;
      let resolveCancelled: (value: null) => void = () => {};
      const cancelledPromise = new Promise<null>((resolve) => {
        resolveCancelled = resolve;
      });
      const cancelConfirmation = () => {
        if (cancelled) return;
        cancelled = true;
        resolveCancelled(null);
      };
      callbackSuccessCancelRef.current = {
        started,
        cancel: cancelConfirmation,
      };
      const isActiveConfirmation = () =>
        callbackSuccessCancelRef.current?.cancel === cancelConfirmation;
      const wasPopupClosed = () => popupClosedAtRef.current !== null;
      try {
        for (let i = 0; i < CALLBACK_SUCCESS_STATUS_RETRIES; i += 1) {
          const controller =
            typeof AbortController !== "undefined"
              ? new AbortController()
              : null;
          if (controller) {
            callbackSuccessRequestControllerRef.current = {
              started,
              controller,
            };
          }
          const timeoutId = controller
            ? setTimeout(() => controller.abort(), STATUS_FETCH_ABORT_MS)
            : null;
          try {
            s = await Promise.race([
              fetchStatus(controller?.signal, attemptId),
              cancelledPromise,
            ]);
          } finally {
            if (timeoutId) clearTimeout(timeoutId);
            if (
              callbackSuccessRequestControllerRef.current?.controller ===
              controller
            ) {
              callbackSuccessRequestControllerRef.current = null;
            }
          }
          if (
            cancelled ||
            !mountedRef.current ||
            connectStartedAtRef.current !== started ||
            connectAttemptIdRef.current !== attemptId
          ) {
            return;
          }
          if (s) markStatusAvailable();
          if (
            (s && isBuilderConnectComplete(s, connectTargetRef.current)) ||
            (cancelledConnectAttemptIdRef.current !== attemptId &&
              isCurrentConnectError(
                s?.connectError,
                started,
                s?.builderReauthorizationRequired,
              ))
          ) {
            break;
          }
          if (i < CALLBACK_SUCCESS_STATUS_RETRIES - 1) {
            await Promise.race([
              delay(CALLBACK_SUCCESS_STATUS_RETRY_MS),
              cancelledPromise,
            ]);
            if (cancelled) return;
          }
        }
      } finally {
        if (isActiveConfirmation()) {
          callbackSuccessCancelRef.current = null;
          if (
            callbackSuccessRequestControllerRef.current?.started === started
          ) {
            callbackSuccessRequestControllerRef.current.controller.abort();
            callbackSuccessRequestControllerRef.current = null;
          }
          if (callbackSuccessInFlightAtRef.current === started) {
            callbackSuccessInFlightAtRef.current = null;
            if (
              wasPopupClosed() &&
              !(s && isBuilderConnectComplete(s, connectTargetRef.current))
            ) {
              popupClosedAtRef.current = Date.now();
            }
          }
        }
      }
      if (
        !mountedRef.current ||
        connectStartedAtRef.current !== started ||
        connectAttemptIdRef.current !== attemptId
      ) {
        return;
      }
      if (!s) return;
      if (!isBuilderConnectComplete(s, connectTargetRef.current)) {
        const connectError =
          cancelledConnectAttemptIdRef.current !== attemptId &&
          isCurrentConnectError(
            s.connectError,
            started,
            s.builderReauthorizationRequired,
          )
            ? s.connectError
            : null;
        setHasFetchedStatus(true);
        if (s) {
          setStatusResolved(true);
          // A scoped attempt can still be waiting while another connection
          // keeps the caller configured.
          setConfigured(!!s.configured);
          setCodeChangeConfigured(
            s.configured ? isCodeChangeConfigured(s) : false,
          );
          setEnvManaged(!!s.envManaged);
          setCredentialSource(s.credentialSource ?? null);
          setConnections(builderConnectionsFromStatus(s));
          setCanDisconnect(!!s.canDisconnect);
          setAgentNativeProvisioningEnabled(!!s.agentNativeProvisioningEnabled);
          setAgentNativeProvisioningToken(
            s.agentNativeProvisioningToken ?? null,
          );
          if (cancelledConnectAttemptIdRef.current !== attemptId)
            setAccountExists(s.connectError?.code === "account_exists");
          setBuilderEnabled(!!s.builderEnabled);
          const nextConnectUrl = s.connectUrl ?? null;
          setStatusConnectUrl(nextConnectUrl);
          statusConnectUrlAtRef.current = nextConnectUrl ? Date.now() : null;
          setOrgName(s.orgName ?? null);
        }
        if (connectError) {
          connectStartedAtRef.current = null;
          setConnecting(false);
          setAccountExists(connectError.code === "account_exists");
          setError(
            connectError.code === "account_exists"
              ? null
              : `Couldn't save Builder credentials: ${connectError.message}. Try again or contact support.`,
          );
        }
        return;
      }
      setHasFetchedStatus(true);
      setStatusResolved(true);
      setConfigured(true);
      setCodeChangeConfigured(isCodeChangeConfigured(s));
      setEnvManaged(!!s.envManaged);
      setCredentialSource(s.credentialSource ?? null);
      setConnections(builderConnectionsFromStatus(s));
      setCanDisconnect(!!s.canDisconnect);
      setAgentNativeProvisioningEnabled(!!s.agentNativeProvisioningEnabled);
      setAgentNativeProvisioningToken(s.agentNativeProvisioningToken ?? null);
      setAccountExists(false);
      setBuilderEnabled(!!s.builderEnabled);
      const nextConnectUrl = s.connectUrl ?? null;
      setStatusConnectUrl(nextConnectUrl);
      statusConnectUrlAtRef.current = nextConnectUrl ? Date.now() : null;
      const org = s.orgName ?? null;
      setOrgName(org);
      setConnecting(false);
      setReconciling(null);
      connectStartedAtRef.current = null;
      notifyProvisionedAccount();
      notifiedConnectedRef.current = true;
      notifyAgentEngineConfiguredChanged("builder-connect-message");
      try {
        await onConnectedRef.current?.({ orgName: org });
      } catch {
        // The caller's callback is a UI convenience; status is already set.
      }
    };
    confirmConnectSuccessRef.current = handleSuccess;

    try {
      channel = new BroadcastChannel(`builder-connect:${window.location.host}`);
      channel.onmessage = (e: MessageEvent) => {
        const data = e.data as
          | {
              type?: string;
              message?: string;
              code?: string;
              attemptId?: string;
            }
          | undefined;
        if (data?.type === "builder-connect-success") {
          void handleSuccess(data.attemptId);
          return;
        }
        if (data?.type === "builder-connect-error") {
          if (typeof data.message !== "string" || !data.message) return;
          handleError(data.message, data.code, data.attemptId);
        }
      };
    } catch {
      // BroadcastChannel not available (rare) \u2014 fall through to postMessage.
    }

    const handler = (e: MessageEvent) => {
      if (!isTrustedBuilderConnectMessageOrigin(e.origin)) return;
      const data = e.data as
        | {
            type?: string;
            message?: string;
            code?: string;
            attemptId?: string;
          }
        | undefined;
      if (data?.type === "builder-connect-success") {
        void handleSuccess(data.attemptId);
        return;
      }
      if (data?.type === "builder-connect-error") {
        if (typeof data.message !== "string" || !data.message) return;
        handleError(data.message, data.code, data.attemptId);
      }
    };
    window.addEventListener("message", handler);

    return () => {
      channel?.close();
      window.removeEventListener("message", handler);
    };
  }, [fetchStatus, markStatusAvailable, notifyProvisionedAccount, setError]);

  const disconnect = async (scope: BuilderConnectionScope) => {
    if (disconnectPendingRef.current)
      throw new Error("A Builder disconnect is already in progress");
    disconnectPendingRef.current = true;
    ++connectionMutationRevisionRef.current;
    const previous = connectionsRef.current;
    const previousConfigured = configured;
    const previousOrgName = orgName;
    const grants = { ...previous.grants };
    delete grants[scope];
    const effective = previous.effective === scope ? null : previous.effective;
    setConnections({ ...previous, grants, effective });
    if (!effective) {
      setConfigured(false);
      setOrgName(null);
    }
    try {
      const result = await callAction<{ disconnected: BuilderConnectionScope }>(
        "manage-builder-connection",
        { disconnect: scope },
      );
      if (result.disconnected !== scope)
        throw new Error("Disconnect did not confirm success");
      setError(null);
      disconnectPendingRef.current = false;
      notifyAgentEngineConfiguredChanged("builder-disconnect");
    } catch (error) {
      setConnections(previous);
      setConfigured(previousConfigured);
      setOrgName(previousOrgName);
      setError(error instanceof Error ? error.message : "Disconnect failed");
      throw error;
    } finally {
      disconnectPendingRef.current = false;
    }
  };

  const statusReadIsCurrent =
    statusUnavailableRevision !== null &&
    statusUnavailableRevision > (errorState?.revision ?? 0);

  return {
    configured,
    provisionAccount,
    codeChangeConfigured,
    statusCheckEnabled: enabled,
    statusResolved,
    statusReadSettledCount,
    envManaged,
    credentialSource,
    canDisconnect,
    disconnect,
    grants: connections.grants,
    effective: connections.effective,
    canConnect: connections.canConnect,
    agentNativeProvisioningEnabled,
    builderEnabled,
    orgName,
    connecting,
    terminalError: error,
    authError: connections.authError,
    error: statusReadIsCurrent
      ? t("agentChat.settingsShell.integrations.builderStatusFailed")
      : error,
    errorKind: statusReadIsCurrent ? "status-read" : errorKind,
    statusUnavailable,
    accountExists,
    hasFetchedStatus,
    start,
    cancel,
    retry,
  };
}
