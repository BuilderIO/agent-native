import { useCallback, useEffect, useRef, useState } from "react";

const savedSearchResultsScroll = new Map<string, number>();
let searchScrollGeneration = 0;

export function clearSavedSearchResultsScroll() {
  searchScrollGeneration += 1;
  savedSearchResultsScroll.clear();
}

export function currentSearchScrollGeneration() {
  return searchScrollGeneration;
}

export function savedSearchResultsScrollTop(query: string) {
  return savedSearchResultsScroll.get(query);
}

export function rememberSearchResultsScroll(
  query: string,
  scrollTop: number,
  generation: number,
) {
  if (generation !== searchScrollGeneration) return;
  savedSearchResultsScroll.delete(query);
  if (scrollTop > 0) savedSearchResultsScroll.set(query, scrollTop);
  while (savedSearchResultsScroll.size > 20) {
    const oldestQuery = savedSearchResultsScroll.keys().next().value;
    if (!oldestQuery) break;
    savedSearchResultsScroll.delete(oldestQuery);
  }
}

export function useCalendarSearchInput(
  routeQuery: string,
  updateRoute: (query: string, replace?: boolean) => void,
  routePath: string,
) {
  const [inputText, setInputText] = useState(routeQuery);
  const [awaitingClear, setAwaitingClear] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const focusNavigation = useRef<{ path: string; query: string } | null>(null);
  const sentQuery = useRef<string | null>(null);
  const sentQueries = useRef<string[]>([]);
  const updateRouteRef = useRef(updateRoute);
  updateRouteRef.current = updateRoute;

  useEffect(() => {
    const pending = focusNavigation.current;
    focusNavigation.current = null;
    if (
      pending &&
      pending.path !== "/search" &&
      routePath === "/search" &&
      pending.query === routeQuery &&
      timer.current !== undefined
    )
      return;
    if (
      routePath === "/search" &&
      sentQuery.current === routeQuery &&
      timer.current !== undefined
    )
      return;
    if (
      routePath === "/search" &&
      sentQuery.current !== routeQuery &&
      sentQueries.current.includes(routeQuery)
    )
      return;
    sentQueries.current = [];
    sentQuery.current = null;
    clearTimeout(timer.current);
    timer.current = undefined;
    setAwaitingClear(false);
    setInputText(routeQuery);
  }, [routePath, routeQuery]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const sendQuery = useCallback((value: string) => {
    sentQuery.current = value;
    sentQueries.current = [
      ...sentQueries.current.filter((query) => query !== value),
      value,
    ].slice(-20);
    updateRouteRef.current(value);
  }, []);

  const clearDraft = useCallback(() => {
    clearSavedSearchResultsScroll();
    clearTimeout(timer.current);
    timer.current = undefined;
    setInputText("");
    setAwaitingClear(true);
  }, []);

  const resetInput = useCallback(() => {
    clearDraft();
    sentQueries.current = [];
    sentQuery.current = null;
  }, [clearDraft]);

  const clearInput = useCallback(() => {
    clearDraft();
    sendQuery("");
  }, [clearDraft, sendQuery]);

  const changeInput = useCallback(
    (value: string, commit = false) => {
      if (!value) {
        clearInput();
        return;
      }
      clearTimeout(timer.current);
      if (commit) {
        timer.current = undefined;
        setInputText(value);
        sendQuery(value);
        return;
      }
      setInputText(value);
      timer.current = setTimeout(() => {
        timer.current = undefined;
        sendQuery(value);
      }, 250);
    },
    [clearInput, sendQuery],
  );

  const enterSearch = useCallback(
    (query: string) => {
      if (routePath !== "/search") {
        if (focusNavigation.current) return;
        focusNavigation.current = { path: routePath, query };
      }
      sentQueries.current = [];
      updateRouteRef.current(query, routePath === "/search");
    },
    [routePath],
  );

  return {
    inputText,
    queryForResults: awaitingClear ? "" : routeQuery,
    changeInput,
    clearInput,
    resetInput,
    enterSearch,
  };
}
