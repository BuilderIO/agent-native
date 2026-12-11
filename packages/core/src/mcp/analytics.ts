import { getAppConfig } from "../app-config/store.js";
import { safeValue } from "../tracking/redaction.js";
import { listTrackingProviders, track } from "../tracking/registry.js";
import { MCP_CONNECT_OAUTH_CLIENT_ID } from "./connect-store.js";
import {
  databaseFailureCode,
  databaseFailureMessage,
  isDatabaseQueryFailure,
} from "./embed-redaction.js";
import { isUrlBasedOAuthClientId } from "./oauth-client-metadata.js";

const CLIENT_INFO_META_KEY = "io.modelcontextprotocol/clientInfo";
const PROTOCOL_VERSION_META_KEY = "io.modelcontextprotocol/protocolVersion";

export const MCP_ANALYTICS_EVENTS = {
  initialize: "$mcp_initialize",
  toolsList: "$mcp_tools_list",
  toolCall: "$mcp_tool_call",
  resourcesList: "$mcp_resources_list",
  resourceRead: "$mcp_resource_read",
  oauthAuthorizeOpened: "$mcp_oauth_authorize_opened",
  oauthLoginWallShown: "$mcp_oauth_login_wall_shown",
  tokenGrant: "$mcp_token_grant",
  authRefused: "$mcp_auth_refused",
} as const;

export interface McpAnalyticsContext {
  source: "http" | "stdio";
  serverName: string;
  serverVersion?: string;
  appId?: string;
  clientName?: string;
  clientVersion?: string;
  clientUserAgent?: string;
  clientKey?: string;
  redirectHost?: string;
  protocolVersion?: string;
  userId?: string;
  anonymousId?: string;
  sessionId?: string;
}

interface McpRequestLike {
  params?: { _meta?: Record<string, unknown> } | undefined;
  _meta?: Record<string, unknown> | undefined;
}

const VENDOR_CLIENT_PATTERNS: Array<[RegExp, string]> = [
  [/claude[\s._-]?code/, "claude-code"],
  [/claude[\s._-]?desktop/, "claude-desktop"],
  [/\bclaude\b|anthropic/, "claude"],
  [/\bcodex\b/, "codex"],
  [/chatgpt|openai/, "openai"],
  [/\bcursor\b/, "cursor"],
  [/windsurf|codeium/, "windsurf"],
  [/\bcline\b/, "cline"],
  [/github[\s._-]?copilot|\bcopilot\b/, "copilot"],
  [/vscode|visual[\s._-]?studio[\s._-]?code/, "vscode"],
  [/jetbrains|intellij/, "jetbrains"],
  [/\bzed\b/, "zed"],
  [/\bgoose\b/, "goose"],
  [/\bpostman\b/, "postman"],
  [/mcpjam|mcp[\s._-]?inspector/, "mcp-inspector"],
  [/agent[\s._-]?native/, "agent-native"],
];

export function detectVendorClient(
  ...candidates: Array<string | undefined>
): string | undefined {
  const haystack = candidates
    .filter((value): value is string => !!value)
    .join(" ")
    .toLowerCase();
  if (!haystack) return undefined;
  for (const [pattern, vendor] of VENDOR_CLIENT_PATTERNS) {
    if (pattern.test(haystack)) return vendor;
  }
  return undefined;
}

// A known redirect host labels a vendor when the client's name does not (a
// client that points its callback at a domain it does not control cannot use
// the code). It is still the client's own registration, so it does not prove
// who the client is. Match the host itself or a subdomain, never a substring:
// that would credit `openai.evil.example`.
const REDIRECT_HOST_VENDORS: Array<[domain: string, vendor: string]> = [
  ["chatgpt.com", "openai"],
  ["openai.com", "openai"],
  ["claude.ai", "claude"],
];

export function vendorForRedirectHost(
  host: string | undefined,
): string | undefined {
  const name = host?.toLowerCase();
  if (!name) return undefined;
  return REDIRECT_HOST_VENDORS.find(
    ([domain]) => name === domain || name.endsWith(`.${domain}`),
  )?.[1];
}

export function readClientInfoFromRequest(
  request: McpRequestLike | undefined,
): {
  clientName?: string;
  clientVersion?: string;
  protocolVersion?: string;
} {
  const meta = request?.params?._meta ?? request?._meta;
  if (!meta || typeof meta !== "object") return {};
  const info = (meta as Record<string, unknown>)[CLIENT_INFO_META_KEY];
  const protocolVersion = (meta as Record<string, unknown>)[
    PROTOCOL_VERSION_META_KEY
  ];
  const record =
    info && typeof info === "object" ? (info as Record<string, unknown>) : {};
  return {
    ...(typeof record.name === "string" ? { clientName: record.name } : {}),
    ...(typeof record.version === "string"
      ? { clientVersion: record.version }
      : {}),
    ...(typeof protocolVersion === "string" ? { protocolVersion } : {}),
  };
}

export function mcpAnalyticsEnabled(): boolean {
  if (listTrackingProviders().length === 0) return false;
  return getAppConfig().observability.mcpEvents;
}

function captureParameters(): boolean {
  return getAppConfig().observability.mcpCaptureParameters;
}

function contextProperties(ctx: McpAnalyticsContext): Record<string, unknown> {
  // The client's name or user agent labels the vendor as it does on every other
  // MCP event, so the dimension stays consistent; a known redirect host labels
  // it only when they do not. On OAuth events (the ones with a redirect host)
  // `$mcp_vendor_source` says whether the host gave the same label. Neither
  // proves who the client is.
  const hostVendor = vendorForRedirectHost(ctx.redirectHost);
  const vendor = mcpVendorForContext(ctx);
  return {
    $mcp_source: ctx.source,
    $mcp_server_name: ctx.serverName,
    ...(ctx.serverVersion ? { $mcp_server_version: ctx.serverVersion } : {}),
    ...(ctx.appId ? { $mcp_app_id: ctx.appId } : {}),
    ...(ctx.clientName ? { $mcp_client_name: ctx.clientName } : {}),
    ...(ctx.clientVersion ? { $mcp_client_version: ctx.clientVersion } : {}),
    ...(ctx.clientUserAgent
      ? { $mcp_client_user_agent: ctx.clientUserAgent }
      : {}),
    ...(ctx.clientKey ? { $mcp_client_key: ctx.clientKey } : {}),
    ...(ctx.redirectHost ? { $mcp_redirect_host: ctx.redirectHost } : {}),
    ...(vendor ? { $mcp_vendor_client: vendor } : {}),
    ...(vendor && ctx.redirectHost
      ? {
          $mcp_vendor_source:
            hostVendor === vendor ? "redirect_host" : "client_name",
        }
      : {}),
    ...(ctx.protocolVersion
      ? { $mcp_protocol_version: ctx.protocolVersion }
      : {}),
  };
}

export function mcpVendorForContext(
  ctx: Pick<
    McpAnalyticsContext,
    "clientName" | "clientUserAgent" | "redirectHost"
  >,
): string | undefined {
  return (
    detectVendorClient(ctx.clientName, ctx.clientUserAgent) ??
    vendorForRedirectHost(ctx.redirectHost)
  );
}

function emit(
  event: string,
  ctx: McpAnalyticsContext,
  properties: Record<string, unknown>,
): void {
  try {
    track(
      event,
      { ...contextProperties(ctx), ...properties },
      {
        ...(ctx.userId ? { userId: ctx.userId } : {}),
        ...(ctx.anonymousId ? { anonymousId: ctx.anonymousId } : {}),
        ...(ctx.sessionId ? { sessionId: ctx.sessionId } : {}),
      },
    );
  } catch (err) {
    console.error(`[mcp-analytics] Failed to emit ${event}:`, err);
  }
}

export function trackMcpInitialize(ctx: McpAnalyticsContext): void {
  if (!mcpAnalyticsEnabled()) return;
  emit(MCP_ANALYTICS_EVENTS.initialize, ctx, {});
}

export function trackMcpToolsList(
  ctx: McpAnalyticsContext,
  args: { toolNames: string[]; durationMs: number },
): void {
  if (!mcpAnalyticsEnabled()) return;
  emit(MCP_ANALYTICS_EVENTS.toolsList, ctx, {
    $mcp_listed_tool_names: args.toolNames,
    $mcp_listed_tool_count: args.toolNames.length,
    $mcp_duration_ms: args.durationMs,
  });
}

export interface McpToolResultSize {
  resultTextChars: number;
  resultStructuredChars?: number;
}

/**
 * How big an MCP tool result is, never what it says: the characters in its
 * text blocks, and in its structured content as JSON when it has any. Hosts
 * read different parts of a result, so each part is counted on its own.
 */
export function mcpToolResultSize(result: unknown): Partial<McpToolResultSize> {
  if (typeof result !== "object" || result === null) return {};
  const blocks: unknown[] =
    "content" in result && Array.isArray(result.content) ? result.content : [];
  let resultTextChars = 0;
  for (const block of blocks) {
    if (
      typeof block === "object" &&
      block !== null &&
      "type" in block &&
      block.type === "text" &&
      "text" in block &&
      typeof block.text === "string"
    ) {
      resultTextChars += block.text.length;
    }
  }
  return {
    resultTextChars,
    ...("structuredContent" in result && result.structuredContent !== undefined
      ? {
          resultStructuredChars: JSON.stringify(result.structuredContent)
            .length,
        }
      : {}),
  };
}

export function trackMcpToolCall(
  ctx: McpAnalyticsContext,
  args: {
    toolName: string;
    toolDescription?: string;
    toolCategory?: string;
    parameters?: Record<string, unknown>;
    durationMs: number;
    isError: boolean;
    errorType?: string;
    errorMessage?: string;
  } & Partial<McpToolResultSize>,
): void {
  if (!mcpAnalyticsEnabled()) return;
  emit(MCP_ANALYTICS_EVENTS.toolCall, ctx, {
    $mcp_tool_name: args.toolName,
    ...(args.toolDescription
      ? { $mcp_tool_description: args.toolDescription }
      : {}),
    ...(args.toolCategory ? { $mcp_tool_category: args.toolCategory } : {}),
    ...(captureParameters() && args.parameters
      ? { $mcp_parameters: safeValue(args.parameters) }
      : {}),
    $mcp_duration_ms: args.durationMs,
    ...(args.resultTextChars !== undefined
      ? { $mcp_response_text_chars: args.resultTextChars }
      : {}),
    ...(args.resultStructuredChars !== undefined
      ? { $mcp_response_structured_chars: args.resultStructuredChars }
      : {}),
    $mcp_is_error: args.isError,
    ...(args.errorType ? { $mcp_error_type: args.errorType } : {}),
    ...(args.errorMessage ? { $mcp_error_message: args.errorMessage } : {}),
  });
}

export function trackMcpResourcesList(
  ctx: McpAnalyticsContext,
  args: { resourceCount: number; durationMs: number },
): void {
  if (!mcpAnalyticsEnabled()) return;
  emit(MCP_ANALYTICS_EVENTS.resourcesList, ctx, {
    $mcp_listed_resource_count: args.resourceCount,
    $mcp_duration_ms: args.durationMs,
  });
}

export function trackMcpResourceRead(
  ctx: McpAnalyticsContext,
  args: {
    resourceName?: string;
    resourceUri?: string;
    durationMs: number;
    isError: boolean;
    errorType?: string;
    errorMessage?: string;
  },
): void {
  if (!mcpAnalyticsEnabled()) return;
  emit(MCP_ANALYTICS_EVENTS.resourceRead, ctx, {
    ...(args.resourceName ? { $mcp_resource_name: args.resourceName } : {}),
    ...(args.resourceUri ? { $mcp_resource_uri: args.resourceUri } : {}),
    $mcp_duration_ms: args.durationMs,
    $mcp_is_error: args.isError,
    ...(args.errorType ? { $mcp_error_type: args.errorType } : {}),
    ...(args.errorMessage ? { $mcp_error_message: args.errorMessage } : {}),
  });
}

export type McpOAuthRoute = "directory" | "mcp";

// A new user's attempt serves two pages: the sign-in page (signedIn false, with
// a login wall) and, after sign-in, the consent page (signedIn true). A
// returning signed-in user sees only the consent page. So signedIn false counts
// signed-out arrivals and signedIn true counts everyone who reached consent,
// new and returning together; neither is "starts" on its own, and adding them
// double-counts new users.
export function trackMcpOAuthAuthorizeOpened(
  ctx: McpAnalyticsContext,
  args: { route: McpOAuthRoute; signedIn: boolean },
): void {
  if (!mcpAnalyticsEnabled()) return;
  emit(MCP_ANALYTICS_EVENTS.oauthAuthorizeOpened, ctx, {
    $mcp_oauth_route: args.route,
    $mcp_oauth_signed_in: args.signedIn,
  });
}

export function trackMcpOAuthLoginWallShown(
  ctx: McpAnalyticsContext,
  args: { route: McpOAuthRoute },
): void {
  if (!mcpAnalyticsEnabled()) return;
  emit(MCP_ANALYTICS_EVENTS.oauthLoginWallShown, ctx, {
    $mcp_oauth_route: args.route,
  });
}

/** How a client identified itself: a metadata-document URL, a registered id, or a connect token. */
export type McpClientKind = "cimd" | "dcr" | "connect-token" | "unknown";

export function mcpClientKind(clientId: string | undefined): McpClientKind {
  if (!clientId) return "unknown";
  if (clientId === MCP_CONNECT_OAUTH_CLIENT_ID) return "connect-token";
  return isUrlBasedOAuthClientId(clientId) ? "cimd" : "dcr";
}

/**
 * Token-endpoint outcomes, so a disconnect shows up as a count of
 * `invalid_grant` or 5xx by reason instead of only as a user report.
 */
export function trackMcpOAuthTokenGrant(
  ctx: McpAnalyticsContext,
  args: {
    grantType: string;
    outcome: "success" | "invalid_grant" | "client_error" | "server_error";
    reason?: string;
    status: number;
    clientKind: McpClientKind;
  },
): void {
  if (!mcpAnalyticsEnabled()) return;
  emit(MCP_ANALYTICS_EVENTS.tokenGrant, ctx, {
    $mcp_oauth_grant_type: args.grantType,
    $mcp_oauth_outcome: args.outcome,
    ...(args.reason ? { $mcp_oauth_reason: args.reason } : {}),
    $mcp_oauth_status: args.status,
    $mcp_client_kind: args.clientKind,
  });
}

/**
 * Names why a refused bearer token was refused and which kind of client sent
 * it. It reads the token's unverified claims and returns neither the token nor
 * any claim value; `exp` and `client_id` only select a label.
 */
export function describeRefusedBearer(
  authHeader: string | undefined,
  refusal: string | undefined,
): { reason: string; clientKind: McpClientKind } {
  const token = /^Bearer\s+(.+)$/i.exec(authHeader?.trim() ?? "")?.[1]?.trim();
  let claims: Record<string, unknown> = {};
  if (token) {
    try {
      const segment = (token.split(".")[1] ?? "")
        .replace(/-/g, "+")
        .replace(/_/g, "/");
      claims = JSON.parse(atob(segment));
    } catch {
      // coercion-ok: a bearer that is not a JWT has no claims to label; it is reported as unverifiable.
    }
  }
  const clientId =
    typeof claims.client_id === "string" ? claims.client_id : undefined;
  const clientKind = mcpClientKind(clientId);
  if (refusal && refusal !== "invalid") return { reason: refusal, clientKind };
  if (!token) return { reason: "missing_token", clientKind };
  if (typeof claims.exp === "number" && claims.exp * 1000 < Date.now()) {
    return { reason: "expired_access_token", clientKind };
  }
  return { reason: "unverifiable_token", clientKind };
}

export function trackMcpAuthRefused(
  ctx: McpAnalyticsContext,
  args: { reason: string; clientKind: McpClientKind },
): void {
  if (!mcpAnalyticsEnabled()) return;
  emit(MCP_ANALYTICS_EVENTS.authRefused, ctx, {
    $mcp_refusal_reason: args.reason,
    $mcp_client_kind: args.clientKind,
  });
}

export function describeMcpError(err: unknown): {
  errorType: string;
  errorMessage: string;
} {
  if (isDatabaseQueryFailure(err)) {
    return {
      errorType: databaseFailureCode(err) ?? "DrizzleQueryError",
      errorMessage: databaseFailureMessage(err),
    };
  }
  if (err && typeof err === "object") {
    const record = err as Record<string, unknown>;
    const code = record.errorCode ?? record.code;
    return {
      errorType:
        typeof code === "string" && code
          ? code
          : ((err as Error).constructor?.name ?? "Error"),
      errorMessage: String(record.message ?? err),
    };
  }
  return { errorType: "Error", errorMessage: String(err) };
}
