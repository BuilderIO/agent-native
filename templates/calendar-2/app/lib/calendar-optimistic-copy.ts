import type { CalendarEvent, CalendarSource } from "@shared/types";

import { dateKeyAtTimeZone } from "@/components/calendar-grid-time-zone";

export const OPTIMISTIC_COPY_ID_PREFIX = "__optimistic-copy__";

export function isOptimisticCopyEvent(event: {
  id?: string | undefined;
}): boolean {
  return event.id?.startsWith(OPTIMISTIC_COPY_ID_PREFIX) === true;
}

export function optimisticEventCopy(
  source: CalendarEvent,
  schedule: Pick<CalendarEvent, "startAt" | "endAt" | "allDay">,
  id: string,
  timeZone: string,
  targetCalendar?: CalendarSource,
): CalendarEvent {
  const redirected = Boolean(
    targetCalendar && targetCalendar.id !== source.calendarId,
  );
  const provider = redirected ? targetCalendar?.provider : source.provider;
  const connectionId = redirected
    ? targetCalendar?.connectionId
    : source.connectionId;
  const accountLabel = redirected
    ? targetCalendar?.accountLabel
    : source.accountLabel;
  const day = (value: string) =>
    provider === "google_calendar"
      ? value.slice(0, 10)
      : dateKeyAtTimeZone(Date.parse(value), timeZone);
  return {
    id,
    calendarId: targetCalendar?.id ?? source.calendarId,
    title: source.title,
    location: source.location,
    description: source.description,
    calendarName: targetCalendar?.name ?? source.calendarName,
    calendarColor: targetCalendar?.color ?? source.calendarColor,
    calendarVisible: targetCalendar?.visible ?? source.calendarVisible,
    ...(provider !== undefined ? { provider } : {}),
    ...(connectionId !== undefined ? { connectionId } : {}),
    ...(accountLabel !== undefined ? { accountLabel } : {}),
    ...(source.startTimeZone !== undefined
      ? { startTimeZone: source.startTimeZone }
      : {}),
    ...(source.endTimeZone !== undefined
      ? { endTimeZone: source.endTimeZone }
      : {}),
    ...(!redirected && source.colorId !== undefined
      ? { colorId: source.colorId }
      : {}),
    startAt: schedule.startAt,
    endAt: schedule.endAt,
    allDay: schedule.allDay,
    ...(schedule.allDay
      ? { startDate: day(schedule.startAt), endDate: day(schedule.endAt) }
      : {}),
    readOnly: false,
  };
}
