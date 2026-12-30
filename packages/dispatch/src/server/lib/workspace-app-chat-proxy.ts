import { createHash, randomUUID } from "node:crypto";

import {
  canonicalA2AAudience,
  getGlobalA2ASecret,
  signA2AToken,
} from "@agent-native/core/a2a";
import {
  ActionContractError,
  isActionContractError,
} from "@agent-native/core/action";
import { getOrgContext, getOrgDomain } from "@agent-native/core/org";
import {
  getAppProductionUrl,
  getForwardedRequestOrigin,
  getSession,
  getRequestIdentityAuthenticatedAtMs,
  resolveAppRuntimeUrl,
  runWithRequestContext,
} from "@agent-native/core/server";
import {
  EMBED_START_PATH,
  EMBED_TOKEN_QUERY_PARAM,
} from "@agent-native/core/shared";
import { resolveWorkspaceLink } from "@agent-native/core/shared/workspace-links";

import { parseWorkspaceAppChatProxyPath } from "../../shared/workspace-app-chat.js";
import {
  appHomeBaseUrl,
  createGrantedDispatchMcpEmbedSessionForWorkspaceAppChat,
  createWorkspaceSsoEmbedSessionForWorkspaceAppChat,
  resolveGrantedDispatchMcpApp,
} from "./mcp-gateway.js";

const TARGET_CHAT_PATH = "/_agent-native/agent-chat";

function isWorkspaceOrganizationDomainUnavailable(
  error: unknown,
): error is ActionContractError {
  return (
    isActionContractError(error) &&
    error.errorCode === "workspace_organization_domain_unavailable"
  );
}
/**
 * Browser-supplied document target selectors never cross the chat proxy.
 */
const EMBED_TARGET_HEADER = "x-agent-native-embed-target";
const CSRF_MARKER_HEADER = "x-agent-native-csrf";
/** Re-mint this far before the token's own expiry so a long turn cannot age out mid-stream. */
const SESSION_REFRESH_MARGIN_MS = 5 * 60 * 1000;

/**
 * A freshly deployed or cold app answers its first requests with gateway
 * errors. Only GET/HEAD are replayed: a mutation that reached the app before
 * the gateway failed must never run twice.
 */
const UPSTREAM_RETRY_METHODS = new Set(["GET", "HEAD"]);
const UPSTREAM_RETRY_STATUSES = new Set([502, 503, 504]);
const UPSTREAM_ATTEMPTS = 3;
const UPSTREAM_RETRY_BUDGET_MS = 5_000;

function upstreamRetryDelayMs(attempt: number): number {
  return 250 * 3 ** (attempt - 1) + Math.floor(Math.random() * 100);
}

const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

const DROPPED_REQUEST_HEADERS = new Set([
  "accept-encoding",
  "authorization",
  "content-length",
  "cookie",
  "host",
  "origin",
  "referer",
  EMBED_TARGET_HEADER,
]);

const DROPPED_RESPONSE_HEADERS = new Set([
  "content-encoding",
  "content-length",
  "set-cookie",
  "transfer-encoding",
]);

export interface WorkspaceAppChatSession {
  appBaseUrl: string;
  token: string;
  expiresAt: number;
}

const SESSION_CACHE_MAX_ENTRIES = 128;
// Bound in-flight retention as well as completed grants; minting already has a 95s budget.
const SESSION_CACHE_PENDING_TTL_MS = 100_000;
interface CachedChatSession {
  pending: Promise<WorkspaceAppChatSession>;
  expiresAt: number;
}
const sessionCache = new Map<string, CachedChatSession>();

function sweepChatSessionCache(now: number): void {
  for (const [key, entry] of sessionCache) {
    if (entry.expiresAt <= now) sessionCache.delete(key);
  }
}

interface WorkspaceAppChatProxyEvent {
  url: URL;
  req: Request;
  context?: Record<string, unknown>;
}

function sessionCacheKey(input: {
  appId: string;
  userEmail: string;
  orgId: string | undefined;
  requestOrigin: string;
  identitySessionKey: string;
}): string {
  return [
    input.userEmail,
    input.orgId ?? "",
    input.requestOrigin,
    input.appId,
    input.identitySessionKey,
  ].join("\u0000");
}

type HttpOriginResult =
  | { kind: "absent" }
  | { kind: "invalid"; cause: unknown }
  | { kind: "valid"; origin: string };

function httpOrigin(value: string | undefined): HttpOriginResult {
  if (value === undefined) return { kind: "absent" };
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return {
        kind: "invalid",
        cause: new Error("Application origin must use HTTP or HTTPS."),
      };
    }
    return { kind: "valid", origin: url.origin };
  } catch (cause) {
    return { kind: "invalid", cause };
  }
}

function trustedWorkspaceRequestOrigin(
  event: WorkspaceAppChatProxyEvent,
): string {
  const configured = httpOrigin(getAppProductionUrl());
  const runtime = httpOrigin(resolveAppRuntimeUrl());
  const request = httpOrigin(
    getForwardedRequestOrigin(
      event as unknown as Parameters<typeof getForwardedRequestOrigin>[0],
    ),
  );
  const allowedOrigins = new Set(
    [configured, runtime]
      .filter(
        (result): result is Extract<HttpOriginResult, { kind: "valid" }> =>
          result.kind === "valid",
      )
      .map((result) => result.origin),
  );

  if (request.kind === "valid" && allowedOrigins.has(request.origin)) {
    return request.origin;
  }
  if (configured.kind === "valid") return configured.origin;
  if (runtime.kind === "valid") return runtime.origin;
  if (configured.kind === "invalid" || runtime.kind === "invalid") {
    throw new Error("Configured application origin is invalid.");
  }
  throw new Error("No trusted application origin is configured for app chat.");
}

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : typeof error === "string" || typeof error === "number"
      ? String(error)
      : JSON.stringify(error);
}

/**
 * Read the embed token's own `exp` claim. Guessing a TTL here would silently
 * produce a session that the target has already rejected, so a token we cannot
 * read an expiry from is an error rather than a default.
 */
export function embedSessionTokenExpiry(token: string): number {
  const payload = token.split(".")[0];
  if (!payload) throw new Error("Embed session token is malformed.");
  let claims: unknown;
  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    throw new Error("Embed session token payload could not be decoded.");
  }
  const exp = (claims as { exp?: unknown } | null)?.exp;
  if (typeof exp !== "number" || !Number.isFinite(exp)) {
    throw new Error("Embed session token has no usable expiry.");
  }
  return exp * 1000;
}

const FIRST_PARTY_TARGET_REQUIRED_MESSAGE =
  "App chat requires a first-party workspace target.";
const CONTROL_CHARS = new RegExp("[\\u0000-\\u001f\\u007f]");

function isSafeAppPath(raw: unknown): raw is string {
  if (typeof raw !== "string" || !raw.trim()) return false;
  const value = raw.trim();
  if (CONTROL_CHARS.test(value)) return false;
  if (!value.startsWith("/")) return false;
  if (value.startsWith("//") || value.startsWith("/\\")) return false;
  if (/^\/[a-z][a-z0-9+.-]*:/i.test(value)) return false;
  if (/%(?:2f|5c)/i.test(value)) return false;
  const rawPath = value.split(/[?#]/, 1)[0] ?? value;
  try {
    return new URL(value, "http://agent-native.invalid").pathname === rawPath;
  } catch {
    // coercion-ok: malformed app paths are rejected rather than trusted.
    return false;
  }
}

function isPrivateTargetEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    if (url.protocol === "https:") return true;
    const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    return (
      url.protocol === "http:" &&
      (host === "localhost" ||
        host === "127.0.0.1" ||
        host === "::1" ||
        host.endsWith(".localhost"))
    );
  } catch {
    // coercion-ok: malformed URLs cannot receive a bearer credential.
    return false;
  }
}

const MAX_MCP_MINT_RESPONSE_BYTES = 64 * 1024;

async function readResponseTextWithLimit(
  response: Response,
  maxBytes: number,
): Promise<string> {
  if (!response.body) {
    const text = await response.text();
    if (Buffer.byteLength(text, "utf8") > maxBytes) {
      throw new Error(
        `Target app MCP response exceeded ${maxBytes} byte limit.`,
      );
    }
    return text;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new Error(
          `Target app MCP response exceeded ${maxBytes} byte limit.`,
        );
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, totalBytes).toString("utf8");
}

async function parseMcpJsonRpcResponse(
  response: Response,
): Promise<Record<string, unknown>> {
  const contentType = (
    response.headers.get("content-type") ?? ""
  ).toLowerCase();
  const text = await readResponseTextWithLimit(
    response,
    MAX_MCP_MINT_RESPONSE_BYTES,
  );
  if (contentType.includes("text/event-stream")) {
    let lastPayload: Record<string, unknown> | undefined;
    for (const rawLine of text.split(/\r?\n/)) {
      if (!rawLine.startsWith("data:")) continue;
      const data = rawLine.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(data);
      } catch {
        continue;
      }
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const record = parsed as Record<string, unknown>;
        if ("result" in record || "error" in record) {
          lastPayload = record;
        }
      }
    }
    if (!lastPayload) {
      throw new Error("Target app MCP stream returned no JSON-RPC response.");
    }
    return lastPayload;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Target app MCP response was not valid JSON.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Target app MCP response was not a JSON-RPC object.");
  }
  return parsed as Record<string, unknown>;
}

function parseCreateEmbedSessionResult(result: unknown): {
  runtime?: unknown;
  token?: unknown;
  targetPath?: unknown;
  expiresAt?: unknown;
  startUrl?: unknown;
} {
  if (!result || typeof result !== "object") {
    throw new Error("Target app did not return a private chat credential.");
  }
  const record = result as {
    isError?: unknown;
    structuredContent?: unknown;
    content?: unknown;
  };
  if (record.isError === true) {
    const firstText = Array.isArray(record.content)
      ? record.content.find(
          (item): item is { type: string; text: string } =>
            Boolean(item) &&
            typeof item === "object" &&
            (item as { type?: unknown }).type === "text" &&
            typeof (item as { text?: unknown }).text === "string",
        )?.text
      : undefined;
    throw new Error(
      firstText?.trim() || "Target app rejected create_embed_session.",
    );
  }
  if (
    record.structuredContent &&
    typeof record.structuredContent === "object"
  ) {
    return record.structuredContent as {
      runtime?: unknown;
      token?: unknown;
      targetPath?: unknown;
      expiresAt?: unknown;
      startUrl?: unknown;
    };
  }
  if (Array.isArray(record.content)) {
    const textPart = record.content.find(
      (item): item is { type: string; text: string } =>
        Boolean(item) &&
        typeof item === "object" &&
        (item as { type?: unknown }).type === "text" &&
        typeof (item as { text?: unknown }).text === "string",
    );
    if (textPart) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(textPart.text);
      } catch {
        throw new Error("Target app returned an unreadable chat credential.");
      }
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as {
          runtime?: unknown;
          token?: unknown;
          targetPath?: unknown;
          expiresAt?: unknown;
          startUrl?: unknown;
        };
      }
    }
  }
  throw new Error("Target app did not return a private chat credential.");
}

/**
 * Multi-app workspaces on custom or Builder Cloud origins (for example
 * `https://<workspace>.builder.cloud/team-pulse`) mount sibling apps on the
 * same verified origin as Dispatch and share the deployment `A2A_SECRET`
 * without duplicating every app in `IDENTITY_SSO_APP_REGISTRY_JSON`. Mint a
 * scoped `workspace-app-chat` session directly against the mounted app's MCP
 * endpoint only when the target is a granted workspace mount on Dispatch's
 * own trusted origin.
 */
async function mintSameOriginMountedAppChatSession(input: {
  appId: string;
  userEmail: string;
  identityAuthenticatedAtMs: number;
  orgId: string | undefined;
  requestOrigin: string;
  fetchImpl: typeof fetch;
  retryDelayMs: (attempt: number) => number;
  signal?: AbortSignal | undefined;
}): Promise<WorkspaceAppChatSession | null> {
  const app = await resolveGrantedDispatchMcpApp(input.appId);
  if (!app.workspaceMount || !app.granted) return null;

  const baseUrl = appHomeBaseUrl(app).replace(/\/+$/, "");
  if (new URL(baseUrl).origin !== input.requestOrigin) return null;

  const mcpLink = resolveWorkspaceLink(
    { apps: [{ id: app.id, url: baseUrl }] },
    { kind: "app-mcp", appId: app.id },
  );
  if (!mcpLink.ok) {
    throw new Error(
      `Cannot build the app-mcp link for app "${app.id}": ${mcpLink.reason}.`,
    );
  }
  const targetMcpUrl = mcpLink.url;
  if (!isPrivateTargetEndpoint(targetMcpUrl)) {
    throw new Error(
      "Cross-app embed sessions need an HTTPS target endpoint; this one is plain HTTP.",
    );
  }
  if (!getGlobalA2ASecret()) {
    throw new Error("App chat requires a deployment A2A credential.");
  }

  const orgDomain = input.orgId
    ? (await getOrgDomain(input.orgId))?.trim().toLowerCase() || undefined
    : undefined;
  if (input.orgId && !orgDomain) {
    throw new ActionContractError(
      "Workspace organization domain is unavailable.",
      {
        statusCode: 409,
        errorCode: "workspace_organization_domain_unavailable",
      },
    );
  }

  const a2aToken = await signA2AToken(input.userEmail, orgDomain, undefined, {
    expiresIn: "5m",
    audience: canonicalA2AAudience(targetMcpUrl),
    preferGlobalSecret: true,
    extraClaims: {
      jti: randomUUID(),
      scope: "mcp-connect",
      agent_native_first_party_mcp: true,
      agent_native_workspace_app_chat: true,
      agent_native_chat_grant_issued_at_ms: input.identityAuthenticatedAtMs,
      ...(!input.orgId ? { org_id: null } : {}),
    },
  });

  const payload = JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: {
      name: "create_embed_session",
      arguments: {
        url: `${baseUrl}/`,
        chrome: "minimal",
        runtime: "workspace-app-chat",
      },
    },
  });

  const retryDeadline = Date.now() + UPSTREAM_RETRY_BUDGET_MS;
  let response: Response | undefined;
  let failure: unknown;
  for (let attempt = 1; ; attempt += 1) {
    response = undefined;
    failure = undefined;
    if (input.signal?.aborted) {
      failure = input.signal.reason ?? new Error("Request aborted.");
      break;
    }
    const remainingMs = retryDeadline - Date.now();
    if (remainingMs <= 0) {
      failure = new Error("Mounted app MCP session mint timed out.");
      break;
    }
    const timeoutSignal = AbortSignal.timeout(remainingMs);
    const attemptSignal = input.signal
      ? AbortSignal.any([input.signal, timeoutSignal])
      : timeoutSignal;
    try {
      response = await input.fetchImpl(targetMcpUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: `Bearer ${a2aToken}`,
          "x-agent-native-mcp-inline-apps": "1",
        },
        body: payload,
        redirect: "manual",
        signal: attemptSignal,
      });
      if (!UPSTREAM_RETRY_STATUSES.has(response.status)) break;
    } catch (error) {
      failure = error;
    }
    const delay = input.retryDelayMs(attempt);
    const canRetry =
      attempt < UPSTREAM_ATTEMPTS &&
      !input.signal?.aborted &&
      Date.now() + delay < retryDeadline;
    if (!canRetry) break;
    await response?.body?.cancel().catch(() => undefined);
    await new Promise<void>((resolve) => {
      if (input.signal?.aborted) {
        resolve();
        return;
      }
      const onAbort = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        input.signal?.removeEventListener("abort", onAbort);
        resolve();
      }, delay);
      input.signal?.addEventListener("abort", onAbort, { once: true });
    });
  }

  if (!response) {
    throw new Error(
      `Mounted app MCP endpoint did not respond: ${errorMessage(failure)}`,
    );
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error(
      `Mounted app MCP session mint failed with HTTP ${response.status}.`,
    );
  }

  const rpc = await parseMcpJsonRpcResponse(response);
  if (rpc.error && typeof rpc.error === "object") {
    const rpcMessage = (rpc.error as { message?: unknown }).message;
    throw new Error(
      typeof rpcMessage === "string" && rpcMessage.trim()
        ? rpcMessage
        : "Mounted app MCP returned a JSON-RPC error.",
    );
  }

  const parsed = parseCreateEmbedSessionResult(rpc.result);
  if (
    parsed.runtime !== "workspace-app-chat" ||
    typeof parsed.token !== "string" ||
    !parsed.token ||
    !isSafeAppPath(parsed.targetPath) ||
    typeof parsed.expiresAt !== "number" ||
    !Number.isFinite(parsed.expiresAt) ||
    parsed.expiresAt <= Date.now() ||
    parsed.startUrl
  ) {
    throw new Error("Target app did not return a private chat credential.");
  }

  return {
    appBaseUrl: baseUrl,
    token: parsed.token,
    expiresAt: parsed.expiresAt,
  };
}

async function mintChatSession(input: {
  appId: string;
  userEmail: string;
  identityAuthenticatedAtMs: number;
  orgId: string | undefined;
  requestOrigin: string;
  fetchImpl: typeof fetch;
  retryDelayMs: (attempt: number) => number;
  signal?: AbortSignal | undefined;
}): Promise<WorkspaceAppChatSession> {
  try {
    return await createWorkspaceSsoEmbedSessionForWorkspaceAppChat(input.appId);
  } catch (ssoError) {
    if (isWorkspaceOrganizationDomainUnavailable(ssoError)) throw ssoError;
    if (
      ssoError &&
      typeof ssoError === "object" &&
      (("name" in ssoError &&
        ssoError.name === "TargetMcpAuthenticationRejectedError") ||
        ("status" in ssoError &&
          (ssoError.status === 401 || ssoError.status === 403)) ||
        ("statusCode" in ssoError &&
          (ssoError.statusCode === 401 || ssoError.statusCode === 403)))
    )
      throw ssoError;
    try {
      return await createGrantedDispatchMcpEmbedSessionForWorkspaceAppChat(
        input.appId,
      );
    } catch (grantError) {
      if (isWorkspaceOrganizationDomainUnavailable(grantError))
        throw grantError;
      if (
        errorMessage(grantError).includes(FIRST_PARTY_TARGET_REQUIRED_MESSAGE)
      ) {
        try {
          const mountedSession =
            await mintSameOriginMountedAppChatSession(input);
          if (mountedSession) return mountedSession;
        } catch (mountedError) {
          if (isWorkspaceOrganizationDomainUnavailable(mountedError)) {
            throw mountedError;
          }
          throw new Error(
            `Could not create an app session for "${input.appId}". ` +
              `Workspace sign-in: ${errorMessage(ssoError)}. ` +
              `Same-origin workspace mount: ${errorMessage(mountedError)}.`,
          );
        }
      }
      throw new Error(
        `Could not create an app session for "${input.appId}". ` +
          `Workspace sign-in: ${errorMessage(ssoError)}. ` +
          `Dispatch app grant: ${errorMessage(grantError)}.`,
      );
    }
  }
}

export async function exchangeEmbedStartUrl(
  startUrl: string,
  expectedAppBaseUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<WorkspaceAppChatSession> {
  const start = new URL(startUrl);
  const startIndex = start.pathname.lastIndexOf(EMBED_START_PATH);
  if (startIndex < 0) {
    throw new Error("App session start URL is not an embed start route.");
  }
  const response = await fetchImpl(start.toString(), { redirect: "manual" });
  await response.body?.cancel().catch(() => undefined);
  const location = response.headers.get("location");
  if (response.status < 300 || response.status >= 400 || !location) {
    throw new Error(
      `App session exchange failed with status ${response.status}.`,
    );
  }

  const resolved = new URL(location, start);
  if (resolved.origin !== start.origin) {
    throw new Error("App session exchange redirected to an untrusted origin.");
  }
  const expectedApp = new URL(expectedAppBaseUrl);
  if (
    expectedApp.origin !== start.origin ||
    !isWithinAppMount(expectedApp.pathname, resolved.pathname)
  ) {
    throw new Error("App session exchange redirected outside its app mount.");
  }
  const token = resolved.searchParams.get(EMBED_TOKEN_QUERY_PARAM);
  if (!token) {
    throw new Error("App session exchange returned no embed token.");
  }
  return {
    appBaseUrl: `${expectedApp.origin}${expectedApp.pathname.replace(/\/+$/, "")}`,
    token,
    expiresAt: embedSessionTokenExpiry(token),
  };
}

function appPathSegments(pathname: string): string[] | null {
  return pathname.split("/").filter(Boolean);
}

function isWithinAppMount(mountPath: string, targetPath: string): boolean {
  const mount = appPathSegments(mountPath);
  const target = appPathSegments(targetPath);
  return (
    mount !== null &&
    target !== null &&
    mount.length <= target.length &&
    mount.every((segment, index) => target[index] === segment)
  );
}

async function resolveWorkspaceAppChatSession(input: {
  identityAuthenticatedAtMs: number;
  identitySessionKey: string | undefined;
  appId: string;
  userEmail: string;
  orgId: string | undefined;
  requestOrigin: string;
  fetchImpl: typeof fetch;
  retryDelayMs: (attempt: number) => number;
  signal?: AbortSignal | undefined;
}): Promise<WorkspaceAppChatSession> {
  sweepChatSessionCache(Date.now());
  // Authentication timestamps can be request-scoped, so only a verified stable
  // session token may key a retained grant. Token-less identities mint per request.
  const key = input.identitySessionKey
    ? sessionCacheKey({
        ...input,
        identitySessionKey: input.identitySessionKey,
      })
    : undefined;
  const cached = key ? sessionCache.get(key) : undefined;
  if (cached) {
    try {
      const session = await cached.pending;
      if (session.expiresAt - Date.now() > SESSION_REFRESH_MARGIN_MS) {
        return session;
      }
      // coercion-ok: a mint that already failed is retried below, and that fresh
      // attempt reports its own error rather than replaying a stale one.
    } catch {
      void 0;
    }
    if (key && sessionCache.get(key) === cached) sessionCache.delete(key);
  }

  const pending = Promise.resolve(
    runWithRequestContext(
      {
        userEmail: input.userEmail,
        identityAuthenticatedAtMs: input.identityAuthenticatedAtMs,
        ...(input.orgId ? { orgId: input.orgId } : {}),
        requestOrigin: input.requestOrigin,
      },
      async () => {
        const session = await mintChatSession({
          appId: input.appId,
          userEmail: input.userEmail,
          identityAuthenticatedAtMs: input.identityAuthenticatedAtMs,
          orgId: input.orgId,
          requestOrigin: input.requestOrigin,
          fetchImpl: input.fetchImpl,
          retryDelayMs: input.retryDelayMs,
          signal: key ? undefined : input.signal,
        });
        const expiresAt = embedSessionTokenExpiry(session.token);
        if (expiresAt <= Date.now())
          throw new Error("App chat credential has expired.");
        return {
          ...session,
          expiresAt: Math.min(expiresAt, session.expiresAt),
        };
      },
    ),
  );
  const entry = {
    pending,
    expiresAt: Date.now() + SESSION_CACHE_PENDING_TTL_MS,
  };
  if (key) {
    for (const oldest of sessionCache.keys()) {
      if (sessionCache.size < SESSION_CACHE_MAX_ENTRIES) break;
      sessionCache.delete(oldest);
    }
    sessionCache.set(key, entry);
  }
  try {
    const session = await pending;
    entry.expiresAt = session.expiresAt - SESSION_REFRESH_MARGIN_MS;
    return session;
  } catch (error) {
    if (key && sessionCache.get(key) === entry) sessionCache.delete(key);
    throw error;
  }
}

export function clearWorkspaceAppChatSessions(): void {
  sessionCache.clear();
}

function upstreamRequestHeaders(
  request: Request,
  session: WorkspaceAppChatSession,
): Headers {
  const headers = new Headers();
  for (const [name, value] of request.headers) {
    const lower = name.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(lower) || DROPPED_REQUEST_HEADERS.has(lower)) {
      continue;
    }
    headers.set(name, value);
  }
  headers.set("authorization", `Bearer ${session.token}`);
  headers.set(CSRF_MARKER_HEADER, "1");
  return headers;
}

function proxyErrorResponse(
  status: number,
  message: string,
  errorCode?: string,
): Response {
  return new Response(
    JSON.stringify({ error: message, ...(errorCode ? { errorCode } : {}) }),
    {
      status,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    },
  );
}

export function createWorkspaceAppChatProxyHandler(
  options: {
    fetchImpl?: typeof fetch;
    retryDelayMs?: (attempt: number) => number;
  } = {},
) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const retryDelayMs = options.retryDelayMs ?? upstreamRetryDelayMs;
  return async (event: WorkspaceAppChatProxyEvent): Promise<Response> => {
    const url = event.url;
    const rawMountedPathname = event.context?._mountedPathname;
    const mountedPathname =
      typeof rawMountedPathname === "string" ? rawMountedPathname : undefined;
    const parsed = parseWorkspaceAppChatProxyPath(
      mountedPathname ?? url.pathname,
    );
    if (!parsed) {
      return proxyErrorResponse(404, "Workspace app chat route not found.");
    }

    let session: Awaited<ReturnType<typeof getSession>>;
    let orgId: string | undefined;
    try {
      session = await getSession(event as never);
      orgId = (await getOrgContext(event as never)).orgId ?? undefined;
    } catch (error) {
      return proxyErrorResponse(
        503,
        `Dispatch could not read your workspace session: ${errorMessage(error)}`,
      );
    }
    if (!session?.email) {
      return proxyErrorResponse(401, "Sign in to Dispatch to use app chat.");
    }

    const identityAuthenticatedAtMs = getRequestIdentityAuthenticatedAtMs(
      event,
      session.email,
    );
    if (
      typeof identityAuthenticatedAtMs !== "number" ||
      !Number.isSafeInteger(identityAuthenticatedAtMs) ||
      identityAuthenticatedAtMs <= 0 ||
      identityAuthenticatedAtMs > Date.now()
    ) {
      return proxyErrorResponse(
        401,
        "Sign in to Dispatch again to use app chat.",
      );
    }

    const identitySessionKey =
      typeof session.token === "string" && session.token
        ? `session:${createHash("sha256").update(session.token).digest("hex")}`
        : undefined;

    let requestOrigin: string;
    let appSession: WorkspaceAppChatSession;
    try {
      requestOrigin = trustedWorkspaceRequestOrigin(event);
      appSession = await resolveWorkspaceAppChatSession({
        appId: parsed.appId,
        userEmail: session.email,
        identityAuthenticatedAtMs,
        identitySessionKey,
        orgId,
        requestOrigin,
        fetchImpl,
        retryDelayMs,
        signal: event.req.signal,
      });
    } catch (error) {
      if (isWorkspaceOrganizationDomainUnavailable(error)) {
        return proxyErrorResponse(
          error.statusCode,
          error.message,
          error.errorCode,
        );
      }
      console.warn("[dispatch] workspace app chat proxy could not connect", {
        app: parsed.appId,
        error: errorMessage(error),
      });
      return proxyErrorResponse(
        502,
        `${parsed.appId} chat is unavailable: ${errorMessage(error)}`,
      );
    }

    const request = event.req;
    const target = new URL(
      `${appSession.appBaseUrl}${TARGET_CHAT_PATH}${parsed.targetSubPath}`,
    );
    target.search = url.search;

    const method = request.method.toUpperCase();
    const body =
      method === "GET" || method === "HEAD"
        ? undefined
        : await request.arrayBuffer();

    const retryable = UPSTREAM_RETRY_METHODS.has(method);
    const retryDeadline = Date.now() + UPSTREAM_RETRY_BUDGET_MS;
    let upstream: Response | undefined;
    let failure: unknown;
    for (let attempt = 1; ; attempt += 1) {
      upstream = undefined;
      failure = undefined;
      try {
        upstream = await fetchImpl(target.toString(), {
          method,
          headers: upstreamRequestHeaders(request, appSession),
          ...(body === undefined ? {} : { body }),
          redirect: "manual",
        });
        if (!UPSTREAM_RETRY_STATUSES.has(upstream.status)) break;
      } catch (error) {
        failure = error;
      }
      const delay = retryDelayMs(attempt);
      const canRetry =
        retryable &&
        attempt < UPSTREAM_ATTEMPTS &&
        !request.signal.aborted &&
        Date.now() + delay < retryDeadline;
      console.warn("[dispatch] workspace app chat proxy request failed", {
        app: parsed.appId,
        targetPath: target.pathname,
        attempt,
        willRetry: canRetry,
        error: upstream ? `HTTP ${upstream.status}` : errorMessage(failure),
      });
      if (!canRetry) break;
      await upstream?.body?.cancel().catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    if (!upstream) {
      return proxyErrorResponse(
        502,
        `${parsed.appId} chat did not respond: ${errorMessage(failure)}`,
      );
    }

    if (
      identitySessionKey &&
      (upstream.status === 401 || upstream.status === 403)
    ) {
      sessionCache.delete(
        sessionCacheKey({
          appId: parsed.appId,
          userEmail: session.email,
          orgId,
          requestOrigin,
          identitySessionKey,
        }),
      );
    }

    const headers = new Headers();
    for (const [name, value] of upstream.headers) {
      const lower = name.toLowerCase();
      if (
        HOP_BY_HOP_HEADERS.has(lower) ||
        DROPPED_RESPONSE_HEADERS.has(lower)
      ) {
        continue;
      }
      headers.set(name, value);
    }
    // `upstream.body` is the live stream: SSE run events and the turn's token
    // stream reach the browser as the app emits them, never buffered here.
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers,
    });
  };
}
