import type { CalendarViewMode } from "./calendar-dates";

export function calendarCreateHref(
  search: string,
  context?: { date: string; view: CalendarViewMode },
): string {
  const params = new URLSearchParams(search);
  params.delete("eventId");
  params.delete("panel");
  params.delete("schedulingLinkId");
  params.delete("q");
  // Dated routes keep these values in their path, so the create route must
  // carry the resolved values explicitly instead of falling back to today.
  if (context) {
    params.set("date", context.date);
    params.set("view", context.view);
  }
  const query = params.toString();
  return `/event/create${query ? `?${query}` : ""}`;
}
