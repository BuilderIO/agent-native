import type { i18n as I18nInstance } from "i18next";
import { I18nContext } from "react-i18next";

import { ActionError, actionTransportError } from "./action-error.js";
export { ActionError } from "./action-error.js";

import {
  hashKey,
  CancelledError,
  isCancelledError,
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type {
  MutateOptions,
  MutationFunctionContext,
  Query,
  QueryClient,
  QueryKey,
  UseMutateAsyncFunction,
  UseMutateFunction,
  UseMutationOptions,
  UseMutationResult,
  UseQueryOptions,
} from "@tanstack/react-query";
import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { ACTION_BATCH_ACTION_NAME } from "../shared/action-batch.js";
import {
  ACTION_BROWSER_PERSIST_ALLOW,
  ACTION_BROWSER_PERSIST_HEADER,
} from "../shared/action-browser-persist.js";
import {
  ACTION_CHANGE_MARKER_FAILED,
  ACTION_CHANGE_MARKER_HEADER,
} from "../shared/action-change-marker-header.js";
import { UI_CAPABILITY_REQUIRED_ERROR_CODE } from "../shared/action-error-codes.js";
import { SLOW_ACTION_RESPONSE_MS } from "../shared/analytics-events.js";
import { ANALYTICS_CLIENT_PLATFORM_HEADER } from "../shared/analytics-platform.js";
import {
  PRIVATE_ACTION_SCOPE_HEADER,
  type PrivateActionScope,
} from "../shared/private-action-scope.js";
import {
  isHostSurfaceHidden,
  isSurfaceHidden,
} from "../shared/surface-visibility.js";
import {
  actionCircuitRemainingMs,
  actionErrorCode,
  actionErrorRetryAfterMs,
  actionErrorStatus,
  assertActionCircuitClosed,
  type ActionCircuitTrip,
  endsActionPolling,
  isActionCircuitOpenError,
  isTerminalActionError,
  recordActionFailure,
  resetActionFailureCircuit,
  resetActionFailureCircuits,
} from "./action-failure-circuit.js";
import { fetchActionGet } from "./action-get-batch.js";
import { trustedActionQueryCacheBindingPendingContext } from "./action-query-cache-context.js";
import {
  advanceMutationEpoch,
  readMutationEpoch,
  requestActionCacheFlush,
} from "./action-query-cache-mutation.js";
import {
  claimActionQueryForeground,
  finishActionQueryOpening,
  invalidateForegroundActionQueries,
  observeActionQuerySurface,
  refetchActionQueryInForeground,
} from "./action-query-foreground.js";
import {
  ACTION_RESOURCES_META_KEY,
  ACTION_SELF_REFRESHING_META_KEY,
  actionQueryAffectedByResources,
  type ActionScopedQuery,
} from "./action-query-scope.js";
import { getAnalyticsClientPlatform } from "./analytics-platform.js";
import { getOrCreateAnalyticsSessionId } from "./analytics-session.js";
import { trackEvent } from "./analytics.js";
import { agentNativePath } from "./api-path.js";
import {
  agentNativeApiDisabledReason,
  assertAgentNativeApiEnabled,
} from "./api-surface.js";
import { isAgentNativeDesktop } from "./auth/auth-page-helpers.js";
import { getBrowserTabId } from "./browser-tab-id.js";
import {
  clientBuildId,
  clientCompatibilityVersion,
  reloadForClientCompatibilityMismatch,
} from "./build-compatibility.js";
import {
  ensureEmbedAuthFetchInterceptor,
  isEmbedAuthActive,
} from "./embed-auth.js";
import {
  ACTION_KEEPALIVE_BODY_BUDGET_BYTES,
  reserveKeepaliveBytes,
} from "./keepalive-budget.js";
import {
  ProviderWriteFailedError,
  ProviderWritePendingError,
  subscribeProviderWriteCompletion,
} from "./provider-writes.js";
import { recordActionStart } from "./recorder.js";
import { currentRouteTemplate } from "./route-template.js";
import {
  currentSessionIdentity,
  currentPrivateActionScope,
  currentSessionScope,
  onSessionIdentityPublished,
  subscribeSessionIdentityPublished,
  subscribeSessionInvalidation,
  subscribeSessionScope,
} from "./session-identity.js";
import { retainFallbackToolDoneRefresh } from "./tool-done-refresh.js";
import { getUiLocale } from "./ui-locale.js";
import { recheckSessionAfterUnauthorized } from "./use-session.js";
import { reportWriteFailure } from "./write-failure-event.js";

export { actionErrorCode };

function actionPrefix(): string {
  return agentNativePath("/_agent-native/actions");
}

const DEFAULT_ACTION_TIMEOUT_MS = 60_000;

/** @internal shared with `classifyWriteFailure` */
export function isActionTimeout(error: unknown): boolean {
  return (
    !!error &&
    typeof error === "object" &&
    (error as { timedOut?: unknown }).timedOut === true
  );
}

function isRetryableActionStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503;
}

/** @internal exported for tests */
export function defaultActionQueryRetry(
  failureCount: number,
  error: unknown,
): boolean {
  if (isActionCircuitOpenError(error)) return false;
  if (isActionTimeout(error)) return false;
  if (isBrowserResourceExhaustion(error)) return false;
  // A named Retry-After is the server's answer; the failure circuit holds the
  // cooldown, so retrying inside it only repeats the refusal.
  if (actionErrorRetryAfterMs(error) !== undefined) return false;
  if (isTerminalActionError(error)) return false;
  if (isNetworkLevelFailure(error)) return failureCount < 1;

  const status = actionErrorStatus(error);
  if (status === undefined) {
    return !(error instanceof ActionError) && failureCount < 3;
  }

  return isRetryableActionStatus(status) && failureCount < 3;
}

/** @internal alias kept for existing specs. */
export const shouldRetryActionQueryForError = defaultActionQueryRetry;

function isBrowserResourceExhaustion(error: unknown): boolean {
  if (error instanceof ActionError)
    return isBrowserResourceExhaustion(error.cause);
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  return /ERR_INSUFFICIENT_RESOURCES|insufficient resources/i.test(message);
}

/** @internal shared with `classifyWriteFailure` */
export function isNetworkLevelFailure(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const status = (error as { status?: unknown }).status;
  if (error instanceof ActionError) {
    return (
      error.code === "network_error" &&
      (status === undefined ||
        (typeof status === "number" && status >= 200 && status < 300))
    );
  }
  return status === undefined && /^Action .+ failed: /.test(error.message);
}

/**
 * Default retry backoff for action queries. React Query's stock retryDelay
 * (1s → 2s → 4s) makes a failing query sit on a spinner for ~7s before the
 * error surfaces; interactive data fetches want failures visible fast. The
 * delay is jittered into the upper half of the step so clients that failed
 * together do not retry together.
 *
 * React Query passes the error as a second argument, so this takes no
 * randomness parameter.
 *
 * @internal exported for tests
 */
export function defaultActionQueryRetryDelay(failureCount: number): number {
  const step = Math.min(500 * 2 ** failureCount, 2_000);
  return Math.round(step / 2 + (Math.random() * step) / 2);
}

export function actionErrorMessage(error: unknown, fallback: string): string;
export function actionErrorMessage(error: unknown): string | undefined;
export function actionErrorMessage(
  error: unknown,
  fallback?: string,
): string | undefined {
  if (isActionCircuitOpenError(error)) {
    return actionErrorMessage(error.cause) ?? fallback;
  }
  if (error instanceof ActionError) {
    const cause = error.cause as { actionMessage?: string } | undefined;
    return cause?.actionMessage ?? error.catalogMessage ?? fallback;
  }
  const value = (error as { actionMessage?: unknown } | undefined)
    ?.actionMessage;
  return typeof value === "string" ? value : fallback;
}

// ---------------------------------------------------------------------------
// Action type registry — augmented by generated code
// ---------------------------------------------------------------------------

/**
 * Action type registry. This interface is empty by default and gets augmented
 * by the auto-generated `.generated/action-types.d.ts` file. When augmented,
 * it maps action names to their parameter and return types, enabling
 * end-to-end type safety for `useActionQuery` and `useActionMutation`.
 */
declare global {
  interface AgentNativeActionRegistry {}
}

export interface ActionRegistry extends AgentNativeActionRegistry {}

type ActionName = keyof ActionRegistry extends never
  ? string
  : (keyof ActionRegistry & string) | (string & {});

type ActionResult<T extends string> = T extends keyof ActionRegistry
  ? ActionRegistry[T] extends { result: infer R }
    ? R
    : any
  : any;

type ActionParams<T extends string> = T extends keyof ActionRegistry
  ? ActionRegistry[T] extends { params: infer P }
    ? P
    : Record<string, any>
  : Record<string, any>;

export type ClientActionMethod = "GET" | "POST" | "PUT" | "DELETE";

function pauseSurfaceRead(method: string): boolean {
  if (!isSurfaceHidden()) return false;
  if (
    method !== "GET" ||
    isHostSurfaceHidden() ||
    !isAgentNativeDesktop() ||
    typeof Document === "undefined" ||
    document.documentElement.dataset.agentNativeHostChat !== "desktop" ||
    !Object.hasOwn(document, "visibilityState")
  )
    return true;

  // Electron shadows the guest's visibility with the window's. A captured
  // pane can still be rendering. Keep foreground attribution on the window.
  const visibility = Object.getOwnPropertyDescriptor(
    Document.prototype,
    "visibilityState",
  );
  return visibility?.get?.call(document) !== "visible";
}

export function actionQueryDescriptor<TName extends ActionName>(
  actionName: TName,
  params?: ActionParams<TName>,
  options?: {
    queryKeyScope?: readonly unknown[] | undefined;
    resources?: readonly string[] | undefined;
    meta?: Record<string, unknown> | undefined;
  },
): { queryKey: QueryKey; meta?: Record<string, unknown> | undefined } {
  return {
    queryKey: ["action", actionName, params, ...(options?.queryKeyScope ?? [])],
    meta: options?.resources
      ? { ...options.meta, [ACTION_RESOURCES_META_KEY]: options.resources }
      : options?.meta,
  };
}

export interface ClientActionCallOptions {
  /** Bind imperative calls to an isolated app catalog; hooks bind their provider automatically. */
  errorI18n?: I18nInstance | undefined;
  method?: ClientActionMethod;
  signal?: AbortSignal;
  timeoutMs?: number;
  headers?: Record<string, string>;
  beforeSend?: () => Promise<void>;
  /** Set when the action is declared `uiOnly`, so its first request carries the UI capability. */
  uiOnly?: boolean;
  /** Disable only the transport's capability-recovery resend; outer retry policies are separate. */
  retryUiCapability?: boolean;
  /** Sees each HTTP response, e.g. to pass to `recordActionQueryBrowserPersist`. */
  onResponse?: (response: Response) => void;
  /** Opt a write in or out of the keepalive default that survives a reload. */
  keepalive?: boolean;
  priority?: RequestPriority;
}

function resolveUserTimezone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

export function serializeActionQueryParams(
  params: Record<string, any>,
): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    appendActionQueryParam(qs, key, value);
  }
  return qs.toString();
}

function appendActionQueryParam(
  qs: URLSearchParams,
  key: string,
  value: unknown,
) {
  if (value === null || value === undefined) return;
  if (Array.isArray(value)) {
    for (const item of value) {
      appendActionQueryParam(qs, `${key}[]`, item);
    }
    return;
  }
  if (typeof value === "object") {
    qs.append(key, JSON.stringify(value));
    return;
  }
  qs.append(key, String(value));
}

/** Browsers drop a keepalive request whose body is over 64 KiB; stay under it. */
export const KEEPALIVE_BODY_LIMIT_BYTES = 60 * 1024;

export interface ActionFetchOptions {
  errorI18n?: I18nInstance | undefined;
  signal?: AbortSignal;
  timeoutMs?: number;
  keepalive?: boolean;
  serializedBody?: string;
  responseType?: "blob";
  includeRequestSource?: boolean;
  headers?: Record<string, string>;
  beforeSend?: () => Promise<void>;
  uiOnly?: boolean;
  /** Disable only the transport's capability-recovery resend; outer retry policies are separate. */
  retryUiCapability?: boolean;
  priority?: RequestPriority;
}

type InternalActionFetchOptions = ActionFetchOptions & {
  onResponse?: (response: Response) => void;
  onPrivateError?: (metadata: PrivateActionErrorMetadata) => void;
  privateErrorSchema?: PrivateActionMutationOptions["privateErrorSchema"];
  visibleOnly?: boolean;
  uiCapabilityRetry?: boolean;
  /** A GET that may share one request with the other GETs in its tick. */
  batch?: boolean;
  batchGroup?: string;
  /** Internal: never retain a private request body beyond transport handoff. */
  privateInput?: boolean;
  /** Internal: this read was already re-sent with the method the action declared. */
  methodFallback?: boolean;
};

// The server's capability lives 10 minutes; re-mint a minute early so a call
// never leaves with a capability that expires in flight.
const UI_CAPABILITY_REUSE_MS = 9 * 60_000;
// Every signed-in write waits on the shared mint, so a mint that never answers
// must settle on its own instead of holding writes until their own timeouts.
const UI_CAPABILITY_MINT_TIMEOUT_MS = 10_000;

let uiCapabilityRequest: Promise<void> | undefined;
let uiCapabilityRequestIdentity: string | null | undefined;
let abortUiCapabilityRequest: (() => void) | undefined;

// The capability is the Set-Cookie header, so the mint is answered by its
// status. Its body must still be read, or the request stays open and the page
// never reaches network idle, and a cancelled body is reported as an aborted
// request. A slow or failing read must neither hold the mint nor turn a
// granted capability into a failure.
function releaseMintBody(res: Response): void {
  try {
    res.arrayBuffer().catch(() => {
      // coercion-ok: the status already answered; a failed read only releases the response.
    });
  } catch {
    // coercion-ok: a read that cannot start leaves nothing to release; the status already answered.
  }
}
let uiCapability: { identity: string | null | undefined; at: number } | null =
  null;
// Counts session changes, so a mint still in flight when the session changes
// (a sign-out, or another account or org) neither keeps its answer nor serves
// the callers that come after.
let uiCapabilityGeneration = 0;
// The account and org of the last published session. The remembered
// capability is tied to it, so a reload in another org doesn't reuse it.
let publishedSessionScope: string | null | undefined;

// The capability is a cookie the browser keeps across reloads, so the tab
// remembers when it minted one and a reload inside the reuse window skips the
// mint. A cookie that went away anyway costs one retry: the server answers
// `ui_capability_required` and the write re-mints.
function uiCapabilityStorageKey(): string {
  return `agent-native:ui-capability:${agentNativePath("/_agent-native/ui-capability")}`;
}

function identityFingerprint(identity: string): string {
  const scope = publishedSessionScope ?? identity;
  let hash = 0x811c9dc5;
  for (let index = 0; index < scope.length; index += 1) {
    hash ^= scope.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

function readRememberedUiCapability(identity: string): number | undefined {
  try {
    const raw = globalThis.sessionStorage.getItem(uiCapabilityStorageKey());
    if (!raw) return undefined;
    const remembered = JSON.parse(raw) as { identity?: unknown; at?: unknown };
    return remembered.identity === identityFingerprint(identity) &&
      typeof remembered.at === "number"
      ? remembered.at
      : undefined;
  } catch {
    // coercion-ok: storage that can't be read means nothing is remembered,
    // and the next write mints as it would have on a first load.
    return undefined;
  }
}

function rememberUiCapability(identity: string, at: number): void {
  try {
    globalThis.sessionStorage.setItem(
      uiCapabilityStorageKey(),
      JSON.stringify({ identity: identityFingerprint(identity), at }),
    );
  } catch {
    // coercion-ok: storage that is full, blocked or missing (outside a browser)
    // only costs the mint after a reload; the in-memory capability still applies.
  }
}

function hasFreshUiCapability(): boolean {
  const identity = currentSessionIdentity();
  if (uiCapability === null && typeof identity === "string") {
    const at = readRememberedUiCapability(identity);
    if (at !== undefined) uiCapability = { identity, at };
  }
  return (
    uiCapability !== null &&
    uiCapability.identity === identity &&
    Date.now() - uiCapability.at < UI_CAPABILITY_REUSE_MS
  );
}

/** Drop the remembered capability so the next call that needs one mints it. */
export function forgetUiActionCapability(): void {
  uiCapability = null;
  try {
    globalThis.sessionStorage.removeItem(uiCapabilityStorageKey());
  } catch {
    // coercion-ok: storage that can't be reached holds nothing to forget.
  }
}

// A mint in flight when the session changes was sent with the old session's
// cookies, and the capability cookie it sets has one name for every session.
// Aborting it keeps that cookie from replacing the new session's: a response
// cut off before its headers sets no cookie, and one whose headers arrived
// first set it before the new session's mint was sent.
function abandonUiCapabilityMint(): void {
  uiCapabilityGeneration += 1;
  abortUiCapabilityRequest?.();
  abortUiCapabilityRequest = undefined;
  uiCapabilityRequest = undefined;
}

class UiCapabilityIdentityError extends Error {
  constructor() {
    super("The signed-in session changed while waiting for the UI capability.");
    this.name = "UiCapabilityIdentityError";
  }
}

function waitForUiCapabilityMint(
  request: Promise<void>,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      signal?.removeEventListener("abort", onAbort);
      reject(signal?.reason);
    };
    if (signal?.aborted) return reject(signal.reason);
    signal?.addEventListener("abort", onAbort, { once: true });
    void request
      .then(
        () => undefined,
        () => undefined,
      )
      .then(resolve)
      .finally(() => signal?.removeEventListener("abort", onAbort));
  });
}

// The mint is shared by concurrent callers, so one caller's abort rejects only
// its own wait and never cancels the request the others are waiting on.
function ensureUiActionCapability(signal?: AbortSignal): Promise<void> {
  if (hasFreshUiCapability()) return Promise.resolve();
  const identity = currentSessionIdentity();
  // A pending mint was sent with the cookies of the session that started it.
  // Another identity waiting on it would act under that session's capability.
  if (uiCapabilityRequest && uiCapabilityRequestIdentity !== identity) {
    const scope = currentSessionScope();
    return waitForUiCapabilityMint(uiCapabilityRequest, signal).then(() => {
      if (currentSessionScope() !== scope) {
        throw new UiCapabilityIdentityError();
      }
      return ensureUiActionCapability(signal);
    });
  }
  if (!uiCapabilityRequest) {
    uiCapabilityRequestIdentity = identity;
    uiCapabilityRequest = mint();
  }
  const request = uiCapabilityRequest;
  function mint(): Promise<void> {
    const generation = uiCapabilityGeneration;
    const controller =
      typeof AbortController === "undefined" ? null : new AbortController();
    abortUiCapabilityRequest = () => controller?.abort();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedOut = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        controller?.abort();
        reject(new Error("Timed out establishing the browser UI capability."));
      }, UI_CAPABILITY_MINT_TIMEOUT_MS);
    });
    const response = fetch(agentNativePath("/_agent-native/ui-capability"), {
      credentials: "same-origin",
      cache: "no-store",
      signal: controller?.signal,
    })
      .catch((error: unknown) => {
        throw actionTransportError(error);
      })
      .then((res) => {
        releaseMintBody(res);
        if (!res.ok) {
          throw actionTransportError(
            new Error("Could not establish the browser UI capability."),
            res,
          );
        }
        if (generation !== uiCapabilityGeneration) return;
        uiCapability = { identity, at: Date.now() };
        if (typeof identity === "string") {
          rememberUiCapability(identity, uiCapability.at);
        }
      });
    const settled: Promise<void> = Promise.race([response, timedOut]).finally(
      () => {
        clearTimeout(timer);
        if (uiCapabilityRequest === settled) {
          uiCapabilityRequest = undefined;
          abortUiCapabilityRequest = undefined;
        }
      },
    );
    return settled;
  }
  if (!signal) return request;
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    if (signal.aborted) return onAbort();
    signal.addEventListener("abort", onAbort, { once: true });
    request
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", onAbort));
  });
}

// A page that sends action writes as soon as it opens (a Content document) can
// ask for the mint early, so it overlaps the page's reads instead of holding
// its first write. Other pages mint on their first write, as before, so a
// visit that never writes doesn't make the request.
let uiCapabilityWanted = false;

function mintWantedUiCapability(): void {
  if (
    !uiCapabilityWanted ||
    typeof window === "undefined" ||
    agentNativeApiDisabledReason() ||
    isEmbedAuthActive() ||
    typeof currentSessionIdentity() !== "string" ||
    hasFreshUiCapability()
  ) {
    return;
  }
  ensureUiActionCapability().catch(() => {
    // The first write that needs the capability mints it again.
  });
}

/**
 * Mint the UI write capability now, or as soon as a signed-in session is
 * known, for a page that is about to send action writes. Pages that don't call
 * this mint on their first write.
 */
export function prepareUiActionCapability(): void {
  uiCapabilityWanted = true;
  mintWantedUiCapability();
}

onSessionIdentityPublished((scope) => {
  const previous = publishedSessionScope;
  publishedSessionScope = scope;
  // A capability minted for a session that signed out, or for another account
  // or org, isn't this session's to reuse.
  if (
    scope === null ||
    (previous !== undefined && previous !== null && previous !== scope)
  ) {
    abandonUiCapabilityMint();
    forgetUiActionCapability();
  }
  mintWantedUiCapability();
});

/**
 * Writes and interactive reads from the signed-in app carry the UI capability,
 * so an action needing approval runs on its first request instead of failing once and
 * retrying. The mint waits for a known signed-in session: a public page or an
 * embed has none to mint from, and its writes go out as they are. A failed
 * mint never holds these requests back; the server decides what they may do.
 * A keepalive write never waits on a mint: it is sent as the page goes away,
 * and a deferred send can be lost with it.
 */
function presentUiCapability(
  method: string,
  options: InternalActionFetchOptions | undefined,
  signal: AbortSignal | undefined,
): Promise<void> | undefined {
  const identity = currentSessionIdentity();
  const scope = currentSessionScope();
  const headers = new Headers(options?.headers);
  const interactiveRead =
    method === "GET" && headers.get("x-agent-native-interactive") === "1";
  let pending: Promise<void>;
  if (options?.uiOnly && !interactiveRead) {
    pending = ensureUiActionCapability(signal);
  } else if (
    (method === "GET" &&
      (!interactiveRead ||
        /prefetch/i.test(
          `${headers.get("purpose") ?? ""} ${headers.get("sec-purpose") ?? ""}`,
        ))) ||
    options?.keepalive ||
    typeof window === "undefined" ||
    isEmbedAuthActive() ||
    typeof identity !== "string"
  ) {
    return undefined;
  } else {
    pending = ensureUiActionCapability(signal).catch((error) => {
      if (signal?.aborted) throw error;
    });
  }
  // The request leaves only after the mint, using the browser’s current
  // cookies. Never send it under an identity that changed while waiting.
  return pending.then(() => {
    if (
      currentSessionIdentity() !== identity ||
      currentSessionScope() !== scope
    ) {
      throw new Error(
        "The signed-in user changed before this action was sent.",
      );
    }
  });
}

export { ACTION_KEEPALIVE_BODY_BUDGET_BYTES };

function utf8ByteLength(value: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(value).byteLength;
  }

  let bytes = 0;
  for (const character of value) {
    const codePoint = character.codePointAt(0) ?? 0;
    bytes +=
      codePoint <= 0x7f
        ? 1
        : codePoint <= 0x7ff
          ? 2
          : codePoint <= 0xffff
            ? 3
            : 4;
  }
  return bytes;
}

/**
 * A GET that asks to batch, with no per-call headers or blob body, can share a
 * request with the other GETs in its tick. Inside an embed the embed token's
 * scope decides which requests the server accepts, and a batch POST can be
 * refused where its GETs would pass, so an embed keeps one request per call.
 */
function canBatchActionGet(options?: InternalActionFetchOptions): boolean {
  if (options?.batch !== true) return false;
  if (options.responseType === "blob") {
    console.debug(
      "[agent-native] Skipping action-GET batching: responseType is blob",
    );
    return false;
  }
  if (isEmbedAuthActive()) {
    console.debug(
      "[agent-native] Skipping action-GET batching: embed auth is active",
    );
    return false;
  }
  return true;
}

function waitForActionSend(
  gate: () => Promise<void>,
  signal?: AbortSignal,
): Promise<void> {
  if (!signal) return gate();
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      signal.removeEventListener("abort", onAbort);
      reject(signal.reason);
    };
    signal.addEventListener("abort", onAbort, { once: true });
    Promise.resolve()
      .then(() => {
        throwIfAborted(signal);
        return gate();
      })
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", onAbort));
  });
}

async function performActionFetch<T>(
  name: string,
  method: string,
  params?: Record<string, any>,
  options?: InternalActionFetchOptions,
): Promise<T> {
  ensureEmbedAuthFetchInterceptor();
  let url = `${actionPrefix()}/${name}`;
  let query = "";
  const browserTabId = getBrowserTabId();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Agent-Native-Browser-Tab": browserTabId,
    "X-Agent-Native-Frontend": "1",
    ...(options?.includeRequestSource !== false
      ? {
          "X-Request-Source": browserTabId,
        }
      : {}),
    ...(options?.headers ?? {}),
  };
  const compatibilityVersion = clientCompatibilityVersion();
  if (compatibilityVersion) {
    headers["X-Agent-Native-Client-Compatibility"] = compatibilityVersion;
  }
  const buildId = clientBuildId();
  if (buildId) headers["X-Agent-Native-Build-Id"] = buildId;
  const tz = resolveUserTimezone();
  if (tz) {
    headers["x-user-timezone"] = tz;
  }
  const locale = getUiLocale();
  if (locale) {
    headers["x-user-locale"] = locale;
  }
  const browserSessionId = getOrCreateAnalyticsSessionId();
  if (browserSessionId) {
    headers["X-Agent-Native-Session-Id"] = browserSessionId;
  }
  headers[ANALYTICS_CLIENT_PLATFORM_HEADER] = getAnalyticsClientPlatform();
  // A save fired from a page can be cancelled by an immediate reload, which is
  // what a lost-save-on-reload sweep found across five apps. Browsers
  // keep a request alive past unload only when it is a keepalive request and
  // its body fits the 64 KiB keepalive budget, so every write that fits is sent
  // as one unless the caller says otherwise. An explicit `keepalive` still wins:
  // that is how a flush-on-unload write skips the capability mint, while this
  // default transport flag leaves the mint in place for a normal write.
  const implicitKeepalive =
    options?.keepalive === undefined &&
    method !== "GET" &&
    method !== "HEAD" &&
    typeof params !== "undefined";
  const init: RequestInit = {
    method,
    headers,
    cache: "no-store",
    keepalive: options?.keepalive,
    ...(options?.priority ? { priority: options.priority } : {}),
  };

  if (method === "GET" && params && Object.keys(params).length > 0) {
    query = serializeActionQueryParams(params);
    if (query) url += `?${query}`;
  } else if (method !== "GET" && params) {
    init.body = options?.serializedBody ?? JSON.stringify(params);
    if (options?.privateInput) delete options.serializedBody;
  }

  // The browser refuses every keepalive request once the page's in-flight
  // keepalive bodies pass its limit, so the default shares the page budget the
  // explicit keepalive writes use and goes without keepalive when it doesn't fit.
  let releaseImplicitKeepalive: (() => void) | undefined;
  if (
    implicitKeepalive &&
    typeof init.body === "string" &&
    init.body.length <= KEEPALIVE_BODY_LIMIT_BYTES
  ) {
    const bodyBytes = new TextEncoder().encode(init.body).length;
    if (bodyBytes <= KEEPALIVE_BODY_LIMIT_BYTES) {
      releaseImplicitKeepalive = reserveKeepaliveBytes("action", bodyBytes);
      if (releaseImplicitKeepalive) init.keepalive = true;
    }
  }

  const outerSignal = options?.signal;
  const timeoutMs = options?.timeoutMs ?? DEFAULT_ACTION_TIMEOUT_MS;
  const controller =
    typeof AbortController === "undefined" ? null : new AbortController();
  const onOuterAbort = () => controller?.abort();
  if (outerSignal && controller) {
    if (outerSignal.aborted) controller.abort();
    else outerSignal.addEventListener("abort", onOuterAbort, { once: true });
  }
  let timedOut = false;
  const timeoutError = (): Error => {
    const error = new Error(
      `Action ${name} timed out after ${Math.round(timeoutMs / 1000)}s`,
    );
    (error as any).timedOut = true;
    (error as any).status = 408;
    return error;
  };
  const throwTimeout = (): never => {
    throw timeoutError();
  };
  let rejectTimedOut: (error: unknown) => void = () => {};
  const timedOutSignal = new Promise<never>((_resolve, reject) => {
    rejectTimedOut = reject;
  });
  const timer = setTimeout(() => {
    timedOut = true;
    controller?.abort();
    rejectTimedOut(timeoutError());
  }, timeoutMs);
  if (controller) init.signal = controller.signal;

  let res: Response;
  let raw = "";
  let blob: Blob | undefined;
  let readFailed = false;
  let readError: unknown;
  try {
    try {
      const sendRequest = () => {
        throwIfAborted(controller?.signal);
        if (options?.visibleOnly && pauseSurfaceRead(method))
          throw new CancelledError({ revert: true });
        return method === "GET" && canBatchActionGet(options)
          ? fetchActionGet({
              name,
              query,
              url,
              init,
              headers,
              batchUrl: `${actionPrefix()}/${ACTION_BATCH_ACTION_NAME}`,
              ...(options?.batchGroup
                ? { batchGroup: options.batchGroup }
                : {}),
            })
          : (() => {
              try {
                return fetch(url, init).catch((error: unknown) => {
                  throw actionTransportError(error);
                });
              } finally {
                if (options?.privateInput) delete init.body;
              }
            })();
      };
      const send = () =>
        options?.beforeSend
          ? waitForActionSend(options.beforeSend, controller?.signal).then(
              sendRequest,
            )
          : sendRequest();
      const capability = presentUiCapability(
        method,
        options,
        controller?.signal,
      );
      const request = capability ? capability.then(send) : send();
      res = await Promise.race([request, timedOutSignal]);
      throwIfAborted(outerSignal);
      options?.onResponse?.(res);
    } catch (err) {
      if (timedOut) throwTimeout();
      if (outerSignal?.aborted || isCancelledError(err)) throw err;
      const cause = err instanceof Error ? err.message : String(err);
      const source = err as {
        code?: unknown;
        status?: unknown;
        requestId?: unknown;
        retryAfterMs?: unknown;
      } | null;
      const code = source?.code;
      const failure = Object.assign(
        new Error(`Action ${name} failed: ${cause}`, { cause: err }),
        {
          code: typeof code === "string" ? code : "request_failed",
        },
      );
      if (typeof source?.status === "number")
        Object.assign(failure, { status: source.status });
      if (typeof source?.retryAfterMs === "number")
        Object.assign(failure, { retryAfterMs: source.retryAfterMs });
      if (typeof source?.requestId === "string")
        Object.assign(failure, { requestId: source.requestId });
      throw failure;
    }

    throwIfAborted(outerSignal);
    if (options?.privateInput) {
      if (res.ok) {
        void res.body?.cancel().catch(() => {});
        return undefined as T;
      }
      if (res.status === 401) recheckSessionAfterUnauthorized();
      if (res.status === 403) forgetUiActionCapability();
      const schema = options.privateErrorSchema;
      if (schema) {
        const body: unknown = await Promise.race([res.json(), timedOutSignal]);
        const validation = schema.safeParse(body);
        if (validation.success) options.onPrivateError?.(validation.data);
      } else if (res.body) {
        await Promise.race([
          res.body.pipeTo(new WritableStream()),
          timedOutSignal,
        ]);
      }
      throw privateMutationError();
    }

    if (
      res.status === 409 &&
      res.headers.get("X-Agent-Native-Client-Mismatch") === "1"
    ) {
      const serverBuildId =
        res.headers.get("X-Agent-Native-Build-Id") ?? "latest";
      const requiredCompatibility =
        res.headers.get("X-Agent-Native-Client-Compatibility") ?? "unknown";
      reloadForClientCompatibilityMismatch(
        serverBuildId,
        requiredCompatibility,
      );
      const error = new Error(
        `Action ${name} requires a refreshed browser client`,
      );
      (error as any).status = 409;
      (error as any).code = "client_build_mismatch";
      (error as any).serverBuildId = serverBuildId;
      (error as any).requiredCompatibility = requiredCompatibility;
      throw error;
    }

    throwIfAborted(outerSignal);
    if (res.status === 204) {
      if (options?.responseType === "blob") {
        throw new Error(`Action ${name} did not return a binary response.`);
      }
      return null as T;
    }

    try {
      if (res.ok && options?.responseType === "blob") {
        blob = await Promise.race([res.blob(), timedOutSignal]);
      } else {
        raw = await Promise.race([res.text(), timedOutSignal]);
      }
    } catch (err) {
      if (timedOut) throwTimeout();
      if (outerSignal?.aborted || isCancelledError(err)) throw err;
      readFailed = true;
      readError = err;
    }
  } finally {
    clearTimeout(timer);
    releaseImplicitKeepalive?.();
    if (options?.privateInput) delete init.body;
    if (outerSignal) outerSignal.removeEventListener("abort", onOuterAbort);
  }

  throwIfAborted(outerSignal);

  let data: any = undefined;
  let parseFailed = false;
  if (raw.length > 0) {
    try {
      data = JSON.parse(raw);
    } catch {
      parseFailed = true;
    }
  }

  if (!res.ok) {
    if (
      res.status === 403 &&
      data?.errorCode === UI_CAPABILITY_REQUIRED_ERROR_CODE
    ) {
      // A rejected capability must not survive for later, independent calls.
      // Forgetting is local; a no-retry caller still sends no further request.
      forgetUiActionCapability();
      if (
        options?.retryUiCapability !== false &&
        !options?.uiCapabilityRetry &&
        typeof window !== "undefined"
      ) {
        return performActionFetch<T>(name, method, params, {
          ...options,
          uiOnly: true,
          uiCapabilityRetry: true,
        });
      }
    }

    if (res.status === 401) recheckSessionAfterUnauthorized();

    const authored =
      typeof data?.error === "string" && data.error
        ? data.error
        : typeof data?.message === "string" && data.message
          ? data.message
          : undefined;
    const requestId = res.headers.get("x-agent-native-request-id");
    const hasAuthoredMessage =
      res.headers.get("x-agent-native-action-message") === "1";
    const actionAuthored =
      hasAuthoredMessage && typeof data?.error === "string" && data.error
        ? data.error
        : undefined;
    const message =
      authored ||
      (raw && raw.slice(0, 200)) ||
      res.statusText ||
      `HTTP ${res.status}`;

    if (res.status === 405 && !hasAuthoredMessage) {
      const requiredMethod = /\bUse (GET|POST|PUT|DELETE)\b/.exec(message)?.[1];
      // A read asked for with the hook's default GET against an action that only answers POST
      // is a false empty state, not a caller mistake, so re-send the same read with POST once.
      // Only when the server vouches the action is declared read-only for every call: a GET
      // that reaches a mutating action is a caller mistake, and re-sending it would run it.
      if (
        method === "GET" &&
        requiredMethod === "POST" &&
        data?.readOnly === true &&
        !options?.methodFallback
      ) {
        return performActionFetch<T>(name, "POST", params, {
          ...options,
          methodFallback: true,
        });
      }
      const error = new Error(
        `Action ${name} was called with ${method}, but it declares ` +
          `http: { method: "${requiredMethod ?? "?"}" }. Pass { method: "${requiredMethod ?? "..."}" } ` +
          `to this call (or use the hook that defaults to it) to match the action's declared method.`,
      );
      (error as any).status = 405;
      (error as any).code = "action_method_mismatch";
      (error as any).sentMethod = method;
      if (requiredMethod) (error as any).requiredMethod = requiredMethod;
      throw error;
    }

    const error = new Error(`Action ${name} failed: ${message}`);
    (error as any).status = res.status;
    const retryAfterHeader = res.headers.get("Retry-After");
    const retryAfterSeconds =
      retryAfterHeader === null ? NaN : Number(retryAfterHeader);
    if (
      Number.isInteger(retryAfterSeconds) &&
      retryAfterSeconds > 0 &&
      retryAfterSeconds <= 300
    ) {
      (error as any).retryAfterMs = retryAfterSeconds * 1000;
    }
    if (actionAuthored !== undefined)
      (error as any).actionMessage = actionAuthored;
    if (typeof data?.errorCode === "string") {
      (error as any).errorCode = data.errorCode;
    }
    // The id the server stamps on every response; it is also on the server's
    // own capture of this failure, so a report that quotes it opens that event.
    if (requestId) (error as any).requestId = requestId;
    if (
      data?.details &&
      typeof data.details === "object" &&
      !Array.isArray(data.details)
    ) {
      (error as any).details = data.details;
    }
    throw error;
  }

  if (readFailed) {
    const cause =
      readError instanceof Error ? readError.message : String(readError);
    throw actionTransportError(
      new Error(
        `Action ${name} returned ${res.status} but the body could not be read: ${cause}`,
        { cause: readError },
      ),
      res,
    );
  }

  if (options?.responseType === "blob") {
    if (blob === undefined) {
      throw new Error(`Action ${name} did not return a binary response.`);
    }
    throwIfAborted(outerSignal);
    return blob as T;
  }

  if (parseFailed) {
    const error = new Error(
      `Action ${name} returned a non-JSON ${res.status} response: ${raw.slice(0, 200)}`,
    );
    (error as any).status = res.status;
    throw error;
  }

  throwIfAborted(outerSignal);
  return (data ?? (null as unknown)) as T;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (!signal?.aborted) return;
  const error = new Error("The operation was aborted.");
  error.name = "AbortError";
  throw error;
}

function actionTelemetryNow(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

let pageHiddenEpoch = 0;
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") pageHiddenEpoch += 1;
  });
}

/**
 * `undefined` when there is no document to ask (SSR, a non-browser caller) —
 * "unknown" must stay absent rather than default to a guessed `false`.
 *
 * `hiddenEpochAtStart`/`hiddenEpochNow` only catch a transition INTO hidden
 * that happens during the call. A call that starts already hidden (a
 * background tab load, a cmd-click, a hidden desktop webview) sees no such
 * transition even if the tab surfaces again before the call completes, so
 * `hiddenAtStart` is checked directly instead of being inferred from a
 * transition that never fires.
 *
 * @internal exported for tests
 */
export function computePageHidden(
  hiddenAtStart: boolean,
  hiddenEpochAtStart: number,
  hiddenEpochNow: number,
  visibilityState: DocumentVisibilityState | undefined,
): boolean | undefined {
  if (visibilityState === undefined) return undefined;
  return (
    hiddenAtStart ||
    hiddenEpochAtStart !== hiddenEpochNow ||
    visibilityState !== "visible"
  );
}

function parseServerTiming(
  response: Response | undefined,
): Map<string, number> {
  const timings = new Map<string, number>();
  const value = response?.headers.get("server-timing");
  if (!value) return timings;

  for (const entry of value.split(",")) {
    const [rawName, ...params] = entry.trim().split(";");
    const name = rawName?.trim();
    if (!name) continue;
    const duration = params
      .map((param) => /^dur=(.+)$/i.exec(param.trim())?.[1])
      .find(Boolean);
    const parsed = duration === undefined ? NaN : Number(duration);
    if (Number.isFinite(parsed)) timings.set(name, parsed);
  }
  return timings;
}

type ActionResponseSampling = {
  track: boolean;
  sampleRate: number;
  sampled: boolean;
};

function actionTelemetryRoute(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return currentRouteTemplate() ?? undefined;
  } catch {
    // coercion-ok: telemetry never changes the action; the event omits route.
    return undefined;
  }
}

function getActionResponseSampling(
  error: unknown,
  durationMs: number,
  response: Response | undefined,
): ActionResponseSampling {
  if (error || durationMs >= SLOW_ACTION_RESPONSE_MS) {
    return { track: true, sampleRate: 1, sampled: false };
  }
  if (response && response.status >= 400 && response.status < 500) {
    return { track: true, sampleRate: 1, sampled: false };
  }
  if (
    /\bstartup(?:-db)?\s*;/i.test(response?.headers.get("server-timing") ?? "")
  ) {
    return { track: true, sampleRate: 1, sampled: false };
  }
  const raw = (import.meta.env as Record<string, string | undefined>)
    ?.VITE_AGENT_NATIVE_ACTION_TELEMETRY_SAMPLE_RATE;
  const parsed = raw === undefined ? 0.1 : Number(raw);
  const rate = Number.isFinite(parsed) ? Math.max(0, Math.min(1, parsed)) : 0.1;
  return { track: Math.random() < rate, sampleRate: rate, sampled: true };
}

async function actionFetch<T>(
  name: string,
  method: string,
  params?: Record<string, any>,
  options?: InternalActionFetchOptions,
): Promise<T> {
  assertAgentNativeApiEnabled(`${method} ${name}`);
  const startedAt = actionTelemetryNow();
  const routeAtStart = actionTelemetryRoute();
  const hiddenEpochAtStart = pageHiddenEpoch;
  const hiddenAtStart =
    typeof document !== "undefined" && document.visibilityState !== "visible";
  const timeoutMs = options?.timeoutMs ?? DEFAULT_ACTION_TIMEOUT_MS;
  const recordActionEnd = recordActionStart(name, method);
  let response: Response | undefined;
  let responseAt: number | undefined;
  let error: unknown;

  try {
    return await performActionFetch<T>(name, method, params, {
      ...options,
      onResponse: (nextResponse) => {
        response = nextResponse;
        responseAt = actionTelemetryNow();
        options?.onResponse?.(nextResponse);
      },
    });
  } catch (caught) {
    error =
      isAbortError(caught) || caught instanceof ActionError
        ? caught
        : new ActionError(caught, options?.errorI18n);
    throw error;
  } finally {
    try {
      recordActionEnd({ error, response, signal: options?.signal });
      const completedAt = actionTelemetryNow();
      const durationMs = Math.max(0, completedAt - startedAt);
      const sampling = getActionResponseSampling(error, durationMs, response);
      if (sampling.track) {
        const ttfbMs =
          responseAt === undefined
            ? undefined
            : Math.max(0, responseAt - startedAt);
        const serverTiming = parseServerTiming(response);
        const serverDurationMs = serverTiming.get("app");
        const errorStatus = Number(
          (error as { status?: unknown } | undefined)?.status,
        );
        const statusCode =
          response?.status ??
          (Number.isFinite(errorStatus) ? errorStatus : undefined);
        const timedOut =
          (error as { timedOut?: unknown } | undefined)?.timedOut === true;
        const cancelled = options?.signal?.aborted === true && !timedOut;
        const contentLengthHeader = response?.headers.get("content-length");
        const contentLength =
          contentLengthHeader == null ? undefined : Number(contentLengthHeader);
        const serverBootMs = serverTiming.get("boot");
        const serverInitMs = serverTiming.get("init");
        const pageHidden = computePageHidden(
          hiddenAtStart,
          hiddenEpochAtStart,
          pageHiddenEpoch,
          typeof document === "undefined"
            ? undefined
            : document.visibilityState,
        );

        trackEvent("action.response", {
          request_id:
            response?.headers.get("x-agent-native-request-id") ?? undefined,
          action: name,
          method,
          route: routeAtStart,
          sample_rate: sampling.sampleRate,
          sample_weight: 1 / sampling.sampleRate,
          sampled: sampling.sampled,
          status_code: statusCode,
          error_code: actionErrorCode(error),
          status_class:
            statusCode === undefined
              ? "network"
              : `${Math.floor(statusCode / 100)}xx`,
          success: !error,
          outcome: !error
            ? "success"
            : timedOut
              ? "timeout"
              : cancelled
                ? "cancelled"
                : response
                  ? "http-error"
                  : "network-error",
          duration_ms: Math.round(durationMs),
          ttfb_ms: ttfbMs === undefined ? undefined : Math.round(ttfbMs),
          body_ms:
            ttfbMs === undefined ? undefined : Math.round(durationMs - ttfbMs),
          server_duration_ms:
            serverDurationMs === undefined
              ? undefined
              : Math.round(serverDurationMs),
          network_overhead_ms:
            ttfbMs === undefined || serverDurationMs === undefined
              ? undefined
              : Math.max(0, Math.round(ttfbMs - serverDurationMs)),
          framework_ready_wait_ms: serverTiming.get("startup"),
          db_operation_wall_ms: serverTiming.get("db"),
          db_connect_total_ms: serverTiming.get("db-connect"),
          db_slowest_operation_ms: serverTiming.get("db-slowest"),
          startup_db_operation_wall_ms: serverTiming.get("startup-db"),
          startup_db_connect_total_ms: serverTiming.get("startup-db-connect"),
          response_bytes:
            contentLength === undefined ||
            !Number.isFinite(contentLength) ||
            contentLength < 0
              ? undefined
              : contentLength,
          server_boot_ms:
            serverBootMs === undefined ? undefined : Math.round(serverBootMs),
          server_init_ms:
            serverInitMs === undefined ? undefined : Math.round(serverInitMs),
          cold_start: serverTiming.has("app")
            ? serverTiming.has("boot")
            : undefined,
          page_hidden: pageHidden,
          timeout_ms: timeoutMs,
        });
      }
    } catch {
      // Performance telemetry must never change the action result.
    }
  }
}

export function callAction<
  TResult = undefined,
  TName extends ActionName = ActionName,
>(
  actionName: TName,
  params?: ActionParams<TName>,
  options: ClientActionCallOptions = {},
): Promise<TResult extends undefined ? ActionResult<TName> : TResult> {
  type R = TResult extends undefined ? ActionResult<TName> : TResult;
  return actionFetch<R>(actionName, options.method ?? "POST", params, {
    signal: options.signal,
    errorI18n: options.errorI18n,
    timeoutMs: options.timeoutMs,
    includeRequestSource: false,
    headers: options.headers,
    uiOnly: options.uiOnly,
    retryUiCapability: options.retryUiCapability,
    beforeSend: options.beforeSend,
    onResponse: options.onResponse,
    keepalive: options.keepalive,
    priority: options.priority,
  });
}

export function callActionBlob<TName extends ActionName = ActionName>(
  actionName: TName,
  params?: ActionParams<TName>,
  options: ClientActionCallOptions = {},
): Promise<Blob> {
  return actionFetch<Blob>(actionName, options.method ?? "POST", params, {
    signal: options.signal,
    errorI18n: options.errorI18n,
    timeoutMs: options.timeoutMs,
    includeRequestSource: false,
    headers: options.headers,
    responseType: "blob",
    uiOnly: options.uiOnly,
    retryUiCapability: options.retryUiCapability,
    beforeSend: options.beforeSend,
    onResponse: options.onResponse,
  });
}

/** @internal shared with `classifyWriteFailure` */
export function isAbortError(error: unknown): boolean {
  if (isCancelledError(error)) return true;
  return (
    !!error &&
    typeof error === "object" &&
    (error as Error).name === "AbortError"
  );
}

function isAborted(signal?: AbortSignal): boolean {
  return signal?.aborted === true;
}

function abortableDelay(ms: number, signal?: AbortSignal): Promise<void> {
  if (!signal) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener("abort", finish, { once: true });
  });
}

export type RetriedActionCallOptions = Omit<
  ClientActionCallOptions,
  "method"
> & { method?: "GET" };

export async function callActionWithRetry<
  TResult = undefined,
  TName extends ActionName = ActionName,
>(
  actionName: TName,
  params?: ActionParams<TName>,
  options: RetriedActionCallOptions = {},
): Promise<TResult extends undefined ? ActionResult<TName> : TResult> {
  const method = (options as ClientActionCallOptions).method;
  if (method !== undefined && method !== "GET") {
    throw new Error(
      `callActionWithRetry refuses ${method} for "${String(actionName)}": ` +
        "retrying a write can duplicate a mutation the origin already " +
        "committed. Use callAction for writes.",
    );
  }
  let failureCount = 0;
  for (;;) {
    try {
      return await callAction<TResult, TName>(actionName, params, {
        ...options,
        method: "GET",
      });
    } catch (error) {
      if (
        isAbortError(error) ||
        isAborted(options.signal) ||
        !defaultActionQueryRetry(failureCount, error)
      ) {
        throw error;
      }
      const delayMs = defaultActionQueryRetryDelay(failureCount);
      failureCount += 1;
      await abortableDelay(delayMs, options.signal);
      if (isAborted(options.signal)) throw error;
    }
  }
}

export type KeepaliveActionCallRejectionReason =
  | "body-too-large"
  | "budget-exhausted"
  | "api-disabled";

export type KeepaliveActionCallResult<TResult> =
  | {
      accepted: true;
      bodyBytes: number;
      completion: Promise<TResult>;
    }
  | {
      accepted: false;
      bodyBytes: number;
      reason: KeepaliveActionCallRejectionReason;
      completion: null;
    };

export function tryCallActionKeepalive<
  TResult = undefined,
  TName extends ActionName = ActionName,
>(
  actionName: TName,
  params?: ActionParams<TName>,
  options: Omit<ClientActionCallOptions, "method" | "uiOnly"> & {
    method?: "POST" | "PUT";
  } = {},
): KeepaliveActionCallResult<
  TResult extends undefined ? ActionResult<TName> : TResult
> {
  type R = TResult extends undefined ? ActionResult<TName> : TResult;
  const method = options.method ?? "POST";
  const serializedBody = JSON.stringify(params ?? {});
  const bodyBytes = utf8ByteLength(serializedBody);

  if (agentNativeApiDisabledReason()) {
    return {
      accepted: false,
      bodyBytes,
      reason: "api-disabled",
      completion: null,
    };
  }

  if (bodyBytes > ACTION_KEEPALIVE_BODY_BUDGET_BYTES) {
    return {
      accepted: false,
      bodyBytes,
      reason: "body-too-large",
      completion: null,
    };
  }

  // Shared with application state's keepalive writes, which leave room for
  // this call (see keepalive-budget).
  const release = reserveKeepaliveBytes("action", bodyBytes);
  if (!release) {
    return {
      accepted: false,
      bodyBytes,
      reason: "budget-exhausted",
      completion: null,
    };
  }

  const completion = actionFetch<R>(actionName, method, params, {
    signal: options.signal,
    headers: options.headers,
    errorI18n: options.errorI18n,
    timeoutMs: options.timeoutMs,
    keepalive: true,
    serializedBody,
    retryUiCapability: options.retryUiCapability,
  }).finally(release);

  return { accepted: true, bodyBytes, completion };
}

// ---------------------------------------------------------------------------
// Query hook
// ---------------------------------------------------------------------------

/**
 * Wraps a caller-supplied `refetchInterval` so polling stops once the query's
 * last error says it is over (401/403/410, or a non-retryable typed code such
 * as `not_found`) instead of reissuing the identical rejection on every tick,
 * and stretches the interval to the circuit's remaining cooldown after
 * repeated refusals or a named Retry-After. A plain 404 keeps polling (see
 * `endsActionPolling`). A remount, a mutation's invalidation, or an explicit
 * `refetch()` still retries: this only gates the interval timer, not the
 * query's error state.
 *
 * @internal exported for tests
 */
export function guardActionQueryRefetchInterval<TData = unknown>(
  refetchInterval: NonNullable<UseQueryOptions<TData>["refetchInterval"]>,
): NonNullable<UseQueryOptions<TData>["refetchInterval"]> {
  return (query) => {
    const error = query.state.error;
    if (
      error &&
      actionErrorRetryAfterMs(error) === undefined &&
      endsActionPolling(error)
    ) {
      return false;
    }
    const interval =
      typeof refetchInterval === "function"
        ? refetchInterval(query)
        : refetchInterval;
    if (typeof interval !== "number") return interval;
    const cooldown = actionCircuitRemainingMs(query.queryHash);
    return cooldown > 0 ? Math.max(interval, cooldown + 1) : interval;
  };
}

/** @internal exported for tests */
export function resolveActionQueryRetry(
  retry: unknown,
  failureCount: number,
  error: unknown,
): boolean {
  if (typeof retry === "function") return Boolean(retry(failureCount, error));
  if (typeof retry === "number") return failureCount < retry;
  if (retry === undefined) return defaultActionQueryRetry(failureCount, error);
  return Boolean(retry);
}

if (typeof window !== "undefined") {
  // A freshly connected provider invalidates "no provider" failures that would
  // otherwise stay paused.
  window.addEventListener(
    "agent-engine:configured-changed",
    resetActionFailureCircuits,
  );
  // Coming back online is a new chance for every paused query. This is the
  // window event rather than React Query's onlineManager so loading this
  // module never touches a partially mocked `@tanstack/react-query`.
  window.addEventListener("online", resetActionFailureCircuits);
}

// A page that keeps failing trips many circuits; a few reports say which
// actions, a flood of them says nothing more.
const MAX_CIRCUIT_TRIP_EVENTS_PER_SESSION = 20;
let circuitTripEventsSent = 0;

/** @internal exported for tests */
export function resetActionCircuitTripEventsForTests(): void {
  circuitTripEventsSent = 0;
}

function trackActionCircuitTrip(
  actionName: string,
  error: unknown,
  trip: ActionCircuitTrip,
): void {
  if (
    !trip.tripped ||
    circuitTripEventsSent >= MAX_CIRCUIT_TRIP_EVENTS_PER_SESSION
  ) {
    return;
  }
  circuitTripEventsSent += 1;
  try {
    trackEvent("action_circuit_tripped", {
      action_name: actionName,
      error_code: actionErrorCode(error) ?? "untyped",
      status_code: actionErrorStatus(error),
      failures: trip.failures,
      cooldown_ms: trip.cooldownMs,
    });
  } catch {
    // coercion-ok: telemetry must never change what the circuit does.
  }
}

// Identical keys in another client or auth scope must earn their own permission.
const browserPersistableActionQueries = new WeakSet<Query>();
const browserPersistableActionQueryBindings = new WeakMap<Query, object>();
const actionQueryCacheRevokers = new WeakMap<QueryClient, () => void>();
const actionQueryCacheBindingRevokers = new WeakMap<object, () => void>();
let actionQueryCacheBindingToken: object | undefined;

const listQueryReadEpochs = new WeakMap<object, object>();
const listQueryEpochListeners = new Set<() => void>();
let listQueryEpoch = {};
let listQuerySessionInvalidated = false;

function revokeListQueryPlaceholders(): void {
  listQueryEpoch = {};
  for (const listener of listQueryEpochListeners) listener();
}

function subscribeListQueryEpoch(listener: () => void): () => void {
  listQueryEpochListeners.add(listener);
  return () => listQueryEpochListeners.delete(listener);
}

function currentListQueryEpoch(): object {
  return listQueryEpoch;
}

function skipListQueryEpochSubscription(): () => void {
  return () => {};
}

function noListQueryEpoch(): undefined {
  return undefined;
}

subscribeSessionScope(revokeListQueryPlaceholders);
if (
  typeof window !== "undefined" &&
  typeof window.addEventListener === "function"
) {
  subscribeSessionInvalidation(() => {
    listQuerySessionInvalidated = true;
    revokeListQueryPlaceholders();
  });
  subscribeSessionIdentityPublished(() => {
    if (!listQuerySessionInvalidated) return;
    listQuerySessionInvalidated = false;
    revokeListQueryPlaceholders();
  });
}

export function registerActionQueryCacheRevoker(
  client: QueryClient,
  revoke: () => void,
  bindingToken?: object,
): void {
  actionQueryCacheRevokers.set(client, revoke);
  if (bindingToken) actionQueryCacheBindingRevokers.set(bindingToken, revoke);
}

function revokeActionQueryCacheForClient(
  client: QueryClient,
  bindingToken?: object,
): void {
  const bindingRevoker = bindingToken
    ? actionQueryCacheBindingRevokers.get(bindingToken)
    : undefined;
  (bindingRevoker ?? actionQueryCacheRevokers.get(client))?.();
}

/** @internal set only by the scoped action-query cache binder. */
export function setActionQueryCacheBindingToken(
  token: object | undefined,
): void {
  if (token === actionQueryCacheBindingToken) return;
  actionQueryCacheBindingToken = token;
  revokeListQueryPlaceholders();
}

const accessDeniedActionQueryBindings = new WeakMap<Query, object>();

export function setAccessDeniedActionQueryBinding(
  query: Query,
  token: object | undefined,
): void {
  if (token) accessDeniedActionQueryBindings.set(query, token);
  else accessDeniedActionQueryBindings.delete(query);
}

export function getAccessDeniedActionQueryBinding(
  query: Query,
): object | undefined {
  return accessDeniedActionQueryBindings.get(query);
}

export function clearAccessDeniedActionQueryBinding(query: Query): void {
  accessDeniedActionQueryBindings.delete(query);
}

/** @internal read by the persisted query cache. */
export function isBrowserPersistableActionQuery(query: Query): boolean {
  return (
    query.queryKey[0] === "action" &&
    query.state.status === "success" &&
    browserPersistableActionQueries.has(query)
  );
}

/** @internal a response is persistable only in the binding active at fetch start. */
export function isBrowserPersistableActionQueryForBinding(
  query: Query,
  token: object,
): boolean {
  return (
    isBrowserPersistableActionQuery(query) &&
    browserPersistableActionQueryBindings.get(query) === token
  );
}

/** @internal used only after a persisted action result is accepted and hydrated. */
export function markRestoredBrowserPersistableActionQuery(
  query: Query,
  token?: object,
): void {
  browserPersistableActionQueries.add(query);
  if (token) browserPersistableActionQueryBindings.set(query, token);
  else browserPersistableActionQueryBindings.delete(query);
}

export function revokeBrowserPersistableActionQuery(query: Query): void {
  browserPersistableActionQueries.delete(query);
  browserPersistableActionQueryBindings.delete(query);
}

/** The persisted-cache binding to capture when a fetch starts, for `recordActionQueryBrowserPersist`. */
export function currentActionQueryCacheBinding(): object | undefined {
  return actionQueryCacheBindingToken;
}

/**
 * Lets an `["action", ...]` query filled by a hand-written `queryFn` or
 * `setQueryData` join the browser's persisted query cache the way a
 * `useActionQuery` result does: only when its response carried the persist
 * header, and only into the binding that was active when the fetch began, so a
 * result fetched for one user is never written into another user's record.
 */
export function recordActionQueryBrowserPersist(
  query: Query,
  response: Response | undefined,
  bindingTokenAtFetch: object | undefined,
): void {
  if (
    response?.headers.get(ACTION_BROWSER_PERSIST_HEADER) !==
    ACTION_BROWSER_PERSIST_ALLOW
  ) {
    revokeBrowserPersistableActionQuery(query);
    return;
  }
  browserPersistableActionQueries.add(query);
  if (
    bindingTokenAtFetch !== undefined &&
    actionQueryCacheBindingToken === bindingTokenAtFetch
  ) {
    browserPersistableActionQueryBindings.set(query, bindingTokenAtFetch);
  } else {
    browserPersistableActionQueryBindings.delete(query);
  }
}

/**
 * Whether an `["action", …]` read may start now. Never while the app's API is
 * off. While the browser's saved results are still being tied to the
 * signed-in user, only a query already fetching, holding data, or failed
 * reads; the rest wait for the binding. Without `queryKey`, it answers for a new read.
 * `useActionQuery` applies this; a hand-written action query passes it to
 * `enabled`, and a prefetch checks it first.
 */
export function useActionQueryCanFetch(queryKey?: QueryKey): boolean {
  const trustedBindingPending = useContext(
    trustedActionQueryCacheBindingPendingContext,
  );
  const queryClient = useQueryClient();
  if (agentNativeApiDisabledReason()) return false;
  if (!trustedBindingPending) return true;
  const existing = queryKey
    ? queryClient.getQueryCache().find({ queryKey, exact: true })
    : undefined;
  // A query that already failed must stay free to fetch: deferring it aborts
  // its retry, which React Query treats as a cancel, leaving it pending forever
  // instead of surfacing the error.
  return (
    existing?.state.fetchStatus === "fetching" ||
    existing?.state.data !== undefined ||
    (existing?.state.fetchFailureCount ?? 0) > 0
  );
}

function isActionQueryAccessDenied(error: unknown): boolean {
  const status = actionErrorStatus(error);
  return status === 401 || status === 403 || status === 404;
}

/**
 * Runs one read of an `["action", …]` query with `useActionQuery`'s handling
 * of refused reads and saved results; whether it may start is
 * `useActionQueryCanFetch`'s call. A 401, 403 or 404 drops the rows the query
 * showed and the browser's saved copy of its results. A success may join the saved results only for the
 * binding active when the read began, and only when `read` passes the
 * `onResponse` it is given to the action call; a read that doesn't is never
 * saved.
 */
export async function runActionQueryRead<R>(
  client: QueryClient,
  queryKey: QueryKey,
  signal: AbortSignal | undefined,
  read: (onResponse: (response: Response) => void) => Promise<R>,
): Promise<R> {
  const query = client.getQueryCache().find({ queryKey, exact: true });
  const bindingTokenAtFetch = actionQueryCacheBindingToken;
  const sessionScopeAtFetch = currentSessionScope();
  let lastResponse: Response | undefined;
  let result: R;
  try {
    result = await read((response) => {
      lastResponse = response;
    });
  } catch (error) {
    if (!signal?.aborted && isActionQueryAccessDenied(error)) {
      if (
        bindingTokenAtFetch === actionQueryCacheBindingToken &&
        sessionScopeAtFetch === currentSessionScope()
      ) {
        revokeListQueryPlaceholders();
      }
      if (query) {
        setAccessDeniedActionQueryBinding(query, bindingTokenAtFetch);
        revokeBrowserPersistableActionQuery(query);
        query.setState({ data: undefined, dataUpdatedAt: 0 });
      }
      revokeActionQueryCacheForClient(client, bindingTokenAtFetch);
    }
    throw error;
  }
  if (query && !signal?.aborted) {
    listQueryReadEpochs.delete(query);
    clearAccessDeniedActionQueryBinding(query);
    recordActionQueryBrowserPersist(query, lastResponse, bindingTokenAtFetch);
  }
  return result;
}

const UNBATCHED_REFETCHES_META_KEY = "actionUnbatchedRefetches";

const LIST_NAVIGATION_PARAMS = new Set([
  "cursor",
  "limit",
  "offset",
  "page",
  "pageSize",
  "pageToken",
  "sort",
  "sortBy",
  "sortOrder",
  "tab",
]);

function listQueryScopeKey(queryKey: QueryKey): string | undefined {
  const [prefix, name, params, ...scope] = queryKey;
  if (
    params !== undefined &&
    (typeof params !== "object" ||
      params === null ||
      Object.getPrototypeOf(params) !== Object.prototype)
  )
    return undefined;

  const entries = Object.entries(params ?? {});
  const scopeParams = Object.fromEntries(
    entries.filter(
      ([key, value]) =>
        !LIST_NAVIGATION_PARAMS.has(key) ||
        (value != null &&
          typeof value !== "number" &&
          typeof value !== "string"),
    ),
  );
  return hashKey([prefix, name, scopeParams, ...scope]);
}

/**
 * A first fetch is what the page is waiting on, so it goes alone. On
 * serverless a batch runs all its items on one database connection and
 * answers only when the slowest is done. Only a refetch of data already on
 * screen shares a batch. A query holds the options of whichever observer
 * rendered last, so an opt-out is read from every observer, not from the
 * query function that happens to run.
 */
function canBatchActionQueryFetch(query: Query | undefined): boolean {
  return (
    query?.state.data !== undefined &&
    !query.observers.some(
      (observer) =>
        observer.options.meta?.[UNBATCHED_REFETCHES_META_KEY] === true,
    )
  );
}

export function useActionQuery<
  TResult = undefined,
  TName extends ActionName = ActionName,
>(
  actionName: TName,
  params?: ActionParams<TName>,
  options?: Omit<
    UseQueryOptions<TResult extends undefined ? ActionResult<TName> : TResult>,
    "queryKey" | "queryFn"
  > & {
    method?: "GET" | "POST";
    beforeSend?: () => Promise<void>;
    /**
     * Wait for browser UI capability before sending this protected action.
     * Every observer of the same query must opt in; query options are shared.
     */
    uiOnly?: boolean;
    /**
     * Mark the first visible read and interactive mutation readbacks as foreground.
     * A visibility return shares one foreground refresh across the surface;
     * polling and other automatic refetches never carry the interactive header.
     */
    interactive?: boolean;
    /**
     * With `interactive`, the returned `refetch()` is a foreground read when the
     * surface is visible. Opt in only when every caller of `refetch()` is the
     * person's own request (Try again, a readback after their write): a
     * foreground-only provider pause refuses background refetches, so such a
     * retry could otherwise never recover. Timers must not call it.
     */
    foregroundRefetch?: boolean;
    /**
     * Disable the transport's capability-recovery resend. All observers of a
     * shared query must use the same setting. Query retries are separate.
     */
    retryUiCapability?: boolean;
    queryKeyScope?: readonly unknown[];
    /**
     * The resources this query reads, as `type` or `type:id` tags (matching a
     * write's `resources` and a sync event's `resourceType`/`resourceId`).
     * Omit it and every resource-scoped change still refetches the query.
     */
    resources?: readonly string[];
    /**
     * Set false when the UI holds a placeholder until a fresh read lands
     * instead of showing cached data. While any component reading the query
     * sets it, the query's refetches go alone, like a first fetch, rather
     * than waiting on the other reads in their batch.
     */
    batchRefetches?: boolean;
    batchInitial?: boolean;
    priority?: RequestPriority;
    /** Captures a local projection fence before the authorized read starts. */
    onRequestStart?: () => unknown;
    /** Receives canonical responses only, never optimistic query-cache writes. */
    onServerResult?: (
      result: TResult extends undefined ? ActionResult<TName> : TResult,
      metadata: { requestContext: unknown; persistAllowed: boolean },
    ) => void;
    onServerError?: (error: unknown) => void;
  },
) {
  type R = TResult extends undefined ? ActionResult<TName> : TResult;
  const {
    refetchInterval,
    interactive = false,
    foregroundRefetch = false,
    retry: callerRetry,
    enabled: callerEnabled,
    queryKeyScope,
    resources,
    batchRefetches,
    batchInitial,
    onRequestStart,
    onServerResult,
    onServerError,
    method = "GET",
    beforeSend,
    uiOnly,
    retryUiCapability,
    priority,
    ...restOptions
  } = options ?? {};
  const { queryKey, meta } = actionQueryDescriptor(actionName, params, {
    queryKeyScope,
    resources,
    meta: restOptions.meta,
  });
  const queryClient = useQueryClient();
  const errorI18n = (
    useContext(I18nContext) as { i18n: I18nInstance } | undefined
  )?.i18n;
  useEffect(() => retainFallbackToolDoneRefresh(queryClient), [queryClient]);
  const canFetch = useActionQueryCanFetch(queryKey);
  const bindingPending = useContext(
    trustedActionQueryCacheBindingPendingContext,
  );
  const circuitKey = () => hashKey(queryKey);
  const surfaceOptions = useRef({ restOptions, callerEnabled, canFetch });
  surfaceOptions.current = { restOptions, callerEnabled, canFetch };
  const queryHash = hashKey(queryKey);
  const queryDefaults = queryClient.getDefaultOptions().queries;
  const canRetainList =
    method === "GET" &&
    actionName.startsWith("list-") &&
    !uiOnly &&
    !beforeSend &&
    typeof callerEnabled !== "function" &&
    !("placeholderData" in restOptions) &&
    !("placeholderData" in (queryDefaults ?? {})) &&
    !("placeholderData" in queryClient.getQueryDefaults(queryKey));
  const retainedScope = canRetainList ? listQueryScopeKey(queryKey) : undefined;
  const canShowPrevious =
    retainedScope !== undefined &&
    canFetch &&
    !bindingPending &&
    !listQuerySessionInvalidated &&
    callerEnabled !== false &&
    currentPrivateActionScope() !== undefined &&
    !isEmbedAuthActive() &&
    (restOptions.refetchIntervalInBackground || !isSurfaceHidden());
  const listEpoch = useSyncExternalStore(
    canShowPrevious ? subscribeListQueryEpoch : skipListQueryEpochSubscription,
    canShowPrevious ? currentListQueryEpoch : noListQueryEpoch,
    noListQueryEpoch,
  );
  const placeholderData = useMemo<UseQueryOptions<R>["placeholderData"]>(() => {
    if (!canShowPrevious) return undefined;
    return (previous, source) => {
      const cache = queryClient.getQueryCache();
      const target = cache.get(queryHash);
      if (
        source &&
        source.queryHash !== queryHash &&
        currentListQueryEpoch() === listEpoch &&
        listQueryReadEpochs.get(source) === listEpoch &&
        source.state.status === "success" &&
        cache.get(source.queryHash) === source &&
        target?.state.error == null &&
        !isActionQueryAccessDenied(target?.state.fetchFailureReason) &&
        listQueryScopeKey(source.queryKey) === retainedScope
      )
        return previous;
      return undefined;
    };
  }, [canShowPrevious, listEpoch, queryClient, queryHash, retainedScope]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    return observeActionQuerySurface(
      () => queryClient.getQueryCache().get<R>(queryHash),
      (query) => {
        const currentOptions = surfaceOptions.current;
        if (!currentOptions.canFetch) return false;
        const enabled = currentOptions.callerEnabled;
        if (
          !(typeof enabled === "function" ? enabled(query) : enabled !== false)
        )
          return false;
        if (query.state.data === undefined && query.state.error === null)
          return true;
        const defaults = queryClient.defaultQueryOptions<R, Error, R, R>({
          queryKey,
        });
        const { restOptions: current } = currentOptions;
        const focus =
          current.refetchOnWindowFocus ?? defaults.refetchOnWindowFocus;
        const policy = typeof focus === "function" ? focus(query) : focus;
        const stale = current.staleTime ?? defaults.staleTime;
        const staleTime = typeof stale === "function" ? stale(query) : stale;
        return (
          staleTime !== "static" &&
          (policy === "always" ||
            (policy !== false && query.isStaleByTime(staleTime)))
        );
      },
      interactive,
      () =>
        surfaceOptions.current.restOptions.refetchOnWindowFocus !== undefined,
    );
  }, [interactive, queryClient, queryHash]);
  const result = useQuery<R>({
    queryKey,
    queryFn: async ({ signal, client }) => {
      const key = circuitKey();
      const query = client.getQueryCache().find({ queryKey, exact: true });
      const initialBatch =
        batchInitial === true && query?.state.data === undefined;
      if (!restOptions.refetchIntervalInBackground && pauseSurfaceRead(method))
        throw new CancelledError({ revert: true });
      const foreground =
        interactive && !isSurfaceHidden() && claimActionQueryForeground(query);
      const bindingTokenAtFetch = currentActionQueryCacheBinding();
      let requestContext: unknown;
      try {
        requestContext = onRequestStart?.();
      } catch {
        console.warn("Action read observer could not capture its local fence");
      }
      assertActionCircuitClosed(key);
      let lastResponse: Response | undefined;
      let result: R;
      try {
        result = await runActionQueryRead(
          client,
          queryKey,
          signal,
          (onResponse) =>
            actionFetch<R>(actionName, method, params, {
              signal,
              errorI18n,
              ...(foreground
                ? { headers: { "X-Agent-Native-Interactive": "1" } }
                : {}),
              ...(beforeSend ? { beforeSend } : {}),
              visibleOnly: !restOptions.refetchIntervalInBackground,
              uiOnly: uiOnly || interactive,
              ...(retryUiCapability === undefined ? {} : { retryUiCapability }),
              ...(priority ? { priority } : {}),
              batch:
                method === "GET" &&
                (initialBatch || canBatchActionQueryFetch(query)),
              ...(initialBatch ? { batchGroup: "initial" } : {}),
              onResponse: (response) => {
                lastResponse = response;
                onResponse(response);
              },
            }),
        );
      } catch (error) {
        try {
          onServerError?.(error);
        } catch {
          console.warn("Action read error observer failed");
        }
        throw error;
      }
      resetActionFailureCircuit(key);
      if (!signal.aborted) {
        if (
          query &&
          canShowPrevious &&
          listEpoch === currentListQueryEpoch() &&
          lastResponse?.headers.get(ACTION_BROWSER_PERSIST_HEADER) ===
            ACTION_BROWSER_PERSIST_ALLOW
        ) {
          listQueryReadEpochs.set(query, listEpoch);
        }
        try {
          onServerResult?.(result, {
            requestContext,
            persistAllowed:
              bindingTokenAtFetch !== undefined &&
              bindingTokenAtFetch === currentActionQueryCacheBinding() &&
              lastResponse?.headers.get(ACTION_BROWSER_PERSIST_HEADER) ===
                ACTION_BROWSER_PERSIST_ALLOW,
          });
        } catch {
          console.warn("Action read result observer failed");
        }
      }
      return result;
    },
    // The failure circuit counts fetch cycles, so a cycle is recorded where
    // React Query gives up on it: the first `retry` call that answers false.
    retry: (failureCount, error) => {
      if (isActionCircuitOpenError(error) || isCancelledError(error))
        return false;
      const again = resolveActionQueryRetry(callerRetry, failureCount, error);
      if (!again && !isAbortError(error)) {
        trackActionCircuitTrip(
          actionName,
          error,
          recordActionFailure(circuitKey(), error),
        );
      }
      return again;
    },
    retryDelay: defaultActionQueryRetryDelay,
    ...(placeholderData === undefined ? {} : { placeholderData }),
    ...restOptions,
    enabled: (query) => {
      if (
        !canFetch ||
        (!restOptions.refetchIntervalInBackground && pauseSurfaceRead(method))
      )
        return false;
      return typeof callerEnabled === "function"
        ? callerEnabled(query)
        : callerEnabled !== false;
    },
    ...(batchRefetches === false
      ? { meta: { ...meta, [UNBATCHED_REFETCHES_META_KEY]: true } }
      : meta === undefined
        ? {}
        : { meta }),
    ...(refetchInterval !== undefined
      ? { refetchInterval: guardActionQueryRefetchInterval(refetchInterval) }
      : {}),
    refetchOnWindowFocus: false,
  });
  // QueryObserver must apply enabled changes before closing a cached opening. The result is not
  // read here: React Query tracks the fields a render reads, and reading extra ones narrows what
  // re-renders a caller that reads `data` outside render.
  useEffect(() => {
    if (interactive)
      finishActionQueryOpening(queryClient.getQueryCache().get<R>(queryHash));
  });
  // Held in a ref so the wrapper keeps one identity across renders and never reads a result field.
  const latestResult = useRef(result);
  latestResult.current = result;
  const foregroundRefetchFn = useCallback(
    (refetchOptions?: Parameters<typeof result.refetch>[0]) =>
      refetchActionQueryInForeground(
        queryClient.getQueryCache().get<R>(queryHash),
        () => latestResult.current.refetch(refetchOptions),
      ),
    [queryClient, queryHash],
  );

  const readState = (target: typeof result): ActionReadState<R> => {
    if (target.isError)
      return {
        status: "failed",
        error: target.error,
        data: target.data,
        retry: foregroundRefetchFn,
      };
    if (target.isSuccess) return { status: "ready", data: target.data };
    return { status: "pending" };
  };

  return new Proxy(result, {
    get: (target, key) => {
      if (key === "readState") return readState(target);
      return key === "refetch" && interactive && foregroundRefetch
        ? foregroundRefetchFn
        : Reflect.get(target, key);
    },
    has: (target, key) => key === "readState" || Reflect.has(target, key),
    ownKeys: (target) => {
      const keys = Reflect.ownKeys(target);
      return keys.includes("readState") ? keys : [...keys, "readState"];
    },
    getOwnPropertyDescriptor: (target, key) =>
      key === "readState"
        ? { configurable: true, enumerable: true, get: () => readState(target) }
        : Reflect.getOwnPropertyDescriptor(target, key),
  }) as typeof result & { readonly readState: ActionReadState<R> };
}

export type ActionReadState<T> =
  | { status: "pending" }
  | {
      status: "failed";
      error: Error;
      data?: T | undefined;
      retry: () => Promise<unknown>;
    }
  | { status: "ready"; data: T };

/**
 * A write that names its resources refreshes only the action queries tagged for
 * them (and untagged ones, whose reads are unknown). A write that names none
 * refreshes every action query.
 */
function actionQueryInvalidation(resources: readonly string[] | undefined) {
  if (!resources?.length)
    return {
      queryKey: ["action"],
      predicate: (query: ActionScopedQuery) =>
        query.meta?.[ACTION_SELF_REFRESHING_META_KEY] !== true,
    };
  const changed = new Set(resources);
  return {
    predicate: (query: ActionScopedQuery) =>
      actionQueryAffectedByResources(query, changed),
  };
}

/**
 * How a failed `useActionMutation` reaches the shared write-failure toast.
 * `mutate` toasts unless an `onError` handles it. `mutateAsync` toasts only
 * when its rejection ends up unhandled (an `await` with no `catch` anywhere up
 * the chain, a dropped promise); a caller that wraps the error in a new `Error`
 * is not reported. `"shared"` toasts every failure even beside the caller's own
 * handling, `"caller"` never toasts.
 */
export type ActionMutationErrorNotification = "auto" | "shared" | "caller";

// A rejection that nobody handled arrives at `unhandledrejection` on whichever
// promise ended the chain (`await p` with no catch ends it on the async
// function's promise, not on `p`), but with the same error object. So the
// error object is the key, not the promise.
let unhandledMutationErrors = new WeakMap<object, string | undefined>();
let unhandledMutationBackstop: ((event: PromiseRejectionEvent) => void) | null =
  null;

function reportUnhandledMutationError(event: PromiseRejectionEvent): void {
  const reason: unknown = event.reason;
  if (typeof reason !== "object" || reason === null) return;
  if (!unhandledMutationErrors.has(reason)) return;
  const label = unhandledMutationErrors.get(reason);
  unhandledMutationErrors.delete(reason);
  reportWriteFailure(reason, { label });
}

function trackUnhandledMutationError(
  error: unknown,
  label: string | undefined,
): void {
  if (typeof window === "undefined") return;
  if (typeof error !== "object" || error === null) return;
  unhandledMutationErrors.set(error, label);
  if (unhandledMutationBackstop) return;
  unhandledMutationBackstop = reportUnhandledMutationError;
  window.addEventListener("unhandledrejection", unhandledMutationBackstop);
}

/** @internal exported for tests */
export function resetUnhandledMutationBackstopForTests(): void {
  if (unhandledMutationBackstop && typeof window !== "undefined") {
    window.removeEventListener("unhandledrejection", unhandledMutationBackstop);
  }
  unhandledMutationBackstop = null;
  unhandledMutationErrors = new WeakMap();
}

function shouldReportWriteFailure(
  mode: ActionMutationErrorNotification,
  handled: boolean,
): boolean {
  if (mode === "caller") return false;
  return mode === "shared" || !handled;
}

/**
 * TanStack runs a per-call onError only for the latest mutate call, so a
 * superseded call's callback never runs. Wrap it so the caller can tell whether
 * this call's callback actually ran.
 */
function trackCallOnError<D, V>(
  options: MutateOptions<D, Error, V> | undefined,
): {
  options: MutateOptions<D, Error, V> | undefined;
  ranCallOnError: () => boolean;
} {
  let ran = false;
  const callOnError = options?.onError;
  const tracked: MutateOptions<D, Error, V> | undefined = callOnError
    ? {
        ...options,
        onError: (...args) => {
          ran = true;
          return callOnError(...args);
        },
      }
    : options;
  return { options: tracked, ranCallOnError: () => ran };
}

/**
 * Private writes accept inputs only at invocation. They do not create a
 * TanStack mutation, expose input callbacks, or return/store raw response bodies.
 * The action must separately disable tools, input auditing and persistence.
 */
export interface PrivateActionMutationOptions {
  privateInputs: true;
  uiOnly: true;
  retry: false;
  retryUiCapability: false;
  timeoutMs?: number;
  resources?: readonly string[];
  skipActionQueryInvalidation?: boolean;
  privateErrorSchema?: {
    safeParse: (
      input: unknown,
    ) =>
      | { success: true; data: PrivateActionErrorMetadata }
      | { success: false };
  };
  onSuccess?: () => unknown;
  onError?: (error: Error) => unknown;
}

interface PrivateActionErrorMetadata {
  errorCode: string;
  details?: Record<string, unknown>;
}

export interface PrivateActionMutationResult<V> {
  mutate: (params: V) => void;
  mutateAsync: (params: V) => Promise<void>;
  reset: () => void;
  status: "idle" | "pending" | "success" | "error";
  isIdle: boolean;
  isPending: boolean;
  isSuccess: boolean;
  isError: boolean;
  error: Error | null;
  data: undefined;
  variables: undefined;
}

type NormalActionMutationOptions<
  TData,
  TVariables,
  TName extends ActionName,
> = NonNullable<
  Parameters<typeof useNormalActionMutation<TData, TVariables, TName>>[1]
> & { privateInputs?: false };

export function useActionMutation<
  _TData = undefined,
  TVariables = undefined,
  TName extends ActionName = ActionName,
>(
  actionName: TName,
  options: PrivateActionMutationOptions,
): PrivateActionMutationResult<
  TVariables extends undefined ? ActionParams<TName> : TVariables
>;
/** Resolve queued results through resolveResult before success callbacks and cache invalidation. */
export function useActionMutation<
  TData = undefined,
  TVariables = undefined,
  TName extends ActionName = ActionName,
>(
  actionName: TName,
  options?: NormalActionMutationOptions<TData, TVariables, TName>,
): UseMutationResult<
  TData extends undefined ? ActionResult<TName> : TData,
  Error,
  TVariables extends undefined ? ActionParams<TName> : TVariables
>;
export function useActionMutation<
  TData = undefined,
  TVariables = undefined,
  TName extends ActionName = ActionName,
>(
  actionName: TName,
  options?:
    | PrivateActionMutationOptions
    | NormalActionMutationOptions<TData, TVariables, TName>,
) {
  type V = TVariables extends undefined ? ActionParams<TName> : TVariables;
  const privateOptions = options?.privateInputs ? options : undefined;
  // Both hooks run on every render. A private call never invokes the normal
  // observer, so neither cache defaults nor global mutation callbacks see it.
  const normal = useNormalActionMutation<TData, TVariables, TName>(
    actionName,
    privateOptions
      ? undefined
      : (options as
          | NormalActionMutationOptions<TData, TVariables, TName>
          | undefined),
  );
  const privateMutation = usePrivateInputMutation<V>(
    actionName,
    privateOptions,
  );
  return privateOptions ? privateMutation : normal;
}

function privateActionScopeHeader(scope: PrivateActionScope): string {
  // Header values accept bytes; escaped JSON preserves Unicode scope fields.
  return JSON.stringify(scope).replace(
    /[\u007f-\uffff]/g,
    (character) =>
      "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0"),
  );
}

function hasPrivateMutationFlags(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const flags = value as Record<string, unknown>;
  try {
    return (
      flags.privateInputs === true &&
      flags.uiOnly === true &&
      flags.retry === false &&
      flags.retryUiCapability === false
    );
  } catch {
    // coercion-ok: false means invalid options; the caller rejects with a sanitized private error.
    return false;
  }
}

function serializePrivateInput(value: unknown): string | undefined {
  return JSON.stringify(value);
}

function privateMutationError(
  cancelled = false,
  status?: number,
  metadata?: PrivateActionErrorMetadata,
): Error {
  const error = new Error(
    cancelled ? "Private action cancelled." : "Private action failed.",
  );
  if (cancelled) error.name = "AbortError";
  if (status !== undefined) Object.assign(error, { status });
  if (metadata) Object.assign(error, { errorCode: metadata.errorCode });
  if (metadata?.details !== undefined)
    Object.assign(error, { details: metadata.details });
  return Object.freeze(error);
}

function usePrivateInputMutation<V>(
  actionName: string,
  options: PrivateActionMutationOptions | undefined,
): PrivateActionMutationResult<V> {
  const queryClient = useQueryClient();
  const [state, setState] = useState<{
    status: PrivateActionMutationResult<V>["status"];
    error: Error | null;
  }>({ status: "idle", error: null });
  const active = useRef<{ controller: AbortController; scope: object } | null>(
    null,
  );
  const mounted = useRef(false);
  const config = useRef({ actionName, options });
  config.current = { actionName, options };
  const cancel = () => {
    const pending = active.current;
    active.current = null;
    pending?.controller.abort();
  };
  useEffect(() => {
    mounted.current = true;
    const unsubscribe = subscribeSessionScope(() => {
      cancel();
      setState({ status: "idle", error: null });
    });
    return () => {
      mounted.current = false;
      unsubscribe();
      cancel();
    };
  }, []);
  useEffect(() => {
    cancel();
    setState({ status: "idle", error: null });
    return cancel;
  }, [actionName, Boolean(options)]);

  const mutateAsync = async (params: V): Promise<void> => {
    const current = config.current;
    const opts = current.options;
    const scope = currentSessionScope();
    const privateScope = currentPrivateActionScope();
    const sessionUnavailable =
      typeof currentSessionIdentity() !== "string" ||
      !privateScope ||
      isEmbedAuthActive();
    if (
      !mounted.current ||
      !opts ||
      !hasPrivateMutationFlags(opts) ||
      sessionUnavailable ||
      active.current
    ) {
      params = undefined as V;
      throw privateMutationError(
        false,
        undefined,
        sessionUnavailable
          ? { errorCode: "private_action_session_unavailable" }
          : undefined,
      );
    }
    const invocation = { controller: new AbortController(), scope };
    active.current = invocation;
    const valid = () =>
      mounted.current &&
      active.current === invocation &&
      currentSessionScope() === scope &&
      currentPrivateActionScope() === privateScope &&
      !isEmbedAuthActive() &&
      hasPrivateMutationFlags(config.current.options) &&
      config.current.actionName === current.actionName;
    setState({ status: "pending", error: null });
    let body: string | undefined;
    let rejectedStatus: number | undefined;
    let rejectedMetadata: PrivateActionErrorMetadata | undefined;
    try {
      try {
        body = serializePrivateInput(params);
      } finally {
        params = undefined as V;
      }
      if (body === undefined || utf8ByteLength(body) > 128 * 1024)
        throw privateMutationError();
      assertAgentNativeApiEnabled(`POST ${current.actionName}`);
      const outcome = { markerFailed: false };
      const request = performActionFetch<unknown>(
        current.actionName,
        "POST",
        {},
        {
          serializedBody: body,
          privateInput: true,
          ...(opts.privateErrorSchema
            ? {
                privateErrorSchema: opts.privateErrorSchema,
                onPrivateError: (metadata: PrivateActionErrorMetadata) => {
                  rejectedMetadata = metadata;
                },
              }
            : {}),
          headers: {
            [PRIVATE_ACTION_SCOPE_HEADER]:
              privateActionScopeHeader(privateScope),
          },
          signal: invocation.controller.signal,
          ...(opts.timeoutMs === undefined
            ? {}
            : { timeoutMs: opts.timeoutMs }),
          uiOnly: true,
          retryUiCapability: false,
          onResponse: (response) => {
            if (response.status >= 400) rejectedStatus = response.status;
            outcome.markerFailed =
              response.headers.get(ACTION_CHANGE_MARKER_HEADER) ===
              ACTION_CHANGE_MARKER_FAILED;
          },
          beforeSend: async () => {
            if (!valid()) throw privateMutationError(true);
          },
        },
      );
      body = undefined;
      await request;
      if (!valid()) throw privateMutationError(true);
      resetActionFailureCircuits();
      if (typeof window !== "undefined")
        window.dispatchEvent(new Event("agentNative:syncActivity"));
      if (!valid()) throw privateMutationError(true);
      let refetched: Promise<void> | undefined;
      let ownEpoch: string | null | undefined;
      if (!opts.skipActionQueryInvalidation || outcome.markerFailed) {
        if (advanceMutationEpoch()) ownEpoch = readMutationEpoch();
        else revokeActionQueryCacheForClient(queryClient);
        refetched = queryClient.invalidateQueries(
          actionQueryInvalidation(opts.resources),
        );
      }
      if (!valid()) throw privateMutationError(true);
      await opts.onSuccess?.();
      if (!valid()) throw privateMutationError(true);
      void Promise.allSettled([refetched]).then(() =>
        requestActionCacheFlush(ownEpoch),
      );
      setState({ status: "success", error: null });
    } catch {
      const isCurrent = valid();
      const error = privateMutationError(
        !isCurrent,
        isCurrent ? rejectedStatus : undefined,
        isCurrent ? rejectedMetadata : undefined,
      );
      if (valid()) {
        setState({ status: "error", error });
        // Callback failures must not carry a reflected input to the caller.
        try {
          await opts.onError?.(error);
        } catch {
          /* Keep the sanitized error. */
        }
      }
      throw error;
    } finally {
      body = undefined;
      params = undefined as V;
      if (active.current === invocation) active.current = null;
    }
  };
  return {
    ...state,
    data: undefined,
    variables: undefined,
    isIdle: state.status === "idle",
    isPending: state.status === "pending",
    isSuccess: state.status === "success",
    isError: state.status === "error",
    mutateAsync,
    mutate: (params) => {
      void mutateAsync(params).catch(() => {});
    },
    reset: () => {
      cancel();
      if (mounted.current) setState({ status: "idle", error: null });
    },
  };
}

function useNormalActionMutation<
  TData = undefined,
  TVariables = undefined,
  TName extends ActionName = ActionName,
>(
  actionName: TName,
  options?: Omit<
    UseMutationOptions<
      TData extends undefined ? ActionResult<TName> : TData,
      Error,
      TVariables extends undefined ? ActionParams<TName> : TVariables
    >,
    "mutationFn"
  > & {
    method?: "POST" | "PUT" | "DELETE";
    skipActionQueryInvalidation?: boolean;
    resolveResult?: (
      data: TData extends undefined ? ActionResult<TName> : TData,
      variables: TVariables extends undefined
        ? ActionParams<TName>
        : TVariables,
    ) => Promise<TData extends undefined ? ActionResult<TName> : TData>;
    /** Commit a local canonical projection before invalidation starts new reads. */
    beforeInvalidate?: (
      data: TData extends undefined ? ActionResult<TName> : TData,
      variables: TVariables extends undefined
        ? ActionParams<TName>
        : TVariables,
      context: unknown,
    ) => void;
    /** The resources this write changes, as `type` or `type:id` tags; see `useActionQuery`. */
    resources?: readonly string[];
    resolveResources?: (
      data: TData extends undefined ? ActionResult<TName> : TData,
      variables: TVariables extends undefined
        ? ActionParams<TName>
        : TVariables,
    ) => readonly string[] | undefined;
    timeoutMs?: number;
    /** Set when the action is declared `uiOnly`, so its first request carries the UI capability. */
    uiOnly?: boolean;
    /** Request a provider foreground scope for a visible browser mutation. */
    interactive?: boolean;
    /**
     * Disable only the transport's capability-recovery resend. Also set
     * `retry: false` to prevent React Query retries for a private write.
     */
    retryUiCapability?: boolean;
    headers?:
      | Record<string, string>
      | ((
          variables: TVariables extends undefined
            ? ActionParams<TName>
            : TVariables,
        ) => Record<string, string> | undefined);
    /**
     * Whether a failed write shows the shared failure toast. Default `"auto"`:
     * `mutate` toasts unless an `onError` (hook-level or per-call) handles it;
     * `mutateAsync` toasts only when the rejection ends up unhandled (a caller
     * that wraps the error in a new `Error` is not reported). Use `"shared"`
     * when your `onError` or `catch` only rolls back or logs, `"caller"` for
     * background saves and deliberate silent swallows.
     */
    errorNotification?: ActionMutationErrorNotification;
    /** Already-translated toast title, for example `t("design.renameFailed")`. */
    errorLabel?: string;
  },
): UseMutationResult<
  TData extends undefined ? ActionResult<TName> : TData,
  Error,
  TVariables extends undefined ? ActionParams<TName> : TVariables
> {
  const queryClient = useQueryClient();
  const errorI18n = (
    useContext(I18nContext) as { i18n: I18nInstance } | undefined
  )?.i18n;
  const {
    method: methodOpt,
    onSuccess,
    skipActionQueryInvalidation = false,
    beforeInvalidate,
    resolveResult,
    resources,
    resolveResources,
    timeoutMs,
    uiOnly,
    interactive = false,
    retryUiCapability,
    headers,
    errorNotification = "auto",
    errorLabel,
    ...restOptions
  } = options ?? {};
  const method = methodOpt ?? "POST";
  const observesProviderWrites = resolveResult !== undefined;

  const pendingProviderWrites = useMemo(
    () => ({
      active: false,
      writes: new Map<
        string,
        {
          scope: object;
          resources: readonly string[] | undefined;
          interactive: boolean;
        }
      >(),
    }),
    [queryClient],
  );
  useEffect(() => {
    if (!observesProviderWrites) return;
    pendingProviderWrites.active = true;
    const unsubscribe = subscribeProviderWriteCompletion((id) => {
      const pending = pendingProviderWrites.writes.get(id);
      pendingProviderWrites.writes.delete(id);
      if (!pending || pending.scope !== currentSessionScope()) return;
      if (!advanceMutationEpoch()) revokeActionQueryCacheForClient(queryClient);
      void invalidateForegroundActionQueries(
        queryClient,
        actionQueryInvalidation(pending.resources),
        pending.interactive,
      ).catch(() => {
        console.warn("Provider write completion refresh failed");
      });
    });
    const unsubscribeScope = subscribeSessionScope(() => {
      pendingProviderWrites.writes.clear();
    });
    return () => {
      pendingProviderWrites.active = false;
      pendingProviderWrites.writes.clear();
      unsubscribe();
      unsubscribeScope();
    };
  }, [observesProviderWrites, pendingProviderWrites, queryClient]);

  type D = TData extends undefined ? ActionResult<TName> : TData;
  type V = TVariables extends undefined ? ActionParams<TName> : TVariables;
  const invocationResources = useRef(
    new WeakMap<object, readonly string[] | undefined>(),
  ).current;
  const pendingResources = useRef(
    new Map<V, Set<{ resources: readonly string[] | undefined }>>(),
  ).current;
  const currentResources = useRef(resources);
  currentResources.current = resources;
  const callerOnMutate =
    queryClient.defaultMutationOptions<UseMutationOptions<D, Error, V>>(
      restOptions,
    ).onMutate;
  const resourcesForPending = (params: V) => {
    const pending = pendingResources.get(params);
    if (!pending?.size) return resources;
    const snapshots = Array.from(pending, (entry) => entry.resources);
    return snapshots.some((snapshot) => !snapshot?.length)
      ? undefined
      : [...new Set(snapshots.flatMap((snapshot) => snapshot ?? []))];
  };

  const mutation = useMutation<D, Error, V>({
    ...restOptions,
    onMutate: (params, context?: MutationFunctionContext) => {
      if (context) {
        const changedResources = resourcesForPending(params);
        if (pendingResources.get(params)?.size === 1)
          pendingResources.delete(params);
        invocationResources.set(
          context,
          changedResources ? [...changedResources] : undefined,
        );
      }
      return callerOnMutate?.(params, context as MutationFunctionContext);
    },
    mutationFn: async (params, context?: MutationFunctionContext) => {
      if (context && !invocationResources.has(context)) {
        invocationResources.set(
          context,
          resources ? [...resources] : undefined,
        );
      }
      const changedResources = context
        ? invocationResources.get(context)
        : resourcesForPending(params);
      const invocationScope = currentSessionScope();
      let markerFailed = false;
      const initialData = await actionFetch<D>(
        actionName,
        method,
        params as Record<string, any>,
        {
          timeoutMs,
          errorI18n,
          uiOnly,
          retryUiCapability,
          headers: interactive
            ? {
                ...(typeof headers === "function" ? headers(params) : headers),
                "X-Agent-Native-Interactive": !isSurfaceHidden() ? "1" : "0",
              }
            : typeof headers === "function"
              ? headers(params)
              : headers,
          onResponse: (response) => {
            markerFailed =
              response.headers.get(ACTION_CHANGE_MARKER_HEADER) ===
              ACTION_CHANGE_MARKER_FAILED;
          },
        },
      );
      let data = initialData;
      if (resolveResult) {
        try {
          data = await resolveResult(initialData, params);
        } catch (error) {
          if (
            error instanceof ProviderWritePendingError &&
            pendingProviderWrites.active &&
            invocationScope === currentSessionScope()
          ) {
            const previous = pendingProviderWrites.writes.get(
              error.progress.id,
            );
            const combinedResources = previous
              ? previous.resources && changedResources?.length
                ? [...new Set([...previous.resources, ...changedResources])]
                : undefined
              : changedResources?.length
                ? [...changedResources]
                : undefined;
            pendingProviderWrites.writes.set(error.progress.id, {
              scope: invocationScope,
              resources: combinedResources,
              interactive: interactive || previous?.interactive === true,
            });
          }
          if (!(error instanceof ProviderWriteFailedError)) {
            if (!advanceMutationEpoch())
              revokeActionQueryCacheForClient(queryClient);
            await invalidateForegroundActionQueries(
              queryClient,
              actionQueryInvalidation(changedResources),
              interactive,
            );
          }
          throw error;
        }
      }
      // A normal success already refreshes these queries in onSuccess. A skip
      // caller manages its own cache, so the failed marker is the only signal
      // that polling did not see this write.
      if (markerFailed && skipActionQueryInvalidation) {
        if (!advanceMutationEpoch())
          revokeActionQueryCacheForClient(queryClient);
        void invalidateForegroundActionQueries(
          queryClient,
          actionQueryInvalidation(changedResources),
          interactive,
        );
      }
      return data;
    },
    onSuccess: (
      data,
      variables,
      onMutateResult,
      mutationContext?: MutationFunctionContext,
    ) => {
      // A write that succeeded may have fixed whatever was failing reads.
      resetActionFailureCircuits();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("agentNative:syncActivity"));
      }
      try {
        beforeInvalidate?.(data, variables, onMutateResult);
      } catch {
        console.warn("Action mutation projection observer failed");
      }
      let refetched: Promise<void> | undefined;
      let ownEpoch: string | null | undefined;
      if (!skipActionQueryInvalidation) {
        if (advanceMutationEpoch()) ownEpoch = readMutationEpoch();
        else revokeActionQueryCacheForClient(queryClient);
        let changedResources = mutationContext
          ? invocationResources.get(mutationContext)
          : resourcesForPending(variables);
        if (resolveResources) {
          try {
            changedResources = resolveResources(data, variables);
          } catch {
            changedResources = undefined;
            console.warn("Action mutation resource resolver failed");
          }
        }
        refetched = invalidateForegroundActionQueries(
          queryClient,
          actionQueryInvalidation(changedResources),
          interactive,
        );
      }
      const result = onSuccess?.(
        data,
        variables,
        onMutateResult,
        mutationContext as MutationFunctionContext,
      );
      void Promise.allSettled([result, refetched]).then(() =>
        requestActionCacheFlush(ownEpoch),
      );
      return result;
    },
  });

  // The wrappers outlive renders and the component, so a failure that lands
  // after unmount still reports. They read this ref instead of closing over
  // options, which keeps their identity stable.
  const reporting = useRef({
    errorNotification,
    errorLabel,
    hookHandled: false,
  });
  reporting.current = {
    errorNotification,
    errorLabel,
    hookHandled: typeof restOptions.onError === "function",
  };
  const attemptAsync = mutation.mutateAsync;
  const startMutation = useCallback<UseMutateAsyncFunction<D, Error, V>>(
    (variables, mutateOptions) => {
      const entry = {
        resources: currentResources.current
          ? [...currentResources.current]
          : undefined,
      };
      const pending = pendingResources.get(variables) ?? new Set();
      pendingResources.set(variables, pending);
      pending.add(entry);
      const release = () => {
        pending.delete(entry);
        if (!pending.size && pendingResources.get(variables) === pending) {
          pendingResources.delete(variables);
        }
      };
      try {
        return attemptAsync(variables, mutateOptions).finally(release);
      } catch (error) {
        release();
        throw error;
      }
    },
    [attemptAsync, pendingResources],
  );

  const mutate = useCallback<UseMutateFunction<D, Error, V>>(
    (variables, mutateOptions) => {
      const call = trackCallOnError(mutateOptions);
      startMutation(variables, call.options).catch((error: unknown) => {
        const { errorNotification, errorLabel, hookHandled } =
          reporting.current;
        const handled = hookHandled || call.ranCallOnError();
        if (shouldReportWriteFailure(errorNotification, handled)) {
          reportWriteFailure(error, { label: errorLabel });
        }
      });
    },
    [startMutation],
  );

  const mutateAsync = useCallback<UseMutateAsyncFunction<D, Error, V>>(
    (variables, mutateOptions) => {
      const call = trackCallOnError(mutateOptions);
      const attempt = startMutation(variables, call.options);
      const { errorNotification, errorLabel, hookHandled } = reporting.current;
      // Only reports; the caller still receives the rejection.
      if (errorNotification === "shared") {
        attempt.catch((error: unknown) =>
          reportWriteFailure(error, { label: errorLabel }),
        );
        return attempt;
      }
      if (errorNotification === "auto" && !hookHandled) {
        return attempt.then(
          (data) => data,
          (error: unknown) => {
            // A per-call onError that ran already handled this rejection.
            if (!call.ranCallOnError()) {
              trackUnhandledMutationError(error, errorLabel);
            }
            throw error;
          },
        );
      }
      return attempt;
    },
    [startMutation],
  );

  return { ...mutation, mutate, mutateAsync };
}
