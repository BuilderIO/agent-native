/**
 * URL boundaries for the scheduling, availability and meet-with surfaces.
 *
 * Links to `/scheduling/:deepLinkId`, `/scheduling/create`, `/scheduling/manage`,
 * `/availability/:deepLinkId`, `/availability/create` and `/meet-with/:encodedEmail` resolve here
 * and then redirect to the canonical `/home` URL. The calendar uses one URL model (view/date in the
 * path or query, pane state in the query string). Keeping the parsing in one pure module lets the
 * route boundary and its tests share the same rules.
 */

export type CalendarSchedulingCreateType = "one_off" | "recurring";

export interface CalendarSchedulingBoundary {
  kind: "scheduling" | "availability";
  /** Selected link id, or null when the boundary opens the list or a draft. */
  linkId: string | null;
  /** Set when the boundary starts a new link draft. */
  createType: CalendarSchedulingCreateType | null;
}

export interface CalendarMeetWithBoundary {
  kind: "meet-with";
  email: string;
}

/**
 * Event deep link. `/event/:deepLinkId` resolves here and then opens the event through the ordinary
 * Home selection path, since the calendar uses one canonical URL model.
 */
export interface CalendarEventBoundary {
  kind: "event";
  eventId: string;
}

/** `/feedback` opens the in-app feedback dialog. */
export interface CalendarFeedbackBoundary {
  kind: "feedback";
}

export type CalendarRouteBoundary =
  | CalendarSchedulingBoundary
  | CalendarMeetWithBoundary
  | CalendarEventBoundary
  | CalendarFeedbackBoundary;

const CREATE_TYPE_BY_KIND: Record<
  CalendarSchedulingBoundary["kind"],
  CalendarSchedulingCreateType
> = {
  scheduling: "one_off",
  availability: "recurring",
};

/**
 * Valid address for `/meet-with/:email`. The boundary must not enter the
 * participant flow for a value that is not an address, so an invalid link falls
 * through to the ordinary Home fallback instead of opening an empty editor.
 */
const MEET_WITH_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
 * Resolve a scheduling, availability or meet-with URL boundary, or null when the path is not one of
 * them.
 */
export function resolveCalendarRouteBoundary(
  pathname: string,
): CalendarRouteBoundary | null {
  const segments = splitPath(pathname);
  if (!segments || segments.length === 0) return null;
  const [head, ...tail] = segments;

  if (head === "meet-with") {
    if (tail.length !== 1) return null;
    const email = tail[0] ?? "";
    return MEET_WITH_EMAIL_PATTERN.test(email)
      ? { kind: "meet-with", email }
      : null;
  }

  if (head === "feedback") {
    return tail.length === 0 ? { kind: "feedback" } : null;
  }

  if (head === "event") {
    if (tail.length !== 1) return null;
    const eventId = tail[0] ?? "";
    // `create` is the reserved `/event/create` route, not an event id.
    return eventId.length > 0 && eventId !== "create"
      ? { kind: "event", eventId }
      : null;
  }

  if (head !== "scheduling" && head !== "availability") return null;
  if (tail.length > 1) return null;
  const segment = tail[0];
  if (segment === undefined) {
    return { kind: head, linkId: null, createType: null };
  }
  if (segment === "create") {
    return { kind: head, linkId: null, createType: CREATE_TYPE_BY_KIND[head] };
  }
  if (segment === "manage") {
    return { kind: head, linkId: null, createType: null };
  }
  return segment ? { kind: head, linkId: segment, createType: null } : null;
}

/**
 * Build the canonical `/home` URL for a resolved boundary, preserving any
 * existing query string (for example a `?schedulingLinkId=` continuation).
 *
 * Precedence: an explicit selection or creation in the path wins, otherwise a
 * list/manage boundary keeps the incoming query so a continuation
 * (`?schedulingLinkId=`, `?view=`, `?date=`) is not lost.
 */
export function calendarBoundaryHomeUrl(
  boundary: CalendarRouteBoundary,
  search = "",
): string {
  const params = new URLSearchParams(search);
  if (boundary.kind === "meet-with") {
    params.set("meetWith", boundary.email);
  } else if (boundary.kind === "event") {
    // Home already fetches and shows the selected event from `eventId`.
    params.set("eventId", boundary.eventId);
  } else if (boundary.kind === "feedback") {
    params.set("feedback", "1");
  } else {
    params.set("panel", "scheduling");
    if (boundary.linkId) {
      // Path selection is authoritative; a creation request cannot coexist.
      params.set("schedulingLinkId", boundary.linkId);
      params.delete("schedulingCreate");
    } else if (boundary.createType) {
      // Path creation is authoritative; drop any selected-link continuation.
      params.set("schedulingCreate", boundary.createType);
      params.delete("schedulingLinkId");
    }
    // Manage/list boundary: keep the incoming selection/creation query as-is.
  }
  const query = params.toString();
  return `/home${query ? `?${query}` : ""}`;
}

export function calendarDottedDeepLinkServerTarget(
  pathname: string,
  search = "",
): string | null {
  if (pathname.endsWith(".data")) return null;
  const boundary = resolveCalendarRouteBoundary(pathname);
  if (boundary?.kind !== "event" && boundary?.kind !== "meet-with") {
    return null;
  }
  const deepLinkId =
    boundary.kind === "event" ? boundary.eventId : boundary.email;
  return deepLinkId.includes(".")
    ? calendarBoundaryHomeUrl(boundary, search)
    : null;
}
