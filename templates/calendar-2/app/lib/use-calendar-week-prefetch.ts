import { isSurfaceHidden } from "@agent-native/core/surface-visibility";
import type { QueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import type { CalendarPayload } from "../../shared/types.js";
import { callInteractiveAction } from "./calendar-action-hooks.js";
import {
  CALENDAR_EVENT_WINDOW_STALE_MS,
  calendarEventWindowCovers,
  selectCalendarEventWindow,
  type CalendarEventWindowRange,
} from "./calendar-event-window.js";
import { writeCalendarSwrSnapshot } from "./calendar-swr-cache.js";
import { selectInFlightCalendarEventWindow } from "./use-calendar-event-read-range.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const DESKTOP_WEEKS_BEHIND = 2;
const DESKTOP_WEEKS_AHEAD = 4;
const MOBILE_WEEKS_BEHIND = 1;
const MOBILE_WEEKS_AHEAD = 2;
const MOBILE_VIEWPORT_QUERY = "(max-width: 767px)";
// Stepping one week inside an already-read window must not read again; only a
// view within a week of either edge of what is loaded extends it.
const EDGE_WEEKS = 1;
export const CALENDAR_WEEK_PREFETCH_DEBOUNCE_MS = 150;

function isMobileViewport(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia(MOBILE_VIEWPORT_QUERY).matches
  );
}

function shifted(
  range: CalendarEventWindowRange,
  behindDays: number,
  aheadDays: number,
): CalendarEventWindowRange {
  return {
    from: new Date(Date.parse(range.from) - behindDays * DAY_MS).toISOString(),
    to: new Date(Date.parse(range.to) + aheadDays * DAY_MS).toISOString(),
  };
}

export function calendarWeekPrefetchWindow(
  visible: CalendarEventWindowRange,
  options?: {
    mobile?: boolean;
    requiredRange?: CalendarEventWindowRange | undefined;
  },
): CalendarEventWindowRange {
  const mobile = options?.mobile ?? false;
  return withRequiredRange(
    shifted(
      visible,
      (mobile ? MOBILE_WEEKS_BEHIND : DESKTOP_WEEKS_BEHIND) * 7,
      (mobile ? MOBILE_WEEKS_AHEAD : DESKTOP_WEEKS_AHEAD) * 7,
    ),
    options?.requiredRange,
  );
}

function withRequiredRange(
  range: CalendarEventWindowRange,
  requiredRange: CalendarEventWindowRange | undefined,
): CalendarEventWindowRange {
  if (!requiredRange) return range;
  return {
    from: range.from < requiredRange.from ? range.from : requiredRange.from,
    to: range.to > requiredRange.to ? range.to : requiredRange.to,
  };
}

export function calendarWeekPrefetchCovered(
  queryClient: QueryClient,
  visible: CalendarEventWindowRange,
  ownerEmail: string,
  now = Date.now(),
  requiredRange?: CalendarEventWindowRange,
): boolean {
  const edges = withRequiredRange(
    shifted(visible, EDGE_WEEKS * 7, EDGE_WEEKS * 7),
    requiredRange,
  );
  if (selectInFlightCalendarEventWindow(queryClient, edges, ownerEmail))
    return true;
  return (
    selectCalendarEventWindow(queryClient, edges, ownerEmail, now, {
      minUpdatedAt: now - CALENDAR_EVENT_WINDOW_STALE_MS + 1,
    }) !== undefined
  );
}

/**
 * Reads two weeks behind and four weeks ahead of the view once its own read
 * has answered, so stepping between nearby weeks paints from a window that is
 * already loaded instead of reading each week as it is shown. The visible
 * read picks the wider window up through `useCalendarEventReadRange`.
 */
export function useCalendarWeekPrefetch(options: {
  queryClient: QueryClient;
  visible: CalendarEventWindowRange;
  ownerEmail: string | null;
  enabled: boolean;
  mobile?: boolean;
  requiredRange?: CalendarEventWindowRange | undefined;
}): void {
  const { queryClient, visible, ownerEmail, enabled, mobile, requiredRange } =
    options;
  const requiredFrom = requiredRange?.from;
  const requiredTo = requiredRange?.to;
  const [invalidations, setInvalidations] = useState(0);
  useEffect(
    () =>
      queryClient.getQueryCache().subscribe((event) => {
        if (
          event.type === "updated" &&
          event.query.queryKey[0] === "action" &&
          event.query.queryKey[1] === "list-events" &&
          event.query.queryKey[3] === ownerEmail &&
          (event.action.type === "invalidate" ||
            (event.action.type === "success" &&
              event.query.state.dataUpdatedAt === 0 &&
              (event.query.state.data as CalendarPayload | undefined)?.coverage
                ?.complete === false))
        )
          setInvalidations((count) => count + 1);
      }),
    [queryClient, ownerEmail],
  );
  useEffect(() => {
    if (!enabled || !ownerEmail) return;
    const timer = setTimeout(() => {
      const requiredRange =
        requiredFrom && requiredTo
          ? { from: requiredFrom, to: requiredTo }
          : undefined;
      if (
        isSurfaceHidden() ||
        calendarWeekPrefetchCovered(
          queryClient,
          visible,
          ownerEmail,
          Date.now(),
          requiredRange,
        )
      )
        return;
      const range = calendarWeekPrefetchWindow(visible, {
        mobile: mobile ?? isMobileViewport(),
        requiredRange,
      });
      const queryKey = ["action", "list-events", range, ownerEmail];
      const previous = queryClient.getQueryState<CalendarPayload>(queryKey);
      if (
        previous &&
        (previous.status === "error" ||
          previous.data?.coverage?.complete === false) &&
        Date.now() - Math.max(previous.dataUpdatedAt, previous.errorUpdatedAt) <
          CALENDAR_EVENT_WINDOW_STALE_MS
      )
        return;
      void queryClient.prefetchQuery({
        queryKey,
        queryFn: async ({ signal }) => {
          const payload = await callInteractiveAction<CalendarPayload>(
            "list-events",
            range,
            {
              method: "GET",
              signal,
            },
          );
          writeCalendarSwrSnapshot(ownerEmail, range, payload);
          return payload;
        },
        staleTime: CALENDAR_EVENT_WINDOW_STALE_MS,
        retry: false,
      });
    }, CALENDAR_WEEK_PREFETCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [
    enabled,
    invalidations,
    mobile,
    ownerEmail,
    queryClient,
    requiredFrom,
    requiredTo,
    visible.from,
    visible.to,
  ]);
}

export function useCalendarPhonePageEvents(
  queryClient: QueryClient,
  range: CalendarEventWindowRange | undefined,
  ownerEmail: string | null,
): CalendarPayload | undefined {
  const from = range?.from;
  const to = range?.to;
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!ownerEmail || !from || !to) return () => {};
      return queryClient.getQueryCache().subscribe(({ type, query }) => {
        const key = query.queryKey;
        if (
          (type === "added" || type === "updated" || type === "removed") &&
          key.length === 4 &&
          key[0] === "action" &&
          key[1] === "list-events" &&
          key[3] === ownerEmail &&
          calendarEventWindowCovers(key[2], { from, to })
        ) {
          onChange();
        }
      });
    },
    [queryClient, ownerEmail, from, to],
  );
  const getSnapshot = useCallback(() => {
    if (!ownerEmail || !from || !to) return undefined;
    const cached = selectCalendarEventWindow(
      queryClient,
      { from, to },
      ownerEmail,
      Date.now(),
      { includeInvalidated: true },
    );
    return cached
      ? queryClient.getQueryData<CalendarPayload>([
          "action",
          "list-events",
          cached.range,
          ownerEmail,
        ])
      : undefined;
  }, [queryClient, ownerEmail, from, to]);
  return useSyncExternalStore(subscribe, getSnapshot, () => undefined);
}
