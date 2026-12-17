import { useEffect, useRef, useSyncExternalStore } from "react";

import type { InboxThreadItem } from "./types";
import {
  getActiveModalHistoryEntryCount,
  isModalHistoryEntryCurrent,
  subscribeModalHistoryActivity,
} from "./use-modal-history-entry";

// When the highlighted row leaves the list, the cursor moves to the row that
// took its place (the next one, or the last one above when it was at the end).
export function neighborAfterRemoval(
  previousIds: readonly string[],
  removedIndex: number,
  remaining: ReadonlySet<string>,
  direction: 1 | -1 = 1,
) {
  const after = previousIds
    .slice(removedIndex + 1)
    .find((id) => remaining.has(id));
  const before = previousIds
    .slice(0, removedIndex)
    .reverse()
    .find((id) => remaining.has(id));
  return (direction === 1 ? (after ?? before) : (before ?? after)) ?? null;
}

export function unseededCursorThreadId(state: {
  destination: "mail" | "calendar";
  composeOpen: boolean;
  threadId: string | null;
  selectedId: string | null;
  searchOpen: boolean;
  searchCommitted?: boolean;
  draftsFolderOpen: boolean;
  hasData: boolean;
  firstThreadId: string | null;
}): string | null {
  if (
    state.destination !== "mail" ||
    state.composeOpen ||
    state.threadId ||
    state.selectedId ||
    (state.searchOpen && !state.searchCommitted) ||
    state.draftsFolderOpen ||
    !state.hasData
  )
    return null;
  return state.firstThreadId;
}

// The cursor the list is showing: the route's explicit selection, the row the
// reconciliation draws while the URL catches up, or the unseeded first row.
// Keyboard navigation must start from it, or the first move re-selects the row
// already on screen instead of advancing past it.
export function resolveInboxNavigationCursor(state: {
  selectedId: string | null;
  initialCursorId: string | null;
  unseededCursorId: string | null;
}): string | null {
  return (
    state.selectedId ?? state.initialCursorId ?? state.unseededCursorId ?? null
  );
}

export function useWorkspaceRouteReconciliation({
  accountEmail = "",
  isNavigating = false,
  pendingLeadingRow = false,
  searchParams,
  data,
  updateParams,
  sampleMode,
  folderId,
  initialSyncComplete,
  splitId,
  destination,
  composeOpen,
  threadId,
  selectedId,
  filteredItems,
  searchOpen,
  searchCommitted = false,
  searchResultsPending = false,
  firstResultIndexed = false,
  listPending = false,
  searchQuery = "",
  draftsFolderOpen,
  removalDirection,
}: {
  accountEmail?: string;
  isNavigating?: boolean;
  pendingLeadingRow?: boolean;
  searchParams: URLSearchParams;
  data:
    | { activeSplitId: string; splits?: readonly { id: string }[] }
    | null
    | undefined;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
  ) => void;
  sampleMode: boolean;
  folderId: string | null;
  initialSyncComplete: boolean;
  splitId: string;
  destination: "mail" | "calendar";
  composeOpen: boolean;
  threadId: string | null;
  selectedId: string | null;
  filteredItems: InboxThreadItem[];
  searchOpen: boolean;
  searchCommitted?: boolean;
  searchResultsPending?: boolean;
  firstResultIndexed?: boolean;
  listPending?: boolean;
  searchQuery?: string;
  draftsFolderOpen: boolean;
  // Which neighbor takes the cursor when the highlighted row leaves; the
  // bracket shortcuts set -1 for one removal.
  removalDirection?: { current: 1 | -1 };
}) {
  const cursorSeededFor = useRef<{ viewKey: string; threadId: string } | null>(
    null,
  );
  const previousRows = useRef<{ viewKey: string; ids: string[] } | null>(null);
  const activeModalEntryCount = useSyncExternalStore(
    subscribeModalHistoryActivity,
    getActiveModalHistoryEntryCount,
    () => 0,
  );
  const customViewId = searchParams.get("cv");
  const view = customViewId
    ? `custom\0${customViewId}`
    : searchCommitted
      ? `search\0${searchQuery}`
      : `${splitId}\0${folderId ?? ""}`;
  const viewKey = `${accountEmail}\0${view}`;
  useEffect(() => {
    cursorSeededFor.current = null;
  }, [viewKey]);
  // The old view stays mounted during route loading; its URL writes would
  // cancel the user's pending destination.
  useEffect(() => {
    if (isNavigating || isModalHistoryEntryCurrent()) return;
    if (
      customViewId !== null ||
      searchParams.has("split") ||
      searchParams.has("filters") ||
      folderId ||
      !data?.activeSplitId
    )
      return;
    updateParams({ split: data.activeSplitId });
  }, [
    activeModalEntryCount,
    customViewId,
    data?.activeSplitId,
    folderId,
    isNavigating,
    searchParams,
    updateParams,
  ]);
  useEffect(() => {
    if (
      isNavigating ||
      isModalHistoryEntryCurrent() ||
      customViewId !== null ||
      sampleMode ||
      folderId ||
      !initialSyncComplete ||
      !data?.activeSplitId ||
      splitId === "inbox" ||
      data.splits?.some((split) => split.id === splitId) ||
      data.activeSplitId === splitId
    )
      return;
    updateParams({ split: data.activeSplitId, selected: null, thread: null });
  }, [
    activeModalEntryCount,
    customViewId,
    data?.activeSplitId,
    folderId,
    initialSyncComplete,
    isNavigating,
    sampleMode,
    splitId,
    updateParams,
  ]);

  useEffect(() => {
    if (
      isNavigating ||
      destination !== "mail" ||
      composeOpen ||
      threadId ||
      !data ||
      searchResultsPending ||
      listPending ||
      !selectedId
    ) {
      return;
    }
    if (
      !filteredItems.some(
        (item) => item.threadId === selectedId || item.id === selectedId,
      )
    ) {
      const previous = previousRows.current;
      const removedIndex =
        previous && previous.viewKey === viewKey && !searchOpen
          ? previous.ids.indexOf(selectedId)
          : -1;
      const direction = removalDirection?.current ?? 1;
      if (removalDirection) removalDirection.current = 1;
      const selected =
        removedIndex < 0 || !previous
          ? null
          : neighborAfterRemoval(
              previous.ids,
              removedIndex,
              new Set(filteredItems.map((item) => item.threadId)),
              direction,
            );
      if (!selected && cursorSeededFor.current?.threadId === selectedId)
        cursorSeededFor.current = null;
      updateParams({ selected }, true);
    }
  }, [
    composeOpen,
    data,
    destination,
    filteredItems,
    isNavigating,
    removalDirection,
    searchOpen,
    searchResultsPending,
    listPending,
    selectedId,
    threadId,
    updateParams,
    viewKey,
  ]);
  // Keep the last list that still contained the cursor: when several rows
  // leave before the URL catches up, the neighbor is found from that list.
  useEffect(() => {
    const previous = previousRows.current;
    if (
      selectedId &&
      previous?.viewKey === viewKey &&
      previous.ids.includes(selectedId) &&
      !filteredItems.some(
        (item) => item.threadId === selectedId || item.id === selectedId,
      )
    ) {
      return;
    }
    previousRows.current = {
      viewKey,
      ids: filteredItems.map((item) => item.threadId),
    };
  }, [filteredItems, selectedId, viewKey]);

  const canPreviewSearchResult =
    searchOpen && searchCommitted && searchResultsPending && firstResultIndexed;
  const firstThreadId = unseededCursorThreadId({
    destination,
    composeOpen,
    threadId,
    selectedId,
    searchOpen,
    searchCommitted,
    draftsFolderOpen,
    hasData:
      !pendingLeadingRow &&
      ((Boolean(data) && !searchResultsPending) || canPreviewSearchResult),
    firstThreadId: filteredItems[0]?.threadId ?? null,
  });
  useEffect(() => {
    if (
      isNavigating ||
      isModalHistoryEntryCurrent() ||
      searchResultsPending ||
      !firstThreadId ||
      (cursorSeededFor.current?.viewKey === viewKey &&
        cursorSeededFor.current.threadId === firstThreadId)
    ) {
      return;
    }
    cursorSeededFor.current = { viewKey, threadId: firstThreadId };
    updateParams({ selected: firstThreadId }, true);
  }, [
    activeModalEntryCount,
    composeOpen,
    viewKey,
    data,
    destination,
    draftsFolderOpen,
    firstThreadId,
    isNavigating,
    searchCommitted,
    searchOpen,
    searchResultsPending,
    selectedId,
    threadId,
    updateParams,
  ]);
  // Show the cursor on the same paint as its row while the URL catches up.
  // An indexed result can take a visual cursor before the provider settles.
  return isNavigating ||
    (listPending && !canPreviewSearchResult) ||
    !firstThreadId
    ? null
    : filteredItems[0];
}
