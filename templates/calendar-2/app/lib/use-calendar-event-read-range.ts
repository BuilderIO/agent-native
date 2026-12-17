import type { QueryClient } from "@tanstack/react-query";

import type { CalendarPayload } from "../../shared/types.js";
import {
  isCalendarPausedError,
  isCalendarRateLimitError,
} from "./calendar-event-read-retry.js";
import {
  CALENDAR_EVENT_WINDOW_STALE_MS,
  calendarEventWindowCovers,
  selectCalendarEventWindow,
  type CalendarEventWindowRange,
} from "./calendar-event-window.js";

/**
 * A completed covering window must not pull the observer off a live read for
 * the requested range while that read is still fetching: changing the query
 * key removes the observer and cancels the in-flight read before it delivers
 * its rows. Keep the narrowest observed, same-owner, same-connection read that
 * is actively fetching and covers the request until it settles. This only
 * defers to a live query; it does not certify any cached data as complete.
 */
export function selectInFlightCalendarEventWindow(
  queryClient: QueryClient,
  requestedRange: CalendarEventWindowRange,
  ownerEmail: string,
): CalendarEventWindowRange | undefined {
  if (typeof ownerEmail !== "string" || !ownerEmail.trim()) return undefined;
  let selected: { range: CalendarEventWindowRange; span: number } | undefined;
  for (const query of queryClient.getQueryCache().getAll()) {
    const key = query.queryKey;
    if (
      key.length !== 4 ||
      key[0] !== "action" ||
      key[1] !== "list-events" ||
      key[3] !== ownerEmail ||
      query.state.fetchStatus !== "fetching" ||
      query.getObserversCount() < 1 ||
      isCalendarRateLimitError(query.state.error) ||
      !calendarEventWindowCovers(key[2], requestedRange)
    ) {
      continue;
    }
    const candidate = key[2] as CalendarEventWindowRange;
    const span = Date.parse(candidate.to) - Date.parse(candidate.from);
    if (!Number.isFinite(span) || span < 0) continue;
    if (!selected || span < selected.span)
      selected = { range: candidate, span };
  }
  return selected?.range;
}

export function useCalendarEventReadRange(
  queryClient: QueryClient,
  range: CalendarEventWindowRange,
  ownerEmail: string,
  fallbackRange: CalendarEventWindowRange = range,
  freshSince?: number,
  revalidatePausedWeek = false,
): CalendarEventWindowRange {
  const inFlight = selectInFlightCalendarEventWindow(
    queryClient,
    range,
    ownerEmail,
  );
  if (inFlight) return inFlight;
  // A sync invalidation marks every window stale for the length of its refetch
  // queue; the rows are still complete, and the observer that adopts the key
  // refetches it, so the view paints them instead of reading a narrow week.
  const now = Date.now();
  const cached = selectCalendarEventWindow(
    queryClient,
    range,
    ownerEmail,
    now,
    {
      includeInvalidated: true,
      // A failed refresh retains its last complete rows. Stay on that
      // key so a narrower read cannot bypass its cooldown and lose the rows.
      includeFailedRefresh: true,
      minUpdatedAt:
        freshSince === undefined
          ? 0
          : Math.max(freshSince, now - CALENDAR_EVENT_WINDOW_STALE_MS + 1),
    },
  );
  if (cached) return cached.range;

  const fallback = queryClient.getQueryState<CalendarPayload>([
    "action",
    "list-events",
    fallbackRange,
    ownerEmail,
  ]);
  // A verified mirror is deliberately incomplete. Keep this exact foreground
  // key until retry rather than discarding the rows for a narrower 429.
  if (
    fallback?.status === "success" &&
    !fallback.isInvalidated &&
    fallback.data?.providerPaused?.retryAfterMs &&
    fallback.data.range.from === fallbackRange.from &&
    fallback.data.range.to === fallbackRange.to &&
    calendarEventWindowCovers(fallbackRange, range)
  ) {
    if (fallback.dataUpdatedAt >= (freshSince ?? 0)) return fallbackRange;
    // A restored partial response can identify the exact phone Week to
    // revalidate. Only the server can confirm which meetings still belong.
    const delay = fallback.data.providerPaused.retryAfterMs;
    if (
      revalidatePausedWeek &&
      ownerEmail.trim() &&
      fallback.data.coverage?.complete === false &&
      fallback.dataUpdatedAt > 0 &&
      Number.isSafeInteger(delay) &&
      delay > 0 &&
      now < fallback.dataUpdatedAt + delay
    )
      return fallbackRange;
  }
  if (
    (fallback?.status === "error" &&
      !isCalendarRateLimitError(fallback.error) &&
      !isCalendarPausedError(fallback.error)) ||
    (fallback?.status === "success" &&
      fallback.data?.coverage?.complete !== true)
  ) {
    return range;
  }
  return fallbackRange;
}
