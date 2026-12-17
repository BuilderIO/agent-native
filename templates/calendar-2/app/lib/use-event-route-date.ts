import { allDayEventDateKey } from "@shared/calendar-visible-range";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useLocation, useNavigate, useParams } from "react-router";

import { dateKeyAtTimeZone } from "@/components/calendar-grid-time-zone";
import { useActionQuery, useSession } from "@/lib/calendar-action-hooks";
import { parseDateKey } from "@/lib/calendar-dates";
import { isUnreadableEventId } from "@/lib/calendar-selected-event-vanished";

import type { CalendarEvent } from "../../shared/types.js";

export function eventRouteDateKey(
  event: Pick<CalendarEvent, "allDay" | "startAt" | "startDate">,
  timeZone: string,
): string | null {
  const day = event.allDay
    ? allDayEventDateKey(event.startAt, event.startDate)
    : Number.isNaN(Date.parse(event.startAt))
      ? null
      : dateKeyAtTimeZone(new Date(event.startAt), timeZone);
  return day && parseDateKey(day) ? day : null;
}

export function useEventRouteDate() {
  const { eventId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const session = useSession();
  const sessionEmail = session.session?.email ?? null;
  const hasDate = parseDateKey(
    new URLSearchParams(location.search).get("date"),
  );
  const alignedEventIdRef = useRef<string | undefined>(undefined);
  const entryHadDateRef = useRef(Boolean(hasDate));
  const pending =
    session.status === "authenticated" &&
    sessionEmail !== null &&
    Boolean(eventId) &&
    eventId !== "create" &&
    !isUnreadableEventId(eventId) &&
    !entryHadDateRef.current &&
    alignedEventIdRef.current !== eventId;
  const queryClient = useQueryClient();
  const listed = pending
    ? queryClient
        .getQueriesData<{ events?: CalendarEvent[] }>({
          queryKey: ["action", "list-events"],
        })
        .flatMap(([, payload]) => payload?.events ?? [])
        .find((candidate) => candidate.id === eventId)
    : undefined;
  const query = useActionQuery(
    "get-calendar-event",
    { eventId: eventId ?? "" },
    {
      enabled: pending && !listed,
      foregroundRefetch: true,
      queryKeyScope: [sessionEmail],
    },
  );
  const refetchRef = useRef(query.refetch);
  refetchRef.current = query.refetch;
  const failed = query.isError;
  useEffect(() => {
    if (!pending || !failed) return;
    return queryClient.getQueryCache().subscribe((cacheEvent) => {
      if (
        cacheEvent.type === "updated" &&
        cacheEvent.action.type === "fetch" &&
        cacheEvent.query.queryKey[1] === "list-events"
      )
        void refetchRef.current();
    });
  }, [pending, failed, queryClient]);
  const event = listed ?? query.data?.event;
  useEffect(() => {
    if (!pending || !event || event.id !== eventId) return;
    const day = eventRouteDateKey(
      event,
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
    alignedEventIdRef.current = eventId;
    const next = new URLSearchParams(location.search);
    if (!day || next.get("date") === day) return;
    next.set("date", day);
    void navigate(
      { pathname: location.pathname, search: `?${next.toString()}` },
      { replace: true, state: location.state },
    );
  }, [pending, event, eventId, location, navigate]);
}
