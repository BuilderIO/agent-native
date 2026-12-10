import { createError, getHeader, getMethod, type H3Event } from "h3";

import {
  AGENT_CHAT_BROWSER_SESSION_ID_FIELD,
  AGENT_CHAT_REQUEST_CONTEXT_FIELD,
} from "../agent/durable-background.js";
import { VERIFIED_TURN_GRANT_CONTEXT_KEY } from "../agent/durable-turn-grant.js";
import { getAppConfig } from "../app-config/index.js";
import { parseRequestLocale } from "../localization/shared.js";
import {
  runWithProviderInteractiveScope,
  type ProviderTurnGrant,
} from "../provider-api/interactive-scope.js";
import {
  ANALYTICS_CLIENT_PLATFORM_BODY_FIELD,
  ANALYTICS_CLIENT_PLATFORM_HEADER,
  normalizeAnalyticsClientPlatform,
} from "../shared/analytics-platform.js";
import {
  SYNTHETIC_TRAFFIC_HEADER,
  isSyntheticTrafficValue,
} from "../shared/test-traffic.js";
import {
  normalizeViewportMode,
  type ViewportMode,
} from "../shared/viewport-mode.js";
import { ForbiddenError } from "../sharing/errors.js";
import {
  CREDENTIAL_MEMBERSHIP_UNAVAILABLE_MESSAGE,
  isCredentialMembershipUnavailable,
} from "./credential-membership-unavailable.js";
import { isDirectLoopbackRequest, isLoopbackRequest } from "./loopback.js";
import {
  getRequestContext,
  getRequestIdentityAuthenticatedAtMs,
  getRequestIdentitySessionToken,
  hasExplicitPersonalOrgScope,
  runWithRequestContext,
  type RequestContext,
} from "./request-context.js";
import {
  getForwardedRequestOrigin,
  hasSameOriginBrowserEvidence,
} from "./request-origin.js";
import {
  SessionResolutionUnavailableError,
  sessionResolutionFailure,
} from "./session-resolution-errors.js";
import {
  isSessionResolutionUnavailable,
  sessionResolutionUnavailableError,
} from "./session-resolution-unavailable.js";

const resolveOrgScopeForEmail: (typeof import("../org/context.js"))["resolveOrgScopeForEmail"] =
  (...args) =>
    import("../org/context.js").then(({ resolveOrgScopeForEmail }) =>
      resolveOrgScopeForEmail(...args),
    );
async function assertOrgScopeAvailable(event: H3Event): Promise<void> {
  const org = await import("../org/context.js");
  if (org.hasForbiddenOrgScope(event)) {
    throw createError({
      statusCode: 403,
      statusMessage: "Workspace membership required",
    });
  }
  if (org.hasOrgScopeResolutionUnavailable(event)) {
    throw (
      org.getOrgScopeResolutionError(event) ??
      new SessionResolutionUnavailableError()
    );
  }
}
const getOrgContext: (typeof import("../org/context.js"))["getOrgContext"] = (
  ...args
) =>
  import("../org/context.js").then(({ getOrgContext }) =>
    getOrgContext(...args),
  );

export type AgentRunOwnerContext = {
  owner: string;
  anonymous: boolean;
  authUserId?: string;
  identityAuthenticatedAtMs?: number;
  name?: string;
  orgId?: string | null;
  orgScope?: "personal" | null;
};

export const AGENT_RUN_OWNER_CONTEXT_KEY = "__agentNativeOwnerContext";

type EventWithAgentRunContext = H3Event & {
  context?: Record<string, unknown>;
};

type AnonymousOwnerResolver = (
  event: H3Event,
) => string | null | Promise<string | null>;

type OrgIdResolver = (
  event: H3Event,
) => string | null | undefined | Promise<string | null | undefined>;

function eventContext(
  event: EventWithAgentRunContext,
): Record<string, unknown> {
  event.context = event.context ?? {};
  return event.context;
}

function requestWaitUntil(
  event: H3Event,
): ((promise: Promise<unknown>) => void) | undefined {
  const waitUntil = event.req?.waitUntil;
  return typeof waitUntil === "function" ? waitUntil : undefined;
}

function normalizeId(value: string | null | undefined): string | undefined {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : undefined;
}

function readHeaderValue(event: any, name: string): unknown {
  try {
    const value = getHeader(event, name);
    if (value !== undefined && value !== null) return value;
  } catch {
    // Unit tests and a few framework internals pass lightweight event shims.
  }

  const headers = event?.headers;
  if (headers && typeof headers.get === "function") {
    return headers.get(name) ?? headers.get(name.toLowerCase()) ?? undefined;
  }

  const reqHeaders = event?.node?.req?.headers ?? event?.req?.headers;
  if (reqHeaders && typeof reqHeaders === "object") {
    return reqHeaders[name] ?? reqHeaders[name.toLowerCase()];
  }

  return undefined;
}

export function readAgentRunTimezone(event: H3Event): string | undefined {
  const raw = readHeaderValue(event, "x-user-timezone");
  return normalizeAgentRunTimezone(Array.isArray(raw) ? raw[0] : raw);
}

export function readAgentRunLocale(event: H3Event): string | undefined {
  const raw = readHeaderValue(event, "x-user-locale");
  return parseRequestLocale(Array.isArray(raw) ? raw[0] : raw);
}

function normalizeAgentRunTimezone(value: unknown): string | undefined {
  return typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length < 64
    ? value.trim()
    : undefined;
}

export function readBrowserSessionIdHeader(event: H3Event): string | undefined {
  const raw = readHeaderValue(event, "x-agent-native-session-id");
  const value = Array.isArray(raw) ? raw[0] : raw;
  const trimmed = typeof value === "string" ? value.trim() : "";
  return /^[!-~]{1,127}$/.test(trimmed) ? trimmed : undefined;
}

function readDurableBrowserSessionId(event: H3Event): string | undefined {
  const body = (event as EventWithAgentRunContext).context?.[
    "__agentChatBackgroundBody"
  ];
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return undefined;
  }
  const record = body as Record<string, unknown>;
  if (
    !Object.prototype.hasOwnProperty.call(
      record,
      AGENT_CHAT_BROWSER_SESSION_ID_FIELD,
    )
  ) {
    return undefined;
  }
  const value = record[AGENT_CHAT_BROWSER_SESSION_ID_FIELD];
  if (value === null) return undefined;
  if (typeof value === "string" && /^[!-~]{1,127}$/.test(value)) {
    return value;
  }
  throw new Error("Malformed browser session id in durable agent run payload.");
}

const SAFE_BROWSER_TAB_ID_RE = /^[A-Za-z0-9_-]{1,96}$/;

export const VIEWPORT_MODE_HEADER = "x-agent-native-viewport-mode";

export function readBrowserTabIdHeader(event: H3Event): string | undefined {
  const raw = readHeaderValue(event, "x-agent-native-browser-tab");
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return SAFE_BROWSER_TAB_ID_RE.test(trimmed) ? trimmed : undefined;
}

export function readViewportModeHeader(
  event: H3Event,
): ViewportMode | undefined {
  const raw = readHeaderValue(event, VIEWPORT_MODE_HEADER);
  const value = Array.isArray(raw) ? raw[0] : raw;
  return normalizeViewportMode(value);
}

export function readAnalyticsClientPlatformHeader(
  event: H3Event,
):
  | import("../shared/analytics-platform.js").AnalyticsClientPlatform
  | undefined {
  const raw = readHeaderValue(event, ANALYTICS_CLIENT_PLATFORM_HEADER);
  const value = Array.isArray(raw) ? raw[0] : raw;
  return (
    normalizeAnalyticsClientPlatform(value) ??
    normalizeAnalyticsClientPlatform(
      (event as EventWithAgentRunContext).context?.[
        ANALYTICS_CLIENT_PLATFORM_BODY_FIELD
      ],
    )
  );
}

export function readSyntheticTrafficHeader(event: H3Event): boolean {
  return isSyntheticTrafficValue(
    readHeaderValue(event, SYNTHETIC_TRAFFIC_HEADER),
  );
}

export function seedAgentRunOwnerContext(
  event: H3Event,
  ownerContext: AgentRunOwnerContext,
): AgentRunOwnerContext {
  eventContext(event as EventWithAgentRunContext)[AGENT_RUN_OWNER_CONTEXT_KEY] =
    ownerContext;
  return ownerContext;
}

export async function seedBackgroundAgentRunOwnerContext(
  event: H3Event,
  runId: string,
  initiatorSignature?: unknown,
): Promise<AgentRunOwnerContext> {
  const { getTurnInitiatorByRun } = await import("../agent/run-store.js");
  const initiator = await getTurnInitiatorByRun(runId);
  if (!initiator) {
    throw createError({
      statusCode: 409,
      statusMessage: "Agent turn initiator is unavailable",
    });
  }
  const { hasConfiguredA2ASecret } = await import("../a2a/auth-policy.js");
  if (hasConfiguredA2ASecret()) {
    const { verifyDispatchedTurnInitiator } =
      await import("../integrations/internal-token.js");
    if (!verifyDispatchedTurnInitiator(runId, initiator, initiatorSignature)) {
      throw createError({
        statusCode: 409,
        statusMessage: "Agent turn initiator does not match its dispatch",
      });
    }
  }
  if (!initiator.anonymous && initiator.orgId) {
    const { isOrgMember } = await import("../org/membership.js");
    let member: boolean;
    try {
      member = await isOrgMember(initiator.orgId, initiator.email, {
        requestEvent: event,
      });
    } catch (error) {
      throw createError({
        statusCode: 503,
        statusMessage: "Agent turn initiator membership is unavailable",
        cause: error,
      });
    }
    if (!member) {
      throw createError({
        statusCode: 403,
        statusMessage:
          "Agent turn initiator is no longer an organization member",
      });
    }
  }
  return seedAgentRunOwnerContext(event, {
    owner: initiator.email,
    anonymous: initiator.anonymous,
    ...(initiator.authUserId ? { authUserId: initiator.authUserId } : {}),
    orgScope: initiator.orgScope,
    orgId: initiator.orgId,
  });
}

export async function resolveAgentRunOwnerContext(
  event: H3Event,
  options: { anonymousOwner?: AnonymousOwnerResolver } = {},
): Promise<AgentRunOwnerContext> {
  const ctx = eventContext(event as EventWithAgentRunContext);
  const seeded = ctx[AGENT_RUN_OWNER_CONTEXT_KEY] as
    | AgentRunOwnerContext
    | undefined;
  if (seeded) return seeded;

  const { getSession } = await import("./auth.js");
  const session = await getSession(event);
  if (!session?.email && isCredentialMembershipUnavailable(event)) {
    throw createError({
      statusCode: 503,
      statusMessage: "Service Unavailable",
      message: CREDENTIAL_MEMBERSHIP_UNAVAILABLE_MESSAGE,
      headers: { "Retry-After": "5" },
    });
  }
  if (!session?.email && isSessionResolutionUnavailable(event)) {
    throw sessionResolutionUnavailableError();
  }
  if (session?.email) {
    const orgScope = getRequestContext()?.orgScope;
    const identityAuthenticatedAtMs = getRequestIdentityAuthenticatedAtMs(
      event,
      session.email,
    );
    return seedAgentRunOwnerContext(event, {
      owner: session.email,
      anonymous: false,
      ...(identityAuthenticatedAtMs !== undefined
        ? { identityAuthenticatedAtMs }
        : {}),
      ...(session.authUserId ? { authUserId: session.authUserId } : {}),
      name: session.name,
      ...(orgScope ? { orgScope } : {}),
    });
  }

  const anonymousOwner = await options.anonymousOwner?.(event);
  if (anonymousOwner) {
    return seedAgentRunOwnerContext(event, {
      owner: anonymousOwner,
      anonymous: true,
    });
  }

  throw createError({
    statusCode: 401,
    statusMessage: "Unauthenticated",
  });
}

export type AgentRunOrgScope = {
  orgId?: string;
  orgScope?: "personal";
};

export async function resolveAgentRunOrgId(options: {
  event: H3Event;
  ownerContext: AgentRunOwnerContext;
  resolveOrgId?: OrgIdResolver;
}): Promise<string | undefined> {
  return (await resolveAgentRunOrgScope(options)).orgId;
}

export async function resolveAgentRunOrgScope(options: {
  event: H3Event;
  ownerContext: AgentRunOwnerContext;
  resolveOrgId?: OrgIdResolver;
}): Promise<AgentRunOrgScope> {
  const { ownerContext } = options;
  await assertOrgScopeAvailable(options.event);
  // Only this explicit host credential can supply a personal scope here.
  // Ordinary callers retain the resolver's existing precedence and failure handling.
  const bearer = /^Bearer\s+(\S+)$/i.exec(
    String(readHeaderValue(options.event, "authorization") ?? ""),
  )?.[1];
  if (bearer) {
    const { verifyEmbedSessionToken } = await import("./embed-session.js");
    const { isWorkspaceAppChatScope } =
      await import("../shared/workspace-app-chat-capability.js");
    const verified = verifyEmbedSessionToken(bearer);
    if (verified.ok && isWorkspaceAppChatScope(verified.claims.scope)) {
      const { getSession } = await import("./auth.js");
      const session = await getSession(options.event);
      if (
        !session ||
        session.token !== bearer ||
        session.email.trim().toLowerCase() !==
          verified.claims.ownerEmail.trim().toLowerCase()
      )
        throw createError({
          statusCode: 401,
          statusMessage: "Invalid chat session",
        });
      return session.orgId
        ? { orgId: session.orgId }
        : { orgScope: "personal" };
    }
  }
  const hasOwnerOrgId = Object.prototype.hasOwnProperty.call(
    ownerContext,
    "orgId",
  );
  if (hasOwnerOrgId) {
    const orgId = normalizeId(ownerContext.orgId);
    if (orgId) return { orgId };
    return ownerContext.orgScope === "personal" ? { orgScope: "personal" } : {};
  }
  if (
    ownerContext.orgScope === "personal" ||
    hasExplicitPersonalOrgScope(options.event)
  ) {
    return { orgScope: "personal" };
  }

  let resolvedOrgId: string | undefined;
  let orgLookupFailure: Error | undefined;

  if (options.resolveOrgId) {
    resolvedOrgId = normalizeId(await options.resolveOrgId(options.event));
    await assertOrgScopeAvailable(options.event);
    if (hasExplicitPersonalOrgScope(options.event))
      return { orgScope: "personal" };
  } else {
    try {
      const { getSession } = await import("./auth.js");
      const session = await getSession(options.event);
      resolvedOrgId = normalizeId(session?.orgId);
      if (!session && isSessionResolutionUnavailable(options.event)) {
        orgLookupFailure = sessionResolutionUnavailableError();
      }
    } catch (error) {
      if (error instanceof ForbiddenError) throw error;
      orgLookupFailure ??= sessionResolutionFailure(error);
    }
    await assertOrgScopeAvailable(options.event);

    if (!resolvedOrgId) {
      let orgContext: Awaited<ReturnType<typeof getOrgContext>> | undefined;
      try {
        orgContext = await getOrgContext(options.event);
      } catch (error) {
        if (error instanceof ForbiddenError) throw error;
        orgLookupFailure ??= sessionResolutionFailure(error);
      }
      await assertOrgScopeAvailable(options.event);
      resolvedOrgId = normalizeId(orgContext?.orgId);
      if (
        !resolvedOrgId &&
        !orgLookupFailure &&
        ownerContext.owner &&
        !ownerContext.anonymous &&
        normalizeId(orgContext?.email)?.toLowerCase() ===
          ownerContext.owner.trim().toLowerCase()
      ) {
        return { orgScope: "personal" };
      }
    }
  }

  if (!resolvedOrgId && ownerContext.owner && !ownerContext.anonymous) {
    try {
      const scope = await resolveOrgScopeForEmail(ownerContext.owner);
      if (scope.status === "organization") {
        resolvedOrgId = normalizeId(scope.orgId);
      } else if (scope.status === "unknown") {
        orgLookupFailure ??= sessionResolutionFailure(scope.cause);
      } else if (!orgLookupFailure) {
        return { orgScope: "personal" };
      }
    } catch (error) {
      if (error instanceof ForbiddenError) throw error;
      orgLookupFailure ??= sessionResolutionFailure(error);
    }
  }

  if (resolvedOrgId) return { orgId: resolvedOrgId };
  if (orgLookupFailure) throw orgLookupFailure;
  if (ownerContext.owner && !ownerContext.anonymous) {
    return { orgScope: "personal" };
  }
  return {};
}

export async function resolveAgentRunRequestContext(options: {
  event: H3Event;
  ownerContext: AgentRunOwnerContext;
  resolveOrgId?: OrgIdResolver;
  isBackgroundWorker?: boolean;
}): Promise<RequestContext> {
  const { orgId, orgScope } = await resolveAgentRunOrgScope(options);
  const timezone = readAgentRunTimezone(options.event);
  const locale = readAgentRunLocale(options.event);
  const browserSessionId = options.isBackgroundWorker
    ? readDurableBrowserSessionId(options.event)
    : readBrowserSessionIdHeader(options.event);
  const browserTabId = readBrowserTabIdHeader(options.event);
  const identitySessionToken = getRequestIdentitySessionToken(
    options.event,
    options.ownerContext.owner,
  );
  const clientPlatform = readAnalyticsClientPlatformHeader(options.event);
  const isSyntheticTraffic = readSyntheticTrafficHeader(options.event);
  const waitUntil = requestWaitUntil(options.event);
  const durableBody = options.isBackgroundWorker
    ? (eventContext(options.event as EventWithAgentRunContext)[
        "__agentChatBackgroundBody"
      ] as Record<string, unknown> | undefined)
    : undefined;
  const durableRequestContext = durableBody?.[AGENT_CHAT_REQUEST_CONTEXT_FIELD];
  const durableOrigin =
    durableRequestContext &&
    typeof durableRequestContext === "object" &&
    !Array.isArray(durableRequestContext) &&
    typeof (durableRequestContext as Record<string, unknown>).requestOrigin ===
      "string"
      ? (durableRequestContext as Record<string, string>).requestOrigin
      : undefined;
  // A durable worker's request is server-to-server, so the browser's zone only
  // arrives through the payload captured when the turn was admitted.
  const durableTimezone =
    durableRequestContext &&
    typeof durableRequestContext === "object" &&
    !Array.isArray(durableRequestContext)
      ? normalizeAgentRunTimezone(
          (durableRequestContext as Record<string, unknown>).timezone,
        )
      : undefined;
  const durableLocale =
    durableRequestContext &&
    typeof durableRequestContext === "object" &&
    !Array.isArray(durableRequestContext)
      ? parseRequestLocale(
          (durableRequestContext as Record<string, unknown>).locale,
        )
      : undefined;
  const run = {
    ...(options.isBackgroundWorker ? { isBackgroundWorker: true } : {}),
    ...(waitUntil ? { waitUntil } : {}),
  };
  return {
    userEmail: options.ownerContext.owner,
    ...(options.ownerContext.authUserId
      ? { authUserId: options.ownerContext.authUserId }
      : {}),
    ...(orgScope === "personal" ? { orgScope: "personal" as const } : {}),
    ...(options.ownerContext.anonymous ? { agentRunAnonymous: true } : {}),
    ...(options.ownerContext.anonymous && !orgId
      ? { defaultAgentEngineScope: "deployment" as const }
      : {}),
    ...(options.ownerContext.identityAuthenticatedAtMs !== undefined
      ? {
          identityAuthenticatedAtMs:
            options.ownerContext.identityAuthenticatedAtMs,
        }
      : {}),
    ...(identitySessionToken ? { identitySessionToken } : {}),
    userName: options.ownerContext.name,
    orgId,
    timezone: timezone ?? durableTimezone,
    ...((locale ?? durableLocale) ? { locale: locale ?? durableLocale } : {}),
    ...(browserSessionId ? { browserSessionId } : {}),
    ...(clientPlatform ? { clientPlatform } : {}),
    ...(isSyntheticTraffic ? { isSyntheticTraffic: true } : {}),
    requestOrigin: options.isBackgroundWorker
      ? durableOrigin
      : getForwardedRequestOrigin(options.event),
    isLoopbackRequest: options.isBackgroundWorker
      ? false
      : isLoopbackRequest(options.event),
    isDirectLoopbackRequest: options.isBackgroundWorker
      ? false
      : isDirectLoopbackRequest(options.event),
    ...(browserTabId ? { run: { ...run, browserTabId } } : {}),
    ...(!browserTabId && Object.keys(run).length > 0 ? { run } : {}),
  };
}

export async function runWithAgentRunContext<T>(
  options: {
    event: H3Event;
    ownerContext: AgentRunOwnerContext;
    resolveOrgId?: OrgIdResolver;
    isBackgroundWorker?: boolean;
  },
  fn: () => T | Promise<T>,
): Promise<T> {
  const requestContext = await resolveAgentRunRequestContext(options);
  if (!getAppConfig().agent.interactiveChatTurns)
    return await runWithRequestContext(requestContext, fn);
  const turnGrant = options.isBackgroundWorker
    ? (options.event.context[VERIFIED_TURN_GRANT_CONTEXT_KEY] as
        | ProviderTurnGrant
        | undefined)
    : undefined;
  const interactive =
    !options.isBackgroundWorker &&
    (await isOwnerBrowserTurn(options.event, options.ownerContext));
  return await runWithRequestContext(requestContext, () =>
    runWithProviderInteractiveScope(interactive, fn, {
      action: false,
      ...(turnGrant ? { turnGrant } : {}),
    }),
  );
}

export { VERIFIED_TURN_GRANT_CONTEXT_KEY } from "../agent/durable-turn-grant.js";

/**
 * A chat turn counts as interactive only when the signed-in owner sent it from
 * this app's own page: a cookie session (no bearer token), same-origin browser
 * evidence, and not a speculative prefetch.
 */
async function isOwnerBrowserTurn(
  event: H3Event,
  ownerContext: AgentRunOwnerContext,
): Promise<boolean> {
  if (
    ownerContext.anonymous ||
    getHeader(event, "authorization") ||
    getMethod(event) !== "POST" ||
    !hasSameOriginBrowserEvidence(event) ||
    /prefetch/i.test(
      `${getHeader(event, "purpose") ?? ""} ${getHeader(event, "sec-purpose") ?? ""}`,
    )
  )
    return false;
  const { getBrowserCookieSession } = await import("./auth.js");
  const session = await getBrowserCookieSession(event);
  return (
    session?.email.trim().toLowerCase() ===
    ownerContext.owner.trim().toLowerCase()
  );
}
