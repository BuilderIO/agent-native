import { actionErrorMessage } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";
import type {
  CalendarEvent,
  CalendarPayload,
  CalendarSource,
} from "@shared/types";
import type { QueryClient } from "@tanstack/react-query";
import type { Dispatch, SetStateAction } from "react";

import { markCalendarEventWindowIncomplete } from "@/lib/calendar-event-window";

type QueryKey = readonly unknown[];
type QueryEntry = readonly [QueryKey, CalendarPayload | undefined];

/** The part of a payload one removal changes, kept so it can be put back. */
interface CalendarSlice {
  calendar: CalendarSource | undefined;
  events: CalendarEvent[];
}

function calendarSlice(
  payload: CalendarPayload | undefined,
  calendarId: string,
): CalendarSlice {
  return {
    calendar: payload?.calendars.find((item) => item.id === calendarId),
    events:
      payload?.events.filter((event) => event.calendarId === calendarId) ?? [],
  };
}

function withoutRemovedFlag(calendar: CalendarSource): CalendarSource {
  if (calendar.removedFromList === undefined) return calendar;
  const { removedFromList: _removedFromList, ...rest } = calendar;
  return rest as CalendarSource;
}

function sameEventOrder(left: CalendarEvent, right: CalendarEvent): number {
  return (
    Date.parse(left.startAt) - Date.parse(right.startAt) ||
    left.title.localeCompare(right.title)
  );
}

function hasComparableTimes(events: readonly CalendarEvent[]): boolean {
  return events.every((event) => Number.isFinite(Date.parse(event.startAt)));
}

/**
 * Put one calendar's own row and events back, and leave every other calendar as
 * it is now. A removal that fails while another calendar's removal succeeded
 * must not restore that other calendar: its row and its events stay out of the
 * list, and the coverage flag tells the next read the window is not complete.
 */
function restoreCalendarSlice(
  payload: CalendarPayload | undefined,
  slice: CalendarSlice,
  calendarId: string,
): CalendarPayload | undefined {
  if (!payload) return payload;
  const calendars = payload.calendars.map((item) =>
    item.id === calendarId && slice.calendar
      ? withoutRemovedFlag(slice.calendar)
      : item,
  );
  // Only this calendar's own events come back: another calendar whose removal
  // succeeded after this one started already had its events dropped from the
  // payload, and they are not in this slice.
  const keptEvents = payload.events.filter(
    (event) => event.calendarId !== calendarId,
  );
  const restored = [...keptEvents, ...slice.events];
  return markCalendarEventWindowIncomplete({
    ...payload,
    calendars,
    events: hasComparableTimes(restored)
      ? [...restored].sort(sameEventOrder)
      : restored,
  });
}

export function createCalendarRemoveFromListController({
  queryClient,
  removeCalendar,
  setMutationError,
  t,
}: {
  queryClient: QueryClient;
  removeCalendar: (input: { calendarId: string }) => Promise<unknown>;
  setMutationError: Dispatch<SetStateAction<string | null>>;
  t: ReturnType<typeof useT>;
}) {
  // Which call owns each calendar. Two removals of different calendars are
  // independent; a newer removal of the same calendar owns its rollback.
  const attempts = new Map<string, number>();

  const removeCalendarFromList = async (calendar: CalendarSource) => {
    setMutationError(null);
    const queryKey = ["action", "list-events"] as const;
    const attempt = (attempts.get(calendar.id) ?? 0) + 1;
    attempts.set(calendar.id, attempt);
    const ownsCalendar = () => attempts.get(calendar.id) === attempt;
    const previousQueries: QueryEntry[] = queryClient
      .getQueriesData<CalendarPayload>({ queryKey })
      .map(([key, data]) => [key, data]);

    queryClient.setQueriesData<CalendarPayload>({ queryKey }, (current) =>
      current
        ? {
            ...current,
            // The calendar stays readable for the account's settings page, which
            // is where it can be shown again; only the list row and its events go.
            calendars: current.calendars.map((item) =>
              item.id === calendar.id
                ? { ...item, removedFromList: true, visible: false }
                : item,
            ),
            events: current.events.filter(
              (event) => event.calendarId !== calendar.id,
            ),
          }
        : current,
    );

    const toastId = `remove-calendar-${calendar.id}`;

    try {
      await removeCalendar({ calendarId: calendar.id });
    } catch (error) {
      const message =
        actionErrorMessage(error) ?? t("calendarStudio.removeCalendarFailed");
      if (ownsCalendar()) {
        for (const [key, data] of previousQueries) {
          if (data === undefined) continue;
          if (queryClient.getQueryData(key) === undefined) continue;
          const slice = calendarSlice(data, calendar.id);
          queryClient.setQueryData<CalendarPayload>(key, (current) =>
            restoreCalendarSlice(current, slice, calendar.id),
          );
        }
        setMutationError(message);
        sonnerToast.warning(t("calendarStudio.removeCalendarFailed"), {
          id: toastId,
          description: calendar.name || undefined,
        });
      }
      return false;
    }

    sonnerToast(t("calendarStudio.calendarRemoved"), {
      id: toastId,
      description: calendar.name || undefined,
    });
    return true;
  };

  return removeCalendarFromList;
}
