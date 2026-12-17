/**
 * Which explanation a path the shell cannot open carries.
 *
 * Every path is resolved through one navigation reaction per route, and each reports the reason it
 * could not finish before the shell lands on its default period. Those reactions throw a specific
 * message, and the caller shows a fallback title above it:
 *
 * - day, week and month: an unreadable date throws `invalidDate` ("Invalid date") under
 * `openingDateFailed` ("Opening date failed").
 * - the optional-date catch-all `/:year?/:month?/:day?`: a path that cannot be read as a date
 * throws `invalidPath` ("Invalid path") under `routeNotFound` ("Route not found").
 * - meet-with: a link with no usable address throws `meetingParticipantNotFound` ("Meeting
 * participant not found") under `meetWithFailed` ("Meet with failed").
 *
 * The event reaction (`invalidEventId` under `openingEventFailed`) is unreachable here, so this
 * helper renders none of that copy: see the required parameter note below.
 *
 * The classification follows the route that actually matches, not the reaction that would have run
 * had the path been well formed. The event and meet-with routes take a required parameter, so a
 * bare `/event` or `/meet-with` matches neither route and falls through to the optional-date
 * catch-all, reporting "Route not found" / "Invalid path". A path with more segments than a
 * boundary route takes (`/scheduling/create/extra-segment`, `/availability/a/b`, `/event/a/b`,
 * `/feedback/extra`) falls through the same way. This app keeps one canonical calendar URL model,
 * so boundary shapes resolve as boundaries and redirect Home. The shapes no boundary claims are
 * what this helper explains, and it does not guess at shapes no route is meant to receive. The same
 * required parameter means no path reaches the event reaction: a bare `/event` belongs to the
 * catch-all, and `/event/<one segment>` is the event route, which shows its own surface or error
 * rather than this toast.
 */
import { resolveCalendarRouteBoundary } from "./calendar-route-boundaries";

export interface CalendarLinkExplanation {
  /** Stable id so a second navigation replaces the first toast instead of stacking. */
  id: string;
  titleKey: string;
  messageKey: string;
}

const MEET_WITH_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DATE_CATCH_ALL_EXPLANATION: CalendarLinkExplanation = {
  id: "unreadable-calendar-path",
  titleKey: "calendarStudio.routeNotFound",
  messageKey: "calendarStudio.invalidPath",
};

/**
 * A one-segment `/meet-with/<value>` matches the route's required parameter, so that reaction runs
 * and its own copy is what the user sees.
 */
const MEET_WITH_EXPLANATION: CalendarLinkExplanation = {
  id: "unreadable-meet-with-link",
  titleKey: "calendarStudio.meetWithFailed",
  messageKey: "calendarStudio.meetingParticipantNotFound",
};

const MISSING_EVENT_EXPLANATION: CalendarLinkExplanation = {
  id: "unreadable-event-link",
  titleKey: "calendarStudio.openingEventFailed",
  messageKey: "calendarStudio.eventNotFound",
};

function splitPath(pathname: string): string[] | null {
  const raw = pathname.split("/").filter((segment) => segment.length > 0);
  const decoded: string[] = [];
  for (const segment of raw) {
    try {
      decoded.push(decodeURIComponent(segment).trim());
    } catch {
      return null;
    }
  }
  return decoded;
}

/**
 * Returns the explanation for a path the optional-date catch-all received, or
 * null when the path is one the shell handles elsewhere.
 */
export function calendarLinkExplanation(
  pathname: string,
): CalendarLinkExplanation | null {
  const segments = splitPath(pathname);
  if (!segments) return DATE_CATCH_ALL_EXPLANATION;
  if (segments.length === 0) return null;

  // A boundary the shell can open is not this catch-all's to explain. Asking the
  // resolver itself keeps the two from ever disagreeing about who owns a shape.
  if (resolveCalendarRouteBoundary(pathname)) return null;

  const [head, ...tail] = segments;

  // `/meet-with/<one segment>` matches the route even when the value is not a
  // usable address (the boundary resolver refuses that one), so it keeps the
  // Meet with copy. Bare or over-long meet-with paths do not match the route.
  if (head === "meet-with" && tail.length === 1) {
    const email = tail[0] ?? "";
    if (MEET_WITH_EMAIL_PATTERN.test(email)) return null;
    return MEET_WITH_EXPLANATION;
  }

  if (head === "event") {
    if (tail.length === 1) return null;
    if (tail.length === 0) return MISSING_EVENT_EXPLANATION;
  }

  return DATE_CATCH_ALL_EXPLANATION;
}
