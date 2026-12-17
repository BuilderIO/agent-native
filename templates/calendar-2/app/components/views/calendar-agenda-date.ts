import { formatLocaleWeekdayMonthDay } from "@/lib/calendar-date-label";
import { parseDateKey } from "@/lib/calendar-dates";

export function formatAgendaDayHeading(key: string, locale?: string): string {
  const day = parseDateKey(key);
  if (!day) throw new Error(`Invalid agenda date: ${key}`);

  return formatLocaleWeekdayMonthDay(
    new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), 12)),
    { locale, timeZone: "UTC" },
  );
}
