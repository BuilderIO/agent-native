import { z } from "zod";

import { EVENT_TITLE_MAX_LENGTH } from "./event-title";

export const OPEN_EDITOR_MAX_ATTENDEES = 25;
const MAX_TEXT_CHARS = EVENT_TITLE_MAX_LENGTH;
export const OPEN_EDITOR_DESCRIPTION_MAX_CHARS = 5000;

/**
 * What the open event editor holds right now, edits not yet saved included. Timed events carry
 * ISO instants; all-day events carry YYYY-MM-DD dates with an exclusive end. A time still being
 * typed is null, never a stale saved value.
 */
export const openEditorStateSchema = z.object({
  eventId: z.string().nullable(),
  isDraft: z.boolean(),
  dirty: z.boolean(),
  calendarId: z.string(),
  eventType: z.enum([
    "event",
    "availabilityHold",
    "focusTime",
    "outOfOffice",
    "birthday",
  ]),
  title: z.string().max(MAX_TEXT_CHARS),
  description: z.string().max(OPEN_EDITOR_DESCRIPTION_MAX_CHARS),
  startAt: z.string().nullable(),
  endAt: z.string().nullable(),
  allDay: z.boolean(),
  timeZone: z.string().nullable(),
  location: z.string().max(MAX_TEXT_CHARS),
  attendees: z.array(z.string()).max(OPEN_EDITOR_MAX_ATTENDEES),
  attendeesTruncated: z.boolean().optional(),
});

export type OpenEditorState = z.infer<typeof openEditorStateSchema>;

export function clipOpenEditorText(value: string): string {
  return value.length > MAX_TEXT_CHARS ? value.slice(0, MAX_TEXT_CHARS) : value;
}

export function clipOpenEditorDescription(value: string): string {
  return value.length > OPEN_EDITOR_DESCRIPTION_MAX_CHARS
    ? value.slice(0, OPEN_EDITOR_DESCRIPTION_MAX_CHARS)
    : value;
}
