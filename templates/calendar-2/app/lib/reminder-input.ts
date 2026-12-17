import type { CalendarEventReminder } from "@shared/types";

import { scanNumberWords } from "./number-unit-scan";

export const MAX_EVENT_REMINDERS = 5;
export const MAX_REMINDER_MINUTES = 672 * 60;

const durationUnits = [
  {
    unit: "minutes",
    seconds: 60,
    names: ["m", "mi", "min", "mins", "minu", "minut", "minute", "minutes"],
  },
  {
    unit: "hours",
    seconds: 3600,
    names: ["h", "hr", "ho", "hou", "hour", "hours"],
  },
  { unit: "days", seconds: 86400, names: ["d", "da", "day", "days"] },
  {
    unit: "weeks",
    seconds: 604800,
    names: ["w", "we", "wee", "week", "weeks"],
  },
] as const;

export const timedReminderSuggestions: CalendarEventReminder[] = [
  0, 5, 10, 30, 60,
].map((minutes) => ({ method: "popup", minutes }));

export const allDayReminderSuggestions: CalendarEventReminder[] = [
  0, 1, 2, 3, 7,
].map((days) => ({ method: "popup", minutes: days * 24 * 60 }));

// "1h30", "90", "2 days" and "1:30" all resolve to candidate durations; a bare
// number is read once per unit shorter than any unit already typed.
export function parseReminderDurations(input: string) {
  const typedColon = input.includes(":");
  const clock = input.match(/^\s*(\d+):(\d+):(\d+)\s*$/);
  if (clock && Number(clock[3]) !== 0) return [];
  const text = (clock ? `${clock[1]}h${clock[2]}m` : input)
    .replace(":", "h")
    .replace(",", ".")
    .replace(/[^0-9a-zA-Z.]/g, "");
  const typed: { seconds: number; value: number }[] = [];
  let bareNumber = 0;
  for (const { number, word } of scanNumberWords(text)) {
    const value = parseFloat(number);
    if (Number.isNaN(value)) continue;
    const unit = durationUnits.find(({ names }) =>
      (names as readonly string[]).includes(word.toLowerCase()),
    );
    if (!unit) {
      bareNumber ||= value;
    } else if (!typed.some(({ seconds }) => seconds === unit.seconds)) {
      typed.push({ seconds: unit.seconds, value });
    }
  }
  typed.sort((a, b) => a.seconds - b.seconds);
  const typedTotal = typed.reduce(
    (total, { seconds, value }) => total + seconds * value,
    0,
  );
  let candidates: { seconds: number; confidence: number }[] = [];
  if (typed.length > 0 && !bareNumber) {
    candidates = [{ seconds: typedTotal, confidence: 1 }];
  } else if (bareNumber) {
    const shortest = typed[0];
    candidates = durationUnits
      .filter(({ seconds }) => (shortest ? seconds < shortest.seconds : true))
      .map(({ seconds }) => ({
        seconds: typedTotal + seconds * bareNumber,
        confidence: typed.length > 0 ? 1 : 0.25,
      }));
  }
  return typedColon
    ? candidates.map((candidate) => ({ ...candidate, confidence: 0.25 }))
    : candidates;
}

export function suggestReminders(input: string): CalendarEventReminder[] {
  return (
    parseReminderDurations(input)
      .map(({ seconds }) => Math.round(seconds) / 60)
      // The save action requires WHOLE minutes (manage-event:.number.int), so a sub-minute suggestion such
      // as `1.5m` was a choice the picker offered and the action rejected (CEN-calendar-2-043). Only whole
      // minutes are offered; the input is not silently rounded, because rounding would save a reminder the user
      // did not ask for. `1.5h`, `1h30` and `1:30` are 90 whole minutes and still appear.
      .filter(
        (minutes) =>
          Number.isInteger(minutes) &&
          minutes >= 1 &&
          minutes <= MAX_REMINDER_MINUTES,
      )
      .map((minutes) => ({ method: "popup", minutes }))
  );
}

export function sameReminders(
  first: CalendarEventReminder[],
  second: CalendarEventReminder[],
) {
  if (first.length !== second.length) return false;
  const order = (items: CalendarEventReminder[]) =>
    [...items].sort(
      (a, b) => a.minutes - b.minutes || a.method.localeCompare(b.method),
    );
  const left = order(first);
  const right = order(second);
  return left.every(
    (reminder, index) =>
      reminder.method === right[index]!.method &&
      reminder.minutes === right[index]!.minutes,
  );
}
