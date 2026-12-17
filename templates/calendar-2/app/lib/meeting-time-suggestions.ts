import type { CalendarWorkingHours } from "../../shared/calendar-view-settings";

import {
  dateKeyAtTimeZone,
  zonedWallTimeToTimestamp,
} from "../components/calendar-grid-time-zone";

import { cachedDateTimeFormat } from "./cached-intl";

export interface MeetingBusyInterval {
  /** Inclusive ISO-8601 start of a busy block. */
  start: string;
  /** Exclusive ISO-8601 end of a busy block. */
  end: string;
}

export interface MeetingParticipantSchedule {
  email: string;
  /**
 * Busy blocks for the participant. Empty when the participant's calendar
 * reported no conflicts; `unknown` is set instead when it could not be read.
 */
  busy: MeetingBusyInterval[];
  unknown?: boolean;
}

export interface MeetingTimeWindow {
  /** Inclusive ISO-8601 start of a candidate window. */
  start: string;
  /** Exclusive ISO-8601 end of a candidate window. */
  end: string;
}

export interface MeetingTimeSuggestion {
  startAt: string;
  endAt: string;
  /** Participants with an event overlapping the slot. */
  hardConflictParticipants: string[];
  /** Participants whose adjacent event leaves no gap before or after the slot. */
  softConflictParticipants: string[];
  /** Participants free for the whole slot. */
  availableParticipants: string[];
  /** Participants whose calendar could not be read. */
  unknownParticipants: string[];
}

export interface SuggestMeetingTimesInput {
  windows: MeetingTimeWindow[];
  durationMinutes: number;
  schedules: MeetingParticipantSchedule[];
  maxCount?: number;
  stepMinutes?: number;
  /** Slots starting before this instant are skipped. Defaults to now. */
  notBefore?: string | Date;
  /**
 * Ranks slots inside these local hours ahead of free slots outside them, so a whole-day range does not
 * open with midnight. Slots outside still fill the list when the range has nothing inside.
 */
  workingHours?: {
    timeZone: string;
    startHour?: number;
    endHour?: number;
    periods?: CalendarWorkingHours["periods"];
  };
}

const DEFAULT_STEP_MINUTES = 30;
const DEFAULT_MAX_COUNT = 3;
const DEFAULT_WORKING_START_HOUR = 9;
const DEFAULT_WORKING_END_HOUR = 17;

/** Minutes since local midnight for an instant, or null when the zone cannot be formatted. */
function localMinutes(ms: number, formatter: Intl.DateTimeFormat) {
  const parts = formatter.formatToParts(new Date(ms));
  const hour = Number(parts.find((part) => part.type === "hour")?.value);
  const minute = Number(parts.find((part) => part.type === "minute")?.value);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  return (hour % 24) * 60 + minute;
}

function workingHoursTest(
  workingHours: SuggestMeetingTimesInput["workingHours"],
  durationMs: number,
): ((start: number) => boolean) | null {
  if (!workingHours) return null;
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = cachedDateTimeFormat("en-US", {
      timeZone: workingHours.timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
  } catch {
    // coercion-ok: an unknown zone ranks by conflicts alone, as before working hours existed
    return null;
  }
  if (workingHours.periods) {
    const periods = workingHours.periods;
    const timeZone = workingHours.timeZone;
    const windowCache = new Map<string, { from: number; to: number }[]>();
    return (start) => {
      const day = dateKeyAtTimeZone(start, timeZone);
      let windows = windowCache.get(day);
      if (!windows) {
        const weekday = new Date(day + "T00:00:00Z").getUTCDay();
        windows = periods
          .filter((period) => period.weekday === weekday)
          .map((period) => ({
            from: zonedWallTimeToTimestamp(day, period.start, timeZone),
            to: zonedWallTimeToTimestamp(day, period.end, timeZone),
          }));
        windowCache.set(day, windows);
      }
      return windows.some(
        (window) => window.from <= start && start + durationMs <= window.to,
      );
    };
  }
  const from = (workingHours.startHour ?? DEFAULT_WORKING_START_HOUR) * 60;
  const to = (workingHours.endHour ?? DEFAULT_WORKING_END_HOUR) * 60;
  const durationMinutes = durationMs / 60_000;
  return (start) => {
    const minutes = localMinutes(start, formatter);
    return (
      minutes !== null && minutes >= from && minutes + durationMinutes <= to
    );
  };
}

function parseInstant(value: string): number | null {
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * True when `[start, end)` overlaps `[from, to)` by at least one millisecond.
 */
function overlaps(start: number, end: number, from: number, to: number) {
  return start < to && end > from;
}

/**
 * Rank candidate meeting slots across the given windows from the busy blocks
 * already read for each participant. Pure and deterministic: it makes no
 * provider, model or network call.
 *
 * A slot is a "hard" conflict for a participant whose event overlaps it and a
 * "soft" conflict when an event ends exactly at the slot start or starts
 * exactly at the slot end (a back-to-back booking). Fewer hard conflicts rank
 * first, then slots inside `workingHours`, then fewer soft conflicts, then
 * fewer total conflicts, then the earliest slot.
 */
export function suggestMeetingTimes(
  input: SuggestMeetingTimesInput,
): MeetingTimeSuggestion[] {
  const stepMs =
    Math.max(1, input.stepMinutes ?? DEFAULT_STEP_MINUTES) * 60_000;
  const durationMs = input.durationMinutes * 60_000;
  if (!Number.isFinite(durationMs) || durationMs <= 0) return [];

  const notBefore =
    input.notBefore === undefined
      ? Date.now()
      : input.notBefore instanceof Date
        ? input.notBefore.getTime()
        : (parseInstant(input.notBefore) ?? Date.now());

  const schedules = input.schedules.map((schedule) => ({
    email: schedule.email,
    unknown: schedule.unknown === true,
    busy: schedule.busy
      .map((interval) => ({
        start: parseInstant(interval.start),
        end: parseInstant(interval.end),
      }))
      .filter(
        (interval): interval is { start: number; end: number } =>
          interval.start !== null &&
          interval.end !== null &&
          interval.end > interval.start,
      ),
  }));

  const inWorkingHours = workingHoursTest(input.workingHours, durationMs);
  const outsideHours = new Set<string>();
  const seen = new Set<string>();
  const candidates: MeetingTimeSuggestion[] = [];

  for (const window of input.windows) {
    const windowStart = parseInstant(window.start);
    const windowEnd = parseInstant(window.end);
    if (windowStart === null || windowEnd === null) continue;
    for (
      let start = windowStart;
      start + durationMs <= windowEnd;
      start += stepMs
    ) {
      if (start < notBefore) continue;
      const end = start + durationMs;
      const key = `${start}-${end}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const hard: string[] = [];
      const soft: string[] = [];
      const available: string[] = [];
      const unknown: string[] = [];

      for (const schedule of schedules) {
        if (schedule.unknown) {
          unknown.push(schedule.email);
          continue;
        }
        let hardConflict = false;
        let softConflict = false;
        for (const interval of schedule.busy) {
          if (overlaps(interval.start, interval.end, start, end)) {
            hardConflict = true;
            break;
          }
          if (interval.end === start || interval.start === end) {
            softConflict = true;
          }
        }
        if (hardConflict) hard.push(schedule.email);
        else if (softConflict) soft.push(schedule.email);
        else available.push(schedule.email);
      }

      const startAt = new Date(start).toISOString();
      if (inWorkingHours && !inWorkingHours(start)) outsideHours.add(startAt);
      candidates.push({
        startAt,
        endAt: new Date(end).toISOString(),
        hardConflictParticipants: hard,
        softConflictParticipants: soft,
        availableParticipants: available,
        unknownParticipants: unknown,
      });
    }
  }

  const rank = (suggestion: MeetingTimeSuggestion) => [
    suggestion.hardConflictParticipants.length,
    outsideHours.has(suggestion.startAt) ? 1 : 0,
    suggestion.softConflictParticipants.length,
    suggestion.unknownParticipants.length,
    parseInstant(suggestion.startAt)!,
  ];

  candidates.sort((a, b) => {
    const left = rank(a);
    const right = rank(b);
    for (let index = 0; index < left.length; index += 1) {
      const diff = left[index]! - right[index]!;
      if (diff !== 0) return diff;
    }
    return 0;
  });

  const maxCount = Math.max(0, input.maxCount ?? DEFAULT_MAX_COUNT);
  return candidates.slice(0, maxCount);
}

export interface SuggestFocusBlocksInput extends SuggestMeetingTimesInput {
  bufferMinutes?: number;
}

const DEFAULT_FOCUS_STEP_MINUTES = 15;
const DEFAULT_FOCUS_BUFFER_MINUTES = 15;

interface FocusDayInfo {
  dayKey: string;
  weekend: boolean;
}

function focusDayFormatter(
  timeZone: string | undefined,
): (ms: number) => FocusDayInfo {
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = cachedDateTimeFormat("en-US", {
      timeZone: timeZone ?? "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
    });
  } catch {
    // coercion-ok: an unknown zone falls back to UTC day grouping for focus blocks
    formatter = cachedDateTimeFormat("en-US", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
    });
  }
  return (ms: number) => {
    const parts = formatter.formatToParts(new Date(ms));
    const year = parts.find((part) => part.type === "year")?.value ?? "0000";
    const month = parts.find((part) => part.type === "month")?.value ?? "01";
    const day = parts.find((part) => part.type === "day")?.value ?? "01";
    const weekday = parts.find((part) => part.type === "weekday")?.value ?? "";
    return {
      dayKey: `${year}-${month}-${day}`,
      weekend: weekday === "Sat" || weekday === "Sun",
    };
  };
}

export function suggestFocusBlocks(
  input: SuggestFocusBlocksInput,
): MeetingTimeSuggestion[] {
  const stepMs =
    Math.max(1, input.stepMinutes ?? DEFAULT_FOCUS_STEP_MINUTES) * 60_000;
  const durationMs = input.durationMinutes * 60_000;
  const bufferMs =
    Math.max(0, input.bufferMinutes ?? DEFAULT_FOCUS_BUFFER_MINUTES) * 60_000;
  const maxCount = Math.max(0, input.maxCount ?? DEFAULT_MAX_COUNT);
  if (!Number.isFinite(durationMs) || durationMs <= 0 || maxCount === 0) {
    return [];
  }

  const notBefore =
    input.notBefore === undefined
      ? Date.now()
      : input.notBefore instanceof Date
        ? input.notBefore.getTime()
        : (parseInstant(input.notBefore) ?? Date.now());

  const schedules = input.schedules.map((schedule) => ({
    email: schedule.email,
    unknown: schedule.unknown === true,
    busy: schedule.busy
      .map((interval) => ({
        start: parseInstant(interval.start),
        end: parseInstant(interval.end),
      }))
      .filter(
        (interval): interval is { start: number; end: number } =>
          interval.start !== null &&
          interval.end !== null &&
          interval.end > interval.start,
      ),
  }));
  if (schedules.some((schedule) => schedule.unknown)) return [];

  const inWorkingHours = workingHoursTest(input.workingHours, durationMs);
  const dayInfo = focusDayFormatter(input.workingHours?.timeZone);
  const seen = new Set<string>();

  interface RankedFocusCandidate {
    startMs: number;
    endMs: number;
    dayKey: string;
    weekend: 0 | 1;
    outsideHours: 0 | 1;
    bufferConflicts: number;
    offHalfHour: 0 | 1;
    suggestion: MeetingTimeSuggestion;
  }

  const byDay = new Map<
    string,
    [RankedFocusCandidate, ...RankedFocusCandidate[]]
  >();

  for (const window of input.windows) {
    const windowStart = parseInstant(window.start);
    const windowEnd = parseInstant(window.end);
    if (windowStart === null || windowEnd === null) continue;
    for (
      let start = windowStart;
      start + durationMs <= windowEnd;
      start += stepMs
    ) {
      if (start < notBefore) continue;
      const end = start + durationMs;
      const key = `${start}-${end}`;
      if (seen.has(key)) continue;
      seen.add(key);

      let blocked = false;
      const soft: string[] = [];
      const available: string[] = [];
      let bufferConflicts = 0;

      for (const schedule of schedules) {
        let hardConflict = false;
        let softConflict = false;
        let bufferConflict = false;
        for (const interval of schedule.busy) {
          if (overlaps(interval.start, interval.end, start, end)) {
            hardConflict = true;
            break;
          }
          if (interval.end === start || interval.start === end) {
            softConflict = true;
            bufferConflict = true;
          } else if (
            bufferMs > 0 &&
            ((interval.end > start - bufferMs && interval.end < start) ||
              (interval.start > end && interval.start < end + bufferMs))
          ) {
            bufferConflict = true;
          }
        }
        if (hardConflict) {
          blocked = true;
          break;
        }
        if (softConflict) soft.push(schedule.email);
        else available.push(schedule.email);
        if (bufferConflict) bufferConflicts += 1;
      }

      if (blocked) continue;

      const { dayKey, weekend } = dayInfo(start);
      const outsideHours: 0 | 1 =
        inWorkingHours && !inWorkingHours(start) ? 1 : 0;
      const offHalfHour: 0 | 1 = start % (30 * 60_000) === 0 ? 0 : 1;
      const candidate: RankedFocusCandidate = {
        startMs: start,
        endMs: end,
        dayKey,
        weekend: weekend ? 1 : 0,
        outsideHours,
        bufferConflicts,
        offHalfHour,
        suggestion: {
          startAt: new Date(start).toISOString(),
          endAt: new Date(end).toISOString(),
          hardConflictParticipants: [],
          softConflictParticipants: soft,
          availableParticipants: available,
          unknownParticipants: [],
        },
      };
      const list = byDay.get(dayKey);
      if (list) list.push(candidate);
      else byDay.set(dayKey, [candidate]);
    }
  }

  const compareCandidate = (a: RankedFocusCandidate, b: RankedFocusCandidate) =>
    a.weekend - b.weekend ||
    a.outsideHours - b.outsideHours ||
    a.bufferConflicts - b.bufferConflicts ||
    a.offHalfHour - b.offHalfHour ||
    a.startMs - b.startMs;

  const days = [...byDay.entries()].map(([dayKey, list]) => {
    list.sort(compareCandidate);
    return { dayKey, list, best: list[0] };
  });

  days.sort(
    (a, b) =>
      a.best.weekend - b.best.weekend ||
      a.best.outsideHours - b.best.outsideHours ||
      a.dayKey.localeCompare(b.dayKey),
  );

  const tiers = [
    days.filter((day) => day.best.weekend === 0 && day.best.outsideHours === 0),
    days.filter((day) => day.best.weekend === 0 && day.best.outsideHours === 1),
    days.filter((day) => day.best.weekend === 1),
  ];

  const selected: RankedFocusCandidate[] = [];
  for (const tierDays of tiers) {
    let added = true;
    while (selected.length < maxCount && added) {
      added = false;
      for (const day of tierDays) {
        if (selected.length >= maxCount) break;
        const next = day.list.find(
          (candidate) =>
            (tierDays === tiers[0]
              ? candidate.weekend === 0 && candidate.outsideHours === 0
              : tierDays === tiers[1]
                ? candidate.weekend === 0
                : true) &&
            !selected.some((picked) =>
              overlaps(
                candidate.startMs,
                candidate.endMs,
                picked.startMs,
                picked.endMs,
              ),
            ),
        );
        if (next) {
          selected.push(next);
          added = true;
        }
      }
    }
  }

  selected.sort((a, b) => a.startMs - b.startMs);
  return selected.map((entry) => entry.suggestion);
}
