import {
  getRuntime,
  isTransportFailure,
  listMailCalendarAccounts,
} from "./google-calendar-events.js";

export type CalendarRsvpErrorCode =
  | "calendar_not_connected"
  | "calendar_event_not_found"
  | "calendar_not_attendee"
  | "calendar_write_not_granted"
  | "calendar_rate_limited"
  | "calendar_network_error"
  | "calendar_provider_unavailable"
  | "calendar_invalid_response"
  | "calendar_connection_lookup_failed";

export class CalendarRsvpError extends Error {
  constructor(
    message: string,
    readonly errorCode: CalendarRsvpErrorCode,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = "CalendarRsvpError";
  }
}

export type CalendarRsvpResponse = "accepted" | "tentative" | "declined";
export type CalendarRsvpScope = "this" | "all";

export interface CalendarRsvpInput {
  /** The mailbox the invite arrived in; its calendar is the one answered. */
  accountEmail: string;
  /** The invite's iCalUID. */
  uid: string;
  response: CalendarRsvpResponse;
  /** "this" answers only the invited occurrence of a recurring event. */
  scope: CalendarRsvpScope;
  /** Start of the invited occurrence, used to find it inside a series. */
  occurrenceStart?: string | undefined;
}

type Envelope = {
  ok: boolean;
  status: number;
  truncated: boolean;
  json: unknown;
};

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

async function request(
  account: { connectionId: string; accountEmail: string },
  call: {
    method: "GET" | "PATCH";
    path: string;
    query?: Record<string, string | number | boolean>;
    body?: unknown;
  },
): Promise<Envelope> {
  let result: unknown;
  try {
    result = await getRuntime().executeRequest({
      provider: "google_calendar",
      ...call,
      connectionId: account.connectionId,
      accountId: account.accountEmail,
      maxBytes: 2 * 1024 * 1024,
    });
  } catch (error) {
    if (isTransportFailure(error)) {
      throw new CalendarRsvpError(
        "Could not reach Google Calendar. Check your connection and try again.",
        "calendar_network_error",
        502,
      );
    }
    throw new CalendarRsvpError(
      "Google Calendar is temporarily unavailable. Try again shortly.",
      "calendar_provider_unavailable",
      502,
    );
  }
  const response = record(record(result)?.response);
  if (
    !response ||
    typeof response.status !== "number" ||
    typeof response.ok !== "boolean" ||
    typeof response.truncated !== "boolean"
  ) {
    throw new CalendarRsvpError(
      "Google Calendar returned an invalid response.",
      "calendar_invalid_response",
      502,
    );
  }
  const envelope: Envelope = {
    ok: response.ok,
    status: response.status,
    truncated: response.truncated,
    json: response.json,
  };
  if (envelope.status === 401 || envelope.status === 403) {
    const body = JSON.stringify(envelope.json ?? "");
    if (/ratelimit|quota/i.test(body)) throw rateLimited();
    throw new CalendarRsvpError(
      "Reconnect Google Calendar and allow editing events to answer invites.",
      "calendar_write_not_granted",
      403,
    );
  }
  if (envelope.status === 429) throw rateLimited();
  if (envelope.status === 404 || envelope.status === 410) return envelope;
  if (!envelope.ok || envelope.status < 200 || envelope.status >= 300) {
    throw new CalendarRsvpError(
      "Google Calendar is temporarily unavailable. Try again shortly.",
      "calendar_provider_unavailable",
      502,
    );
  }
  if (envelope.truncated) {
    throw new CalendarRsvpError(
      "Google Calendar returned a truncated response. Try again.",
      "calendar_invalid_response",
      502,
    );
  }
  return envelope;
}

function rateLimited() {
  return new CalendarRsvpError(
    "Google Calendar is temporarily rate limited. Try again shortly.",
    "calendar_rate_limited",
    429,
  );
}

function notFound() {
  return new CalendarRsvpError(
    "Could not find this event on your calendar.",
    "calendar_event_not_found",
    404,
  );
}

function items(envelope: Envelope): Record<string, unknown>[] {
  const list = record(envelope.json)?.items;
  if (envelope.status !== 200 || !Array.isArray(list)) return [];
  return list.flatMap((entry) => {
    const item = record(entry);
    return item && typeof item.id === "string" ? [item] : [];
  });
}

export interface CalendarRsvpResult {
  eventId: string;
  response: CalendarRsvpResponse;
  scope: CalendarRsvpScope;
  recurring: boolean;
}

type CalendarRsvpTarget = Omit<CalendarRsvpInput, "response">;

async function resolveInviteTarget(
  viewerEmail: string,
  input: CalendarRsvpTarget,
) {
  let accounts: Awaited<ReturnType<typeof listMailCalendarAccounts>>;
  try {
    accounts = await listMailCalendarAccounts(viewerEmail);
  } catch {
    throw new CalendarRsvpError(
      "Could not check the Google Calendar connection. Try again shortly.",
      "calendar_connection_lookup_failed",
      503,
    );
  }
  const mailbox = input.accountEmail.trim().toLowerCase();
  const account = accounts.find(
    ({ accountEmail, status }) =>
      status === "connected" && accountEmail.trim().toLowerCase() === mailbox,
  );
  if (!account) {
    throw new CalendarRsvpError(
      "Connect Google Calendar for this account to answer invites.",
      "calendar_not_connected",
      409,
    );
  }

  const found = items(
    await request(account, {
      method: "GET",
      path: "/calendars/primary/events",
      query: { iCalUID: input.uid, showDeleted: false },
    }),
  );
  const series = found.find((item) => Array.isArray(item.recurrence));
  const recurring =
    series !== undefined ||
    found.some((item) => typeof item.recurringEventId === "string");
  let target = found[0];
  if (!target) throw notFound();
  if (recurring && input.scope === "all") {
    const masterId =
      series?.id ??
      (typeof target.recurringEventId === "string"
        ? target.recurringEventId
        : undefined);
    target = found.find((item) => item.id === masterId) ?? target;
  } else if (recurring && series) {
    // Patching the series for a "this event" answer would silently answer
    // every occurrence, so an occurrence that cannot be located is a failure.
    const start = new Date(input.occurrenceStart ?? Number.NaN);
    if (Number.isNaN(start.getTime())) throw notFound();
    const instances = items(
      await request(account, {
        method: "GET",
        path: `/calendars/primary/events/${encodeURIComponent(String(series.id))}/instances`,
        query: {
          timeMin: start.toISOString(),
          timeMax: new Date(start.getTime() + 1000).toISOString(),
          maxResults: 1,
        },
      }),
    );
    const instance = instances[0];
    if (!instance) throw notFound();
    target = instance;
  }

  const attendees = Array.isArray(target.attendees) ? target.attendees : [];
  const selfIndex = attendees.findIndex((entry) => {
    const attendee = record(entry);
    return (
      attendee?.self === true ||
      (typeof attendee?.email === "string" &&
        attendee.email.trim().toLowerCase() === mailbox)
    );
  });
  if (selfIndex === -1) {
    throw new CalendarRsvpError(
      "You are not an attendee of this event.",
      "calendar_not_attendee",
      409,
    );
  }
  return { account, target, recurring, attendees, selfIndex };
}

export async function readCalendarInviteResponse(
  viewerEmail: string,
  input: CalendarRsvpTarget,
): Promise<CalendarRsvpResponse | null> {
  const { attendees, selfIndex } = await resolveInviteTarget(
    viewerEmail,
    input,
  );
  const status = record(attendees[selfIndex])?.responseStatus;
  return status === "accepted" ||
    status === "tentative" ||
    status === "declined"
    ? status
    : null;
}

export async function respondToCalendarInvite(
  viewerEmail: string,
  input: CalendarRsvpInput,
): Promise<CalendarRsvpResult> {
  const { account, target, recurring, attendees, selfIndex } =
    await resolveInviteTarget(viewerEmail, input);
  const next = attendees.map((entry, index) =>
    index === selfIndex
      ? { ...record(entry), responseStatus: input.response }
      : entry,
  );
  const patched = await request(account, {
    method: "PATCH",
    path: `/calendars/primary/events/${encodeURIComponent(String(target.id))}`,
    query: { sendUpdates: "all" },
    body: { attendees: next },
  });
  if (patched.status === 404 || patched.status === 410) throw notFound();
  return {
    eventId: String(target.id),
    response: input.response,
    scope: input.scope,
    recurring,
  };
}
