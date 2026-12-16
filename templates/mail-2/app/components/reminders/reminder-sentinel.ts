export const SOMEDAY_REMINDER_MS = 4e12;

export function isSomedayReminderAt(value: string | null | undefined): boolean {
  if (!value) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && timestamp >= SOMEDAY_REMINDER_MS;
}
