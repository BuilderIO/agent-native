import type { CalendarEventReminder } from "./types";

export function hasDuplicateReminders(
  reminders: readonly CalendarEventReminder[] | undefined,
): boolean {
  if (!reminders) return false;
  const seen = new Set<string>();
  for (const { method, minutes } of reminders) {
    const key = `${method}:${minutes}`;
    if (seen.has(key)) return true;
    seen.add(key);
  }
  return false;
}
