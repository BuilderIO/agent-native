import { actionArgumentsHash } from "../action-arguments-identity.js";
import type { AgentActionScope } from "../agent/types.js";
import { registerViewportModeProbe } from "../application-state/navigate-write-guard.js";
import type { TrackingEventScope } from "../observability/tracing.js";
import { registerBackgroundWorkerProbe } from "../provider-api/interactive-scope.js";
import type { ContextStatus } from "../shared/context-status.js";
import type { FirstRunBuilderCreditsV2RequestAssignment } from "../shared/first-run-builder-credits-experiment.js";
import type { ReasoningEffort } from "../shared/reasoning-effort.js";
import {
  normalizeViewportMode,
  type ViewportMode,
} from "../shared/viewport-mode.js";
import type { SignupAttributionContext } from "./attribution.js";
import type { RequestMemo } from "./request-memo.js";

export { normalizeViewportMode, type ViewportMode };

type AsyncLocalStorageLike<T> = {
  getStore(): T | undefined;
  run<R>(store: T, callback: () => R): R;
};

type AsyncLocalStorageCtor = new <T>() => AsyncLocalStorageLike<T>;

class StackAsyncLocalStorage<T> implements AsyncLocalStorageLike<T> {
  private readonly stack: T[] = [];

  getStore(): T | undefined {
    return this.stack.at(-1);
  }

  run<R>(store: T, callback: () => R): R {
    this.stack.push(store);
    try {
      const result = callback();
      const maybePromise = result as unknown as
        | { finally?: (callback: () => void) => unknown }
        | undefined;
      if (maybePromise && typeof maybePromise.finally === "function") {
        return maybePromise.finally(() => {
          this.stack.pop();
        }) as R;
      }
      this.stack.pop();
      return result;
    } catch (error) {
      this.stack.pop();
      throw error;
    }
  }
}

function getAsyncLocalStorageCtor(): AsyncLocalStorageCtor | undefined {
  if (
    typeof window !== "undefined" ||
    typeof process === "undefined" ||
    !process.versions?.node ||
    typeof process.getBuiltinModule !== "function"
  ) {
    return undefined;
  }
  return process.getBuiltinModule("node:async_hooks")?.AsyncLocalStorage as
    | AsyncLocalStorageCtor
    | undefined;
}

const AsyncLocalStorageCtor = getAsyncLocalStorageCtor();

function processEnv(name: string): string | undefined {
  if (typeof process === "undefined") return undefined;
  return process.env?.[name];
}

/**
 * The tab a request from no browser tab acts on for tab-scoped app state:
 * a tab explicitly requested by `x-agent-native-browser-tab`, the tab of this
 * app the user used last, or none used recently.
 */
export type BrowserTabTarget =
  | { kind: "requested"; tabId: string }
  | { kind: "last-used"; tabId: string; usedAt: number }
  | { kind: "unavailable" };

export interface BrowserTabTargetSlot {
  /** Looks the tab up once; later calls get the same answer. */
  resolve(): Promise<BrowserTabTarget>;
  /** Set once something in the request has asked for the tab. */
  resolved?: BrowserTabTarget;
}

export interface RequestRunContext {
  waitUntil?: (promise: Promise<unknown>) => void;
  requestOrigin?: string;
  /** The browser tab the request came from. */
  browserTabId?: string;
  /**
   * For an MCP or A2A call from no tab: the tab whose tab-scoped app state
   * (navigation, navigate commands, selection) the call reads and writes.
   * Unlike `browserTabId`, it doesn't make the call that tab's own, so the tab
   * still sees the call's changes as someone else's.
   */
  browserTabTarget?: BrowserTabTargetSlot;
  /**
   * Whether a cross-app request is acting on the visible foreground viewport
   * or running a background lookup that must not hijack foreground navigation.
   */
  viewportMode?: ViewportMode;
  chatScope?: {
    type: string;
    id: string;
    label?: string;
  } | null;
  owner?: string;
  userApiKey?: string;
  userApiKeyEnvVar?: string;
  threadId?: string;
  contextLeaveOut?: ReadonlySet<string>;
  runId?: string;
  systemPrompt?: string;
  engine?: import("../agent/engine/types.js").AgentEngine;
  model?: string;
  /** The run's resolved thinking effort; unset when the model takes none. */
  reasoningEffort?: ReasoningEffort;
  allowedActionNames?: readonly string[];
  actionScope?: Readonly<AgentActionScope>;
  appAuthorization?: {
    appId: string;
    roles: string[];
    permissions: Record<string, string[]>;
  } | null;
  hostedHarnessRuntime?: "claude-code" | "codex" | "pi" | "opencode";
  isBackgroundWorker?: boolean;
  analyticsJevPrefetch?: {
    preloadedReferenceCount: number;
  };
  /** Whether the pre-model reference prefetch and screen grounding reached the model. */
  contextStatus?: { prefetch?: ContextStatus; screen?: ContextStatus };
  /** Current user text used to rank reachable workspace apps for this turn. */
  appDiscoveryQuery?: string;
  /** When optional pre-model context (references, app discovery) stops being awaited. */
  contextPrefetchDeadlineAt?: number;
  /** Privacy-safe app discovery result diagnostics for the current run. */
  appDiscoverySelection?: {
    status: "selected" | "no-match" | "unavailable" | "failed" | "timed_out";
    directoryStatus:
      | "available"
      | "unavailable"
      | "forbidden"
      | "setup-required";
    selectedIds: string[];
    latencyMs: number;
  };
  toolCalls?: Array<{ name: string; input: unknown }>;
  toolResults?: Array<{ name: string; content: string; isError: boolean }>;
  extensionContentReads?: Record<string, string>;
  extensionExcerptReads?: Record<string, true>;
  toolSearchReads?: Record<
    string,
    { totalTools: number; resultNames: string[] }
  >;
  /** Signup-time question-intake assignment loaded for this authenticated run. */
  questionIntakeExperimentAssignment?: {
    authUserId: string;
    experimentId: string;
    variantId: "control" | "no_questions";
  };
  /** Tools unavailable to the current agent run and its tool-search surface. */
  excludedActionNames?: readonly string[];
}

export interface AnStudioOwner {
  email: string;
  orgId: string | null;
}

export interface AnStudioKey {
  privateKey: string;
  spaceId: string;
  builderUserId: string;
}

export interface AnStudioRequestContext {
  owner: AnStudioOwner;
  anUserId: string;
  /** Replaced in place when Builder refuses the key as inactive. */
  key: AnStudioKey;
}

export interface RequestContext {
  /** Set by the action HTTP boundary after cookie-session and UI-capability proof. */
  provenUiRequest?: boolean;
  /**
   * Set by the action HTTP boundary when the app's own page sent the request,
   * proven or not. For analytics labels only; it never authorizes anything.
   */
  appPageRequest?: boolean;
  /**
   * The id the server stamps on this request's response, so a failure captured
   * anywhere in the request names the id the person sees on screen.
   */
  requestId?: string;
  isSyntheticTraffic?: boolean;
  mcpRequestId?: string;
  userEmail?: string;
  /** Provenance for a cross-app identity; org-member grants only member-level org role. */
  a2aIdentityAssurance?: "user" | "organization" | "org-member";
  /** Keep data-source credentials within the selected org, not the user. */
  credentialScope?: "org";
  /** Storage-only org selection; null prevents an active-org fallback. */
  builderStorageCredentialOrgId?: string | null;
  /**
   * Personal runs only: the org whose AI provider keys back `userEmail` alone
   * when they have none. `orgId` must stay unset so data and sharing stay personal.
   */
  providerKeyOrg?: { orgId: string; userEmail: string };
  /** Provenance set only after a stored org service token is verified. */
  verifiedServiceIdentity?: { userEmail: string; orgId: string };
  /**
   * Set only after the receiver confirmed that the person who tagged a chat
   * bot in a channel is a member of `orgId`. The channel's shared account
   * (`userEmail`) then gets member-level access in that org and no more.
   */
  verifiedChannelMember?: {
    userEmail: string;
    orgId: string;
    requesterEmail: string;
  };
  identityAuthenticatedAtMs?: number;
  identitySessionToken?: string;
  /** Signed MCP credential issue time, used to revoke derived widget grants. */
  mcpCredentialIssuedAtMs?: number | null;
  /** OAuth scopes of the MCP caller, preserved for forwarded Dispatch actions. */
  mcpOAuthScopes?: string[] | null;
  authUserId?: string;
  /** The design owner whose Studio key every Builder call in this context uses. */
  anStudio?: AnStudioRequestContext;
  agentRunAnonymous?: boolean;
  userName?: string;
  orgId?: string;
  orgScope?: "personal";
  /** `approvalNoticeId` of the notice the owner read when they approved this call. */
  approvedNoticeId?: string;
  /** Explicitly selects deployment-wide agent defaults for shared no-org jobs. */
  defaultAgentEngineScope?: "deployment";
  /**
   * Narrow authorization capability verified from an embed session. This is
   * deliberately separate from user identity: capability-only sessions must
   * not satisfy account-backed auth or inherit the ticket owner's privileges.
   */
  authCapability?: string;
  /** Ticket identity for a signed embed capability; never a user identity. */
  capabilitySessionId?: string;
  timezone?: string;
  /** The locale the requesting UI resolved; a supported locale code only. */
  locale?: string;
  /** Date calculation default, not a detected or persistable user preference. */
  dateTimezoneFallback?: "UTC";
  /**
   * The caller's browser analytics session id, when the request came from a
   * page. Emitted as PostHog's `$session_id` so agent traces join to session
   * replay; never used for authorization.
   */
  browserSessionId?: string;
  trackingScope?: TrackingEventScope;
  /** Shared by every context nested in one request; see `requestMemoKey`. */
  requestMemo?: RequestMemo;
  /**
   * Browser attribution captured before a Better Auth signup crosses into its
   * async user-create hook. Analytics-only; never used for authorization.
   */
  signupAttribution?: SignupAttributionContext;
  signupOrigin?: import("./attribution.js").SignupOrigin;
  clientPlatform?: import("../shared/analytics-platform.js").AnalyticsClientPlatform;
  /**
   * Set only after the authenticated first-run route confirms the v2 flag is
   * enabled; tracking uses it to tag the four durable experiment events.
   */
  firstRunBuilderCreditsV2Assignment?: FirstRunBuilderCreditsV2RequestAssignment;
  authContextAccessed?: boolean;
  requestOrigin?: string;
  federationMembershipValidated?: boolean;
  /** Resolves embed authority independently of the origin used for MCP links. */
  resolveEmbedRequestOrigin?: () => string;
  /**
   * True when the request's real socket peer is loopback, captured by the
   * action-route handler while the h3 event is still in scope (nothing below
   * that layer can see the event). Derived from `getRequestIP()` WITHOUT
   * `x-forwarded-for`, so a remote client cannot set it via headers.
   *
   * A local-dev gate only. A tunnel or reverse proxy that reaches the dev
   * server over loopback also presents as loopback, so this is necessary but
   * not sufficient on its own — pair it with something that scopes the blast
   * radius (a resource that is itself local-only, NODE_ENV, etc.).
   */
  isLoopbackRequest?: boolean;
  /** True only when this server received the request directly on 127.0.0.1. */
  isDirectLoopbackRequest?: boolean;
  isIntegrationCaller?: boolean;
  /**
   * Platform whose bot the integration adapter is answering through. Set only
   * while the adapter delivers a queued task's reply (see
   * `withBotReplyCredentials`), from the stored task, never from message,
   * job, automation or tool input, so the deployment's own bot credentials
   * reach the reply and not the agent's tools.
   */
  integrationReplyPlatform?: string;
  /** Only while a deployment admin checks an unclaimed bot in Channels. */
  integrationSetupPlatform?: string;
  /**
   * Inbound webhook verification runs as the channel config owner, but a
   * signing secret must come from the deployment or the owner's workspace,
   * never from a row the owner can write for themselves alone.
   */
  skipUserScopeSecrets?: boolean;
  integration?: {
    taskId: string;
    attempts?: number;
    incoming: import("../integrations/types.js").IncomingMessage;
    placeholderRef?: string;
    progressRef?: import("../integrations/types.js").PlatformRunProgressRef;
    installationId?: string;
    scopeId?: string;
    principalType?: "user" | "service";
    lineage?: {
      runId?: string;
      parentTaskId?: string;
      source?: {
        kind: string;
        platform?: string;
        id: string;
        url?: string;
      };
      network?: {
        protocol: "a2a" | "mcp" | "provider-api";
        id: string;
        peer?: string;
      };
    };
  };
  run?: RequestRunContext;
}

const EXPLICIT_PERSONAL_ORG_SCOPE_KEY = "__anExplicitPersonalOrgScope";
const VERIFIED_SERVICE_IDENTITY_EVENT_KEY = "__anVerifiedServiceIdentity";

type RequestContextEvent = { context?: Record<string, unknown> };

export function markVerifiedServiceIdentityForEvent(
  event: RequestContextEvent,
  identity: { userEmail: string; orgId: string },
): void {
  const context = (event.context ??= {});
  context[VERIFIED_SERVICE_IDENTITY_EVENT_KEY] = identity;
}

export function getVerifiedServiceIdentityFromEvent(
  event: RequestContextEvent,
): { userEmail: string; orgId: string } | undefined {
  const identity = event.context?.[VERIFIED_SERVICE_IDENTITY_EVENT_KEY] as
    | { userEmail?: unknown; orgId?: unknown }
    | undefined;
  const userEmail = identity?.userEmail;
  const orgId = identity?.orgId;
  if (
    typeof userEmail !== "string" ||
    !userEmail.trim() ||
    typeof orgId !== "string" ||
    !orgId.trim()
  ) {
    return undefined;
  }
  return { userEmail: userEmail.trim(), orgId: orgId.trim() };
}

const VERIFIED_MCP_CREDENTIAL_EVENT_KEY = "__anVerifiedMcpCredential";

/**
 * The request authenticated with an MCP credential this app verified, so an
 * action route records the call as MCP rather than as a person's HTTP call.
 */
export function markVerifiedMcpCredentialForEvent(
  event: RequestContextEvent,
  credential: { userEmail: string; oauthClientId?: string },
): void {
  const context = (event.context ??= {});
  context[VERIFIED_MCP_CREDENTIAL_EVENT_KEY] = credential;
}

export function getVerifiedMcpCredentialFromEvent(
  event: RequestContextEvent,
): { userEmail: string; oauthClientId?: string } | undefined {
  const credential = event.context?.[VERIFIED_MCP_CREDENTIAL_EVENT_KEY] as
    | { userEmail?: unknown; oauthClientId?: unknown }
    | undefined;
  const userEmail = credential?.userEmail;
  if (typeof userEmail !== "string" || !userEmail.trim()) return undefined;
  const oauthClientId = credential?.oauthClientId;
  return {
    userEmail: userEmail.trim(),
    ...(typeof oauthClientId === "string" && oauthClientId
      ? { oauthClientId }
      : {}),
  };
}

export function markExplicitPersonalOrgScope(event: {
  context?: Record<string, unknown>;
}): void {
  if (event.context) {
    event.context[EXPLICIT_PERSONAL_ORG_SCOPE_KEY] = true;
  }
}

export function hasExplicitPersonalOrgScope(event: {
  context?: Record<string, unknown>;
}): boolean {
  return event.context?.[EXPLICIT_PERSONAL_ORG_SCOPE_KEY] === true;
}

const REQUEST_IDENTITY_AUTH_TIME_KEY = "__anRequestIdentityAuthTime";

type RequestIdentityAuthTime = {
  email: string;
  authenticatedAtMs: number;
  sessionToken?: string;
};

export function markRequestIdentityAuthenticatedAtMs(
  event: { context?: Record<string, unknown> },
  email: string,
  authenticatedAtMs: number,
  sessionToken?: string,
): void {
  const normalizedEmail = email.trim().toLowerCase();
  if (
    !event.context ||
    !normalizedEmail ||
    !Number.isFinite(authenticatedAtMs)
  ) {
    return;
  }

  const existing = event.context[REQUEST_IDENTITY_AUTH_TIME_KEY] as
    | RequestIdentityAuthTime
    | undefined;
  event.context[REQUEST_IDENTITY_AUTH_TIME_KEY] = {
    email: normalizedEmail,
    authenticatedAtMs:
      existing?.email === normalizedEmail &&
      Number.isFinite(existing.authenticatedAtMs)
        ? Math.min(existing.authenticatedAtMs, authenticatedAtMs)
        : authenticatedAtMs,
    ...(existing?.email === normalizedEmail &&
    existing.authenticatedAtMs <= authenticatedAtMs
      ? existing.sessionToken
        ? { sessionToken: existing.sessionToken }
        : sessionToken
          ? { sessionToken }
          : {}
      : sessionToken
        ? { sessionToken }
        : {}),
  } satisfies RequestIdentityAuthTime;
}

export function getRequestIdentityAuthenticatedAtMs(
  event: { context?: Record<string, unknown> },
  email: string,
): number | undefined {
  const normalizedEmail = email.trim().toLowerCase();
  const identity = event.context?.[REQUEST_IDENTITY_AUTH_TIME_KEY] as
    | RequestIdentityAuthTime
    | undefined;
  return identity?.email === normalizedEmail &&
    Number.isFinite(identity.authenticatedAtMs)
    ? identity.authenticatedAtMs
    : undefined;
}

export function getRequestIdentitySessionToken(
  event: { context?: Record<string, unknown> },
  email: string,
): string | undefined {
  const normalizedEmail = email.trim().toLowerCase();
  const identity = event.context?.[REQUEST_IDENTITY_AUTH_TIME_KEY] as
    | RequestIdentityAuthTime
    | undefined;
  return identity?.email === normalizedEmail &&
    typeof identity.sessionToken === "string"
    ? identity.sessionToken
    : undefined;
}

const GLOBAL_KEY = "__agentNativeRequestContextAls" as const;
const OBSERVERS_KEY = "__agentNativeRequestContextObservers" as const;
const BOUNDARY_KEY = "__agentNativeRequestBoundaryInstalled" as const;
const CONTINUATION_LOCAL_KEY =
  "__agentNativeRequestContextContinuationLocal" as const;
type RequestContextObserver = (ctx: RequestContext) => void;
type GlobalWithRequestContext = typeof globalThis & {
  [GLOBAL_KEY]?: AsyncLocalStorageLike<RequestContext>;
  [OBSERVERS_KEY]?: RequestContextObserver[];
  [BOUNDARY_KEY]?: boolean;
  [CONTINUATION_LOCAL_KEY]?: boolean;
};
const globalRef = globalThis as GlobalWithRequestContext;
if (!globalRef[GLOBAL_KEY]) {
  globalRef[CONTINUATION_LOCAL_KEY] = Boolean(AsyncLocalStorageCtor);
  globalRef[GLOBAL_KEY] = AsyncLocalStorageCtor
    ? new AsyncLocalStorageCtor<RequestContext>()
    : new StackAsyncLocalStorage<RequestContext>();
}
if (!globalRef[OBSERVERS_KEY]) {
  globalRef[OBSERVERS_KEY] = [];
}
const als = globalRef[GLOBAL_KEY]!;
const observers = globalRef[OBSERVERS_KEY]!;

/**
 * Authorization state must never use the shared-stack compatibility fallback:
 * overlapping async requests are only isolated by native AsyncLocalStorage.
 */
export function assertRequestActionSurfaceIsolation(): void {
  if (globalRef[CONTINUATION_LOCAL_KEY] === true) return;
  throw new Error(
    "Request-scoped action surfaces require continuation-local request context storage; " +
      "this runtime only provides the non-isolated fallback.",
  );
}

/**
 * Names an `approvalNotice` without its text, so a page, a request or a context
 * can carry which notice the owner read.
 */
export function approvalNoticeId(notice: string): string {
  return actionArgumentsHash(notice);
}

/**
 * Whether `notice()` is what the owner read when they approved this call on an
 * A2A approval page; undefined when no page with a notice approved it. What the
 * notice describes can change after the approval, so an action that must act on
 * exactly that computes the notice again from the data it is about to use.
 */
export function matchesApprovedNotice(
  notice: () => string,
): boolean | undefined {
  const approved = getRequestContext()?.approvedNoticeId;
  return approved === undefined
    ? undefined
    : approved === approvalNoticeId(notice());
}

export function hasContinuationLocalRequestContext(): boolean {
  return globalRef[CONTINUATION_LOCAL_KEY] === true;
}

/**
 * Register a callback fired every time `runWithRequestContext` enters a new
 * scope. The hook runs INSIDE the AsyncLocalStorage scope, so observability
 * helpers that read the current isolation scope (e.g. Sentry) attach to the
 * right per-request context.
 *
 * Returned function unregisters the observer. Observers must never throw —
 * any error is swallowed so a misbehaving observer can't break the request
 * path.
 */
export function addRequestContextObserver(
  observer: RequestContextObserver,
): () => void {
  observers.push(observer);
  return () => {
    const i = observers.indexOf(observer);
    if (i !== -1) observers.splice(i, 1);
  };
}

export function runWithRequestContext<T>(
  ctx: RequestContext,
  fn: () => T | Promise<T>,
): T | Promise<T> {
  const inheritedContext = als.getStore();
  const inheritedSyntheticTraffic = inheritedContext?.isSyntheticTraffic;
  let context =
    ctx.isSyntheticTraffic === undefined &&
    inheritedSyntheticTraffic !== undefined
      ? { ...ctx, isSyntheticTraffic: inheritedSyntheticTraffic }
      : ctx;
  if (
    context.trackingScope === undefined &&
    inheritedContext?.trackingScope !== undefined
  ) {
    context = { ...context, trackingScope: inheritedContext.trackingScope };
  }
  if (
    context.requestMemo === undefined &&
    inheritedContext?.requestMemo !== undefined
  ) {
    context = { ...context, requestMemo: inheritedContext.requestMemo };
  }
  if (
    context.a2aIdentityAssurance === undefined &&
    inheritedContext?.a2aIdentityAssurance !== undefined
  ) {
    context = {
      ...context,
      a2aIdentityAssurance: inheritedContext.a2aIdentityAssurance,
    };
  }
  const inheritedChannelMember = inheritedContext?.verifiedChannelMember;
  if (
    context.verifiedChannelMember === undefined &&
    inheritedChannelMember &&
    context.userEmail?.trim().toLowerCase() ===
      inheritedChannelMember.userEmail &&
    context.orgId === inheritedChannelMember.orgId
  ) {
    context = { ...context, verifiedChannelMember: inheritedChannelMember };
  }
  const contextUserEmail = context.userEmail?.trim().toLowerCase();
  if (contextUserEmail) {
    const inheritedUserEmail = inheritedContext?.userEmail
      ?.trim()
      .toLowerCase();
    const inheritedAuthTime =
      typeof inheritedContext?.identityAuthenticatedAtMs === "number" &&
      Number.isFinite(inheritedContext.identityAuthenticatedAtMs)
        ? inheritedContext.identityAuthenticatedAtMs
        : undefined;
    const contextAuthTime =
      typeof context.identityAuthenticatedAtMs === "number" &&
      Number.isFinite(context.identityAuthenticatedAtMs)
        ? context.identityAuthenticatedAtMs
        : undefined;
    const inheritedMcpCredentialIssuedAtMs =
      inheritedUserEmail === contextUserEmail &&
      typeof inheritedContext?.mcpCredentialIssuedAtMs === "number" &&
      Number.isSafeInteger(inheritedContext?.mcpCredentialIssuedAtMs)
        ? inheritedContext.mcpCredentialIssuedAtMs
        : undefined;
    const contextMcpCredentialIssuedAtMs =
      typeof context.mcpCredentialIssuedAtMs === "number" &&
      Number.isSafeInteger(context.mcpCredentialIssuedAtMs)
        ? context.mcpCredentialIssuedAtMs
        : undefined;
    const clearMcpCredentialIssuedAt = context.mcpCredentialIssuedAtMs === null;
    const inheritedSessionToken =
      inheritedUserEmail === contextUserEmail &&
      typeof inheritedContext?.identitySessionToken === "string"
        ? inheritedContext.identitySessionToken
        : undefined;
    context = {
      ...context,
      identityAuthenticatedAtMs:
        inheritedUserEmail === contextUserEmail &&
        inheritedAuthTime !== undefined
          ? Math.min(inheritedAuthTime, contextAuthTime ?? inheritedAuthTime)
          : (contextAuthTime ?? Date.now()),
      ...(clearMcpCredentialIssuedAt
        ? { mcpCredentialIssuedAtMs: null }
        : inheritedMcpCredentialIssuedAtMs !== undefined ||
            contextMcpCredentialIssuedAtMs !== undefined
          ? {
              mcpCredentialIssuedAtMs:
                inheritedUserEmail === contextUserEmail &&
                inheritedMcpCredentialIssuedAtMs !== undefined
                  ? Math.min(
                      inheritedMcpCredentialIssuedAtMs,
                      contextMcpCredentialIssuedAtMs ??
                        inheritedMcpCredentialIssuedAtMs,
                    )
                  : contextMcpCredentialIssuedAtMs,
            }
          : {}),
      ...(context.identitySessionToken === undefined && inheritedSessionToken
        ? { identitySessionToken: inheritedSessionToken }
        : {}),
    };
  } else if (
    context.identityAuthenticatedAtMs !== undefined ||
    context.identitySessionToken !== undefined ||
    context.mcpCredentialIssuedAtMs !== undefined
  ) {
    const contextWithoutIdentityTime = { ...context };
    delete contextWithoutIdentityTime.identityAuthenticatedAtMs;
    delete contextWithoutIdentityTime.identitySessionToken;
    delete contextWithoutIdentityTime.mcpCredentialIssuedAtMs;
    context = contextWithoutIdentityTime;
  }
  if (
    context.run?.allowedActionNames !== undefined ||
    context.run?.actionScope !== undefined
  ) {
    assertRequestActionSurfaceIsolation();
  }
  return als.run(context, () => {
    if (observers.length > 0) {
      for (const obs of observers) {
        try {
          obs(ctx);
        } catch {
          // Observers must never break the request path.
        }
      }
    }
    return fn();
  });
}

export function runWithIsolatedRequestContext<T>(
  ctx: RequestContext,
  fn: () => T | Promise<T>,
): T | Promise<T> {
  assertRequestActionSurfaceIsolation();
  return als.run({}, () => runWithRequestContext(ctx, fn));
}

export function getRequestContext(): RequestContext | undefined {
  const store = als.getStore();
  markAuthContextAccess(store);
  return store;
}

/**
 * Call only after the Clips v2 feature flag evaluates on for this request.
 * The arm is derived from the verified auth id already in the request context.
 */
export function hasRequestContext(): boolean {
  return als.getStore() !== undefined;
}

export function markRequestBoundaryInstalled(): void {
  globalRef[BOUNDARY_KEY] = true;
}

export function hasRequestBoundary(): boolean {
  return globalRef[BOUNDARY_KEY] === true;
}

export function getAmbientUserEmail(): string | undefined {
  return processEnv("AGENT_USER_EMAIL");
}

export function getAmbientOrgId(): string | undefined {
  return processEnv("AGENT_ORG_ID");
}

const warnedAmbientIdentities = new Set<string>();

function warnAmbientIdentitySatisfiedRead(email: string): void {
  if (!hasRequestBoundary()) return;
  if (warnedAmbientIdentities.has(email)) return;
  warnedAmbientIdentities.add(email);
  console.warn(
    `[agent-native] getRequestUserEmail() found no request context and answered with the ambient ` +
      `AGENT_USER_EMAIL identity (${email}). This process serves HTTP requests, so a request-scoped ` +
      `read reaching the ambient identity is a bug: it authorizes the deploy env, not the signed-in ` +
      `user. Wrap the caller in runWithRequestContext({ userEmail }), or call getAmbientUserEmail() ` +
      `explicitly if the process identity really is what you mean.`,
  );
}

export function getRequestUserEmail(): string | undefined {
  const store = als.getStore();
  if (store !== undefined) {
    if (store.userEmail) markAuthContextAccess(store);
    return store.userEmail;
  }
  const ambient = processEnv("AGENT_USER_EMAIL");
  if (ambient) warnAmbientIdentitySatisfiedRead(ambient);
  return ambient;
}

export function getRequestUserName(): string | undefined {
  const store = als.getStore();
  if (store !== undefined) {
    if (store.userName) markAuthContextAccess(store);
    return store.userName;
  }
  return processEnv("AGENT_USER_NAME");
}

export function getRequestOrgId(): string | undefined {
  const store = als.getStore();
  if (store !== undefined) {
    if (store.orgId) markAuthContextAccess(store);
    return store.orgId;
  }
  return processEnv("AGENT_ORG_ID");
}

export function getRequestBuilderStorageCredentialOrgId():
  | string
  | null
  | undefined {
  const store = als.getStore();
  if (store?.builderStorageCredentialOrgId !== undefined) {
    markAuthContextAccess(store);
  }
  return store?.builderStorageCredentialOrgId;
}

export function getRequestAuthCapability(): string | undefined {
  const store = als.getStore();
  if (!store) return undefined;
  if (store.authCapability) markAuthContextAccess(store);
  return store.authCapability;
}

export function getRequestCapabilitySessionId(): string | undefined {
  const store = als.getStore();
  if (!store) return undefined;
  if (store.capabilitySessionId) markAuthContextAccess(store);
  return store.capabilitySessionId;
}

export function getRequestIsLoopback(): boolean {
  return als.getStore()?.isLoopbackRequest === true;
}

function markAuthContextAccess(ctx: RequestContext | undefined) {
  if (!ctx) return;
  // Recording context access must not execute identity accessors. Count a
  // present accessor conservatively as an auth read, without evaluating it.
  for (const key of [
    "userEmail",
    "userName",
    "orgId",
    "authCapability",
  ] as const) {
    const descriptor = Object.getOwnPropertyDescriptor(ctx, key);
    if (descriptor && (!("value" in descriptor) || descriptor.value)) {
      ctx.authContextAccessed = true;
      return;
    }
  }
}

export function hasAuthContextAccess(ctx: RequestContext | undefined): boolean {
  return Boolean(ctx?.authContextAccessed);
}

export function getRequestTimezone(): string | undefined {
  const store = als.getStore();
  if (store !== undefined) return store.timezone;
  return processEnv("AGENT_USER_TIMEZONE");
}

export function getRequestLocale(): string | undefined {
  return als.getStore()?.locale;
}

export function getRequestDateTimezone(): string | undefined {
  return getRequestTimezone() ?? als.getStore()?.dateTimezoneFallback;
}

export function isIntegrationCallerRequest(): boolean {
  return als.getStore()?.isIntegrationCaller === true;
}

export function getIntegrationRequestContext():
  | NonNullable<RequestContext["integration"]>
  | undefined {
  return als.getStore()?.integration;
}

export function getCredentialContext(): {
  userEmail: string;
  orgId: string | null;
  credentialScope?: "org";
} | null {
  const userEmail = getRequestUserEmail();
  if (!userEmail) return null;
  const store = als.getStore();
  return {
    userEmail,
    orgId: getRequestOrgId() ?? null,
    ...(store?.credentialScope === "org" ? { credentialScope: "org" } : {}),
  };
}

export function getRequestRunContext(): RequestRunContext | undefined {
  const store = als.getStore();
  if (!store) return undefined;
  return store.run;
}

export function ensureRequestRunContext(): RequestRunContext | undefined {
  const store = als.getStore();
  if (!store) return undefined;
  if (!store.run) store.run = {};
  return store.run;
}

registerBackgroundWorkerProbe(
  () => getRequestRunContext()?.isBackgroundWorker === true,
);
registerViewportModeProbe(() => getRequestRunContext()?.viewportMode);
