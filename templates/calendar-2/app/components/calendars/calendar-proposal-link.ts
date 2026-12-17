import type { CalendarEvent } from "@shared/types";

/** Whether the viewer is an invited guest the provider lets propose a different time. */
export function canGuestProposeNewTime(
  event: Pick<CalendarEvent, "provider"> &
    Partial<
      Pick<
        CalendarEvent,
        "allDay" | "attendees" | "organizerSelf" | "eventType"
      >
    >,
): boolean {
  const selfAttendee = event.attendees?.find((attendee) => attendee.self);
  return (
    event.provider === "google_calendar" &&
    !event.allDay &&
    (event.attendees?.filter((attendee) => !attendee.organizer).length ?? 0) <=
      200 &&
    Boolean(selfAttendee) &&
    !(event.organizerSelf ?? selfAttendee?.organizer) &&
    event.eventType !== "fromGmail" &&
    event.eventType !== "focusTime" &&
    event.eventType !== "outOfOffice"
  );
}

export function calendarProposalLink(
  viewerLink: string | undefined,
): string | undefined {
  if (!viewerLink || !URL.canParse(viewerLink)) return undefined;
  const viewer = new URL(viewerLink);
  const knownPage =
    (viewer.hostname === "calendar.google.com" &&
      ["/event", "/calendar/event"].includes(viewer.pathname)) ||
    (viewer.hostname === "www.google.com" &&
      viewer.pathname === "/calendar/event");
  if (
    !knownPage ||
    viewer.protocol !== "https:" ||
    viewer.port ||
    viewer.username ||
    viewer.password ||
    viewer.hash ||
    [...viewer.searchParams.keys()].some(
      (key) => !["eid", "authuser", "ctz"].includes(key),
    ) ||
    viewer.searchParams.getAll("eid").length !== 1 ||
    viewer.searchParams.getAll("authuser").length > 1
  )
    return undefined;
  const eventToken = viewer.searchParams.get("eid");
  if (
    !eventToken ||
    eventToken.length > 4096 ||
    !/^[A-Za-z0-9+/_-]+={0,2}$/.test(eventToken)
  )
    return undefined;
  const account = viewer.searchParams.get("authuser");
  if (
    account !== null &&
    !/^(?:0|[1-9][0-9]{0,2})$/.test(account) &&
    !/^[^\s@/\\?#:]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$/.test(account)
  )
    return undefined;
  const destination = new URL(
    "https://calendar.google.com/u/0/r/proposetime/" +
      encodeURIComponent(eventToken),
  );
  if (account !== null) destination.searchParams.set("authuser", account);
  return destination.href;
}
