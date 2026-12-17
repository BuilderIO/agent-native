export const CALENDAR_DEFAULT_HOUR_HEIGHT = 48;
export const CALENDAR_HOUR_DENSITY_STEP = 8;
export const CALENDAR_MIN_HOUR_HEIGHT = 16;
export const CALENDAR_MAX_HOUR_HEIGHT = 208;
const CALENDAR_HOURS_PER_DAY = 24;

export interface CalendarHourDensityBounds {
  min: number;
  max: number;
}

export type CalendarHourDensityAction = "in" | "out" | "reset";

/**
 * The tallest hour the grid allows is fixed. The shortest one is whatever lets
 * the whole day fit the viewport, so a zoomed-out grid never leaves an empty
 * band under midnight.
 */
export function calendarHourDensityBounds(
  viewportHeight: number,
  defaultHourHeight = CALENDAR_DEFAULT_HOUR_HEIGHT,
): CalendarHourDensityBounds {
  const fitHeight = fitHourHeight(viewportHeight);
  return {
    min: Math.min(
      0,
      -Math.ceil((defaultHourHeight - fitHeight) / CALENDAR_HOUR_DENSITY_STEP),
    ),
    max: Math.floor(
      (CALENDAR_MAX_HOUR_HEIGHT - defaultHourHeight) /
        CALENDAR_HOUR_DENSITY_STEP,
    ),
  };
}

export function calendarHourHeight(
  level: number,
  viewportHeight: number,
  defaultHourHeight = CALENDAR_DEFAULT_HOUR_HEIGHT,
): number {
  return Math.max(
    Math.min(
      CALENDAR_MAX_HOUR_HEIGHT,
      defaultHourHeight + level * CALENDAR_HOUR_DENSITY_STEP,
    ),
    fitHourHeight(viewportHeight),
  );
}

export function nextCalendarHourDensityLevel(
  level: number,
  action: CalendarHourDensityAction,
  bounds: CalendarHourDensityBounds,
): number {
  if (action === "reset") return 0;
  const current = Math.min(Math.max(level, bounds.min), bounds.max);
  if (action === "in") return current < bounds.max ? current + 1 : current;
  return current > bounds.min ? current - 1 : current;
}

export function calendarHourDensityShortcutAction(event: {
  code: string;
  key: string;
  shiftKey: boolean;
  altKey: boolean;
}): CalendarHourDensityAction | null {
  if (!event.shiftKey || event.altKey) return null;
  if (event.code === "Period" || event.key === "." || event.key === ">") {
    return "in";
  }
  if (event.code === "Comma" || event.key === "," || event.key === "<") {
    return "out";
  }
  if (event.code === "Digit0" || event.key === "0" || event.key === ")") {
    return "reset";
  }
  return null;
}

function fitHourHeight(viewportHeight: number): number {
  const fit = viewportHeight > 0 ? viewportHeight / CALENDAR_HOURS_PER_DAY : 0;
  return Math.max(fit, CALENDAR_MIN_HOUR_HEIGHT);
}

// The grid owns the viewport measurement and the keyboard controller owns the
// key, so the bounds travel through this one shared cell.
let publishedBounds: CalendarHourDensityBounds | null = null;

export function publishCalendarHourDensityBounds(
  bounds: CalendarHourDensityBounds | null,
) {
  publishedBounds = bounds;
}

export function currentCalendarHourDensityBounds(): CalendarHourDensityBounds | null {
  return publishedBounds;
}
