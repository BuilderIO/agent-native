import {
  APP_STATE_BATCH_ROUTE_HEADER,
  APP_STATE_SEQ_HEADER,
  APP_STATE_WRITER_HEADER,
  TAB_SCOPED_APP_STATE_KEYS,
} from "../shared/app-state-routes.js";
import {
  readSessionInvalidationMarker,
  SESSION_BOOTSTRAP_INVALIDATION_GLOBAL,
} from "../shared/ssr-session-bootstrap.js";
import { agentNativePath } from "./api-path.js";
import { assertAgentNativeApiEnabled } from "./api-surface.js";
import {
  getBrowserTabId,
  isBrowserTabIdForCurrentDocument,
} from "./browser-tab-id.js";
import {
  availableKeepaliveBytes,
  reserveKeepaliveBytes,
} from "./keepalive-budget.js";
import { recordStateWrite } from "./recorder.js";
import {
  currentSessionIdentity,
  currentSessionScope,
  subscribeSessionIdentityPublished,
  subscribeSessionInvalidation,
  subscribeSessionScope,
} from "./session-identity.js";

const APP_STATE_KEY_PATTERN = /^[a-zA-Z0-9_:-]+$/;
const CORE_BEFORE_TURN_STATE_KEYS = [
  "navigation",
  "__url__",
  "pending-selection-context",
  "selection",
] as const;
const pendingMutations = new Map<string, Promise<void>>();
const pendingTurnMutations = new Map<Promise<unknown>, BeforeTurnContext>();
interface TurnMutationState {
  savedRevision: number;
  failure?: { revision: number; error: unknown };
}
interface BeforeTurnContext {
  states: Map<string, TurnMutationState>;
  coreKeys: Set<string>;
  requiredKeys: Map<string, number>;
  flushers: Set<() => void | Promise<void>>;
  gates: Set<(signal: AbortSignal) => boolean | Promise<boolean>>;
}
const beforeTurnContexts = new WeakMap<
  object,
  Map<string, BeforeTurnContext>
>();
const mutationRevisions = new Map<string, number>();
const requestSessionIds = new WeakMap<object, number>();
let nextRequestSessionId = 0;
let appStateSessionScope = currentSessionScope();
let awaitingInitialSession = currentSessionIdentity() === undefined;
let invalidatedSession: { session: object; appState: object } | undefined;
const initialInvalidationMarker =
  typeof window === "undefined"
    ? undefined
    : (window[SESSION_BOOTSTRAP_INVALIDATION_GLOBAL] ??
      readSessionInvalidationMarker());
if (
  typeof window === "undefined" ||
  typeof window.addEventListener === "function"
) {
  subscribeSessionInvalidation(() => {
    const session = currentSessionScope();
    if (!invalidatedSession || invalidatedSession.session !== session) {
      invalidatedSession = { session, appState: appStateSessionScope };
    }
    awaitingInitialSession = false;
    appStateSessionScope = {};
  });
}
subscribeSessionScope(() => {
  const identity = currentSessionIdentity();
  if (
    invalidatedSession &&
    identity !== undefined &&
    invalidatedSession.session !== currentSessionScope()
  ) {
    invalidatedSession = undefined;
  }
  if (
    !awaitingInitialSession ||
    identity === undefined ||
    (initialInvalidationMarker !== undefined &&
      initialInvalidationMarker !== readSessionInvalidationMarker())
  ) {
    appStateSessionScope = currentSessionScope();
  }
  if (identity !== undefined) awaitingInitialSession = false;
});
subscribeSessionIdentityPublished(() => {
  if (currentSessionIdentity() === undefined) return;
  if (invalidatedSession?.session === currentSessionScope()) {
    appStateSessionScope = invalidatedSession.appState;
  }
  invalidatedSession = undefined;
});

function assertAppStateSessionReady(): void {
  if (invalidatedSession) {
    throw new Error("Application state session is being verified");
  }
}

export interface ClientAppStateReadOptions {
  signal?: AbortSignal;
}

export interface ClientAppStateWriteOptions {
  keepalive?: boolean;
  requestSource?: string;
  signal?: AbortSignal;
  /**
   * Send this value in a request of its own. Otherwise a write still waiting
   * on an earlier one takes the value of a later write of the key, and
   * resolves with that. A write with a `signal` always has its own request.
   */
  ownRequest?: boolean;
}

function appStateUrl(key: string): string {
  if (!APP_STATE_KEY_PATTERN.test(key)) {
    throw new TypeError(
      "Application state keys may only contain letters, numbers, underscores, hyphens, and colons.",
    );
  }
  return agentNativePath(`/_agent-native/application-state/${key}`);
}

function buildHeaders(requestSource?: string): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (typeof window !== "undefined") {
    headers["X-Agent-Native-Browser-Tab"] = getBrowserTabId();
  }
  Object.assign(headers, requestSourceHeader(requestSource));
  return headers;
}

function requestSourceHeader(requestSource?: string): Record<string, string> {
  if (!requestSource) return {};
  return {
    "X-Request-Source": isBrowserTabIdForCurrentDocument(requestSource)
      ? getBrowserTabId()
      : requestSource,
  };
}

// This page load's writes are numbered in the order they're made, so the
// server can skip one that lands after a newer write to its row (see
// AppStateWriteOrder in the store). The tab id outlives a reload and the count
// doesn't, so the writer is a fresh id per page load.
const pageWriter = `page-${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 12)}`;
let lastWriteSeq = 0;

function nextWriteSeq(): number {
  lastWriteSeq += 1;
  return lastWriteSeq;
}

function writerHeader(): Record<string, string> {
  return { [APP_STATE_WRITER_HEADER]: pageWriter };
}

function writeOrderHeaders(seq: number): Record<string, string> {
  return { ...writerHeader(), [APP_STATE_SEQ_HEADER]: String(seq) };
}

function browserTabHeaders(): Record<string, string> | undefined {
  return typeof window === "undefined"
    ? undefined
    : { "X-Agent-Native-Browser-Tab": getBrowserTabId() };
}

// Identifies the server row a key reaches, so writes and reads through
// `navigation` and through `navigation:<this tab>` wait on each other.
function requestKey(key: string): string {
  const session = appStateSessionScope;
  let sessionId = requestSessionIds.get(session);
  if (sessionId === undefined) {
    sessionId = ++nextRequestSessionId;
    requestSessionIds.set(session, sessionId);
  }
  const tab = typeof window === "undefined" ? null : getBrowserTabId();
  const storageKey =
    tab && TAB_SCOPED_APP_STATE_KEYS.has(key) ? `${key}:${tab}` : key;
  return JSON.stringify([
    sessionId,
    agentNativePath("/_agent-native/application-state"),
    tab,
    storageKey,
  ]);
}

function appStateTurnScope(): string {
  return JSON.stringify([
    agentNativePath("/_agent-native/application-state"),
    typeof window === "undefined" ? null : getBrowserTabId(),
  ]);
}

function currentBeforeTurnContext(): BeforeTurnContext {
  const session = appStateSessionScope;
  let contexts = beforeTurnContexts.get(session);
  if (!contexts) {
    contexts = new Map();
    beforeTurnContexts.set(session, contexts);
  }
  const scope = appStateTurnScope();
  let context = contexts.get(scope);
  if (!context) {
    const coreKeys = new Set<string>();
    const tab = typeof window === "undefined" ? undefined : getBrowserTabId();
    for (const key of CORE_BEFORE_TURN_STATE_KEYS) {
      coreKeys.add(requestKey(key));
      if (tab) coreKeys.add(requestKey(`${key}:${tab}`));
    }
    context = {
      states: new Map(),
      coreKeys,
      requiredKeys: new Map(),
      flushers: new Set(),
      gates: new Set(),
    };
    contexts.set(scope, context);
  }
  return context;
}

/** Keep app-owned context required while its editor or view is mounted. */
export function registerBeforeAgentTurnStateKeys(
  keys: readonly string[],
): () => void {
  for (const key of keys) appStateUrl(key);
  const context = currentBeforeTurnContext();
  const ids = [...new Set(keys.map(requestKey))];
  for (const id of ids)
    context.requiredKeys.set(id, (context.requiredKeys.get(id) ?? 0) + 1);
  let registered = true;
  return () => {
    if (!registered) return;
    registered = false;
    for (const id of ids) {
      const count = context.requiredKeys.get(id) ?? 0;
      if (count <= 1) context.requiredKeys.delete(id);
      else context.requiredKeys.set(id, count - 1);
    }
  };
}

/** Register deferred UI state or editor saves that must precede a new turn. */
export function registerBeforeAgentTurnFlush(
  flush: () => void | Promise<void>,
): () => void {
  const context = currentBeforeTurnContext();
  context.flushers.add(flush);
  return () => {
    context.flushers.delete(flush);
  };
}

/** Let a host hold a message before it is sent; return false to cancel it. */
export function registerBeforeAgentTurnGate(
  gate: (signal: AbortSignal) => boolean | Promise<boolean>,
): () => void {
  const context = currentBeforeTurnContext();
  context.gates.add(gate);
  notifyGateListeners();
  return () => {
    context.gates.delete(gate);
    notifyGateListeners();
  };
}

const gateListeners = new Set<() => void>();

function notifyGateListeners() {
  for (const listener of [...gateListeners]) listener();
}

export function subscribeBeforeAgentTurnGates(listener: () => void) {
  gateListeners.add(listener);
  return () => {
    gateListeners.delete(listener);
  };
}

/** Lets the composer skip its pre-submit path in apps that registered no gate. */
export function hasBeforeAgentTurnGates(): boolean {
  return currentBeforeTurnContext().gates.size > 0;
}

/**
 * Kept apart from flushClientAppStateBeforeAgentTurn, whose 25 s timeout
 * would cancel a gate that waits on a dialog the user left open. Aborting
 * resolves to false even if a gate is still waiting, so Cancel never hangs.
 */
export async function runBeforeAgentTurnGates(
  signal: AbortSignal,
): Promise<boolean> {
  if (signal.aborted) return false;
  const aborted = new Promise<false>((resolve) =>
    signal.addEventListener("abort", () => resolve(false), { once: true }),
  );
  for (const gate of [...currentBeforeTurnContext().gates]) {
    if (!(await Promise.race([gate(signal), aborted]))) return false;
  }
  return true;
}

/**
 * Await all in-flight writes. Retained failures gate core context and keys
 * registered by a mounted owner. Custom keys opt in with
 * registerBeforeAgentTurnStateKeys; owner flushers perform recovery.
 * Failed writes are never replayed without their owner's intent and fencing.
 */
export async function flushClientAppStateBeforeAgentTurn(
  signal?: AbortSignal,
): Promise<void> {
  assertAppStateSessionReady();
  const context = currentBeforeTurnContext();
  const pendingInScope = () =>
    [...pendingTurnMutations]
      .filter(([, mutationContext]) => mutationContext === context)
      .map(([mutation]) => mutation);
  const deadline = new AbortController();
  const timer = setTimeout(
    () => deadline.abort(new Error("Application state save timed out")),
    25_000,
  );
  const boundedSignal = signal
    ? AbortSignal.any([signal, deadline.signal])
    : deadline.signal;
  try {
    boundedSignal.throwIfAborted();
    const inFlight = pendingInScope();
    await awaitWithAbort(
      Promise.all([
        ...inFlight,
        ...[...context.flushers].map((flush) =>
          Promise.resolve().then(() => {
            if (currentBeforeTurnContext() !== context) {
              throw new Error(
                "Application state scope changed before the agent turn",
              );
            }
            if (context.flushers.has(flush)) return flush();
          }),
        ),
      ]),
      boundedSignal,
    );
    while (pendingInScope().length > 0) {
      await awaitWithAbort(Promise.all(pendingInScope()), boundedSignal);
    }
    if (currentBeforeTurnContext() !== context) {
      throw new Error("Application state scope changed before the agent turn");
    }
    for (const [id, state] of context.states) {
      if (
        state.failure &&
        (context.coreKeys.has(id) || context.requiredKeys.has(id))
      ) {
        throw state.failure.error;
      }
    }
  } finally {
    clearTimeout(timer);
  }
}

export function isClientAppStateMutationPending(key: string): boolean {
  return pendingMutations.has(requestKey(key));
}

function runClientAppStateMutation<T>(
  key: string,
  operation: () => Promise<T>,
  saved: (result: T) => boolean = () => true,
  startedOperation?: () => Promise<T> | undefined,
): Promise<T> {
  const id = requestKey(key);
  const context = currentBeforeTurnContext();
  const state: TurnMutationState = context.states.get(id) ?? {
    savedRevision: 0,
  };
  context.states.set(id, state);
  const previous = pendingMutations.get(id);
  // A later write must not fold into one queued before this mutation.
  queuedReplacements.delete(id);
  const revision = (mutationRevisions.get(id) ?? 0) + 1;
  mutationRevisions.set(id, revision);
  const mutation = (async () => {
    if (previous) await previous;
    const underway = startedOperation?.();
    if (underway) return underway;
    if (currentBeforeTurnContext() !== context) {
      throw new Error("Application state scope changed before saving");
    }
    return operation();
  })();
  pendingTurnMutations.set(mutation, context);
  let pending!: Promise<void>;
  const clearPending = () => {
    pendingTurnMutations.delete(mutation);
    if (pendingMutations.get(id) === pending) {
      pendingMutations.delete(id);
    }
  };
  pending = mutation.then(
    (result) => {
      clearPending();
      if (saved(result)) {
        state.savedRevision = Math.max(state.savedRevision, revision);
        if (state.failure && state.failure.revision <= state.savedRevision) {
          delete state.failure;
        }
      }
    },
    (error: unknown) => {
      clearPending();
      if (
        revision > state.savedRevision &&
        revision >= (state.failure?.revision ?? 0)
      ) {
        state.failure = { revision, error };
      }
    },
  );
  pendingMutations.set(id, pending);
  return mutation;
}

// Compare-and-sets and writes with an abort signal keep their own requests. A
// write queued behind one never goes ahead of it when the page hides (see
// flushOnPageHide): the server doesn't order compare-and-sets, and a signalled
// write may yet be aborted. Holds these per key until they settle.
interface Barrier {
  settled: boolean;
}
const unsettledBarriers = new Map<string, Set<Barrier>>();

function runBarrierMutation<T>(
  key: string,
  operation: () => Promise<T>,
  saved?: (result: T) => boolean,
): Promise<T> {
  const id = requestKey(key);
  const barrier: Barrier = { settled: false };
  const barriers = unsettledBarriers.get(id) ?? new Set<Barrier>();
  barriers.add(barrier);
  unsettledBarriers.set(id, barriers);
  const mutation = runClientAppStateMutation(key, operation, saved);
  const settle = () => {
    barrier.settled = true;
    barriers.delete(barrier);
    if (barriers.size === 0 && unsettledBarriers.get(id) === barriers) {
      unsettledBarriers.delete(id);
    }
  };
  mutation.then(settle, settle);
  return mutation;
}

// Writes sent as their own request (`ownRequest`) that wait for an earlier
// write to their key. They're numbered like queued writes, so a keepalive one
// can go at once when the page hides, or when it's made while the page is
// hidden and may get no later chance.
interface WaitingOwnRequest {
  keepalive: boolean;
  /** Barriers made before it, which it never goes ahead of. */
  barriersAhead: Barrier[];
  start: () => Promise<unknown>;
}
const waitingOwnRequests = new Set<WaitingOwnRequest>();

function runOwnRequestMutation<T>(
  key: string,
  keepalive: boolean,
  operation: () => Promise<T>,
): Promise<T> {
  const context = currentBeforeTurnContext();
  let started: Promise<T> | undefined;
  const waiting: WaitingOwnRequest = {
    keepalive,
    barriersAhead: [...(unsettledBarriers.get(requestKey(key)) ?? [])],
    start: () => {
      waitingOwnRequests.delete(waiting);
      return (started ??=
        currentBeforeTurnContext() === context
          ? operation()
          : Promise.reject(
              new Error("Application state scope changed before saving"),
            ));
    },
  };
  waitingOwnRequests.add(waiting);
  watchPageHide();
  const mutation = runClientAppStateMutation(
    key,
    () => waiting.start() as Promise<T>,
    undefined,
    () => started,
  );
  const forget = () => {
    waitingOwnRequests.delete(waiting);
  };
  mutation.then(forget, forget);
  if (pageIsHiding()) startWaitingOwnRequest(waiting);
  return mutation;
}

// Its caller hears how it went once the earlier write settles.
function startWaitingOwnRequest(waiting: WaitingOwnRequest): void {
  if (!waiting.keepalive || !waitingOwnRequests.has(waiting)) return;
  if (waiting.barriersAhead.some((barrier) => !barrier.settled)) return;
  waiting.start().catch(() => {});
}

interface Replacement {
  method: "PUT" | "DELETE";
  body?: string | undefined;
  requestSource?: string | undefined;
  keepalive?: boolean | undefined;
}

interface QueuedReplacement {
  key: string;
  id: string;
  context: BeforeTurnContext;
  replacement: Replacement;
  started: boolean;
  sent: boolean;
  /** Whether the request on the wire actually carries keepalive. */
  sentKeepalive: boolean;
  /** This write's number in the page's order, given when it's made. */
  seq: number;
  pending?: Promise<void> | undefined;
  result: Promise<unknown>;
  running?: Promise<unknown>;
  settle?: {
    resolve: (value: unknown) => void;
    reject: (error: unknown) => void;
  };
}

// Screens rewrite the same key in bursts (a collection view settles its
// navigation state a dozen times as it loads) and several keys at once (a
// page switch writes navigation, selection and editor state together).
// Writes that start in the same tick go out as one request, and each key
// sends at most the write in flight and one more: a write made while another
// waits replaces the waiting one's value, and every caller gets the result of
// the latest. The server still ends on the latest value, as soon as the
// earlier write lands.
const queuedReplacements = new Map<string, QueuedReplacement>();
const inFlightReplacements = new Map<string, QueuedReplacement>();
let unsentReplacements: QueuedReplacement[] = [];
let replacementFlushTimer: ReturnType<typeof setTimeout> | undefined;
// Set once a server shows it has no batch route; every write then takes its
// own route again until the page reloads.
let batchWritesUnsupported = false;
// Set once the batch route has answered this page. Until then, writes sent as
// the page hides take their own routes: falling back from a server without
// the batch route needs the page to live on and send them again.
let batchRouteConfirmed = false;

// Keepalive requests from this module (writes, deletes and compare-and-sets)
// hold their bytes of the page's keepalive allowance until they finish. They
// share it with action calls and leave room for a document save (see
// keepalive-budget), and a request that doesn't fit goes without keepalive
// rather than fail.
const MAX_BATCH_WRITES = 100;

function encodedLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

function claimKeepalive(body: string | undefined): (() => void) | undefined {
  return reserveKeepaliveBytes("app-state", encodedLength(body ?? ""));
}

/**
 * The keepalive part of a request's init: omitted when the caller didn't ask,
 * and false when the budget has no room for this body.
 */
function keepaliveRequest(
  wanted: boolean | undefined,
  body: string | undefined,
): { init: { keepalive?: boolean }; release: () => void } {
  const none = () => {};
  if (wanted === undefined) return { init: {}, release: none };
  const release = wanted ? claimKeepalive(body) : undefined;
  return release
    ? { init: { keepalive: true }, release }
    : { init: { keepalive: false }, release: none };
}

function sameReplacement(a: Replacement, b: Replacement): boolean {
  return (
    a.method === b.method &&
    a.body === b.body &&
    a.requestSource === b.requestSource
  );
}

function mergeReplacement(
  id: string,
  target: QueuedReplacement,
  replacement: Replacement,
): Promise<unknown> {
  target.replacement = {
    ...replacement,
    keepalive: replacement.keepalive || target.replacement.keepalive,
  };
  mutationRevisions.set(id, (mutationRevisions.get(id) ?? 0) + 1);
  return target.result;
}

function replaceClientAppState(
  key: string,
  replacement: Replacement,
): Promise<unknown> {
  appStateUrl(key);
  const id = requestKey(key);
  const context = currentBeforeTurnContext();
  const queued = queuedReplacements.get(id);
  if (queued?.context === context)
    return mergeReplacement(id, queued, replacement);
  const inFlight = inFlightReplacements.get(id);
  if (
    inFlight?.context === context &&
    inFlight.pending === pendingMutations.get(id)
  ) {
    // Not sent yet: it can still carry this value instead.
    if (!inFlight.sent) return mergeReplacement(id, inFlight, replacement);
    // The request on the wire already writes this, and nothing follows it,
    // as long as it also survives the page when this caller needs that.
    if (
      sameReplacement(inFlight.replacement, replacement) &&
      (inFlight.sentKeepalive || !wantsKeepalive(replacement))
    ) {
      return inFlight.result;
    }
  }
  const entry = {
    key,
    id,
    context,
    replacement,
    started: false,
    sent: false,
    sentKeepalive: false,
    seq: nextWriteSeq(),
  } as QueuedReplacement;
  entry.result = runClientAppStateMutation(key, () => startReplacement(entry));
  entry.pending = pendingMutations.get(id);
  if (!entry.started) queuedReplacements.set(id, entry);
  return entry.result;
}

// Hands an entry to the next flush. Runs when the key's earlier write settles,
// or sooner when the page is unloading (see flushOnPageHide).
function startReplacement(entry: QueuedReplacement): Promise<unknown> {
  if (entry.running) return entry.running;
  const id = entry.id;
  entry.started = true;
  if (queuedReplacements.get(id) === entry) queuedReplacements.delete(id);
  inFlightReplacements.set(id, entry);
  entry.running = new Promise<unknown>((resolve, reject) => {
    entry.settle = { resolve, reject };
    unsentReplacements.push(entry);
    watchPageHide();
    // A hidden page may never run the timer, so the write goes now.
    if (pageIsHiding()) flushReplacements();
    else replacementFlushTimer ??= setTimeout(flushReplacements, 0);
  }).finally(() => {
    if (inFlightReplacements.get(id) === entry) {
      inFlightReplacements.delete(id);
    }
  });
  return entry.running;
}

// Once the page starts hiding, a write may not get another chance to go out,
// so waiting writes go at once and every write sent from then on asks for
// keepalive (within the budget). That covers writes that pagehide handlers
// make before or after this one, and writes made while the tab is hidden.
let pageHidden = false;
let pageHideWatched = false;

function pageIsHiding(): boolean {
  return (
    pageHidden ||
    (typeof document !== "undefined" && document.visibilityState === "hidden")
  );
}

function wantsKeepalive(replacement: Replacement): boolean {
  return replacement.keepalive === true || pageIsHiding();
}

function watchPageHide(): void {
  if (
    pageHideWatched ||
    typeof window === "undefined" ||
    typeof window.addEventListener !== "function" ||
    typeof document === "undefined"
  ) {
    return;
  }
  pageHideWatched = true;
  window.addEventListener("pagehide", flushOnPageHide);
  window.addEventListener("pageshow", () => {
    pageHidden = false;
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden") return;
    // A hidden tab may be discarded without a pagehide.
    for (const waiting of [...waitingOwnRequests]) {
      startWaitingOwnRequest(waiting);
    }
    flushReplacements();
  });
}

function flushOnPageHide(): void {
  pageHidden = true;
  // A keepalive write or delete still waiting for an earlier write to its key
  // would never start once the page is gone, so it goes now, alongside that
  // write. It's numbered after the earlier one, so the server skips the
  // earlier one if it lands last. The server keeps no record of a delete,
  // though, so an earlier write landing after one brings the row back.
  // A keepalive write sent as its own request goes now too, unless a
  // compare-and-set or a signalled write made before it is still unsettled.
  // Nothing else goes ahead of a compare-and-set or a signalled write.
  for (const waiting of [...waitingOwnRequests]) {
    startWaitingOwnRequest(waiting);
  }
  for (const entry of [...queuedReplacements.values()]) {
    if (unsettledBarriers.has(entry.id)) continue;
    if (entry.replacement.keepalive) {
      // Its caller hears how it went through entry.result, once the earlier
      // write settles.
      startReplacement(entry).catch(() => {});
    }
  }
  flushReplacements();
}

function flushReplacements(): void {
  if (replacementFlushTimer !== undefined) clearTimeout(replacementFlushTimer);
  replacementFlushTimer = undefined;
  const entries = unsentReplacements;
  unsentReplacements = [];
  for (const entry of entries) entry.sent = true;
  const plain = entries.filter((entry) => !wantsKeepalive(entry.replacement));
  for (let i = 0; i < plain.length; i += MAX_BATCH_WRITES) {
    sendChunk(plain.slice(i, i + MAX_BATCH_WRITES), false);
  }
  // Keepalive writes are packed into requests that each fit what is left of
  // the budget, so one large write can't take the others' keepalive away.
  let chunk: QueuedReplacement[] = [];
  let chunkBytes = BATCH_BODY_OVERHEAD;
  for (const entry of entries) {
    if (!wantsKeepalive(entry.replacement)) continue;
    // Each item after the first adds a comma.
    const bytes = encodedLength(batchItem(entry));
    if (
      chunk.length > 0 &&
      (chunk.length >= MAX_BATCH_WRITES ||
        chunkBytes + 1 + bytes > availableKeepaliveBytes("app-state"))
    ) {
      sendChunk(chunk, true);
      chunk = [];
      chunkBytes = BATCH_BODY_OVERHEAD;
    }
    chunkBytes += chunk.length > 0 ? 1 + bytes : bytes;
    chunk.push(entry);
  }
  if (chunk.length > 0) sendChunk(chunk, true);
}

function sendChunk(chunk: QueuedReplacement[], keepalive: boolean): void {
  const context = currentBeforeTurnContext();
  const eligible = chunk.filter((entry) => {
    if (entry.context === context) return true;
    entry.settle?.reject(
      new Error("Application state scope changed before saving"),
    );
    return false;
  });
  if (eligible.length === 0) return;
  if (
    eligible.length === 1 ||
    batchWritesUnsupported ||
    (pageIsHiding() && !batchRouteConfirmed)
  ) {
    for (const entry of eligible) sendEach(entry, keepalive);
  } else {
    void sendBatch(eligible, keepalive);
  }
}

function sendEach(entry: QueuedReplacement, keepalive: boolean): void {
  void sendReplacement(entry, keepalive).then(
    entry.settle?.resolve,
    entry.settle?.reject,
  );
}

type BatchWriteResult =
  | { ok: true; value: unknown }
  | { ok: false; status: number; error: string };

const BATCH_BODY_OVERHEAD = encodedLength(`{"writes":[]}`);

function batchItem({
  key,
  seq,
  replacement: { method, body, requestSource },
}: QueuedReplacement): string {
  const source = requestSourceHeader(requestSource)["X-Request-Source"];
  return `{"key":${JSON.stringify(key)}${
    method === "DELETE" ? `,"delete":true` : `,"value":${body}`
  }${source ? `,"requestSource":${JSON.stringify(source)}` : ""},"seq":${seq}}`;
}

async function sendBatch(
  entries: QueuedReplacement[],
  wantKeepalive: boolean,
): Promise<void> {
  const body = `{"writes":[${entries.map(batchItem).join(",")}]}`;
  const operation = `Write application state [${entries
    .map(({ key }) => key)
    .join(", ")}]`;
  const keepalive = keepaliveRequest(wantKeepalive || undefined, body);
  for (const entry of entries)
    entry.sentKeepalive = keepalive.init.keepalive === true;
  let response: Response;
  try {
    response = await fetch(
      agentNativePath("/_agent-native/application-state"),
      {
        method: "POST",
        headers: { ...buildHeaders(), ...writerHeader() },
        body,
        ...keepalive.init,
      },
    );
  } catch (error) {
    for (const entry of entries) entry.settle?.reject(error);
    return;
  } finally {
    keepalive.release();
  }
  // From here the route may have written: an answer that can't be read or
  // doesn't make sense is an error for every caller, never a reason to send
  // the writes again over whatever has changed since.
  if (responseHeader(response, APP_STATE_BATCH_ROUTE_HEADER) === "1") {
    batchRouteConfirmed = true;
  }
  let results: BatchWriteResult[];
  try {
    if (batchRouteAbsent(response)) {
      batchWritesUnsupported = true;
      void response.body?.cancel().catch(() => {});
      for (const entry of entries) sendEach(entry, wantKeepalive);
      return;
    }
    results = response.ok
      ? parseBatchResults(await response.text(), entries.length, operation)
      : await parseAppStateResponse<never>(response, operation);
  } catch (error) {
    for (const entry of entries) entry.settle?.reject(error);
    return;
  }
  entries.forEach((entry, index) => {
    const result = results[index] as BatchWriteResult;
    if (result.ok) {
      entry.settle?.resolve(result.value ?? null);
      return;
    }
    const error = new Error(
      `${entry.replacement.method === "PUT" ? "Write" : "Delete"} application state "${entry.key}" failed: ${result.error}`,
    );
    (error as { status?: number }).status = result.status;
    entry.settle?.reject(error);
  });
}

// A server without the batch route never runs it, so nothing was written:
// it answers 404 or 405, or hands the POST to the app's pages, which answer
// with HTML. The route marks its own answers and always answers JSON.
function batchRouteAbsent(response: Response): boolean {
  if (responseHeader(response, APP_STATE_BATCH_ROUTE_HEADER) === "1") {
    return false;
  }
  if (response.status === 404 || response.status === 405) return true;
  const type = responseHeader(response, "content-type") ?? "";
  return response.ok && !/\bjson\b/i.test(type);
}

function responseHeader(response: Response, name: string): string | null {
  try {
    return response.headers.get(name);
  } catch {
    // coercion-ok: a response stand-in without headers (some test doubles)
    // reads as one that doesn't carry the header.
    return null;
  }
}

function parseBatchResults(
  raw: string,
  count: number,
  operation: string,
): BatchWriteResult[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = undefined;
  }
  const results = (parsed as { results?: unknown } | null)?.results;
  if (
    Array.isArray(results) &&
    results.length === count &&
    results.every(isBatchWriteResult)
  ) {
    return results;
  }
  throw new Error(
    `${operation} returned an unexpected payload: ${raw.slice(0, 200)}`,
  );
}

function isBatchWriteResult(value: unknown): value is BatchWriteResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Record<string, unknown>;
  return (
    result.ok === true ||
    (result.ok === false &&
      typeof result.status === "number" &&
      typeof result.error === "string")
  );
}

async function sendReplacement(
  entry: QueuedReplacement,
  wantKeepalive: boolean,
): Promise<unknown> {
  if (entry.context !== currentBeforeTurnContext()) {
    throw new Error("Application state scope changed before saving");
  }
  const { key } = entry;
  const { method, body, requestSource, keepalive: asked } = entry.replacement;
  const order = writeOrderHeaders(entry.seq);
  const keepalive = keepaliveRequest(
    wantKeepalive ? true : asked === undefined ? undefined : false,
    body,
  );
  entry.sentKeepalive = keepalive.init.keepalive === true;
  let response: Response;
  try {
    response = await fetch(appStateUrl(key), {
      method,
      headers:
        method === "PUT"
          ? { ...buildHeaders(requestSource), ...order }
          : {
              "X-Agent-Native-CSRF": "1",
              ...(browserTabHeaders() ?? {}),
              ...requestSourceHeader(requestSource),
              ...order,
            },
      ...(body === undefined ? {} : { body }),
      ...keepalive.init,
    });
  } finally {
    keepalive.release();
  }
  return parseAppStateResponse<unknown>(
    response,
    method === "PUT"
      ? `Write application state "${key}"`
      : `Delete application state "${key}"`,
  );
}

async function parseAppStateResponse<T>(
  response: Response,
  operation: string,
): Promise<T> {
  let raw = "";
  try {
    raw = await response.text();
  } catch (err) {
    const cause = err instanceof Error ? err.message : String(err);
    const error = new Error(
      `${String(operation)} failed: response body could not be read: ${cause}`,
    );
    (error as { status?: number }).status = response.status;
    throw error;
  }

  let data: unknown = undefined;
  if (raw.length > 0) {
    try {
      data = JSON.parse(raw);
    } catch {
      if (response.ok) {
        const error = new Error(
          `${String(operation)} returned a non-JSON ${response.status} response: ${raw.slice(
            0,
            200,
          )}`,
        );
        (error as { status?: number }).status = response.status;
        throw error;
      }
    }
  }

  if (!response.ok) {
    const message =
      (data &&
        typeof data === "object" &&
        ("error" in data || "message" in data) &&
        String(
          (data as { error?: unknown; message?: unknown }).error ??
            (data as { error?: unknown; message?: unknown }).message,
        )) ||
      raw.slice(0, 200) ||
      response.statusText ||
      `HTTP ${response.status}`;
    const error = new Error(`${String(operation)} failed: ${String(message)}`);
    (error as { status?: number }).status = response.status;
    throw error;
  }

  return (data ?? null) as T;
}

function jsonBody(value: unknown): string {
  const body = JSON.stringify(value);
  if (body === undefined) {
    throw new TypeError(
      "Application state values must be JSON-serializable. Use deleteClientAppState or setClientAppState with undefined to clear a key.",
    );
  }
  return body;
}

export interface ClientAppStateBatch {
  values: Record<string, unknown>;
  missing: string[];
}

class AppStateScopeChangedError extends Error {
  constructor() {
    super("Application state scope changed before reading");
  }
}

const MAX_BATCH_KEYS = 100;

export async function readClientAppStateMany(
  keys: readonly string[],
  options: ClientAppStateReadOptions = {},
): Promise<ClientAppStateBatch> {
  assertAppStateSessionReady();
  assertAgentNativeApiEnabled(`read application state [${keys.join(", ")}]`);
  const context = currentBeforeTurnContext();
  const session = currentSessionScope();
  const assertScope = () => {
    if (
      currentBeforeTurnContext() !== context ||
      currentSessionScope() !== session
    ) {
      throw new AppStateScopeChangedError();
    }
  };
  const unique = [...new Set(keys)];
  for (const key of unique) appStateUrl(key);
  if (unique.length === 0) return { values: {}, missing: [] };

  while (true) {
    const revisions = new Map(
      unique.map((key) => {
        const id = requestKey(key);
        return [id, mutationRevisions.get(id) ?? 0] as const;
      }),
    );
    const pending = unique.flatMap((key) => {
      const mutation = pendingMutations.get(requestKey(key));
      return mutation ? [mutation] : [];
    });
    await awaitWithAbort(Promise.all(pending), options.signal);
    assertScope();
    if (
      unique.some((key) => {
        const id = requestKey(key);
        return revisions.get(id) !== (mutationRevisions.get(id) ?? 0);
      })
    ) {
      continue;
    }
    const merged: ClientAppStateBatch = { values: {}, missing: [] };
    for (let i = 0; i < unique.length; i += MAX_BATCH_KEYS) {
      const chunk = unique.slice(i, i + MAX_BATCH_KEYS);
      const browserHeaders = browserTabHeaders();
      const url = `${agentNativePath("/_agent-native/application-state")}?keys=${chunk
        .map(encodeURIComponent)
        .join(",")}`;
      const response = await fetch(url, {
        method: "GET",
        cache: "no-store",
        ...(browserHeaders ? { headers: browserHeaders } : {}),
        signal: options.signal,
      });
      const batch = await parseAppStateResponse<ClientAppStateBatch | null>(
        response,
        `Read application state [${chunk.join(", ")}]`,
      );
      if (!batch || typeof batch !== "object" || !batch.values) {
        throw new Error(
          `Read application state [${chunk.join(", ")}] returned an unexpected payload.`,
        );
      }
      assertScope();
      Object.assign(merged.values, batch.values);
      merged.missing.push(...(batch.missing ?? []));
    }
    if (
      unique.every((key) => {
        const id = requestKey(key);
        return revisions.get(id) === (mutationRevisions.get(id) ?? 0);
      })
    ) {
      return merged;
    }
  }
}

let pendingBatch:
  | {
      keys: Set<string>;
      promise: Promise<ClientAppStateBatch>;
      context: BeforeTurnContext;
      session: object;
    }
  | undefined;

function scheduleBatchedRead(key: string): Promise<ClientAppStateBatch> {
  const context = currentBeforeTurnContext();
  const session = currentSessionScope();
  if (pendingBatch?.context === context && pendingBatch.session === session) {
    pendingBatch.keys.add(key);
    return pendingBatch.promise;
  }
  const keys = new Set([key]);
  const promise = new Promise<ClientAppStateBatch>((resolve, reject) => {
    setTimeout(() => {
      if (pendingBatch?.promise === promise) pendingBatch = undefined;
      if (
        currentBeforeTurnContext() !== context ||
        currentSessionScope() !== session
      ) {
        reject(new AppStateScopeChangedError());
        return;
      }
      readClientAppStateMany([...keys]).then(resolve, reject);
    }, 0);
  });
  pendingBatch = { keys, promise, context, session };
  return promise;
}

function awaitWithAbort<T>(
  promise: Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  if (!signal) return promise;
  const abortReason = () =>
    signal.reason ?? new Error("The operation was aborted");
  if (signal.aborted) return Promise.reject(abortReason());
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      cleanup();
      reject(abortReason());
    };
    const cleanup = () => signal.removeEventListener("abort", onAbort);
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        cleanup();
        if (signal.aborted) reject(abortReason());
        else resolve(value);
      },
      (error) => {
        cleanup();
        reject(error);
      },
    );
  });
}

export async function readClientAppState<T = unknown>(
  key: string,
  options: ClientAppStateReadOptions = {},
): Promise<T | null> {
  assertAppStateSessionReady();
  appStateUrl(key);
  if (options.signal?.aborted) {
    throw options.signal.reason ?? new Error("Aborted");
  }
  const initialIdentityUnknown = currentSessionIdentity() === undefined;
  let scopeChanges = 0;
  let readScope = currentSessionScope();
  const unsubscribe = subscribeSessionScope(() => scopeChanges++);
  try {
    let batch: ClientAppStateBatch;
    try {
      batch = await awaitWithAbort(scheduleBatchedRead(key), options.signal);
    } catch (error) {
      if (
        !(error instanceof AppStateScopeChangedError) ||
        !initialIdentityUnknown ||
        scopeChanges !== 1 ||
        currentSessionIdentity() === undefined
      ) {
        throw error;
      }
      readScope = currentSessionScope();
      batch = await awaitWithAbort(scheduleBatchedRead(key), options.signal);
    }
    if (currentSessionScope() !== readScope) {
      throw new AppStateScopeChangedError();
    }
    return (batch.values[key] ?? null) as T | null;
  } finally {
    unsubscribe();
  }
}

export async function writeClientAppState<T = unknown>(
  key: string,
  value: T,
  options: ClientAppStateWriteOptions = {},
): Promise<T> {
  assertAppStateSessionReady();
  assertAgentNativeApiEnabled(`write application state "${key}"`);
  const ownRequest = !!options.signal || options.ownRequest === true;
  // Numbered now, in the order it was made, like a queued write.
  const seq = ownRequest ? nextWriteSeq() : 0;
  const send = async () => {
    const body = jsonBody(value);
    const keepalive = keepaliveRequest(options.keepalive, body);
    let response: Response;
    try {
      response = await fetch(appStateUrl(key), {
        method: "PUT",
        headers: {
          ...buildHeaders(options.requestSource),
          ...writeOrderHeaders(seq),
        },
        body,
        ...keepalive.init,
        signal: options.signal ?? null,
      });
    } finally {
      keepalive.release();
    }
    return parseAppStateResponse<T>(
      response,
      `Write application state "${key}"`,
    );
  };
  const write = options.signal
    ? runBarrierMutation(key, send)
    : ownRequest
      ? runOwnRequestMutation(key, options.keepalive === true, send)
      : (replaceClientAppState(key, {
          method: "PUT",
          body: jsonBody(value),
          requestSource: options.requestSource,
          keepalive: options.keepalive,
        }) as Promise<T>);
  recordStateWrite(key, value, write, options.signal);
  return write;
}

export async function compareAndSetClientAppState(
  key: string,
  expected: Record<string, unknown> | null,
  next: Record<string, unknown> | null,
  options: ClientAppStateWriteOptions = {},
): Promise<boolean> {
  assertAppStateSessionReady();
  assertAgentNativeApiEnabled(`compare application state \"${key}\"`);
  return runBarrierMutation(
    key,
    async () => {
      const body = jsonBody({ expected, next });
      const keepalive = keepaliveRequest(options.keepalive, body);
      let response: Response;
      try {
        response = await fetch(appStateUrl(key), {
          method: "PATCH",
          headers: buildHeaders(options.requestSource),
          body,
          ...keepalive.init,
          signal: options.signal ?? null,
        });
      } finally {
        keepalive.release();
      }
      const result = await parseAppStateResponse<{ changed?: unknown }>(
        response,
        `Compare application state \"${key}\"`,
      );
      if (typeof result.changed !== "boolean") {
        throw new Error(
          `Compare application state \"${key}\" returned an unexpected payload.`,
        );
      }
      return result.changed;
    },
    (changed) => changed,
  );
}

export async function deleteClientAppState(
  key: string,
  options: ClientAppStateWriteOptions = {},
): Promise<void> {
  assertAppStateSessionReady();
  assertAgentNativeApiEnabled(`delete application state "${key}"`);
  const seq = options.signal ? nextWriteSeq() : 0;
  const deletion = options.signal
    ? runBarrierMutation(key, async () => {
        const keepalive = keepaliveRequest(options.keepalive, undefined);
        let response: Response;
        try {
          response = await fetch(appStateUrl(key), {
            method: "DELETE",
            headers: {
              "X-Agent-Native-CSRF": "1",
              ...(browserTabHeaders() ?? {}),
              ...requestSourceHeader(options.requestSource),
              ...writeOrderHeaders(seq),
            },
            ...keepalive.init,
            signal: options.signal ?? null,
          });
        } finally {
          keepalive.release();
        }
        return parseAppStateResponse<unknown>(
          response,
          `Delete application state "${key}"`,
        );
      })
    : replaceClientAppState(key, {
        method: "DELETE",
        requestSource: options.requestSource,
        keepalive: options.keepalive,
      });
  recordStateWrite(key, undefined, deletion, options.signal);
  await deletion;
}

export async function setClientAppState<T = unknown>(
  key: string,
  value: T | null | undefined,
  options: ClientAppStateWriteOptions = {},
): Promise<T | null> {
  if (value === null || value === undefined) {
    await deleteClientAppState(key, options);
    return null;
  }
  return writeClientAppState(key, value, options);
}
