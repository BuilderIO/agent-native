import { callAction } from "@agent-native/core/client/hooks";
import type { QueryClient, QueryKey } from "@tanstack/react-query";

import {
  INBOX_SPLIT_IDS,
  type InboxSplitId,
  type InboxThreadsResult,
} from "../../../shared/inbox-threads.js";
import type { InboxThreadMessage } from "../../../shared/thread-detail.js";
import { isDemoModeActive } from "../../lib/demo-mode-state.js";
import { readProvisionalMailViewer } from "../../lib/mail-provisional-viewer.js";
import type { InboxThreadItem } from "./types";

export const INBOX_LIST_STALE_TIME_MS = 15_000;
export const SAMPLE_INBOX_STALE_TIME_MS = 60_000;

export const INBOX_LIST_GC_TIME_MS = 5 * 60_000;
export const SAMPLE_THREAD_STALE_TIME_MS = 5 * 60_000;
export const SAMPLE_THREAD_GC_TIME_MS = 5 * 60_000;
// get-sample-thread serves a local synthetic fixture, so a failure is
// deterministic and a retry cannot succeed. Failing on the first attempt keeps
// the viewer's "Try again" in the same beat as the failed open instead of after
// the default action retry backoff. Shared by the open-thread query and the
// hover/keyboard prefetch so both sides of the same cache entry fail fast.
export const SAMPLE_THREAD_FAIL_FAST_RETRY = { retry: false } as const;
export const GMAIL_THREAD_STALE_TIME_MS = 5_000;
export const GMAIL_THREAD_GC_TIME_MS = 30_000;
export const INBOX_LIST_PAGE_SIZE = 50;
export const MAX_BACKGROUND_INBOX_PAGES = 3;
const PERSISTED_INBOX_CACHE_VERSION = 1;
const PERSISTED_INBOX_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60_000;

const MAX_KEYBOARD_PREFETCH_AHEAD = 3;

export interface InboxListParams {
  splitId: InboxSplitId;
  searchQuery: string;
  sample: boolean;
  accountEmail?: string;
  cursor?: string;
  deferPreviews?: boolean;
}

function stableCacheHash(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function persistedInboxCacheKey(
  params: InboxListParams,
  viewerScope: readonly unknown[],
): string | null {
  const accountEmail = params.accountEmail?.trim().toLowerCase();
  if (
    typeof window === "undefined" ||
    isDemoModeActive() ||
    params.sample ||
    !accountEmail ||
    viewerScope.some((part) => typeof part !== "string" || !part.trim())
  )
    return null;
  return `mail-2:inbox:v${PERSISTED_INBOX_CACHE_VERSION}:${stableCacheHash(
    JSON.stringify([
      viewerScope,
      accountEmail,
      params.splitId,
      stableCacheHash(params.searchQuery),
    ]),
  )}`;
}

type PersistedInboxRead =
  | { status: "absent" | "unavailable" | "expired" | "unreadable" }
  | { status: "ready"; data: InboxThreadsResult };

export function readPersistedInboxList(
  params: InboxListParams,
  viewerScope: readonly unknown[],
): PersistedInboxRead {
  const key = persistedInboxCacheKey(params, viewerScope);
  if (!key) return { status: "unavailable" };
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return { status: "unavailable" };
  }
  if (raw === null) return { status: "absent" };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: "unreadable" };
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    !("savedAt" in parsed) ||
    typeof parsed.savedAt !== "number" ||
    !("data" in parsed) ||
    !parsed.data ||
    typeof parsed.data !== "object" ||
    !("items" in parsed.data) ||
    !Array.isArray(parsed.data.items)
  )
    return { status: "unreadable" };
  if (Date.now() - parsed.savedAt > PERSISTED_INBOX_CACHE_MAX_AGE_MS)
    return { status: "expired" };

  return { status: "ready", data: parsed.data as InboxThreadsResult };
}

export function writePersistedInboxList(
  params: InboxListParams,
  viewerScope: readonly unknown[],
  result: InboxThreadsResult,
): { status: "written" | "skipped" | "unavailable" } {
  const key = persistedInboxCacheKey(params, viewerScope);
  if (!key || result.source !== "gmail") return { status: "skipped" };
  const data: InboxThreadsResult = {
    ...result,
    items: result.items.map((item) => ({
      id: item.id,
      threadId: item.threadId,
      from: item.from,
      fromEmail: item.fromEmail,
      participantCount: item.participantCount,
      messageCount: item.messageCount,
      subject: item.subject,
      snippet: "",
      date: item.date,
      isUnread: item.isUnread,
      isStarred: item.isStarred,
      labels: item.labels,
    })),
  };
  try {
    window.localStorage.setItem(
      key,
      JSON.stringify({ savedAt: Date.now(), data }),
    );
    return { status: "written" };
  } catch {
    return { status: "unavailable" };
  }
}

export function findInboxThreadPreview(
  items: readonly InboxThreadItem[],
  threadId: string | null | undefined,
) {
  if (!threadId) return null;
  return (
    items.find((item) => item.threadId === threadId || item.id === threadId) ??
    null
  );
}

export function getKeyboardPrefetchTargets(
  items: readonly InboxThreadItem[],
  focusedThreadId: string,
) {
  const focusedIndex = items.findIndex(
    (item) => item.threadId === focusedThreadId || item.id === focusedThreadId,
  );
  if (focusedIndex < 0) return [];

  return items.slice(
    focusedIndex,
    focusedIndex + MAX_KEYBOARD_PREFETCH_AHEAD + 1,
  );
}

export function sampleThreadQueryKey(
  threadId: string,
  viewerScope: readonly unknown[],
  threadDate?: string,
): QueryKey {
  return [
    "action",
    "get-sample-thread",
    { threadId, ...(threadDate ? { threadDate } : {}) },
    ...viewerScope,
  ];
}

export function inboxListQueryKey(
  params: InboxListParams,
  viewerScope: readonly unknown[],
  destination: "mail" | "calendar",
): QueryKey {
  return ["action", "list-inbox-threads", params, ...viewerScope, destination];
}

export function gmailThreadQueryKey(
  params: { accountEmail: string; threadId: string },
  viewerScope: readonly unknown[],
  destination: "mail" | "calendar" = "mail",
): QueryKey {
  return ["action", "get-gmail-thread", params, ...viewerScope, destination];
}

export function isVerifiedMailViewer(
  sessionStatus: string,
  viewerId: string | null | undefined,
  orgId: string | null | undefined,
): boolean {
  return (
    sessionStatus === "authenticated" &&
    Boolean(viewerId?.trim() && orgId?.trim())
  );
}

export function mailSessionViewerId(
  session:
    | {
        authUserId?: string | null;
        userId?: string | null;
        email?: string | null;
      }
    | null
    | undefined,
): string | null | undefined {
  return session?.authUserId ?? session?.userId ?? session?.email;
}

export function connectionCheckInFlight(query: {
  isLoading: boolean;
  data?: { accounts: readonly { status: string }[] } | undefined;
}): boolean {
  return (
    query.isLoading ||
    (query.data?.accounts.some((account) => account.status === "checking") ??
      false)
  );
}

export type MailViewerIdentity =
  | { state: "verified"; userId: string; orgId: string }
  | { state: "provisional"; userId: string; orgId: string }
  | { state: "none" };

export function resolveMailViewerIdentity(
  sessionStatus: string,
  viewerId: string | null | undefined,
  orgId: string | null | undefined,
): MailViewerIdentity {
  if (viewerId && orgId && isVerifiedMailViewer(sessionStatus, viewerId, orgId))
    return { state: "verified", userId: viewerId, orgId };
  if (sessionStatus !== "loading") return { state: "none" };
  const cached = readProvisionalMailViewer();
  return cached ? { state: "provisional", ...cached } : { state: "none" };
}

export function getVisibleGmailThreadMessages(options: {
  accountEmail?: string | null;
  accountStatus?: string | null;
  messages?: InboxThreadMessage[];
  orgId: string | null | undefined;
  requestedThreadId?: string | null;
  selectedThreadId?: string | null;
  cacheInvalidated?: boolean;
  sessionStatus: string;
  userId: string | null | undefined;
}): InboxThreadMessage[] | undefined {
  if (
    !isVerifiedMailViewer(
      options.sessionStatus,
      options.userId,
      options.orgId,
    ) ||
    options.accountStatus !== "connected" ||
    options.cacheInvalidated ||
    !options.accountEmail?.trim() ||
    !options.requestedThreadId ||
    options.requestedThreadId !== options.selectedThreadId
  ) {
    return undefined;
  }

  return options.messages;
}

export function isMailQueryKeyForViewerScope(
  queryKey: QueryKey,
  viewerScope: readonly unknown[],
): boolean {
  if (viewerScope.length === 0) return false;
  const actionName = queryKey[1];
  if (
    actionName !== "list-inbox-threads" &&
    actionName !== "get-gmail-thread" &&
    actionName !== "get-sample-thread"
  ) {
    return false;
  }

  return viewerScope.every(
    (scopeValue, index) => queryKey[index + 3] === scopeValue,
  );
}

export function isGmailThreadQueryForAccount(
  queryKey: QueryKey,
  accountEmail: string,
  viewerScope: readonly unknown[],
): boolean {
  if (
    queryKey[0] !== "action" ||
    queryKey[1] !== "get-gmail-thread" ||
    !isMailQueryKeyForViewerScope(queryKey, viewerScope)
  ) {
    return false;
  }
  const expectedAccount = accountEmail.trim().toLocaleLowerCase();
  const params = queryKey[2];
  if (!params || typeof params !== "object") return false;
  const queryAccount = (params as { accountEmail?: unknown }).accountEmail;
  return (
    typeof queryAccount === "string" &&
    queryAccount.trim().toLocaleLowerCase() === expectedAccount
  );
}

export function isMailQueryKeyForDisconnectedAccount(
  queryKey: QueryKey,
  accountEmail: string | null | undefined,
  viewerScope: readonly unknown[],
): boolean {
  if (!accountEmail?.trim()) {
    return isMailQueryKeyForViewerScope(queryKey, viewerScope);
  }
  return isGmailThreadQueryForAccount(queryKey, accountEmail, viewerScope);
}

export function isGmailThreadOpenSelectionReady(options: {
  accountEmail?: string | null;
  destination: "mail" | "calendar";
  requestedThreadId?: string | null;
  selectedThreadId?: string | null;
  selectionSignature?: string | null;
  writtenSelectionSignature?: string | null;
  verifiedViewer: boolean;
}) {
  return Boolean(
    options.verifiedViewer &&
    options.destination === "mail" &&
    options.accountEmail?.trim() &&
    options.requestedThreadId &&
    options.requestedThreadId === options.selectedThreadId &&
    options.selectionSignature &&
    options.selectionSignature === options.writtenSelectionSignature,
  );
}

export function mergeInboxPages(
  firstPage: InboxThreadsResult | undefined,
  nextPages: readonly InboxThreadsResult[],
): InboxThreadsResult | undefined {
  if (!firstPage) return undefined;

  const itemsById = new Map<string, InboxThreadItem>();
  for (const page of [firstPage, ...nextPages]) {
    for (const item of page.items) {
      if (!itemsById.has(item.threadId)) itemsById.set(item.threadId, item);
    }
  }

  const lastPage = nextPages[nextPages.length - 1];
  const page = lastPage?.page ?? firstPage.page;
  const sync = lastPage?.sync ?? firstPage.sync;
  const pending = new Map<string, { id: string; threadId: string }>();
  for (const result of [firstPage, ...nextPages]) {
    for (const message of result.searchHydration?.retryMessages ?? []) {
      if (!itemsById.has(message.threadId))
        pending.set(message.threadId, message);
    }
  }
  const searchHydration = [firstPage, ...nextPages].some(
    (result) => result.searchHydration,
  )
    ? { unhydrated: pending.size, retryMessages: [...pending.values()] }
    : undefined;
  return {
    ...firstPage,
    items: [...itemsById.values()],
    ...(searchHydration ? { searchHydration } : {}),
    ...(page !== undefined ? { page } : {}),
    ...(sync !== undefined ? { sync } : {}),
  };
}

export function getBackgroundInboxPageLimit(viewportRows: number): number {
  const visibleRows = Number.isFinite(viewportRows)
    ? Math.max(1, Math.ceil(viewportRows))
    : 1;
  const targetRows = visibleRows * 2;
  return Math.max(
    1,
    Math.min(
      MAX_BACKGROUND_INBOX_PAGES,
      Math.ceil(targetRows / INBOX_LIST_PAGE_SIZE),
    ),
  );
}

export function prefetchSampleThread(
  queryClient: QueryClient,
  threadId: string,
  viewerScope: readonly unknown[],
  threadDate?: string,
) {
  return queryClient.prefetchQuery({
    queryKey: sampleThreadQueryKey(threadId, viewerScope, threadDate),
    queryFn: ({ signal }) =>
      callAction(
        "get-sample-thread",
        { threadId, ...(threadDate ? { threadDate } : {}) },
        { method: "GET", uiOnly: true, signal },
      ),
    staleTime: SAMPLE_THREAD_STALE_TIME_MS,
    gcTime: SAMPLE_THREAD_GC_TIME_MS,
    ...SAMPLE_THREAD_FAIL_FAST_RETRY,
  });
}

export function prefetchSampleKeyboardTargets(
  queryClient: QueryClient,
  items: readonly InboxThreadItem[],
  focusedThreadId: string,
  viewerScope: readonly unknown[],
) {
  return Promise.all(
    getKeyboardPrefetchTargets(items, focusedThreadId).map((item) =>
      prefetchSampleThread(queryClient, item.threadId, viewerScope, item.date),
    ),
  );
}

export function prefetchVisibleSampleThreads(
  queryClient: QueryClient,
  items: readonly InboxThreadItem[],
  viewerScope: readonly unknown[],
) {
  return Promise.all(
    items.map((item) =>
      prefetchSampleThread(queryClient, item.threadId, viewerScope, item.date),
    ),
  );
}

export function prefetchOtherInboxSplits(
  queryClient: QueryClient,
  options: {
    activeSplitId: InboxSplitId;
    sample: boolean;
    accountEmail?: string;
    viewerScope: readonly unknown[];
    pageLimit?: number;
  },
) {
  const accountEmail = options.accountEmail?.trim();
  if (!options.sample && !accountEmail) {
    return Promise.reject(
      new Error("A Gmail account is required to preload inbox splits."),
    );
  }

  const pageLimit = Math.max(
    1,
    Math.min(MAX_BACKGROUND_INBOX_PAGES, options.pageLimit ?? 1),
  );

  return Promise.all(
    INBOX_SPLIT_IDS.filter((splitId) => splitId !== options.activeSplitId).map(
      async (splitId) => {
        let cursor: string | undefined;
        let result: InboxThreadsResult | undefined;
        const pages: InboxThreadsResult[] = [];

        for (let pageIndex = 0; pageIndex < pageLimit; pageIndex += 1) {
          const params: InboxListParams = {
            splitId,
            searchQuery: "",
            sample: options.sample,
            deferPreviews: true,
            ...(accountEmail ? { accountEmail } : {}),
            ...(cursor ? { cursor } : {}),
          };

          const fetchedPage = await queryClient.fetchQuery<InboxThreadsResult>({
            queryKey: inboxListQueryKey(params, options.viewerScope, "mail"),
            queryFn: ({ signal }) =>
              callAction("list-inbox-threads", params, {
                method: "POST",
                uiOnly: true,
                signal,
              }),
            staleTime: options.sample
              ? SAMPLE_INBOX_STALE_TIME_MS
              : INBOX_LIST_STALE_TIME_MS,
            gcTime: INBOX_LIST_GC_TIME_MS,
          });
          result = fetchedPage;
          if (Array.isArray(fetchedPage.items)) pages.push(fetchedPage);

          if (!fetchedPage.page?.hasMore || !fetchedPage.page.nextCursor) break;
          cursor = fetchedPage.page.nextCursor;
        }

        if (!pages.length) return result;
        return mergeInboxPages(pages[0], pages.slice(1));
      },
    ),
  );
}
