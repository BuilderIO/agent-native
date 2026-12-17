import type { CalendarColor } from "@shared/types";

export function calendarColorLabel(
  t: (key: string) => string,
  color: CalendarColor,
): string {
  return t(
    `calendarStudio.color${color.charAt(0).toUpperCase()}${color.slice(1)}`,
  );
}
