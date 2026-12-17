import type {
  PublicSchedulingLink,
  SchedulingSlot,
} from "../shared/calendar-booking.js";
import { calendarWallTimeAt } from "../shared/zoned-wall-time.js";

export interface BusyInterval {
  startAt: string;
  endAt: string;
}

export const PUBLIC_BOOKING_SLOT_LIMIT = 300;
export const PUBLIC_BOOKING_MONTH_SLOT_LIMIT = 10_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DURATION_MS = 240 * 60_000;
const MAX_SCAN_DAYS = 400;

export function bookingMonthRange(
  month: string,
  timeZone: string,
): BusyInterval | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/u.test(month)) return null;
  const year = Number(month.slice(0, 4));
  if (year < 1000 || year > 9998) return null;

  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    const [monthYear, monthNumber] = month.split("-").map(Number);
    const nextMonth = new Date(Date.UTC(monthYear!, monthNumber!, 1));
    const nextMonthKey = `${nextMonth.getUTCFullYear()}-${String(
      nextMonth.getUTCMonth() + 1,
    ).padStart(2, "0")}`;
    const startAt = zonedLocalDateStart(`${month}-01`, timeZone);
    const endAt = zonedLocalDateStart(`${nextMonthKey}-01`, timeZone);
    if (!startAt || !endAt || Date.parse(startAt) >= Date.parse(endAt)) {
      return null;
    }
    return { startAt, endAt };
  } catch {
    return null;
  }
}

export function listBookableSlots(input: {
  link: PublicSchedulingLink;
  now: Date;
  busyIntervals: BusyInterval[];
  range?: BusyInterval;
  slotLimit?: number;
}): SchedulingSlot[] {
  const { link, now, busyIntervals } = input;
  if (link.expiresAt && Date.parse(link.expiresAt) <= now.getTime()) return [];
  const slotLimit = input.slotLimit ?? PUBLIC_BOOKING_SLOT_LIMIT;
  if (slotLimit <= 0) return [];
  const earliestStart = new Date(
    now.getTime() + (link.minimumNoticeMinutes ?? 0) * 60_000,
  );
  const configuredHorizon =
    link.maximumWindowDays === null
      ? null
      : new Date(now.getTime() + link.maximumWindowDays * DAY_MS);
  const rangeStart = input.range ? Date.parse(input.range.startAt) : null;
  const rangeEnd = input.range ? Date.parse(input.range.endAt) : null;
  if (
    (rangeStart !== null && !Number.isFinite(rangeStart)) ||
    (rangeEnd !== null && !Number.isFinite(rangeEnd)) ||
    (rangeStart !== null && rangeEnd !== null && rangeStart >= rangeEnd)
  ) {
    throw new RangeError("Invalid public booking slot range.");
  }
  if (rangeEnd !== null && earliestStart.getTime() >= rangeEnd) return [];

  const candidateStart =
    rangeStart === null
      ? earliestStart
      : new Date(Math.max(earliestStart.getTime(), rangeStart));
  const candidateHorizon =
    rangeEnd === null
      ? configuredHorizon
      : new Date(
          Math.min(
            configuredHorizon?.getTime() ?? Infinity,
            rangeEnd + MAX_DURATION_MS,
          ),
        );
  const isFree = (slot: SchedulingSlot) =>
    !busyIntervals.some((busy) => overlaps(slot, busy));
  const candidates =
    link.availabilityType === "one_off"
      ? oneOffCandidates(link, candidateStart, candidateHorizon)
      : recurringCandidates(
          link,
          candidateStart,
          candidateHorizon,
          slotLimit,
          isFree,
        );

  return candidates
    .filter((slot) => {
      const startAt = Date.parse(slot.startAt);
      const endAt = Date.parse(slot.endAt);
      return (
        startAt >= earliestStart.getTime() &&
        (rangeStart === null || startAt >= rangeStart) &&
        (rangeEnd === null || startAt < rangeEnd) &&
        (configuredHorizon === null || endAt <= configuredHorizon.getTime()) &&
        !busyIntervals.some((busy) => overlaps(slot, busy))
      );
    })
    .slice(0, slotLimit);
}

export function overlaps(left: BusyInterval, right: BusyInterval): boolean {
  return (
    Date.parse(left.startAt) < Date.parse(right.endAt) &&
    Date.parse(left.endAt) > Date.parse(right.startAt)
  );
}

function oneOffCandidates(
  link: PublicSchedulingLink,
  earliestStart: Date,
  horizon: Date | null,
): SchedulingSlot[] {
  if (!link.oneOffStartAt || !link.oneOffEndAt) return [];
  const durationMs = link.durationMinutes * 60_000;
  const availabilityStart = Date.parse(link.oneOffStartAt);
  const availabilityEnd = Date.parse(link.oneOffEndAt);
  const firstStart =
    availabilityStart +
    Math.max(
      0,
      Math.ceil((earliestStart.getTime() - availabilityStart) / durationMs),
    ) *
      durationMs;
  const latestEnd = Math.min(availabilityEnd, horizon?.getTime() ?? Infinity);
  const slots: SchedulingSlot[] = [];
  for (
    let start = firstStart;
    start + durationMs <= latestEnd;
    start += durationMs
  ) {
    slots.push({
      startAt: new Date(start).toISOString(),
      endAt: new Date(start + durationMs).toISOString(),
    });
  }
  return slots;
}

function recurringCandidates(
  link: PublicSchedulingLink,
  earliestStart: Date,
  horizon: Date | null,
  slotLimit: number,
  isFree: (slot: SchedulingSlot) => boolean = () => true,
): SchedulingSlot[] {
  const firstDate = localDateFor(earliestStart, link.timeZone);
  const duration = link.durationMinutes;
  const slots: SchedulingSlot[] = [];

  const weeklyWindows = [...link.weeklyAvailability].sort(
    (left, right) =>
      left.weekday - right.weekday ||
      left.startTime.localeCompare(right.startTime),
  );
  const weeklySlotCount = weeklyWindows.reduce(
    (total, window) =>
      total +
      Math.floor(
        (toMinutes(window.endTime) - toMinutes(window.startTime)) / duration,
      ),
    0,
  );
  if (weeklySlotCount === 0) return [];

  for (
    let dayOffset = 0;
    slots.length < slotLimit && dayOffset <= MAX_SCAN_DAYS;
    dayOffset++
  ) {
    if (
      horizon &&
      Date.parse(`${addLocalDays(firstDate, dayOffset)}T00:00:00.000Z`) >
        horizon.getTime() + DAY_MS
    ) {
      break;
    }
    const date = addLocalDays(firstDate, dayOffset);
    const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
    for (const window of weeklyWindows) {
      if (window.weekday !== weekday) continue;
      const windowStart = toMinutes(window.startTime);
      const windowEnd = toMinutes(window.endTime);
      for (
        let startMinute = windowStart;
        startMinute + duration <= windowEnd;
        startMinute += duration
      ) {
        const startAt = zonedLocalTimeToIso(
          date,
          fromMinutes(startMinute),
          link.timeZone,
        );
        const endAt = zonedLocalTimeToIso(
          date,
          fromMinutes(startMinute + duration),
          link.timeZone,
        );
        if (!startAt || !endAt) continue;
        const startMs = Date.parse(startAt);
        const endMs = Date.parse(endAt);
        if (
          startMs < earliestStart.getTime() ||
          (horizon && endMs > horizon.getTime()) ||
          endMs - startMs !== duration * 60_000
        ) {
          continue;
        }
        if (!isFree({ startAt, endAt })) continue;
        slots.push({ startAt, endAt });
      }
    }
  }

  return slots.sort(
    (left, right) => Date.parse(left.startAt) - Date.parse(right.startAt),
  );
}

function localDateFor(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  return `${values.year}-${values.month}-${values.day}`;
}

function addLocalDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year!, month! - 1, day! + days))
    .toISOString()
    .slice(0, 10);
}

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours! * 60 + minutes!;
}

function fromMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function zonedLocalTimeToIso(
  date: string,
  time: string,
  timeZone: string,
): string | null {
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  const desired = Date.UTC(year!, month! - 1, day!, hours!, minutes!);
  let timestamp = desired;

  for (let attempt = 0; attempt < 4; attempt++) {
    const actual = calendarWallTimeAt(timestamp, timeZone);
    const represented = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
    );
    const correction = desired - represented;
    if (correction === 0) break;
    timestamp += correction;
  }

  const resolved = new Date(timestamp);
  const actual = calendarWallTimeAt(resolved, timeZone);
  if (
    actual.year !== year ||
    actual.month !== month ||
    actual.day !== day ||
    actual.hour !== hours ||
    actual.minute !== minutes
  ) {
    return null;
  }
  return resolved.toISOString();
}

export function zonedLocalDateStart(
  date: string,
  timeZone: string,
): string | null {
  for (let minute = 0; minute < 180; minute++) {
    const resolved = zonedLocalTimeToIso(date, fromMinutes(minute), timeZone);
    if (resolved) return resolved;
  }
  return null;
}
