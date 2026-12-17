const YEAR_PATTERN = /^\/year\/([1-9]\d{3})\/?$/;

export function calendarYearFromPath(pathname: string): number | null {
  const match = YEAR_PATTERN.exec(pathname);
  return match ? Number(match[1]) : null;
}

export function calendarYearPath(year: number): string {
  return `/year/${year}`;
}
