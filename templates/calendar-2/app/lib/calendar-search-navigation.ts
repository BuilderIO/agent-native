import {
  calendarDatePath,
  readCalendarLocation,
} from "./calendar-location-state";

export function calendarSearchHref(
  currentSearch: string,
  query: string,
): string {
  const params = new URLSearchParams(currentSearch);
  const previousQuery = params.get("q") ?? "";
  params.delete("panel");
  params.delete("schedulingLinkId");
  if (query !== previousQuery) params.delete("eventId");
  if (query) params.set("q", query);
  else params.delete("q");

  const search = params.toString();
  return `/search${search ? `?${search}` : ""}`;
}

export function calendarSearchExitHref(currentSearch: string): string {
  const params = new URLSearchParams(currentSearch);
  params.delete("q");
  params.delete("panel");
  params.delete("schedulingLinkId");

  const location = readCalendarLocation("/search", params.toString());
  const path =
    location.view && location.date
      ? calendarDatePath(location.view, location.date)
      : null;
  if (path) {
    params.delete("view");
    params.delete("date");
    const search = params.toString();
    return `${path}${search ? `?${search}` : ""}`;
  }

  const search = params.toString();
  return `/home${search ? `?${search}` : ""}`;
}

export function calendarSearchEscapeHref(currentSearch: string): string | null {
  if (new URLSearchParams(currentSearch).get("q")) return null;
  return calendarSearchExitHref(currentSearch);
}

export function calendarEventFromSearchHref(
  currentSearch: string,
  event: { date: string; id: string },
): string {
  const params = new URLSearchParams(currentSearch);
  params.delete("panel");
  params.delete("schedulingLinkId");
  params.set("date", event.date);
  params.set("eventId", event.id);

  const search = params.toString();
  return `/${search ? `?${search}` : ""}`;
}

/**
 * A week view aligns its first column to this date, so a revealed week result
 * must land on the event's own day. The day after the event pushes it into the
 * previous, hidden week, where the grid cannot select or scroll to it.
 */
export function calendarSearchRevealDate({
  eventDate,
  selectedDateKey,
  changeDate,
}: {
  eventDate: string;
  selectedDateKey: string;
  changeDate: boolean;
}): string {
  return changeDate ? eventDate : selectedDateKey;
}

export function calendarBackToSearchHref(currentSearch: string): string {
  const params = new URLSearchParams(currentSearch);
  params.delete("eventId");
  params.delete("panel");
  params.delete("schedulingLinkId");
  const search = params.toString();
  return `/search${search ? `?${search}` : ""}`;
}

export function calendarSearchResultsVisible({
  pathname,
  query,
  inputPending,
  eventSelected,
}: {
  pathname: string;
  query: string;
  inputPending: boolean;
  eventSelected: boolean;
}): boolean {
  if (eventSelected && pathname !== "/search") return false;
  return query.length > 0 || inputPending;
}
