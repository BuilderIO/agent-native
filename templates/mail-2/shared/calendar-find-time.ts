export interface CalendarBusyInterval {
  start: string;
  end: string;
}

export interface CalendarAvailabilitySlot {
  start: string;
  end: string;
}

export interface CalendarWorkingHours {
  start: number;
  end: number;
  days?: number[];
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
  unavailableAttendees: string[];
}

interface Span {
  start: Date;
  end: Date;
}

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export const CALENDAR_WORKING_HOURS: CalendarWorkingHours = {
  start: 9,
  end: 18,
  days: [1, 2, 3, 4, 5],
};

function snapToQuarter(ms: number, direction: "up" | "down"): number {
  const date = new Date(ms);
  const floored = date.setMinutes(
    Math.floor(date.getMinutes() / 15) * 15,
    0,
    0,
  );
  return direction === "up" && floored !== ms
    ? floored + 15 * MINUTE_MS
    : floored;
}

export function roundToNext15Minutes(date: Date): Date {
  return new Date(snapToQuarter(date.getTime(), "up"));
}

export function mergeBusyIntervals(intervals: CalendarBusyInterval[]): Span[] {
  const spans: Span[] = [];
  for (const { start, end } of intervals) {
    const from = Date.parse(start);
    const to = Date.parse(end);
    if (Number.isNaN(from) || Number.isNaN(to)) continue;
    spans.push({
      start: new Date(snapToQuarter(from, "down")),
      end: new Date(snapToQuarter(to, "up")),
    });
  }
  spans.sort((a, b) => a.start.getTime() - b.start.getTime());
  const merged: Span[] = [];
  for (const span of spans) {
    const last = merged[merged.length - 1];
    if (last && span.start.getTime() <= last.end.getTime()) {
      if (span.end.getTime() > last.end.getTime()) last.end = span.end;
    } else merged.push({ start: span.start, end: span.end });
  }
  return merged;
}

function zoneClock(zone: string | undefined) {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  });
  const wallAsUtc = (ms: number): number => {
    const parts: Record<string, number> = {};
    for (const part of format.formatToParts(new Date(ms)))
      if (part.type !== "literal") parts[part.type] = Number(part.value);
    return Date.UTC(
      parts.year ?? 0,
      (parts.month ?? 1) - 1,
      parts.day ?? 1,
      parts.hour,
      parts.minute,
      parts.second,
    );
  };
  const offsetAt = (ms: number) =>
    wallAsUtc(Math.floor(ms / 1000) * 1000) - Math.floor(ms / 1000) * 1000;
  const instantOf = (wall: number): number => {
    const first = wall - offsetAt(wall);
    const second = wall - offsetAt(first);
    return offsetAt(second) === wall - second ? second : first;
  };
  return { wallAsUtc, instantOf };
}

export function generateAvailableTimeRange(
  start: Date,
  end: Date,
  workingHours: CalendarWorkingHours = CALENDAR_WORKING_HOURS,
  timeZone?: string | undefined,
): Span[] {
  const { wallAsUtc, instantOf } = zoneClock(timeZone || undefined);
  if (Number.isNaN(start.getTime())) return [];
  const days = workingHours.days ?? CALENDAR_WORKING_HOURS.days ?? [];
  const windows: Span[] = [];
  const firstDay = Math.floor(wallAsUtc(start.getTime()) / DAY_MS) * DAY_MS;
  for (let day = firstDay; instantOf(day) <= end.getTime(); day += DAY_MS) {
    if (!days.includes(new Date(day).getUTCDay())) continue;
    const opens = instantOf(
      day + Math.round(workingHours.start * 60) * MINUTE_MS,
    );
    const closes = instantOf(
      day + Math.round(workingHours.end * 60) * MINUTE_MS,
    );
    if (closes < start.getTime() || opens > end.getTime()) continue;
    windows.push({
      start: new Date(Math.max(opens, start.getTime())),
      end: new Date(Math.min(closes, end.getTime())),
    });
  }
  return windows;
}

export function subtractOccupiedFromWorkingHours(
  available: Span[],
  occupied: Span[],
): Span[] {
  const busy = occupied
    .filter((block) => block.end >= block.start)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const open: Span[] = [];
  for (const window of available) {
    let cursor = window.start.getTime();
    const limit = window.end.getTime();
    for (const block of busy) {
      if (block.start.getTime() >= limit) break;
      if (block.start.getTime() > cursor)
        open.push({ start: new Date(cursor), end: block.start });
      cursor = Math.max(cursor, block.end.getTime());
    }
    if (cursor < limit) open.push({ start: new Date(cursor), end: window.end });
  }
  return open;
}

export function breakSlotsIntoMeetingLengths(
  free: Span[],
  minutes: number,
): Span[] {
  if (!(minutes > 0)) throw new RangeError("Meeting length must be positive");
  const step = minutes * MINUTE_MS;
  return free.flatMap(({ start, end }) => {
    const slots: Span[] = [];
    for (let at = start.getTime(); at + step <= end.getTime(); at += step)
      slots.push({ start: new Date(at), end: new Date(at + step) });
    return slots;
  });
}

export function computeAvailableSlots(input: {
  rangeStart: Date;
  rangeEnd: Date;
  meetingDuration: number;
  busy: CalendarBusyInterval[];
  workingHours?: CalendarWorkingHours;
  timeZone?: string | undefined;
}): CalendarAvailabilitySlot[] {
  const open = subtractOccupiedFromWorkingHours(
    generateAvailableTimeRange(
      roundToNext15Minutes(input.rangeStart),
      input.rangeEnd,
      input.workingHours,
      input.timeZone,
    ),
    mergeBusyIntervals(input.busy),
  );
  return breakSlotsIntoMeetingLengths(open, input.meetingDuration).map(
    ({ start, end }) => ({
      start: start.toISOString(),
      end: end.toISOString(),
    }),
  );
}

export function firstAvailableSlot(
  slots: CalendarAvailabilitySlot[],
): CalendarAvailabilitySlot | null {
  let earliest: CalendarAvailabilitySlot | null = null;
  for (const slot of slots)
    if (!earliest || slot.start < earliest.start) earliest = slot;
  return earliest;
}

function hoursFromClockText(value: unknown): number | undefined {
  if (typeof value !== "string") return undefined;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return undefined;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? hours + minutes / 60 : undefined;
}

export function workingHoursFromPreferences(
  preferences: Record<string, unknown>,
): CalendarWorkingHours | undefined {
  const start = hoursFromClockText(preferences.calendarWorkStart);
  const end = hoursFromClockText(preferences.calendarWorkEnd);
  if (start === undefined || end === undefined || end <= start)
    return undefined;
  const names = preferences.calendarWorkDays;
  if (!Array.isArray(names)) return { start, end };
  const days = [
    ...new Set(
      names.map((name) => WEEKDAYS.indexOf(name)).filter((day) => day >= 0),
    ),
  ].sort((a, b) => a - b);
  return { start, end, days };
}
