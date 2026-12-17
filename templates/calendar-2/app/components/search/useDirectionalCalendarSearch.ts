import type { CalendarEvent } from "@shared/types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { callInteractiveAction as callAction } from "@/lib/calendar-action-hooks";

import { readLocalCalendarSearchEvents } from "./calendar-search-local-events";
import {
  readCachedSearchResults,
  rememberCachedSearchResults,
} from "./calendar-search-result-cache";

type Cursor = { calendarId: string; pageToken: string };
type Page = {
  events: CalendarEvent[];
  cursors: Cursor[];
  incomplete: boolean;
  limitReached: boolean;
};
type State = {
  account: string | null;
  query: string;
  events: CalendarEvent[];
  cursors: Cursor[];
  loading: boolean;
  loadingMore: boolean;
  error: boolean;
  incomplete: boolean;
  limitReached: boolean;
};

function emptyState(query: string, account: string | null): State {
  return {
    account,
    query,
    events: [],
    cursors: [],
    loading: Boolean(query),
    loadingMore: false,
    error: false,
    incomplete: false,
    limitReached: false,
  };
}

export function searchStreamBounds(now: Date) {
  const anchor = new Date(now);
  anchor.setDate(anchor.getDate() - 28);
  anchor.setDate(anchor.getDate() - anchor.getDay());
  anchor.setHours(0, 0, 0, 0);
  const until = new Date(anchor);
  const year = until.getFullYear() + 3;
  const month = until.getMonth();
  const lastDay = new Date(year, month + 1, 0).getDate();
  until.setFullYear(year, month, Math.min(until.getDate(), lastDay));
  until.setHours(23, 59, 59, 999);
  return { anchor: anchor.toISOString(), until: until.toISOString() };
}

function readablePage(value: unknown): value is Page {
  if (!value || typeof value !== "object") return false;
  const page = value as Partial<Page>;
  return (
    Array.isArray(page.events) &&
    page.events.every(
      (event) =>
        event &&
        typeof event.id === "string" &&
        event.id.trim() &&
        typeof event.startAt === "string" &&
        Number.isFinite(Date.parse(event.startAt)) &&
        typeof event.endAt === "string" &&
        Number.isFinite(Date.parse(event.endAt)),
    ) &&
    Array.isArray(page.cursors) &&
    page.cursors.every(
      (cursor) =>
        cursor &&
        typeof cursor.calendarId === "string" &&
        cursor.calendarId.length > 0 &&
        typeof cursor.pageToken === "string" &&
        cursor.pageToken.length > 0,
    ) &&
    typeof page.incomplete === "boolean" &&
    typeof page.limitReached === "boolean"
  );
}

function mergeEvents(existing: CalendarEvent[], incoming: CalendarEvent[]) {
  const seen = new Set<string>();
  return [...existing, ...incoming]
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))
    .filter((event) => {
      const key =
        event.providerEventId && event.calendarId
          ? `${event.calendarId}:${event.providerEventId}`
          : (event.providerEventId ?? event.id);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function readSeedSearchResults(query: string, account: string | null) {
  const cached = readCachedSearchResults(query, account);
  const local = readLocalCalendarSearchEvents(account, query);
  return local.length > 0 ? mergeEvents(cached, local) : cached;
}

/**
 * The search request is started from the input's commit handler instead of the
 * effect that runs after the calendar shell commits its render. The shell is
 * large enough that the commit can take well over a second on a busy mount, and
 * an effect waits for that whole render before it can call the action. Starting
 * the same request here means the network round trip overlaps the render, and
 * the hook consumes the already-started pages as soon as it mounts.
 */
const PREFETCH_TTL_MS = 30_000;
const PREFETCH_MAX_QUERIES = 5;

type PrefetchedSearch = {
  query: string;
  account: string | null;
  at: number;
  pages: Map<string, Promise<Page>>;
};

const prefetchedSearches: PrefetchedSearch[] = [];

function prefetchKey(direction: "forward" | "reverse", cursors?: Cursor[]) {
  return `${direction}:${cursors ? JSON.stringify(cursors) : ""}`;
}

function readPrefetchedPage(
  query: string,
  account: string | null,
  direction: "forward" | "reverse",
  cursors?: Cursor[],
): Promise<Page> | undefined {
  const key = prefetchKey(direction, cursors);
  for (const entry of prefetchedSearches) {
    if (entry.query !== query || entry.account !== account) continue;
    if (Date.now() - entry.at > PREFETCH_TTL_MS) continue;
    const page = entry.pages.get(key);
    if (page) {
      // Consume once so a retry after a failed prefetch starts a fresh request.
      entry.pages.delete(key);
      return page;
    }
  }
  return undefined;
}

export function prefetchDirectionalCalendarSearch(
  query: string,
  account: string | null = null,
) {
  if (!query.trim()) return;
  if (
    prefetchedSearches.some(
      (entry) => entry.query === query && entry.account === account,
    )
  )
    return;
  const bounds = searchStreamBounds(new Date());
  const entry: PrefetchedSearch = {
    query,
    account,
    at: Date.now(),
    pages: new Map(),
  };
  for (const direction of ["forward", "reverse"] as const) {
    const page = callAction(
      "search-events-stream",
      { query: query.slice(0, 500), direction, ...bounds },
      { method: "POST" },
    ).then((result) => {
      if (!readablePage(result)) throw new Error("Unreadable search response");
      return result;
    });
    entry.pages.set(prefetchKey(direction), page);
    void page.catch(() => {});
  }
  prefetchedSearches.unshift(entry);
  while (prefetchedSearches.length > PREFETCH_MAX_QUERIES)
    prefetchedSearches.pop();
}

export function clearPrefetchedCalendarSearch() {
  prefetchedSearches.length = 0;
}

export function useDirectionalCalendarSearch(
  searchText: string,
  refreshKey = 0,
  account: string | null = null,
) {
  const previous = useRef("");
  const activeQuery = searchText.trim()
    ? searchText
    : searchText
      ? previous.current
      : "";
  if (searchText.trim() || !searchText) previous.current = searchText;
  const [state, setState] = useState<State>(() => {
    const cached = readSeedSearchResults(activeQuery, account);
    return cached.length
      ? { ...emptyState(activeQuery, account), events: cached, loading: false }
      : emptyState(activeQuery, account);
  });
  const [attempt, setAttempt] = useState(0);
  const loadMoreRef = useRef<() => void>(() => {});
  useEffect(() => {
    const controller = new AbortController();
    const query = activeQuery;
    // Only a same-query re-run (retry) needs the stored error cleared here; a
    // changed query is derived from `state` at render, so returning the same
    // reference lets React bail out instead of committing a reset render before
    // any page arrives.
    setState((current) =>
      current.account !== account || current.query !== query || !current.error
        ? current
        : emptyState(query, account),
    );
    loadMoreRef.current = () => {};
    if (!query) return () => controller.abort();
    const bounds = searchStreamBounds(new Date());
    let forwardCursors: Cursor[] = [];
    let forwardBusy = true;
    let forwardDone = false;
    let reverseDone = false;
    let forwardFailed = false;
    let forwardEvents: CalendarEvent[] = readLocalCalendarSearchEvents(
      account,
      query,
    );
    let reverseEvents: CalendarEvent[] = [];
    let hasAny = forwardEvents.length > 0;
    const readPage = async (
      direction: "forward" | "reverse",
      cursors?: Cursor[],
    ) => {
      const prefetched = readPrefetchedPage(query, account, direction, cursors);
      if (prefetched) return prefetched;
      const result: unknown = await callAction(
        "search-events-stream",
        {
          query: query.slice(0, 500),
          direction,
          ...bounds,
          ...(cursors ? { cursors } : {}),
        },
        { method: "POST", signal: controller.signal },
      );
      if (!readablePage(result)) throw new Error("Unreadable search response");
      return result;
    };
    const accept = (
      page: Page,
      direction: "forward" | "reverse",
      initial: boolean,
    ) => {
      if (controller.signal.aborted) return;
      hasAny ||= page.events.length > 0;
      if (initial && direction === "forward") forwardDone = true;
      if (direction === "reverse" && !page.cursors.length) reverseDone = true;
      if (direction === "forward") forwardCursors = page.cursors;
      if (direction === "forward")
        forwardEvents = mergeEvents(forwardEvents, page.events);
      else reverseEvents = mergeEvents(reverseEvents, page.events);
      const merged = mergeEvents(reverseEvents, forwardEvents);
      rememberCachedSearchResults(query, merged, account);
      // An empty reverse page that ends the stream adds no rows when results
      // are already on screen, so skipping it avoids a second full render. With
      // nothing found yet it still carries the done signal that clears
      // "Searching"; skipping it there left an empty query spinning for ever.
      if (
        direction === "reverse" &&
        hasAny &&
        page.events.length === 0 &&
        page.cursors.length === 0 &&
        !page.incomplete &&
        !page.limitReached
      )
        return;
      setState((current) => {
        const sameQuery =
          current.account === account && current.query === query;
        const base = sameQuery ? current : emptyState(query, account);
        return {
          ...base,
          events: merged,
          cursors: direction === "forward" ? page.cursors : base.cursors,
          loading:
            !base.error &&
            merged.length === 0 &&
            (searchLoadingAfterPage({
              initial,
              direction,
              eventCount: page.events.length,
              forwardDone,
              hasAny,
              reverseDone,
            }) ||
              (!hasAny && !reverseDone)),
          loadingMore: direction === "forward" ? false : base.loadingMore,
          incomplete: base.incomplete || page.incomplete,
          limitReached: base.limitReached || page.limitReached,
        };
      });
    };
    const fail = (direction: "forward" | "reverse") => {
      if (controller.signal.aborted) return;
      if (direction === "forward") {
        forwardFailed = true;
        forwardCursors = [];
      }
      setState((current) =>
        current.query === query
          ? {
              ...current,
              cursors: direction === "forward" ? [] : current.cursors,
              loading: false,
              loadingMore: false,
              error: true,
            }
          : current,
      );
    };
    loadMoreRef.current = () => {
      if (
        controller.signal.aborted ||
        forwardBusy ||
        forwardFailed ||
        !forwardCursors.length
      )
        return;
      forwardBusy = true;
      setState((current) =>
        current.query === query ? { ...current, loadingMore: true } : current,
      );
      void readPage("forward", forwardCursors)
        .then((page) => {
          if (
            page.cursors.length &&
            JSON.stringify(page.cursors) === JSON.stringify(forwardCursors)
          )
            throw new Error("Repeated search continuation");
          forwardBusy = false;
          accept(page, "forward", false);
        })
        .catch(() => {
          forwardBusy = false;
          fail("forward");
        });
    };
    void readPage("forward")
      .then((page) => {
        forwardBusy = false;
        accept(page, "forward", true);
      })
      .catch(() => {
        forwardBusy = false;
        fail("forward");
      });
    void (async () => {
      let cursors: Cursor[] | undefined;
      let initial = true;
      const seen = new Set<string>();
      do {
        const page = await readPage("reverse", cursors);
        accept(page, "reverse", initial);
        initial = false;
        cursors = page.cursors;
        if (cursors.length) {
          const key = JSON.stringify(cursors);
          if (seen.has(key)) throw new Error("Repeated search continuation");
          seen.add(key);
        }
      } while (!controller.signal.aborted && cursors.length);
    })().catch(() => fail("reverse"));
    return () => {
      controller.abort();
      loadMoreRef.current = () => {};
    };
  }, [activeQuery, attempt, refreshKey, account]);
  const retrySearch = useCallback(() => setAttempt((count) => count + 1), []);
  const loadMoreSearchResults = useCallback(() => loadMoreRef.current(), []);
  const current = useMemo(() => {
    if (state.account === account && state.query === activeQuery) return state;
    const cached = readSeedSearchResults(activeQuery, account);
    return cached.length
      ? { ...emptyState(activeQuery, account), events: cached, loading: false }
      : emptyState(activeQuery, account);
  }, [state, account, activeQuery]);
  return {
    searchQueryText: activeQuery,
    searchEvents: current.events,
    searchHasMore: current.cursors.length > 0,
    searchLimitReached: current.limitReached,
    searchIncomplete: current.incomplete,
    searchLoadingMore: current.loadingMore,
    searchLoading: current.loading,
    searchError: current.error,
    loadMoreSearchResults,
    retrySearch,
  };
}

/**
 * Whether the search is still waiting after a page arrives.
 *
 * The reverse direction is only requested once a forward page produced results, so a query that matched
 * nothing could never satisfy `reverseDone`: keying the flag on both directions left the panel on
 * "Searching" for ever with zero results and nothing to open (the 10:47 M5 failure). An initial forward
 * page with no events is a finished answer, and it has to say so.
 *
 * The same holds for results from either direction: the forward page also reads every local event and
 * is the slow one on a broad query ("a", "test"), so waiting for it after the reverse page had already
 * produced results kept "Searching" on screen beside the list. Events on screen are an answer.
 */
export function searchLoadingAfterPage(input: {
  initial: boolean;
  direction: "forward" | "reverse";
  eventCount: number;
  forwardDone: boolean;
  hasAny: boolean;
  reverseDone: boolean;
}): boolean {
  if (
    input.initial &&
    input.direction === "forward" &&
    input.eventCount === 0
  ) {
    return false;
  }
  if (input.hasAny) return false;
  return !(input.forwardDone && input.reverseDone);
}
