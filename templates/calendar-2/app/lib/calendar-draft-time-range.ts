import type { OpenEditorState } from "@shared/calendar-open-editor";
import type { CalendarEvent } from "@shared/types";

import { dateKeyAtTimeZone } from "@/components/calendar-grid-time-zone";

export type CalendarDraftTimeRange = {
  startAt: string;
  endAt: string;
} & ({ allDay: true; startDate: string; endDate: string } | { allDay?: false });

export function calendarDraftTimeRange(
  event: CalendarEvent,
  startAt: string,
  endAt: string,
  allDay: boolean,
  timeZone: string,
): CalendarDraftTimeRange {
  if (!allDay) return { startAt, endAt, allDay: false };
  const day = (value: string) =>
    event.provider === "google_calendar"
      ? value.slice(0, 10)
      : dateKeyAtTimeZone(Date.parse(value), timeZone);
  return {
    startAt,
    endAt,
    allDay: true,
    startDate: day(startAt),
    endDate: day(endAt),
  };
}

export function openEditorDraftTimeRange({
  startAt,
  endAt,
  allDay,
}: Pick<
  OpenEditorState,
  "startAt" | "endAt" | "allDay"
>): CalendarDraftTimeRange | null {
  if (!startAt || !endAt || endAt <= startAt) return null;
  if (!allDay) return { startAt, endAt, allDay: false };
  return {
    startAt: `${startAt}T00:00:00.000Z`,
    endAt: `${endAt}T00:00:00.000Z`,
    allDay: true,
    startDate: startAt,
    endDate: endAt,
  };
}

export function applyCalendarDraftTimeRange(
  event: CalendarEvent,
  range: CalendarDraftTimeRange,
): CalendarEvent {
  const next = { ...event, ...range };
  if (!range.allDay) {
    delete next.startDate;
    delete next.endDate;
  }
  return next;
}
