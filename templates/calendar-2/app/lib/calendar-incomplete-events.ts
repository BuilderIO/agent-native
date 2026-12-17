/**
 * Whether the calendar should warn that events could not all be loaded.
 *
 * The warning floats over the calendar grid, so only the grid's own window may
 * raise it. The upcoming-meeting prefetch is a secondary read over a different
 * window (today); its failure or partial coverage must not claim the whole
 * calendar is incomplete, which is what made the toast appear intermittently or
 * stick around (team-QA row 571). The secondary signals stay in the input so a
 * call site can name them, but they never raise this grid-wide warning; its own
 * retry still runs.
 */
export function calendarEventsIncomplete(input: {
  eventQueryError: boolean;
  hasCalendarData: boolean;
  unreadableEvents?: number | undefined;
  coverageComplete?: boolean | undefined;
  awaitingRead?: boolean | undefined;
  upcomingIncomplete?: boolean;
  upcomingError?: boolean;
}): boolean {
  return Boolean(
    (input.eventQueryError && input.hasCalendarData) ||
    input.unreadableEvents ||
    (input.coverageComplete === false && !input.awaitingRead),
  );
}
