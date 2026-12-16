import {
  instantForWallClock,
  zonedWallClockParts,
} from "./local-calendar-recurrence.js";

/**
 * Calendar "Find Time" availability helpers. These are pure functions over busy intervals. Busy
 * intervals come from the provider free/busy API, so this module works on intervals rather than
 * per-day calendars and returns the meeting-length candidate slots the week grid paints.
 */

export interface CalendarBusyInterval {
  /** ISO instant the busy interval starts. */
  start: string;
  /** ISO instant the busy interval ends. */
  end: string;
}

export interface CalendarAvailabilitySlot {
  start: string;
  end: string;
}

export interface CalendarWorkingHours {
  /** First working hour, inclusive (source `wW.start = 9`). */
  start: number;
  /** Last working hour, exclusive (source `wW.end = 18`). */
  end: number;
  days?: number[] | undefined;
}

const CALENDAR_WORK_DAY_INDEX: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};
const DEFAULT_WORKING_DAYS = [1, 2, 3, 4, 5];

function parseWorkingHour(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour + minute / 60;
}

export function workingHoursFromPreferences(
  preferences: Readonly<Record<string, unknown>>,
): CalendarWorkingHours | undefined {
  const start = parseWorkingHour(preferences.calendarWorkStart);
  const end = parseWorkingHour(preferences.calendarWorkEnd);
  if (start === null || end === null || end <= start) return undefined;
  const storedDays = preferences.calendarWorkDays;
  const days = Array.isArray(storedDays)
    ? [
        ...new Set(
          storedDays
            .map((day) =>
              typeof day === "string"
                ? CALENDAR_WORK_DAY_INDEX[day]
                : undefined,
            )
            .filter((day): day is number => day !== undefined),
        ),
      ].sort((left, right) => left - right)
    : undefined;
  return { start, end, ...(days ? { days } : {}) };
}

export type FindMeetWithTimesStatus =
  | "ok"
  | "not_connected"
  | "needs_reauth"
  | "partial_grant"
  | "unavailable";

export interface FindMeetWithTimesResult {
  status: FindMeetWithTimesStatus;
  slots: CalendarAvailabilitySlot[];
  /** Attendees whose busy calendar Google would not share. */
  unavailableAttendees: string[];
}

/** Source `wW = { start: 9, end: 18 }`. */
export const CALENDAR_WORKING_HOURS: CalendarWorkingHours = {
  start: 9,
  end: 18,
};

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

function parseDate(value: string): Date | null {
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time) : null;
}

/** Source `roundToNext15Minutes`. */
export function roundToNext15Minutes(date: Date): Date {
  const result = new Date(date);
  const hasSubMinute =
    result.getSeconds() !== 0 || result.getMilliseconds() !== 0;
  const remainder = result.getMinutes() % 15;
  if (remainder === 0 && !hasSubMinute) return result;
  result.setSeconds(0, 0);
  return addMinutes(result, 15 - remainder);
}

function floorToQuarter(date: Date): Date {
  const intoQuarterMs =
    (date.getMinutes() % 15) * 60_000 +
    date.getSeconds() * 1_000 +
    date.getMilliseconds();
  return new Date(date.getTime() - intoQuarterMs);
}

export function mergeBusyIntervals(
  intervals: readonly CalendarBusyInterval[],
): { start: Date; end: Date }[] {
  const normalized: { startMs: number; endMs: number }[] = [];
  for (const item of intervals) {
    const rawStart = parseDate(item.start);
    const rawEnd = parseDate(item.end);
    if (!rawStart || !rawEnd) continue;
    normalized.push({
      startMs: floorToQuarter(rawStart).getTime(),
      endMs: roundToNext15Minutes(rawEnd).getTime(),
    });
  }
  normalized.sort((a, b) => a.startMs - b.startMs);
  const result: { start: Date; end: Date }[] = [];
  for (const span of normalized) {
    const prev = result.at(-1);
    if (prev && span.startMs <= prev.end.getTime()) {
      if (span.endMs > prev.end.getTime()) {
        prev.end = new Date(span.endMs);
      }
    } else {
      result.push({
        start: new Date(span.startMs),
        end: new Date(span.endMs),
      });
    }
  }
  return result;
}

/**
 * Source `generateAvailableTimeRange`: the weekdays inside
 * [start, end) clipped to the working-hours window each day.
 */
export function generateAvailableTimeRange(
  start: Date,
  end: Date,
  workingHours: CalendarWorkingHours = CALENDAR_WORKING_HOURS,
  timeZone?: string,
): { start: Date; end: Date }[] {
  const ranges: { start: Date; end: Date }[] = [];
  if (!Number.isFinite(start.getTime())) return ranges;
  const first = timeZone
    ? zonedWallClockParts(start, timeZone)
    : {
        year: start.getFullYear(),
        month: start.getMonth() + 1,
        day: start.getDate(),
      };
  for (let offset = 0; ; offset += 1) {
    const day = new Date(
      Date.UTC(first.year, first.month - 1, first.day + offset),
    );
    const at = (hour: number) => {
      const whole = Math.floor(hour);
      const minutes = Math.round((hour - whole) * 60);
      return timeZone
        ? instantForWallClock(
            day.getTime() + whole * 3_600_000 + minutes * 60_000,
            timeZone,
          )
        : new Date(
            day.getUTCFullYear(),
            day.getUTCMonth(),
            day.getUTCDate(),
            whole,
            minutes,
          );
    };
    if (!(at(0) <= end)) break;
    const weekday = day.getUTCDay();
    if ((workingHours.days ?? DEFAULT_WORKING_DAYS).includes(weekday)) {
      const windowStart = at(workingHours.start);
      const windowEnd = at(workingHours.end);
      if (windowEnd > start && windowStart < end) {
        ranges.push({
          start: new Date(Math.max(windowStart.getTime(), start.getTime())),
          end: new Date(Math.min(windowEnd.getTime(), end.getTime())),
        });
      }
    }
  }
  return ranges;
}

/** Source `subtractOccupiedFromWorkingHours`. */
export function subtractOccupiedFromWorkingHours(
  available: readonly { start: Date; end: Date }[],
  occupied: readonly { start: Date; end: Date }[],
): { start: Date; end: Date }[] {
  const sortedBusy = [...occupied].sort(
    (a, b) => a.start.getTime() - b.start.getTime(),
  );
  const openSlots: { start: Date; end: Date }[] = [];
  for (const block of available) {
    let headMs = block.start.getTime();
    const tailMs = block.end.getTime();
    for (const busy of sortedBusy) {
      const busyStartMs = busy.start.getTime();
      const busyEndMs = busy.end.getTime();
      if (busyEndMs <= headMs) continue;
      if (busyStartMs >= tailMs) break;
      if (busyStartMs > headMs) {
        openSlots.push({
          start: new Date(headMs),
          end: new Date(busyStartMs),
        });
      }
      headMs = Math.max(headMs, busyEndMs);
      if (headMs >= tailMs) break;
    }
    if (headMs < tailMs) {
      openSlots.push({
        start: new Date(headMs),
        end: new Date(tailMs),
      });
    }
  }
  return openSlots;
}

/** Source `breakSlotsIntoMeetingLengths`. */
export function breakSlotsIntoMeetingLengths(
  free: readonly { start: Date; end: Date }[],
  meetingDuration: number,
): { start: Date; end: Date }[] {
  if (!(meetingDuration > 0)) {
    throw new RangeError(
      `Meeting duration must be positive, got ${meetingDuration}`,
    );
  }
  const slots: { start: Date; end: Date }[] = [];
  const lengthMs = 60 * meetingDuration * 1000;
  for (const window of free) {
    if (window.end.getTime() - window.start.getTime() >= lengthMs) {
      let cursor = new Date(window.start);
      while (cursor.getTime() + lengthMs <= window.end.getTime()) {
        const end = new Date(cursor.getTime() + lengthMs);
        slots.push({ start: new Date(cursor), end });
        cursor = end;
      }
    }
  }
  return slots;
}

export interface CalendarAvailabilityInput {
  rangeStart: Date;
  rangeEnd: Date;
  meetingDuration: number;
  busy: readonly CalendarBusyInterval[];
  workingHours?: CalendarWorkingHours;
  timeZone?: string | undefined;
}

/**
 * The candidate meeting slots the week grid paints for a `Find Time` window.
 */
export function computeAvailableSlots(
  input: CalendarAvailabilityInput,
): CalendarAvailabilitySlot[] {
  const workingHours = input.workingHours ?? CALENDAR_WORKING_HOURS;
  const rangeStart = roundToNext15Minutes(input.rangeStart);
  const occupied = mergeBusyIntervals(input.busy);
  const available = subtractOccupiedFromWorkingHours(
    generateAvailableTimeRange(
      rangeStart,
      input.rangeEnd,
      workingHours,
      input.timeZone,
    ),
    occupied,
  );
  return breakSlotsIntoMeetingLengths(available, input.meetingDuration).map(
    (slot) => ({
      start: slot.start.toISOString(),
      end: slot.end.toISOString(),
    }),
  );
}

/** The soonest candidate slot, or null when the window has none. */
export function firstAvailableSlot(
  slots: readonly CalendarAvailabilitySlot[],
): CalendarAvailabilitySlot | null {
  let earliest: CalendarAvailabilitySlot | null = null;
  for (const slot of slots) {
    if (!earliest || slot.start < earliest.start) earliest = slot;
  }
  return earliest;
}
