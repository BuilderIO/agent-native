export function formatCalendarHourLabel(formatted: string): string {
  return /(?:^|\s)[AP]M(?:\s|$)/.test(formatted)
    ? formatted.toLowerCase()
    : formatted;
}
