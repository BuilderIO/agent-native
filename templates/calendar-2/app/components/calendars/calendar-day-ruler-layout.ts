const LEADING_GUTTER_WIDTH = 26;
const TIME_ZONE_TRACK_WIDTH = 46;

export function getDayTimeZoneRulerLayout(
  timeZoneCount: number,
  leadingGutterWidth = LEADING_GUTTER_WIDTH,
) {
  return {
    width: leadingGutterWidth + TIME_ZONE_TRACK_WIDTH * timeZoneCount,
    columns: Array.from(
      { length: timeZoneCount },
      (_, index) =>
        `${TIME_ZONE_TRACK_WIDTH + (index === 0 ? leadingGutterWidth : 0)}px`,
    ).join(" "),
  };
}

export function weekDayColumns(dayCount: number, rulerWidth: number) {
  const lastColumn = "minmax(16px, 1fr)";
  if (dayCount <= 1) return lastColumn;
  return `repeat(${dayCount - 1}, max(16px, round(up, calc((100% - ${rulerWidth}px) / ${dayCount}), 1px))) ${lastColumn}`;
}
