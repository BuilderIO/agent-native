import type { CalendarEvent, CalendarSource } from "@shared/types";

import type {
  EditTarget,
  EventEditorValues,
} from "@/components/calendar-event-helpers";
import {
  dateFromInputInZone,
  dateTimeInputForDateKey,
} from "@/components/calendar-event-helpers";
import { getNewEventCalendarId } from "@/lib/calendar-create-default";
import { addDays, dateKey } from "@/lib/calendar-dates";

export const CREATE_PLACEHOLDER_EVENT_ID = "__create-placeholder__";

const DEFAULT_DURATION_MINUTES = 30;
const MINUTES_PER_DAY = 24 * 60;

/**
 * The grid chip a new event holds until it is saved or dismissed. It carries
 * the slot the editor opened on, never the unsaved form values.
 */
export function createPlaceholderEvent(
  target: Extract<NonNullable<EditTarget>, { mode: "create" }>,
  calendars: readonly CalendarSource[],
  primaryTimeZoneId: string,
): CalendarEvent | null {
  const calendarId = target.calendarId ?? getNewEventCalendarId(calendars);
  const calendar = calendars.find((source) => source.id === calendarId);
  if (!calendar) return null;
  const day = dateKey(target.date);
  const base = {
    id: CREATE_PLACEHOLDER_EVENT_ID,
    calendarId: calendar.id,
    title: "",
    location: "",
    description: "",
    calendarName: calendar.name,
    calendarColor: calendar.color,
    calendarVisible: true,
    ...(calendar.provider !== undefined ? { provider: calendar.provider } : {}),
    ...(calendar.connectionId !== undefined
      ? { connectionId: calendar.connectionId }
      : {}),
    readOnly: true,
  } satisfies Partial<CalendarEvent>;
  if (target.allDay) {
    const lastDay = target.endDate ?? target.date;
    const exclusiveEnd = dateKey(
      addDays(lastDay < target.date ? target.date : lastDay, 1),
    );
    return {
      ...base,
      startAt: `${day}T00:00:00.000Z`,
      endAt: `${exclusiveEnd}T00:00:00.000Z`,
      allDay: true,
      startDate: day,
      endDate: exclusiveEnd,
    };
  }
  const zone = target.timeZoneId ?? primaryTimeZoneId;
  const start = dateFromInputInZone(
    dateTimeInputForDateKey(day, target.hour, target.minute ?? 0),
    zone,
  );
  if (!start) return null;
  let end: Date | null;
  if (target.endMinute === undefined) {
    end = new Date(start.getTime() + DEFAULT_DURATION_MINUTES * 60_000);
  } else {
    const endDay = target.endDate
      ? target.endDate
      : addDays(target.date, Math.floor(target.endMinute / MINUTES_PER_DAY));
    const minuteOfDay =
      ((target.endMinute % MINUTES_PER_DAY) + MINUTES_PER_DAY) %
      MINUTES_PER_DAY;
    end = dateFromInputInZone(
      dateTimeInputForDateKey(
        dateKey(endDay),
        Math.floor(minuteOfDay / 60),
        minuteOfDay % 60,
      ),
      zone,
    );
  }
  if (!end) return null;
  if (end.getTime() <= start.getTime()) {
    end = new Date(start.getTime() + DEFAULT_DURATION_MINUTES * 60_000);
  }
  return {
    ...base,
    startAt: start.toISOString(),
    endAt: end.toISOString(),
    allDay: false,
    startTimeZone: zone,
    endTimeZone: zone,
  };
}

/**
 * The submit values for a create the reader confirmed before the full editor
 * mounted. They carry the same slot the grid chip shows, so an early save
 * writes the event the reader is looking at instead of waiting for the editor
 * runtime to load.
 */
export function createPlaceholderSubmitValues(
  target: Extract<NonNullable<EditTarget>, { mode: "create" }>,
  calendars: readonly CalendarSource[],
  primaryTimeZoneId: string,
  title: string,
): EventEditorValues | null {
  const placeholder = createPlaceholderEvent(
    target,
    calendars,
    primaryTimeZoneId,
  );
  if (!placeholder) return null;
  return {
    calendarId: placeholder.calendarId,
    title: title.trim(),
    startAt: placeholder.startAt,
    endAt: placeholder.endAt,
    allDay: Boolean(placeholder.allDay),
    location: target.initialLocation ?? "",
    description: target.initialDescription ?? "",
    ...(placeholder.startTimeZone
      ? { timeZone: placeholder.startTimeZone }
      : {}),
  };
}
