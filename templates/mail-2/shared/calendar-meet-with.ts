import { angleBracketAddress } from "./angle-address.js";
import { isValidRecipientAddress } from "./mail-recipient.js";

/**
 * The Calendar "Meet With" sidebar state, shared by the UI and the agent surface. Its attendees and
 * find-time fields are stored together under one application-state key.
 */
export const CALENDAR_MEET_WITH_APP_STATE_KEY = "calendar-meet-with";

/** Source `Oq = [15, 30, 45, 60]`. */
export const CALENDAR_MEET_WITH_DURATIONS = [15, 30, 45, 60] as const;

/** Source `findTimeMeetingDuration || 30`. */
export const DEFAULT_CALENDAR_MEET_WITH_DURATION = 30;

export interface CalendarMeetWithAttendee {
  email: string;
}

export interface CalendarMeetWithSnapshot {
  attendees: CalendarMeetWithAttendee[];
  findTime: { meetingDuration: number } | null;
}

export const EMPTY_CALENDAR_MEET_WITH_SNAPSHOT: CalendarMeetWithSnapshot = {
  attendees: [],
  findTime: null,
};

/**
 * Split a pasted attendee string on separators only, never on the spaces inside `Name <email>`.
 * Quotes and angle brackets are respected so a display name that contains a separator is kept
 * whole. Semicolons are accepted alongside commas for the same field.
 */
export function splitAttendeeEmails(value: string): string[] {
  const parts: string[] = [];
  let current = "";
  let quote = false;
  let angle = false;
  for (let index = 0; index < value.length; index++) {
    const character = value[index];
    if (character === '"' && quote) {
      quote = false;
    } else if (
      character === '"' &&
      current.trim() === "" &&
      value.indexOf('"', index + 1) !== -1
    ) {
      quote = true;
    } else if (!quote && character === "<") {
      angle = value.indexOf(">", index + 1) !== -1;
    } else if (!quote && character === ">") {
      angle = false;
    } else if (!quote && !angle && (character === "," || character === ";")) {
      parts.push(current);
      current = "";
      continue;
    }
    current += character;
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

/**
 * Read the email out of one attendee token: `Name <email>` yields the address, and a bare address
 * yields itself. A token with no address returns null, so it is not a valid attendee.
 */
export function parseAttendeeEmail(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const email = (angleBracketAddress(trimmed) ?? trimmed).trim();
  return isValidRecipientAddress(email) ? email : null;
}

function isValidMeetingDuration(value: unknown): value is number {
  return (
    Number.isInteger(value) &&
    (value as number) >= 1 &&
    (value as number) <= 600
  );
}

/** Keep only the fields the surface owns, so a stale value can never break it. */
export function sanitizeCalendarMeetWithSnapshot(
  value: unknown,
): CalendarMeetWithSnapshot {
  if (!value || typeof value !== "object") {
    return EMPTY_CALENDAR_MEET_WITH_SNAPSHOT;
  }
  const record = value as Record<string, unknown>;
  const attendees = Array.isArray(record.attendees)
    ? record.attendees
        .map((attendee) =>
          attendee &&
          typeof attendee === "object" &&
          typeof (attendee as { email?: unknown }).email === "string"
            ? { email: (attendee as { email: string }).email }
            : null,
        )
        .filter((attendee): attendee is CalendarMeetWithAttendee =>
          Boolean(attendee),
        )
    : [];
  const findTime = record.findTime;
  const meetingDuration =
    findTime &&
    typeof findTime === "object" &&
    isValidMeetingDuration(
      (findTime as { meetingDuration?: unknown }).meetingDuration,
    )
      ? (findTime as { meetingDuration: number }).meetingDuration
      : null;
  return {
    attendees,
    findTime: meetingDuration === null ? null : { meetingDuration },
  };
}
