import type { CalendarHoldGroup } from "@shared/calendar-holds";

import type { EventEditorValues } from "@/components/calendar-event-helpers";

export function calendarHoldDraftInput(
  values: Pick<
    EventEditorValues,
    "allDay" | "calendarId" | "endAt" | "timeZone" | "title" | "startAt"
  >,
  fallbackTitle: string,
  fallbackTimeZone: string,
) {
  if (values.allDay) return null;
  const start = Date.parse(values.startAt);
  const end = Date.parse(values.endAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
    return null;
  const durationMinutes = Math.round((end - start) / 60_000);
  if (durationMinutes < 1) return null;
  return {
    title: values.title.trim() || fallbackTitle,
    durationMinutes,
    isRecurringAvailability: false,
    timeZone: values.timeZone || fallbackTimeZone,
    timeRanges: [
      {
        startAt: new Date(start).toISOString(),
        endAt: new Date(end).toISOString(),
      },
    ],
    calendarId: values.calendarId,
  };
}

export function optimisticCalendarHoldGroup(
  input: NonNullable<ReturnType<typeof calendarHoldDraftInput>>,
  id: string,
): CalendarHoldGroup {
  return {
    id,
    title: input.title,
    durationMinutes: input.durationMinutes,
    isRecurringAvailability: input.isRecurringAvailability,
    weekdays: [],
    timeZone: input.timeZone,
    timeRanges: input.timeRanges.map((range, index) => ({
      id: `${id}-range-${index}`,
      startAt: range.startAt,
      endAt: range.endAt,
    })),
    status: "active",
    calendarId: input.calendarId,
    visible: true,
  };
}
