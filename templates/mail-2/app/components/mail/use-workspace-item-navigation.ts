import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { getNextInboxSelectionIndex } from "./inbox-keyboard";
import type { InboxThreadItem } from "./types";

export function useWorkspaceItemNavigation({
  searchOpen,
  queryText,
  recordSearch,
  updateParams,
  filteredItems,
  selectedId,
  threadId,
  focusInboxItem,
  setListKeyboardFocused,
  viewKey,
  leaveThread,
  onOpenThread,
}: {
  searchOpen: boolean;
  queryText: string;
  recordSearch: (query: string) => Promise<void>;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
    searchQuery?: string,
    flushSync?: boolean,
  ) => void;
  filteredItems: InboxThreadItem[];
  selectedId: string | null;
  threadId: string | null;
  focusInboxItem: (
    id: string,
    options?: { keyboardNavigation?: boolean },
  ) => void;
  setListKeyboardFocused: (focused: boolean) => void;
  viewKey: string;
  /**
   * Set while a reply or forward composer is open. That composer belongs to
   * the conversation it was opened in, so moving to another conversation hands
   * the move to this guard, which saves and closes the composer and then calls
   * `navigate` with the params that close it.
   */
  leaveThread?:
    | ((navigate: (closeComposer: Record<string, null>) => void) => void)
    | undefined;
  onOpenThread?: ((threadId: string) => void) | undefined;
}) {
  const [keyboardSelection, setKeyboardSelection] = useState<{
    viewKey: string;
    threadId: string;
  } | null>(null);
  const [keyboardPending, setKeyboardPending] = useState(false);
  const keyboardIndex = useRef<{
    viewKey: string;
    threadId: string;
    index: number;
    routeId: string | null;
    items: InboxThreadItem[];
  } | null>(null);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const routeWrites = useRef(new Set<string>());
  const cancelSelectionSync = useCallback(() => {
    if (syncTimer.current !== null) clearTimeout(syncTimer.current);
    syncTimer.current = null;
  }, []);
  const routeId = threadId ?? selectedId;
  useLayoutEffect(() => {
    const cursor = keyboardIndex.current;
    if (routeId !== null && routeWrites.current.delete(routeId)) {
      if (cursor?.viewKey === viewKey) cursor.routeId = routeId;
      return;
    }
    routeWrites.current.clear();
    if (cursor?.viewKey !== viewKey || cursor.threadId !== routeId) {
      keyboardIndex.current = null;
    }
    // A route selection the keyboard did not start (a click, a search open)
    // owns the highlight; drop the pending keyboard cursor so it cannot win.
    setKeyboardSelection((current) =>
      current && current.threadId !== routeId ? null : current,
    );
    setKeyboardPending(false);
    cancelSelectionSync();
  }, [cancelSelectionSync, routeId, threadId, viewKey]);
  useEffect(() => cancelSelectionSync, [cancelSelectionSync]);
  const openItem = useCallback(
    (item: InboxThreadItem, replace = false) => {
      if (searchOpen && queryText.trim()) {
        void recordSearch(queryText).catch((error) =>
          console.error("Failed to save search history", error),
        );
      }
      cancelSelectionSync();
      keyboardIndex.current = null;
      onOpenThread?.(item.threadId);
      const updates = {
        destination: "mail",
        selected: item.threadId,
        thread: item.threadId,
      };
      if (leaveThread && threadId && item.threadId !== threadId) {
        leaveThread((closeComposer) =>
          updateParams(
            { ...updates, ...closeComposer },
            replace,
            undefined,
            true,
          ),
        );
        return;
      }
      updateParams(updates, replace);
    },
    [
      cancelSelectionSync,
      updateParams,
      searchOpen,
      queryText,
      recordSearch,
      leaveThread,
      onOpenThread,
      threadId,
    ],
  );

  const moveSelection = useCallback(
    (direction: 1 | -1, initialHighlight = false, startId?: string) => {
      const cursor = keyboardIndex.current;
      const currentId =
        startId ??
        (cursor?.viewKey === viewKey && cursor.routeId === routeId
          ? cursor.threadId
          : routeId);
      let currentIndex =
        keyboardIndex.current?.viewKey === viewKey &&
        keyboardIndex.current.threadId === currentId &&
        keyboardIndex.current.items === filteredItems
          ? keyboardIndex.current.index
          : filteredItems.findIndex(
              (item) => item.threadId === currentId || item.id === currentId,
            );
      if (currentIndex < 0 && initialHighlight) currentIndex = 0;
      const nextIndex = getNextInboxSelectionIndex(
        filteredItems.length,
        currentIndex,
        direction,
      );
      if (nextIndex === null) return;
      const item = filteredItems[nextIndex];
      if (item === undefined) return;
      keyboardIndex.current = {
        viewKey,
        threadId: item.threadId,
        index: nextIndex,
        routeId,
        items: filteredItems,
      };
      const updates = {
        selected: item.threadId,
        thread: threadId ? item.threadId : null,
      };
      if (leaveThread && threadId && item.threadId !== threadId) {
        leaveThread((closeComposer) => {
          setKeyboardSelection({ viewKey, threadId: item.threadId });
          setListKeyboardFocused(true);
          updateParams({ ...updates, ...closeComposer }, true);
          focusInboxItem(item.threadId);
        });
        return;
      }
      if (threadId) {
        routeWrites.current.add(item.threadId);
        updateParams(updates, true);
        return;
      }
      // Move the visible highlight with the key, not with the debounced route
      // write: the reference highlights the next row on the first J press
      // (thread-list-folder-and-search-bar _moveDownHandler.highlightThread).
      setKeyboardSelection({ viewKey, threadId: item.threadId });
      setKeyboardPending(true);
      focusInboxItem(item.threadId, { keyboardNavigation: true });
      cancelSelectionSync();
      syncTimer.current = setTimeout(() => {
        syncTimer.current = null;
        setKeyboardPending(false);
        setListKeyboardFocused(true);
        routeWrites.current.add(item.threadId);
        updateParams({ selected: item.threadId }, true);
      }, 200);
    },
    [
      cancelSelectionSync,
      filteredItems,
      focusInboxItem,
      leaveThread,
      routeId,
      setListKeyboardFocused,
      threadId,
      updateParams,
      viewKey,
    ],
  );

  const highlightItem = useCallback(
    (id: string) => {
      cancelSelectionSync();
      keyboardIndex.current = null;
      setKeyboardSelection({ viewKey, threadId: id });
    },
    [cancelSelectionSync, viewKey],
  );

  const getKeyboardHighlightedThreadId = useCallback(
    () =>
      !threadId && keyboardIndex.current?.viewKey === viewKey
        ? keyboardIndex.current.threadId
        : null,
    [threadId, viewKey],
  );

  return {
    openItem,
    moveSelection,
    highlightItem,
    getKeyboardHighlightedThreadId,
    keyboardHighlightedThreadId:
      !threadId && keyboardPending && keyboardSelection?.viewKey === viewKey
        ? keyboardSelection.threadId
        : null,
  };
}
