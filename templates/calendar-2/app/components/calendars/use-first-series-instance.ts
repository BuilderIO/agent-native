import type { CalendarEvent } from "@shared/types";

import { isFirstSeriesInstance } from "@/components/calendars/calendar-recurring-scope";
import { useActionQuery, useSession } from "@/lib/calendar-action-hooks";

/**
 * Whether a repeat-event occurrence is its series' first, read from the series the editor's
 * previous/next arrows already load (same query, so an open event costs no extra read).
 */
export function useFirstSeriesInstance(
  event: CalendarEvent | null | undefined,
): boolean {
  const sessionEmail = useSession().session?.email ?? null;
  const series = useActionQuery(
    "get-event-series",
    { eventId: event?.id ?? "" },
    {
      enabled: sessionEmail !== null && Boolean(event?.recurringEventId),
      queryKeyScope: [sessionEmail],
      staleTime: 5 * 60_000,
    },
  );
  return event ? isFirstSeriesInstance(event, series.data?.startAt) : false;
}
