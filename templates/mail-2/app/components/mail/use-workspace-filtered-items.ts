import type { useSession } from "@agent-native/core/client/hooks";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import {
  hasThreadReminder,
  type InboxSplitId,
  type InboxThreadsResult,
} from "../../../shared/inbox-threads";
import { createMailSearchIndex } from "../../../shared/mail-search-index";
import { useMailLocalInbox } from "../../hooks/use-mail-local-inbox";
import { useMailLocalSearch } from "../../hooks/use-mail-local-search";
import { isLastMessageFromMe, noReplyMeAddresses } from "./no-reply-filter";
import {
  cachedSearchPool,
  createCachedSearchIndex,
  createLocalSearchVisibilityFilter,
  searchCachedMail,
} from "./search-local";
import {
  filterVisibleSearchItems,
  findCachedBodyMatches,
  resolveVisibleInboxSearchItems,
} from "./search-results";
import {
  filterInboxItems,
  normalizeSearchQueryForMatching,
} from "./search-state";
import type { InboxThreadItem } from "./types";

const EMPTY_SEARCH_ITEMS: InboxThreadItem[] = [];

function useCachedBodyMatches({
  items,
  bodies,
  query,
  scope,
}: {
  items: readonly InboxThreadItem[];
  bodies: Parameters<typeof findCachedBodyMatches>[1];
  query: string;
  scope: string;
}) {
  const request = useMemo(
    () => ({ items, bodies, query, scope }),
    [items, bodies, query, scope],
  );
  const [result, setResult] = useState<{
    request: typeof request;
    items: InboxThreadItem[];
  }>();
  useEffect(() => {
    if (!request.query || !request.bodies.size || !request.items.length) return;

    let cursor = 0;
    let published = 0;
    const matches: InboxThreadItem[] = [];
    const searchBatch = () => {
      const deadline = performance.now() + 6;
      do {
        const batch = request.items.slice(cursor, cursor + 16);
        cursor += batch.length;
        matches.push(
          ...findCachedBodyMatches(batch, request.bodies, request.query),
        );
      } while (cursor < request.items.length && performance.now() < deadline);
      if (
        matches.length > published &&
        (published === 0 || cursor === request.items.length)
      ) {
        published = matches.length;
        setResult({ request, items: [...matches] });
      }
      if (cursor < request.items.length)
        timer = window.setTimeout(searchBatch, 0);
    };
    let timer = window.setTimeout(searchBatch, 0);
    return () => window.clearTimeout(timer);
  }, [request]);
  return result?.request === request ? result.items : EMPTY_SEARCH_ITEMS;
}

export function useWorkspaceFilteredItems({
  inboxItems,
  folderId,
  queryText,
  sampleMode,
  systemFolderQuery,
  selectedFolderQuery,
  starredFilter,
  unreadFilter,
  importantFilter,
  noReplyFilter,
  searchOpen,
  blankCommittedSearch,
  providerSearchQuery,
  localFirstEnabled,
  remoteFolder,
  providerSearchActive,
  dataSource,
  selectedId,
  data,
  localInbox,
  providerData,
  selectedAccountEmail,
  session,
  sessionStatus,
  activeSplitId,
  reconnectableAccountEmail,
  usingLocalInbox,
}: {
  inboxItems: InboxThreadItem[] | undefined;
  folderId: string | null;
  queryText: string;
  sampleMode: boolean;
  systemFolderQuery: string | null;
  selectedFolderQuery: string | null;
  starredFilter: boolean;
  unreadFilter: boolean;
  importantFilter: boolean;
  noReplyFilter: boolean;
  searchOpen: boolean;
  blankCommittedSearch: boolean;
  providerSearchQuery: string;
  localFirstEnabled: boolean;
  remoteFolder: boolean;
  providerSearchActive: boolean;
  dataSource: string | undefined;
  selectedId: string | null;
  data: InboxThreadsResult | undefined;
  localInbox: ReturnType<typeof useMailLocalInbox>;
  providerData: InboxThreadsResult | undefined;
  selectedAccountEmail: string;
  session: ReturnType<typeof useSession>["session"];
  sessionStatus: ReturnType<typeof useSession>["status"];
  activeSplitId: InboxSplitId;
  reconnectableAccountEmail: string | undefined;
  usingLocalInbox: boolean;
}) {
  const [sampleClock, setSampleClock] = useState(() => Date.now());
  useEffect(() => {
    if (!sampleMode) return;
    const now = Date.now();
    const next = (inboxItems ?? []).flatMap((item) => {
      const at = item.reminderAt ? Date.parse(item.reminderAt) : NaN;
      return at > now ? [at] : [];
    });
    if (!next.length) return;
    const delay = Math.min(Math.min(...next) - now, 2_147_483_647);
    const timer = window.setTimeout(() => setSampleClock(Date.now()), delay);
    return () => window.clearTimeout(timer);
  }, [sampleMode, inboxItems, sampleClock]);

  const providerMergeAccountEmail =
    data?.source === "gmail" && data.connection.status === "connected"
      ? data.connection.accountEmail
      : null;
  const deferredQueryText = useDeferredValue(queryText);
  const mergeLocalSearch = useMailLocalSearch({
    accountDisconnected:
      data?.source === "gmail" && data.connection.status === "not_connected",
    accountEmail: selectedAccountEmail || providerMergeAccountEmail || null,
    ...(localInbox.data != null ? { currentResult: localInbox.data } : {}),
    mirrorAvailable: Boolean(
      localInbox.store &&
      localInbox.snapshot.status !== "opening" &&
      (localInbox.data?.items.length || localInbox.visibleListSettled),
    ),
    orgId: session?.orgId,
    query:
      providerSearchActive && searchOpen && deferredQueryText.trim()
        ? deferredQueryText
        : "",
    sampleMode,
    sessionStatus,
    splitId: activeSplitId,
    userId: session?.authUserId ?? session?.userId ?? session?.email,
  });
  const meAddresses = useMemo(
    () =>
      noReplyMeAddresses({
        selectedAccountEmail,
        dataSource,
        sampleMode,
      }),
    [selectedAccountEmail, dataSource, sampleMode],
  );
  const searching = searchOpen && Boolean(queryText.trim());
  const sortScopeQuery = normalizeSearchQueryForMatching(
    deferredQueryText.trim(),
  );
  const searchSortDates = useMemo(
    () => new Map<string, string>(),
    [
      sortScopeQuery,
      searching,
      selectedAccountEmail,
      reconnectableAccountEmail,
      session?.orgId,
      session?.authUserId,
      session?.userId,
      session?.email,
    ],
  );
  // Without the local store, the list the user was browsing is the only
  // cached mail to answer from while the provider query is in flight.
  const browseScope = JSON.stringify([
    selectedAccountEmail,
    (
      providerMergeAccountEmail ??
      (data === undefined ? selectedAccountEmail : null)
    )?.toLowerCase(),
    reconnectableAccountEmail,
    sessionStatus,
    session?.orgId,
    session?.authUserId,
    session?.userId,
    session?.email,
  ]);
  const shownUnreadIds = useMemo(
    () => new Set<string>(),
    [browseScope, folderId, activeSplitId, unreadFilter],
  );
  const browsedItems = useRef<{
    scope: string;
    items: InboxThreadItem[];
    staleItems?: InboxThreadItem[] | undefined;
  }>({ scope: browseScope, items: [] });
  if (browsedItems.current.scope !== browseScope) {
    browsedItems.current = {
      scope: browseScope,
      items: [],
      staleItems:
        inboxItems === browsedItems.current.items ? inboxItems : undefined,
    };
  }
  if (
    !providerSearchActive &&
    !sampleMode &&
    inboxItems &&
    inboxItems !== browsedItems.current.staleItems &&
    (!selectedAccountEmail ||
      !providerMergeAccountEmail ||
      selectedAccountEmail.toLowerCase() ===
        providerMergeAccountEmail.toLowerCase())
  ) {
    browsedItems.current.items = inboxItems;
    browsedItems.current.staleItems = undefined;
  }
  const browsed = browsedItems.current.items;
  const cachedListsHaveRows = useMemo(() => {
    for (const items of localInbox.snapshot.lists.values())
      if (items.length > 0) return true;
    return false;
  }, [localInbox.snapshot.lists]);
  const browsedIndex = useMemo(
    () =>
      searching && !sampleMode && (!localInbox.store || !cachedListsHaveRows)
        ? createMailSearchIndex(browsed)
        : null,
    [searching, localInbox.store, cachedListsHaveRows, sampleMode, browsed],
  );
  const cachedIndex = useMemo(
    () =>
      searching && localInbox.store && cachedListsHaveRows
        ? createCachedSearchIndex(localInbox.snapshot.lists)
        : null,
    [
      searching,
      localInbox.store,
      cachedListsHaveRows,
      localInbox.snapshot.lists,
    ],
  );
  const cachedPool = useMemo(
    () =>
      searching && localInbox.store
        ? cachedSearchPool(localInbox.snapshot.lists)
        : EMPTY_SEARCH_ITEMS,
    [searching, localInbox.store, localInbox.snapshot.lists],
  );
  const cachedBodies = localInbox.snapshot.bodies;
  const deferBodyMatches =
    providerSearchActive && localFirstEnabled && !remoteFolder;
  const deferredBodyMatches = useCachedBodyMatches({
    items: cachedPool,
    bodies: cachedBodies,
    query: searching && deferBodyMatches ? deferredQueryText : "",
    scope: browseScope,
  });
  const localOnlyBodyMatches = useMemo(
    () =>
      searching && !deferBodyMatches && usingLocalInbox && cachedBodies.size
        ? findCachedBodyMatches(cachedPool, cachedBodies, deferredQueryText)
        : EMPTY_SEARCH_ITEMS,
    [
      searching,
      deferBodyMatches,
      usingLocalInbox,
      cachedPool,
      cachedBodies,
      deferredQueryText,
    ],
  );
  const bodyMatches = deferBodyMatches
    ? deferredBodyMatches
    : localOnlyBodyMatches;
  const cachedMatches = useMemo(
    () =>
      cachedIndex
        ? searchCachedMail(cachedIndex, deferredQueryText, meAddresses)
        : browsedIndex
          ? searchCachedMail(browsedIndex, deferredQueryText, meAddresses)
          : EMPTY_SEARCH_ITEMS,
    [cachedIndex, browsedIndex, deferredQueryText, meAddresses],
  );
  const filteredItems = useMemo(() => {
    if (folderId === "knowledge-base") return [];
    // The blank committed-search state (`/search`) shows the empty search field
    // only: it must not fall back to cached/unfiltered inbox rows while the
    // query is still empty. Typing re-enables the normal search path.
    if (blankCommittedSearch && !deferredQueryText.trim()) return [];
    const items = inboxItems ?? [];
    const isVisibleForQuery =
      createLocalSearchVisibilityFilter(deferredQueryText);
    const visibleMergeLocalItems = deferredQueryText.trim()
      ? mergeLocalSearch.items.filter(isVisibleForQuery)
      : [];
    const localSearchItems = [
      ...new Map(
        [...cachedMatches, ...visibleMergeLocalItems, ...bodyMatches].map(
          (item) => [item.threadId, item],
        ),
      ).values(),
    ];
    const sampleFolderQuery = [systemFolderQuery, selectedFolderQuery]
      .filter(Boolean)
      .join(" ");
    const folderItems =
      sampleMode && folderId === "reminders"
        ? items.filter(
            (item) =>
              hasThreadReminder(item) &&
              Boolean(
                item.reminderAt && Date.parse(item.reminderAt) > sampleClock,
              ),
          )
        : sampleMode && sampleFolderQuery
          ? filterInboxItems(items, sampleFolderQuery, Date.now(), meAddresses)
          : sampleMode && !folderId
            ? items.filter(
                (item) =>
                  !item.labels.includes("SAMPLE_SNOOZED") ||
                  !item.reminderAt ||
                  Date.parse(item.reminderAt) <= sampleClock,
              )
            : items;
    const matched =
      providerSearchActive && localFirstEnabled && !remoteFolder
        ? resolveVisibleInboxSearchItems({
            fallbackItems: folderItems,
            hasLocalSearchResult: localSearchItems.length > 0,
            localSearchItems,
            providerResult: providerData,
            providerSearchQuery,
            queryText: deferredQueryText,
            sampleMode,
            retainedSortDates: searchSortDates,
            meAddresses,
          })
        : usingLocalInbox && searching
          ? [
              ...new Map(
                [
                  ...filterInboxItems(
                    folderItems,
                    deferredQueryText,
                    Date.now(),
                    meAddresses,
                  ).filter(isVisibleForQuery),
                  ...cachedMatches,
                  ...bodyMatches,
                ].map((item) => [item.threadId, item]),
              ).values(),
            ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
          : filterVisibleSearchItems(
              folderItems,
              deferredQueryText,
              providerSearchQuery,
              !sampleMode &&
                (!localFirstEnabled || remoteFolder || providerSearchActive) &&
                (dataSource === "gmail" || providerSearchActive),
              [...cachedMatches, ...visibleMergeLocalItems],
              searchSortDates,
              dataSource === "gmail",
              meAddresses,
            );
    // Provider rows predate queued local changes (a just-set reminder), so the
    // store's pending modifiers go over them like they do over cached rows.
    const matching =
      providerSearchActive && localInbox.store
        ? localInbox.store.overlayItems(matched)
        : matched;
    if (!starredFilter && !unreadFilter && !importantFilter && !noReplyFilter)
      return matching;
    return matching.filter(
      (item) =>
        (!starredFilter || item.isStarred) &&
        (!unreadFilter || item.isUnread || shownUnreadIds.has(item.threadId)) &&
        (!importantFilter ||
          item.labels.some((label) =>
            ["IMPORTANT", "SPLIT_IMPORTANT"].includes(label.toUpperCase()),
          )) &&
        // No reply is the row's own latest sender, not a label: the provider
        // only narrows the page, this decides the list.
        (!noReplyFilter || isLastMessageFromMe(item, meAddresses)),
    );
  }, [
    inboxItems,
    sampleClock,
    folderId,
    deferredQueryText,
    sampleMode,
    systemFolderQuery,
    selectedFolderQuery,
    starredFilter,
    unreadFilter,
    importantFilter,
    noReplyFilter,
    meAddresses,
    searching,
    blankCommittedSearch,
    providerSearchQuery,
    localFirstEnabled,
    remoteFolder,
    providerSearchActive,
    usingLocalInbox,
    localInbox.store,
    bodyMatches,
    cachedMatches,
    dataSource,
    mergeLocalSearch.items,
    providerData,
    searchSortDates,
    shownUnreadIds,
  ]);
  useEffect(() => {
    if (!unreadFilter || searchOpen) return;
    for (const item of filteredItems) shownUnreadIds.add(item.threadId);
  }, [filteredItems, unreadFilter, searchOpen, shownUnreadIds]);
  useEffect(() => {
    if (!providerSearchActive || remoteFolder) return;
    for (const item of filteredItems) {
      if (!searchSortDates.has(item.threadId))
        searchSortDates.set(item.threadId, item.date);
    }
  }, [
    filteredItems,
    localFirstEnabled,
    providerSearchActive,
    providerSearchQuery,
    deferredQueryText,
    remoteFolder,
    searchSortDates,
  ]);
  const selectedItem = useMemo(
    () =>
      selectedId
        ? (filteredItems.find(
            (item) => item.threadId === selectedId || item.id === selectedId,
          ) ?? null)
        : null,
    [filteredItems, selectedId],
  );
  return { filteredItems, selectedItem, indexedSearchMatches: cachedMatches };
}
