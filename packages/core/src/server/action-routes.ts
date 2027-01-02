import { createHash } from "node:crypto";

import {
  createError,
  defineEventHandler,
  setResponseStatus,
  setResponseHeader,
  getMethod,
  getQuery,
  getHeader,
  readBody as readH3Body,
  type H3Event,
} from "h3";

import { verifyA2ATokenWithClaims } from "../a2a-claims.js";
import { isA2AIdentityVerificationUnavailableError } from "../a2a/server.js";
import {
  actionAlwaysReadOnly,
  actionChangeResource,
} from "../action-call-classification.js";
import {
  actionCallIntent,
  ActionContractError,
  assertNoNulByteActionArgs,
  isActionContractError,
  isActionExposedToExternalAgents,
  isAgentActionStopError,
  isAuthoredActionError,
  failedCallEmitsChange,
  recordInvalidActionCall,
  preparedCallArguments,
  preparedCallNeedsApproval,
  ranCallEmitsChange,
  runPreparedActionCall,
} from "../action.js";
import type {
  ActionCaller,
  ActionExecutionOutcome,
  ActionRunContext,
} from "../action.js";
import {
  LLM_CREDENTIAL_KEYS,
  LLM_MISSING_CREDENTIALS_ERROR_CODE,
  LLM_MISSING_CREDENTIALS_MESSAGE,
} from "../agent/engine/credential-errors.js";
import type { ActionEntry } from "../agent/production-agent.js";
import { assertActionAccess } from "../authorization/check-action.js";
import { isTransientDatabaseError } from "../db/client.js";
import { declaresFeatureFlagDelegation } from "../feature-flags/a2a-action-route.js";
import { isFeatureFlagAdminEmail } from "../feature-flags/permissions.js";
import { parseRequestLocale } from "../localization/shared.js";
import { mcpCallAttribution } from "../mcp/call-attribution.js";
import {
  hasForbiddenOrgScope,
  hasOrgScopeResolutionUnavailable,
  isFederationMembershipValidatedForEvent,
  resolveOrgIdForEmail,
  resolveOrgScopeForEmail,
} from "../org/context.js";
import {
  isWorkspaceAppAccessUnavailable,
  workspaceAppAccessFailure,
  workspaceAppAccessUnavailableBody,
} from "../org/workspace-app-access-outcome.js";
import { checkWorkspaceAppAccessForRequest } from "../org/workspace-app-access-request.js";
import {
  APP_SECRET_KEY_MISMATCH_ERROR_CODE,
  AppSecretDecryptionError,
  CredentialUnavailableError,
} from "../secrets/errors.js";
import {
  ACTION_BROWSER_PERSIST_ALLOW,
  ACTION_BROWSER_PERSIST_HEADER,
} from "../shared/action-browser-persist.js";
import {
  ACTION_CHANGE_MARKER_FAILED,
  ACTION_CHANGE_MARKER_HEADER,
} from "../shared/action-change-marker-header.js";
import {
  ACTION_EXECUTION_FAILED_ERROR_CODE,
  LLM_PROVIDER_MISSING_ERROR_CODE,
  LLM_PROVIDER_MISSING_STATUS,
  UI_CAPABILITY_REQUIRED_ERROR_CODE,
} from "../shared/action-error-codes.js";
import {
  agentNativeMcpInstructions,
  agentNativeToolTitle,
} from "../shared/agent-mcp-metadata.js";
import {
  EMBED_TARGET_HEADER,
  EMBED_TARGET_QUERY_PARAM,
  EMBED_TOKEN_QUERY_PARAM,
  MCP_DIRECTORY_WIDGET_SESSION_EXPIRED_HEADER,
  allowsMcpDirectoryWidgetReadAction,
  getMcpDirectoryWidgetReadCapabilityResourceIds,
  getMcpDirectoryWidgetWriteCapabilityGrant,
  isExpiredMcpDirectoryWidgetWriteCapability,
  isMcpDirectoryWidgetCapabilityScope,
  isMcpDirectoryWidgetWriteCapabilityScope,
  normalizeMcpDirectoryWidgetReadActionArguments,
  normalizeMcpDirectoryWidgetWriteActionArguments,
} from "../shared/embed-auth.js";
import {
  corsAllowHeadersFor,
  isMcpEmbedCorsOrigin,
  MCP_EMBED_CORS_ALLOW_HEADERS,
  shouldAllowMcpEmbedCredentials,
} from "../shared/mcp-embed-headers.js";
import { PRIVATE_ACTION_SCOPE_HEADER } from "../shared/private-action-scope.js";
import {
  countActionFailure,
  countCredentialState,
} from "../tracking/failure-counters.js";
import { redact, redactErrorStack } from "../tracking/redaction.js";
import { actionApprovalRequiredError } from "./action-approval.js";
import { ACTION_ROUTE_PREFIX, bindActionBatch } from "./action-batch.js";
import { notifyActionChangeForResponse } from "./action-change.js";
import {
  readBrowserSessionIdHeader,
  readBrowserTabIdHeader,
  readAnalyticsClientPlatformHeader,
  readSyntheticTrafficHeader,
  resolveAgentRunOrgId,
  seedAgentRunOwnerContext,
  type AgentRunOwnerContext,
} from "./agent-run-context.js";
import { getConfiguredAppBasePath } from "./app-base-path.js";
import { captureError } from "./capture-error.js";
import {
  getAllowedCorsOrigin as resolveAllowedCorsOrigin,
  readCorsAllowedOrigins,
} from "./cors-origins.js";
import {
  FULL_APP_EMBED_SCOPE,
  hasEmbedSessionRequestMarker,
  hasFullAppEmbedSession,
  presentsFullAppEmbedToken,
  hasPresentedEmbedSessionCredential,
  isExpiredMcpDirectoryWidgetSessionRequest,
  resolveEmbedSessionFromRequest,
  resolvedEmbedCapabilityScope,
  type ResolvedEmbedSession,
} from "./embed-session.js";
import { readBodyWithSizeLimit } from "./h3-helpers.js";
import {
  getHttpRequestTelemetryId,
  registerHttpRequestTelemetryActionRoute,
  setHttpRequestTelemetryActionName,
} from "./http-response-telemetry.js";
import { consumeOneTimeJti } from "./identity-sso-store.js";
import { privateActionScopeMatches } from "./private-action-scope.js";
import {
  getForwardedRequestOrigin,
  hasSameOriginBrowserEvidence,
} from "./request-origin.js";
import { hasUiActionCapability } from "./ui-action-capability.js";
import {
  allowsVisualEditCapabilityResource,
  isVisualEditCapability,
  isVisualEditCapabilityAction,
} from "./visual-edit-capability.js";

declare const __AGENT_NATIVE_BUILD_ID__: string | undefined;
declare const __AGENT_NATIVE_CLIENT_COMPATIBILITY_VERSION__: string | undefined;

function requiredClientCompatibilityVersion(appVersion?: string): string {
  const configuredAppVersion = appVersion?.trim();
  if (configuredAppVersion) return configuredAppVersion;
  const configured =
    typeof __AGENT_NATIVE_CLIENT_COMPATIBILITY_VERSION__ === "string"
      ? __AGENT_NATIVE_CLIENT_COMPATIBILITY_VERSION__
      : process.env.AGENT_NATIVE_CLIENT_COMPATIBILITY_VERSION;
  return configured?.trim() ?? "";
}

function currentBuildId(): string {
  const configured =
    typeof __AGENT_NATIVE_BUILD_ID__ === "string"
      ? __AGENT_NATIVE_BUILD_ID__
      : process.env.AGENT_NATIVE_BUILD_ID;
  return configured?.trim() || "unknown";
}

import { getBrowserCookieSession, registerAuthPublicPaths } from "./auth.js";
import { getH3App } from "./framework-request-handler.js";
import { ensureActionEntryLoaded } from "./lazy-actions.js";
import { isLocalDevLoopbackRequest } from "./local-dev-identity.js";
import { isDirectLoopbackRequest } from "./loopback.js";
import {
  getVerifiedMcpCredentialFromEvent,
  getVerifiedServiceIdentityFromEvent,
  getRequestIdentityAuthenticatedAtMs,
  getRequestIdentitySessionToken,
  hasExplicitPersonalOrgScope,
  markExplicitPersonalOrgScope,
  runWithRequestContext,
} from "./request-context.js";

const ROUTE_PREFIX = ACTION_ROUTE_PREFIX;
const WEBMCP_ACTION_ROUTE_PREFIX = "/_agent-native/webmcp/actions";
const MAX_MCP_DIRECTORY_WIDGET_SCHEMA_ARGUMENT_BYTES = 32 * 1024;
const MAX_MCP_DIRECTORY_WIDGET_WRITE_SCHEMA_ARGUMENT_BYTES = 1024 * 1024;
const FRONTEND_MUTATION_METHODS = new Set(["POST", "PUT", "DELETE"]);
const EMBED_ACTION_QUERY_PARAMS = new Set([
  EMBED_TARGET_QUERY_PARAM,
  EMBED_TOKEN_QUERY_PARAM,
]);

async function resolveFeatureFlagA2ACaller(event: any, actionName: string) {
  const required =
    actionName === "list-feature-flags"
      ? "flags:read"
      : actionName === "set-feature-flag"
        ? "flags:write"
        : null;
  if (!required) return null;
  const authorization = getHeader(event, "authorization");
  if (!authorization?.startsWith("Bearer ")) return null;
  const token = authorization.slice(7);
  if (!declaresFeatureFlagDelegation(token)) return null;
  const claims = await verifyA2ATokenWithClaims(token, event);
  if (!claims || !claims.scope.includes(required))
    throw new Error("Invalid feature flag delegation");
  const orgId = claims.orgId?.trim() || null;
  if (!orgId && !isFeatureFlagAdminEmail(claims.email))
    throw new Error("Invalid feature flag delegation");
  if (
    actionName === "set-feature-flag" &&
    (await consumeOneTimeJti(claims.jti))
  ) {
    throw new Error("Invalid feature flag delegation");
  }
  return {
    owner: claims.email,
    orgId,
    anonymous: false,
    identityAssurance: claims.identityAssurance,
    delegationJti: claims.jti,
    delegationIssuer: claims.issuer,
  } as ActionRouteResolvedCaller;
}

export function parseActionSearchParams(
  searchParams: URLSearchParams,
): Record<string, any> {
  const params: Record<string, any> = {};
  for (const [rawKey, value] of searchParams.entries()) {
    if (EMBED_ACTION_QUERY_PARAMS.has(actionParamKey(rawKey))) continue;
    appendActionParam(params, rawKey, value);
  }
  return params;
}

function parseActionQueryObject(
  query: Record<string, unknown>,
): Record<string, any> {
  const params: Record<string, any> = {};
  for (const [rawKey, rawValue] of Object.entries(query)) {
    if (EMBED_ACTION_QUERY_PARAMS.has(actionParamKey(rawKey))) continue;
    const values = Array.isArray(rawValue) ? rawValue : [rawValue];
    for (const value of values) {
      if (value != null) appendActionParam(params, rawKey, String(value));
    }
  }
  return params;
}

function appendActionParam(
  params: Record<string, any>,
  rawKey: string,
  value: any,
) {
  const key = actionParamKey(rawKey);
  const isArrayKey = key !== rawKey;
  const current = params[key];
  if (current === undefined) {
    params[key] = isArrayKey ? [value] : value;
  } else if (Array.isArray(current)) {
    current.push(value);
  } else {
    params[key] = [current, value];
  }
}

function actionParamKey(rawKey: string): string {
  return rawKey.endsWith("[]") ? rawKey.slice(0, -2) : rawKey;
}

function readTimezoneHeader(event: any): string | undefined {
  try {
    const raw = getHeader(event, "x-user-timezone");
    if (!raw || typeof raw !== "string") return undefined;
    const trimmed = raw.trim();
    return trimmed.length > 0 && trimmed.length < 64 ? trimmed : undefined;
  } catch {
    return undefined;
  }
}

function isFrontendActionRequest(event: any): boolean {
  try {
    return getHeader(event, "x-agent-native-frontend") === "1";
  } catch {
    return false;
  }
}

function isAppPageRequest(
  event: H3Event,
  caller: ActionCaller,
  userEmail: string | undefined,
  embedded: boolean,
): boolean {
  return (
    caller === "frontend" &&
    !!userEmail &&
    !embedded &&
    !getHeader(event, "authorization") &&
    hasSameOriginBrowserEvidence(event)
  );
}

/**
 * The frontend header is only the client's claim. A request proves it came
 * from this app's signed-in UI with a browser-cookie identity, a same-origin
 * request, and the short-lived UI capability minted for the same user.
 */
async function isProvenUiRequest(
  event: any,
  caller: ActionCaller,
  userEmail: string | undefined,
  embedded: boolean,
  embedSession: ResolvedEmbedSession | null,
): Promise<boolean> {
  // Bridge requests share the host's browser credentials, even in a panel.
  if (
    getHeader(event, "x-agent-native-tool-bridge") === "1" ||
    getHeader(event, "x-agent-native-extension-bridge") === "1"
  )
    return false;
  // A full-app panel's own requests: the host's agent can navigate the panel
  // but cannot send them, so they carry the owner's UI authority.
  if (embedSession && embedSession.scope === FULL_APP_EMBED_SCOPE) {
    return (
      caller === "frontend" &&
      !!userEmail &&
      embedSession.email.trim().toLowerCase() ===
        userEmail.trim().toLowerCase() &&
      (presentsFullAppEmbedToken(event, embedSession) ||
        (hasSameOriginBrowserEvidence(event) &&
          hasUiActionCapability(event, userEmail)))
    );
  }
  if (
    caller !== "frontend" ||
    !userEmail ||
    embedded ||
    getHeader(event, "authorization") ||
    !hasSameOriginBrowserEvidence(event) ||
    !hasUiActionCapability(event, userEmail)
  ) {
    return false;
  }
  const session = await getBrowserCookieSession(event);
  return session?.email.trim().toLowerCase() === userEmail.trim().toLowerCase();
}

type CorsOrigin = {
  origin: string;
  credentials: boolean;
};

function getAllowedCorsOrigin(origin: string | undefined): CorsOrigin | null {
  const allowedOrigin = resolveAllowedCorsOrigin(origin, {
    allowedOrigins: readCorsAllowedOrigins(),
    // Let the cors-origins default apply (dev-only). Omitting this option
    // keeps production from trusting arbitrary localhost callers.
  });
  if (allowedOrigin) {
    return {
      origin: allowedOrigin,
      credentials: shouldAllowMcpEmbedCredentials(allowedOrigin),
    };
  }
  if (origin && isMcpEmbedCorsOrigin(origin)) {
    return {
      origin,
      credentials: shouldAllowMcpEmbedCredentials(origin),
    };
  }
  return null;
}

function handleOptionsRequest(event: any): string {
  const origin = getHeader(event, "origin");
  const cors = getAllowedCorsOrigin(
    typeof origin === "string" ? origin : undefined,
  );

  if (origin && !cors) {
    setResponseStatus(event, 403);
    return "";
  }

  if (cors) {
    setResponseHeader(event, "Access-Control-Allow-Origin", cors.origin);
    setResponseHeader(event, "Vary", "Origin");
    if (cors.credentials) {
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
        cors.credentials
          ? `Content-Type,Authorization,X-Requested-With,X-Request-Source,X-Content-Save-Origin,X-Agent-Native-Browser-Tab,X-Agent-Native-CSRF,X-User-Timezone,X-User-Locale,X-Agent-Native-Session-Id,X-Agent-Native-Client-Platform,X-Agent-Native-Tool-Bridge,X-Agent-Native-Tool-Id,X-Agent-Native-Frontend,X-Agent-Native-Interactive,X-Agent-Native-Client-Compatibility,X-Agent-Native-Build-Id,${EMBED_TARGET_HEADER}`
          : `${MCP_EMBED_CORS_ALLOW_HEADERS},X-Agent-Native-Tool-Bridge,X-Agent-Native-Tool-Id,X-Agent-Native-Frontend,X-Agent-Native-Interactive,X-Agent-Native-Client-Compatibility,X-Agent-Native-Build-Id`,
      ),
    );
  }

  setResponseStatus(event, 204);
  return "";
}

export type ActionRouteResolvedCaller = AgentRunOwnerContext & {
  /**
   * Org to scope the request to, verified from the same credential as the
   * caller identity (e.g. the A2A token's org claim). When omitted, the org
   * is derived from the verified owner email via the framework's owner→org
   * membership lookup. An explicit `null` means the verified caller has no
   * org and must not fall back to another membership. The ambient session/org
   * state on the request is never consulted for adapter-resolved callers: a
   * request can carry both a valid A2A bearer and an unrelated browser cookie,
   * and the cookie user's org must not leak into the token caller's request
   * context.
   */
  orgId?: string | null;
  identityAssurance?: "user" | "org-member";
  delegationJti?: string;
  delegationIssuer?: string;
};

export interface ActionRouteAuthAdapter {
  /**
   * Resolve a caller from the raw event before the cookie/bearer chain.
   *
   * - Return the resolved caller to run the action scoped to that identity.
   *   Org scoping comes exclusively from the caller: the returned `orgId` if
   *   set, otherwise the owner-email membership lookup — never from the
   *   request's session cookie or org context.
   * - Return `null` when the credential isn't yours to judge — the request
   *   defers to `getOwnerFromEvent` / `getSession`.
   * - THROW to hard-reject: the credential is present but invalid (e.g. an
   *   expired or forged A2A bearer). The action route responds 401 and does
   *   NOT fall through to the cookie/session chain, so a valid same-origin
   *   session cookie can't be used to execute the request as the logged-in
   *   user. Do not throw merely to signal "not mine" — return `null` for that.
   */
  resolveCaller?: (
    event: any,
  ) =>
    | ActionRouteResolvedCaller
    | null
    | Promise<ActionRouteResolvedCaller | null>;
}

export interface MountActionRoutesOptions {
  clientCompatibilityVersion?: string;
  mcpDirectoryWidgetReadActionArguments?: Record<string, readonly string[]>;
  mcpDirectoryWidgetReadActionSchemaArguments?: Record<
    string,
    readonly string[]
  >;
  mcpDirectoryWidgetReadOnlyActions?: readonly string[];
  mcpDirectoryWidgetReadPublicActions?: readonly string[];
  mcpDirectoryWidgetWriteActionArguments?: Record<string, readonly string[]>;
  mcpDirectoryWidgetWriteActionSchemaArguments?: Record<
    string,
    readonly string[]
  >;
  mcpDirectoryWidgetAppId?: string;
  mcpDirectoryWidgetResourceUri?: string;
  getOwnerContextFromEvent?: (
    event: any,
  ) => AgentRunOwnerContext | Promise<AgentRunOwnerContext>;
  getOwnerFromEvent?: (event: any) => string | Promise<string>;
  getAuthUserIdFromEvent?: (
    event: any,
  ) => string | undefined | Promise<string | undefined>;
  appId?: string;
  getUserNameFromEvent?: (
    event: any,
  ) => string | undefined | Promise<string | undefined>;
  resolveOrgId?: (event: any) => string | null | Promise<string | null>;
  actionRouteAuth?: ActionRouteAuthAdapter;
}

export interface WebMcpManifestOptions {
  name: string;
  description: string;
  title?: string;
  instructions?: string;
  keyToolNames?: readonly string[];
  version?: string;
  websiteUrl?: string;
  icons?: Array<{
    src: string;
    mimeType?: string;
    sizes?: string[];
    theme?: "light" | "dark";
  }>;
}

export interface MountWebMcpActionRoutesOptions extends MountActionRoutesOptions {
  manifest?: WebMcpManifestOptions;
  getOwnerContextFromEvent?: (
    event: any,
  ) => AgentRunOwnerContext | Promise<AgentRunOwnerContext>;
}

interface MountActionRoutesInternalOptions extends MountActionRoutesOptions {
  routePrefix?: string;
  includeAgentOnly?: boolean;
  forcePost?: boolean;
  caller?: "webmcp";
  allowDelegatedCaller?: boolean;
  getOwnerContextFromEvent?: MountWebMcpActionRoutesOptions["getOwnerContextFromEvent"];
}

function normalizeOrgId(value: string | null | undefined): string | undefined {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : undefined;
}

function isFirstBootMissingOrgTableError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return /relation\s+["'`]?org_members["'`]?\s+does not exist/i.test(
    error.message,
  );
}

async function storedActiveOrgId(email: string): Promise<string | undefined> {
  try {
    return normalizeOrgId(await resolveOrgIdForEmail(email));
  } catch (error) {
    if (
      isTransientDatabaseError(error, { source: "database" }) ||
      !isFirstBootMissingOrgTableError(error)
    ) {
      throw error;
    }
    return undefined;
  }
}

const NO_LLM_PROVIDER_RE = /\bno (?:llm |ai |model )?provider\b/i;
const ABSENT_CREDENTIAL_RE =
  /\b(?:missing|not set|not configured|not connected)\b/i;
const LLM_CREDENTIAL_TERM_RE =
  /\b(?:llm|model provider|ai engine)\b.*\b(?:api[\s_-]*key|credentials?|provider key)\b|\b(?:api[\s_-]*key|credentials?|provider key)\b.*\b(?:llm|model provider|ai engine)\b/i;

/**
 * Whether a thrown error means "the user has not connected an LLM provider".
 * An error the thrower made user-facing (`fail()`, a stop, the `expected`
 * marker) keeps its own message and status. Any other typed code counts only
 * when it is `missing_credentials`, so a credential store outage stays loud. A
 * code-less error counts only when it names an LLM credential and says it is
 * absent: the agent engine's broader `isLlmCredentialError` also matches "LLM
 * response missing required field", a real bug that must stay a captured 500.
 */
function isPgInvalidNulByteError(error: unknown): boolean {
  if (
    isActionContractError(error) ||
    isAgentActionStopError(error) ||
    isMarkedExpectedError(error)
  ) {
    return false;
  }
  const codes = [
    (error as { code?: unknown } | null | undefined)?.code,
    (error as { cause?: { code?: unknown } } | null | undefined)?.cause?.code,
  ];
  return codes.some((code) => code === "22021" || code === "22P05");
}

function isLlmProviderMissingError(error: unknown): boolean {
  if (
    isActionContractError(error) ||
    isAgentActionStopError(error) ||
    isMarkedExpectedError(error)
  ) {
    return false;
  }
  const code = (error as { errorCode?: unknown } | null | undefined)?.errorCode;
  if (typeof code === "string") {
    return code === LLM_MISSING_CREDENTIALS_ERROR_CODE;
  }
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  if (NO_LLM_PROVIDER_RE.test(message)) return true;
  const namesCredential =
    [...LLM_CREDENTIAL_KEYS].some((key) => message.includes(key)) ||
    LLM_CREDENTIAL_TERM_RE.test(message);
  return namesCredential && ABSENT_CREDENTIAL_RE.test(message);
}

/** Credential errors whose message tells the person which key to re-save. */
function isCredentialKeyError(error: unknown): boolean {
  return (
    error instanceof CredentialUnavailableError ||
    (error as { errorCode?: unknown } | null | undefined)?.errorCode ===
      APP_SECRET_KEY_MISMATCH_ERROR_CODE
  );
}

/** Opt-in marker for domain errors that are an expected user state. */
function isMarkedExpectedError(error: unknown): boolean {
  const marked = error as
    | { expected?: unknown; errorCode?: unknown }
    | null
    | undefined;
  return marked?.expected === true && typeof marked.errorCode === "string";
}

function isAuthResolutionFailure(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const maybeStatus = error as {
    status?: unknown;
    statusCode?: unknown;
    statusMessage?: unknown;
  };
  const status =
    typeof maybeStatus.statusCode === "number"
      ? maybeStatus.statusCode
      : typeof maybeStatus.status === "number"
        ? maybeStatus.status
        : undefined;
  if (status === 401 || status === 403) return true;
  return (
    typeof maybeStatus.statusMessage === "string" &&
    /unauthenticated|forbidden/i.test(maybeStatus.statusMessage)
  );
}

function isPublicWebMcpAction(entry: ActionEntry): boolean {
  const publicAgent = entry.publicAgent;
  return (
    entry.requiresAuth === false &&
    entry.readOnly === true &&
    publicAgent?.expose === true &&
    publicAgent.readOnly === true &&
    publicAgent.requiresAuth !== true &&
    publicAgent.isConsequential !== true
  );
}

function allowsWebMcpCapability(
  name: string,
  entry: ActionEntry,
  authCapability: string | undefined,
): boolean {
  if (isVisualEditCapability(authCapability)) {
    if (!isVisualEditCapabilityAction(name)) return false;
    if (name === "get-design") return true;
  }
  if (!authCapability || !Array.isArray(entry.capabilityScopes)) return false;
  return entry.capabilityScopes.some(
    (scope) =>
      typeof scope === "string" &&
      scope.length > 0 &&
      authCapability.startsWith(`capability:${scope}:`),
  );
}

function allowsMcpDirectoryWidgetReadManifestAction(
  name: string,
  entry: ActionEntry,
  session: ResolvedEmbedSession,
  options: MountWebMcpActionRoutesOptions | undefined,
): boolean {
  const allowedArgumentNames =
    options?.mcpDirectoryWidgetReadActionArguments?.[name];
  return (
    entry.http !== false &&
    entry.http?.method === "GET" &&
    (entry.readOnly === true ||
      options?.mcpDirectoryWidgetReadOnlyActions?.includes(name) === true) &&
    (entry.requiresAuth !== false ||
      options?.mcpDirectoryWidgetReadPublicActions?.includes(name) === true) &&
    allowedArgumentNames !== undefined &&
    allowsMcpDirectoryWidgetReadAction(resolvedEmbedCapabilityScope(session), {
      actionName: name,
      appId: options?.mcpDirectoryWidgetAppId ?? options?.appId,
      resourceUri: options?.mcpDirectoryWidgetResourceUri,
      userEmail: session.email,
      ...(session.orgId !== undefined ? { orgId: session.orgId } : {}),
      allowedArgumentNames,
      requireArgumentMatch: false,
    })
  );
}

async function resolveRequestEmbedSession(
  event: any,
  options?: {
    ignoreUnresolvedCookie?: boolean;
    preferBrowserSession?: boolean;
  },
): Promise<ResolvedEmbedSession | null> {
  const session = await resolveEmbedSessionFromRequest(event);
  // The bridge marks its requests; a site-wide cookie also reaches full-app tabs.
  if (
    options?.preferBrowserSession &&
    !hasEmbedSessionRequestMarker(event) &&
    resolvedEmbedCapabilityScope(session) &&
    (await getBrowserCookieSession(event))?.email
  ) {
    return null;
  }
  if (
    !session &&
    (options?.ignoreUnresolvedCookie
      ? hasEmbedSessionRequestMarker(event)
      : hasPresentedEmbedSessionCredential(event))
  ) {
    if (await isExpiredMcpDirectoryWidgetSessionRequest(event)) {
      setResponseHeader(
        event,
        MCP_DIRECTORY_WIDGET_SESSION_EXPIRED_HEADER,
        "1",
      );
    }
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  }
  return session;
}

/**
 * Widget-scoped action routes are auth-public, so the global guard never runs
 * the workspace app access check for them; the handler runs it for the
 * session-authenticated callers it resolves itself.
 */
async function denyWithoutWorkspaceAppAccess(
  event: any,
  name: string,
  ownerContext: AgentRunOwnerContext,
  resolvedCaller: ActionRouteResolvedCaller | null,
  resolveOrgId: MountActionRoutesInternalOptions["resolveOrgId"],
): Promise<{
  status: 403 | 500 | 503;
  body: { error: string } & Record<string, unknown>;
} | null> {
  const workspaceOrgId = resolvedCaller
    ? resolvedCaller.orgId === null
      ? undefined
      : (normalizeOrgId(resolvedCaller.orgId) ??
        (resolvedCaller.owner && !resolvedCaller.anonymous
          ? await storedActiveOrgId(resolvedCaller.owner)
          : undefined))
    : await resolveAgentRunOrgId({ event, ownerContext, resolveOrgId });
  const checkWorkspaceAccess = () =>
    checkWorkspaceAppAccessForRequest({
      path: `/_agent-native/actions/${name}`,
      method: getMethod(event),
      email: ownerContext.owner,
      orgId: workspaceOrgId,
    });
  const workspaceAppAccess =
    resolvedCaller?.identityAssurance === "org-member"
      ? await runWithRequestContext(
          {
            userEmail: ownerContext.owner,
            ...(workspaceOrgId ? { orgId: workspaceOrgId } : {}),
            a2aIdentityAssurance: "org-member",
            requestOrigin: getForwardedRequestOrigin(event),
          },
          checkWorkspaceAccess,
        )
      : await checkWorkspaceAccess();
  if (isWorkspaceAppAccessUnavailable(workspaceAppAccess)) {
    return {
      status: workspaceAppAccessFailure(workspaceAppAccess.reason).statusCode,
      body: workspaceAppAccessUnavailableBody(workspaceAppAccess),
    };
  }
  if (workspaceAppAccess === false) {
    return {
      status: 403,
      body: { error: "You do not have access to this workspace app." },
    };
  }
  return null;
}

function mountActionRoutesInternal(
  nitroApp: any,
  actions: Record<string, ActionEntry>,
  options?: MountActionRoutesInternalOptions,
) {
  const mounted: string[] = [];
  const app = getH3App(nitroApp);
  // One layer for every action (see registerMiddlewareGroup): a separate
  // layer per action makes unmatched requests recurse through all of them.
  const routeEntries: Array<{
    path: string;
    handler: ReturnType<typeof defineEventHandler>;
  }> = [];

  if (!options?.caller && !options?.forcePost && !options?.routePrefix) {
    bindActionBatch({ fetch: (request) => nitroApp.fetch(request), actions });
  }

  for (const [name, entry] of Object.entries(actions)) {
    if (entry.http === false && !options?.includeAgentOnly) continue;

    const http = entry.http || undefined;
    const method = options?.forcePost ? "POST" : (http?.method ?? "POST");
    const path = options?.forcePost ? name : (http?.path ?? name);
    const routePrefix = options?.routePrefix ?? ROUTE_PREFIX;
    const routePath = `${routePrefix}/${path}`;
    const routeTemplate =
      !options?.forcePost && http?.path ? routePath : `${routePrefix}/:action`;
    registerHttpRequestTelemetryActionRoute(
      routePath,
      name,
      routeTemplate,
      nitroApp,
    );

    if (
      (entry.requiresAuth === false && !options?.caller) ||
      (Array.isArray(entry.capabilityScopes) &&
        entry.capabilityScopes.length) ||
      (!options?.caller &&
        (options?.mcpDirectoryWidgetReadActionArguments?.[name] !== undefined ||
          options?.mcpDirectoryWidgetWriteActionArguments?.[name] !==
            undefined))
    ) {
      registerAuthPublicPaths([routePath], app);
    }

    if (
      !options?.caller &&
      (name === "list-feature-flags" || name === "set-feature-flag")
    ) {
      registerAuthPublicPaths([routePath], app);
    }

    routeEntries.push({
      path: routePath,
      handler: defineEventHandler(async (event) => {
        const requestAuthenticationStartedAtMs = Date.now();
        setHttpRequestTelemetryActionName(event, name, routeTemplate);
        const reqMethod = getMethod(event);
        const effectiveMethod =
          reqMethod === "HEAD" && method === "GET" ? "GET" : reqMethod;

        if (reqMethod === "OPTIONS") {
          return handleOptionsRequest(event);
        }

        setResponseHeader(event, "Cache-Control", "no-store");
        // The browser decides what to persist from this header, not from
        // Cache-Control, which is `no-store` on every action response.
        if (effectiveMethod === "GET" && entry.persistInBrowser !== false) {
          setResponseHeader(
            event,
            ACTION_BROWSER_PERSIST_HEADER,
            ACTION_BROWSER_PERSIST_ALLOW,
          );
        }
        setResponseHeader(
          event,
          "Access-Control-Expose-Headers",
          `X-Agent-Native-Client-Mismatch,X-Agent-Native-Build-Id,X-Agent-Native-Client-Compatibility,X-Agent-Native-Request-Id,X-Agent-Native-Action-Message,Retry-After,${ACTION_BROWSER_PERSIST_HEADER},${ACTION_CHANGE_MARKER_HEADER},${MCP_DIRECTORY_WIDGET_SESSION_EXPIRED_HEADER}`,
        );

        const isFrontendMutation =
          isFrontendActionRequest(event) &&
          FRONTEND_MUTATION_METHODS.has(method) &&
          FRONTEND_MUTATION_METHODS.has(effectiveMethod);
        if (effectiveMethod !== method && !isFrontendMutation) {
          setResponseStatus(event, 405);
          return {
            error: `Method not allowed. Use ${method}.`,
            ...(actionAlwaysReadOnly(entry) ? { readOnly: true } : {}),
          };
        }

        const requiredCompatibility = requiredClientCompatibilityVersion(
          options?.clientCompatibilityVersion,
        );
        if (isFrontendActionRequest(event) && requiredCompatibility) {
          const receivedCompatibility = getHeader(
            event,
            "x-agent-native-client-compatibility",
          );
          if (receivedCompatibility !== requiredCompatibility) {
            const serverBuildId = currentBuildId();
            setResponseStatus(event, 409);
            setResponseHeader(event, "X-Agent-Native-Client-Mismatch", "1");
            setResponseHeader(event, "X-Agent-Native-Build-Id", serverBuildId);
            setResponseHeader(
              event,
              "X-Agent-Native-Client-Compatibility",
              requiredCompatibility,
            );
            return {
              error: "This browser tab must reload before it can use this app.",
              code: "client_build_mismatch",
              serverBuildId,
              requiredCompatibility,
            };
          }
        }

        const fromToolBridge =
          getHeader(event, "x-agent-native-tool-bridge") === "1";
        if (fromToolBridge && entry.toolCallable === false) {
          setResponseStatus(event, 403);
          return {
            error: `Action '${name}' is not callable from tools.`,
          };
        }

        let userEmail: string | undefined;
        let userName: string | undefined;
        let authUserId: string | undefined;
        const embedSession = await resolveRequestEmbedSession(event, {
          ignoreUnresolvedCookie: true,
          preferBrowserSession: true,
        });
        const presentedCapability = resolvedEmbedCapabilityScope(embedSession);
        const usesIndependentVisualEditAccount =
          presentedCapability?.startsWith("capability:visual-edit:") &&
          !allowsWebMcpCapability(name, entry, presentedCapability);
        const authCapability = usesIndependentVisualEditAccount
          ? undefined
          : presentedCapability;
        const embedded =
          Boolean(embedSession) || hasEmbedSessionRequestMarker(event);
        const directoryWidgetWriteCapability =
          isMcpDirectoryWidgetWriteCapabilityScope(authCapability);
        const directoryWidgetCapability =
          isMcpDirectoryWidgetCapabilityScope(authCapability);
        const directoryWidgetWriteGrant =
          directoryWidgetWriteCapability && embedSession
            ? getMcpDirectoryWidgetWriteCapabilityGrant(authCapability, {
                appId: options?.mcpDirectoryWidgetAppId ?? options?.appId ?? "",
                resourceUri: options?.mcpDirectoryWidgetResourceUri ?? "",
                userEmail: embedSession.email,
                orgId: embedSession.orgId,
              })
            : undefined;
        const directoryWidgetResourceIds =
          directoryWidgetWriteGrant?.resourceIds ??
          (directoryWidgetCapability && embedSession
            ? getMcpDirectoryWidgetReadCapabilityResourceIds(authCapability, {
                appId: options?.mcpDirectoryWidgetAppId ?? options?.appId ?? "",
                resourceUri: options?.mcpDirectoryWidgetResourceUri ?? "",
              })
            : undefined);
        const directoryWidgetReadRequest =
          isFrontendActionRequest(event) ||
          (options?.caller === "webmcp" &&
            options.routePrefix === WEBMCP_ACTION_ROUTE_PREFIX);
        const directoryWidgetReadAllowed =
          directoryWidgetCapability &&
          embedSession !== null &&
          directoryWidgetReadRequest &&
          entry.http !== false &&
          entry.http?.method === "GET" &&
          (entry.readOnly === true ||
            options?.mcpDirectoryWidgetReadOnlyActions?.includes(name) ===
              true) &&
          (entry.requiresAuth !== false ||
            options?.mcpDirectoryWidgetReadPublicActions?.includes(name) ===
              true) &&
          options?.mcpDirectoryWidgetReadActionArguments?.[name] !==
            undefined &&
          allowsMcpDirectoryWidgetReadAction(authCapability, {
            actionName: name,
            appId: options.mcpDirectoryWidgetAppId ?? options.appId,
            resourceUri: options.mcpDirectoryWidgetResourceUri,
            userEmail: embedSession?.email,
            orgId: embedSession?.orgId,
            allowedArgumentNames:
              options.mcpDirectoryWidgetReadActionArguments[name],
            requireArgumentMatch: false,
          });
        const directoryWidgetWriteAllowed =
          directoryWidgetWriteCapability &&
          embedSession !== null &&
          isFrontendActionRequest(event) &&
          entry.http !== false &&
          entry.http?.method !== "GET" &&
          entry.readOnly !== true &&
          entry.requiresAuth !== false &&
          options?.mcpDirectoryWidgetWriteActionArguments?.[name] !== undefined;
        let directoryWidgetWriteResourceIds: Record<string, string> | undefined;
        const directoryWidgetReadRoute =
          options?.mcpDirectoryWidgetReadActionArguments?.[name] !==
            undefined &&
          options?.mcpDirectoryWidgetReadPublicActions?.includes(name) !== true;
        const directoryWidgetWriteRoute =
          options?.mcpDirectoryWidgetWriteActionArguments?.[name] !== undefined;
        if (
          directoryWidgetCapability &&
          !directoryWidgetReadAllowed &&
          !directoryWidgetWriteAllowed
        ) {
          setResponseStatus(event, 403);
          return {
            error:
              "This widget capability only permits its scoped data routes.",
          };
        }
        if (
          (directoryWidgetReadAllowed || directoryWidgetWriteAllowed) &&
          embedSession
        ) {
          userEmail = embedSession.email;
          if (embedSession.orgId == null) markExplicitPersonalOrgScope(event);
        }
        // An app-supplied auth adapter runs first: it can accept caller
        // identities the framework's getSession chain doesn't understand (e.g.
        // an A2A JWT). A resolved caller is seeded onto the event context so any
        // downstream resolveAgentRunOwnerContext (nested agent runs) sees the
        // same identity. The adapter is only consulted for the action route, so
        // it can't affect other surfaces.
        //
        // Contract: `resolveCaller` returning `null` means "this credential
        // isn't mine — defer to the cookie/session chain below". THROWING means
        // "the credential is mine but invalid" (e.g. an expired/forged A2A
        // bearer) and is a hard rejection: we surface a 401 instead of falling
        // through, so a live same-origin session cookie can't silently execute
        // the request as the logged-in user.
        let resolvedCaller: ActionRouteResolvedCaller | null = null;
        let ownerContextResolved = false;
        let directoryWidgetReadAuthenticatedFallback = false;
        const capabilityAllowed =
          (options?.caller === "webmcp" || isFrontendActionRequest(event)) &&
          (allowsWebMcpCapability(name, entry, authCapability) ||
            directoryWidgetReadAllowed ||
            directoryWidgetWriteAllowed);
        if (
          options?.allowDelegatedCaller !== false &&
          !directoryWidgetReadAllowed &&
          !directoryWidgetWriteAllowed
        ) {
          let caller: ActionRouteResolvedCaller | null;
          try {
            caller = options?.actionRouteAuth?.resolveCaller
              ? await options.actionRouteAuth.resolveCaller(event)
              : null;
            if (!caller)
              caller = await resolveFeatureFlagA2ACaller(event, name);
          } catch (error) {
            if (isA2AIdentityVerificationUnavailableError(error)) {
              throw createError({
                statusCode: 503,
                statusMessage: "Identity verification temporarily unavailable",
              });
            }
            throw createError({
              statusCode: 401,
              statusMessage: "Unauthorized",
            });
          }
          if (caller) {
            if (caller.orgId === null) markExplicitPersonalOrgScope(event);
            seedAgentRunOwnerContext(event, {
              owner: caller.owner,
              anonymous: caller.anonymous,
              name: caller.name,
            });
            userEmail = caller.owner;
            userName = caller.name;
            resolvedCaller = caller;
          }
        }
        if (directoryWidgetReadRoute && !directoryWidgetReadAllowed) {
          if (resolvedCaller?.anonymous) {
            setResponseStatus(event, 401);
            return { error: "Unauthorized" };
          }
          if (!resolvedCaller) {
            if (!options?.getOwnerContextFromEvent) {
              setResponseStatus(event, 401);
              return { error: "Unauthorized" };
            }
            try {
              const ownerContext =
                await options.getOwnerContextFromEvent(event);
              if (ownerContext.anonymous) {
                setResponseStatus(event, 401);
                return { error: "Unauthorized" };
              }
              userEmail = ownerContext.owner;
              userName = ownerContext.name;
              authUserId = ownerContext.authUserId;
              ownerContextResolved = true;
              directoryWidgetReadAuthenticatedFallback = true;
              const denied = await denyWithoutWorkspaceAppAccess(
                event,
                name,
                ownerContext,
                null,
                options?.resolveOrgId,
              );
              if (denied) {
                setResponseStatus(event, denied.status);
                return denied.body;
              }
            } catch (error) {
              if (!isAuthResolutionFailure(error)) throw error;
              setResponseStatus(event, 401);
              return { error: "Unauthorized" };
            }
          } else {
            const denied = await denyWithoutWorkspaceAppAccess(
              event,
              name,
              resolvedCaller,
              resolvedCaller,
              options?.resolveOrgId,
            );
            if (denied) {
              setResponseStatus(event, denied.status);
              return denied.body;
            }
          }
        }
        if (directoryWidgetWriteRoute && !directoryWidgetWriteAllowed) {
          let ownerContext: AgentRunOwnerContext;
          if (resolvedCaller) {
            if (resolvedCaller.anonymous) {
              setResponseStatus(event, 401);
              return { error: "Unauthorized" };
            }
            ownerContext = resolvedCaller;
          } else {
            if (!options?.getOwnerContextFromEvent) {
              setResponseStatus(event, 401);
              return { error: "Unauthorized" };
            }
            try {
              ownerContext = await options.getOwnerContextFromEvent(event);
            } catch (error) {
              if (!isAuthResolutionFailure(error)) throw error;
              setResponseStatus(event, 401);
              return { error: "Unauthorized" };
            }
            if (ownerContext.anonymous) {
              setResponseStatus(event, 401);
              return { error: "Unauthorized" };
            }
            userEmail = ownerContext.owner;
            userName = ownerContext.name;
            authUserId = ownerContext.authUserId;
            ownerContextResolved = true;
          }

          const denied = await denyWithoutWorkspaceAppAccess(
            event,
            name,
            ownerContext,
            resolvedCaller,
            options?.resolveOrgId,
          );
          if (denied) {
            setResponseStatus(event, denied.status);
            return denied.body;
          }
        }
        if (
          !resolvedCaller &&
          !ownerContextResolved &&
          !directoryWidgetReadAllowed &&
          !directoryWidgetWriteAllowed &&
          options?.caller === "webmcp" &&
          options?.getOwnerContextFromEvent
        ) {
          ownerContextResolved = true;
          try {
            const ownerContext = await options.getOwnerContextFromEvent(event);
            if (
              ownerContext.anonymous &&
              !isPublicWebMcpAction(entry) &&
              !capabilityAllowed
            ) {
              throw createError({
                statusCode: 401,
                statusMessage: "Unauthorized",
              });
            }
            if (!ownerContext.anonymous) {
              userEmail = ownerContext.owner;
              userName = ownerContext.name;
              authUserId = ownerContext.authUserId;
            }
          } catch (error) {
            if (
              isAuthResolutionFailure(error) &&
              (capabilityAllowed ||
                (entry.requiresAuth === false && isPublicWebMcpAction(entry)))
            ) {
              userEmail = undefined;
              userName = undefined;
            } else {
              throw error;
            }
          }
        }
        if (
          !resolvedCaller &&
          !ownerContextResolved &&
          !directoryWidgetReadAllowed &&
          !directoryWidgetWriteAllowed &&
          options?.getOwnerFromEvent
        ) {
          try {
            userEmail = await options.getOwnerFromEvent(event);
            userName = options?.getUserNameFromEvent
              ? await options.getUserNameFromEvent(event)
              : undefined;
          } catch (error) {
            if (
              isAuthResolutionFailure(error) &&
              (capabilityAllowed ||
                (entry.requiresAuth === false &&
                  (options?.caller !== "webmcp" ||
                    isPublicWebMcpAction(entry))))
            ) {
              userEmail = undefined;
              userName = undefined;
            } else {
              throw error;
            }
          }
        }
        // An embed credential cannot replace account identity or browser-origin proof.
        if (usesIndependentVisualEditAccount && entry.requiresAuth !== false) {
          const browserSession = await getBrowserCookieSession(event);
          if (
            !browserSession?.email ||
            browserSession.email.trim().toLowerCase() !==
              userEmail?.trim().toLowerCase()
          ) {
            throw createError({
              statusCode: 401,
              statusMessage: "Unauthorized",
            });
          }
          if (!hasSameOriginBrowserEvidence(event)) {
            throw createError({
              statusCode: 403,
              statusMessage: "Same-origin request required",
            });
          }
        }
        if (
          userEmail &&
          !resolvedCaller &&
          !directoryWidgetReadAuthenticatedFallback &&
          !directoryWidgetReadAllowed &&
          !directoryWidgetWriteAllowed &&
          options?.getAuthUserIdFromEvent
        ) {
          try {
            authUserId = await options.getAuthUserIdFromEvent(event);
          } catch {
            console.warn(
              "[agent-actions] Could not resolve canonical tracking identity; continuing without auth_user_id.",
            );
          }
        }
        // Org scoping. For adapter-resolved callers the org must come
        // exclusively from the verified credential: the adapter-asserted
        // orgId when present, explicit null when the caller has no org,
        // otherwise the owner-email membership lookup.
        // The request's ambient session/org state (`resolveOrgId`, usually
        // getSession-backed) is deliberately NOT consulted — a request can
        // carry both a valid A2A bearer and an unrelated same-origin browser
        // cookie, and the cookie user's org must not become the org the
        // token caller's actions execute under. Cookie callers fall back to
        // confirmed membership scope when resolveOrgId has no org.
        let orgId: string | undefined;
        let orgScope: "personal" | undefined = hasExplicitPersonalOrgScope(
          event,
        )
          ? "personal"
          : undefined;
        if (
          (directoryWidgetReadAllowed || directoryWidgetWriteAllowed) &&
          embedSession
        ) {
          orgId = normalizeOrgId(embedSession.orgId);
        } else if (resolvedCaller) {
          orgId = normalizeOrgId(resolvedCaller.orgId);
          if (
            resolvedCaller.orgId !== null &&
            !orgId &&
            resolvedCaller.owner &&
            !resolvedCaller.anonymous
          ) {
            orgId = await storedActiveOrgId(resolvedCaller.owner);
          }
        } else if (!capabilityAllowed || userEmail) {
          const publicRead =
            entry.requiresAuth === false && entry.readOnly === true;
          let orgUnavailable = false;
          try {
            orgId = options?.resolveOrgId
              ? ((await options.resolveOrgId(event)) ?? undefined)
              : undefined;
          } catch (error) {
            if (
              !publicRead ||
              !(
                typeof error === "object" &&
                error !== null &&
                "statusCode" in error &&
                error.statusCode === 503
              )
            )
              throw error;
            orgUnavailable = true;
          }
          const orgForbidden = hasForbiddenOrgScope(event);
          orgUnavailable ||= hasOrgScopeResolutionUnavailable(event);
          if (orgForbidden || orgUnavailable) {
            orgId = undefined;
            orgScope = undefined;
          }
          if (orgForbidden && !publicRead) {
            setResponseStatus(event, 403);
            return { error: "Organization scope is forbidden." };
          }
          if (orgUnavailable && !publicRead) {
            setResponseStatus(event, 503);
            return {
              error: "Organization scope is unavailable. Please retry.",
            };
          }
          if (
            !orgUnavailable &&
            !orgForbidden &&
            !hasExplicitPersonalOrgScope(event) &&
            !orgId &&
            userEmail
          ) {
            orgId = await storedActiveOrgId(userEmail);
            if (!orgId) {
              try {
                const scope = await resolveOrgScopeForEmail(userEmail);
                if (scope.status === "organization") {
                  orgId = normalizeOrgId(scope.orgId);
                } else if (
                  scope.status === "personal" &&
                  !hasOrgScopeResolutionUnavailable(event)
                ) {
                  orgScope = "personal";
                }
              } catch (error) {
                if (!isFirstBootMissingOrgTableError(error)) throw error;
              }
            }
          }
        }
        // A verified MCP credential names the source; the frontend header is
        // only the client's claim.
        const verifiedMcpCredential = getVerifiedMcpCredentialFromEvent(event);
        const mcpCredential =
          !resolvedCaller &&
          verifiedMcpCredential &&
          verifiedMcpCredential.userEmail.toLowerCase() ===
            userEmail?.trim().toLowerCase()
            ? verifiedMcpCredential
            : undefined;
        const requestCaller: ActionCaller =
          options?.caller ??
          (resolvedCaller
            ? "a2a"
            : mcpCredential
              ? "mcp"
              : isFrontendActionRequest(event)
                ? "frontend"
                : "http");
        const provenUiRequest = await isProvenUiRequest(
          event,
          requestCaller,
          userEmail,
          embedded,
          embedSession,
        );
        if (entry.uiOnly === true && !provenUiRequest) {
          setResponseStatus(event, 403);
          return {
            error: "This action can only be called from the signed-in app UI.",
            errorCode: embedded
              ? "ui_only_action"
              : UI_CAPABILITY_REQUIRED_ERROR_CODE,
          };
        }
        if (
          entry.requiresSignedInBrowser === true &&
          (embedSession?.scope === FULL_APP_EMBED_SCOPE ||
            hasFullAppEmbedSession(event))
        ) {
          setResponseStatus(event, 403);
          return {
            error: "Sign in to the app in your browser to do this.",
            errorCode: "signed_in_browser_required",
          };
        }
        const privateScope = getHeader(event, PRIVATE_ACTION_SCOPE_HEADER);
        if (
          privateScope !== undefined &&
          (method !== "POST" ||
            entry.uiOnly !== true ||
            entry.persistInChatHistory !== false ||
            entry.agentTool !== false ||
            entry.mcpTool !== false ||
            entry.toolCallable !== false ||
            !privateActionScopeMatches(privateScope, {
              email: userEmail,
              orgId:
                orgId ??
                (orgScope === "personal" || hasExplicitPersonalOrgScope(event)
                  ? null
                  : undefined),
              authUserId,
            }))
        ) {
          setResponseStatus(event, 409);
          return {
            error: "Private action scope could not be confirmed.",
            errorCode: "private_action_scope_mismatch",
          };
        }
        if (privateScope !== undefined && !orgId) orgScope = "personal";
        const timezone = readTimezoneHeader(event);
        const locale = parseRequestLocale(getHeader(event, "x-user-locale"));
        const browserSessionId = readBrowserSessionIdHeader(event);
        const clientPlatform = readAnalyticsClientPlatformHeader(event);
        const isSyntheticTraffic = readSyntheticTrafficHeader(event);
        const browserTabId = readBrowserTabIdHeader(event);
        const requestWaitUntil =
          typeof event.req?.waitUntil === "function"
            ? event.req.waitUntil.bind(event.req)
            : undefined;
        const identityAuthenticatedAtMs = userEmail
          ? (getRequestIdentityAuthenticatedAtMs(event, userEmail) ??
            requestAuthenticationStartedAtMs)
          : undefined;
        const identitySessionToken = userEmail
          ? getRequestIdentitySessionToken(event, userEmail)
          : undefined;
        const verifiedServiceIdentity =
          getVerifiedServiceIdentityFromEvent(event);

        await ensureActionEntryLoaded(entry);
        const requestId = getHttpRequestTelemetryId(event);
        return runWithRequestContext(
          {
            ...(requestId ? { requestId } : {}),
            userEmail,
            provenUiRequest,
            appPageRequest:
              provenUiRequest ||
              isAppPageRequest(event, requestCaller, userEmail, embedded),
            ...(verifiedServiceIdentity &&
            verifiedServiceIdentity.userEmail.trim().toLowerCase() ===
              userEmail?.trim().toLowerCase() &&
            verifiedServiceIdentity.orgId === orgId
              ? { verifiedServiceIdentity }
              : {}),
            ...(resolvedCaller?.identityAssurance
              ? { a2aIdentityAssurance: resolvedCaller.identityAssurance }
              : {}),
            ...(identityAuthenticatedAtMs !== undefined
              ? { identityAuthenticatedAtMs }
              : {}),
            ...(identitySessionToken ? { identitySessionToken } : {}),
            ...(authUserId ? { authUserId } : {}),
            userName,
            orgId,
            ...(orgScope ? { orgScope } : {}),
            authCapability,
            ...(authCapability && embedSession?.sessionId
              ? { capabilitySessionId: embedSession.sessionId }
              : {}),
            timezone,
            ...(locale ? { locale } : {}),
            browserSessionId,
            clientPlatform,
            ...(browserTabId || requestWaitUntil
              ? {
                  run: {
                    ...(browserTabId ? { browserTabId } : {}),
                    ...(requestWaitUntil
                      ? { waitUntil: requestWaitUntil }
                      : {}),
                  },
                }
              : {}),
            ...(isSyntheticTraffic ? { isSyntheticTraffic: true } : {}),
            requestOrigin: getForwardedRequestOrigin(event),
            federationMembershipValidated:
              isFederationMembershipValidatedForEvent(event, userEmail, orgId),
            isLoopbackRequest: isLocalDevLoopbackRequest(event),
            isDirectLoopbackRequest: isDirectLoopbackRequest(event),
          },
          async () => {
            if (typeof entry.maxBodyBytes === "number" && method !== "GET") {
              const clRaw = getHeader(event, "content-length");
              if (clRaw) {
                const declared = parseInt(clRaw, 10);
                if (!Number.isNaN(declared) && declared > entry.maxBodyBytes) {
                  setResponseStatus(event, 413);
                  return {
                    error: `Request body too large (max ${entry.maxBodyBytes} bytes)`,
                  };
                }
              }
            }
            let params: Record<string, any>;
            let paramsError: string | undefined;
            try {
              if (method === "GET") {
                const webReq = (event as any).req;
                if (webReq?.url) {
                  const url = new URL(webReq.url);
                  params = parseActionSearchParams(url.searchParams);
                } else {
                  params = parseActionQueryObject(
                    getQuery(event) as Record<string, any>,
                  );
                }
              } else {
                if (typeof entry.maxBodyBytes === "number") {
                  params = await readBodyWithSizeLimit(
                    event,
                    entry.maxBodyBytes,
                  );
                } else {
                  const webReq = (event as any).req;
                  if (webReq && typeof webReq.json === "function") {
                    params = await webReq.json();
                  } else {
                    params = (await readH3Body(event)) as Record<string, any>;
                  }
                }
                if (
                  !params ||
                  typeof params !== "object" ||
                  Array.isArray(params)
                ) {
                  throw new Error("request body is not an object");
                }
              }
            } catch (error) {
              if ((error as { statusCode?: unknown })?.statusCode === 413) {
                setResponseStatus(event, 413);
                return {
                  error: `Request body too large (max ${entry.maxBodyBytes} bytes)`,
                };
              }
              params = {};
              paramsError = "Request body must be a valid JSON object.";
            }

            let runContext: ActionRunContext | undefined;
            const execution: ActionExecutionOutcome = { refused: false };
            const publishActionChange = async (
              callArgs: unknown,
              result: unknown,
            ) => {
              const markerLanded = await notifyActionChangeForResponse({
                actionName: name,
                ...actionChangeResource(entry, callArgs, result),
                ...(userEmail ? { owner: userEmail } : {}),
                ...(getHeader(event, "x-request-source")
                  ? {
                      requestSource: getHeader(
                        event,
                        "x-request-source",
                      ) as string,
                    }
                  : {}),
              });
              if (!markerLanded) {
                setResponseHeader(
                  event,
                  ACTION_CHANGE_MARKER_HEADER,
                  ACTION_CHANGE_MARKER_FAILED,
                );
              }
            };

            try {
              if (paramsError) {
                throw new ActionContractError(paramsError, {
                  errorCode: "invalid_action_request_body",
                  statusCode: 400,
                });
              }
              if (!entry.schema) {
                assertNoNulByteActionArgs(params);
              }
              if (directoryWidgetReadAllowed) {
                const normalizedArgs =
                  normalizeMcpDirectoryWidgetReadActionArguments(
                    authCapability,
                    {
                      actionName: name,
                      appId: options.mcpDirectoryWidgetAppId ?? options.appId,
                      resourceUri: options.mcpDirectoryWidgetResourceUri,
                      args: params,
                      userEmail: embedSession?.email,
                      orgId: embedSession?.orgId,
                      allowedArgumentNames:
                        options.mcpDirectoryWidgetReadActionArguments?.[name],
                    },
                  );
                if (!normalizedArgs) {
                  throw createError({
                    statusCode: 403,
                    statusMessage:
                      "This widget capability is scoped to a different app resource.",
                  });
                }
                params = normalizedArgs;
              }
              if (directoryWidgetWriteAllowed) {
                const normalizedArgs =
                  normalizeMcpDirectoryWidgetWriteActionArguments(
                    authCapability,
                    {
                      actionName: name,
                      appId: options.mcpDirectoryWidgetAppId ?? options.appId,
                      resourceUri: options.mcpDirectoryWidgetResourceUri,
                      userEmail: embedSession?.email,
                      orgId: embedSession?.orgId,
                      args: params,
                      allowedArgumentNames:
                        options.mcpDirectoryWidgetWriteActionArguments?.[name],
                    },
                  );
                directoryWidgetWriteResourceIds =
                  getMcpDirectoryWidgetWriteCapabilityGrant(authCapability, {
                    appId:
                      options.mcpDirectoryWidgetAppId ?? options.appId ?? "",
                    resourceUri: options.mcpDirectoryWidgetResourceUri ?? "",
                    userEmail: embedSession?.email ?? "",
                    orgId: embedSession?.orgId,
                  })?.resourceIds;
                if (!normalizedArgs || !directoryWidgetWriteResourceIds) {
                  const expired = isExpiredMcpDirectoryWidgetWriteCapability(
                    authCapability,
                    {
                      appId:
                        options.mcpDirectoryWidgetAppId ?? options.appId ?? "",
                      resourceUri: options.mcpDirectoryWidgetResourceUri ?? "",
                      userEmail: embedSession?.email ?? "",
                      orgId: embedSession?.orgId,
                    },
                  );
                  if (expired) {
                    setResponseHeader(
                      event,
                      MCP_DIRECTORY_WIDGET_SESSION_EXPIRED_HEADER,
                      "1",
                    );
                  }
                  throw createError({
                    statusCode: expired ? 401 : 403,
                    statusMessage: expired
                      ? "Unauthorized"
                      : "This widget write capability is scoped to a different user, app resource, or action.",
                  });
                }
                params = normalizedArgs;
              }
              if (
                !allowsVisualEditCapabilityResource(
                  name,
                  authCapability,
                  params,
                )
              ) {
                throw createError({
                  statusCode: 401,
                  statusMessage: "Unauthorized",
                });
              }
              const caller = directoryWidgetReadAllowed
                ? "mcp-widget"
                : directoryWidgetWriteAllowed
                  ? "mcp-widget-write"
                  : requestCaller;
              runContext = {
                userEmail,
                orgId: orgId ?? null,
                appId: options?.appId,
                caller,
                requestHeaders: event.headers,
                ...(directoryWidgetReadAllowed
                  ? { mcpDirectoryWidgetReadOnly: true as const }
                  : {}),
                ...(directoryWidgetResourceIds &&
                (directoryWidgetWriteAllowed || directoryWidgetReadAllowed)
                  ? {
                      mcpDirectoryWidgetResourceIds: directoryWidgetResourceIds,
                    }
                  : {}),
                ...(directoryWidgetWriteGrant &&
                (directoryWidgetWriteAllowed || directoryWidgetReadAllowed)
                  ? {
                      mcpDirectoryWidgetWrite: {
                        appId:
                          options?.mcpDirectoryWidgetAppId ??
                          options?.appId ??
                          "",
                        resourceIds: directoryWidgetWriteGrant.resourceIds,
                        actionNames: directoryWidgetWriteGrant.actionNames,
                      },
                    }
                  : {}),
                ...(event.req?.signal ? { signal: event.req.signal } : {}),
                ...((event.req as { signal?: AbortSignal } | undefined)?.signal
                  ? { signalSource: "http-request" as const }
                  : {}),
                actionName: name,
                ...(caller === "mcp"
                  ? mcpCallAttribution({
                      request: undefined,
                      envelope: undefined,
                      oauthClientId: mcpCredential?.oauthClientId,
                      userAgent: getHeader(event, "user-agent"),
                    })
                  : {}),
                ...(resolvedCaller?.delegationJti
                  ? {
                      networkProtocol: "a2a" as const,
                      networkId: resolvedCaller.delegationJti,
                      networkPeer: resolvedCaller.delegationIssuer,
                    }
                  : {}),
              };
              const widgetSchemaArguments = directoryWidgetReadAllowed
                ? options?.mcpDirectoryWidgetReadActionSchemaArguments?.[name]
                : directoryWidgetWriteAllowed
                  ? options?.mcpDirectoryWidgetWriteActionSchemaArguments?.[
                      name
                    ]
                  : undefined;
              if ((widgetSchemaArguments?.length ?? 0) > 0) {
                const maxSchemaArgumentBytes = directoryWidgetWriteAllowed
                  ? MAX_MCP_DIRECTORY_WIDGET_WRITE_SCHEMA_ARGUMENT_BYTES
                  : MAX_MCP_DIRECTORY_WIDGET_SCHEMA_ARGUMENT_BYTES;
                const oversizedSchemaArgument = widgetSchemaArguments?.find(
                  (argumentName) => {
                    if (!Object.hasOwn(params, argumentName)) return false;
                    const serialized = JSON.stringify(params[argumentName]);
                    return (
                      typeof serialized !== "string" ||
                      new TextEncoder().encode(serialized).byteLength >
                        maxSchemaArgumentBytes
                    );
                  },
                );
                if (oversizedSchemaArgument) {
                  throw new ActionContractError(
                    "MCP directory widget query arguments exceed the supported size.",
                    {
                      errorCode: "mcp_widget_query_too_large",
                      statusCode: 400,
                    },
                  );
                }
                if (
                  !entry.schema ||
                  typeof entry.schema !== "object" ||
                  !("~standard" in entry.schema)
                ) {
                  throw new Error(
                    `MCP directory widget action "${name}" requires an input schema.`,
                  );
                }
              }
              // One preparation: approval decides on, and the run executes,
              // the arguments the action runs with, defaults applied. An
              // invalid call is recorded as the action's own validation
              // failure, with no path to its handler.
              const prepared = await actionCallIntent(entry, params);
              if (!prepared.valid) {
                await recordInvalidActionCall(
                  entry,
                  params,
                  runContext,
                  prepared.error,
                );
                throw prepared.error;
              }
              // Each reader below gets its own copy of the prepared
              // arguments; this one is for a failure's change marker.
              params = preparedCallArguments(prepared) as Record<string, any>;
              // Cards retain their scoped execution caller, but approval
              // predicates must see their external MCP origin.
              if (
                !provenUiRequest &&
                (await preparedCallNeedsApproval(entry, prepared, {
                  ...runContext,
                  caller: embedded
                    ? "mcp"
                    : caller === "frontend"
                      ? "http"
                      : caller,
                }))
              ) {
                if (embedded && entry.access) {
                  await assertActionAccess(
                    entry.access,
                    preparedCallArguments(prepared),
                    runContext,
                  );
                }
                throw actionApprovalRequiredError(
                  name,
                  caller === "frontend" && getHeader(event, "authorization")
                    ? "http"
                    : caller,
                  Boolean(verifiedServiceIdentity),
                  embedded,
                );
              }
              const result = await runPreparedActionCall(
                entry,
                prepared,
                runContext,
                execution,
              );

              // The change follows what ran in the call, with the arguments
              // it ran with, defaults applied.
              const call = execution.record;
              if (
                ranCallEmitsChange(
                  entry,
                  execution,
                  preparedCallArguments(prepared),
                  method === "GET",
                )
              ) {
                await publishActionChange(
                  call ? call.args : preparedCallArguments(prepared),
                  result,
                );
              }

              if (typeof result === "string") {
                try {
                  return JSON.parse(result);
                } catch {
                  setResponseHeader(event, "Content-Type", "application/json");
                  return JSON.stringify(result);
                }
              }

              return result;
            } catch (err: any) {
              // Once a write entered its handler, in the call or one nested
              // in it, other sessions refresh however the call then failed.
              if (failedCallEmitsChange(entry, err, execution)) {
                await publishActionChange(
                  execution.record?.args ?? params,
                  undefined,
                );
              }
              const msg = err?.message ?? String(err);
              const authoredRefusal = isAuthoredActionError(err);
              const pgNulByteError = isPgInvalidNulByteError(err);
              const isValidationError =
                !authoredRefusal &&
                (msg.startsWith("Invalid action parameters") || pgNulByteError);
              const explicitStatus =
                typeof err?.statusCode === "number"
                  ? err.statusCode
                  : undefined;
              const llmProviderMissing = isLlmProviderMissingError(err);
              const markedExpected = isMarkedExpectedError(err);
              const status = isValidationError
                ? 400
                : llmProviderMissing
                  ? LLM_PROVIDER_MISSING_STATUS
                  : (explicitStatus ?? (markedExpected ? 409 : 500));
              setResponseStatus(event, status);
              setResponseHeader(
                event,
                "Content-Type",
                "application/json; charset=utf-8",
              );

              const failureCaller = requestCaller;
              const privateAction = entry.persistInChatHistory === false;
              countActionFailure({
                action: name,
                status,
                caller: failureCaller,
                errorCode: privateAction
                  ? undefined
                  : llmProviderMissing
                    ? LLM_PROVIDER_MISSING_ERROR_CODE
                    : typeof err?.errorCode === "string"
                      ? err.errorCode
                      : isValidationError
                        ? "validation"
                        : undefined,
              });
              if (llmProviderMissing) {
                countCredentialState(
                  { kind: "missing", credential: "provider" },
                  "action_route",
                );
              }

              const errorDetails =
                err?.details &&
                typeof err.details === "object" &&
                !Array.isArray(err.details)
                  ? err.details
                  : undefined;
              const retryAfterSeconds = errorDetails?.retryAfterSeconds;
              if (
                status === 429 &&
                typeof retryAfterSeconds === "number" &&
                Number.isInteger(retryAfterSeconds) &&
                retryAfterSeconds > 0
              ) {
                setResponseHeader(
                  event,
                  "Retry-After",
                  String(Math.min(retryAfterSeconds, 300)),
                );
              }

              // Only echo the raw message for known-safe cases:
              //  - validation errors (deterministic, parameter-shape only)
              //  - action contract errors, which `fail()` also raises
              //    (explicitly safe on every transport)
              //  - AgentActionStopError (an explicit user-facing stop)
              //  - errors with an explicit statusCode < 500 (client errors)
              //  - errors marked `expected: true` with a typed errorCode
              // A bare `throw new Error(...)` is deliberately absent: it is
              // indistinguishable from a driver or upstream blowup, so it stays
              // a generic 500 and the real detail — which can contain DB/
              // driver/upstream text — never leaves the server. Expected user
              // states must be thrown with `fail()` so they are typed.
              if (llmProviderMissing) {
                // Canonical text, not err.message: the match is heuristic, so
                // the raw message is not known to be safe to echo.
                return {
                  error: LLM_MISSING_CREDENTIALS_MESSAGE,
                  errorCode: LLM_PROVIDER_MISSING_ERROR_CODE,
                };
              }
              const reportFailure = () => {
                const captureId = captureError(
                  privateAction ? new Error("Private content omitted") : err,
                  {
                    ...(privateAction
                      ? { errorMessagePolicy: "omit" as const }
                      : {}),
                    route: routePath,
                    method: reqMethod,
                    tags: {
                      action: name,
                      caller: failureCaller,
                      status_code: String(status),
                    },
                    ...(requestId ? { extra: { request_id: requestId } } : {}),
                  },
                );
                console.error(`[agent-native] action '${name}' failed:`, {
                  action: name,
                  ...(requestId ? { requestId } : {}),
                  ...(captureId ? { captureId } : {}),
                  error: privateAction
                    ? "Private content omitted"
                    : (redactErrorStack(err) ?? redact(String(err))),
                });
              };
              // The person sees a 409 they can act on, but a deployment that
              // can't decrypt its own secrets is an operator failure too.
              if (
                err instanceof AppSecretDecryptionError ||
                err?.errorCode === APP_SECRET_KEY_MISMATCH_ERROR_CODE
              ) {
                reportFailure();
              }
              const isUserFacing =
                isValidationError ||
                isActionContractError(err) ||
                isAgentActionStopError(err) ||
                markedExpected ||
                (explicitStatus !== undefined && explicitStatus < 500);
              if (isUserFacing) {
                const isContractError =
                  isActionContractError(err) ||
                  isAgentActionStopError(err) ||
                  markedExpected;
                if (
                  (authoredRefusal || isCredentialKeyError(err)) &&
                  status >= 400 &&
                  status < 500
                ) {
                  setResponseHeader(
                    event,
                    "X-Agent-Native-Action-Message",
                    "1",
                  );
                }
                const errorCode =
                  typeof err?.errorCode === "string" && err.errorCode.length > 0
                    ? err.errorCode
                    : isValidationError
                      ? "action_invalid_parameters"
                      : runContext
                        ? `action_http_${status}`
                        : undefined;
                const details = isContractError
                  ? err.details
                  : status === 429 &&
                      typeof retryAfterSeconds === "number" &&
                      Number.isInteger(retryAfterSeconds) &&
                      retryAfterSeconds > 0
                    ? { retryAfterSeconds }
                    : undefined;
                return {
                  error:
                    pgNulByteError || (privateAction && isValidationError)
                      ? "Invalid action parameters"
                      : msg,
                  ...(errorCode === undefined ? {} : { errorCode }),
                  ...(details === undefined ? {} : { details }),
                };
              }
              reportFailure();
              return {
                error: "Internal server error",
                errorCode: ACTION_EXECUTION_FAILED_ERROR_CODE,
              };
            }
          },
        );
      }),
    });

    mounted.push(`${method} ${routePath}`);
  }

  if (app.useGroup) {
    app.useGroup(routeEntries);
  } else {
    for (const entry of routeEntries) app.use(entry.path, entry.handler);
  }

  if (mounted.length > 0 && process.env.DEBUG)
    console.log(
      `[action-routes] Mounted ${mounted.length} action route(s): ${mounted.join(", ")}`,
    );
}

export function mountActionRoutes(
  nitroApp: any,
  actions: Record<string, ActionEntry>,
  options?: MountActionRoutesOptions,
) {
  mountActionRoutesInternal(nitroApp, actions, options);
}

function buildWebMcpCompatibilityManifest(
  event: any,
  actions: Record<string, ActionEntry>,
  options?: WebMcpManifestOptions,
) {
  const baseUrl = `${getForwardedRequestOrigin(event)}${getConfiguredAppBasePath()}`;
  const urlFor = (path: string) => `${baseUrl}${path}`;
  const tools = Object.entries(actions).map(([name, entry]) => {
    const inputSchema = entry.tool.parameters ?? {
      type: "object",
      properties: {},
      additionalProperties: false,
    };
    return {
      name,
      title: agentNativeToolTitle(name, entry.tool.title),
      description: entry.tool.description,
      parameters: inputSchema,
      inputSchema,
      endpoint: urlFor(`/mcp/tool/${encodeURIComponent(name)}`),
      method: "POST" as const,
      readOnly: entry.readOnly === true,
      requiresAuth: entry.requiresAuth !== false,
    };
  });

  const servedKeyToolNames = options?.keyToolNames?.filter(
    (name) => name in actions,
  );

  return {
    schema_version: "v1" as const,
    protocol: "WebMCP" as const,
    name: options?.name ?? "Agent",
    ...(options?.title ? { title: options.title } : {}),
    description: options?.description ?? "Agent-Native app agent",
    instructions: agentNativeMcpInstructions(
      options?.instructions,
      servedKeyToolNames,
    ),
    version: options?.version ?? "1.0.0",
    ...(options?.websiteUrl ? { website_url: options.websiteUrl } : {}),
    ...(options?.icons ? { icons: options.icons } : {}),
    endpoints: {
      mcp: urlFor("/mcp"),
      httpTools: urlFor("/mcp/tool"),
      authenticatedWebMcp: urlFor("/_agent-native/webmcp/manifest"),
      a2a: urlFor("/.well-known/agent-card.json"),
    },
    webmcp: {
      scope: "page-local" as const,
      browserRequired: true,
    },
    tools,
  };
}

function webMcpManifestEtag(manifest: unknown): string {
  return `"${createHash("sha256").update(JSON.stringify(manifest)).digest("base64url").slice(0, 32)}"`;
}

function ifNoneMatchIncludes(
  header: string | undefined,
  etag: string,
): boolean {
  if (!header) return false;
  // A compressed response reaches the browser with "-df" on its tag (seen on
  // our Netlify hosts), and the browser sends that tag back as it received it.
  return header
    .split(",")
    .some(
      (tag) => tag.trim().replace(/^W\//, "").replace(/-df"$/, '"') === etag,
    );
}

export function mountWebMcpActionRoutes(
  nitroApp: any,
  actions: Record<string, ActionEntry>,
  options?: MountWebMcpActionRoutesOptions,
) {
  const eligible = Object.fromEntries(
    Object.entries(actions).filter(
      ([name, entry]) =>
        /^[A-Za-z0-9_.-]{1,128}$/.test(name) &&
        isActionExposedToExternalAgents(entry) &&
        entry.uiOnly !== true,
    ),
  );
  const publicEligible = Object.fromEntries(
    Object.entries(eligible).filter(([, entry]) => isPublicWebMcpAction(entry)),
  );
  const app = getH3App(nitroApp);
  const actionRoutePrefixes = [WEBMCP_ACTION_ROUTE_PREFIX, "/mcp/tool"];
  const actionRoutePaths = actionRoutePrefixes.flatMap((routePrefix) =>
    Object.keys(eligible).map(
      (name) => `${routePrefix}/${encodeURIComponent(name)}`,
    ),
  );
  registerAuthPublicPaths(
    ["/_agent-native/webmcp/manifest", ...actionRoutePaths],
    app,
  );
  app.use(
    "/.well-known/mcp.json",
    defineEventHandler(async (event) => {
      if (getMethod(event) !== "GET") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed. Use GET." };
      }
      setResponseHeader(event, "Cache-Control", "no-store");
      setResponseHeader(event, "X-Content-Type-Options", "nosniff");
      return buildWebMcpCompatibilityManifest(
        event,
        eligible,
        options?.manifest,
      );
    }),
  );

  if (Object.keys(eligible).length === 0) return;

  app.use(
    "/_agent-native/webmcp/manifest",
    defineEventHandler(async (event) => {
      if (getMethod(event) !== "GET") {
        setResponseStatus(event, 405);
        return { error: "Method not allowed. Use GET." };
      }
      let authenticated = false;
      if (options?.getOwnerContextFromEvent) {
        try {
          const ownerContext = await options.getOwnerContextFromEvent(event);
          authenticated = !ownerContext.anonymous;
        } catch (error) {
          if (!isAuthResolutionFailure(error)) throw error;
        }
      } else if (options?.getOwnerFromEvent) {
        try {
          await options.getOwnerFromEvent(event);
          authenticated = true;
        } catch (error) {
          if (!isAuthResolutionFailure(error)) throw error;
        }
      }
      const embedSession = await resolveRequestEmbedSession(event, {
        ignoreUnresolvedCookie: true,
      });
      const authCapability = resolvedEmbedCapabilityScope(embedSession);
      const directoryWidgetSession =
        embedSession && isMcpDirectoryWidgetCapabilityScope(authCapability)
          ? embedSession
          : null;
      const visibleCapabilityActions = authCapability
        ? Object.fromEntries(
            Object.entries(eligible).filter(([name, entry]) =>
              allowsWebMcpCapability(name, entry, authCapability),
            ),
          )
        : {};
      const visibleDirectoryWidgetReadActions = directoryWidgetSession
        ? Object.fromEntries(
            Object.entries(eligible).filter(([name, entry]) =>
              allowsMcpDirectoryWidgetReadManifestAction(
                name,
                entry,
                directoryWidgetSession,
                options,
              ),
            ),
          )
        : {};
      if (
        !authenticated &&
        Object.keys(publicEligible).length === 0 &&
        Object.keys(visibleCapabilityActions).length === 0 &&
        Object.keys(visibleDirectoryWidgetReadActions).length === 0
      ) {
        throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
      }
      const visible = directoryWidgetSession
        ? visibleDirectoryWidgetReadActions
        : authCapability?.startsWith("capability:visual-edit:")
          ? visibleCapabilityActions
          : authenticated
            ? eligible
            : { ...publicEligible, ...visibleCapabilityActions };
      const manifest = Object.entries(visible).map(([name, entry]) => ({
        name,
        title: agentNativeToolTitle(name, entry.tool.title),
        description: entry.tool.description,
        inputSchema: entry.tool.parameters,
        readOnly: entry.readOnly === true,
      }));
      // The manifest is hundreds of KB and changes only with the build or the
      // caller's access, so the browser revalidates it instead of downloading
      // it again. The tag hashes the body this caller would get, which makes
      // a 304 correct across sign-in changes without caching per user.
      const etag = webMcpManifestEtag(manifest);
      setResponseHeader(event, "Cache-Control", "private, no-cache");
      setResponseHeader(event, "ETag", etag);
      if (ifNoneMatchIncludes(getHeader(event, "if-none-match"), etag)) {
        setResponseStatus(event, 304);
        return null;
      }
      return manifest;
    }),
  );

  for (const routePrefix of actionRoutePrefixes) {
    mountActionRoutesInternal(nitroApp, eligible, {
      ...options,
      routePrefix,
      includeAgentOnly: true,
      forcePost: true,
      caller: "webmcp",
      actionRouteAuth: undefined,
      allowDelegatedCaller: false,
    });
  }
}
