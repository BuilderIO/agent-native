import type { CalendarEvent } from "@shared/types";

type EventScheduleFields = Pick<CalendarEvent, "startAt" | "endAt" | "allDay">;

export function timedEventDisplayEndAt(
  event: Pick<
    CalendarEvent,
    "startAt" | "endAt" | "allDay" | "endTimeUnspecified"
  >,
): number {
  return event.endTimeUnspecified && !event.allDay
    ? Date.parse(event.startAt) + 30 * 60_000
    : Date.parse(event.endAt);
}

export function eventScheduleUpdateFields(
  event:
    | Pick<CalendarEvent, "startAt" | "endAt" | "allDay" | "endTimeUnspecified">
    | undefined,
  fields: EventScheduleFields,
): Partial<EventScheduleFields> {
  if (!event) return fields;
  const schedule: Partial<EventScheduleFields> = {};
  const sendsEnd =
    event.endTimeUnspecified !== true || event.allDay || fields.allDay;
  const allDayChanged = fields.allDay !== event.allDay;
  const timesChanged =
    allDayChanged ||
    fields.startAt !== event.startAt ||
    (sendsEnd && fields.endAt !== event.endAt);
  if (!timesChanged) return schedule;
  schedule.startAt = fields.startAt;
  if (sendsEnd) schedule.endAt = fields.endAt;
  if (allDayChanged) schedule.allDay = fields.allDay;
  return schedule;
}
