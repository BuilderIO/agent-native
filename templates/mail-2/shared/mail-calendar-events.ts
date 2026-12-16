import { z } from "zod";

export const CALENDAR_READ_SCOPE_PREFIX =
  "https://www.googleapis.com/auth/calendar";
export const CALENDAR_CONNECT_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.readonly",
  // Answering an invite patches the viewer's own attendee entry.
  "https://www.googleapis.com/auth/calendar.events",
] as const;

export const CALENDAR_MAX_WINDOW_MS = 8 * 24 * 60 * 60 * 1000;

export const CalendarEventsInputSchema = z
  .object({
    timeMin: z.string().datetime({ offset: true }),
    timeMax: z.string().datetime({ offset: true }),
    /** Keep events the viewer declined, marked `declined`; off by default. */
    includeDeclined: z
      .union([
        z.boolean(),
        z.enum(["true", "false"]).transform((v) => v === "true"),
      ])
      .optional(),
    includeSecondaryCalendars: z
      .union([
        z.boolean(),
        z.enum(["true", "false"]).transform((v) => v === "true"),
      ])
      .optional(),
  })
  .strict()
  .refine(
    ({ timeMin, timeMax }) => {
      const span = Date.parse(timeMax) - Date.parse(timeMin);
      return span > 0 && span <= CALENDAR_MAX_WINDOW_MS;
    },
    { message: "timeMax must be after timeMin by at most 8 days." },
  );

export const CalendarListEntrySchema = z
  .object({
    id: z.string().min(1),
    summary: z.string(),
    accountEmail: z.string().email(),
    primary: z.boolean().optional(),
    selected: z.boolean().optional(),
    backgroundColor: z.string().optional(),
    accessRole: z.string().optional(),
  })
  .strict();

export type CalendarListEntry = z.infer<typeof CalendarListEntrySchema>;

const CalendarEventSchema = z
  .object({
    id: z.string().min(1),
    title: z.string(),
    /** ISO instant, or a YYYY-MM-DD date when `allDay`. */
    startAt: z.string().min(1),
    /** ISO instant, or the exclusive YYYY-MM-DD end date when `allDay`. */
    endAt: z.string().min(1),
    allDay: z.boolean(),
    location: z.string().optional(),
    meetingUrl: z.string().optional(),
    /** The viewer declined this event; only present when declined events were requested. */
    declined: z.boolean().optional(),
    /** The viewer organized the event, so they may edit or delete it. */
    canModify: z.boolean().optional(),
    /** Provider event type when it is not an ordinary event (birthday, focusTime, ...). */
    eventType: z.string().min(1).optional(),
    /** The event's iCalUID, which `respond-to-calendar-invite` identifies it by. */
    iCalUid: z.string().min(1).optional(),
    /** The event belongs to a recurring series. */
    recurring: z.boolean().optional(),
    /** The viewer's own answer; present only when the viewer is an attendee. */
    myResponse: z
      .enum(["needsAction", "accepted", "tentative", "declined"])
      .optional(),
    accountEmail: z.string().email(),
    calendarId: z.string().min(1).optional(),
    backgroundColor: z.string().optional(),
  })
  .strict();

export const CalendarEventsResultSchema = z
  .object({
    status: z.enum([
      "connected",
      "not_connected",
      "needs_reauth",
      "partial_grant",
    ]),
    accounts: z.array(
      z
        .object({ accountEmail: z.string().email(), status: z.string() })
        .strict(),
    ),
    calendars: z.array(CalendarListEntrySchema).optional(),
    events: z.array(CalendarEventSchema),
    /** Connected accounts whose events could not be read for this window. */
    failedAccounts: z.array(z.string().email()),
  })
  .strict();

export type CalendarEvent = z.infer<typeof CalendarEventSchema>;
export type CalendarEventsResult = z.infer<typeof CalendarEventsResultSchema>;

export function hasCalendarReadScope(scopes: readonly string[] | undefined) {
  return (scopes ?? []).some(
    (scope) =>
      scope.startsWith(`${CALENDAR_READ_SCOPE_PREFIX}.`) ||
      scope === CALENDAR_READ_SCOPE_PREFIX,
  );
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

const CONFERENCING_HOSTS = [
  "zoom.us",
  "meet.google.com",
  "teams.microsoft.com",
  "teams.live.com",
  "webex.com",
];

function isConferencingUrl(url: string): boolean {
  if (!URL.canParse(url)) return false;
  const host = new URL(url).hostname.toLowerCase();
  return CONFERENCING_HOSTS.some(
    (candidate) => host === candidate || host.endsWith(`.${candidate}`),
  );
}

function meetingUrlFromDescription(
  description: string | undefined,
): string | undefined {
  if (!description) return undefined;
  for (const match of description.matchAll(/https?:\/\/[^\s<>"']+/gu)) {
    const url = match[0];
    if (isConferencingUrl(url)) return url;
  }
  return undefined;
}

function meetingUrlOf(raw: Record<string, unknown>): string | undefined {
  const hangout = text(raw.hangoutLink);
  if (hangout) return hangout;
  const entryPoints = record(raw.conferenceData)?.entryPoints;
  if (Array.isArray(entryPoints)) {
    for (const entry of entryPoints) {
      const point = record(entry);
      if (point?.entryPointType === "video" && text(point.uri)) {
        return text(point.uri);
      }
    }
  }
  return meetingUrlFromDescription(text(raw.description));
}

function isDeclinedByViewer(raw: Record<string, unknown>): boolean {
  const attendees = raw.attendees;
  if (!Array.isArray(attendees)) return false;
  return attendees.some((entry) => {
    const attendee = record(entry);
    return attendee?.self === true && attendee.responseStatus === "declined";
  });
}

function viewerResponseOf(
  raw: Record<string, unknown>,
): CalendarEvent["myResponse"] {
  if (!Array.isArray(raw.attendees)) return undefined;
  for (const entry of raw.attendees) {
    const attendee = record(entry);
    if (attendee?.self !== true) continue;
    const status = attendee.responseStatus;
    return status === "accepted" ||
      status === "tentative" ||
      status === "declined"
      ? status
      : "needsAction";
  }
  return undefined;
}

/** Google marks `organizer.self` on events the viewer's calendar owns. */
function isOrganizedByViewer(raw: Record<string, unknown>): boolean {
  return record(raw.organizer)?.self === true;
}

/**
 * Mail-derived events are never editable, and birthday events reject edits to
 * most fields and to single occurrences, so both stay read-only. Focus time,
 * out of office and working location events accept organizer edits.
 */
const READ_ONLY_EVENT_TYPES = new Set(["fromGmail", "birthday"]);

function isEditableByViewer(raw: Record<string, unknown>): boolean {
  const eventType = text(raw.eventType);
  if (eventType && READ_ONLY_EVENT_TYPES.has(eventType)) return false;
  return isOrganizedByViewer(raw);
}

/**
 * Maps one provider event onto the day-grid shape. Returns null for events
 * that must not be drawn (cancelled, declined by the viewer); throws when the
 * payload has no usable start/end so a bad response is never drawn as "empty".
 */
export function mapProviderCalendarEvent(
  value: unknown,
  accountEmail: string,
  options: {
    includeDeclined?: boolean;
    calendarId?: string;
    isPrimaryCalendar?: boolean;
    backgroundColor?: string;
  } = {},
): CalendarEvent | null {
  const raw = record(value);
  const id = text(raw?.id);
  if (!raw || !id) throw new Error("Calendar event is missing an id.");
  const declined = isDeclinedByViewer(raw);
  if (raw.status === "cancelled" || (declined && !options.includeDeclined))
    return null;

  const start = record(raw.start);
  const end = record(raw.end);
  const allDay = !text(start?.dateTime) && !!text(start?.date);
  const startAt = allDay ? text(start?.date) : text(start?.dateTime);
  const endAt = allDay ? text(end?.date) : text(end?.dateTime);
  if (!startAt || !endAt) {
    throw new Error("Calendar event is missing its start or end time.");
  }
  const location = text(raw.location);
  const meetingUrl = meetingUrlOf(raw);
  const iCalUid = text(raw.iCalUID);
  const eventType = text(raw.eventType);
  const myResponse = viewerResponseOf(raw);
  const calendarId = options.calendarId;
  const isSecondary =
    Boolean(calendarId) &&
    calendarId !== "primary" &&
    options.isPrimaryCalendar !== true;
  return {
    id:
      isSecondary && calendarId
        ? `${accountEmail}:${encodeURIComponent(calendarId)}:${id}`
        : `${accountEmail}:${id}`,
    title: text(raw.summary) ?? "",
    startAt,
    endAt,
    allDay,
    ...(location ? { location } : {}),
    ...(meetingUrl ? { meetingUrl } : {}),
    ...(declined ? { declined: true } : {}),
    ...(!isSecondary && isEditableByViewer(raw) ? { canModify: true } : {}),
    ...(eventType && eventType !== "default" ? { eventType } : {}),
    ...(iCalUid ? { iCalUid } : {}),
    ...(text(raw.recurringEventId) || Array.isArray(raw.recurrence)
      ? { recurring: true }
      : {}),
    ...(myResponse ? { myResponse } : {}),
    accountEmail,
    ...(options.calendarId ? { calendarId: options.calendarId } : {}),
    ...(options.backgroundColor
      ? { backgroundColor: options.backgroundColor }
      : {}),
  };
}
