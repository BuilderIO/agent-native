interface CalendarInitialScrollInput {
  currentMinuteOfDay: number;
  hourHeight: number;
  viewportHeight: number;
  viewportAnchor?: number;
}

export function calendarInitialScrollTop({
  currentMinuteOfDay,
  hourHeight,
  viewportHeight,
  viewportAnchor,
}: CalendarInitialScrollInput) {
  const viewport = Number.isFinite(viewportHeight)
    ? Math.max(0, viewportHeight)
    : 0;
  if (!Number.isFinite(currentMinuteOfDay) || !Number.isFinite(hourHeight))
    return 0;
  const offset =
    viewportAnchor !== undefined && Number.isFinite(viewportAnchor)
      ? viewport * viewportAnchor
      : viewport / 3;
  return (currentMinuteOfDay / 60) * hourHeight - Math.floor(offset);
}

export function calendarStickyBands(scrollArea: HTMLElement): HTMLElement[] {
  return Array.from(scrollArea.children).filter(
    (child): child is HTMLElement =>
      child.classList.contains("calendar-range-head") ||
      child.classList.contains("calendar-all-day-row"),
  );
}

export function calendarHourViewportHeight(scrollArea: HTMLElement): number {
  return calendarStickyBands(scrollArea).reduce(
    (height, band) => height - band.getBoundingClientRect().height,
    scrollArea.clientHeight,
  );
}

export function calendarGridTimeTop(
  scrollArea: HTMLElement,
  { hour, minute }: { hour: number; minute: number },
): number | null {
  const hourHeight = Number.parseFloat(
    scrollArea
      .querySelector<HTMLElement>(".calendar-time-grid")
      ?.style.getPropertyValue("--hour-height") ?? "",
  );
  return Number.isFinite(hourHeight) ? (hour + minute / 60) * hourHeight : null;
}

export function isOutsideScroll(
  scrollTop: number,
  appScrollTop: number | null,
) {
  return appScrollTop !== null && Math.abs(scrollTop - appScrollTop) > 1;
}

export function calendarNowFollowScrollTop({
  scrollTop,
  viewportHeight,
  hourHeight,
  previousMinuteOfDay,
  currentMinuteOfDay,
  newDay,
  userScrolled,
}: {
  scrollTop: number;
  viewportHeight: number;
  hourHeight: number;
  previousMinuteOfDay: number;
  currentMinuteOfDay: number;
  newDay: boolean;
  userScrolled?: boolean;
}): number | null {
  if (userScrolled) return null;
  const offset = (minute: number) => (minute / 60) * hourHeight;
  const viewportBottom = scrollTop + viewportHeight;
  const previous = offset(previousMinuteOfDay);
  if (previous < scrollTop || previous > viewportBottom) return null;
  if (newDay) return 0;
  const ahead = offset(Math.min(currentMinuteOfDay + 60, 24 * 60 - 1));
  if (ahead <= viewportBottom) return null;
  return ahead - viewportHeight + hourHeight;
}

export function calendarInitialScrollDetail(input: {
  minuteOfDay: number;
  hourHeight: number;
  viewportHeight: number;
  headerHeight: number;
  target: number;
  applied: number;
}): string {
  const round = (value: number) =>
    Number.isFinite(value) ? Math.round(value) : -1;
  return [
    `minute=${round(input.minuteOfDay)}`,
    `hour=${round(input.hourHeight)}`,
    `viewport=${round(input.viewportHeight)}`,
    `header=${round(input.headerHeight)}`,
    `target=${round(input.target)}`,
    `applied=${round(input.applied)}`,
  ].join(" ");
}
