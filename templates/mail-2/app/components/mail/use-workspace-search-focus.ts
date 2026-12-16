import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type RefObject,
} from "react";

import { normalizeSearchQueryForMatching } from "./search-state";
import type { InboxThreadItem } from "./types";

export type SearchResultsFocusDecision = "defer" | "focus-row" | "keep-field";

export function resolveSearchResultsFocus({
  targetQuery,
  committedQuery,
  providerSearchActive,
  providerSearchSettled,
  localDataReady,
  hasRow,
  hasIndexedMatch = false,
}: {
  targetQuery: string;
  committedQuery: string;
  providerSearchActive: boolean;
  providerSearchSettled: boolean;
  localDataReady: boolean;
  hasRow: boolean;
  hasIndexedMatch?: boolean;
}): SearchResultsFocusDecision {
  if (targetQuery !== committedQuery) return "defer";
  if (providerSearchActive && !providerSearchSettled && !hasIndexedMatch)
    return "defer";
  if (hasRow) return "focus-row";
  return !providerSearchActive && !localDataReady ? "defer" : "keep-field";
}

export function useWorkspaceSearchFocus({
  inboxRowRefs,
  searchInputRef,
  searchOpen = false,
  listPage = "inbox",
  threadId,
  queryText,
  providerSearchActive,
  providerSearchQuery,
  inboxFetching,
  resultsAvailable = true,
  indexedSearchMatches,
  filteredItems,
  setListKeyboardFocused,
}: {
  inboxRowRefs: RefObject<ReadonlyMap<string, HTMLElement>>;
  searchInputRef: RefObject<HTMLTextAreaElement | null>;
  searchOpen?: boolean;
  listPage?: "inbox" | "blank-search" | "search-results";
  threadId?: string | null | undefined;
  queryText: string;
  providerSearchActive: boolean;
  providerSearchQuery: string;
  inboxFetching: boolean;
  resultsAvailable?: boolean;
  indexedSearchMatches?: readonly InboxThreadItem[];
  filteredItems: InboxThreadItem[];
  setListKeyboardFocused: (focused: boolean) => void;
}) {
  useLayoutEffect(() => {
    if (searchOpen && !threadId) searchInputRef.current?.focus();
  }, [searchInputRef, searchOpen, threadId]);

  const focusRafRef = useRef<number | null>(null);
  const cancelPendingFocus = useCallback(() => {
    if (focusRafRef.current !== null) {
      window.cancelAnimationFrame(focusRafRef.current);
      focusRafRef.current = null;
    }
  }, []);
  useEffect(() => cancelPendingFocus, [cancelPendingFocus]);
  // The row may not be mounted on the first frame after Enter; keep trying so
  // focus leaves the query box and j/k act on results instead of typing.
  const focusInboxItem = useCallback(
    (id: string, options?: { keyboardNavigation?: boolean }) => {
      cancelPendingFocus();
      let attempts = 0;
      const tryFocus = () => {
        focusRafRef.current = null;
        const row = inboxRowRefs.current.get(id);
        if (row?.isConnected) {
          if (options?.keyboardNavigation)
            row.setAttribute("data-mail-keyboard-navigation", "true");
          row.focus();
          if (options?.keyboardNavigation)
            row.removeAttribute("data-mail-keyboard-navigation");
          return;
        }
        if (++attempts < 30) {
          focusRafRef.current = window.requestAnimationFrame(tryFocus);
        }
      };
      tryFocus();
    },
    [cancelPendingFocus, inboxRowRefs],
  );
  const pendingSearchFocus = useRef<string | null>(
    searchOpen && !threadId && queryText.trim() ? queryText.trim() : null,
  );
  const previousListPage = useRef(listPage);
  useLayoutEffect(() => {
    if (previousListPage.current === listPage) return;
    previousListPage.current = listPage;
    cancelPendingFocus();
    pendingSearchFocus.current =
      searchOpen && !threadId && queryText.trim() ? queryText.trim() : null;
    if (searchOpen) {
      if (!threadId) searchInputRef.current?.focus();
      return;
    }
    setListKeyboardFocused(false);
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.closest(".mail-row-shell"))
      active.blur();
  }, [
    cancelPendingFocus,
    listPage,
    queryText,
    searchInputRef,
    searchOpen,
    setListKeyboardFocused,
    threadId,
  ]);
  const deferSearchFocus = useCallback(
    (query: string) => {
      pendingSearchFocus.current = query;
      searchInputRef.current?.blur();
    },
    [searchInputRef],
  );
  // Enter on a row that exists now still has to survive the provider results
  // replacing the list, so the request stays pending until the results settle.
  const holdSearchFocus = useCallback((query: string) => {
    pendingSearchFocus.current = query;
  }, []);
  const cancelSearchFocus = useCallback(() => {
    pendingSearchFocus.current = null;
    cancelPendingFocus();
  }, [cancelPendingFocus]);
  useEffect(() => {
    const pending = pendingSearchFocus.current;
    if (!pending) return;
    const active = document.activeElement;
    const onRow = Array.from(inboxRowRefs.current.values()).some(
      (row) => row === active && row.isConnected,
    );
    if (
      pending !== queryText.trim() ||
      (active !== searchInputRef.current && active !== document.body && !onRow)
    ) {
      pendingSearchFocus.current = null;
      return;
    }
    const item = filteredItems[0];
    const providerSettled =
      !providerSearchActive ||
      (providerSearchQuery === normalizeSearchQueryForMatching(pending) &&
        !inboxFetching);
    const settled = resultsAvailable && providerSettled;
    const hasIndexedMatch =
      item !== undefined &&
      indexedSearchMatches?.some((match) => match.threadId === item.threadId);
    if (!settled && !hasIndexedMatch) return;
    // Enter blurs the field while the provider resolves. An empty result
    // has no row to take focus. Keep listening for a late local match.
    if (
      settled &&
      !item &&
      active === document.body &&
      searchOpen &&
      !threadId
    ) {
      searchInputRef.current?.focus();
    }
    if (settled && (onRow || item)) pendingSearchFocus.current = null;
    if (!onRow && item) {
      setListKeyboardFocused(true);
      focusInboxItem(item.threadId);
    }
  }, [
    filteredItems,
    focusInboxItem,
    inboxFetching,
    indexedSearchMatches,
    resultsAvailable,
    searchInputRef,
    searchOpen,
    threadId,
    providerSearchActive,
    providerSearchQuery,
    queryText,
  ]);

  return {
    focusInboxItem,
    pendingSearchFocus,
    deferSearchFocus,
    holdSearchFocus,
    cancelSearchFocus,
  };
}
