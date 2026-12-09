import {
  OAUTH_RELAY_START_PARAM,
  OAUTH_RELAY_STATE_PATTERN,
  oauthRelayEndpoints,
  type OAuthRelayEndpoints,
  type OAuthRelayRedeemBody,
  type OAuthRelayStartResponse,
} from "../shared/oauth-relay.js";
import { agentNativePath } from "./api-path.js";

export type { OAuthRelayEndpoints, OAuthRelayStartResponse };

export interface OpenOAuthPopupOptions {
  initialUrl?: string;
  features?: string;
}

export function oauthPopupWaitingUrl(): string {
  if (typeof window === "undefined") return "";
  return new URL(
    agentNativePath("/_agent-native/oauth/popup"),
    window.location.href,
  ).href;
}

export function openOAuthPopup({
  initialUrl,
  features,
}: OpenOAuthPopupOptions = {}): Window | null {
  if (typeof window === "undefined") return null;
  const url = new URL(
    initialUrl || oauthPopupWaitingUrl(),
    window.location.href,
  );
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  return window.open(url.href, "_blank", features);
}

function isEmbeddedWindow(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    // coercion-ok: a cross-origin top throws on read, which means framed.
    return true;
  }
}

/** The relay this deployment projects, or null when it has none. */
export function getOAuthRelayEndpoints(): OAuthRelayEndpoints | null {
  if (typeof window === "undefined") return null;
  const config = (
    window as Window & {
      __AGENT_NATIVE_CONFIG__?: { oauthRelayUrl?: unknown };
    }
  ).__AGENT_NATIVE_CONFIG__;
  return typeof config?.oauthRelayUrl === "string"
    ? oauthRelayEndpoints(config.oauthRelayUrl)
    : null;
}

/**
 * A framed app cannot take an OAuth redirect on its own origin when its host
 * refuses top-level visits, so it uses the relay whenever one is configured.
 */
export function shouldUseOAuthRelay(): boolean {
  return isEmbeddedWindow() && getOAuthRelayEndpoints() !== null;
}

/**
 * Opens the relay popup synchronously inside the click handler. It starts on
 * about:blank because the app origin may refuse top-level visits, and keeps
 * its opener so the frame can navigate and close it.
 */
export function openOAuthRelayPopup(features?: string): Window | null {
  if (typeof window === "undefined") return null;
  return window.open("about:blank", "_blank", features);
}

export type OAuthRelayCollectResult =
  | { status: "complete"; code: string; iss?: string }
  | { status: "error"; error: string; errorDescription?: string }
  | { status: "closed" }
  | { status: "timeout" }
  | { status: "cancelled" }
  | { status: "refused"; httpStatus: number };

export interface CollectOAuthRelayResultOptions {
  resultUrl: string;
  state: string;
  popup: Window | null;
  isCancelled?: () => boolean;
  intervalMs?: number;
  timeoutMs?: number;
  /** How long to keep polling after the popup closes; the result may land last. */
  closedGraceMs?: number;
  fetchImpl?: typeof fetch;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

const OAUTH_RELAY_POLL_INTERVAL_MS = 1_000;
const OAUTH_RELAY_TIMEOUT_MS = 5 * 60 * 1_000;
const OAUTH_RELAY_CLOSED_GRACE_MS = 3_000;

function isWindowClosed(popup: Window | null): boolean {
  if (!popup) return false;
  try {
    return popup.closed === true;
  } catch {
    // coercion-ok: `.closed` is readable cross-origin; a throw leaves the
    // timeout as the bound.
    return false;
  }
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Polls `{relay}/result` until the authorization server's redirect lands.
 * Network errors, 429s, and 5xx answers keep polling until the deadline; any
 * other refusal ends the attempt, since retrying the same state cannot help.
 */
export async function collectOAuthRelayResult({
  resultUrl,
  state,
  popup,
  isCancelled = () => false,
  intervalMs = OAUTH_RELAY_POLL_INTERVAL_MS,
  timeoutMs = OAUTH_RELAY_TIMEOUT_MS,
  closedGraceMs = OAUTH_RELAY_CLOSED_GRACE_MS,
  fetchImpl = fetch,
  now = Date.now,
  sleep = defaultSleep,
}: CollectOAuthRelayResultOptions): Promise<OAuthRelayCollectResult> {
  const deadline = now() + timeoutMs;
  let closedAt: number | null = null;
  for (;;) {
    if (isCancelled()) return { status: "cancelled" };
    let response: Response | null = null;
    try {
      response = await fetchImpl(resultUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state }),
        credentials: "omit",
        cache: "no-store",
      });
    } catch {
      // coercion-ok: a network failure is retried until the deadline, which
      // reports it as a timeout.
      response = null;
    }
    if (isCancelled()) return { status: "cancelled" };
    if (response?.ok) {
      const body = (await response.json().catch(() => null)) as {
        status?: unknown;
        code?: unknown;
        iss?: unknown;
        error?: unknown;
        errorDescription?: unknown;
      } | null; // coercion-ok: an unparsable body is treated as a transient relay failure below
      if (body?.status === "complete" && typeof body.code === "string") {
        return {
          status: "complete",
          code: body.code,
          ...(typeof body.iss === "string" ? { iss: body.iss } : {}),
        };
      }
      if (body?.status === "error" && typeof body.error === "string") {
        return {
          status: "error",
          error: body.error,
          ...(typeof body.errorDescription === "string"
            ? { errorDescription: body.errorDescription }
            : {}),
        };
      }
    } else if (response && response.status < 500 && response.status !== 429) {
      return { status: "refused", httpStatus: response.status };
    }
    const at = now();
    if (isWindowClosed(popup)) {
      closedAt ??= at;
      if (at - closedAt >= closedGraceMs) return { status: "closed" };
    }
    if (at >= deadline) return { status: "timeout" };
    await sleep(intervalMs);
  }
}

export type OAuthRelayFlowResult =
  | { status: "connected" }
  | { status: "denied"; error: string; errorDescription?: string }
  | { status: "closed" }
  | { status: "timeout" }
  | { status: "cancelled" }
  | {
      status: "failed";
      stage: "start" | "navigate" | "collect" | "redeem";
      /** The server's message when it sent one. */
      message: string | null;
    };

export interface RunOAuthRelayFlowOptions extends Omit<
  CollectOAuthRelayResultOptions,
  "resultUrl" | "state" | "popup"
> {
  popup: Window;
  relay: OAuthRelayEndpoints;
  /** Starts the flow from the frame and returns the relay-mode start JSON. */
  start: () => Promise<OAuthRelayStartResponse>;
  /** The app's own callback route; receives the relay result as JSON. */
  redeemUrl: string;
}

async function responseErrorMessage(
  response: Response,
): Promise<string | null> {
  const body = (await response.json().catch(() => null)) as {
    error?: unknown;
  } | null; // coercion-ok: a non-JSON error answer reports no server message
  return typeof body?.error === "string" ? body.error : null;
}

/**
 * Runs one relay round trip: start from the frame, send the popup to the
 * provider, collect the result, and redeem it against the app's callback.
 * The popup is closed whatever the outcome.
 */
export async function runOAuthRelayFlow({
  popup,
  relay,
  start,
  redeemUrl,
  fetchImpl = fetch,
  ...collectOptions
}: RunOAuthRelayFlowOptions): Promise<OAuthRelayFlowResult> {
  try {
    let started: OAuthRelayStartResponse;
    try {
      started = await start();
    } catch (error) {
      return {
        status: "failed",
        stage: "start",
        message: error instanceof Error ? error.message : null,
      };
    }
    if (collectOptions.isCancelled?.()) return { status: "cancelled" };
    try {
      popup.location.href = started.authorizationUrl;
    } catch {
      return { status: "failed", stage: "navigate", message: null };
    }
    const collected = await collectOAuthRelayResult({
      ...collectOptions,
      fetchImpl,
      resultUrl: relay.resultUrl,
      state: started.state,
      popup,
    });
    if (collected.status === "refused") {
      return { status: "failed", stage: "collect", message: null };
    }
    if (collected.status !== "complete" && collected.status !== "error") {
      return collected;
    }
    const body: OAuthRelayRedeemBody =
      collected.status === "complete"
        ? {
            state: started.state,
            code: collected.code,
            ...(collected.iss ? { iss: collected.iss } : {}),
          }
        : {
            state: started.state,
            error: collected.error,
            ...(collected.errorDescription
              ? { errorDescription: collected.errorDescription }
              : {}),
          };
    let response: Response;
    try {
      response = await fetchImpl(redeemUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        credentials: "include",
        cache: "no-store",
      });
    } catch (error) {
      return {
        status: "failed",
        stage: "redeem",
        message: error instanceof Error ? error.message : null,
      };
    }
    if (collected.status === "error") {
      return {
        status: "denied",
        error: collected.error,
        ...(collected.errorDescription
          ? { errorDescription: collected.errorDescription }
          : {}),
      };
    }
    if (!response.ok) {
      return {
        status: "failed",
        stage: "redeem",
        message: await responseErrorMessage(response),
      };
    }
    return { status: "connected" };
  } finally {
    try {
      popup.close();
    } catch {
      // coercion-ok: the outcome is already decided; a popup the browser
      // will not close is left for the user.
    }
  }
}

/** Fetches a relay-mode start route from the frame, carrying its cookies. */
export async function fetchOAuthRelayStart(
  startUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<OAuthRelayStartResponse> {
  const url = new URL(startUrl, window.location.href);
  url.searchParams.set(OAUTH_RELAY_START_PARAM, "1");
  const response = await fetchImpl(url.href, {
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(
      (await responseErrorMessage(response)) ??
        `OAuth start failed (${response.status}).`,
    );
  }
  const body = (await response.json()) as Partial<OAuthRelayStartResponse>;
  if (
    typeof body.authorizationUrl !== "string" ||
    typeof body.state !== "string" ||
    !OAUTH_RELAY_STATE_PATTERN.test(body.state) ||
    !URL.canParse(body.authorizationUrl) ||
    new URL(body.authorizationUrl).protocol !== "https:"
  ) {
    throw new Error("OAuth start returned an unusable relay response.");
  }
  return { authorizationUrl: body.authorizationUrl, state: body.state };
}
