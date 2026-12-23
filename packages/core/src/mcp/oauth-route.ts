import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

import type { H3Event } from "h3";
import { getHeader, getMethod, getQuery, setResponseStatus } from "h3";

import type { DbExec } from "../db/client.js";
import { getOrgDomain } from "../org/context.js";
import {
  getConfiguredAppBasePath,
  normalizeAppBasePath,
} from "../server/app-base-path.js";
import {
  readAnalyticsAnonymousId,
  readAnalyticsSessionId,
} from "../server/attribution.js";
import { getConfiguredLoginHtml, getSession } from "../server/auth.js";
import {
  describeBearerCredentialRefusalWithRecovery,
  type BearerCredentialRefusal,
} from "../server/bearer-credential-refusal.js";
import { getAuthSecret } from "../server/better-auth-instance.js";
import { requestAllowsConsentCategory } from "../server/consent-route.js";
import { CREDENTIAL_MEMBERSHIP_UNAVAILABLE_MESSAGE } from "../server/credential-membership-unavailable.js";
import { getOrigin } from "../server/google-oauth.js";
import { readBody } from "../server/h3-helpers.js";
import { LOCAL_DEV_CREDENTIAL_REFUSED_MESSAGE } from "../server/local-dev-identity.js";
import { serializeMcpSignupAttributionCookie } from "../server/mcp-signup-attribution.js";
import { refusesPrivilegedOperation } from "../server/privileged-operation.js";
import {
  ANALYTICS_ANONYMOUS_ID_COOKIE_NAME,
  serializeAnalyticsAnonymousIdCookie,
} from "../shared/analytics-anonymous-id.js";
import {
  ANALYTICS_SESSION_ID_COOKIE_NAME,
  serializeAnalyticsSessionIdCookie,
} from "../shared/analytics-session-id.js";
import {
  connectionApp,
  connectionClientKey,
  trackAgentConnected,
} from "./agent-connected.js";
import {
  trackMcpOAuthAuthorizeOpened,
  trackMcpOAuthLoginWallShown,
  mcpClientKind,
  mcpVendorForContext,
  trackMcpOAuthTokenGrant,
  type McpAnalyticsContext,
} from "./analytics.js";
import {
  McpCredentialIssuanceError,
  withMcpCredentialIssuance,
} from "./credential-issuance.js";
import {
  applicationTypeForRedirectUris,
  isAllowedOAuthRedirectUri,
  isUrlBasedOAuthClientId,
  matchesRegisteredRedirectUri,
  resolveOAuthClientMetadataDocument,
} from "./oauth-client-metadata.js";
import {
  createOAuthCode,
  createOAuthRefreshToken,
  consumeOAuthCode,
  ensureOAuthTables,
  generateOpaqueToken,
  getOAuthClient,
  getOAuthCode,
  getOAuthRefreshToken,
  registerOAuthClient,
  revokeOAuthRefreshToken,
  touchOAuthRefreshToken,
} from "./oauth-store.js";
import {
  MCP_OAUTH_ACCESS_TOKEN_TTL_SECONDS,
  MCP_OAUTH_SCOPES,
  normalizeOAuthScope,
  signMcpOAuthAccessToken,
} from "./oauth-token.js";
import { resolveMcpOrgChoices } from "./org-choice.js";
import {
  MCP_DIRECTORY_ROUTE_PREFIX,
  MCP_LEGACY_ROUTE_PREFIX,
  MCP_PUBLIC_ROUTE_PREFIX,
  MCP_ROUTE_PREFIXES,
} from "./route-paths.js";

export interface McpOAuthRouteOptions {
  appId?: string;
  appName?: string;
}

const MCP_OAUTH_RESOURCE_SCOPES = MCP_OAUTH_SCOPES.filter(
  (scope) => scope !== "offline_access",
);
const MCP_OAUTH_RESOURCE_SCOPE = MCP_OAUTH_RESOURCE_SCOPES.join(" ");

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      Pragma: "no-cache",
    },
  });
}

function html(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function redirect(location: string): Response {
  return new Response(null, {
    status: 302,
    headers: { Location: location, "Cache-Control": "no-store" },
  });
}

function analyticsIdentityForAuthorize(event: H3Event): {
  anonymousId?: string;
  sessionId?: string;
  performanceAllowed: boolean;
  setCookies: string[];
} {
  const cookieHeader = getHeader(event, "cookie") ?? null;
  const performanceAllowed = requestAllowsConsentCategory(event, "performance");
  const existingAnonymousId = performanceAllowed
    ? readAnalyticsAnonymousId(cookieHeader)
    : undefined;
  const anonymousId = performanceAllowed
    ? (existingAnonymousId ?? `mcp_${randomBytes(16).toString("base64url")}`)
    : undefined;
  const existingSessionId = performanceAllowed
    ? readAnalyticsSessionId(cookieHeader)
    : undefined;
  const sessionId = performanceAllowed
    ? (existingSessionId ?? `mcp_${randomBytes(16).toString("base64url")}`)
    : undefined;
  const setCookies = [
    !existingAnonymousId && anonymousId
      ? serializeAnalyticsAnonymousIdCookie(anonymousId)
      : undefined,
    !existingSessionId
      ? serializeAnalyticsSessionIdCookie(sessionId)
      : undefined,
  ].filter((cookie): cookie is string => Boolean(cookie));
  if (!performanceAllowed && cookieHeader) {
    const cookieNamesToExpire = [
      ANALYTICS_ANONYMOUS_ID_COOKIE_NAME,
      ANALYTICS_SESSION_ID_COOKIE_NAME,
    ];
    for (const cookieName of cookieNamesToExpire) {
      if (
        cookieHeader
          .split(";")
          .some((cookie) => cookie.trim().startsWith(`${cookieName}=`))
      ) {
        setCookies.push(`${cookieName}=; path=/; max-age=0; SameSite=Lax`);
      }
    }
  }

  return {
    ...(anonymousId ? { anonymousId } : {}),
    ...(sessionId ? { sessionId } : {}),
    performanceAllowed,
    setCookies,
  };
}

function appendSetCookies(response: Response, cookies: string[]): Response {
  for (const cookie of cookies) response.headers.append("Set-Cookie", cookie);
  return response;
}

function mcpSignupCookie(
  event: H3Event,
  input: AuthorizeAnalyticsInput,
  identity: ReturnType<typeof analyticsIdentityForAuthorize>,
): string | undefined {
  const firstTouchPathAllowed = requestAllowsConsentCategory(
    event,
    "targeting",
  );
  const redirectHost = URL.canParse(input.redirectUri)
    ? new URL(input.redirectUri).hostname
    : undefined;
  const vendor = mcpVendorForContext({
    ...(input.clientName ? { clientName: input.clientName } : {}),
    ...(redirectHost ? { redirectHost } : {}),
  });
  try {
    return serializeMcpSignupAttributionCookie(
      {
        signupOrigin: "mcp_oauth",
        ...(firstTouchPathAllowed && vendor ? { vendorHint: vendor } : {}),
        ...("anonymousId" in identity && identity.anonymousId
          ? { anonymousId: identity.anonymousId }
          : {}),
        ...(identity.sessionId ? { sessionId: identity.sessionId } : {}),
        firstTouchPathAllowed,
      },
      getAuthSecret(),
      new URL(getOrigin(event)).protocol === "https:",
    );
  } catch (error) {
    console.error("[mcp-oauth] Could not sign signup attribution context:", {
      errorType: error instanceof Error ? error.name : typeof error,
    });
    return undefined;
  }
}

function isSameOriginPost(event: H3Event): boolean {
  const origin = getHeader(event, "origin");
  if (!origin) return true;
  const issuer = getMcpOAuthIssuer(event);
  if (!issuer) return false;
  try {
    return new URL(origin).origin === new URL(issuer).origin;
  } catch {
    return false;
  }
}

function oauthError(
  error: string,
  description: string,
  status = 400,
): Response {
  return json({ error, error_description: description }, status);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function configuredPublicBaseUrl(): string | undefined {
  for (const key of [
    "WORKSPACE_OAUTH_ORIGIN",
    "VITE_WORKSPACE_OAUTH_ORIGIN",
    "APP_URL",
    "VITE_APP_URL",
    "BETTER_AUTH_URL",
    "VITE_BETTER_AUTH_URL",
  ]) {
    const raw = process.env[key]?.trim();
    if (!raw) continue;
    try {
      const url = new URL(raw);
      url.search = "";
      url.hash = "";
      return stripTrailingSlash(`${url.origin}${url.pathname}`);
    } catch {
      // Ignore invalid operator-provided URL values and fall back to headers.
    }
  }
  return undefined;
}

function appendConfiguredBasePath(baseUrl: string): string {
  const basePath = getConfiguredAppBasePath();
  if (!basePath) return stripTrailingSlash(baseUrl);
  try {
    const url = new URL(baseUrl);
    const pathname = normalizeAppBasePath(url.pathname);
    if (pathname === basePath || pathname.endsWith(`${basePath}`)) {
      return stripTrailingSlash(`${url.origin}${pathname}`);
    }
    return stripTrailingSlash(`${url.origin}${pathname}${basePath}`);
  } catch {
    return `${stripTrailingSlash(baseUrl)}${basePath}`;
  }
}

function deriveOrigin(event: H3Event): string {
  const forwardedProto = getHeader(event, "x-forwarded-proto");
  const host = getHeader(event, "x-forwarded-host") || getHeader(event, "host");
  const proto =
    forwardedProto?.split(",")[0]?.trim() ||
    (host && /^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(host)
      ? "http"
      : "https");
  return host ? `${proto}://${host}` : "";
}

export function getMcpOAuthIssuer(event: H3Event): string | undefined {
  return resolveMcpOAuthIssuer(deriveOrigin(event));
}

/**
 * The issuer MCP credentials are bound to, given the caller's request origin.
 * Verification accepts only this issuer's resources, so anything that mints a
 * bearer for this app must resolve its audience here, not from request headers:
 * a configured public URL wins over the host a page was reached through.
 */
export function resolveMcpOAuthIssuer(
  requestOrigin: string | undefined,
): string | undefined {
  const baseUrl = configuredPublicBaseUrl() || requestOrigin;
  if (!baseUrl) return undefined;
  return appendConfiguredBasePath(baseUrl);
}

export function getMcpConnectUrl(event: H3Event): string | undefined {
  const issuer = getMcpOAuthIssuer(event);
  return issuer ? `${issuer}${MCP_PUBLIC_ROUTE_PREFIX}/connect` : undefined;
}

function normalizeMcpResourcePath(routePath?: string): string {
  if (
    routePath === MCP_LEGACY_ROUTE_PREFIX ||
    routePath === MCP_DIRECTORY_ROUTE_PREFIX
  ) {
    return routePath;
  }
  return MCP_PUBLIC_ROUTE_PREFIX;
}

export function getMcpOAuthResource(
  event: H3Event,
  routePath = MCP_PUBLIC_ROUTE_PREFIX,
): string | undefined {
  const issuer = getMcpOAuthIssuer(event);
  if (!issuer) return undefined;
  return `${issuer}${normalizeMcpResourcePath(routePath)}`;
}

function mcpResourcesForIssuer(
  issuer: string,
  routePath = MCP_PUBLIC_ROUTE_PREFIX,
): string[] {
  const normalizedPath = normalizeMcpResourcePath(routePath);
  const paths =
    normalizedPath === MCP_DIRECTORY_ROUTE_PREFIX
      ? [MCP_DIRECTORY_ROUTE_PREFIX]
      : [
          MCP_PUBLIC_ROUTE_PREFIX,
          ...MCP_ROUTE_PREFIXES.filter(
            (prefix) => prefix !== MCP_PUBLIC_ROUTE_PREFIX,
          ),
        ];
  return paths.map((prefix) => `${issuer}${prefix}`);
}

/**
 * All plausible MCP OAuth resource audiences for the given request, deduped.
 *
 * When a configured public base URL differs from the request-derived origin
 * (e.g. during Netlify deploy-preview or behind a reverse proxy), a token
 * minted against the configured URL must still verify against the request-
 * derived URL and vice-versa.  Returns both so `verifyMcpOAuthAccessToken`
 * accepts either without issuing a 401.
 */
export function getMcpOAuthAudiences(
  event: H3Event,
  routePath = MCP_PUBLIC_ROUTE_PREFIX,
): string[] {
  const configuredIssuer = (() => {
    const base = configuredPublicBaseUrl();
    if (!base) return undefined;
    return appendConfiguredBasePath(base);
  })();
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of [
    ...(getMcpOAuthIssuer(event)
      ? mcpResourcesForIssuer(getMcpOAuthIssuer(event) as string, routePath)
      : []),
    ...(configuredIssuer
      ? mcpResourcesForIssuer(configuredIssuer, routePath)
      : []),
  ]) {
    const n = r?.replace(/\/+$/, "");
    if (n && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

export function getMcpOAuthProtectedResourceMetadataUrl(
  event: H3Event,
  routePath = MCP_PUBLIC_ROUTE_PREFIX,
): string | undefined {
  const issuer = getMcpOAuthIssuer(event);
  if (!issuer) return undefined;
  const metadataUrl = new URL(`${issuer}/.well-known/oauth-protected-resource`);
  if (normalizeMcpResourcePath(routePath) !== MCP_PUBLIC_ROUTE_PREFIX) {
    metadataUrl.searchParams.set(
      "resource",
      normalizeMcpResourcePath(routePath),
    );
  }
  return metadataUrl.toString();
}

/** `refusal` is set only when the request presented a bearer token. */
export function buildMcpOAuthChallenge(
  event: H3Event,
  routePath = MCP_PUBLIC_ROUTE_PREFIX,
  refusal?: BearerCredentialRefusal,
): string {
  const metadata = getMcpOAuthProtectedResourceMetadataUrl(event, routePath);
  const params = [
    ...(metadata ? [`resource_metadata="${metadata}"`] : []),
    `scope="${MCP_OAUTH_RESOURCE_SCOPE}"`,
    ...(refusal
      ? [
          `error="invalid_token"`,
          `error_description="${describeBearerCredentialRefusalWithRecovery(refusal, getMcpConnectUrl(event))}"`,
        ]
      : []),
  ];
  return `Bearer ${params.join(", ")}`;
}

function protectedResourcePathFromRequest(
  event: H3Event,
): string | undefined | null {
  let pathname = event.url?.pathname ?? "";
  const wellKnownPath = "/.well-known/oauth-protected-resource";
  const wellKnownIndex = pathname.lastIndexOf(wellKnownPath);
  if (wellKnownIndex >= 0) {
    pathname = pathname.slice(wellKnownIndex + wellKnownPath.length);
  }
  pathname = pathname.replace(/\/+$/, "");
  if (!pathname || pathname === "/") return undefined;
  // RFC 9728 inserts the whole resource path after the well-known segment, so
  // a mounted app (resource /dispatch/mcp) is asked about /dispatch/mcp.
  const issuer = getMcpOAuthIssuer(event);
  const basePath = issuer ? new URL(issuer).pathname.replace(/\/+$/, "") : "";
  if (basePath && pathname.startsWith(`${basePath}/`)) {
    pathname = pathname.slice(basePath.length);
  }
  return (
    [
      MCP_PUBLIC_ROUTE_PREFIX,
      MCP_LEGACY_ROUTE_PREFIX,
      MCP_DIRECTORY_ROUTE_PREFIX,
    ].find((path) => path === pathname) ?? null
  );
}

function authorizationEndpoint(event: H3Event): string | undefined {
  const issuer = getMcpOAuthIssuer(event);
  return issuer
    ? `${issuer}${MCP_PUBLIC_ROUTE_PREFIX}/oauth/authorize`
    : undefined;
}

function tokenEndpoint(event: H3Event): string | undefined {
  const issuer = getMcpOAuthIssuer(event);
  return issuer ? `${issuer}${MCP_PUBLIC_ROUTE_PREFIX}/oauth/token` : undefined;
}

function registrationEndpoint(event: H3Event): string | undefined {
  const issuer = getMcpOAuthIssuer(event);
  return issuer
    ? `${issuer}${MCP_PUBLIC_ROUTE_PREFIX}/oauth/register`
    : undefined;
}

export function handleMcpOAuthProtectedResourceMetadata(
  event: H3Event,
): Response {
  if (getMethod(event) !== "GET") {
    return oauthError("invalid_request", "Method not allowed", 405);
  }
  const pathResource = protectedResourcePathFromRequest(event);
  const queryResource = getQuery(event).resource;
  const allowedPaths = [
    MCP_PUBLIC_ROUTE_PREFIX,
    MCP_LEGACY_ROUTE_PREFIX,
    MCP_DIRECTORY_ROUTE_PREFIX,
  ];
  const queryPath =
    queryResource === undefined
      ? undefined
      : typeof queryResource === "string" &&
          allowedPaths.includes(queryResource)
        ? queryResource
        : null;
  if (
    pathResource === null ||
    queryPath === null ||
    (pathResource && queryPath && pathResource !== queryPath)
  ) {
    return oauthError("invalid_target", "Unknown MCP resource", 404);
  }
  const resource = getMcpOAuthResource(
    event,
    pathResource ?? queryPath ?? MCP_PUBLIC_ROUTE_PREFIX,
  );
  const issuer = getMcpOAuthIssuer(event);
  if (!resource || !issuer) {
    return oauthError("server_error", "Unable to derive MCP resource", 500);
  }
  return json({
    resource,
    authorization_servers: [issuer],
    scopes_supported: MCP_OAUTH_RESOURCE_SCOPES,
    resource_documentation: issuer,
  });
}

export function handleMcpOAuthAuthorizationServerMetadata(
  event: H3Event,
): Response {
  if (getMethod(event) !== "GET") {
    return oauthError("invalid_request", "Method not allowed", 405);
  }
  const issuer = getMcpOAuthIssuer(event);
  const authorize = authorizationEndpoint(event);
  const token = tokenEndpoint(event);
  const register = registrationEndpoint(event);
  if (!issuer || !authorize || !token || !register) {
    return oauthError("server_error", "Unable to derive OAuth endpoints", 500);
  }
  return json({
    issuer,
    authorization_endpoint: authorize,
    token_endpoint: token,
    registration_endpoint: register,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: MCP_OAUTH_SCOPES,
    authorization_response_iss_parameter_supported: true,
    client_id_metadata_document_supported: true,
  });
}

function parseStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

async function handleRegister(event: H3Event): Promise<Response> {
  if (getMethod(event) !== "POST") {
    return oauthError("invalid_request", "Method not allowed", 405);
  }
  const body = ((await readBody(event).catch(() => ({}))) ?? {}) as Record<
    string,
    unknown
  >;
  const redirectUris = parseStringArray(body.redirect_uris);
  if (
    redirectUris.length === 0 ||
    redirectUris.length > 20 ||
    !redirectUris.every(isAllowedOAuthRedirectUri)
  ) {
    return oauthError(
      "invalid_client_metadata",
      "redirect_uris must contain valid HTTPS or localhost callback URLs",
    );
  }

  const grantTypes = parseStringArray(body.grant_types);
  if (
    grantTypes.length &&
    !grantTypes.every(
      (g) => g === "authorization_code" || g === "refresh_token",
    )
  ) {
    return oauthError("invalid_client_metadata", "Unsupported grant_type");
  }
  const responseTypes = parseStringArray(body.response_types);
  if (responseTypes.length && !responseTypes.every((r) => r === "code")) {
    return oauthError("invalid_client_metadata", "Unsupported response_type");
  }
  const method =
    typeof body.token_endpoint_auth_method === "string"
      ? body.token_endpoint_auth_method
      : "none";
  if (method !== "none") {
    return oauthError(
      "invalid_client_metadata",
      "Only public OAuth clients are supported",
    );
  }
  const requestedApplicationType =
    typeof body.application_type === "string"
      ? body.application_type
      : undefined;
  if (
    requestedApplicationType &&
    requestedApplicationType !== "native" &&
    requestedApplicationType !== "web"
  ) {
    return oauthError(
      "invalid_client_metadata",
      "application_type must be native or web",
    );
  }
  const applicationType: "native" | "web" =
    requestedApplicationType === "native" || requestedApplicationType === "web"
      ? requestedApplicationType
      : applicationTypeForRedirectUris(redirectUris);

  const clientName =
    typeof body.client_name === "string"
      ? body.client_name.trim().slice(0, 120)
      : null;
  let client;
  try {
    client = await registerOAuthClient({
      clientName,
      redirectUris: [...new Set(redirectUris)],
      grantTypes: grantTypes.length ? grantTypes : undefined,
      responseTypes: responseTypes.length ? responseTypes : undefined,
      tokenEndpointAuthMethod: method,
      applicationType,
    });
  } catch (err: any) {
    if (err?.message === "RATE_LIMITED") {
      return oauthError("slow_down", "Too many client registrations", 429);
    }
    throw err;
  }
  return json(
    {
      client_id: client.clientId,
      client_id_issued_at: Math.floor((client.createdAt ?? Date.now()) / 1000),
      client_name: client.clientName ?? undefined,
      redirect_uris: client.redirectUris,
      grant_types: client.grantTypes,
      response_types: client.responseTypes,
      token_endpoint_auth_method: client.tokenEndpointAuthMethod,
      application_type: applicationType,
    },
    201,
  );
}

function redirectWithOAuthError(params: {
  redirectUri: string;
  issuer: string;
  state?: string;
  error: string;
  description?: string;
}): Response {
  const url = new URL(params.redirectUri);
  url.searchParams.set("error", params.error);
  url.searchParams.set("iss", params.issuer);
  if (params.description) {
    url.searchParams.set("error_description", params.description);
  }
  if (params.state) url.searchParams.set("state", params.state);
  return redirect(url.toString());
}

function buildCodeRedirectUrl(params: {
  redirectUri: string;
  issuer: string;
  code: string;
  state?: string;
}): string {
  const url = new URL(params.redirectUri);
  url.searchParams.set("code", params.code);
  url.searchParams.set("iss", params.issuer);
  if (params.state) url.searchParams.set("state", params.state);
  return url.toString();
}

function redirectWithCode(params: {
  redirectUri: string;
  issuer: string;
  code: string;
  state?: string;
}): Response {
  return redirect(buildCodeRedirectUrl(params));
}

function codeChallengeForVerifier(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

function consentFormState(state: string | undefined): string {
  return state ?? "";
}

function safeEqual(a: string, b: string): boolean {
  const aa = Buffer.from(a);
  const bb = Buffer.from(b);
  return aa.length === bb.length && timingSafeEqual(aa, bb);
}

function base64UrlEncode(value: Buffer | string): string {
  const buf = typeof value === "string" ? Buffer.from(value, "utf8") : value;
  return buf.toString("base64url");
}

function base64UrlDecode(value: string): Buffer {
  return Buffer.from(value, "base64url");
}

function consentSigningKey(): string {
  return process.env.A2A_SECRET?.trim() || getAuthSecret();
}

function consentPayload(params: {
  email: string;
  clientId: string;
  redirectUri: string;
  resource: string;
  scope: string;
  codeChallenge: string;
}): string {
  return JSON.stringify({
    ...params,
    exp: Math.floor(Date.now() / 1000) + 10 * 60,
  });
}

function signConsentToken(params: {
  email: string;
  clientId: string;
  redirectUri: string;
  resource: string;
  scope: string;
  codeChallenge: string;
}): string {
  const payload = base64UrlEncode(consentPayload(params));
  const sig = base64UrlEncode(
    createHmac("sha256", consentSigningKey()).update(payload).digest(),
  );
  return `${payload}.${sig}`;
}

function verifyConsentToken(
  token: string | undefined,
  expected: {
    email: string;
    clientId: string;
    redirectUri: string;
    resource: string;
    scope: string;
    codeChallenge: string;
  },
): boolean {
  if (!token || !token.includes(".")) return false;
  const [payload, sig] = token.split(".", 2);
  if (!payload || !sig) return false;
  const expectedSig = base64UrlEncode(
    createHmac("sha256", consentSigningKey()).update(payload).digest(),
  );
  if (!safeEqual(sig, expectedSig)) return false;
  try {
    const parsed = JSON.parse(base64UrlDecode(payload).toString("utf8"));
    return (
      parsed.email === expected.email &&
      parsed.clientId === expected.clientId &&
      parsed.redirectUri === expected.redirectUri &&
      parsed.resource === expected.resource &&
      parsed.scope === expected.scope &&
      parsed.codeChallenge === expected.codeChallenge &&
      typeof parsed.exp === "number" &&
      parsed.exp * 1000 >= Date.now()
    );
  } catch {
    return false;
  }
}

function isValidCodeVerifier(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= 43 &&
    value.length <= 128 &&
    /^[A-Za-z0-9._~-]+$/.test(value)
  );
}

const OAUTH_PAGE_BASE_STYLE = `
  :root { color-scheme: dark; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #09090b; color: #f4f4f5; }
  body { min-height: 100vh; display: grid; place-items: center; margin: 0; padding: 24px; }
  main { width: min(520px, 100%); border: 1px solid #27272a; border-radius: 8px; background: #111113; padding: 24px; box-shadow: 0 24px 80px rgba(0,0,0,.35); }
  h1 { font-size: 22px; line-height: 1.2; margin: 0 0 10px; }
  p { color: #a1a1aa; line-height: 1.5; margin: 0 0 18px; }
  .actions { display: flex; gap: 10px; justify-content: flex-end; }
  button, .btn { border: 0; border-radius: 6px; padding: 10px 14px; font: inherit; font-weight: 650; cursor: pointer; text-decoration: none; display: inline-block; }
  .primary { background: #f4f4f5; color: #09090b; }
  /* guard:allow-raw-color — standalone OAuth page intentionally owns its dark palette */
  .secondary { background: #27272a; color: #f4f4f5; }
  /* guard:allow-raw-color — standalone OAuth page intentionally owns its dark palette */
  .field-label { display: block; margin: 0 0 8px; color: #d4d4d8; font-weight: 650; }
  /* guard:allow-raw-color — standalone OAuth page intentionally owns its dark palette */
  select { width: 100%; min-height: 42px; box-sizing: border-box; margin: 0 0 22px; border: 1px solid #3f3f46; border-radius: 6px; background: #18181b; color: #f4f4f5; padding: 10px 36px 10px 12px; font: inherit; line-height: 1.25; color-scheme: dark; appearance: auto; }
  /* guard:allow-raw-color — standalone OAuth page intentionally owns its dark palette */
  option { background: #18181b; color: #f4f4f5; }`;

function renderConsentPage(params: {
  appName: string;
  email: string;
  clientName: string;
  redirectUri: string;
  scopes: string[];
  fields: Record<string, string>;
  organizations: Array<{
    id: string;
    name: string;
    domain: string | null;
  }>;
}): string {
  const hidden = Object.entries(params.fields)
    .filter(
      ([key]) => key !== "organization_id" || params.organizations.length <= 1,
    )
    .map(
      ([key, value]) =>
        `<input type="hidden" name="${escapeHtml(key)}" value="${escapeHtml(value)}">`,
    )
    .join("\n");
  const organizationSelector =
    params.organizations.length > 1
      ? `<label class="field-label" for="organization_id">Organization</label>
    <select id="organization_id" name="organization_id" required>
      ${params.organizations
        .map(
          (organization) =>
            `<option value="${escapeHtml(organization.id)}"${organization.id === params.fields.organization_id ? " selected" : ""}>${escapeHtml(organization.name)}${organization.domain ? ` (${escapeHtml(organization.domain)})` : ""}</option>`,
        )
        .join("\n      ")}
    </select>`
      : "";
  const scopes = params.scopes
    .map((scope) => `<li><code>${escapeHtml(scope)}</code></li>`)
    .join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Authorize ${escapeHtml(params.appName)}</title>
<style>${OAUTH_PAGE_BASE_STYLE}
  ul { margin: 0 0 22px; padding-left: 22px; color: #d4d4d8; }
  code { color: #67e8f9; }
</style>
</head>
<body>
<main>
  <h1>Authorize ${escapeHtml(params.clientName)}</h1>
  <p>${escapeHtml(params.appName)} will let this MCP client act as ${escapeHtml(params.email)} for these scopes:</p>
  <ul>${scopes}</ul>
  <p>After authorization, your browser will return to <code>${escapeHtml(params.redirectUri)}</code>.</p>
  <form method="post">
    ${hidden}
    ${organizationSelector}
    <div class="actions">
      <button class="secondary" type="submit" name="decision" value="deny">Deny</button>
      <button class="primary" type="submit" name="decision" value="approve">Authorize</button>
    </div>
  </form>
</main>
</body>
</html>`;
}

function renderAuthorizedPage(params: {
  appName: string;
  clientName: string | null;
  redirectUrl: string;
}): string {
  const friendlyClient = params.clientName?.trim() || null;
  const returnTarget = friendlyClient ?? "your agent";
  const openLabel = friendlyClient
    ? `Open ${escapeHtml(friendlyClient)}`
    : "Return to your agent";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Authorized</title>
<style>${OAUTH_PAGE_BASE_STYLE}
  main.success { text-align: center; }
  .check { width: 56px; height: 56px; margin: 4px auto 16px; display: grid; place-items: center; border-radius: 999px; background: rgba(34,197,94,.12); }
  .check svg { width: 30px; height: 30px; }
  .success .actions { justify-content: center; margin-top: 4px; }
  .hint { color: #71717a; font-size: 13px; margin: 18px 0 0; }
</style>
</head>
<body>
<main class="success">
  <div class="check">
    <svg viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5"></path>
    </svg>
  </div>
  <h1>You're all set</h1>
  <p>${escapeHtml(params.appName)} has authorized ${escapeHtml(returnTarget)}. You can return to ${escapeHtml(returnTarget)} to continue.</p>
  <div class="actions">
    <a class="btn primary" id="return-link" href="${escapeHtml(params.redirectUrl)}">${openLabel}</a>
  </div>
  <p class="hint">You can close this tab.</p>
</main>
<script>
  (function () {
    var link = document.getElementById("return-link");
    if (link && link.href) {
      try { window.location.href = link.href; } catch (e) {}
    }
  })();
</script>
</body>
</html>`;
}

async function resolveOrgDomain(
  orgId: string | undefined,
): Promise<string | undefined> {
  if (!orgId) return undefined;
  try {
    return (await getOrgDomain(orgId)) ?? undefined;
  } catch {
    return undefined;
  }
}

async function readOAuthParams(
  event: H3Event,
): Promise<Record<string, string>> {
  if (getMethod(event) === "GET") {
    const query = getQuery(event);
    return Object.fromEntries(
      Object.entries(query).flatMap(([key, value]) =>
        typeof value === "string" ? [[key, value]] : [],
      ),
    );
  }
  const body = await readBody(event).catch(() => ({}));
  if (typeof body === "string") {
    return Object.fromEntries(new URLSearchParams(body));
  }
  if (body && typeof body === "object") {
    return Object.fromEntries(
      Object.entries(body as Record<string, unknown>).flatMap(([key, value]) =>
        typeof value === "string" ? [[key, value]] : [],
      ),
    );
  }
  return {};
}

interface AuthorizeAnalyticsInput {
  issuer: string;
  options: McpOAuthRouteOptions;
  clientName: string | null;
  redirectUri: string;
  resource: string;
  userId?: string;
  anonymousId?: string;
  sessionId?: string;
  performanceAllowed: boolean;
}

function trackAuthorizeStage(
  stage: "opened" | "login_wall",
  input: AuthorizeAnalyticsInput,
): void {
  if (!input.performanceAllowed) return;
  // The authorize page is the only way into a connection, so a tracking fault
  // must not turn a sign-in into a failure.
  try {
    const ctx: McpAnalyticsContext = {
      source: "http",
      serverName:
        input.options.appName || input.options.appId || "Agent-Native",
      appId: connectionApp(input.issuer, input.options.appId),
      ...(input.clientName ? { clientName: input.clientName } : {}),
      // The key agent_connected reports, so a client's starts and finished
      // connections join on it.
      clientKey: connectionClientKey(input.clientName ?? "unknown"),
      // Host only: the redirect URI's path and query can carry per-attempt values.
      ...(URL.canParse(input.redirectUri)
        ? { redirectHost: new URL(input.redirectUri).hostname }
        : {}),
      ...(input.userId ? { userId: input.userId } : {}),
      ...(input.anonymousId ? { anonymousId: input.anonymousId } : {}),
      ...(input.sessionId ? { sessionId: input.sessionId } : {}),
    };
    const route = input.resource.endsWith(MCP_DIRECTORY_ROUTE_PREFIX)
      ? "directory"
      : "mcp";
    if (stage === "opened") {
      trackMcpOAuthAuthorizeOpened(ctx, {
        route,
        signedIn: Boolean(input.userId),
      });
    } else {
      trackMcpOAuthLoginWallShown(ctx, { route });
    }
  } catch (error) {
    console.error("[mcp-oauth-analytics] Failed to record authorize:", error);
  }
}

async function handleAuthorize(
  event: H3Event,
  options: McpOAuthRouteOptions,
): Promise<Response> {
  const method = getMethod(event);
  if (method !== "GET" && method !== "POST") {
    return oauthError("invalid_request", "Method not allowed", 405);
  }
  if (method === "POST" && !isSameOriginPost(event)) {
    return oauthError(
      "invalid_request",
      "Cross-origin authorize POST rejected",
      403,
    );
  }
  const params = await readOAuthParams(event);
  const issuer = getMcpOAuthIssuer(event);
  const state = params.state;
  const clientId = params.client_id;
  const redirectUri = params.redirect_uri;
  const resource = (params.resource || getMcpOAuthResource(event))?.replace(
    /\/+$/,
    "",
  );
  const expectedResources = [
    ...getMcpOAuthAudiences(event),
    ...getMcpOAuthAudiences(event, MCP_DIRECTORY_ROUTE_PREFIX),
  ];

  if (params.response_type !== "code") {
    return oauthError(
      "unsupported_response_type",
      "response_type must be code",
    );
  }
  if (
    !clientId ||
    !redirectUri ||
    !issuer ||
    !resource ||
    !expectedResources.includes(resource)
  ) {
    return oauthError("invalid_request", "Invalid OAuth authorization request");
  }
  if (params.code_challenge_method !== "S256" || !params.code_challenge) {
    return oauthError("invalid_request", "PKCE S256 is required");
  }

  const client = isUrlBasedOAuthClientId(clientId)
    ? await resolveOAuthClientMetadataDocument(clientId).catch(() => null)
    : await getOAuthClient(clientId);
  if (
    !client ||
    !matchesRegisteredRedirectUri(
      client.redirectUris,
      redirectUri,
      client.applicationType,
    )
  ) {
    return oauthError("invalid_client", "Unknown client or redirect_uri");
  }

  const session = await getSession(event);
  const analyticsIdentity = analyticsIdentityForAuthorize(event);
  const analyticsInput: AuthorizeAnalyticsInput = {
    issuer,
    options,
    clientName: client.clientName,
    redirectUri,
    resource,
    ...analyticsIdentity,
  };
  if (!session?.email) {
    if (params.prompt === "none") {
      return redirectWithOAuthError({
        redirectUri,
        issuer,
        state,
        error: "login_required",
      });
    }
    const loginPage = getConfiguredLoginHtml(event);
    // Only the real sign-in page (200) is a login wall; 503 is the deploy's
    // setup-required page. The consent POST is the same visit continuing, not
    // a second open.
    if (loginPage?.status === 200) {
      if (method === "GET") trackAuthorizeStage("opened", analyticsInput);
      trackAuthorizeStage("login_wall", analyticsInput);
    }
    const response = loginPage
      ? html(loginPage.html, loginPage.status)
      : oauthError("login_required", "Sign in required", 401);
    const setCookies =
      loginPage?.status === 200 ? [...analyticsIdentity.setCookies] : [];
    if (loginPage?.status === 200 && method === "GET") {
      const attributionCookie = mcpSignupCookie(
        event,
        analyticsInput,
        analyticsIdentity,
      );
      if (attributionCookie) setCookies.push(attributionCookie);
    }
    return appendSetCookies(response, setCookies);
  }

  if (refusesPrivilegedOperation(session.email, event)) {
    return oauthError(
      "access_denied",
      LOCAL_DEV_CREDENTIAL_REFUSED_MESSAGE,
      403,
    );
  }

  const scope = normalizeOAuthScope(params.scope);
  if (!scope) {
    return redirectWithOAuthError({
      redirectUri,
      issuer,
      state,
      error: "invalid_scope",
    });
  }

  const { organizations, defaultOrganizationId } = await resolveMcpOrgChoices(
    event,
    session,
    method === "POST" && params.organization_id !== undefined
      ? params.organization_id || null
      : undefined,
  );

  if (method === "GET") {
    trackAuthorizeStage("opened", {
      ...analyticsInput,
      userId: session.email,
    });
    return appendSetCookies(
      html(
        renderConsentPage({
          appName: options.appName || options.appId || "Agent-Native",
          email: session.email,
          clientName: client.clientName || client.clientId,
          redirectUri,
          scopes: scope.split(/\s+/),
          organizations,
          fields: {
            response_type: "code",
            client_id: clientId,
            redirect_uri: redirectUri,
            resource,
            scope,
            state: consentFormState(state),
            code_challenge: params.code_challenge,
            code_challenge_method: "S256",
            organization_id: defaultOrganizationId ?? "",
            consent_token: signConsentToken({
              email: session.email,
              clientId,
              redirectUri,
              resource,
              scope,
              codeChallenge: params.code_challenge,
            }),
          },
        }),
      ),
      analyticsIdentity.setCookies,
    );
  }

  if (
    !verifyConsentToken(params.consent_token, {
      email: session.email,
      clientId,
      redirectUri,
      resource,
      scope,
      codeChallenge: params.code_challenge,
    })
  ) {
    return oauthError("invalid_request", "Invalid authorization consent token");
  }

  if (params.decision !== "approve") {
    return redirectWithOAuthError({
      redirectUri,
      issuer,
      state,
      error: "access_denied",
    });
  }

  const selectedOrganizationId =
    params.organization_id === undefined
      ? defaultOrganizationId
      : params.organization_id;
  const selectedOrganization = organizations.find(
    ({ id }) => id === selectedOrganizationId,
  );
  if (organizations.length > 0 && !selectedOrganization) {
    return oauthError(
      "invalid_request",
      "A valid organization selection is required",
    );
  }

  const orgDomain = selectedOrganization
    ? await resolveOrgDomain(selectedOrganization.id)
    : undefined;
  let code;
  try {
    await ensureOAuthTables();
    code = await withMcpCredentialIssuance(
      {
        email: session.email,
        orgId: selectedOrganization?.id ?? null,
        requestOrigin: getOrigin(event),
      },
      (tx) =>
        createOAuthCode(
          {
            clientId,
            clientName: client.clientName,
            redirectUri,
            codeChallenge: params.code_challenge,
            codeChallengeMethod: "S256",
            ownerEmail: session.email,
            orgId: selectedOrganization?.id ?? null,
            orgDomain: orgDomain ?? null,
            scope,
            resource,
          },
          tx,
        ),
    );
  } catch (error) {
    if (
      error instanceof McpCredentialIssuanceError &&
      error.reason === "not-member"
    ) {
      return redirectWithOAuthError({
        redirectUri,
        issuer,
        state,
        error: "access_denied",
      });
    }
    return grantUnavailableError(CREDENTIAL_MEMBERSHIP_UNAVAILABLE_MESSAGE);
  }

  let isDeepLinkRedirect = false;
  try {
    const protocol = new URL(redirectUri).protocol;
    isDeepLinkRedirect =
      protocol !== "http:" &&
      protocol !== "https:" &&
      /^[a-z][a-z0-9+.-]*:$/.test(protocol);
  } catch {
    isDeepLinkRedirect = false;
  }
  if (isDeepLinkRedirect) {
    return html(
      renderAuthorizedPage({
        appName: options.appName || options.appId || "Agent-Native",
        clientName: client.clientName ?? null,
        redirectUrl: buildCodeRedirectUrl({
          redirectUri,
          issuer,
          state,
          code: code.code,
        }),
      }),
    );
  }
  return redirectWithCode({
    redirectUri,
    issuer,
    state,
    code: code.code,
  });
}

async function issueTokenSet(
  params: {
    ownerEmail: string;
    orgId?: string | null;
    orgDomain?: string | null;
    clientId: string;
    scope: string;
    resource: string;
    issuer: string;
    grantCreatedAtMs: number | null;
  },
  tx: DbExec,
): Promise<Record<string, unknown>> {
  const refreshToken = generateOpaqueToken();
  await createOAuthRefreshToken(
    {
      refreshToken,
      clientId: params.clientId,
      ownerEmail: params.ownerEmail,
      orgId: params.orgId ?? null,
      orgDomain: params.orgDomain ?? null,
      scope: params.scope,
      resource: params.resource,
      grantCreatedAtMs: params.grantCreatedAtMs,
    },
    tx,
  );
  const accessToken = await signMcpOAuthAccessToken(params);
  return {
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: MCP_OAUTH_ACCESS_TOKEN_TTL_SECONDS,
    refresh_token: refreshToken,
    scope: params.scope,
  };
}

const NOT_A_MEMBER_DESCRIPTION =
  "The user is no longer a member of the organization this grant was issued for";

/** Retryable: the client must keep its refresh token, not start over. */
function grantUnavailableError(description: string): Response {
  const response = oauthError("temporarily_unavailable", description, 503);
  response.headers.set("Retry-After", "5");
  return response;
}

async function handleAuthorizationCodeGrant(
  event: H3Event,
  body: Record<string, string>,
  options: McpOAuthRouteOptions,
): Promise<Response> {
  const code = body.code;
  const clientId = body.client_id;
  const redirectUri = body.redirect_uri;
  const verifier = body.code_verifier;
  if (!code || !clientId || !redirectUri || !isValidCodeVerifier(verifier)) {
    return oauthError("invalid_request", "Missing authorization-code fields");
  }
  let row;
  try {
    await ensureOAuthTables();
    row = await getOAuthCode(code);
  } catch {
    return grantUnavailableError(CREDENTIAL_MEMBERSHIP_UNAVAILABLE_MESSAGE);
  }
  if (!row) return oauthError("invalid_grant", "Invalid or expired code");
  if (refusesPrivilegedOperation(row.ownerEmail, event)) {
    return oauthError("invalid_grant", LOCAL_DEV_CREDENTIAL_REFUSED_MESSAGE);
  }
  if (row.clientId !== clientId || row.redirectUri !== redirectUri) {
    return oauthError("invalid_grant", "Code was issued to another client");
  }
  const expectedChallenge = codeChallengeForVerifier(verifier);
  if (!safeEqual(expectedChallenge, row.codeChallenge)) {
    return oauthError("invalid_grant", "PKCE verification failed");
  }
  const issuer = getMcpOAuthIssuer(event);
  if (!issuer)
    return oauthError("server_error", "Unable to derive issuer", 500);
  try {
    const response = await withMcpCredentialIssuance(
      {
        email: row.ownerEmail,
        orgId: row.orgId,
        requestOrigin: getOrigin(event),
      },
      async (tx) => {
        const consumed = await consumeOAuthCode(code, row.ownerEmail, tx);
        if (!consumed)
          return oauthError("invalid_grant", "Invalid or expired code");
        return json(
          await issueTokenSet(
            {
              ownerEmail: consumed.ownerEmail,
              orgId: consumed.orgId,
              orgDomain: consumed.orgDomain,
              clientId,
              scope: consumed.scope,
              resource: consumed.resource,
              issuer,
              grantCreatedAtMs: consumed.createdAt,
            },
            tx,
          ),
        );
      },
    );
    if (response.status === 200) {
      await trackAgentConnected({
        email: row.ownerEmail,
        origin: issuer,
        appId: options.appId,
        client: row.clientName ?? null,
        method: "oauth",
      });
    }
    return response;
  } catch (error) {
    if (
      error instanceof McpCredentialIssuanceError &&
      error.reason === "not-member"
    ) {
      try {
        await consumeOAuthCode(code, row.ownerEmail);
      } catch {
        return grantUnavailableError(CREDENTIAL_MEMBERSHIP_UNAVAILABLE_MESSAGE);
      }
      return oauthError("invalid_grant", NOT_A_MEMBER_DESCRIPTION);
    }
    return grantUnavailableError(CREDENTIAL_MEMBERSHIP_UNAVAILABLE_MESSAGE);
  }
}

async function handleRefreshTokenGrant(
  event: H3Event,
  body: Record<string, string>,
): Promise<Response> {
  const refreshToken = body.refresh_token;
  const clientId = body.client_id;
  if (!refreshToken) {
    return oauthError("invalid_request", "refresh_token is required");
  }
  if (!clientId) {
    return oauthError("invalid_request", "client_id is required");
  }
  let existing;
  try {
    await ensureOAuthTables();
    existing = await getOAuthRefreshToken(refreshToken);
  } catch {
    return grantUnavailableError(CREDENTIAL_MEMBERSHIP_UNAVAILABLE_MESSAGE);
  }
  if (!existing) return oauthError("invalid_grant", "Invalid refresh token");
  if (refusesPrivilegedOperation(existing.ownerEmail, event)) {
    return oauthError("invalid_grant", LOCAL_DEV_CREDENTIAL_REFUSED_MESSAGE);
  }
  if (existing.clientId !== clientId) {
    return oauthError(
      "invalid_grant",
      "Refresh token belongs to another client",
    );
  }
  const issuer = getMcpOAuthIssuer(event);
  if (!issuer)
    return oauthError("server_error", "Unable to derive issuer", 500);
  try {
    return await withMcpCredentialIssuance(
      {
        email: existing.ownerEmail,
        orgId: existing.orgId,
        requestOrigin: getOrigin(event),
      },
      async (tx) => {
        const renewal = await touchOAuthRefreshToken(
          refreshToken,
          existing.ownerEmail,
          tx,
        );
        if (renewal !== "renewed")
          return oauthError("invalid_grant", "Invalid refresh token");
        const accessToken = await signMcpOAuthAccessToken({
          ownerEmail: existing.ownerEmail,
          orgId: existing.orgId,
          orgDomain: existing.orgDomain,
          clientId: existing.clientId,
          scope: existing.scope,
          resource: existing.resource,
          issuer,
          grantCreatedAtMs: existing.grantCreatedAtMs,
        });
        return json({
          access_token: accessToken,
          token_type: "Bearer",
          expires_in: MCP_OAUTH_ACCESS_TOKEN_TTL_SECONDS,
          refresh_token: refreshToken,
          scope: existing.scope,
        });
      },
    );
  } catch (error) {
    if (
      error instanceof McpCredentialIssuanceError &&
      error.reason === "not-member"
    ) {
      try {
        await revokeOAuthRefreshToken(refreshToken, existing.ownerEmail);
      } catch {
        return grantUnavailableError(CREDENTIAL_MEMBERSHIP_UNAVAILABLE_MESSAGE);
      }
      return oauthError("invalid_grant", NOT_A_MEMBER_DESCRIPTION);
    }
    return grantUnavailableError(CREDENTIAL_MEMBERSHIP_UNAVAILABLE_MESSAGE);
  }
}

async function handleToken(
  event: H3Event,
  options: McpOAuthRouteOptions,
): Promise<Response> {
  if (getMethod(event) !== "POST") {
    return oauthError("invalid_request", "Method not allowed", 405);
  }
  const body = await readOAuthParams(event);
  let response: Response;
  try {
    switch (body.grant_type) {
      case "authorization_code":
        response = await handleAuthorizationCodeGrant(event, body, options);
        break;
      case "refresh_token":
        response = await handleRefreshTokenGrant(event, body);
        break;
      default:
        return oauthError("unsupported_grant_type", "Unsupported grant_type");
    }
  } catch (error) {
    await trackTokenOutcome(event, options, body, null);
    throw error;
  }
  await trackTokenOutcome(event, options, body, response);
  return response;
}

function tokenRefusalReason(description: unknown): string {
  switch (description) {
    case "Invalid refresh token":
      return "unknown_or_revoked_refresh_token";
    case "Invalid or expired code":
      return "invalid_or_expired_code";
    case "Refresh token belongs to another client":
    case "Code was issued to another client":
      return "client_mismatch";
    case "PKCE verification failed":
      return "pkce_failed";
    case NOT_A_MEMBER_DESCRIPTION:
      return "not_a_member";
    case LOCAL_DEV_CREDENTIAL_REFUSED_MESSAGE:
      return "local_dev_identity";
    case CREDENTIAL_MEMBERSHIP_UNAVAILABLE_MESSAGE:
      return "membership_unavailable";
    default:
      return "other";
  }
}

async function trackTokenOutcome(
  event: H3Event,
  options: McpOAuthRouteOptions,
  body: Record<string, string>,
  response: Response | null,
): Promise<void> {
  try {
    const status = response?.status ?? 500;
    let error: unknown;
    let description: unknown;
    if (response && !response.ok) {
      const parsed = await response.clone().json();
      error = parsed?.error;
      description = parsed?.error_description;
    }
    const issuer = getMcpOAuthIssuer(event) ?? "";
    trackMcpOAuthTokenGrant(
      {
        source: "http",
        serverName: options.appName || options.appId || "Agent-Native",
        appId: connectionApp(issuer, options.appId),
      },
      {
        grantType: body.grant_type || "unknown",
        outcome:
          status < 400
            ? "success"
            : status >= 500 || error === "temporarily_unavailable"
              ? "server_error"
              : error === "invalid_grant"
                ? "invalid_grant"
                : "client_error",
        ...(status >= 400
          ? { reason: response ? tokenRefusalReason(description) : "exception" }
          : {}),
        status,
        clientKind: mcpClientKind(body.client_id),
      },
    );
  } catch (error) {
    console.error("[mcp-oauth-analytics] Failed to record token grant:", error);
  }
}

export async function handleMcpOAuth(
  event: H3Event,
  subpath: string,
  options: McpOAuthRouteOptions = {},
): Promise<Response> {
  const path = subpath.replace(/^\/+/, "").replace(/\/+$/, "");
  try {
    if (path === "authorize") return await handleAuthorize(event, options);
    if (path === "token") return await handleToken(event, options);
    if (path === "register") return await handleRegister(event);
    setResponseStatus(event, 404);
    return json({ error: "Not found" }, 404);
  } catch (err: any) {
    return oauthError(
      "server_error",
      err?.message || "OAuth request failed",
      500,
    );
  }
}
