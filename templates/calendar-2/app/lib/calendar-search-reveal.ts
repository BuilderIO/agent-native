import type { CalendarEvent } from "@shared/types";

/**
 * The search result the person picked carries its event, so the grid can draw it before the week's
 * `list-events` answer lands. Without the reveal, selecting a result on another week painted nothing
 * until the whole week read returned.
 */
export function calendarEventsWithSearchReveal(
  events: CalendarEvent[] | undefined,
  selectedSearchEvent: CalendarEvent | undefined,
  selectedEventId: string | undefined,
): CalendarEvent[] {
  const base = events ?? [];
  if (
    !selectedSearchEvent ||
    !selectedEventId ||
    selectedSearchEvent.id !== selectedEventId ||
    base.some((event) => event.id === selectedSearchEvent.id)
  ) {
    return base;
  }
  return [...base, selectedSearchEvent];
}
