import {
  callAction,
  callActionWithRetry,
  currentActionQueryCacheBinding,
  recordActionQueryBrowserPersist,
  useActionMutation,
  useActionQueryCanFetch,
} from "@agent-native/core/client/hooks";
import { agentNativeApiDisabledReason } from "@agent-native/core/client/host";
import {
  inboxFilterAccepts,
  type InboxFilterFlags,
} from "@shared/inbox-filters";
import type {
  InboxThreadItem,
  InboxSyncAccountStatus,
  ListInboxThreadsInput,
  ListInboxThreadsResult,
} from "@shared/inbox-threads";
import {
  effectiveInboxPageLimit,
  INBOX_MAX_PAGE_OFFSET,
  INBOX_SYNC_POLL_MS,
} from "@shared/inbox-threads";
import {
  hashKey,
  skipToken,
  useQuery,
  useQueries,
  useQueryClient,
  type QueryKey,
  type QueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useEffect } from "react";

export const INBOX_THREADS_QUERY_KEY = ["action", "list-inbox-threads"];
export const INBOX_SYNC_QUERY_KEY = ["mail-inbox-sync"];

export type InboxSyncAccountProgress = InboxSyncAccountStatus & {
  backfillPending?: boolean;
  changed: boolean;
  lastPushGeneration: number;
  pushBumped?: boolean;
  pushGeneration: number;
  pushPending: boolean;
  retryAt?: number;
  retryAfterSeconds?: number;
};

export type InboxSyncResult = { accounts: InboxSyncAccountProgress[] };

export function inboxThreadsQueryKey(input: ListInboxThreadsInput) {
  return ["action", "list-inbox-threads", input] as const;
}

export function inboxFirstPageInput(params: {
  tab?: string | undefined;
  accountEmails?: string[] | undefined;
  inboxFilter?: string | undefined;
}): ListInboxThreadsInput {
  return {
    tab: params.tab,
    accountEmails: params.accountEmails,
    limit: INBOX_PAGE_SIZE,
    offset: 0,
    includePreviews: false,
    ...(params.inboxFilter ? { inboxFilter: params.inboxFilter } : {}),
  };
}

const SYNCING_POLL_MS = INBOX_SYNC_POLL_MS.pending;
const IDLE_POLL_MS = 20_000;
const INBOX_THREADS_STALE_TIME_MS = Infinity;
const INBOX_THREADS_REQUEST_TIMEOUT_MS = 15_000;

export type InboxOverview = Pick<
  ListInboxThreadsResult,
  "tabs" | "syncing" | "accounts" | "labels"
> & { clientSnapshotId: number };

type InboxPageCountSnapshot = Pick<
  ListInboxThreadsResult,
  "activeTabId" | "tabs"
> & { clientSnapshotId: number };

export function mergeOptimisticInboxTabCounts(
  overview: Pick<InboxOverview, "tabs" | "clientSnapshotId">,
  base: InboxPageCountSnapshot | undefined,
  projected: InboxPageCountSnapshot | undefined,
) {
  if (
    !base ||
    !projected ||
    base.clientSnapshotId !== overview.clientSnapshotId ||
    projected.clientSnapshotId !== overview.clientSnapshotId ||
    base.activeTabId !== projected.activeTabId
  ) {
    return overview.tabs;
  }
  const baseTab = base.tabs.find((tab) => tab.id === base.activeTabId);
  const projectedTab = projected.tabs.find(
    (tab) => tab.id === projected.activeTabId,
  );
  if (!baseTab || !projectedTab) return overview.tabs;

  const totalDelta = projectedTab.total - baseTab.total;
  const unreadDelta = projectedTab.unread - baseTab.unread;
  if (totalDelta === 0 && unreadDelta === 0) return overview.tabs;

  return overview.tabs.map((tab) =>
    tab.id === projectedTab.id
      ? {
          ...tab,
          total: Math.max(0, tab.total + totalDelta),
          unread: Math.max(0, tab.unread + unreadDelta),
        }
      : tab,
  );
}

export function inboxOverviewQueryKey(accountEmails?: readonly string[]) {
  const accounts = accountEmails
    ? [...accountEmails].map((email) => email.toLowerCase()).sort()
    : undefined;
  return ["mail-inbox-overview", accounts] as const;
}

export function inboxSyncQueryKey(accountEmails?: readonly string[]) {
  return [
    ...INBOX_SYNC_QUERY_KEY,
    accountEmails ? { accountEmails } : {},
  ] as const;
}

export function publishInboxOverview(
  qc: QueryClient,
  accountEmails: readonly string[] | undefined,
  incoming: InboxOverview,
) {
  const queryKey = inboxOverviewQueryKey(accountEmails);
  const current = qc.getQueryData<InboxOverview>(queryKey);
  if (current && current.clientSnapshotId >= incoming.clientSnapshotId) return;
  qc.setQueryData(queryKey, incoming);
}

export function useInboxOverview(accountEmails?: readonly string[]) {
  return useQuery<InboxOverview>({
    queryKey: inboxOverviewQueryKey(accountEmails),
    queryFn: skipToken,
    staleTime: Infinity,
  });
}

export function isUnauthorizedError(error: unknown): boolean {
  return (
    !!error &&
    typeof error === "object" &&
    "status" in error &&
    ((error as { status?: unknown }).status === 401 ||
      (error as { status?: unknown }).status === 403)
  );
}

export function inboxThreadsRefetchInterval(query: {
  state: {
    error: unknown;
    data?: { syncing?: boolean | undefined } | undefined;
  };
}): number | false {
  if (isUnauthorizedError(query.state.error)) return false;
  return IDLE_POLL_MS;
}

function retryAfterSeconds(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const value = error as {
    details?: { retryAfterSeconds?: unknown };
    errorCode?: unknown;
    status?: unknown;
    statusCode?: unknown;
  };
  const status = value.statusCode ?? value.status;
  const seconds = value.details?.retryAfterSeconds;
  if (
    status !== 429 ||
    value.errorCode !== "gmail_quota_cooldown" ||
    typeof seconds !== "number" ||
    !Number.isFinite(seconds) ||
    seconds <= 0
  ) {
    return undefined;
  }
  return seconds;
}

export function inboxSyncRefetchInterval(query: {
  state: { error: unknown; data?: InboxSyncResult };
}): number | false {
  if (isUnauthorizedError(query.state.error)) return false;
  const errorRetryAfter = retryAfterSeconds(query.state.error);
  if (errorRetryAfter !== undefined) return errorRetryAfter * 1_000;
  if (query.state.error) return IDLE_POLL_MS;

  const accounts = query.state.data?.accounts ?? [];
  const intervals = accounts.flatMap((account) => {
    if (account.state === "error" || account.state === "needs_reauth") {
      return [];
    }
    if (typeof account.retryAt === "number") {
      return [Math.max(1, account.retryAt - Date.now())];
    }
    const retryAfter = account.retryAfterSeconds;
    if (
      typeof retryAfter === "number" &&
      Number.isFinite(retryAfter) &&
      retryAfter > 0
    ) {
      return [retryAfter * 1_000];
    }
    if (account.changed || account.pushBumped) return [1];
    if (account.state === "initial" || account.pushPending) {
      return [SYNCING_POLL_MS];
    }
    // A steady account syncs at most once per poll window. Without an active
    // push watch (or when it lapsed) the account keeps the short fallback poll.
    return [
      account.pushWatch === "active"
        ? INBOX_SYNC_POLL_MS.pushActive
        : INBOX_SYNC_POLL_MS.fallback,
    ];
  });
  return intervals.length > 0 ? Math.min(...intervals) : IDLE_POLL_MS;
}

export const INBOX_PAGE_SIZE = 50;

type InboxQueryResult = ListInboxThreadsResult & {
  clientSnapshotId: number;
};

export function keepLatestInboxSnapshot(
  current: InboxQueryResult | undefined,
  incoming: InboxQueryResult,
): InboxQueryResult {
  return current && current.clientSnapshotId > incoming.clientSnapshotId
    ? current
    : incoming;
}

export function keepInboxProgressOrder(
  current: InboxQueryResult | undefined,
  incoming: InboxQueryResult,
): InboxQueryResult {
  const latest = keepLatestInboxSnapshot(current, incoming);
  if (
    !current ||
    latest !== incoming ||
    !current.syncing ||
    current.activeTabId !== incoming.activeTabId
  ) {
    return latest;
  }

  const incomingByThreadId = new Map(
    incoming.items.map((item) => [threadKeyOf(item), item]),
  );
  const seen = new Set<string>();
  const items = current.items.map((item) => {
    const threadId = threadKeyOf(item);
    seen.add(threadId);
    return incomingByThreadId.get(threadId) ?? item;
  });
  for (const item of incoming.items) {
    const threadId = threadKeyOf(item);
    if (!seen.has(threadId)) {
      seen.add(threadId);
      items.push(item);
    }
  }

  return { ...incoming, items };
}

// Pages restored from the persisted query cache keep the ids of the page load
// that fetched them, so ids start from the clock and any fetch in this load
// outranks a restored page instead of losing to it.
const PAGE_LOAD_INBOX_SNAPSHOT_ID = Date.now();
let nextInboxSnapshotId = PAGE_LOAD_INBOX_SNAPSHOT_ID;

/** A restored page paints at once but is refetched on mount; this load's pages stay fresh. */
export function inboxThreadsStaleTime(query: {
  state: { data?: { clientSnapshotId?: number | undefined } | undefined };
}): number {
  return (query.state.data?.clientSnapshotId ?? 0) > PAGE_LOAD_INBOX_SNAPSHOT_ID
    ? INBOX_THREADS_STALE_TIME_MS
    : 0;
}

function readInboxQueryParams(key: QueryKey): Record<string, unknown> | null {
  const params = key[2];
  return params && typeof params === "object"
    ? (params as Record<string, unknown>)
    : null;
}

function inboxQueryFilterAccepts(
  key: QueryKey,
): ((flags: InboxFilterFlags) => boolean) | null {
  const filter = readInboxQueryParams(key)?.inboxFilter;
  return typeof filter === "string" && filter
    ? inboxFilterAccepts(filter)
    : null;
}

function inboxQueryScope(key: QueryKey): string {
  const params = readInboxQueryParams(key);
  if (!params) return JSON.stringify(key);
  return JSON.stringify([key[0], key[1], { ...params, offset: 0 }]);
}

function inboxQueryOffset(key: QueryKey): number {
  const offset = readInboxQueryParams(key)?.offset;
  return typeof offset === "number" && Number.isFinite(offset) ? offset : 0;
}

function freshCompleteInboxScope(
  snapshots: ReadonlyArray<[QueryKey, InboxQueryResult | undefined]>,
  scope: string,
  fence: number,
): boolean {
  const pages = snapshots
    .filter(
      ([key, data]) =>
        inboxQueryScope(key) === scope &&
        data !== undefined &&
        data.clientSnapshotId > fence,
    )
    .sort(([a], [b]) => inboxQueryOffset(a) - inboxQueryOffset(b));
  if (pages.length === 0) return false;
  const firstPage = pages.find(([key]) => inboxQueryOffset(key) === 0)?.[1];
  const total = firstPage?.total;
  if (typeof total !== "number") return false;
  let covered = 0;
  for (const [key, data] of pages) {
    if (!data) return false;
    const offset = inboxQueryOffset(key);
    if (offset > covered) return false;
    covered = Math.max(covered, offset + data.items.length);
  }
  return covered >= total && pages.some(([, data]) => data?.complete === true);
}

const inboxPersistMeta = new WeakMap<
  InboxQueryResult,
  { response: Response | undefined; cacheBinding: object | undefined }
>();

export function moveDefaultInboxTabQuery(
  qc: QueryClient,
  defaultInput: ListInboxThreadsInput,
  targetTab: string,
) {
  const defaultKey = inboxThreadsQueryKey(defaultInput);
  const raw = qc.getQueryData<InboxQueryResult>(defaultKey);
  if (!raw || raw.activeTabId !== targetTab) return;
  const resolvedKey = inboxThreadsQueryKey({
    ...defaultInput,
    tab: targetTab,
    offset: defaultInput.offset ?? 0,
  });
  const existingResolved = qc.getQueryData<InboxQueryResult>(resolvedKey);
  if (
    !existingResolved ||
    existingResolved.clientSnapshotId < raw.clientSnapshotId
  ) {
    qc.setQueryData<InboxQueryResult>(resolvedKey, raw);
  }
  const persistMeta = inboxPersistMeta.get(raw);
  if (persistMeta) {
    const resolvedQuery = qc
      .getQueryCache()
      .find({ queryKey: resolvedKey, exact: true });
    if (resolvedQuery) {
      recordActionQueryBrowserPersist(
        resolvedQuery,
        persistMeta.response,
        persistMeta.cacheBinding,
      );
    }
  }
  qc.removeQueries({ queryKey: defaultKey, exact: true, type: "inactive" });
}

function fetchInboxThreads(
  input: ListInboxThreadsInput,
  signal: AbortSignal,
  qc: QueryClient,
  queryKey: QueryKey,
): Promise<InboxQueryResult> {
  const clientSnapshotId = ++nextInboxSnapshotId;
  // Ask for no rows past the server's offset cap, the same clamp the action applies.
  const offset = input.offset ?? 0;
  const limit = effectiveInboxPageLimit(offset, input.limit ?? INBOX_PAGE_SIZE);
  const query = qc.getQueryCache().find({ queryKey, exact: true });
  const cacheBinding = currentActionQueryCacheBinding();
  let response: Response | undefined;
  return callActionWithRetry<ListInboxThreadsResult>(
    "list-inbox-threads",
    { ...input, offset, limit },
    {
      method: "GET",
      signal,
      timeoutMs: INBOX_THREADS_REQUEST_TIMEOUT_MS,
      onResponse: (next) => {
        response = next;
      },
    },
  ).then((data) => {
    if (query && !signal.aborted) {
      recordActionQueryBrowserPersist(query, response, cacheBinding);
    }
    const incoming = { ...data, clientSnapshotId };
    // The list read reports a Gmail push that has not been synced yet. Sync
    // now rather than waiting for the steady poll window. An account in error
    // or needing reauth is left to the poller's own retry schedule, so a
    // pending push cannot bypass that backoff on every list refresh.
    if (
      incoming.accounts.some(
        (account) =>
          (account as InboxSyncAccountStatus & { pushPending?: boolean })
            .pushPending &&
          account.state !== "error" &&
          account.state !== "needs_reauth",
      )
    ) {
      // An in-flight sync is already working on the account and its result is
      // kept; cancelling it would discard that result while the server keeps
      // going. Leave it running instead of restarting it.
      void qc.invalidateQueries(
        { queryKey: INBOX_SYNC_QUERY_KEY, refetchType: "active" },
        { cancelRefetch: false },
      );
    }
    publishInboxOverview(qc, input.accountEmails, {
      tabs: incoming.tabs,
      syncing: incoming.syncing,
      accounts: incoming.accounts,
      labels: incoming.labels,
      clientSnapshotId,
    });
    if (!signal.aborted) {
      inboxPersistMeta.set(incoming, { response, cacheBinding });
    }
    seedInboxTabPreviews(qc, input, incoming);
    const current = qc.getQueryData<InboxQueryResult>(queryKey);
    return keepInboxProgressOrder(current, incoming);
  });
}

export function seedInboxTabPreviews(
  qc: QueryClient,
  input: ListInboxThreadsInput,
  incoming: InboxQueryResult,
) {
  if (
    (input.offset ?? 0) !== 0 ||
    input.unreadOnly === true ||
    Boolean(input.inboxFilter)
  ) {
    return;
  }

  for (const tab of incoming.tabs) {
    if (input.tab === tab.id) continue;
    const items = incoming.tabPreviews?.[tab.id];
    if (!items) continue;

    const tabInput = { ...input, tab: tab.id, offset: 0 };
    const queryKey = inboxThreadsQueryKey(tabInput);
    const current = qc.getQueryData<InboxQueryResult>(queryKey);
    if (current && current.clientSnapshotId >= incoming.clientSnapshotId) {
      continue;
    }

    qc.setQueryData<InboxQueryResult>(queryKey, {
      ...incoming,
      activeTabId: tab.id,
      items,
      total: tab.total,
      complete: !tab.totalIsLowerBound && items.length >= tab.total,
    });
  }
}

export function useInboxThreads(
  input: ListInboxThreadsInput,
  opts?: { enabled?: boolean },
) {
  const qc = useQueryClient();
  const queryKey = inboxThreadsQueryKey(input);
  const queryHash = hashKey(queryKey);
  const canFetch = useActionQueryCanFetch(queryKey);
  const result = useQuery<InboxQueryResult>({
    queryKey,
    queryFn: ({ signal, queryKey: activeKey }) =>
      fetchInboxThreads(input, signal, qc, activeKey),
    enabled: (opts?.enabled ?? true) && canFetch,
    retry: false,
    refetchInterval: inboxThreadsRefetchInterval,
    staleTime: inboxThreadsStaleTime,
    select: (data) =>
      applyInboxMutationOverlay(
        qc,
        data,
        input.inboxFilter,
      ) as InboxQueryResult,
  });
  useEffect(() => {
    if (input.tab === undefined) return;
    qc.removeQueries({
      queryKey: inboxThreadsQueryKey({ ...input, tab: undefined }),
      exact: true,
      type: "inactive",
    });
  }, [qc, queryHash]);
  return result;
}

export function useInboxSyncPoller(
  accountEmails?: readonly string[],
  opts?: { enabled?: boolean },
) {
  const qc = useQueryClient();
  const syncMutation = useActionMutation<
    InboxSyncResult,
    { accountEmails?: string[] },
    "sync-inbox"
  >("sync-inbox", {
    method: "POST",
    skipActionQueryInvalidation: true,
    errorNotification: "caller",
  });

  return useQuery<InboxSyncResult>({
    queryKey: inboxSyncQueryKey(accountEmails),
    queryFn: async ({ queryKey }) => {
      const previous = qc.getQueryData<InboxSyncResult>(queryKey);
      const now = Date.now();
      const scopedEmails = accountEmails?.map((email) => email.toLowerCase());
      const scopedEmailSet = new Set(scopedEmails);
      const hasAccountScope = scopedEmailSet.size > 0;
      const eligibleEmails = previous?.accounts
        .filter((account) => {
          if (
            hasAccountScope &&
            !scopedEmailSet.has(account.accountEmail.toLowerCase())
          ) {
            return false;
          }
          return typeof account.retryAt !== "number" || account.retryAt <= now;
        })
        .map((account) => account.accountEmail);
      if (
        previous &&
        previous.accounts.length > 0 &&
        hasAccountScope &&
        eligibleEmails?.length === 0
      ) {
        return {
          ...previous,
          accounts: previous.accounts.map((account) => ({
            ...account,
            changed: false,
            pushBumped: false,
          })),
        };
      }
      const requestedEmails = hasAccountScope
        ? previous?.accounts.length
          ? eligibleEmails
          : scopedEmails
        : undefined;
      const request = requestedEmails ? { accountEmails: requestedEmails } : {};
      const result = await syncMutation.mutateAsync(request);
      const receivedAt = Date.now();
      const returnedByEmail = new Set(
        result.accounts.map((account) => account.accountEmail.toLowerCase()),
      );
      const accounts: InboxSyncAccountProgress[] = result.accounts.map(
        (account) => {
          const previousAccount = previous?.accounts.find(
            (candidate) =>
              candidate.accountEmail.toLowerCase() ===
              account.accountEmail.toLowerCase(),
          );
          const priorGeneration =
            previousAccount?.pushGeneration ?? account.lastPushGeneration;
          return {
            ...account,
            retryAt:
              typeof account.retryAfterSeconds === "number" &&
              account.retryAfterSeconds > 0
                ? receivedAt + account.retryAfterSeconds * 1_000
                : undefined,
            pushBumped:
              account.state !== "error" &&
              account.state !== "needs_reauth" &&
              account.pushPending &&
              account.pushGeneration > priorGeneration,
          };
        },
      );
      for (const account of previous?.accounts ?? []) {
        const email = account.accountEmail.toLowerCase();
        if (
          returnedByEmail.has(email) ||
          !hasAccountScope ||
          !scopedEmailSet.has(email)
        ) {
          continue;
        }
        accounts.push({ ...account, changed: false, pushBumped: false });
      }
      if (result.accounts.some((account) => account.changed)) {
        await qc.invalidateQueries({
          queryKey: INBOX_THREADS_QUERY_KEY,
          refetchType: "active",
        });
      }
      return { ...result, accounts };
    },
    enabled: (opts?.enabled ?? true) && !agentNativeApiDisabledReason(),
    retry: false,
    refetchInterval: inboxSyncRefetchInterval,
    staleTime: IDLE_POLL_MS,
  });
}

export function useInboxThreadsPages(
  input: Omit<ListInboxThreadsInput, "offset">,
  offsets: readonly number[],
  opts?: { enabled?: boolean },
): UseQueryResult<ListInboxThreadsResult>[] {
  const qc = useQueryClient();
  const canFetch = useActionQueryCanFetch();
  return useQueries({
    queries: offsets.map((offset) => {
      const params: ListInboxThreadsInput = { ...input, offset };
      return {
        queryKey: ["action", "list-inbox-threads", params],
        queryFn: ({
          signal,
          queryKey,
        }: {
          signal: AbortSignal;
          queryKey: QueryKey;
        }) => fetchInboxThreads(params, signal, qc, queryKey),
        enabled: (opts?.enabled ?? true) && canFetch,
        retry: false,
        select: (data: ListInboxThreadsResult) =>
          applyInboxMutationOverlay(
            qc,
            data,
            params.inboxFilter,
          ) as InboxQueryResult,
        staleTime: 60_000,
      };
    }),
  });
}

export function mergeInboxThreadPages(
  pages: ReadonlyArray<Pick<ListInboxThreadsResult, "items"> | undefined>,
): InboxThreadItem[] {
  const seen = new Set<string>();
  return pages
    .flatMap((page) => page?.items ?? [])
    .filter((item) => {
      const threadId = threadKeyOf(item);
      if (seen.has(threadId)) return false;
      seen.add(threadId);
      return true;
    });
}

export function inboxThreadsHasNextPage(
  loadedCount: number,
  total: number,
  options?: {
    complete?: boolean;
    hasMore?: boolean | undefined;
    lastPageLength?: number;
    pageSize?: number;
    reachedCap?: boolean;
    totalIsLowerBound?: boolean;
  },
): boolean {
  // The server will not read past its offset cap, so asking for more pages
  // only returns schema errors. Older mail is reached through All Mail.
  // Loaded count is checked directly: a lower-bound or unread-only total can
  // leave `reachedCap` unset while the next offset is already at the cap.
  if (options?.reachedCap || loadedCount >= INBOX_MAX_PAGE_OFFSET) return false;
  if (options?.hasMore !== undefined) return options.hasMore;
  if (
    options?.totalIsLowerBound ||
    (options?.complete === false && options.lastPageLength !== undefined)
  ) {
    return (
      options.complete !== true &&
      options.lastPageLength === (options.pageSize ?? INBOX_PAGE_SIZE)
    );
  }
  return loadedCount < total;
}

export function invalidateInboxThreads(qc: QueryClient) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: INBOX_THREADS_QUERY_KEY }),
    qc.invalidateQueries({ queryKey: INBOX_SYNC_QUERY_KEY }),
  ]).then(() => undefined);
}

/**
 * Manual refresh, from any view: one explicit sync of every account from Gmail,
 * then the reads are refreshed. No poller is mounted outside the inbox, so the
 * sync is sent here directly. A failed sync goes to `onError` and the reads are
 * still refreshed, so the sync read shows the account's error and retry state.
 */
export async function refreshInboxNow(
  qc: QueryClient,
  onError: (error: unknown) => void,
): Promise<void> {
  try {
    await callAction<InboxSyncResult>("sync-inbox", { force: true });
  } catch (error) {
    onError(error);
  }
  await invalidateInboxThreads(qc);
}

export function snapshotInboxThreads(qc: QueryClient) {
  return qc.getQueriesData<ListInboxThreadsResult>({
    queryKey: INBOX_THREADS_QUERY_KEY,
  });
}

export function findInboxThreadIdByMessageId(
  qc: QueryClient,
  messageId: string,
): string | undefined {
  const item = snapshotInboxThreads(qc)
    .flatMap(([, data]) => data?.items ?? [])
    .find(
      (candidate) =>
        candidate.id === messageId || candidate.messageIds?.includes(messageId),
    );
  return item ? threadKeyOf(item) : undefined;
}

export function restoreInboxThreadsOptimistic(
  qc: QueryClient,
  snapshot: ReturnType<typeof snapshotInboxThreads>,
) {
  for (const [key, data] of snapshot) qc.setQueryData(key, data);
}

function notifyInboxQueries(qc: QueryClient) {
  qc.setQueriesData<ListInboxThreadsResult>(
    { queryKey: INBOX_THREADS_QUERY_KEY },
    (old) =>
      old
        ? {
            ...old,
            items: old.items.map((item) => ({ ...item })),
            tabs: old.tabs.map((tab) => ({ ...tab })),
          }
        : old,
  );
}

export function resolveInboxTabId(
  searchParams: URLSearchParams,
): string | undefined {
  return (
    searchParams.get("tab") ||
    searchParams.get("label") ||
    searchParams.get("filter") ||
    undefined
  );
}

function threadKeyOf(item: Pick<InboxThreadItem, "id" | "threadId">): string {
  return item.threadId || item.id;
}

type InboxThreadState = {
  threadId: string;
  unreadCount: number;
  isRead: boolean;
};

type InboxMutation =
  | {
      id: string;
      kind: "remove";
      observedThreadIds: string[];
      observedQueryScopesByThread: Record<string, string[]>;
      providerSnapshotFence: number;
      threadIds: string[];
    }
  | {
      id: string;
      heldBy: Record<string, string[]>;
      kind: "read";
      providerSnapshotFence: number;
      states: InboxThreadState[];
    }
  | {
      id: string;
      heldBy: Record<string, string[]>;
      kind: "unread-count";
      providerSnapshotFence: number;
      state: InboxThreadState;
    }
  | {
      id: string;
      heldBy: Record<string, string[]>;
      isStarred: boolean;
      kind: "star";
      providerSnapshotFence: number;
      threadIds: string[];
    };

type InboxRemovalMutation = Extract<InboxMutation, { kind: "remove" }>;
export type InboxThreadRemovalSnapshot = Array<{
  id: string;
  mutation: InboxRemovalMutation;
  threadId: string;
}>;

type InboxMutationInput =
  | Omit<
      Extract<InboxMutation, { kind: "remove" }>,
      "id" | "providerSnapshotFence"
    >
  | Omit<
      Extract<InboxMutation, { kind: "read" }>,
      "id" | "heldBy" | "providerSnapshotFence"
    >
  | Omit<
      Extract<InboxMutation, { kind: "unread-count" }>,
      "id" | "heldBy" | "providerSnapshotFence"
    >
  | Omit<
      Extract<InboxMutation, { kind: "star" }>,
      "id" | "heldBy" | "providerSnapshotFence"
    >;

const inboxMutationJournals = new WeakMap<
  QueryClient,
  Map<string, InboxMutation>
>();
let nextInboxMutationId = 0;

function inboxMutationJournal(qc: QueryClient) {
  let journal = inboxMutationJournals.get(qc);
  if (!journal) {
    journal = new Map();
    inboxMutationJournals.set(qc, journal);
  }
  return journal;
}

function activeInboxMutations(qc: QueryClient): InboxMutation[] {
  return [...inboxMutationJournal(qc).values()];
}

function inboxMutationConflictKeys(mutation: InboxMutation): string[] {
  if (mutation.kind === "read") {
    return mutation.states.map((state) => `state:${state.threadId}`);
  }
  if (mutation.kind === "unread-count") {
    return [`state:${mutation.state.threadId}`];
  }
  if (mutation.kind === "star") {
    return mutation.threadIds.map((threadId) => `star:${threadId}`);
  }
  return [];
}

function currentInboxMutation(
  mutation: InboxMutation,
  latestByKey: ReadonlyMap<string, string>,
): InboxMutation | undefined {
  if (mutation.kind === "read") {
    const states = mutation.states.filter(
      (state) => latestByKey.get(`state:${state.threadId}`) === mutation.id,
    );
    return states.length > 0 ? { ...mutation, states } : undefined;
  }
  if (mutation.kind === "unread-count") {
    return latestByKey.get(`state:${mutation.state.threadId}`) === mutation.id
      ? mutation
      : undefined;
  }
  if (mutation.kind === "star") {
    const threadIds = mutation.threadIds.filter(
      (threadId) => latestByKey.get(`star:${threadId}`) === mutation.id,
    );
    return threadIds.length > 0 ? { ...mutation, threadIds } : undefined;
  }
  return mutation;
}

function inboxMutationSequence(id: string): number {
  return Number(id.slice("inbox-mutation-".length)) || 0;
}

function supersedeOlderInboxMutations(qc: QueryClient, settled: InboxMutation) {
  const settledKeys = new Set(inboxMutationConflictKeys(settled));
  if (settledKeys.size === 0) return;
  const settledSequence = inboxMutationSequence(settled.id);
  const journal = inboxMutationJournal(qc);

  for (const [id, mutation] of journal) {
    if (
      id === settled.id ||
      inboxMutationSequence(id) >= settledSequence ||
      mutation.kind === "remove"
    ) {
      continue;
    }
    if (mutation.kind === "read") {
      const states = mutation.states.filter(
        (state) => !settledKeys.has(`state:${state.threadId}`),
      );
      if (states.length === 0) journal.delete(id);
      else journal.set(id, { ...mutation, states });
    } else if (mutation.kind === "unread-count") {
      if (settledKeys.has(`state:${mutation.state.threadId}`)) {
        journal.delete(id);
      }
    } else if (mutation.kind === "star") {
      const threadIds = mutation.threadIds.filter(
        (threadId) => !settledKeys.has(`star:${threadId}`),
      );
      if (threadIds.length === 0) journal.delete(id);
      else journal.set(id, { ...mutation, threadIds });
    }
  }
}

function applyInboxMutationToItem(
  item: InboxThreadItem,
  mutation: InboxMutation,
): InboxThreadItem | undefined {
  const threadId = threadKeyOf(item);
  if (mutation.kind === "remove") {
    return mutation.threadIds.includes(threadId) ? undefined : item;
  }
  if (mutation.kind === "star") {
    return mutation.threadIds.includes(threadId)
      ? { ...item, isStarred: mutation.isStarred }
      : item;
  }
  const state =
    mutation.kind === "read"
      ? mutation.states.find((value) => value.threadId === threadId)
      : mutation.state.threadId === threadId
        ? mutation.state
        : undefined;
  return state
    ? { ...item, isRead: state.isRead, unreadCount: state.unreadCount }
    : item;
}

function currentInboxItem(
  qc: QueryClient,
  threadId: string,
): InboxThreadItem | undefined {
  let item: InboxThreadItem | undefined;
  let newestSnapshotId = -1;
  for (const [, data] of snapshotInboxThreads(qc) as Array<
    [QueryKey, InboxQueryResult | undefined]
  >) {
    const snapshotId = data?.clientSnapshotId ?? 0;
    if (snapshotId <= newestSnapshotId) continue;
    const candidate = (data?.items ?? []).find(
      (value) => threadKeyOf(value) === threadId,
    );
    if (!candidate) continue;
    item = candidate;
    newestSnapshotId = snapshotId;
  }
  for (const mutation of activeInboxMutations(qc)) {
    if (item) item = applyInboxMutationToItem(item, mutation);
    if (!item) return undefined;
  }
  return item;
}

function inboxQueriesHolding(
  qc: QueryClient,
  threadIds: readonly string[],
): Record<string, string[]> {
  const heldBy: Record<string, string[]> = {};
  for (const [key, data] of snapshotInboxThreads(qc)) {
    for (const item of data?.items ?? []) {
      const threadId = threadKeyOf(item);
      if (threadIds.includes(threadId)) {
        (heldBy[threadId] ??= []).push(hashKey(key));
      }
    }
  }
  return heldBy;
}

function recordInboxMutation(
  qc: QueryClient,
  mutation: InboxMutationInput,
): InboxMutation {
  const id = `inbox-mutation-${++nextInboxMutationId}`;
  const recorded = {
    ...mutation,
    id,
    providerSnapshotFence: nextInboxSnapshotId,
    ...(mutation.kind === "remove"
      ? {}
      : { heldBy: inboxQueriesHolding(qc, inboxMutationThreadIds(mutation)) }),
  } as InboxMutation;
  inboxMutationJournal(qc).set(id, recorded);
  return recorded;
}

export function forgetInboxMutation(qc: QueryClient, id: string) {
  if (inboxMutationJournal(qc).delete(id)) notifyInboxQueries(qc);
}

export function retainInboxMutationTargets(
  qc: QueryClient,
  id: string,
  threadIds: ReadonlySet<string>,
): string | undefined {
  const journal = inboxMutationJournal(qc);
  const mutation = journal.get(id);
  if (!mutation) return undefined;

  if (mutation.kind === "remove") {
    const keptThreadIds = mutation.threadIds.filter((threadId) =>
      threadIds.has(threadId),
    );
    const keptObservedThreadIds = mutation.observedThreadIds.filter(
      (threadId) => threadIds.has(threadId),
    );
    const observedQueryScopesByThread = Object.fromEntries(
      Object.entries(mutation.observedQueryScopesByThread).filter(
        ([threadId]) => threadIds.has(threadId),
      ),
    );
    if (keptThreadIds.length === 0) journal.delete(id);
    else
      journal.set(id, {
        ...mutation,
        observedThreadIds: keptObservedThreadIds,
        observedQueryScopesByThread,
        threadIds: keptThreadIds,
      });
  } else if (mutation.kind === "read") {
    const states = mutation.states.filter((state) =>
      threadIds.has(state.threadId),
    );
    if (states.length === 0) journal.delete(id);
    else journal.set(id, { ...mutation, states });
  } else if (mutation.kind === "unread-count") {
    if (!threadIds.has(mutation.state.threadId)) journal.delete(id);
  } else {
    const keptThreadIds = mutation.threadIds.filter((threadId) =>
      threadIds.has(threadId),
    );
    if (keptThreadIds.length === 0) journal.delete(id);
    else journal.set(id, { ...mutation, threadIds: keptThreadIds });
  }

  notifyInboxQueries(qc);
  return journal.has(id) ? id : undefined;
}

export function settleInboxMutationIfObserved(
  qc: QueryClient,
  id: string | undefined,
) {
  if (!id) return;
  const mutation = inboxMutationJournal(qc).get(id);
  if (!mutation) return;
  const snapshots = snapshotInboxThreads(qc) as Array<
    [QueryKey, InboxQueryResult | undefined]
  >;

  if (mutation.kind === "remove") {
    const freshItems = snapshots
      .filter(
        ([, data]) =>
          data !== undefined &&
          data.clientSnapshotId > mutation.providerSnapshotFence,
      )
      .flatMap(([, data]) => data?.items ?? []);
    const freshThreadIds = new Set(freshItems.map(threadKeyOf));
    const freshScopes = [
      ...new Set(
        snapshots
          .filter(
            ([, data]) =>
              data !== undefined &&
              data.clientSnapshotId > mutation.providerSnapshotFence,
          )
          .map(([key]) => inboxQueryScope(key)),
      ),
    ];
    for (const threadId of mutation.threadIds) {
      if (freshThreadIds.has(threadId)) return;
      const scopes = mutation.observedQueryScopesByThread[threadId] ?? [];
      const evidenceScopes = scopes.length > 0 ? scopes : freshScopes;
      if (
        evidenceScopes.length === 0 ||
        evidenceScopes.some(
          (scope) =>
            !freshCompleteInboxScope(
              snapshots,
              scope,
              mutation.providerSnapshotFence,
            ),
        )
      ) {
        return;
      }
    }
  } else if (mutation.kind === "star") {
    const freshItems = snapshots
      .filter(
        ([, data]) =>
          data !== undefined &&
          data.clientSnapshotId > mutation.providerSnapshotFence,
      )
      .flatMap(([, data]) => data?.items ?? []);
    const freshItemByThread = new Map(
      freshItems.map((item) => [threadKeyOf(item), item] as const),
    );
    if (
      !mutation.threadIds.every((threadId) => {
        const item = freshItemByThread.get(threadId);
        return item
          ? item.isStarred === mutation.isStarred
          : freshFilterLeavesOut(snapshots, mutation, threadId, {
              starred: mutation.isStarred,
            });
      })
    ) {
      return;
    }
  } else {
    const states =
      mutation.kind === "read" ? mutation.states : [mutation.state];
    const freshItemByThread = new Map(
      snapshots
        .filter(
          ([, data]) =>
            data !== undefined &&
            data.clientSnapshotId > mutation.providerSnapshotFence,
        )
        .flatMap(([, data]) => data?.items ?? [])
        .map((item) => [threadKeyOf(item), item] as const),
    );
    if (
      !states.every((state) => {
        const item = freshItemByThread.get(state.threadId);
        return item
          ? item.isRead === state.isRead &&
              item.unreadCount === state.unreadCount
          : freshFilterLeavesOut(snapshots, mutation, state.threadId, {
              unread: state.unreadCount > 0,
            });
      })
    ) {
      return;
    }
  }

  supersedeOlderInboxMutations(qc, mutation);
  forgetInboxMutation(qc, id);
}

function freshFilterLeavesOut(
  snapshots: ReadonlyArray<[QueryKey, InboxQueryResult | undefined]>,
  mutation: Exclude<InboxMutation, { kind: "remove" }>,
  threadId: string,
  known: Partial<InboxFilterFlags>,
): boolean {
  const heldBy = mutation.heldBy[threadId] ?? [];
  return snapshots.some(([key, data]) => {
    const accepts = inboxQueryFilterAccepts(key);
    if (
      !accepts ||
      !data ||
      data.clientSnapshotId <= mutation.providerSnapshotFence ||
      !heldBy.includes(hashKey(key)) ||
      data.items.some((item) => threadKeyOf(item) === threadId)
    ) {
      return false;
    }
    return [true, false].every((unread) =>
      [true, false].every(
        (starred) =>
          !accepts({
            unread: known.unread ?? unread,
            starred: known.starred ?? starred,
          }),
      ),
    );
  });
}

function inboxMutationThreadIds(mutation: InboxMutationInput): string[] {
  if (mutation.kind === "read") {
    return mutation.states.map((state) => state.threadId);
  }
  if (mutation.kind === "unread-count") return [mutation.state.threadId];
  if (mutation.kind === "star") return mutation.threadIds;
  return [];
}

export function clearInboxThreadRemoval(
  qc: QueryClient,
  threadId: string,
  mutationIds: readonly string[],
): InboxThreadRemovalSnapshot {
  const journal = inboxMutationJournal(qc);
  const snapshot: InboxThreadRemovalSnapshot = [];
  const allowedIds = new Set(mutationIds);
  for (const [id, mutation] of journal) {
    if (
      mutation.kind !== "remove" ||
      !allowedIds.has(id) ||
      !mutation.threadIds.includes(threadId)
    ) {
      continue;
    }
    snapshot.push({ id, mutation, threadId });
    const threadIds = mutation.threadIds.filter((value) => value !== threadId);
    if (threadIds.length === 0) journal.delete(id);
    else
      journal.set(id, {
        ...mutation,
        observedQueryScopesByThread: Object.fromEntries(
          Object.entries(mutation.observedQueryScopesByThread).filter(
            ([value]) => value !== threadId,
          ),
        ),
        observedThreadIds: mutation.observedThreadIds.filter(
          (value) => value !== threadId,
        ),
        threadIds,
      });
  }
  if (snapshot.length > 0) notifyInboxQueries(qc);
  return snapshot;
}

export function restoreInboxThreadRemovals(
  qc: QueryClient,
  snapshot: InboxThreadRemovalSnapshot,
) {
  const journal = inboxMutationJournal(qc);
  for (const { id, mutation, threadId } of snapshot) {
    const current = journal.get(id);
    if (current?.kind === "remove") {
      if (!current.threadIds.includes(threadId)) {
        journal.set(id, {
          ...current,
          observedQueryScopesByThread: {
            ...current.observedQueryScopesByThread,
            [threadId]: mutation.observedQueryScopesByThread[threadId] ?? [],
          },
          threadIds: [...current.threadIds, threadId],
          observedThreadIds: current.observedThreadIds.includes(threadId)
            ? current.observedThreadIds
            : mutation.observedThreadIds.includes(threadId)
              ? [...current.observedThreadIds, threadId]
              : current.observedThreadIds,
        });
      }
      continue;
    }
    journal.set(id, {
      ...mutation,
      observedQueryScopesByThread: {
        [threadId]: mutation.observedQueryScopesByThread[threadId] ?? [],
      },
      threadIds: [threadId],
      observedThreadIds: mutation.observedThreadIds.includes(threadId)
        ? [threadId]
        : [],
    });
  }
  if (snapshot.length > 0) notifyInboxQueries(qc);
}

export async function cancelInboxThreadsQueries(qc: QueryClient) {
  await qc.cancelQueries({ queryKey: INBOX_THREADS_QUERY_KEY });
}

function unreadTabDelta(previous: number, next: number): number {
  if (previous === 0 && next > 0) return 1;
  if (previous > 0 && next === 0) return -1;
  return 0;
}

function updateActiveTabUnread(
  tabs: ListInboxThreadsResult["tabs"],
  activeTabId: string,
  delta: number,
) {
  if (delta === 0) return tabs;
  return tabs.map((tab) =>
    tab.id === activeTabId
      ? { ...tab, unread: Math.max(0, tab.unread + delta) }
      : tab,
  );
}

function applyInboxMutation(
  data: ListInboxThreadsResult,
  mutation: InboxMutation,
): ListInboxThreadsResult {
  if (mutation.kind === "remove") {
    const removed = data.items.filter((item) =>
      mutation.threadIds.includes(threadKeyOf(item)),
    );
    if (removed.length === 0) return data;
    return {
      ...data,
      items: data.items.filter(
        (item) => !mutation.threadIds.includes(threadKeyOf(item)),
      ),
      total: Math.max(0, data.total - removed.length),
      tabs: updateActiveTabUnread(
        data.tabs.map((tab) =>
          tab.id === data.activeTabId
            ? {
                ...tab,
                total: Math.max(0, tab.total - removed.length),
              }
            : tab,
        ),
        data.activeTabId,
        -removed.filter((item) => item.unreadCount > 0).length,
      ),
    };
  }

  if (mutation.kind === "star") {
    return {
      ...data,
      items: data.items.map((item) =>
        mutation.threadIds.includes(threadKeyOf(item))
          ? { ...item, isStarred: mutation.isStarred }
          : item,
      ),
    };
  }

  let unreadDelta = 0;
  const items = data.items.map((item) => {
    const next = applyInboxMutationToItem(item, mutation);
    if (!next) return item;
    unreadDelta += unreadTabDelta(item.unreadCount, next.unreadCount);
    return next;
  });

  return {
    ...data,
    items,
    tabs: updateActiveTabUnread(data.tabs, data.activeTabId, unreadDelta),
  };
}

export function applyInboxMutationOverlay(
  qc: QueryClient,
  data: ListInboxThreadsResult,
  inboxFilter?: string,
): ListInboxThreadsResult {
  let result = data;
  const mutatedThreadIds = new Set<string>();
  const mutations = activeInboxMutations(qc);
  const latestByKey = new Map<string, string>();
  for (const mutation of mutations) {
    for (const key of inboxMutationConflictKeys(mutation)) {
      const current = latestByKey.get(key);
      if (
        !current ||
        inboxMutationSequence(mutation.id) > inboxMutationSequence(current)
      ) {
        latestByKey.set(key, mutation.id);
      }
    }
  }
  for (const mutation of mutations) {
    const current = currentInboxMutation(mutation, latestByKey);
    if (!current) continue;
    result = applyInboxMutation(result, current);
    for (const threadId of inboxMutationThreadIds(current)) {
      mutatedThreadIds.add(threadId);
    }
  }
  const accepts = inboxFilter ? inboxFilterAccepts(inboxFilter) : null;
  if (!accepts || mutatedThreadIds.size === 0) return result;
  const items = result.items.filter(
    (item) =>
      !mutatedThreadIds.has(threadKeyOf(item)) ||
      accepts({ unread: item.unreadCount > 0, starred: item.isStarred }),
  );
  return items.length === result.items.length ? result : { ...result, items };
}

/**
 * Optimistically remove threads (archive/trash) from every cached
 * list-inbox-threads page. The journal overlay adjusts the rendered `total`
 * and active-tab count without rewriting the raw server snapshot.
 *
 * ponytail: the overlay still derives each page's count independently, so a
 * page beyond page 0 can report a transient local total until refetch settles.
 * Upgrade path: give the journal per-tab membership so one global removal can
 * adjust every cached page without double-counting stale cross-tab rows.
 */
export function removeInboxThreadsOptimistic(
  qc: QueryClient,
  threadIds: ReadonlySet<string>,
) {
  const snapshots = snapshotInboxThreads(qc);
  const observedQueryScopesByThread: Record<string, string[]> = {};
  for (const threadId of threadIds) {
    const scopes = new Set<string>();
    for (const [key, data] of snapshots) {
      if (data?.items.some((item) => threadKeyOf(item) === threadId)) {
        scopes.add(inboxQueryScope(key));
      }
    }
    observedQueryScopesByThread[threadId] = [...scopes];
  }
  const cachedThreadIds = new Set(
    Object.entries(observedQueryScopesByThread)
      .filter(([, scopes]) => scopes.length > 0)
      .map(([threadId]) => threadId),
  );
  const mutation = recordInboxMutation(qc, {
    kind: "remove",
    observedThreadIds: [...threadIds].filter((threadId) =>
      cachedThreadIds.has(threadId),
    ),
    observedQueryScopesByThread,
    threadIds: [...threadIds],
  });
  notifyInboxQueries(qc);
  return mutation.id;
}

export function markInboxThreadReadOptimistic(
  qc: QueryClient,
  threadIds: ReadonlySet<string>,
  isRead: boolean,
) {
  const states = [...threadIds].map((threadId) => {
    const item = currentInboxItem(qc, threadId);
    const unreadCount = isRead ? 0 : Math.max(1, item?.unreadCount ?? 0);
    return { threadId, unreadCount, isRead };
  });
  const mutation = recordInboxMutation(qc, {
    kind: "read",
    states,
  });
  notifyInboxQueries(qc);
  return mutation.id;
}

export function inboxThreadShowsRead(
  qc: QueryClient,
  threadId: string,
): boolean {
  return currentInboxItem(qc, threadId)?.unreadCount === 0;
}

export function adjustInboxThreadUnreadOptimistic(
  qc: QueryClient,
  threadId: string,
  delta: 1 | -1,
) {
  const item = currentInboxItem(qc, threadId);
  const unreadCount = Math.max(
    0,
    Math.min(
      Math.max(1, item?.messageCount ?? 1),
      (item?.unreadCount ?? 0) + delta,
    ),
  );
  const mutation = recordInboxMutation(qc, {
    kind: "unread-count",
    state: { threadId, unreadCount, isRead: unreadCount === 0 },
  });
  notifyInboxQueries(qc);
  return mutation.id;
}

export function toggleInboxThreadsStarOptimistic(
  qc: QueryClient,
  threadIds: ReadonlySet<string>,
  isStarred: boolean,
) {
  const mutation = recordInboxMutation(qc, {
    isStarred,
    kind: "star",
    threadIds: [...threadIds],
  });
  notifyInboxQueries(qc);
  return mutation.id;
}
