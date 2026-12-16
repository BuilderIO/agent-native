import {
  skipToken,
  useQueries,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { InboxThreadsResult } from "../../shared/inbox-threads.js";
import {
  INBOX_LIST_GC_TIME_MS,
  INBOX_LIST_STALE_TIME_MS,
  inboxListQueryKey,
  type InboxListParams,
  mergeInboxPages,
  SAMPLE_INBOX_STALE_TIME_MS,
} from "../components/mail/inbox-query-cache.js";
import { callInteractiveMailAction as callAction } from "../lib/mail-action-hooks";
import { isMailReadCancelled } from "../lib/mail-read-cancellation.js";

interface PageState {
  scopeKey: string;
  cursors: readonly string[];
}

const EMPTY_CURSORS: readonly string[] = [];

interface ScopedPolicyError {
  baseScopeKey: string;
  error: unknown;
}

function isDomainPolicyBlocked(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "errorCode" in error &&
    error.errorCode === "gmail_domain_policy_blocked"
  );
}

function combineObservedPages(
  results: UseQueryResult<unknown>[],
): Array<unknown> {
  return results.map((result) => result.data);
}

export function useInboxPagination({
  destination,
  enabled,
  firstPage,
  params,
  queryKeyScope,
}: {
  destination: "mail" | "calendar";
  enabled: boolean;
  firstPage: InboxThreadsResult | undefined;
  params: InboxListParams;
  queryKeyScope: readonly unknown[];
}) {
  const queryClient = useQueryClient();
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const queryKeyScopeRef = useRef(queryKeyScope);
  queryKeyScopeRef.current = queryKeyScope;
  const baseScopeKey = JSON.stringify([params, queryKeyScope, destination]);
  const currentRequestScopeRef = useRef({ baseScopeKey, enabled });
  currentRequestScopeRef.current = { baseScopeKey, enabled };
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const scopeKey = JSON.stringify([
    params,
    queryKeyScope,
    destination,
    firstPage?.page?.nextCursor ?? null,
    firstPage?.page?.hasMore ?? false,
  ]);
  const currentScopeKeyRef = useRef(scopeKey);
  currentScopeKeyRef.current = scopeKey;
  const activeRequestsRef = useRef(new Set<string>());
  const [pageStates, setPageStates] = useState<PageState[]>([]);
  const [loadingScopeKey, setLoadingScopeKey] = useState<string | null>(null);
  const [failedRequest, setFailedRequest] = useState<{
    cursor: string;
    scopeKey: string;
  } | null>(null);
  const [scopedPolicyError, setScopedPolicyError] =
    useState<ScopedPolicyError | null>(null);
  const policyErrorRef = useRef<ScopedPolicyError | null>(null);
  policyErrorRef.current = scopedPolicyError;

  const policyError =
    scopedPolicyError?.baseScopeKey === baseScopeKey
      ? scopedPolicyError.error
      : null;
  const isCurrentScope = () =>
    mountedRef.current &&
    currentRequestScopeRef.current.baseScopeKey === baseScopeKey;
  const currentPolicyError = () => {
    const current = policyErrorRef.current;
    return current?.baseScopeKey === baseScopeKey ? current.error : null;
  };

  const cursors =
    pageStates.find((state) => state.scopeKey === scopeKey)?.cursors ??
    EMPTY_CURSORS;
  // Each loaded page is read back from its query-cache entry, not from the copy
  // taken when it loaded. Optimistic outbox edits (archive, move, star, read)
  // land in the cache with setQueryData; a frozen copy kept an archived row on
  // screen whenever it sat past the first page, because a first-page refresh
  // that keeps the same cursor never resets the loaded pages. The disabled
  // observers also keep those entries from being garbage-collected while they
  // are shown, so a later edit still has an entry to change.
  const observedPages = useQueries({
    queries: cursors.map((cursor) => ({
      queryKey: inboxListQueryKey(
        { ...params, cursor },
        queryKeyScope,
        destination,
      ),
      queryFn: skipToken,
      gcTime: INBOX_LIST_GC_TIME_MS,
    })),
    combine: combineObservedPages,
  });
  const pageResults = useMemo(() => {
    const results: InboxThreadsResult[] = [];
    let nextCursor = firstPage?.page?.nextCursor;
    for (const [index, page] of observedPages.entries()) {
      if (!page || !nextCursor || cursors[index] !== nextCursor) break;
      const result = page as InboxThreadsResult;
      results.push(result);
      nextCursor = result.page?.hasMore ? result.page.nextCursor : null;
    }
    return results;
  }, [cursors, firstPage, observedPages]);
  useEffect(() => {
    if (scopedPolicyError?.baseScopeKey !== baseScopeKey) {
      setScopedPolicyError(null);
    }
  }, [baseScopeKey, scopedPolicyError]);
  useEffect(() => {
    setFailedRequest((current) =>
      current?.scopeKey === scopeKey ? current : null,
    );
  }, [scopeKey]);

  const [retryState, setRetryState] = useState<{
    scopeKey: string;
    items: Map<string, InboxThreadsResult["items"][number]>;
  } | null>(null);
  const [retryingScope, setRetryingScope] = useState<string | null>(null);
  const [retryError, setRetryError] = useState<{
    scopeKey: string;
    error: unknown;
  } | null>(null);
  const result = useMemo(
    () => mergeInboxPages(firstPage, pageResults),
    [firstPage, pageResults],
  );
  const data = useMemo(() => {
    if (retryState?.scopeKey !== scopeKey || !result?.searchHydration)
      return result;
    const recovered = new Map<string, InboxThreadsResult["items"][number]>();
    // Cache writes can replace a page while its failed hits still belong to it.
    const retryMessages = result.searchHydration.retryMessages.filter(
      ({ id, threadId }) => {
        const item = retryState.items.get(id);
        if (item?.threadId !== threadId) return true;
        recovered.set(threadId, item);
        return false;
      },
    );
    if (!recovered.size) return result;
    return {
      ...result,
      items: [...result.items, ...recovered.values()],
      searchHydration: { unhydrated: retryMessages.length, retryMessages },
    };
  }, [result, retryState, scopeKey]);
  const retryHydration = async () => {
    const messages = data?.searchHydration?.retryMessages.slice(0, 20);
    if (
      !messages?.length ||
      !isCurrentScope() ||
      !enabled ||
      !currentRequestScopeRef.current.enabled ||
      currentPolicyError()
    )
      return;
    const requestKey = `${scopeKey}\u0000hydration`;
    if (activeRequestsRef.current.has(requestKey)) return;
    activeRequestsRef.current.add(requestKey);
    setRetryingScope(scopeKey);
    setRetryError(null);
    try {
      const retried = await callAction<InboxThreadsResult>(
        "list-inbox-threads",
        {
          ...paramsRef.current,
          cursor: undefined,
          retrySearchMessages: messages,
        },
        {
          method: "POST",
          uiOnly: true,
          beforeSend: async () => {
            if (!isCurrentScope() || !currentRequestScopeRef.current.enabled)
              throw new DOMException(
                "The search is no longer active.",
                "AbortError",
              );
            const policyError = currentPolicyError();
            if (policyError) throw policyError;
          },
        },
      );
      if (!isCurrentScope() || currentScopeKeyRef.current !== scopeKey) return;
      const itemsByThread = new Map(
        retried.items.map((item) => [item.threadId, item]),
      );
      setRetryState((current) => {
        const items = new Map(
          current?.scopeKey === scopeKey ? current.items : undefined,
        );
        for (const { id, threadId } of messages) {
          const item = itemsByThread.get(threadId);
          if (item) items.set(id, item);
        }
        return { scopeKey, items };
      });
    } catch (error) {
      if (!isCurrentScope() || isMailReadCancelled(error)) return;
      if (isDomainPolicyBlocked(error)) {
        const nextPolicyError = { baseScopeKey, error };
        policyErrorRef.current = nextPolicyError;
        setScopedPolicyError(nextPolicyError);
      }
      if (!currentRequestScopeRef.current.enabled) return;
      setRetryError({ scopeKey, error });
    } finally {
      activeRequestsRef.current.delete(requestKey);
      setRetryingScope((current) => (current === scopeKey ? null : current));
    }
  };
  const lastPage = pageResults[pageResults.length - 1] ?? firstPage;
  const cursor = lastPage?.page?.nextCursor ?? null;
  const hasMore = Boolean(
    lastPage?.page?.hasMore && cursor && !cursors.includes(cursor),
  );
  const isLoadingMore = hasMore && loadingScopeKey === scopeKey;
  const loadMoreError =
    failedRequest?.scopeKey === scopeKey && failedRequest.cursor === cursor;

  const loadMore = useCallback(
    async (retry = false) => {
      if (
        !isCurrentScope() ||
        !enabled ||
        !currentRequestScopeRef.current.enabled ||
        currentPolicyError() !== null ||
        !hasMore ||
        !cursor
      )
        return;
      if (
        !retry &&
        failedRequest?.scopeKey === scopeKey &&
        failedRequest.cursor === cursor
      ) {
        return;
      }

      const requestKey = `${scopeKey}\u0000${cursor}`;
      if (activeRequestsRef.current.has(requestKey)) return;
      activeRequestsRef.current.add(requestKey);
      setLoadingScopeKey(scopeKey);
      setFailedRequest(null);

      const pageParams = { ...paramsRef.current, cursor };
      const pageQueryKey = inboxListQueryKey(
        pageParams,
        queryKeyScopeRef.current,
        destination,
      );

      try {
        await queryClient.fetchQuery({
          queryKey: pageQueryKey,
          queryFn: ({ signal }) => {
            const assertRequestCanSend = () => {
              if (!isCurrentScope() || !currentRequestScopeRef.current.enabled)
                throw new DOMException(
                  "The inbox pagination scope is no longer active.",
                  "AbortError",
                );
              const policyError = currentPolicyError();
              if (policyError !== null)
                throw policyError instanceof Error
                  ? policyError
                  : Object.assign(
                      new Error("Mail access is blocked by workspace policy."),
                      { errorCode: "gmail_domain_policy_blocked", status: 403 },
                    );
            };
            assertRequestCanSend();
            return callAction<InboxThreadsResult>(
              "list-inbox-threads",
              pageParams,
              {
                method: "POST",
                uiOnly: true,
                signal,
                beforeSend: async () => assertRequestCanSend(),
              },
            );
          },
          staleTime: paramsRef.current.sample
            ? SAMPLE_INBOX_STALE_TIME_MS
            : INBOX_LIST_STALE_TIME_MS,
          gcTime: INBOX_LIST_GC_TIME_MS,
        });

        if (currentScopeKeyRef.current !== scopeKey) return;
        setPageStates((current) => {
          const previous = current.find((state) => state.scopeKey === scopeKey);
          const previousCursors = previous?.cursors ?? EMPTY_CURSORS;
          return [
            {
              scopeKey,
              cursors:
                previousCursors[pageResults.length] === cursor
                  ? previousCursors
                  : [...previousCursors.slice(0, pageResults.length), cursor],
            },
            ...current.filter((state) => state !== previous).slice(0, 1),
          ];
        });
      } catch (error) {
        if (!isCurrentScope() || isMailReadCancelled(error)) return;
        if (isDomainPolicyBlocked(error)) {
          const nextPolicyError = { baseScopeKey, error };
          policyErrorRef.current = nextPolicyError;
          setScopedPolicyError(nextPolicyError);
          setFailedRequest(null);
        } else if (
          currentRequestScopeRef.current.enabled &&
          currentScopeKeyRef.current === scopeKey &&
          !currentPolicyError()
        ) {
          setFailedRequest({ scopeKey, cursor });
        }
      } finally {
        activeRequestsRef.current.delete(requestKey);
        setLoadingScopeKey((current) =>
          current === scopeKey ? null : current,
        );
      }
    },
    [
      cursor,
      destination,
      enabled,
      failedRequest,
      baseScopeKey,
      hasMore,
      pageResults.length,
      queryClient,
      scopeKey,
    ],
  );

  const retryLoadMore = useCallback(() => loadMore(true), [loadMore]);

  return {
    data,
    ...(params.searchQuery
      ? {
          retryHydration,
          isRetryingHydration: retryingScope === scopeKey,
          hydrationRetryError:
            retryError?.scopeKey === scopeKey ? retryError.error : null,
        }
      : {}),
    hasMore,
    isLoadingMore,
    loadMore,
    loadMoreError,
    policyError,
    retryLoadMore,
  };
}
