import {
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";

import { AGENT_CHAT_THREAD_ABSENCE_HEADER } from "../shared/agent-chat.js";
import { agentNativePath } from "./api-path.js";
import { getBrowserTabId } from "./browser-tab-id.js";
import {
  finishChatTitleGeneration,
  startChatTitleGeneration,
} from "./chat-title-generation.js";
import { reportWriteFailure } from "./write-failure-event.js";

export interface ChatThreadScope {
  type: string;
  id: string;
  label?: string;
  contextKey?: string;
  context?: string;
  contextVersion?: string;
}

/** Which of the caller's lists a thread belongs to; `mine` is ownership alone. */
export type ChatThreadOwnership = "all" | "mine" | "shared";

/**
 * Why the caller can see a thread. A direct per-user grant outranks
 * organization access when both apply.
 */
export type ChatThreadAccessBasis = "owner" | "direct" | "organization";

export type ChatThreadVisibility = "private" | "org" | "public";

export interface ChatThreadSummary {
  id: string;
  editRootId?: string;
  title: string;
  preview: string;
  messageCount: number;
  createdAt: number;
  updatedAt: number;
  scope: ChatThreadScope | null;
  source?: ChatThreadSource | null;
  pinnedAt?: number | null;
  hiddenAt?: number | null;
  archivedAt?: number | null;
  /**
   * Server-supplied on listed threads. Absent on optimistic local drafts,
   * which the caller owns by definition.
   */
  ownerEmail?: string;
  accessBasis?: ChatThreadAccessBasis;
  visibility?: ChatThreadVisibility;
  orgId?: string | null;
}

export interface ChatThreadSource {
  platform?: string;
  appId?: string;
  url?: string;
}

export interface ChatThreadData {
  id: string;
  ownerEmail: string;
  title: string;
  preview: string;
  threadData: string;
  messageCount: number;
  createdAt: number;
  updatedAt: number;
  scope: ChatThreadScope | null;
  source?: ChatThreadSource | null;
  pinnedAt?: number | null;
  hiddenAt?: number | null;
  archivedAt?: number | null;
}

export interface ChatThreadSnapshot {
  threadData: string;
  title: string;
  preview: string;
  messageCount: number;
}

export interface ChatThreadShareState {
  enabled: boolean;
  createdAt: number | null;
  updatedAt: number | null;
  revokedAt: number | null;
}

export interface ChatThreadShareLink extends ChatThreadShareState {
  token?: string;
  url: string;
}

type ThreadTitleSource = "fallback" | "generated" | "extracted";

interface ForkSnapshotWithScope extends ChatThreadSnapshot {
  scope: ChatThreadScope | null;
}

export interface UseChatThreadsOptions {
  autoCreate?: boolean;
  restoreActiveThread?: boolean;
  browserTabId?: string;
  routeThreadId?: string | null;
  includeExternal?: boolean;
  includeHidden?: boolean;
  collapseEdits?: boolean;
  isolateHistoryByScope?: boolean;
  /** Narrows the history list and search. Defaults to `all`. */
  ownership?: ChatThreadOwnership;
}

const ACTIVE_THREAD_KEY = "agent-chat-active-thread";
export const CHAT_THREADS_UPDATED_EVENT = "agent-chat:threads-updated";
const THREADS_PAGE_SIZE = 50;
/** The server caps one page here; larger requests are silently shortened. */
export const CHAT_THREADS_MAX_PAGE_SIZE = 200;
const CLIENT_DRAFT_THREAD_PREFIX = "agent-chat-client-draft-thread:";
const MAX_THREAD_SAVE_RETRIES = 3;
const MAX_THREAD_CONFIRMATION_RETRIES = 2;
const THREAD_CONFIRMATION_RETRY_DELAY_MS = 500;
const THREAD_SAVE_RETRYABLE_STATUSES = new Set([408, 409, 429]);

function shouldRetryThreadSave(status: number): boolean {
  return status >= 500 || THREAD_SAVE_RETRYABLE_STATUSES.has(status);
}

function clientDraftThreadKey(id: string): string {
  return `${CLIENT_DRAFT_THREAD_PREFIX}${encodeURIComponent(id)}`;
}

/**
 * True while a thread id was created on this client and the server has not
 * listed it yet. Routes use it to show a new chat instead of a missing thread.
 */
export function isClientDraftThread(id: string): boolean {
  return hasClientDraftThreadMarker(id);
}

function hasClientDraftThreadMarker(id: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(clientDraftThreadKey(id)) === "1";
  } catch {
    // coercion-ok: current-session drafts remain in newlyCreatedRef; without storage, an older active pointer cannot be restored either.
    return false;
  }
}

export function markClientDraftThread(id: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(clientDraftThreadKey(id), "1");
  } catch {
    // coercion-ok: newlyCreatedRef keeps this draft active in memory; storage only preserves it across reloads.
  }
}

function clearClientDraftThreadMarker(id: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(clientDraftThreadKey(id));
  } catch {
    // coercion-ok: callers retain server confirmation in memory; this marker only helps classify a draft on reload.
  }
}

function isUnconfirmedClientDraftThread(
  id: string,
  newlyCreated: Set<string>,
): boolean {
  return newlyCreated.has(id) || hasClientDraftThreadMarker(id);
}

/** The thread list endpoint answered with a failure status or a malformed body. */
export class ChatThreadListError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "ChatThreadListError";
    this.status = status;
  }
}

export interface ChatThreadListPageRequest {
  apiUrl?: string;
  /** Non-negative safe integer. Undefined uses the server default. */
  offset?: number;
  /** Positive safe integer. Undefined uses the server default. The server caps pages at 200 rows. */
  limit?: number;
  /** Switches the endpoint to search; ownership still narrows before paging. */
  query?: string;
  ownership?: ChatThreadOwnership;
  includeExternal?: boolean;
  includeArchived?: boolean;
  includeHidden?: boolean;
  collapseEdits?: boolean;
  scope?: ChatThreadScope | null;
}

/** A listed thread as the server returns it: ownership metadata always present. */
export type ChatThreadListRow = ChatThreadSummary & {
  ownerEmail: string;
  accessBasis: ChatThreadAccessBasis;
  visibility: ChatThreadVisibility;
};

export interface ChatThreadListPage {
  threads: ChatThreadListRow[];
  /** `undefined` when the server did not report it. */
  hasMore: boolean | undefined;
}

const CHAT_THREAD_ACCESS_BASES: readonly string[] = [
  "owner",
  "direct",
  "organization",
];
const CHAT_THREAD_VISIBILITIES: readonly string[] = [
  "private",
  "org",
  "public",
];

function parseChatThreadListRow(
  row: unknown,
  ownership: ChatThreadOwnership | undefined,
): ChatThreadListRow {
  const candidate = row as Partial<ChatThreadListRow> | null;
  if (
    !candidate ||
    typeof candidate !== "object" ||
    typeof candidate.id !== "string" ||
    typeof candidate.ownerEmail !== "string" ||
    !candidate.ownerEmail ||
    !CHAT_THREAD_ACCESS_BASES.includes(candidate.accessBasis as string) ||
    !CHAT_THREAD_VISIBILITIES.includes(candidate.visibility as string)
  ) {
    throw new ChatThreadListError(
      "Chat history response included a thread without ownership metadata.",
    );
  }
  // A row on the wrong side of the filter means the server and client
  // disagree about what the list is; showing it would label someone else's
  // chat as the caller's own, or the reverse.
  const owned = candidate.accessBasis === "owner";
  if ((ownership === "mine" && !owned) || (ownership === "shared" && owned)) {
    throw new ChatThreadListError(
      `Chat history response included a thread outside the ${ownership} list.`,
    );
  }
  return candidate as ChatThreadListRow;
}

async function requestChatThreadListPage(
  request: ChatThreadListPageRequest,
): Promise<{ threads: unknown[]; hasMore: boolean | undefined }> {
  // Zero offsets keep their canonical URL omission, but invalid arguments
  // must fail before serialization can turn them into a default page.
  for (const [parameter, minimum] of [
    ["limit", 1],
    ["offset", 0],
  ] as const) {
    const value = request[parameter];
    if (value === undefined) continue;
    if (!Number.isSafeInteger(value) || value < minimum) {
      throw new TypeError(
        `Chat history ${parameter} must be a safe integer of at least ${minimum}.`,
      );
    }
  }
  const apiUrl = request.apiUrl ?? agentNativePath("/_agent-native/agent-chat");
  const params = new URLSearchParams();
  const query = request.query?.trim();
  if (query) params.set("q", query);
  if (request.limit) params.set("limit", String(request.limit));
  if (request.offset && request.offset > 0) {
    params.set("offset", String(request.offset));
  }
  if (request.ownership && request.ownership !== "all") {
    params.set("ownership", request.ownership);
  }
  if (request.includeExternal) params.set("includeExternal", "1");
  if (request.includeArchived) params.set("includeArchived", "1");
  if (request.includeHidden) params.set("includeHidden", "1");
  if (request.collapseEdits) params.set("collapseEdits", "1");
  appendChatThreadScopeParams(params, request.scope);
  const search = params.toString();
  const res = await fetch(`${apiUrl}/threads${search ? `?${search}` : ""}`);
  if (!res.ok) {
    throw new ChatThreadListError(
      `Could not load chat history (HTTP ${res.status}).`,
      res.status,
    );
  }
  const data = (await res.json()) as {
    threads?: unknown;
    hasMore?: unknown;
  } | null;
  if (!data || !Array.isArray(data.threads)) {
    throw new ChatThreadListError(
      "Chat history response did not include a thread list.",
      res.status,
    );
  }
  return {
    threads: data.threads,
    hasMore: typeof data.hasMore === "boolean" ? data.hasMore : undefined,
  };
}

/**
 * One page of the thread list or search, for the ownership-aware lists. Throws
 * `ChatThreadListError` for a non-2xx response, a body that is not a thread
 * list, or a row missing `ownerEmail` / `accessBasis` / `visibility` or sitting
 * on the wrong side of `ownership`, so callers cannot mistake a failed page
 * for an empty one. Invalid explicit pagination arguments reject with
 * `TypeError` before a request is sent.
 *
 * The server caps each page at 200 rows. Advance offsets by the actual number
 * of returned rows and use `hasMore`, rather than the requested limit.
 */
export async function fetchChatThreadListPage(
  request: ChatThreadListPageRequest = {},
): Promise<ChatThreadListPage> {
  const page = await requestChatThreadListPage(request);
  return {
    threads: page.threads.map((row) =>
      parseChatThreadListRow(row, request.ownership),
    ),
    hasMore: page.hasMore,
  };
}

export class ChatThreadMutationError extends Error {
  constructor(public readonly status: number) {
    super(`Chat thread mutation failed (HTTP ${status}).`);
    this.name = "ChatThreadMutationError";
  }
}

export async function hideChatThread(
  threadId: string,
  hidden: boolean,
  options: {
    apiUrl?: string;
    scope?: ChatThreadScope | null;
    collapseEdits?: boolean;
  } = {},
): Promise<boolean> {
  const apiUrl = options.apiUrl ?? agentNativePath("/_agent-native/agent-chat");
  const response = await fetch(
    withChatThreadScope(
      `${apiUrl}/threads/${encodeURIComponent(threadId)}/hide`,
      options.scope,
    ),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        hidden,
        ...(options.collapseEdits ? { collapseEdits: true } : {}),
      }),
    },
  );
  if (!response.ok) throw new ChatThreadMutationError(response.status);
  notifyChatThreadsUpdated();
  return true;
}

async function fetchThreadListPage(
  apiUrl: string,
  offset: number,
  includeExternal: boolean,
  scope?: ChatThreadScope | null,
  ownership?: ChatThreadOwnership,
  includeHidden = false,
  collapseEdits = false,
): Promise<ChatThreadSummary[] | undefined> {
  // The lifecycle list keeps optimistic local drafts beside server rows, so it
  // tolerates summaries without ownership metadata; the ownership-aware lists
  // go through `fetchChatThreadListPage`, which requires it.
  try {
    const page = await requestChatThreadListPage({
      apiUrl,
      offset,
      includeExternal,
      scope,
      ownership,
      includeHidden,
      collapseEdits,
    });
    return page.threads as ChatThreadSummary[];
  } catch (error) {
    if (error instanceof ChatThreadListError) return undefined;
    throw error;
  }
}

async function fetchThreadById(
  apiUrl: string,
  id: string,
  scope?: ChatThreadScope | null,
): Promise<ChatThreadSummary | null | undefined | "forbidden"> {
  try {
    const params = new URLSearchParams();
    appendChatThreadScopeParams(params, scope);
    const query = params.toString();
    const res = await fetch(
      `${apiUrl}/threads/${encodeURIComponent(id)}${query ? `?${query}` : ""}`,
    );
    if (res.status === 404) return null;
    if (res.status === 403) return "forbidden";
    if (!res.ok) return undefined;
    return (await res.json()) as ChatThreadSummary;
  } catch {
    return undefined;
  }
}

function persistedThreadTranscriptStatus(
  thread: ChatThreadSummary | null | undefined | "forbidden",
  expectedId: string,
): "verified" | "empty" | "unreadable" {
  if (
    !thread ||
    thread === "forbidden" ||
    typeof thread !== "object" ||
    thread.id !== expectedId
  ) {
    return "unreadable";
  }

  const threadData = (thread as ChatThreadSummary & { threadData?: unknown })
    .threadData;
  if (threadData === "") return "empty";
  if (typeof threadData !== "string") return "unreadable";
  if (!threadData.trim()) return "empty";

  try {
    const snapshot: unknown = JSON.parse(threadData);
    if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
      return "unreadable";
    }
    const repository = snapshot as Record<string, unknown>;
    const agentKit = repository.agentKit;
    const agentKitMessages =
      agentKit && typeof agentKit === "object" && !Array.isArray(agentKit)
        ? (agentKit as Record<string, unknown>).messages
        : undefined;
    return (Array.isArray(repository.messages) &&
      repository.messages.length > 0) ||
      (Array.isArray(agentKitMessages) && agentKitMessages.length > 0)
      ? "verified"
      : "empty";
  } catch {
    return "unreadable";
  }
}

export function appendChatThreadScopeParams(
  params: URLSearchParams,
  scope?: ChatThreadScope | null,
): void {
  if (!scope) return;
  params.set("scopeType", scope.type);
  params.set("scopeId", scope.id);
}

/**
 * The scope a thread save reports for the thread: a scope, `null` when the
 * server holds the thread unscoped, `undefined` when the response says nothing
 * (an older server or an unreadable body), so the local scope is left alone.
 */
function savedThreadScope(body: unknown): ChatThreadScope | null | undefined {
  const record = body as { scope?: unknown } | null;
  if (!record || typeof record !== "object" || !("scope" in record)) {
    return undefined;
  }
  const scope = record.scope;
  if (scope === null) return null;
  if (!scope || typeof scope !== "object") return undefined;
  const { type, id } = scope as { type?: unknown; id?: unknown };
  return typeof type === "string" && typeof id === "string"
    ? (scope as ChatThreadScope)
    : undefined;
}

function withChatThreadScope(
  url: string,
  scope?: ChatThreadScope | null,
): string {
  const params = new URLSearchParams();
  appendChatThreadScopeParams(params, scope);
  const query = params.toString();
  if (!query) return url;
  return `${url}${url.includes("?") ? "&" : "?"}${query}`;
}

/**
 * Tell every mounted chat history list the thread set or its sharing changed,
 * so they refetch. Anything that mutates a thread outside `useChatThreads`
 * (a share grant, a visibility change) must call this.
 */
export function notifyChatThreadsUpdated(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CHAT_THREADS_UPDATED_EVENT));
}

function sortThreadSummaries(
  threads: ChatThreadSummary[],
): ChatThreadSummary[] {
  return [...threads].sort((a, b) => {
    const aPinnedAt = a.pinnedAt ?? null;
    const bPinnedAt = b.pinnedAt ?? null;
    if (aPinnedAt !== null || bPinnedAt !== null) {
      if (aPinnedAt === null) return 1;
      if (bPinnedAt === null) return -1;
      if (aPinnedAt !== bPinnedAt) return bPinnedAt - aPinnedAt;
    }
    return b.updatedAt - a.updatedAt;
  });
}

function scopeKeySegment(scope?: ChatThreadScope | null): string {
  if (!scope) return "";
  return `:scope:${scope.type}:${scope.id}`;
}

function serverConfirmedThreadKey(
  apiUrl: string,
  historyScopeKey: string | null,
  threadId: string,
): string {
  return JSON.stringify([apiUrl, historyScopeKey, threadId]);
}

function activeThreadStorageKey(
  storageKey?: string,
  scope?: ChatThreadScope | null,
  browserTabId?: string,
): string {
  const scopePart = scopeKeySegment(scope);
  const tabPart = browserTabId ? `:tab:${browserTabId}` : "";
  return storageKey
    ? `${ACTIVE_THREAD_KEY}:${storageKey}${scopePart}${tabPart}`
    : `${ACTIVE_THREAD_KEY}${scopePart}${tabPart}`;
}

function activeThreadSeenStorageKey(activeThreadKey: string): string {
  return `${activeThreadKey}:seen`;
}

function createLocalThreadId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `thread-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeThreadId(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

function scopesMatch(
  a?: ChatThreadScope | null,
  b?: ChatThreadScope | null,
): boolean {
  if (!a || !b) return false;
  return a.type === b.type && a.id === b.id;
}

function threadCanStayVisibleInScope(
  threadScope: ChatThreadScope | null,
  currentScope?: ChatThreadScope | null,
): boolean {
  if (!threadScope) return true;
  return scopesMatch(threadScope, currentScope);
}

function threadCanStayVisibleInHistory(
  threadScope: ChatThreadScope | null,
  currentScope?: ChatThreadScope | null,
  isolateHistoryByScope = false,
): boolean {
  if (!isolateHistoryByScope) {
    return threadCanStayVisibleInScope(threadScope, currentScope);
  }
  return scopesMatch(threadScope, currentScope);
}

function nextThreadTitle(
  currentTitle: string | undefined,
  incomingTitle: string,
  incomingPreview: string,
  source: ThreadTitleSource = "extracted",
  options: { preserveUserTitle?: boolean } = {},
): string {
  if (options.preserveUserTitle && currentTitle) return currentTitle;
  if (source === "generated") return incomingTitle;
  if (source === "fallback") return currentTitle || incomingTitle;
  if (!currentTitle && source === "extracted") return "";
  if (!currentTitle) return incomingTitle;
  if (!incomingTitle) return currentTitle;
  if (currentTitle !== incomingTitle && currentTitle !== incomingPreview) {
    return currentTitle;
  }
  return incomingTitle;
}

export function useChatThreads(
  apiUrl = agentNativePath("/_agent-native/agent-chat"),
  storageKey?: string,
  scope?: ChatThreadScope | null,
  options?: UseChatThreadsOptions,
) {
  const autoCreate = options?.autoCreate !== false;
  const restoreActiveThread = options?.restoreActiveThread !== false;
  const includeExternal = options?.includeExternal === true;
  const includeHidden = options?.includeHidden === true;
  const collapseEdits = options?.collapseEdits === true;
  const ownership = options?.ownership;
  const isolateHistoryByScope = options?.isolateHistoryByScope === true;
  const browserTabId =
    options?.browserTabId ??
    (typeof window === "undefined" ? undefined : getBrowserTabId());
  const isolateHistory = isolateHistoryByScope && Boolean(scope);
  const historyScope = useMemo(
    () => (isolateHistory && scope ? { type: scope.type, id: scope.id } : null),
    [isolateHistory, scope?.id, scope?.type],
  );
  const historyScopeKey = historyScope
    ? `${historyScope.type}:${historyScope.id}`
    : null;
  const historyScopeKeyRef = useRef(historyScopeKey);
  const routeControlsActiveThread = options?.routeThreadId !== undefined;
  const routeThreadId = normalizeThreadId(options?.routeThreadId);
  const routeThreadLookupKey =
    routeControlsActiveThread && routeThreadId
      ? JSON.stringify([apiUrl, historyScopeKey, routeThreadId])
      : null;
  const routeThreadLookupKeyRef = useRef(routeThreadLookupKey);
  const initialRouteConfirmationPendingRef = useRef(routeThreadLookupKey);
  const activeThreadKey = useMemo(() => {
    return activeThreadStorageKey(storageKey, scope, browserTabId);
  }, [browserTabId, storageKey, scope?.type, scope?.id]);
  const legacyActiveThreadKey = useMemo(
    () => activeThreadStorageKey(storageKey, scope),
    [storageKey, scope?.type, scope?.id],
  );
  const activeThreadSeenKey = useMemo(
    () => activeThreadSeenStorageKey(activeThreadKey),
    [activeThreadKey],
  );
  const initialActiveThreadRef = useRef<{
    id: string | null;
    isNew: boolean;
    seenAt?: number;
  } | null>(null);
  if (initialActiveThreadRef.current === null) {
    let id: string | null = null;
    let isNew = false;
    let seenAt: number | undefined;
    if (typeof window !== "undefined") {
      if (routeControlsActiveThread) {
        id = routeThreadId;
      } else {
        try {
          id = restoreActiveThread
            ? (localStorage.getItem(activeThreadKey) ??
              (browserTabId
                ? localStorage.getItem(legacyActiveThreadKey)
                : null))
            : null;
          if (id) {
            const rawSeenAt =
              localStorage.getItem(activeThreadSeenKey) ??
              (browserTabId
                ? localStorage.getItem(
                    activeThreadSeenStorageKey(legacyActiveThreadKey),
                  )
                : null);
            const parsed = rawSeenAt ? Number.parseInt(rawSeenAt, 10) : NaN;
            if (Number.isFinite(parsed)) seenAt = parsed;
          }
        } catch {
          id = null;
        }
      }
      if (!id && autoCreate) {
        id = createLocalThreadId();
        isNew = true;
      }
    }
    initialActiveThreadRef.current = { id, isNew, seenAt };
  }

  const [threads, setThreads] = useState<ChatThreadSummary[]>([]);
  const [threadListFetchRevision, setThreadListFetchRevision] = useState(0);
  const [hasMoreThreads, setHasMoreThreads] = useState(false);
  const [isLoadingMoreThreads, setIsLoadingMoreThreads] = useState(false);
  const [threadsLoadError, setThreadsLoadError] = useState<string | null>(null);
  const [restoredThreadIdOnListFailure, setRestoredThreadIdOnListFailure] =
    useState<string | null>(null);
  const [evictedThreadIds, setEvictedThreadIds] = useState<string[]>([]);
  const [, setThreadPersistenceVersion] = useState(0);
  const nextThreadsOffsetRef = useRef(0);
  const latestFetchRequestRef = useRef(0);
  const latestSettledFetchRequestRef = useRef(0);
  const initialLoadRequestIdRef = useRef<number | null>(null);
  const loadingRequestIdRef = useRef<number | null>(null);
  const threadsRef = useRef<ChatThreadSummary[]>(threads);
  threadsRef.current = threads;

  const newlyCreatedRef = useRef<Set<string>>(
    initialActiveThreadRef.current.isNew && initialActiveThreadRef.current.id
      ? new Set([initialActiveThreadRef.current.id])
      : new Set(),
  );
  const explicitlyOpenedThreadIdsRef = useRef<Set<string>>(new Set());
  // Bumped when a thread's scope is changed on purpose (detach), so a save
  // response that was in flight across the change cannot restore the old scope.
  const scopeMutationsRef = useRef<Map<string, number>>(new Map());
  const optimisticThreadScopesRef = useRef<Map<string, ChatThreadScope | null>>(
    new Map(),
  );
  const knownThreadScopesRef = useRef<Map<string, ChatThreadScope | null>>(
    new Map(),
  );
  const serverConfirmedThreadVersionsRef = useRef<Map<string, number>>(
    new Map(),
  );
  const markThreadConfirmed = useCallback((key: string) => {
    const confirmations = serverConfirmedThreadVersionsRef.current;
    confirmations.set(key, (confirmations.get(key) ?? 0) + 1);
  }, []);
  const pendingPinnedAtRef = useRef<Map<string, number | null>>(new Map());
  const pendingArchivedAtRef = useRef<Map<string, number | null>>(new Map());
  const userRenamedThreadIdsRef = useRef<Set<string>>(new Set());
  const userRenamedClearTimersRef = useRef<
    Map<string, ReturnType<typeof setTimeout>>
  >(new Map());

  const clearUserRenamedThread = useCallback((threadId: string) => {
    const timer = userRenamedClearTimersRef.current.get(threadId);
    if (timer) {
      clearTimeout(timer);
      userRenamedClearTimersRef.current.delete(threadId);
    }
    userRenamedThreadIdsRef.current.delete(threadId);
  }, []);

  const markUserRenamedThread = useCallback((threadId: string) => {
    userRenamedThreadIdsRef.current.add(threadId);
    const existingTimer = userRenamedClearTimersRef.current.get(threadId);
    if (existingTimer) clearTimeout(existingTimer);
    const timer = setTimeout(() => {
      userRenamedClearTimersRef.current.delete(threadId);
      userRenamedThreadIdsRef.current.delete(threadId);
    }, 30_000);
    userRenamedClearTimersRef.current.set(threadId, timer);
  }, []);

  useEffect(() => {
    return () => {
      for (const timer of userRenamedClearTimersRef.current.values()) {
        clearTimeout(timer);
      }
      userRenamedClearTimersRef.current.clear();
      userRenamedThreadIdsRef.current.clear();
    };
  }, []);

  const scopeRef = useRef<ChatThreadScope | null | undefined>(scope);

  const readKnownThreadScope = useCallback(
    (id: string): ChatThreadScope | null | undefined => {
      const thread = threadsRef.current.find((t) => t.id === id);
      if (thread) return thread.scope ?? null;
      if (optimisticThreadScopesRef.current.has(id)) {
        return optimisticThreadScopesRef.current.get(id) ?? null;
      }
      if (knownThreadScopesRef.current.has(id)) {
        return knownThreadScopesRef.current.get(id) ?? null;
      }
      return undefined;
    },
    [],
  );

  const addOptimisticThread = useCallback(
    (id: string, threadScope: ChatThreadScope | null, seedAt?: number) => {
      const stamp =
        typeof seedAt === "number" && Number.isFinite(seedAt)
          ? seedAt
          : Date.now();
      const optimistic: ChatThreadSummary = {
        id,
        title: "",
        preview: "",
        messageCount: 0,
        createdAt: stamp,
        updatedAt: stamp,
        scope: threadScope,
      };
      optimisticThreadScopesRef.current.set(id, threadScope);
      setThreads((prev) =>
        prev.some((t) => t.id === id) ? prev : [optimistic, ...prev],
      );
    },
    [],
  );

  const [activeThreadId, setActiveThreadIdState] = useState<string | null>(
    initialActiveThreadRef.current.id,
  );
  const activeThreadIdRef = useRef(activeThreadId);
  const activeThreadKeyRef = useRef(activeThreadKey);
  const initialActiveThreadKeyRef = useRef(activeThreadKey);
  useLayoutEffect(() => {
    historyScopeKeyRef.current = historyScopeKey;
    routeThreadLookupKeyRef.current = routeThreadLookupKey;
    scopeRef.current = scope;
    activeThreadKeyRef.current = activeThreadKey;
  }, [historyScopeKey, routeThreadLookupKey, scope, activeThreadKey]);
  const activeThreadSelectionRevisionRef = useRef(0);
  const setActiveThreadId = useCallback((id: string | null) => {
    if (activeThreadIdRef.current !== id) {
      activeThreadSelectionRevisionRef.current += 1;
      setRestoredThreadIdOnListFailure(null);
    }
    activeThreadIdRef.current = id;
    setActiveThreadIdState(id);
  }, []);
  const [isLoading, setIsLoading] = useState(true);
  const fetchedRef = useRef(false);
  const initialDraftMarkerWrittenRef = useRef(false);

  const persistActiveThreadId = useCallback(
    (id: string) => {
      try {
        const threadScope = readKnownThreadScope(id);
        const targetKey =
          threadScope === undefined
            ? activeThreadKey
            : activeThreadStorageKey(storageKey, threadScope, browserTabId);
        localStorage.setItem(targetKey, id);
        localStorage.setItem(
          activeThreadSeenStorageKey(targetKey),
          String(Date.now()),
        );
        if (
          !initialDraftMarkerWrittenRef.current &&
          initialActiveThreadRef.current?.id === id &&
          initialActiveThreadRef.current.isNew
        ) {
          initialDraftMarkerWrittenRef.current = true;
          markClientDraftThread(id);
        }
        const legacyScope =
          threadScope !== undefined ? threadScope : (scopeRef.current ?? null);
        if (browserTabId) {
          const legacyKey = activeThreadStorageKey(storageKey, legacyScope);
          localStorage.setItem(legacyKey, id);
          localStorage.setItem(
            activeThreadSeenStorageKey(legacyKey),
            String(Date.now()),
          );
        }
      } catch {}
    },
    [activeThreadKey, browserTabId, readKnownThreadScope, storageKey],
  );

  // Persist active thread ID — and rehydrate on scope flips. When the user
  // navigates from deck A to deck B, `activeThreadKey` changes; we re-read B's
  // scoped thread only if the currently visible chat is itself scoped to a
  // different resource. Unscoped chats are global and stay visible.
  const persistedKeyRef = useRef(activeThreadKey);
  useEffect(() => {
    if (persistedKeyRef.current !== activeThreadKey) {
      if (routeControlsActiveThread) {
        persistedKeyRef.current = activeThreadKey;
        return;
      }
      const currentId = activeThreadIdRef.current;
      if (currentId) {
        const currentThreadScope = readKnownThreadScope(currentId);
        if (currentThreadScope === undefined) {
          return;
        }
        if (
          threadCanStayVisibleInHistory(
            currentThreadScope,
            scopeRef.current,
            isolateHistory,
          )
        ) {
          persistedKeyRef.current = activeThreadKey;
          return;
        }
      }
      persistedKeyRef.current = activeThreadKey;
      let nextActiveThreadId: string | null = null;
      try {
        nextActiveThreadId =
          localStorage.getItem(activeThreadKey) ??
          (browserTabId ? localStorage.getItem(legacyActiveThreadKey) : null);
      } catch {
        nextActiveThreadId = null;
      }
      // Only a known mismatch disqualifies the pointer — an unresolved scope
      // must not be read as "belongs here".
      if (nextActiveThreadId) {
        const savedScope = readKnownThreadScope(nextActiveThreadId);
        if (
          savedScope !== undefined &&
          !threadCanStayVisibleInHistory(
            savedScope,
            scopeRef.current,
            isolateHistory,
          )
        ) {
          nextActiveThreadId = null;
        }
      }
      if (!nextActiveThreadId && autoCreate) {
        nextActiveThreadId = createLocalThreadId();
        newlyCreatedRef.current.add(nextActiveThreadId);
        markClientDraftThread(nextActiveThreadId);
        addOptimisticThread(nextActiveThreadId, scopeRef.current ?? null);
      }
      setActiveThreadId(nextActiveThreadId);
      return;
    }
    if (!activeThreadId && !restoreActiveThread && !routeControlsActiveThread) {
      return;
    }
    try {
      if (routeControlsActiveThread && !routeThreadId) {
        localStorage.removeItem(activeThreadKey);
        localStorage.removeItem(activeThreadSeenKey);
        if (!browserTabId && legacyActiveThreadKey !== activeThreadKey) {
          localStorage.removeItem(legacyActiveThreadKey);
        }
        return;
      }
      if (activeThreadId) {
        persistActiveThreadId(activeThreadId);
      } else {
        localStorage.removeItem(activeThreadKey);
        localStorage.removeItem(activeThreadSeenKey);
      }
    } catch {}
  }, [
    activeThreadId,
    activeThreadKey,
    activeThreadSeenKey,
    addOptimisticThread,
    autoCreate,
    browserTabId,
    persistActiveThreadId,
    readKnownThreadScope,
    restoreActiveThread,
    legacyActiveThreadKey,
    routeControlsActiveThread,
    routeThreadId,
    storageKey,
    threads,
    setActiveThreadId,
  ]);

  const completeInitialThreadRestore = useCallback(
    async (
      loadedThreads: ChatThreadSummary[] | undefined,
      requestId: number,
    ) => {
      const isCurrentRequest = () =>
        requestId === latestFetchRequestRef.current &&
        initialLoadRequestIdRef.current === requestId;
      if (!isCurrentRequest()) return;

      const restoredId = activeThreadIdRef.current;
      const selectionRevision = activeThreadSelectionRevisionRef.current;
      if (loadedThreads === undefined) {
        initialLoadRequestIdRef.current = null;
        loadingRequestIdRef.current = null;
        initialRouteConfirmationPendingRef.current = null;
        if (
          restoredId &&
          restoredId === initialActiveThreadRef.current?.id &&
          activeThreadKeyRef.current === initialActiveThreadKeyRef.current &&
          selectionRevision === 0 &&
          autoCreate &&
          !routeControlsActiveThread &&
          !newlyCreatedRef.current.has(restoredId) &&
          !hasClientDraftThreadMarker(restoredId)
        ) {
          setRestoredThreadIdOnListFailure(restoredId);
        }
        setIsLoading(false);
        return;
      }
      setRestoredThreadIdOnListFailure(null);
      const lookupRestored = Boolean(
        restoredId &&
        (!routeControlsActiveThread || routeThreadId === restoredId) &&
        !newlyCreatedRef.current.has(restoredId) &&
        !hasClientDraftThreadMarker(restoredId),
      );
      const restoredOnPage = restoredId
        ? loadedThreads.find((t) => t.id === restoredId)
        : undefined;
      const restoredConfirmationKey = restoredId
        ? serverConfirmedThreadKey(apiUrl, historyScopeKey, restoredId)
        : null;
      const confirmationVersion = restoredConfirmationKey
        ? (serverConfirmedThreadVersionsRef.current.get(
            restoredConfirmationKey,
          ) ?? 0)
        : 0;
      const scopeMutation = restoredId
        ? (scopeMutationsRef.current.get(restoredId) ?? 0)
        : 0;
      const restoredThread =
        lookupRestored && (!restoredOnPage || routeControlsActiveThread)
          ? await fetchThreadById(apiUrl, restoredId!, historyScope)
          : restoredOnPage;
      if (!isCurrentRequest()) return;
      if (
        routeControlsActiveThread &&
        routeThreadLookupKeyRef.current !== routeThreadLookupKey
      ) {
        initialLoadRequestIdRef.current = null;
        loadingRequestIdRef.current = null;
        setIsLoading(false);
        return;
      }
      if (
        restoredThread === undefined &&
        routeControlsActiveThread &&
        lookupRestored
      ) {
        initialRouteConfirmationPendingRef.current = null;
      }
      if (
        activeThreadIdRef.current !== restoredId ||
        historyScopeKeyRef.current !== historyScopeKey ||
        (restoredId &&
          lookupRestored &&
          (isUnconfirmedClientDraftThread(
            restoredId,
            newlyCreatedRef.current,
          ) ||
            (restoredConfirmationKey &&
              (serverConfirmedThreadVersionsRef.current.get(
                restoredConfirmationKey,
              ) ?? 0) !== confirmationVersion) ||
            (scopeMutationsRef.current.get(restoredId) ?? 0) !== scopeMutation))
      ) {
        initialLoadRequestIdRef.current = null;
        loadingRequestIdRef.current = null;
        initialRouteConfirmationPendingRef.current = null;
        setIsLoading(false);
        return;
      }
      if (restoredThread === undefined && lookupRestored && !restoredOnPage) {
        initialLoadRequestIdRef.current = null;
        loadingRequestIdRef.current = null;
        initialRouteConfirmationPendingRef.current = null;
        setIsLoading(false);
        return;
      }
      const restoredIsMissing =
        (restoredThread === null || restoredThread === "forbidden") &&
        lookupRestored &&
        !restoredOnPage;
      const restoredBelongsElsewhere = Boolean(
        restoredThread &&
        restoredThread !== "forbidden" &&
        !threadCanStayVisibleInHistory(
          restoredThread.scope ?? null,
          scopeRef.current,
          isolateHistory,
        ),
      );
      if (
        restoredThread &&
        restoredThread !== "forbidden" &&
        !restoredThread.archivedAt &&
        !restoredBelongsElsewhere &&
        !isUnconfirmedClientDraftThread(
          restoredThread.id,
          newlyCreatedRef.current,
        ) &&
        (!routeControlsActiveThread ||
          (restoredThread.id === restoredId &&
            persistedThreadTranscriptStatus(restoredThread, restoredId!) ===
              "verified"))
      ) {
        markThreadConfirmed(
          serverConfirmedThreadKey(apiUrl, historyScopeKey, restoredThread.id),
        );
        knownThreadScopesRef.current.set(
          restoredThread.id,
          restoredThread.scope ?? null,
        );
        clearClientDraftThreadMarker(restoredThread.id);
        newlyCreatedRef.current.delete(restoredThread.id);
      }
      const restoredIdIsRouteThread =
        routeControlsActiveThread && routeThreadId === restoredId;
      const restoredNeedsReplacement =
        (restoredBelongsElsewhere && !restoredIdIsRouteThread) ||
        (restoredIsMissing && autoCreate && !routeControlsActiveThread);
      if (restoredNeedsReplacement) setActiveThreadId(null);
      const savedId = restoredNeedsReplacement ? null : restoredId;
      const loadedHasSavedId = Boolean(
        savedId &&
        ((restoredThread &&
          restoredThread !== "forbidden" &&
          !restoredBelongsElsewhere) ||
          loadedThreads.some((t) => t.id === savedId)),
      );
      const savedIdCameFromRoute =
        Boolean(savedId) &&
        routeControlsActiveThread &&
        routeThreadId === savedId;

      if (
        savedId &&
        newlyCreatedRef.current.has(savedId) &&
        !loadedHasSavedId
      ) {
        addOptimisticThread(savedId, scopeRef.current ?? null);
      } else if (savedId && savedIdCameFromRoute && !loadedHasSavedId) {
        if (hasClientDraftThreadMarker(savedId)) {
          newlyCreatedRef.current.add(savedId);
          addOptimisticThread(savedId, scopeRef.current ?? null);
        }
        setActiveThreadId(savedId);
      } else if (
        savedId &&
        !newlyCreatedRef.current.has(savedId) &&
        !loadedHasSavedId &&
        !restoredIsMissing
      ) {
        newlyCreatedRef.current.add(savedId);
        let seenAt =
          initialActiveThreadRef.current?.id === savedId
            ? initialActiveThreadRef.current.seenAt
            : undefined;
        if (seenAt === undefined) {
          try {
            const raw = localStorage.getItem(activeThreadSeenKey);
            const parsed = raw ? Number.parseInt(raw, 10) : NaN;
            if (Number.isFinite(parsed)) seenAt = parsed;
          } catch {
            // coercion-ok: without a readable age, retaining the tab with a fresh timestamp avoids discarding its draft.
          }
        }
        addOptimisticThread(savedId, scopeRef.current ?? null, seenAt);
        // activeThreadId already === savedId from the localStorage
        // initializer; nothing else to set.
      } else if (
        !savedId &&
        autoCreate &&
        (!routeControlsActiveThread || !routeThreadId)
      ) {
        const id = createLocalThreadId();
        newlyCreatedRef.current.add(id);
        markClientDraftThread(id);
        addOptimisticThread(id, scopeRef.current ?? null);
        setActiveThreadId(id);
      }
      initialLoadRequestIdRef.current = null;
      loadingRequestIdRef.current = null;
      setIsLoading(false);
    },
    [
      activeThreadSeenKey,
      addOptimisticThread,
      apiUrl,
      autoCreate,
      historyScope,
      historyScopeKey,
      isolateHistory,
      markThreadConfirmed,
      routeControlsActiveThread,
      routeThreadId,
      routeThreadLookupKey,
      setActiveThreadId,
    ],
  );

  const fetchThreads = useCallback(
    async (options?: { append?: boolean }) => {
      const requestId = ++latestFetchRequestRef.current;
      const initialRequestId = initialLoadRequestIdRef.current;
      const isInitialLoadTakeover =
        initialRequestId !== null && requestId > initialRequestId;
      if (isInitialLoadTakeover) {
        initialLoadRequestIdRef.current = requestId;
        loadingRequestIdRef.current = requestId;
      }
      let loadedThreads: ChatThreadSummary[] | undefined;
      try {
        const offset = options?.append ? nextThreadsOffsetRef.current : 0;
        const loaded = await fetchThreadListPage(
          apiUrl,
          offset,
          includeExternal,
          historyScope,
          ownership,
          includeHidden,
          collapseEdits,
        );
        if (requestId !== latestFetchRequestRef.current) return undefined;
        if (!loaded) {
          if (!options?.append) {
            setThreadsLoadError("Could not load chat history.");
          }
          return;
        }
        for (const thread of loaded) {
          knownThreadScopesRef.current.set(thread.id, thread.scope ?? null);
          const isRouteThread =
            routeControlsActiveThread && thread.id === routeThreadId;
          if (
            !isRouteThread &&
            !isUnconfirmedClientDraftThread(thread.id, newlyCreatedRef.current)
          ) {
            markThreadConfirmed(
              serverConfirmedThreadKey(apiUrl, historyScopeKey, thread.id),
            );
            clearClientDraftThreadMarker(thread.id);
            newlyCreatedRef.current.delete(thread.id);
          }
        }
        const activeThreadId = activeThreadIdRef.current;
        const listedActiveThread = loaded.find(
          (thread) => thread.id === activeThreadId,
        );
        if (
          activeThreadId &&
          listedActiveThread &&
          isUnconfirmedClientDraftThread(
            activeThreadId,
            newlyCreatedRef.current,
          )
        ) {
          let persistedThread:
            | ChatThreadSummary
            | null
            | undefined
            | "forbidden";
          for (
            let attempt = 0;
            attempt <= MAX_THREAD_CONFIRMATION_RETRIES;
            attempt++
          ) {
            persistedThread = await fetchThreadById(
              apiUrl,
              activeThreadId,
              historyScope,
            );
            if (requestId !== latestFetchRequestRef.current) return undefined;
            if (
              persistedThread !== undefined ||
              attempt === MAX_THREAD_CONFIRMATION_RETRIES
            ) {
              break;
            }
            await new Promise<void>((resolve) => {
              window.setTimeout(
                resolve,
                THREAD_CONFIRMATION_RETRY_DELAY_MS * 2 ** attempt,
              );
            });
            if (requestId !== latestFetchRequestRef.current) return undefined;
          }
          if (
            persistedThread &&
            persistedThread !== "forbidden" &&
            !persistedThread.archivedAt &&
            (!isolateHistory ||
              threadCanStayVisibleInHistory(
                persistedThread.scope ?? null,
                historyScope,
                isolateHistory,
              )) &&
            persistedThreadTranscriptStatus(persistedThread, activeThreadId) ===
              "verified"
          ) {
            markThreadConfirmed(
              serverConfirmedThreadKey(apiUrl, historyScopeKey, activeThreadId),
            );
            knownThreadScopesRef.current.set(
              activeThreadId,
              persistedThread.scope ?? null,
            );
            clearClientDraftThreadMarker(activeThreadId);
            newlyCreatedRef.current.delete(activeThreadId);
            setThreadPersistenceVersion((version) => version + 1);
          }
        }
        setThreadsLoadError(null);
        if (!options?.append) {
          nextThreadsOffsetRef.current = loaded.length;
        } else {
          nextThreadsOffsetRef.current += loaded.length;
        }
        setHasMoreThreads(loaded.length >= THREADS_PAGE_SIZE);
        const visibleLoaded = isolateHistory
          ? loaded.filter((thread) =>
              threadCanStayVisibleInHistory(
                thread.scope,
                historyScope,
                isolateHistory,
              ),
            )
          : loaded;
        // Route navigation confirms the selection without calling openThread.
        // Revalidate only the current route when replacing the first page.
        const idsToRevalidate = new Set(explicitlyOpenedThreadIdsRef.current);
        const routeSelection =
          !options?.append &&
          routeThreadId &&
          !idsToRevalidate.has(routeThreadId) &&
          serverConfirmedThreadIdsRef.current.has(
            serverConfirmedThreadKey(apiUrl, historyScopeKey, routeThreadId),
          )
            ? routeThreadId
            : null;
        if (routeSelection) idsToRevalidate.add(routeSelection);
        const explicitlyOpened = await Promise.all(
          [...idsToRevalidate]
            .filter((id) => !visibleLoaded.some((thread) => thread.id === id))
            .map(async (id) => ({
              id,
              thread: await fetchThreadById(
                apiUrl,
                id,
                id === routeSelection ? historyScope : null,
              ),
            })),
        );
        if (requestId !== latestFetchRequestRef.current) return undefined;
        const evictedExplicitIds = new Set<string>();
        const revalidatedExplicit = explicitlyOpened.flatMap(
          ({ id, thread }) => {
            if (thread === undefined) {
              const retained = threadsRef.current.find(
                (candidate) => candidate.id === id,
              );
              return retained ? [retained] : [];
            }
            if (
              thread === null ||
              thread === "forbidden" ||
              thread.archivedAt ||
              (id === routeSelection &&
                (thread.id !== id ||
                  (isolateHistory &&
                    !threadCanStayVisibleInHistory(
                      thread.scope ?? null,
                      historyScope,
                      isolateHistory,
                    ))))
            ) {
              explicitlyOpenedThreadIdsRef.current.delete(id);
              if (id === routeSelection) {
                serverConfirmedThreadIdsRef.current.delete(
                  serverConfirmedThreadKey(apiUrl, historyScopeKey, id),
                );
              }
              evictedExplicitIds.add(id);
              return [];
            }
            knownThreadScopesRef.current.set(thread.id, thread.scope ?? null);
            if (
              !isUnconfirmedClientDraftThread(
                thread.id,
                newlyCreatedRef.current,
              )
            ) {
              markThreadConfirmed(
                serverConfirmedThreadKey(apiUrl, historyScopeKey, thread.id),
              );
            }
            return [thread];
          },
        );
        const visibleWithExplicit = [...visibleLoaded, ...revalidatedExplicit];
        if (
          activeThreadIdRef.current &&
          evictedExplicitIds.has(activeThreadIdRef.current)
        ) {
          localStorage.removeItem(activeThreadKey);
          localStorage.removeItem(activeThreadSeenKey);
          setActiveThreadId(null);
        }
        if (evictedExplicitIds.size > 0) {
          setEvictedThreadIds((prev) => [
            ...new Set([...prev, ...evictedExplicitIds]),
          ]);
        }
        setThreads((prev) => {
          const loadedIds = new Set(visibleWithExplicit.map((t) => t.id));
          const locallyRetained = prev.filter(
            (t) =>
              !loadedIds.has(t.id) &&
              !t.archivedAt &&
              (explicitlyOpenedThreadIdsRef.current.has(t.id) ||
                (newlyCreatedRef.current.has(t.id) &&
                  (!isolateHistory ||
                    threadCanStayVisibleInHistory(
                      t.scope,
                      historyScope,
                      isolateHistory,
                    )))),
          );
          const merged = visibleWithExplicit.map((server) => {
            const local = prev.find((t) => t.id === server.id);
            if (!local) return server;
            const next = { ...server };
            if (local.updatedAt > server.updatedAt) {
              next.updatedAt = local.updatedAt;
            }
            if (userRenamedThreadIdsRef.current.has(server.id) && local.title) {
              next.title = local.title;
            }
            if (pendingPinnedAtRef.current.has(server.id)) {
              next.pinnedAt = pendingPinnedAtRef.current.get(server.id) ?? null;
            }
            if (pendingArchivedAtRef.current.has(server.id)) {
              next.archivedAt =
                pendingArchivedAtRef.current.get(server.id) ?? null;
            }
            if (local.messageCount > server.messageCount) {
              next.messageCount = local.messageCount;
              if (local.preview) next.preview = local.preview;
              if (local.title) next.title = local.title;
            }
            if (local.scope && newlyCreatedRef.current.has(server.id)) {
              next.scope = local.scope;
            }
            return next;
          });
          if (options?.append) {
            const existingIds = new Set(prev.map((t) => t.id));
            return sortThreadSummaries([
              ...prev,
              ...merged.filter((t) => !existingIds.has(t.id)),
            ]);
          }
          return [...locallyRetained, ...merged];
        });
        loadedThreads = visibleWithExplicit;
        return visibleWithExplicit;
      } catch {
        if (requestId !== latestFetchRequestRef.current) return undefined;
        if (!options?.append) {
          setThreadsLoadError("Could not load chat history.");
        }
        return undefined;
      } finally {
        if (requestId === latestFetchRequestRef.current) {
          latestSettledFetchRequestRef.current = requestId;
          setThreadListFetchRevision((revision) => revision + 1);

          if (isInitialLoadTakeover) {
            await completeInitialThreadRestore(loadedThreads, requestId);
          } else if (initialLoadRequestIdRef.current === null) {
            const loadingRequestId = loadingRequestIdRef.current;
            if (loadingRequestId !== null && requestId >= loadingRequestId) {
              loadingRequestIdRef.current = null;
              setIsLoading(false);
            }
          }
        }
      }
    },
    [
      activeThreadKey,
      activeThreadSeenKey,
      apiUrl,
      historyScope,
      historyScopeKey,
      includeExternal,
      includeHidden,
      collapseEdits,
      isolateHistory,
      markThreadConfirmed,
      ownership,
      routeControlsActiveThread,
      routeThreadId,
      completeInitialThreadRestore,
      setActiveThreadId,
    ],
  );

  const loadedHistoryScopeKeyRef = useRef(historyScopeKey);
  useEffect(() => {
    if (loadedHistoryScopeKeyRef.current === historyScopeKey) return;
    loadedHistoryScopeKeyRef.current = historyScopeKey;
    if (!isolateHistoryByScope) return;

    nextThreadsOffsetRef.current = 0;
    setHasMoreThreads(false);
    setThreadsLoadError(null);
    setThreads((prev) =>
      prev.filter(
        (thread) =>
          explicitlyOpenedThreadIdsRef.current.has(thread.id) ||
          !isolateHistory ||
          threadCanStayVisibleInHistory(
            thread.scope,
            historyScope,
            isolateHistory,
          ),
      ),
    );
    setIsLoading(true);
    const request = fetchThreads();
    loadingRequestIdRef.current = latestFetchRequestRef.current;
    void request;
  }, [
    fetchThreads,
    historyScope,
    historyScopeKey,
    isolateHistory,
    isolateHistoryByScope,
  ]);

  const loadMoreThreads = useCallback(async (): Promise<void> => {
    if (isLoadingMoreThreads || !hasMoreThreads) return;
    setIsLoadingMoreThreads(true);
    try {
      await fetchThreads({ append: true });
    } finally {
      setIsLoadingMoreThreads(false);
    }
  }, [fetchThreads, hasMoreThreads, isLoadingMoreThreads]);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;

    void (async () => {
      const initialFetchRequestId = latestFetchRequestRef.current + 1;
      initialLoadRequestIdRef.current = initialFetchRequestId;
      loadingRequestIdRef.current = initialFetchRequestId;
      const loadedThreads = await fetchThreads();
      if (initialLoadRequestIdRef.current !== initialFetchRequestId) return;
      await completeInitialThreadRestore(loadedThreads, initialFetchRequestId);
    })();
  }, [fetchThreads, completeInitialThreadRestore]);

  useEffect(() => {
    if (!routeControlsActiveThread) return;
    if (!routeThreadId || !routeThreadLookupKey) return;
    if (isLoading) return;
    if (
      latestSettledFetchRequestRef.current !== latestFetchRequestRef.current
    ) {
      return;
    }

    if (initialRouteConfirmationPendingRef.current !== null) {
      const initialRouteKey = initialRouteConfirmationPendingRef.current;
      initialRouteConfirmationPendingRef.current = null;
      if (initialRouteKey === routeThreadLookupKey) return;
    }
    if (
      serverConfirmedThreadVersionsRef.current.has(
        serverConfirmedThreadKey(apiUrl, historyScopeKey, routeThreadId),
      ) ||
      newlyCreatedRef.current.has(routeThreadId) ||
      hasClientDraftThreadMarker(routeThreadId)
    ) {
      return;
    }

    let cancelled = false;
    let retryTimer: number | null = null;
    let retries = 0;
    const requestId = latestFetchRequestRef.current;
    const confirmRouteThread = async () => {
      if (
        cancelled ||
        routeThreadLookupKeyRef.current !== routeThreadLookupKey ||
        requestId !== latestFetchRequestRef.current
      ) {
        return;
      }
      const thread = await fetchThreadById(apiUrl, routeThreadId, historyScope);
      if (
        cancelled ||
        routeThreadLookupKeyRef.current !== routeThreadLookupKey ||
        requestId !== latestFetchRequestRef.current
      ) {
        return;
      }
      if (thread === undefined) {
        if (retries < MAX_THREAD_CONFIRMATION_RETRIES) {
          retries += 1;
          retryTimer = window.setTimeout(
            () => {
              retryTimer = null;
              void confirmRouteThread();
            },
            THREAD_CONFIRMATION_RETRY_DELAY_MS * 2 ** (retries - 1),
          );
        }
        return;
      }
      if (thread === null || thread === "forbidden" || thread.archivedAt) {
        return;
      }

      if (
        isolateHistory &&
        !threadCanStayVisibleInHistory(
          thread.scope ?? null,
          historyScope,
          isolateHistory,
        )
      ) {
        return;
      }
      if (
        persistedThreadTranscriptStatus(thread, routeThreadId) !== "verified"
      ) {
        return;
      }
      markThreadConfirmed(
        serverConfirmedThreadKey(apiUrl, historyScopeKey, thread.id),
      );
      knownThreadScopesRef.current.set(thread.id, thread.scope ?? null);
      clearClientDraftThreadMarker(thread.id);
      newlyCreatedRef.current.delete(thread.id);
      setThreads((prev) =>
        prev.some((candidate) => candidate.id === thread.id)
          ? prev.map((candidate) =>
              candidate.id === thread.id ? thread : candidate,
            )
          : [thread, ...prev],
      );
    };
    void confirmRouteThread();

    return () => {
      cancelled = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
    };
  }, [
    addOptimisticThread,
    apiUrl,
    clearClientDraftThreadMarker,
    historyScope,
    historyScopeKey,
    isolateHistory,
    isLoading,
    markThreadConfirmed,
    threadListFetchRevision,
    routeControlsActiveThread,
    routeThreadId,
    routeThreadLookupKey,
  ]);

  const createThread = useCallback(
    (preferredId?: string): Promise<string | null> => {
      const id = preferredId || createLocalThreadId();
      newlyCreatedRef.current.add(id);
      markClientDraftThread(id);
      addOptimisticThread(id, scopeRef.current ?? null);
      persistActiveThreadId(id);
      setActiveThreadId(id);
      return Promise.resolve(id);
    },
    [addOptimisticThread, persistActiveThreadId, setActiveThreadId],
  );

  useEffect(() => {
    if (!routeControlsActiveThread) return;
    if (routeThreadId) {
      if (activeThreadIdRef.current !== routeThreadId) {
        setActiveThreadId(routeThreadId);
      }
      return;
    }

    const currentId = activeThreadIdRef.current;
    const currentThread = currentId
      ? threadsRef.current.find((thread) => thread.id === currentId)
      : undefined;
    const currentIsUnsavedNewThread =
      currentId !== null &&
      newlyCreatedRef.current.has(currentId) &&
      (currentThread?.messageCount ?? 0) === 0;
    if (currentIsUnsavedNewThread) return;

    if (!autoCreate) {
      if (currentId !== null) setActiveThreadId(null);
      return;
    }

    const id = createLocalThreadId();
    newlyCreatedRef.current.add(id);
    markClientDraftThread(id);
    addOptimisticThread(id, scopeRef.current ?? null);
    setActiveThreadId(id);
  }, [
    addOptimisticThread,
    autoCreate,
    routeControlsActiveThread,
    routeThreadId,
    setActiveThreadId,
  ]);

  const detachThread = useCallback(
    async (threadId: string): Promise<void> => {
      const bumpScopeMutation = () =>
        scopeMutationsRef.current.set(
          threadId,
          (scopeMutationsRef.current.get(threadId) ?? 0) + 1,
        );
      bumpScopeMutation();
      try {
        const res = await fetch(
          withChatThreadScope(
            `${apiUrl}/threads/${encodeURIComponent(threadId)}`,
            historyScope,
          ),
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ scope: null }),
          },
        );
        if (!res.ok) {
          reportWriteFailure(new ChatThreadMutationError(res.status));
          await fetchThreads();
          return;
        }
        bumpScopeMutation();
        knownThreadScopesRef.current.set(threadId, null);
        optimisticThreadScopesRef.current.set(threadId, null);
        const wasActive = activeThreadIdRef.current === threadId;
        if (isolateHistory) {
          setThreads((prev) =>
            prev.filter(
              (thread) =>
                thread.id !== threadId &&
                threadCanStayVisibleInHistory(
                  thread.scope,
                  historyScope,
                  isolateHistory,
                ),
            ),
          );
          if (wasActive) {
            const remaining = threadsRef.current.filter(
              (thread) =>
                thread.id !== threadId &&
                threadCanStayVisibleInHistory(
                  thread.scope,
                  historyScope,
                  isolateHistory,
                ),
            );
            if (remaining.length > 0) {
              setActiveThreadId(remaining[0].id);
            } else if (autoCreate) {
              void createThread();
            } else {
              setActiveThreadId(null);
            }
          }
        } else {
          setThreads((prev) =>
            prev.map((t) => (t.id === threadId ? { ...t, scope: null } : t)),
          );
        }
        notifyChatThreadsUpdated();
      } catch (error) {
        reportWriteFailure(error);
        await fetchThreads().catch(() => {});
      }
    },
    [
      apiUrl,
      autoCreate,
      createThread,
      fetchThreads,
      historyScope,
      isolateHistory,
      setActiveThreadId,
    ],
  );

  const pinThread = useCallback(
    async (threadId: string, pinned: boolean): Promise<boolean> => {
      const previousPinnedAt =
        threadsRef.current.find((t) => t.id === threadId)?.pinnedAt ?? null;
      const previousUpdatedAt =
        threadsRef.current.find((t) => t.id === threadId)?.updatedAt ?? null;
      const now = Date.now();
      const pinnedAt = pinned ? now : null;
      pendingPinnedAtRef.current.set(threadId, pinnedAt);
      const rollback = () => {
        if (pendingPinnedAtRef.current.get(threadId) !== pinnedAt) return;
        pendingPinnedAtRef.current.delete(threadId);
        setThreads((prev) =>
          prev.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  pinnedAt: previousPinnedAt,
                  updatedAt: previousUpdatedAt ?? t.updatedAt,
                }
              : t,
          ),
        );
      };
      setThreads((prev) =>
        prev.map((t) => (t.id === threadId ? { ...t, pinnedAt } : t)),
      );
      try {
        const res = await fetch(
          withChatThreadScope(
            `${apiUrl}/threads/${encodeURIComponent(threadId)}/pin`,
            historyScope,
          ),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              pinned,
              ...(collapseEdits ? { collapseEdits: true } : {}),
            }),
          },
        );
        if (!res.ok) {
          rollback();
          await fetchThreads();
          return false;
        }
        if (pendingPinnedAtRef.current.get(threadId) === pinnedAt) {
          pendingPinnedAtRef.current.delete(threadId);
        }
        notifyChatThreadsUpdated();
        return true;
      } catch {
        rollback();
        await fetchThreads();
        return false;
      }
    },
    [apiUrl, fetchThreads, historyScope, collapseEdits],
  );

  const hideThread = useCallback(
    async (threadId: string, hidden: boolean): Promise<boolean> => {
      const previous = threadsRef.current.find(
        (thread) => thread.id === threadId,
      );
      setThreads((threads) =>
        threads.map((thread) =>
          thread.id === threadId
            ? { ...thread, hiddenAt: hidden ? Date.now() : null }
            : thread,
        ),
      );
      try {
        return await hideChatThread(threadId, hidden, {
          apiUrl,
          scope: historyScope,
          collapseEdits,
        });
      } catch (error) {
        if (previous)
          setThreads((threads) =>
            threads.map((thread) =>
              thread.id === threadId
                ? { ...thread, hiddenAt: previous.hiddenAt }
                : thread,
            ),
          );
        throw error;
      }
    },
    [apiUrl, historyScope, collapseEdits],
  );

  const archiveThread = useCallback(
    async (threadId: string): Promise<boolean> => {
      const previousArchivedAt =
        threadsRef.current.find((t) => t.id === threadId)?.archivedAt ?? null;
      const previousUpdatedAt =
        threadsRef.current.find((t) => t.id === threadId)?.updatedAt ?? null;
      const previousActiveThreadId = activeThreadIdRef.current;
      const archivedAt = Date.now();
      pendingArchivedAtRef.current.set(threadId, archivedAt);
      const rollback = () => {
        if (pendingArchivedAtRef.current.get(threadId) !== archivedAt) return;
        pendingArchivedAtRef.current.delete(threadId);
        setThreads((prev) =>
          prev.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  archivedAt: previousArchivedAt,
                  updatedAt: previousUpdatedAt ?? t.updatedAt,
                }
              : t,
          ),
        );
        if (
          previousActiveThreadId === threadId &&
          activeThreadIdRef.current === null
        ) {
          setActiveThreadId(threadId);
        }
      };
      setThreads((prev) =>
        prev.map((t) => (t.id === threadId ? { ...t, archivedAt } : t)),
      );
      try {
        const res = await fetch(
          withChatThreadScope(
            `${apiUrl}/threads/${encodeURIComponent(threadId)}/archive`,
            historyScope,
          ),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              archived: true,
              ...(collapseEdits ? { collapseEdits: true } : {}),
            }),
          },
        );
        if (!res.ok) {
          rollback();
          await fetchThreads();
          return false;
        }
        if (pendingArchivedAtRef.current.get(threadId) === archivedAt) {
          pendingArchivedAtRef.current.delete(threadId);
        }
        if (threadId === activeThreadIdRef.current) {
          setActiveThreadId(null);
        }
        notifyChatThreadsUpdated();
        return true;
      } catch {
        rollback();
        await fetchThreads();
        return false;
      }
    },
    [apiUrl, fetchThreads, historyScope, collapseEdits, setActiveThreadId],
  );

  const renameThread = useCallback(
    async (threadId: string, title: string): Promise<boolean> => {
      const nextTitle = title.replace(/\s+/g, " ").trim().slice(0, 160);
      if (!nextTitle) return false;

      const previousTitle = threadsRef.current.find(
        (t) => t.id === threadId,
      )?.title;
      const rollback = () => {
        const currentTitle = threadsRef.current.find(
          (t) => t.id === threadId,
        )?.title;
        if (currentTitle !== nextTitle) return;
        clearUserRenamedThread(threadId);
        if (previousTitle !== undefined) {
          setThreads((prev) =>
            prev.map((t) =>
              t.id === threadId ? { ...t, title: previousTitle } : t,
            ),
          );
        }
      };
      markUserRenamedThread(threadId);
      setThreads((prev) =>
        prev.map((t) => (t.id === threadId ? { ...t, title: nextTitle } : t)),
      );

      try {
        const res = await fetch(
          withChatThreadScope(
            `${apiUrl}/threads/${encodeURIComponent(threadId)}/rename`,
            historyScope,
          ),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: nextTitle,
              ...(collapseEdits ? { collapseEdits: true } : {}),
            }),
          },
        );
        if (!res.ok) {
          rollback();
          await fetchThreads();
          return false;
        }
        notifyChatThreadsUpdated();
        return true;
      } catch {
        rollback();
        await fetchThreads();
        return false;
      }
    },
    [
      apiUrl,
      clearUserRenamedThread,
      fetchThreads,
      historyScope,
      collapseEdits,
      markUserRenamedThread,
    ],
  );

  const isNewThread = useCallback(
    (id: string) => {
      // A chat created this session stays new when the route adopts its id on
      // its first save; treating it as a saved thread drops the surface into a
      // restore-loading state until the thread list loads.
      if (
        routeControlsActiveThread &&
        routeThreadId === id &&
        !newlyCreatedRef.current.has(id)
      ) {
        return false;
      }
      if (
        serverConfirmedThreadVersionsRef.current.has(
          serverConfirmedThreadKey(apiUrl, historyScopeKey, id),
        )
      ) {
        return false;
      }
      return newlyCreatedRef.current.has(id) || hasClientDraftThreadMarker(id);
    },
    [apiUrl, historyScopeKey, routeControlsActiveThread, routeThreadId],
  );

  const isThreadPersisted = useCallback(
    (id: string) =>
      serverConfirmedThreadVersionsRef.current.has(
        serverConfirmedThreadKey(apiUrl, historyScopeKey, id),
      ),
    [apiUrl, historyScopeKey],
  );

  const confirmThreadSnapshotPersisted = useCallback(
    (id: string) => {
      markThreadConfirmed(
        serverConfirmedThreadKey(apiUrl, historyScopeKey, id),
      );
      clearClientDraftThreadMarker(id);
      newlyCreatedRef.current.delete(id);
      setThreadPersistenceVersion((version) => version + 1);
    },
    [apiUrl, historyScopeKey, markThreadConfirmed],
  );

  const switchThread = useCallback(
    (id: string) => {
      persistActiveThreadId(id);
      setActiveThreadId(id);
    },
    [persistActiveThreadId, setActiveThreadId],
  );

  const openThread = useCallback(
    async (id: string): Promise<"opened" | "missing" | "unavailable"> => {
      const thread = await fetchThreadById(apiUrl, id, null);
      if (thread === undefined) return "unavailable";
      if (thread === null || thread === "forbidden" || thread.archivedAt) {
        explicitlyOpenedThreadIdsRef.current.delete(id);
        setEvictedThreadIds((prev) =>
          prev.includes(id) ? prev : [...prev, id],
        );
        setThreads((prev) => prev.filter((candidate) => candidate.id !== id));
        if (activeThreadIdRef.current === id) {
          localStorage.removeItem(activeThreadKey);
          localStorage.removeItem(activeThreadSeenKey);
          setActiveThreadId(null);
        }
        return "missing";
      }
      knownThreadScopesRef.current.set(thread.id, thread.scope ?? null);
      const isUnconfirmedDraft = isUnconfirmedClientDraftThread(
        thread.id,
        newlyCreatedRef.current,
      );
      if (
        !isUnconfirmedDraft ||
        persistedThreadTranscriptStatus(thread, thread.id) === "verified"
      ) {
        markThreadConfirmed(
          serverConfirmedThreadKey(apiUrl, historyScopeKey, thread.id),
        );
        clearClientDraftThreadMarker(thread.id);
        newlyCreatedRef.current.delete(thread.id);
        if (isUnconfirmedDraft) {
          setThreadPersistenceVersion((version) => version + 1);
        }
      }
      explicitlyOpenedThreadIdsRef.current.add(id);
      setEvictedThreadIds((prev) => prev.filter((evicted) => evicted !== id));
      setThreads((prev) =>
        prev.some((candidate) => candidate.id === thread.id)
          ? prev.map((candidate) =>
              candidate.id === thread.id ? thread : candidate,
            )
          : [thread, ...prev],
      );
      return "opened";
    },
    [
      activeThreadKey,
      activeThreadSeenKey,
      apiUrl,
      historyScopeKey,
      markThreadConfirmed,
      setActiveThreadId,
    ],
  );

  const removeThread = useCallback(
    async (id: string) => {
      try {
        const res = await fetch(
          withChatThreadScope(
            `${apiUrl}/threads/${encodeURIComponent(id)}${collapseEdits ? "?collapseEdits=1" : ""}`,
            historyScope,
          ),
          {
            method: "DELETE",
          },
        );
        // A chat that was never saved answers 404: there is nothing to delete.
        if (!res.ok && res.status !== 404) {
          reportWriteFailure(new ChatThreadMutationError(res.status));
        }
        notifyChatThreadsUpdated();
      } catch (error) {
        reportWriteFailure(error);
      }
      clearUserRenamedThread(id);
      optimisticThreadScopesRef.current.delete(id);
      setThreads((prev) => prev.filter((t) => t.id !== id));
      if (id === activeThreadIdRef.current) {
        const remaining = threadsRef.current.filter((t) => t.id !== id);
        if (remaining.length > 0) {
          setActiveThreadId(remaining[0].id);
        } else {
          void createThread();
        }
      }
    },
    [
      apiUrl,
      clearUserRenamedThread,
      createThread,
      historyScope,
      collapseEdits,
      setActiveThreadId,
    ],
  );

  // Reads scope through refs so this callback survives every setThreads. Scope
  // rides only on creation: a periodic save must never move an existing thread
  // between resources, however stale this client's guess is.
  const saveThreadData = useCallback(
    async (
      id: string,
      data: {
        threadData: string;
        title: string;
        preview: string;
        messageCount?: number;
        titleSource?: ThreadTitleSource;
      },
      context?: { signal?: AbortSignal },
    ): Promise<boolean> => {
      if (context?.signal?.aborted) return false;
      const scopeEpoch = scopeMutationsRef.current.get(id) ?? 0;
      try {
        const { titleSource, ...threadDataPayload } = data;
        const localThread = threadsRef.current.find((t) => t.id === id);
        const knownScope = readKnownThreadScope(id) ?? null;
        const preserveUserTitle = userRenamedThreadIdsRef.current.has(id);
        const title = nextThreadTitle(
          localThread?.title,
          data.title,
          data.preview,
          titleSource,
          { preserveUserTitle },
        );
        const payload = { ...threadDataPayload, title };
        const putThread = async () => {
          const response = await fetch(
            withChatThreadScope(
              `${apiUrl}/threads/${encodeURIComponent(id)}`,
              historyScope,
            ),
            {
              method: "PUT",
              headers: {
                "Content-Type": "application/json",
                [AGENT_CHAT_THREAD_ABSENCE_HEADER]: "typed",
              },
              body: JSON.stringify(payload),
              signal: context?.signal,
            },
          );
          let body: unknown = null;
          if (response.ok) {
            // coercion-ok: a save response without a readable body carries no scope, and the local scope stays as it was.
            body = await response.json().catch(() => null);
          }
          const absent =
            response.status === 404 ||
            (body !== null &&
              typeof body === "object" &&
              (body as { absent?: unknown }).absent === true);
          return { response, body, absent };
        };
        let saved = await putThread();
        if (saved.absent) {
          if (
            serverConfirmedThreadVersionsRef.current.has(
              serverConfirmedThreadKey(apiUrl, historyScopeKey, id),
            )
          ) {
            return false;
          }
          const created = await fetch(
            withChatThreadScope(`${apiUrl}/threads`, historyScope),
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                id,
                title,
                ...(knownScope ? { scope: knownScope } : {}),
              }),
              signal: context?.signal,
            },
          );
          if (!created.ok && created.status !== 409) return false;
          saved = await putThread();
        }
        for (
          let retry = 0;
          !saved.response.ok &&
          shouldRetryThreadSave(saved.response.status) &&
          retry < MAX_THREAD_SAVE_RETRIES;
          retry++
        ) {
          await new Promise((resolve) =>
            setTimeout(resolve, Math.min(250, 50 * (retry + 1))),
          );
          if (context?.signal?.aborted) return false;
          saved = await putThread();
        }
        if (!saved.response.ok || saved.absent) return false;
        const reportedScope = savedThreadScope(saved.body);
        // A response that was in flight across a detach describes the thread
        // as it was before it, so it must not put the old scope back.
        const scopeChangedDuringSave =
          (scopeMutationsRef.current.get(id) ?? 0) !== scopeEpoch;
        const savedScope = scopeChangedDuringSave ? undefined : reportedScope;
        if (data.threadData !== "") {
          confirmThreadSnapshotPersisted(id);
        }
        notifyChatThreadsUpdated();
        setThreads((prev) => {
          const exists = prev.some((t) => t.id === id);
          if (exists) {
            return sortThreadSummaries(
              prev.map((t) =>
                t.id === id
                  ? {
                      ...t,
                      title: nextThreadTitle(
                        t.title,
                        data.title,
                        data.preview,
                        titleSource,
                        {
                          preserveUserTitle:
                            userRenamedThreadIdsRef.current.has(id),
                        },
                      ),
                      preview: data.preview,
                      ...(data.messageCount != null && {
                        messageCount: data.messageCount,
                      }),
                      // The run adopts the scope it was sent with, which the
                      // visible page at save time may no longer be; take the
                      // server's, or the active pointer stays under the
                      // unscoped key and a reload here starts fresh.
                      ...(savedScope !== undefined
                        ? { scope: savedScope }
                        : {}),
                      updatedAt: Date.now(),
                    }
                  : t,
              ),
            );
          }
          // A thread the list no longer holds because it was detached while
          // this save ran must not come back under the page's current scope.
          if (scopeChangedDuringSave) return prev;
          const now = Date.now();
          return sortThreadSummaries([
            {
              id,
              title,
              preview: data.preview,
              messageCount: data.messageCount ?? 0,
              createdAt: now,
              updatedAt: now,
              scope:
                savedScope !== undefined
                  ? savedScope
                  : (scopeRef.current ?? null),
            },
            ...prev,
          ]);
        });
        return true;
      } catch {
        // coercion-ok: false is the explicit save-failure result consumed by the draft-state caller.
        return false;
      }
    },
    [
      apiUrl,
      confirmThreadSnapshotPersisted,
      historyScope,
      historyScopeKey,
      readKnownThreadScope,
    ],
  );

  const requestTitle = useCallback(
    async (
      threadId: string,
      message: string,
      selection: { engine?: string; model?: string },
    ): Promise<string | null> => {
      try {
        const res = await fetch(`${apiUrl}/generate-title`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message,
            ...(selection.engine ? { engine: selection.engine } : {}),
            ...(selection.model ? { model: selection.model } : {}),
          }),
        });
        if (!res.ok) return null;
        const data = await res.json();
        const title = data.title;
        if (!title) return null;
        if (userRenamedThreadIdsRef.current.has(threadId)) return null;
        setThreads((prev) =>
          prev.map((t) => (t.id === threadId ? { ...t, title } : t)),
        );
        return title;
      } catch {
        return null;
      }
    },
    [apiUrl],
  );

  const generateTitle = useCallback(
    async (
      threadId: string,
      message: string,
      selection: { engine?: string; model?: string } = {},
    ): Promise<string | null> => {
      startChatTitleGeneration(threadId);
      const title = await requestTitle(threadId, message, selection);
      finishChatTitleGeneration(threadId, title);
      return title;
    },
    [requestTitle],
  );

  const forkThread = useCallback(
    async (
      sourceId: string,
      sourceSnapshot?: ChatThreadSnapshot | null,
    ): Promise<string | null> => {
      const id = createLocalThreadId();
      const fallbackForkFromSnapshot = async (
        source: ForkSnapshotWithScope,
      ): Promise<ChatThreadSummary | null> => {
        const title = source.title ? `${source.title} (fork)` : "";
        const createdAt = Date.now();
        const createRes = await fetch(
          withChatThreadScope(`${apiUrl}/threads`, historyScope),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id,
              title,
              ...(source.scope ? { scope: source.scope } : {}),
            }),
          },
        );
        if (!createRes.ok) return null;

        const saveRes = await fetch(
          withChatThreadScope(
            `${apiUrl}/threads/${encodeURIComponent(id)}`,
            historyScope,
          ),
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              threadData: source.threadData,
              title,
              preview: source.preview,
              messageCount: source.messageCount,
              scope: source.scope,
            }),
          },
        );
        if (!saveRes.ok) return null;

        return {
          id,
          title,
          preview: source.preview,
          messageCount: source.messageCount,
          createdAt,
          updatedAt: Date.now(),
          scope: source.scope,
        };
      };

      try {
        const localScope =
          threadsRef.current.find((t) => t.id === sourceId)?.scope ?? null;
        const source =
          sourceSnapshot && sourceSnapshot.messageCount > 0
            ? { ...sourceSnapshot, scope: localScope }
            : undefined;
        const res = await fetch(
          withChatThreadScope(
            `${apiUrl}/threads/${encodeURIComponent(sourceId)}/fork`,
            historyScope,
          ),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id, ...(source ? { source } : {}) }),
          },
        );
        let thread: ChatThreadSummary | null = null;
        if (!res.ok) {
          console.error(
            `[chat] fork failed for ${sourceId}: ${res.status} ${res.statusText}`,
          );
          if (source && (res.status === 404 || res.status === 405)) {
            thread = await fallbackForkFromSnapshot(source);
          }
          if (!thread) return null;
        } else {
          thread = await res.json();
        }
        const t = thread!;
        setThreads((prev) => [
          {
            id: t.id,
            title: t.title,
            preview: t.preview,
            messageCount: t.messageCount,
            createdAt: t.createdAt,
            updatedAt: t.updatedAt,
            scope: t.scope ?? null,
          },
          ...prev,
        ]);
        notifyChatThreadsUpdated();
        return t.id;
      } catch (err) {
        console.error(`[chat] fork threw for ${sourceId}:`, err);
        return null;
      }
    },
    [apiUrl, historyScope],
  );

  const searchThreads = useCallback(
    async (query: string): Promise<ChatThreadSummary[]> => {
      try {
        const params = new URLSearchParams({ q: query });
        if (includeExternal) params.set("includeExternal", "1");
        if (collapseEdits) params.set("collapseEdits", "1");
        if (includeHidden) params.set("includeHidden", "1");
        if (ownership && ownership !== "all") {
          params.set("ownership", ownership);
        }
        appendChatThreadScopeParams(params, historyScope);
        const res = await fetch(`${apiUrl}/threads?${params.toString()}`);
        if (!res.ok) return [];
        const data = await res.json();
        return (data.threads ?? []).filter(
          (thread: ChatThreadSummary) =>
            !isolateHistory ||
            threadCanStayVisibleInHistory(
              thread.scope,
              historyScope,
              isolateHistory,
            ),
        );
      } catch {
        return [];
      }
    },
    [
      apiUrl,
      historyScope,
      includeExternal,
      includeHidden,
      collapseEdits,
      isolateHistory,
      ownership,
    ],
  );

  const getThreadShareState = useCallback(
    async (threadId: string): Promise<ChatThreadShareState | null> => {
      try {
        const res = await fetch(
          withChatThreadScope(
            `${apiUrl}/threads/${encodeURIComponent(threadId)}/share`,
            historyScope,
          ),
        );
        if (!res.ok) return null;
        const data = await res.json();
        return data.share ?? null;
      } catch {
        return null;
      }
    },
    [apiUrl, historyScope],
  );

  const createThreadShareLink = useCallback(
    async (threadId: string): Promise<ChatThreadShareLink | null> => {
      try {
        const res = await fetch(
          withChatThreadScope(
            `${apiUrl}/threads/${encodeURIComponent(threadId)}/share`,
            historyScope,
          ),
          { method: "POST" },
        );
        if (!res.ok) return null;
        const data = await res.json();
        if (!data.share || typeof data.url !== "string") return null;
        return { ...data.share, url: data.url };
      } catch {
        return null;
      }
    },
    [apiUrl, historyScope],
  );

  const revokeThreadShareLink = useCallback(
    async (threadId: string): Promise<ChatThreadShareState | null> => {
      try {
        const res = await fetch(
          withChatThreadScope(
            `${apiUrl}/threads/${encodeURIComponent(threadId)}/share`,
            historyScope,
          ),
          { method: "DELETE" },
        );
        if (!res.ok) return null;
        const data = await res.json();
        return data.share ?? null;
      } catch {
        return null;
      }
    },
    [apiUrl, historyScope],
  );

  const refreshThreads = useCallback(() => {
    void fetchThreads();
  }, [fetchThreads]);

  const visibleThreads = useMemo(() => {
    const visible = includeHidden
      ? threads
      : threads.filter((thread) => !thread.hiddenAt);
    if (!collapseEdits) return visible;
    // Explicit opens stay in internal state for active-thread operations, but
    // must not add older versions back to the collapsed history list.
    const groups = new Map<string, ChatThreadSummary>();
    for (const thread of visible) {
      const key = JSON.stringify([
        thread.ownerEmail?.toLowerCase() ?? null,
        thread.orgId ?? null,
        thread.source?.appId ?? null,
        thread.scope?.type ?? null,
        thread.scope?.id ?? null,
        thread.editRootId ?? thread.id,
      ]);
      const previous = groups.get(key);
      const newest =
        !previous ||
        thread.createdAt > previous.createdAt ||
        (thread.createdAt === previous.createdAt && thread.id > previous.id)
          ? thread
          : previous;
      const pinnedAt = Math.max(previous?.pinnedAt ?? 0, thread.pinnedAt ?? 0);
      groups.set(key, pinnedAt ? { ...newest, pinnedAt } : newest);
    }
    return sortThreadSummaries([...groups.values()]);
  }, [collapseEdits, includeHidden, threads]);

  return {
    threads: visibleThreads,
    activeThreadId,
    isLoading,
    createThread,
    openThread,
    switchThread,
    deleteThread: removeThread,
    detachThread,
    pinThread,
    hideThread,
    archiveThread,
    renameThread,
    forkThread,
    saveThreadData,
    generateTitle,
    searchThreads,
    loadMoreThreads,
    getThreadShareState,
    createThreadShareLink,
    revokeThreadShareLink,
    refreshThreads,
    hasMoreThreads,
    isLoadingMoreThreads,
    threadsLoadError,
    restoredThreadIdOnListFailure,
    evictedThreadIds,
    isNewThread,
    isThreadPersisted,
    confirmThreadSnapshotPersisted,
  };
}
