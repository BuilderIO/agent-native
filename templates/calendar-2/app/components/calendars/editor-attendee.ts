import type { CalendarEventAttendeeInput } from "@shared/types";

/**
 * The editor keeps one record per attendee. Beside the fields a write carries it
 * holds the identity the saved event knows — you, a room, the organizer — so the
 * save path can tell which person it is naming.
 */
export type EditorAttendee = CalendarEventAttendeeInput & {
  self?: boolean;
  resource?: boolean;
  organizer?: boolean;
};

/**
 * The editor's record for an attendee the saved event already carries. Identity
 * flags come along: dropping them made a save read the reader as another guest
 * and a booked room as a person.
 */
export function editorAttendeeFromSaved(
  attendee: EditorAttendee,
): EditorAttendee {
  return {
    email: attendee.email,
    ...(attendee.displayName ? { displayName: attendee.displayName } : {}),
    ...(attendee.optional !== undefined ? { optional: attendee.optional } : {}),
    ...(attendee.responseStatus
      ? { responseStatus: attendee.responseStatus }
      : {}),
    ...(attendee.self ? { self: true } : {}),
    ...(attendee.resource ? { resource: true } : {}),
    ...(attendee.organizer ? { organizer: true } : {}),
  };
}

/** A room or resource calendar, the way the account lists it. */
const RESOURCE_EMAIL = /@resource\.calendar\.google\.com$/i;

/**
 * The editor's record for a person or a room chosen from the participant picker, or typed into it.
 * A room keeps `resource`, because a resource receives no email and confirmations never name one.
 * The address itself decides that, so a room reached from recents (which carries no flag) or typed
 * by hand is still recognised.
 */
export function editorAttendeeFromSuggestion(suggestion: {
  email: string;
  displayName?: string;
  resource?: boolean;
}): EditorAttendee {
  const email = suggestion.email.trim().toLowerCase();
  return {
    email,
    ...(suggestion.displayName ? { displayName: suggestion.displayName } : {}),
    ...(suggestion.resource || RESOURCE_EMAIL.test(email)
      ? { resource: true }
      : {}),
  };
}
