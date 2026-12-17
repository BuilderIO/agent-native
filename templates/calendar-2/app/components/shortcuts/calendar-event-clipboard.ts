import { allDayEventDateKey } from "@shared/calendar-visible-range";
import type { CalendarEvent, CalendarSource } from "@shared/types";

import {
  dateKeyAtTimeZone,
  zonedDayStart,
  zonedWallTimeToTimestamp,
} from "@/components/calendar-grid-time-zone";
import { isCalendarSourceWritable } from "@/components/calendars/calendar-event-permissions";
import type { ManageEventInput } from "@/components/calendars/calendar-event-save-controller";
import { moveAllDayDateRange } from "@/lib/calendar-all-day-move";
import { addDays, dateKey, parseDateKey } from "@/lib/calendar-dates";
import { moveCalendarTimedEvent } from "@/lib/calendar-multiday-move";
import { isOptimisticCopyEvent } from "@/lib/calendar-optimistic-copy";

import {
  type CopiedEventFormat,
  formatCopiedEvents,
} from "./calendar-event-copy";

export function validatedCopiedEvents(
  ref: { current: { events: CalendarEvent[]; text: string } | null },
  text: string,
  copied = ref.current,
): CalendarEvent[] | null {
  if (!copied || ref.current !== copied) return null;
  if (text.trim() !== copied.text.trim()) {
    ref.current = null;
    return null;
  }
  return copied.events;
}

/**
 * Resolves one clipboard read for a paste path and reports whether that read
 * actually dropped the remembered copy. `invalidated` is true only when the
 * read cleared the remembered copy because the clipboard text no longer
 * matches it. A stale read that resolves after a newer copy landed reports
 * `invalidated: false`, so a paste path can keep the live copy's count instead
 * of disabling it. All paste paths must use this so the advertised paste count
 * stays in step with the remembered clipboard.
 */
export function resolvePastedEvents(
  ref: { current: { events: CalendarEvent[]; text: string } | null },
  text: string,
  copied: { events: CalendarEvent[]; text: string },
): { events: CalendarEvent[] | null; invalidated: boolean } {
  const events = validatedCopiedEvents(ref, text, copied);
  return { events, invalidated: !events && ref.current === null };
}

type CreateInput = Extract<ManageEventInput, { operation: "create" }>;

// Cut, copy and duplicate keep the title, schedule and calendar settings. Guests,
// conferencing and repeat rules stay behind so a copy never re-invites anyone.
export function canCopyCalendarEvent(event: CalendarEvent): boolean {
  return (
    !isOptimisticCopyEvent(event) &&
    (event.eventType === undefined || event.eventType === "default") &&
    !event.endTimeUnspecified
  );
}

function allDayBoundary(
  provider: CalendarEvent["provider"],
  day: string,
  timeZone: string,
): string {
  return provider === "google_calendar"
    ? `${day}T00:00:00.000Z`
    : new Date(zonedDayStart(day, timeZone)).toISOString();
}

export type EventCopyTargetOptions = {
  calendars: CalendarSource[];
  defaultCalendarId?: string | null;
};

export function resolveCopyTargetCalendar(
  event: CalendarEvent,
  calendars: CalendarSource[],
  defaultCalendarId?: string | null,
): CalendarSource | null {
  const sourceCalendar = calendars.find((item) => item.id === event.calendarId);
  if (isCalendarSourceWritable(sourceCalendar)) return sourceCalendar ?? null;
  const defaultCalendar = defaultCalendarId
    ? calendars.find((item) => item.id === defaultCalendarId)
    : undefined;
  if (isCalendarSourceWritable(defaultCalendar)) return defaultCalendar ?? null;
  return calendars.find((item) => isCalendarSourceWritable(item)) ?? null;
}

function allDayCopyDate(
  value: string,
  date: string | undefined,
  timeZone: string,
): string {
  if (date !== undefined) return date;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && timestamp % 86_400_000 !== 0
    ? dateKeyAtTimeZone(timestamp, timeZone)
    : allDayEventDateKey(value);
}

function eventStartDay(event: CalendarEvent, timeZone: string): string {
  return event.allDay
    ? allDayCopyDate(event.startAt, event.startDate, timeZone)
    : dateKeyAtTimeZone(new Date(event.startAt), timeZone);
}

function dayNumber(day: string): number {
  const parsed = parseDateKey(day);
  if (!parsed) throw new Error(`Invalid day ${day}`);
  return Math.round(
    Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()) /
      86_400_000,
  );
}

function copyScheduleInput(
  event: CalendarEvent,
  dayDelta: number,
  timeZone: string,
  targetProvider: CalendarEvent["provider"] = event.provider,
): Pick<CreateInput, "startAt" | "endAt" | "allDay"> | null {
  if (event.allDay) {
    const startDate = eventStartDay(event, timeZone);
    const endDate = allDayCopyDate(event.endAt, event.endDate, timeZone);
    if (!startDate || !endDate) return null;
    const range =
      dayDelta === 0
        ? { startDate, endDate }
        : moveAllDayDateRange(
            { startDate, endDate },
            startDate,
            dateKey(addDays(parseDateKey(startDate)!, dayDelta)),
          );
    if (!range) return null;
    return {
      startAt: allDayBoundary(targetProvider, range.startDate, timeZone),
      endAt: allDayBoundary(targetProvider, range.endDate, timeZone),
      allDay: true,
    };
  }
  if (dayDelta === 0) {
    return { startAt: event.startAt, endAt: event.endAt, allDay: false };
  }
  const originDay = eventStartDay(event, timeZone);
  const targetDay = dateKey(addDays(parseDateKey(originDay)!, dayDelta));
  const moved = moveCalendarTimedEvent({
    startAt: event.startAt,
    endAt: event.endAt,
    gridTimeZone: timeZone,
    originDay,
    targetDay,
    visibleDays: [originDay, targetDay],
  });
  return moved ? { ...moved, allDay: false } : null;
}

function eventStartTimestamp(event: CalendarEvent, timeZone: string): number {
  if (event.allDay) {
    return zonedDayStart(
      event.startDate ?? eventStartDay(event, timeZone),
      timeZone,
    );
  }
  return Date.parse(event.startAt);
}

function earliestCalendarEvent(
  events: CalendarEvent[],
  timeZone: string,
): CalendarEvent {
  return events.reduce((first, event) =>
    eventStartTimestamp(event, timeZone) < eventStartTimestamp(first, timeZone)
      ? event
      : first,
  );
}

function copyCreateInput(
  event: CalendarEvent,
  schedule: Pick<CreateInput, "startAt" | "endAt" | "allDay">,
  timeZone: string,
  targetCalendar?: CalendarSource | null,
): CreateInput {
  const targetProvider = targetCalendar
    ? targetCalendar.provider
    : event.provider;
  return {
    operation: "create",
    calendarId: targetCalendar?.id ?? event.calendarId,
    title: event.title,
    ...schedule,
    location: event.location,
    description: event.description,
    ...(targetProvider === "google_calendar"
      ? {
          timeZone: event.startTimeZone ?? timeZone,
          transparency: event.transparency,
          visibility: event.visibility,
          remindersUseDefault: event.remindersUseDefault,
          reminders: event.reminders,
        }
      : {}),
  };
}

// Copies move together: the earliest event lands on `targetDay` and the rest
// keep their calendar-day distance from it. Returns null when any copy cannot
// be scheduled, so a paste never creates half a selection.
export function eventCopyInputs(
  events: CalendarEvent[],
  targetDay: string | null,
  timeZone: string,
  target?: EventCopyTargetOptions,
): CreateInput[] | null {
  if (events.length === 0 || !events.every(canCopyCalendarEvent)) return null;
  const earliest = earliestCalendarEvent(events, timeZone);
  const dayDelta =
    targetDay === null
      ? 0
      : dayNumber(targetDay) - dayNumber(eventStartDay(earliest, timeZone));
  const inputs: CreateInput[] = [];
  for (const event of events) {
    const resolvedTarget = target
      ? resolveCopyTargetCalendar(
          event,
          target.calendars,
          target.defaultCalendarId,
        )
      : undefined;
    if (target && !resolvedTarget) return null;
    const targetProvider = resolvedTarget
      ? resolvedTarget.provider
      : event.provider;
    const schedule = copyScheduleInput(
      event,
      dayDelta,
      timeZone,
      targetProvider,
    );
    if (!schedule) return null;
    inputs.push(copyCreateInput(event, schedule, timeZone, resolvedTarget));
  }
  return inputs;
}

/**
 * Pastes a selection at the slot the person right-clicked. The clicked slot is the common anchor: a
 * timed earliest event lands exactly on `slot.day` at `slot.minute` wall-clock minutes and every
 * other copy shifts by the same millisecond delta, so relative offsets are preserved. An all-day
 * copy keeps its whole-day range on the clicked day through the day-delta path. A timed sibling
 * still anchors on the clicked minute even when an all-day event is earliest. Returns null when any
 * copy cannot be scheduled, so a paste never creates half a selection.
 */
export function eventCopyInputsAtSlot(
  events: CalendarEvent[],
  slot: { day: string; minute: number },
  timeZone: string,
  target?: EventCopyTargetOptions,
): CreateInput[] | null {
  if (events.length === 0 || !events.every(canCopyCalendarEvent)) return null;
  const earliest = earliestCalendarEvent(events, timeZone);
  const dayDelta =
    dayNumber(slot.day) - dayNumber(eventStartDay(earliest, timeZone));
  // The clicked timestamp is the anchor for every copy's shift, whether or not
  // the earliest event is all-day; all-day boundaries are handled separately
  // below by `copyScheduleInput`, which keeps whole-day ranges.
  const targetAt = zonedWallTimeToTimestamp(slot.day, slot.minute, timeZone);
  const shift = targetAt - eventStartTimestamp(earliest, timeZone);
  if (!Number.isFinite(shift)) return null;
  const inputs: CreateInput[] = [];
  for (const event of events) {
    const resolvedTarget = target
      ? resolveCopyTargetCalendar(
          event,
          target.calendars,
          target.defaultCalendarId,
        )
      : undefined;
    if (target && !resolvedTarget) return null;
    const targetProvider = resolvedTarget
      ? resolvedTarget.provider
      : event.provider;
    if (event.allDay) {
      const schedule = copyScheduleInput(
        event,
        dayDelta,
        timeZone,
        targetProvider,
      );
      if (!schedule) return null;
      inputs.push(copyCreateInput(event, schedule, timeZone, resolvedTarget));
      continue;
    }
    const startAt = Date.parse(event.startAt) + shift;
    const endAt = Date.parse(event.endAt) + shift;
    if (!Number.isFinite(startAt) || !Number.isFinite(endAt)) return null;
    inputs.push(
      copyCreateInput(
        event,
        {
          startAt: new Date(startAt).toISOString(),
          endAt: new Date(endAt).toISOString(),
          allDay: false,
        },
        timeZone,
        resolvedTarget,
      ),
    );
  }
  return inputs;
}

function hasClipboardCompletion(value: unknown): value is PromiseLike<void> {
  return (
    typeof value === "object" &&
    value !== null &&
    "then" in value &&
    typeof value.then === "function"
  );
}

export function createCalendarClipboardController({
  sequence,
  writeText,
  remember,
  stageCut,
  reportError,
  announceCopy,
  captureCurrent,
  canCopy,
  canCut,
  copyFormat,
}: {
  sequence: { current: number };
  writeText: (text: string) => Promise<void> | undefined;
  /** Locale and hour cycle for the copied text, resolved by the caller from the user's settings. */
  copyFormat?: CopiedEventFormat | undefined;
  remember: (events: CalendarEvent[], text: string) => void;
  stageCut: (events: CalendarEvent[]) => void;
  reportError: (error: unknown) => void;
  /** Optional confirmation shown once a copy actually reaches the clipboard. */
  announceCopy?: (events: CalendarEvent[]) => void;
  captureCurrent: () => () => boolean;
  canCopy: (event: CalendarEvent) => boolean;
  canCut: (event: CalendarEvent) => boolean;
}) {
  const writeToClipboard = (text: string) => {
    const completion = writeText(text);
    if (!hasClipboardCompletion(completion))
      throw new Error("Clipboard write did not acknowledge completion.");
    return completion;
  };
  const write = async (
    events: CalendarEvent[],
    cut: boolean,
  ): Promise<boolean> => {
    if (
      !events.length ||
      !events.every(canCopy) ||
      (cut && !events.every(canCut))
    )
      return false;
    const selected = [...events];
    const isCurrent = captureCurrent();
    if (!isCurrent()) return false;
    const intent = ++sequence.current;
    try {
      const zone = copyFormat?.timeZone;
      const text = formatCopiedEvents(
        selected.map((event) =>
          event.allDay && zone
            ? {
                ...event,
                startDate: eventStartDay(event, zone),
                endDate: allDayCopyDate(event.endAt, event.endDate, zone),
              }
            : event,
        ),
        copyFormat,
      );
      if (!cut) {
        remember(selected, text);
        if (sequence.current !== intent || !isCurrent()) return false;
        const confirmCopy = async () => {
          await writeToClipboard(text);
          if (sequence.current === intent && isCurrent())
            announceCopy?.(selected);
        };
        void confirmCopy().catch((error: unknown) => {
          if (sequence.current === intent && isCurrent()) reportError(error);
        });
        return true;
      }
      await writeToClipboard(text);
      if (sequence.current !== intent || !isCurrent()) return false;
      remember(selected, text);
      stageCut(selected);
      return true;
    } catch (error) {
      if (sequence.current === intent && isCurrent()) reportError(error);
      return false;
    }
  };
  return {
    copy: (events: CalendarEvent[]) => write(events, false),
    cut: (events: CalendarEvent[]) => write(events, true),
  };
}
