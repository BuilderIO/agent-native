import { safeJsonForHtml } from "./agent-readable-resource.js";
import { fetchTransportScript } from "./embed-auth.js";

export { fetchTransportScript };

export const SSR_SESSION_BOOTSTRAP_MARKER =
  'data-agent-native-session-bootstrap="1"';

export const SSR_SESSION_BOOTSTRAP_TIMEOUT_MS = 15_000;

/**
 * Written by a tab that changes the session (sign-in, sign-out, a reset), so
 * every other tab hears a `storage` event and reads its session again.
 */
export const SESSION_INVALIDATION_STORAGE_KEY =
  "agent-native:session-invalidated";

/**
 * The invalidation marker as it stood when the early session read went out.
 * A tab that broadcast in between was not heard: nothing listened yet.
 */
export const SESSION_BOOTSTRAP_INVALIDATION_GLOBAL =
  "__agentNativeSessionBootstrapInvalidation";

/**
 * The transport the early session read went out on (`fetchTransport`),
 * resolved as it was sent. Its answer is for callers on the same transport: a
 * page that later signs requests another way (the embed runtime's bearer
 * token, cookies omitted) reads for itself.
 */
export const SESSION_BOOTSTRAP_TRANSPORT_GLOBAL =
  "__agentNativeSessionBootstrapTransport";

/**
 * When the early session read answered. Held for a later caller, its answer
 * lasts as long as any cached session answer does, and no longer.
 */
export const SESSION_BOOTSTRAP_ANSWERED_AT_GLOBAL =
  "__agentNativeSessionBootstrapAnsweredAt";

/** Records, inline, that the early session read has just answered. */
export function recordSessionBootstrapAnswerScript(): string {
  return `window[${JSON.stringify(SESSION_BOOTSTRAP_ANSWERED_AT_GLOBAL)}] = Date.now();`;
}

/** The current invalidation marker, or "" when none is stored or readable. */
export function readSessionInvalidationMarker(): string {
  try {
    return window.localStorage.getItem(SESSION_INVALIDATION_STORAGE_KEY) ?? "";
  } catch {
    // coercion-ok: storage this page cannot read carries no broadcast either.
    return "";
  }
}

/**
 * The same statement for the inline scripts that start the early session
 * read, run just before the read is sent.
 */
export function recordSessionInvalidationMarkerScript(): string {
  return `try { window[${JSON.stringify(SESSION_BOOTSTRAP_INVALIDATION_GLOBAL)}] = window.localStorage.getItem(${JSON.stringify(SESSION_INVALIDATION_STORAGE_KEY)}) || ""; } catch (error) { window[${JSON.stringify(SESSION_BOOTSTRAP_INVALIDATION_GLOBAL)}] = ""; }`;
}

/**
 * Claimed by the first session-driven navigation of a document: the sign-in
 * gate, the sign-in page leaving for the app, the beta lane switch, or the
 * inline root-home and lane scripts. One page load never leaves for two
 * destinations; whichever decides first wins and the rest stand down.
 */
export const SESSION_NAVIGATION_FLAG = "__agentNativeNavigationStarted";

declare global {
  interface Window {
    [SESSION_NAVIGATION_FLAG]?: string;
    [SESSION_BOOTSTRAP_INVALIDATION_GLOBAL]?: string;
    [SESSION_BOOTSTRAP_TRANSPORT_GLOBAL]?: unknown;
    [SESSION_BOOTSTRAP_ANSWERED_AT_GLOBAL]?: number;
  }
}

/**
 * A claim still standing this long after `location.replace` means the page
 * never left: a beforeunload "Stay", a desktop shell that blocked the
 * navigation, or a replace that threw. It is released so the gate stops
 * holding the app and a later navigation can claim the page again.
 */
export const SESSION_NAVIGATION_STALL_MS = 2_000;

/** Fired on `window` when a claim is released without the page leaving. */
export const SESSION_NAVIGATION_RELEASED_EVENT =
  "agent-native:session-navigation-released";

/** True once this document has started leaving because of the session. */
export function isSessionNavigationPending(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window[SESSION_NAVIGATION_FLAG] === "string"
  );
}

function releaseSessionNavigation(href: string): void {
  // The stall timer can outlive window: a test environment tears it down
  // while the timer is still pending.
  if (
    typeof window === "undefined" ||
    window[SESSION_NAVIGATION_FLAG] !== href
  ) {
    return;
  }
  delete window[SESSION_NAVIGATION_FLAG];
  window.dispatchEvent?.(new Event(SESSION_NAVIGATION_RELEASED_EVENT));
}

/** The only way the client leaves a page because of what the session says. */
export function navigateForSession(href: string): boolean {
  if (typeof window === "undefined" || isSessionNavigationPending()) {
    return false;
  }
  window[SESSION_NAVIGATION_FLAG] = href;
  // A document restored from the back/forward cache is a new page load.
  window.addEventListener?.("pageshow", (event) => {
    if (event.persisted) releaseSessionNavigation(href);
  });
  setTimeout(() => releaseSessionNavigation(href), SESSION_NAVIGATION_STALL_MS);
  window.location.replace(href);
  return true;
}

/** Calls `listener` whenever a claimed navigation is released. */
export function subscribeSessionNavigation(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(SESSION_NAVIGATION_RELEASED_EVENT, listener);
  return () =>
    window.removeEventListener(SESSION_NAVIGATION_RELEASED_EVENT, listener);
}

/**
 * Whether this browser carries the readable cookie the server keeps beside a
 * signed-in session. It says a session is likely, never that one exists: the
 * session read decides. Same rule as the bootstrap script below, so a read
 * started on it starts exactly when the early session read does.
 */
export function hasSessionHint(sessionHintCookieName?: string): boolean {
  if (typeof document === "undefined") return false;
  let cookies: string;
  try {
    cookies = document.cookie;
  } catch {
    // coercion-ok: a sandboxed frame that may not read cookies has no session hint
    return false;
  }
  return cookies.split(";").some((cookie) => {
    const entry = cookie.trim();
    const separator = entry.indexOf("=");
    if (separator < 1 || entry.slice(separator + 1) !== "1") return false;
    const name = entry.slice(0, separator);
    return sessionHintCookieName
      ? name === sessionHintCookieName
      : name === "an_session_hint" ||
          (name.startsWith("an_session_") && name.endsWith("_hint"));
  });
}

export function getSsrSessionBootstrapScriptBody(
  sessionPath: string,
  sessionHintCookieName?: string,
): string {
  return `(function __anEarlySessionBootstrap() {
  if (window.__agentNativeSessionBootstrap || window.origin === "null") return;
  var sessionHintCookieName = ${safeJsonForHtml(sessionHintCookieName ?? "")};
  var hasSessionHint = document.cookie.split(";").some(function (cookie) {
    var entry = cookie.trim();
    var separator = entry.indexOf("=");
    if (separator < 1 || entry.slice(separator + 1) !== "1") return false;
    var name = entry.slice(0, separator);
    return sessionHintCookieName
      ? name === sessionHintCookieName
      : name === "an_session_hint" ||
          (name.indexOf("an_session_") === 0 && name.endsWith("_hint"));
  });
  if (!hasSessionHint) return;
  var controller = typeof AbortController === "function"
    ? new AbortController()
    : null;
  var timeoutId = setTimeout(function () {
    if (controller) controller.abort();
  }, ${SSR_SESSION_BOOTSTRAP_TIMEOUT_MS});
  var requestInit = {
    credentials: "same-origin",
    cache: "no-store",
    headers: { Accept: "application/json" }
  };
  if (controller) requestInit.signal = controller.signal;
  ${recordSessionInvalidationMarkerScript()}
  window[${JSON.stringify(SESSION_BOOTSTRAP_TRANSPORT_GLOBAL)}] = ${fetchTransportScript("fetch")};
  window.__agentNativeSessionBootstrap = fetch(${safeJsonForHtml(sessionPath)}, requestInit).then(function (response) {
    if (!response.ok) return { state: "unavailable", status: response.status };
    return response.json().then(function (value) {
      return { state: "available", value: value };
    }, function () {
      return { state: "unavailable", status: response.status };
    });
  }).catch(function () {
    return { state: "unavailable" };
  }).finally(function () {
    clearTimeout(timeoutId);
    ${recordSessionBootstrapAnswerScript()}
  });
})();`;
}
