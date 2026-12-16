import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type {
  InboxSplitId,
  InboxThreadsResult,
} from "../../shared/inbox-threads.js";
import {
  createMailSearchAccountKey,
  createMailSearchCacheScope,
  mailSearchCache,
  sameMailCacheEpoch,
  subscribeToMailCacheClears,
  type MailCacheEpoch,
  type MailSearchCacheRecord,
  type MailSearchCacheStorage,
} from "../../shared/mail-search-cache.js";
import {
  createMailSearchIndex,
  searchMailSearchIndex,
} from "../../shared/mail-search-index.js";
import type { InboxThreadDetailResult } from "../../shared/thread-detail.js";

type CachedSearchState = {
  key: string;
  record: MailSearchCacheRecord | null;
  status: "loading" | "ready" | "empty" | "unavailable" | "clear-failed";
};

export type MailLocalSearchStatus =
  | "inactive"
  | "loading"
  | "ready"
  | "empty"
  | "unavailable"
  | "unscoped"
  | "signing-out"
  | "clear-failed";

export type MailLocalCacheSessionStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "unavailable"
  | "signing-out";

function restoredInboxResult(
  record: MailSearchCacheRecord,
): InboxThreadsResult {
  const connection: InboxThreadsResult["connection"] =
    record.result.source === "sample"
      ? { status: "not_connected" }
      : {
          status: "connected",
          accountEmail: record.accountKey,
          accounts: [{ email: record.accountKey, status: "connected" }],
        };

  return { ...record.result, connection };
}

export function useMailLocalSearch({
  accountDisconnected = false,
  accountEmail,
  cacheStorage = mailSearchCache,
  currentResult,
  mirrorAvailable = false,
  orgId,
  query,
  sampleMode,
  sessionStatus,
  splitId,
  userId,
}: {
  accountDisconnected?: boolean;
  accountEmail?: string | null;
  cacheStorage?: MailSearchCacheStorage;
  currentResult?: InboxThreadsResult;
  mirrorAvailable?: boolean;
  orgId: string | null | undefined;
  query: string;
  sampleMode: boolean;
  sessionStatus: MailLocalCacheSessionStatus;
  splitId: InboxSplitId;
  userId: string | null | undefined;
}) {
  const scopeKey =
    sessionStatus === "authenticated"
      ? createMailSearchCacheScope(userId, orgId)
      : null;
  const source = sampleMode ? "sample" : "gmail";
  const resultAccountEmail =
    currentResult?.source === "gmail" &&
    currentResult.connection.status === "connected"
      ? currentResult.connection.accountEmail
      : null;
  const accountKey = createMailSearchAccountKey(
    source,
    sampleMode ? null : (resultAccountEmail ?? accountEmail),
  );
  const canUseCurrentGmailResult =
    source !== "gmail" || sessionStatus === "authenticated";
  const currentResultForSplit =
    canUseCurrentGmailResult &&
    !accountDisconnected &&
    currentResult?.source === source &&
    currentResult.activeSplitId === splitId
      ? currentResult
      : null;
  const useLegacyInboxCache = !mirrorAvailable || !currentResultForSplit;
  const cacheStateKey =
    useLegacyInboxCache && scopeKey && accountKey
      ? JSON.stringify([scopeKey, accountKey, splitId])
      : null;
  const [cachedState, setCachedState] = useState<CachedSearchState | null>(
    null,
  );
  const [cacheEpochState, setCacheEpochState] = useState<{
    key: string;
    epoch: MailCacheEpoch;
  } | null>(null);
  const cacheEpochRequestRef = useRef<string | null>(null);
  const [cacheClearRevision, setCacheClearRevision] = useState(0);
  const cacheLifecycle = JSON.stringify([
    scopeKey,
    accountKey,
    sessionStatus,
    accountDisconnected,
    useLegacyInboxCache,
  ]);
  const cacheLifecycleRef = useRef(cacheLifecycle);
  const cacheGenerationRef = useRef(0);
  const clearLifecycleRef = useRef<string | null>(null);
  const activeCacheScopeRef = useRef({
    scopeKey,
    accountKey,
    sessionStatus,
    accountDisconnected,
  });
  activeCacheScopeRef.current = {
    scopeKey,
    accountKey,
    sessionStatus,
    accountDisconnected,
  };
  if (cacheLifecycleRef.current !== cacheLifecycle) {
    cacheLifecycleRef.current = cacheLifecycle;
    cacheGenerationRef.current += 1;
  }
  const cacheEpochKey =
    useLegacyInboxCache && scopeKey && accountKey
      ? JSON.stringify([scopeKey, accountKey, cacheGenerationRef.current])
      : null;
  const isCurrentCacheScope = useCallback(
    (
      expectedScopeKey: string,
      expectedAccountKey: string,
      generation: number,
    ) => {
      const current = activeCacheScopeRef.current;
      return (
        cacheGenerationRef.current === generation &&
        current.scopeKey === expectedScopeKey &&
        current.accountKey === expectedAccountKey &&
        current.sessionStatus === "authenticated" &&
        !current.accountDisconnected
      );
    },
    [],
  );
  const lastVerifiedScopeKeyRef = useRef(scopeKey);
  const lastVerifiedAccountKeyRef = useRef(accountKey);
  const clearInFlightKeyRef = useRef<string | null>(null);
  const clearedScopeKeyRef = useRef<string | null>(null);
  if (scopeKey && accountKey) {
    if (lastVerifiedScopeKeyRef.current !== scopeKey) {
      clearInFlightKeyRef.current = null;
      clearedScopeKeyRef.current = null;
    }
    lastVerifiedScopeKeyRef.current = scopeKey;
    lastVerifiedAccountKeyRef.current = accountKey;
  }

  useEffect(
    () =>
      subscribeToMailCacheClears((notice) => {
        const current = activeCacheScopeRef.current;
        const trackedScope =
          current.scopeKey ?? lastVerifiedScopeKeyRef.current;
        if (!trackedScope || trackedScope !== notice.scopeKey) {
          return;
        }
        if (
          notice.accountKey &&
          notice.accountKey !==
            (current.accountKey ?? lastVerifiedAccountKeyRef.current)
        ) {
          return;
        }
        const noticeKey = notice.accountKey
          ? `${notice.scopeKey}\0${notice.accountKey}`
          : notice.scopeKey;
        if (notice.phase === "clearing") {
          clearInFlightKeyRef.current = noticeKey;
        } else if (notice.phase === "cleared") {
          if (
            clearInFlightKeyRef.current === noticeKey ||
            (!notice.accountKey &&
              clearInFlightKeyRef.current?.startsWith(`${notice.scopeKey}\0`))
          ) {
            clearInFlightKeyRef.current = null;
          }
          if (!notice.accountKey) {
            clearedScopeKeyRef.current = notice.scopeKey;
          }
        }
        if (
          !current.scopeKey ||
          current.scopeKey !== notice.scopeKey ||
          current.sessionStatus !== "authenticated"
        ) {
          return;
        }
        cacheGenerationRef.current += 1;
        cacheEpochRequestRef.current = null;
        setCacheEpochState(null);
        setCachedState(null);
        if (notice.phase === "cleared") {
          setCacheClearRevision((revision) => revision + 1);
        }
      }),
    [],
  );

  useEffect(() => {
    let active = true;
    const generation = cacheGenerationRef.current;
    const isCurrent = () =>
      active &&
      Boolean(scopeKey && accountKey) &&
      isCurrentCacheScope(scopeKey!, accountKey!, generation);
    const terminalSession =
      sessionStatus === "signing-out" || sessionStatus === "unauthenticated";

    if (terminalSession || accountDisconnected) {
      setCacheEpochState(null);
      cacheEpochRequestRef.current = null;
      setCachedState(null);
      clearInFlightKeyRef.current = null;
      const priorScopeKey = lastVerifiedScopeKeyRef.current;
      const priorAccountKey = lastVerifiedAccountKeyRef.current;
      const clearAccountKey =
        !terminalSession && accountDisconnected && priorAccountKey
          ? priorAccountKey
          : undefined;
      const clearLifecycleKey = JSON.stringify([
        terminalSession ? "terminal" : "disconnect",
        priorScopeKey,
        clearAccountKey,
      ]);
      if (
        priorScopeKey &&
        (terminalSession || clearAccountKey || !priorAccountKey)
      ) {
        if (clearLifecycleRef.current === clearLifecycleKey) {
          return () => {
            active = false;
          };
        }
        clearLifecycleRef.current = clearLifecycleKey;
        const alreadyClearedScope =
          !clearAccountKey && clearedScopeKeyRef.current === priorScopeKey;
        void (async () => {
          if (
            alreadyClearedScope &&
            !(await cacheStorage.requiresScopeClear(priorScopeKey))
          ) {
            return;
          }
          await cacheStorage.markScopeForClear(priorScopeKey, clearAccountKey);
          await cacheStorage.clearScope(priorScopeKey, clearAccountKey);
          if (!clearAccountKey) clearedScopeKeyRef.current = priorScopeKey;
        })().catch(() => {
          if (clearLifecycleRef.current === clearLifecycleKey) {
            setCachedState({
              key: "signing-out",
              record: null,
              status: "clear-failed",
            });
          }
        });
      }
      return () => {
        active = false;
      };
    }
    clearLifecycleRef.current = null;

    if (!scopeKey || !accountKey || !cacheStateKey || !cacheEpochKey) {
      setCacheEpochState(null);
      cacheEpochRequestRef.current = null;
      setCachedState(null);
      return () => {
        active = false;
      };
    }

    const activeAccountClearKey = `${scopeKey}\0${accountKey}`;
    if (
      clearInFlightKeyRef.current === scopeKey ||
      clearInFlightKeyRef.current === activeAccountClearKey
    ) {
      setCacheEpochState(null);
      cacheEpochRequestRef.current = null;
      setCachedState(null);
      return () => {
        active = false;
      };
    }

    const epoch =
      cacheEpochState?.key === cacheEpochKey ? cacheEpochState.epoch : null;
    if (!epoch) {
      setCacheEpochState(null);
      if (cacheEpochRequestRef.current !== cacheEpochKey) {
        const currentGeneration = cacheGenerationRef.current;
        cacheEpochRequestRef.current = cacheEpochKey;
        void (async () => {
          if (await cacheStorage.requiresScopeClear(scopeKey)) {
            await cacheStorage.clearScope(scopeKey);
          }
          if (await cacheStorage.requiresScopeClear(scopeKey, accountKey)) {
            await cacheStorage.clearScope(scopeKey, accountKey);
          }
          return cacheStorage.captureScopeEpoch(scopeKey, accountKey);
        })()
          .then((capturedEpoch) => {
            if (
              cacheEpochRequestRef.current === cacheEpochKey &&
              isCurrentCacheScope(scopeKey, accountKey, currentGeneration)
            ) {
              cacheEpochRequestRef.current = null;
              setCacheEpochState({ key: cacheEpochKey, epoch: capturedEpoch });
            }
          })
          .catch(() => {
            if (
              cacheEpochRequestRef.current === cacheEpochKey &&
              isCurrentCacheScope(scopeKey, accountKey, currentGeneration)
            ) {
              cacheEpochRequestRef.current = null;
              setCachedState({
                key: cacheStateKey,
                record: null,
                status: "clear-failed",
              });
            }
          });
      }
      return () => {
        active = false;
      };
    }

    if (currentResultForSplit && query.trim() === "") {
      const cacheable =
        currentResultForSplit.source === "sample"
          ? sampleMode
          : !sampleMode &&
            currentResultForSplit.connection.status === "connected" &&
            currentResultForSplit.connection.accountEmail
              .trim()
              .toLocaleLowerCase() === accountKey;
      setCachedState({
        key: cacheStateKey,
        record: null,
        status: "ready",
      });
      if (cacheable) {
        void cacheStorage
          .requiresScopeClear(scopeKey, accountKey)
          .then((clearRequired) => {
            if (!isCurrent()) return;
            if (clearRequired) {
              setCachedState({
                key: cacheStateKey,
                record: null,
                status: "clear-failed",
              });
              return;
            }
            clearedScopeKeyRef.current = null;
            void cacheStorage
              .writeUnfilteredInbox(
                scopeKey,
                accountKey,
                currentResultForSplit,
                isCurrent,
                epoch,
              )
              .catch(() => {
                if (isCurrent()) {
                  setCachedState((previous) =>
                    previous?.key === cacheStateKey
                      ? { ...previous, status: "unavailable" }
                      : previous,
                  );
                }
              });
          })
          .catch(() => {
            if (isCurrent()) {
              setCachedState({
                key: cacheStateKey,
                record: null,
                status: "clear-failed",
              });
            }
          });
      }
      return () => {
        active = false;
      };
    }

    if (currentResultForSplit) {
      setCachedState((previous) =>
        previous?.key === cacheStateKey ? previous : null,
      );
      return () => {
        active = false;
      };
    }

    setCachedState((previous) =>
      previous?.key === cacheStateKey && previous.record
        ? previous
        : { key: cacheStateKey, record: null, status: "loading" },
    );
    void cacheStorage
      .requiresScopeClear(scopeKey)
      .then(async (clearRequired) => {
        if (!isCurrent()) return;
        if (clearRequired) {
          await cacheStorage.clearScope(scopeKey);
        }
        if (!isCurrent()) return;
        if (await cacheStorage.requiresScopeClear(scopeKey, accountKey)) {
          await cacheStorage.clearScope(scopeKey, accountKey);
        }
        if (!isCurrent()) return;
        const record = await cacheStorage.readInbox(
          scopeKey,
          accountKey,
          splitId,
          epoch,
          isCurrent,
        );
        if (!isCurrent()) return;
        setCachedState({
          key: cacheStateKey,
          record,
          status: record ? "ready" : "empty",
        });
      })
      .catch(() => {
        if (!isCurrent()) return;
        setCachedState({
          key: cacheStateKey,
          record: null,
          status: "clear-failed",
        });
      });

    return () => {
      active = false;
    };
  }, [
    accountKey,
    accountDisconnected,
    cacheStateKey,
    cacheEpochKey,
    cacheEpochState,
    cacheStorage,
    currentResultForSplit,
    query,
    sampleMode,
    scopeKey,
    sessionStatus,
    splitId,
    isCurrentCacheScope,
    cacheClearRevision,
  ]);

  const cachedForState =
    cacheStateKey && cachedState?.key === cacheStateKey ? cachedState : null;
  const cachedResult =
    !currentResultForSplit && cachedForState?.record
      ? restoredInboxResult(cachedForState.record)
      : null;
  const result = currentResultForSplit ?? cachedResult;
  const resultItems = result?.items;
  const searching = Boolean(query.trim());
  const index = useMemo(
    () =>
      searching && resultItems ? createMailSearchIndex(resultItems) : null,
    [searching, resultItems],
  );
  const meAddress = resultAccountEmail ?? accountEmail;
  const items = useMemo(
    () =>
      index
        ? searchMailSearchIndex(
            index,
            query,
            Date.now(),
            meAddress ? [meAddress] : [],
          )
        : (resultItems ?? []),
    [index, query, meAddress, resultItems],
  );

  const readOpenedThreadDetail = useCallback(
    async (threadId: string): Promise<InboxThreadDetailResult | null> => {
      if (sessionStatus !== "authenticated" || !scopeKey || !accountKey) {
        return null;
      }
      const expectedEpoch =
        cacheEpochState?.key === cacheEpochKey ? cacheEpochState.epoch : null;
      if (!expectedEpoch) return null;
      const generation = cacheGenerationRef.current;
      if (
        !isCurrentCacheScope(scopeKey, accountKey, generation) ||
        !sameMailCacheEpoch(
          expectedEpoch,
          await cacheStorage.captureScopeEpoch(scopeKey, accountKey),
        )
      ) {
        return null;
      }
      const record = await cacheStorage.readThreadDetail(
        scopeKey,
        accountKey,
        threadId,
        expectedEpoch,
        () => isCurrentCacheScope(scopeKey, accountKey, generation),
      );
      return isCurrentCacheScope(scopeKey, accountKey, generation)
        ? (record?.result ?? null)
        : null;
    },
    [
      accountKey,
      cacheEpochKey,
      cacheEpochState,
      cacheStorage,
      isCurrentCacheScope,
      scopeKey,
      sessionStatus,
    ],
  );

  const cacheOpenedThreadDetail = useCallback(
    async (detail: InboxThreadDetailResult): Promise<void> => {
      if (
        accountDisconnected ||
        sessionStatus !== "authenticated" ||
        !scopeKey ||
        !accountKey
      ) {
        return Promise.reject(
          new Error("A verified viewer and account are required."),
        );
      }
      const generation = cacheGenerationRef.current;
      if (!isCurrentCacheScope(scopeKey, accountKey, generation)) {
        throw new Error("A verified viewer and account are required.");
      }
      const epoch =
        cacheEpochState?.key === cacheEpochKey ? cacheEpochState.epoch : null;
      if (!epoch) {
        throw new Error("A verified viewer and account are required.");
      }
      await cacheStorage.writeOpenedThreadDetail(
        scopeKey,
        accountKey,
        detail,
        () => isCurrentCacheScope(scopeKey, accountKey, generation),
        epoch,
      );
      if (!isCurrentCacheScope(scopeKey, accountKey, generation)) {
        throw new Error("Local mail cache scope changed while saving.");
      }
    },
    [
      accountDisconnected,
      accountKey,
      cacheEpochKey,
      cacheEpochState,
      cacheStorage,
      isCurrentCacheScope,
      scopeKey,
      sessionStatus,
    ],
  );

  const cacheUnfilteredInbox = useCallback(
    async (inbox: InboxThreadsResult): Promise<void> => {
      if (
        accountDisconnected ||
        sessionStatus !== "authenticated" ||
        !scopeKey ||
        !accountKey ||
        query.trim() !== ""
      ) {
        throw new Error("A verified viewer and unfiltered inbox are required.");
      }

      const generation = cacheGenerationRef.current;
      if (!isCurrentCacheScope(scopeKey, accountKey, generation)) {
        throw new Error("A verified viewer and unfiltered inbox are required.");
      }
      const epoch =
        cacheEpochState?.key === cacheEpochKey ? cacheEpochState.epoch : null;
      if (!epoch) {
        throw new Error("A verified viewer and unfiltered inbox are required.");
      }

      const inboxAccountKey = createMailSearchAccountKey(
        inbox.source,
        inbox.source === "gmail" && inbox.connection.status === "connected"
          ? inbox.connection.accountEmail
          : null,
      );
      if (
        (inbox.source === "sample" && !sampleMode) ||
        (inbox.source === "gmail" &&
          (sampleMode || inbox.connection.status !== "connected")) ||
        inboxAccountKey !== accountKey
      ) {
        throw new Error(
          "Inbox account does not match the verified cache scope.",
        );
      }

      clearedScopeKeyRef.current = null;
      await cacheStorage.writeUnfilteredInbox(
        scopeKey,
        accountKey,
        inbox,
        () => isCurrentCacheScope(scopeKey, accountKey, generation),
        epoch,
      );
      if (!isCurrentCacheScope(scopeKey, accountKey, generation)) {
        throw new Error("Local mail cache scope changed while saving.");
      }
    },
    [
      accountDisconnected,
      accountKey,
      cacheEpochKey,
      cacheEpochState,
      cacheStorage,
      isCurrentCacheScope,
      query,
      sampleMode,
      scopeKey,
      sessionStatus,
    ],
  );

  const status: MailLocalSearchStatus =
    cachedState?.status === "clear-failed" && cachedState.key === "signing-out"
      ? "clear-failed"
      : sessionStatus === "signing-out" || sessionStatus === "unauthenticated"
        ? "signing-out"
        : sessionStatus === "loading"
          ? "loading"
          : sessionStatus === "unavailable"
            ? "unavailable"
            : !scopeKey || !accountKey
              ? "unscoped"
              : (cachedForState?.status ??
                (currentResultForSplit ? "ready" : "loading"));

  return {
    cacheUnfilteredInbox,
    cacheOpenedThreadDetail,
    items,
    readOpenedThreadDetail,
    result,
    status,
    usingCachedResult: Boolean(cachedResult),
  };
}
