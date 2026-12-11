/**
 * Defense-in-depth CSRF check for framework state-changing routes.
 *
 * Threat model: action endpoints (`/_agent-native/actions/*`), extension
 * endpoints (`/_agent-native/extensions/*` and the legacy
 * `/_agent-native/tools/*` alias), and a handful of other state-changing
 * `/_agent-native/*` routes use the better-auth session cookie, which is
 * configured with `SameSite=None; Secure; Partitioned` so the iframe editor
 * (and other cross-site embeds) can authenticate. `SameSite=None` means the
 * browser ships the session cookie on top-level form POSTs from any origin —
 * which is exactly the precondition for classic cross-site request forgery.
 *
 * The browser still gates "non-simple" requests behind a CORS preflight, so
 * an attacker who has to send `Content-Type: application/json` is forced
 * through OPTIONS, which our CORS middleware (`create-server.ts`) rejects
 * for disallowed origins. But the simple-request bypass (`Content-Type:
 * text/plain` on a `<form enctype="text/plain">` POST, or `multipart/form-data`)
 * never preflights — the browser delivers it cross-origin with cookies.
 *
 * Mitigation: this middleware rejects any state-changing
 * (`POST/PUT/PATCH/DELETE`) request to `/_agent-native/*` that
 *
 *   1. carries the auth-cookie pattern (any cookie at all is a heuristic
 *      good-enough proxy — we don't want to deny anonymous fetches), AND
 *   2. is NOT clearly same-origin / first-party. We trust:
 *      - `Sec-Fetch-Site: same-origin` (sent by every modern browser on
 *        same-origin fetch — Chrome/Firefox/Safari/Edge all support it).
 *      - `X-Agent-Native-CSRF` custom header. Custom headers force a
 *        preflight, so an attacker can't add one cross-origin.
 *      - `Content-Type: application/json` request body. Same logic — JSON
 *        Content-Type is a non-simple request that triggers preflight.
 *
 * Why the existing CORS check isn't enough: a simple-request POST never
 * preflights, so the browser sends it through and only blocks the *response*
 * from being readable cross-origin. The state change (delete-account, write
 * SQL, etc.) happens server-side regardless. We need a server-side check that
 * proves first-party intent before running the action.
 *
 * Opt-out marker: a handful of routes legitimately accept cross-origin POSTs
 * — webhook endpoints (Slack, Telegram, email), the public A2A endpoint
 * (`/_agent-native/a2a`), the integrations process-task self-fire, and so on.
 * Those are listed in `CSRF_ALLOWLIST_PREFIXES` below; if you add a new
 * cross-origin-callable route, add it there.
 */

import {
  defineEventHandler,
  getMethod,
  getRequestHeader,
  setResponseStatus,
} from "h3";

import { MCP_PUBLIC_ROUTE_PREFIX } from "../mcp/route-paths.js";
import { isAutomationWebhookToken } from "../triggers/webhook.js";
import { getConfiguredAppBasePath } from "./app-base-path.js";

/**
 * Path prefixes (relative to the framework prefix `/_agent-native`) that are
 * allowed to receive cross-origin state-changing POSTs without first-party
 * markers. These are signed/authenticated through other mechanisms (HMAC,
 * JWT, internal token) so they don't need cookie-based CSRF protection.
 */
/**
 * Sub-prefixes that must stay CSRF-protected even though a broader entry in
 * `CSRF_ALLOWLIST_PREFIXES` covers them. Checked first, and they win.
 *
 * An allowlist entry is a promise that everything beneath it authenticates on
 * something the browser will not attach by itself. Mount a route that calls
 * `requireSessionContext` under such a prefix and that promise silently breaks:
 * the route now rides the ambient `SameSite=None` session cookie with no
 * first-party check, and nothing about the route's own code looks wrong.
 * `/integrations/remote/*` is exactly that shape — device-token relay routes
 * and cookie-authenticated control routes share one subtree.
 */
const CSRF_PROTECTED_PREFIXES = [
  "/auth/logout-all",
  "/auth/two-factor/",
  "/integrations/scopes",
  "/integrations/budgets",
  "/integrations/memory",
  "/integrations/installations",
  // Remote-device relay. The device's own routes (poll/result/heartbeat)
  // authenticate with a bearer token and send no cookies, so they never reach
  // the check; the sibling routes (register, enqueue, computer/approvals,
  // computer/commands) are session-authenticated and must not be exempt —
  // approving a browser-control operation is a state change an attacker page
  // must never be able to make ride the victim's cookie.
  "/integrations/remote/",
];

const CSRF_ALLOWLIST_PREFIXES = [
  "/integrations/",
  "/agent-teams/",
  "/sandbox/_process-execution",
  "/a2a",
  "/auth/",
  "/billing/webhook",
  // Public share endpoints — read-only and never cookie-driven, but kept
  // here so a templated POST (e.g. comment-on-public-recording) doesn't 403.
  "/share/",
  // OAuth callbacks (Builder, Google, Slack, Notion, Zoom). These get a
  // `code` query param via top-level navigation — they DO ride the session
  // cookie and they SHOULD validate state, but the framework can't see the
  // state token. Each callback handler is responsible for its own CSRF
  // check (signed state tokens).
  "/oauth/",
  "/builder/callback",
];

const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const CSRF_EXEMPT_API_PATHS = new Set<string>();

const EXACT_API_PATH = /^\/api(?:\/[A-Za-z0-9._~-]+)+$/;

/**
 * Exempts one exact app `/api/*` path from the CSRF check. No patterns,
 * parameters, prefixes, or trailing slash. Requests to an exempt path reach
 * the handler without cookies or a session, so it must authenticate on the
 * request itself, such as a public ingestion key or a signature. Where the
 * runtime's request headers are immutable, a cookie-carrying request to an
 * exempt path is refused with 403 instead.
 */
export function registerCsrfExemptPath(path: string): void {
  if (
    !EXACT_API_PATH.test(path) ||
    path.split("/").some((segment) => segment === "." || segment === "..")
  ) {
    throw new Error(
      `registerCsrfExemptPath: "${path}" must be one exact /api/* path, with no patterns, parameters, or trailing slash.`,
    );
  }
  CSRF_EXEMPT_API_PATHS.add(path);
}

function deleteCookieHeader(headers: Headers): boolean {
  try {
    headers.delete("cookie");
  } catch (error) {
    if (error instanceof TypeError) return false;
    throw error;
  }
  return !headers.has("cookie");
}

function isCsrfExemptApiPath(pathname: string): boolean {
  if (CSRF_EXEMPT_API_PATHS.has(pathname)) return true;
  const basePath = getConfiguredAppBasePath();
  return (
    Boolean(basePath) &&
    pathname.startsWith(`${basePath}/`) &&
    CSRF_EXEMPT_API_PATHS.has(pathname.slice(basePath.length))
  );
}

function looksFirstParty(event: any): boolean {
  const sfs = getRequestHeader(event, "sec-fetch-site");
  if (sfs === "same-origin" || sfs === "none") {
    return true;
  }
  if (getRequestHeader(event, "x-agent-native-csrf")) {
    return true;
  }
  const contentType = getRequestHeader(event, "content-type");
  const essence =
    typeof contentType === "string"
      ? (contentType.split(";")[0]?.trim().toLowerCase() ?? "")
      : "";
  return essence !== "" && !CORS_SAFELISTED_CONTENT_TYPES.has(essence);
}

const CORS_SAFELISTED_CONTENT_TYPES = new Set([
  "application/x-www-form-urlencoded",
  "multipart/form-data",
  "text/plain",
]);

function isTemplateApiPath(pathname: string): boolean {
  const basePath = getConfiguredAppBasePath();
  return (
    pathname.startsWith("/api/") ||
    (Boolean(basePath) && pathname.startsWith(`${basePath}/api/`))
  );
}

function requestHasCookies(event: any): boolean {
  const cookie = getRequestHeader(event, "cookie");
  return typeof cookie === "string" && cookie.trim().length > 0;
}

function isOnAllowlist(pathname: string, frameworkPrefix: string): boolean {
  if (!pathname.startsWith(frameworkPrefix)) return false;
  const sub = pathname.slice(frameworkPrefix.length);
  for (const protectedPrefix of CSRF_PROTECTED_PREFIXES) {
    if (sub.startsWith(protectedPrefix)) return false;
  }
  if (/^\/integrations\/[^/]+\/(?:enable|disable|setup)\/?$/.test(sub)) {
    return false;
  }
  const webhookToken = sub.match(/^\/automations\/webhook\/([^/]+)$/)?.[1];
  if (webhookToken && isAutomationWebhookToken(webhookToken)) return true;
  for (const allowed of CSRF_ALLOWLIST_PREFIXES) {
    if (sub.startsWith(allowed)) return true;
  }
  return false;
}

function matchingFrameworkPrefix(
  pathname: string,
  frameworkPrefix: string,
): string | undefined {
  if (pathname.startsWith(frameworkPrefix)) return frameworkPrefix;

  if (
    pathname === MCP_PUBLIC_ROUTE_PREFIX ||
    pathname.startsWith(`${MCP_PUBLIC_ROUTE_PREFIX}/`)
  ) {
    return MCP_PUBLIC_ROUTE_PREFIX;
  }

  const basePath = getConfiguredAppBasePath();
  const basePathFrameworkPrefix = `${basePath}${frameworkPrefix}`;
  if (basePath && pathname.startsWith(basePathFrameworkPrefix)) {
    return basePathFrameworkPrefix;
  }

  const basePathMcpPrefix = `${basePath}${MCP_PUBLIC_ROUTE_PREFIX}`;
  if (
    basePath &&
    (pathname === basePathMcpPrefix ||
      pathname.startsWith(`${basePathMcpPrefix}/`))
  ) {
    return basePathMcpPrefix;
  }

  return undefined;
}

export function createCsrfMiddleware(
  frameworkPrefix: string = "/_agent-native",
) {
  return defineEventHandler((event) => {
    const method = getMethod(event);
    if (!STATE_CHANGING_METHODS.has(method)) return undefined;

    const pathname = event.url?.pathname ?? "";
    const matchingPrefix = matchingFrameworkPrefix(pathname, frameworkPrefix);
    if (matchingPrefix) {
      if (isOnAllowlist(pathname, matchingPrefix)) return undefined;
    } else if (!isTemplateApiPath(pathname)) {
      return undefined;
    } else if (isCsrfExemptApiPath(pathname)) {
      if (!requestHasCookies(event)) return undefined;
      if (deleteCookieHeader(event.req.headers)) return undefined;
      setResponseStatus(event, 403);
      return {
        error:
          'CSRF check failed: this route accepts no cookies, and this runtime could not remove them. Send the request with credentials: "omit".',
      };
    }

    if (!requestHasCookies(event)) return undefined;

    if (looksFirstParty(event)) return undefined;

    setResponseStatus(event, 403);
    return {
      error:
        "CSRF check failed: state-changing requests must include a same-origin marker. Set Content-Type: application/json or X-Agent-Native-CSRF: 1.",
    };
  });
}
