import type {
  CalendarEvent,
  CalendarEventReminder as CalendarEventReminderConfig,
} from "@shared/types";

import { isCalendarEventDeclinedByCurrentUser } from "./calendar-view-settings";

/**
 * Fallback lead time (in minutes) for a timed event whose reminder configuration is not available.
 * Reminder lead-time options are 1, 2, 3 and 5 minutes; this is the widest of those and is only
 * used when neither the event override nor the calendar default is known.
 */
export const CALENDAR_REMINDER_LEAD_MINUTES = 5;

export type CalendarReminderEvent = Pick<
  CalendarEvent,
  | "id"
  | "title"
  | "startAt"
  | "endAt"
  | "allDay"
  | "status"
  | "calendarVisible"
  | "conferenceData"
> & {
  location?: string | undefined;
  calendarId?: string;
  eventType?: NonNullable<CalendarEvent["eventType"]>;
  remindersUseDefault?: boolean;
  reminders?: CalendarEventReminderConfig[];
  responseStatus?: CalendarEvent["responseStatus"];
  attendees?: CalendarEvent["attendees"];
};

export type CalendarReminderDefaults = ReadonlyMap<
  string,
  readonly CalendarEventReminderConfig[]
>;

export interface CalendarEventReminder {
  eventId: string;
  title: string;
  startsAt: number;
  minutesUntil: number;
}

export interface CalendarEventReminderTrigger extends CalendarEventReminder {
  offsetMinutes: number;
  deliveryKeys: string[];
}

export function calendarReminderDeliveryKey(
  eventId: string,
  offsetMinutes: number,
): string {
  return `${eventId}:${offsetMinutes}`;
}

function isApplicablePopupReminder(
  reminder: CalendarEventReminderConfig,
): boolean {
  return (
    reminder.method === "popup" &&
    Number.isFinite(reminder.minutes) &&
    reminder.minutes >= 0
  );
}

/**
 * Resolve the popup offsets (minutes before start) that apply to one event.
 *
 * - An explicit override (`remindersUseDefault: false`) uses the event's own
 * reminder list, so an empty list means "No reminder" and sends nothing.
 * - `remindersUseDefault: true` (or an event with no explicit list) uses the
 * calendar's default reminders.
 * - Email-only reminders never produce a browser popup.
 * - When no reminder configuration is known at all, fall back to the single
 * configured lead so an event is still announced.
 */
function resolvePopupReminderMinutes(
  event: CalendarReminderEvent,
  calendarDefaults: readonly CalendarEventReminderConfig[] | undefined,
  fallbackLeadMinutes: number,
): number[] {
  let reminders: readonly CalendarEventReminderConfig[] | undefined;
  if (event.remindersUseDefault === false) {
    reminders = event.reminders ?? [];
  } else if (event.remindersUseDefault === true) {
    reminders = calendarDefaults;
  } else if (event.reminders !== undefined) {
    reminders = event.reminders;
  } else {
    reminders = calendarDefaults;
  }

  if (reminders === undefined) return [fallbackLeadMinutes];

  return reminders
    .filter(isApplicablePopupReminder)
    .map((reminder) => reminder.minutes);
}

export function selectDueCalendarReminderTriggers(input: {
  events: readonly CalendarReminderEvent[];
  now: Date;
  previousCheck?: Date | undefined;
  delivered: ReadonlySet<string>;
  leadMinutes?: number;
  calendarDefaultReminders?: CalendarReminderDefaults | undefined;
}): CalendarEventReminderTrigger[] {
  const leadMinutes = input.leadMinutes ?? CALENDAR_REMINDER_LEAD_MINUTES;
  if (!Number.isFinite(leadMinutes) || leadMinutes <= 0) return [];

  const nowMs = input.now.getTime();
  const previousCheckMs = input.previousCheck?.getTime() ?? nowMs;
  const due: CalendarEventReminderTrigger[] = [];

  for (const event of input.events) {
    if (event.allDay) continue;
    if (event.status === "cancelled") continue;
    if (!event.calendarVisible) continue;
    if (event.eventType === "outOfOffice" || event.eventType === "focusTime")
      continue;
    if (isCalendarEventDeclinedByCurrentUser(event)) continue;

    const startsAt = Date.parse(event.startAt);
    if (!Number.isFinite(startsAt)) continue;

    const endsAt = Date.parse(event.endAt);
    if (endsAt <= nowMs && !(startsAt === nowMs && endsAt === nowMs)) continue;

    const delta = startsAt - nowMs;
    const ongoing = delta <= 0 && endsAt > nowMs;

    if (input.delivered.has(event.id)) continue;

    const calendarDefaults = event.calendarId
      ? input.calendarDefaultReminders?.get(event.calendarId)
      : undefined;
    const offsets = Array.from(
      new Set(
        resolvePopupReminderMinutes(event, calendarDefaults, leadMinutes),
      ),
    );
    if (offsets.length === 0) continue;

    const dueOffsets = offsets.filter((offsetMinutes) => {
      const triggerAt = startsAt - offsetMinutes * 60_000;
      const beforeStart = delta > 0 && triggerAt <= nowMs;
      const justStarted = offsetMinutes === 0 && delta <= 0 && delta > -60_000;
      const crossedWhilePaused = ongoing && previousCheckMs < triggerAt;
      return (
        (beforeStart || justStarted || crossedWhilePaused) &&
        !input.delivered.has(
          calendarReminderDeliveryKey(event.id, offsetMinutes),
        )
      );
    });
    if (dueOffsets.length === 0) continue;

    due.push({
      eventId: event.id,
      title: event.title,
      startsAt,
      minutesUntil: delta <= 0 ? 0 : Math.max(1, Math.ceil(delta / 60_000)),
      offsetMinutes: Math.min(...dueOffsets),
      deliveryKeys: dueOffsets.map((offsetMinutes) =>
        calendarReminderDeliveryKey(event.id, offsetMinutes),
      ),
    });
  }

  return due.sort((a, b) => a.startsAt - b.startsAt);
}

export function selectDueCalendarReminders(input: {
  events: readonly CalendarReminderEvent[];
  now: Date;
  delivered: ReadonlySet<string>;
  leadMinutes?: number;
  calendarDefaultReminders?: CalendarReminderDefaults | undefined;
}): CalendarEventReminder[] {
  return selectDueCalendarReminderTriggers(input).map(
    ({ eventId, title, startsAt, minutesUntil }) => ({
      eventId,
      title,
      startsAt,
      minutesUntil,
    }),
  );
}
