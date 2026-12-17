import {
  calendarEventWindowCovers,
  type CalendarEventWindowRange,
} from "./calendar-event-window.js";

/**
 * The widest upcoming-meeting threshold the settings contract allows (8 hours). The strip only
 * needs events up to its threshold, so a grid window that reaches this far past now already
 * carries every row the strip can show and the strip may read through it.
 */
export const CALENDAR_UPCOMING_MAX_THRESHOLD_MS = 8 * 60 * 60 * 1000;

export type CalendarUpcomingReadWindow = Readonly<{
  range: CalendarEventWindowRange;
  sharesEventRead: boolean;
}>;

function coversUntil(
  outer: CalendarEventWindowRange,
  inner: CalendarEventWindowRange,
  untilMs: number,
): boolean {
  if (
    !calendarEventWindowCovers(outer, {
      ...inner,
      to: new Date(untilMs).toISOString(),
    })
  ) {
    return false;
  }
  return true;
}

/**
 * The upcoming-meetings strip reads the same `list-events` action as the grid, and each read
 * fans out to one provider call per visible calendar. Requesting the grid's own window reuses
 * its cache entry, so one load costs one fan-out instead of two.
 *
 * The grid window has to be identical to share a cache entry, so it qualifies only when it
 * carries every row the strip can select: it must start at or before the strip window and reach
 * past now by the largest threshold the settings allow. That is true for the week view and for
 * the day view's overscan window, and false when the user is looking at another week, where the
 * two windows are genuinely different reads and the strip keeps its own range.
 */
export function selectCalendarUpcomingReadWindow(
  eventReadRange: CalendarEventWindowRange,
  upcomingRange: CalendarEventWindowRange,
  nowMs: number = Date.now(),
): CalendarUpcomingReadWindow {
  const coversUseful = coversUntil(
    eventReadRange,
    upcomingRange,
    nowMs + CALENDAR_UPCOMING_MAX_THRESHOLD_MS,
  );
  if (coversUseful) {
    return {
      range: eventReadRange,
      sharesEventRead: true,
    };
  }
  return {
    range: upcomingRange,
    sharesEventRead: false,
  };
}
