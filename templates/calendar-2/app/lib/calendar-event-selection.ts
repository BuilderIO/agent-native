export { isCalendarEventEditable } from "@shared/calendar-event-editable";

export function shouldDismissEventPopover(
  currentEventId: string | undefined,
  clickedEventId: string,
): boolean {
  return currentEventId === clickedEventId;
}
