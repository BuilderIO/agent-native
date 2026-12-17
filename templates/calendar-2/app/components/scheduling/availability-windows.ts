import type { SchedulingWindow } from "@shared/calendar-scheduling";

export const MAX_SCHEDULING_WINDOWS = 21;

export function canAddSchedulingWindow(windows: readonly SchedulingWindow[]) {
  return windows.length < MAX_SCHEDULING_WINDOWS;
}

const WINDOW_LENGTH_MINUTES = 60;
const GAP_LENGTH_MINUTES = 60;
const DEFAULT_START_MINUTES = 9 * 60;
const DEFAULT_END_MINUTES = 17 * 60;
const LAST_VALID_END_MINUTES = 23 * 60 + 59;

export function replaceWeekdayWindows(
  current: readonly SchedulingWindow[],
  weekday: number,
  replacement: readonly SchedulingWindow[],
) {
  return [
    ...current.filter((window) => window.weekday !== weekday),
    ...replacement.map((window) => ({ ...window, weekday })),
  ].sort(
    (left, right) =>
      left.weekday - right.weekday ||
      left.startTime.localeCompare(right.startTime) ||
      left.endTime.localeCompare(right.endTime),
  );
}

export function nextAvailableWindow(
  windows: readonly SchedulingWindow[],
  weekday: number,
): SchedulingWindow | null {
  if (
    !canAddSchedulingWindow(windows) ||
    invalidAvailabilityWeekdays(windows).has(weekday)
  ) {
    return null;
  }

  const dayWindows = windows
    .filter((window) => window.weekday === weekday)
    .map((window) => ({
      start: minutesOfDay(window.startTime),
      end: minutesOfDay(window.endTime),
    }));

  if (dayWindows.length === 0) {
    return {
      weekday,
      startTime: formatTime(DEFAULT_START_MINUTES),
      endTime: formatTime(DEFAULT_END_MINUTES),
    };
  }

  const latestEnd = Math.max(...dayWindows.map(({ end }) => end!));
  const start = latestEnd + GAP_LENGTH_MINUTES;
  const end = start + WINDOW_LENGTH_MINUTES;
  if (end > LAST_VALID_END_MINUTES) return null;

  return {
    weekday,
    startTime: formatTime(start),
    endTime: formatTime(end),
  };
}

export function invalidAvailabilityWeekdays(
  windows: readonly SchedulingWindow[],
) {
  const invalid = new Set<number>();
  const byWeekday = new Map<number, Array<{ start: number; end: number }>>();

  for (const window of windows) {
    const start = minutesOfDay(window.startTime);
    const end = minutesOfDay(window.endTime);
    if (start === null || end === null || start >= end) {
      invalid.add(window.weekday);
      continue;
    }
    const dayWindows = byWeekday.get(window.weekday) ?? [];
    dayWindows.push({ start, end });
    byWeekday.set(window.weekday, dayWindows);
  }

  for (const [weekday, dayWindows] of byWeekday) {
    dayWindows.sort((left, right) => left.start - right.start);
    for (let index = 1; index < dayWindows.length; index += 1) {
      if (dayWindows[index]!.start < dayWindows[index - 1]!.end) {
        invalid.add(weekday);
        break;
      }
    }
  }

  return invalid;
}

function minutesOfDay(value: string) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function formatTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
