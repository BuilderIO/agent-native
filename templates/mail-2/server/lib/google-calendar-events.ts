import {
  createProviderApiRuntime,
  type ProviderApiRuntime,
} from "@agent-native/core/provider-api";
import { getCredentialContext } from "@agent-native/core/server";
import {
  listWorkspaceConnections,
  listWorkspaceConnectionsForApp,
  type WorkspaceConnectionForApp,
} from "@agent-native/core/workspace-connections";
import { z } from "zod";

import {
  hasCalendarReadScope,
  mapProviderCalendarEvent,
  type CalendarEvent,
  type CalendarEventsResult,
  type CalendarListEntry,
} from "../../shared/mail-calendar-events.js";

const APP_ID = "mail-2";
const PAGE_SIZE = 250;
const MAX_PAGES = 4;
const SECONDARY_CALENDAR_CONCURRENCY = 4;

export type CalendarReadErrorCode =
  | "calendar_paused"
  | "calendar_rate_limited"
  | "calendar_provider_unavailable"
  | "calendar_network_error"
  | "calendar_invalid_response"
  | "calendar_truncated"
  | "calendar_write_needs_reauth"
  | "calendar_event_not_found"
  | "calendar_event_not_connected"
  | "calendar_connection_lookup_failed";

export class CalendarReadError extends Error {
  constructor(
    message: string,
    readonly errorCode: CalendarReadErrorCode,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = "CalendarReadError";
  }
}

/** Provider rejected the token or scope: the account must be reconnected. */
class CalendarReauthRequired extends Error {}

let runtime: ProviderApiRuntime | undefined;
export function getRuntime(): ProviderApiRuntime {
  runtime ??= createProviderApiRuntime({
    appId: APP_ID,
    providerIds: ["google_calendar"],
    getCredentialContext,
  });
  return runtime;
}

const EnvelopeSchema = z
  .object({
    response: z
      .object({
        ok: z.boolean(),
        status: z.number().int(),
        truncated: z.boolean(),
        json: z.unknown().optional(),
      })
      .passthrough(),
  })
  .passthrough();

const EventsPageSchema = z
  .object({
    items: z.array(z.unknown()).optional(),
    nextPageToken: z.string().optional(),
  })
  .passthrough();

const CalendarListItemSchema = z
  .object({
    id: z.string().min(1),
    summary: z.string().optional(),
    summaryOverride: z.string().optional(),
    primary: z.boolean().optional(),
    selected: z.boolean().optional(),
    hidden: z.boolean().optional(),
    deleted: z.boolean().optional(),
    backgroundColor: z.string().optional(),
    accessRole: z.string().optional(),
  })
  .passthrough();

const CalendarListPageSchema = z
  .object({
    items: z.array(CalendarListItemSchema).optional(),
    nextPageToken: z.string().optional(),
  })
  .passthrough();

const FreeBusyIntervalSchema = z
  .object({ start: z.string(), end: z.string() })
  .passthrough();

const FreeBusySchema = z
  .object({
    calendars: z
      .record(
        z.string(),
        z
          .object({
            busy: z.array(FreeBusyIntervalSchema).optional(),
            errors: z.array(z.unknown()).optional(),
          })
          .passthrough(),
      )
      .optional(),
  })
  .passthrough();

export type CalendarAccount = {
  accountEmail: string;
  connectionId: string;
  status: "connected" | "needs_reauth" | "partial_grant";
};

export interface AttendeeBusyInterval {
  start: string;
  end: string;
}

export interface AttendeeBusyResult {
  /** Merged busy intervals across every attendee whose calendar was readable. */
  busy: AttendeeBusyInterval[];
  /** Attendees Google would not share busy information for. */
  unavailable: string[];
}

export function isTransportFailure(error: unknown): boolean {
  const seen = new Set<unknown>();
  let current: unknown = error;
  while (current && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    const { name, cause } = current as { name?: unknown; cause?: unknown };
    if (
      name === "AbortError" ||
      name === "TimeoutError" ||
      name === "TypeError"
    )
      return true;
    current = cause;
  }
  return false;
}

/**
 * The viewer's own Google Calendar accounts granted to this app. Mailbox and
 * calendar data are private to the member who authorized the connection, so
 * grants made by other members are never listed.
 */
export async function listMailCalendarAccounts(
  viewerEmail: string,
): Promise<CalendarAccount[]> {
  let connections: WorkspaceConnectionForApp[];
  let stored: Awaited<ReturnType<typeof listWorkspaceConnections>>;
  try {
    [connections, stored] = await Promise.all([
      listWorkspaceConnectionsForApp({
        appId: APP_ID,
        provider: "google_calendar",
      }),
      listWorkspaceConnections({ provider: "google_calendar" }),
    ]);
  } catch {
    throw new CalendarReadError(
      "Could not check the Google Calendar connection. Try again shortly.",
      "calendar_connection_lookup_failed",
      503,
    );
  }
  const storedStatus = new Map(stored.map(({ id, status }) => [id, status]));
  const viewer = viewerEmail.trim().toLowerCase();
  const accounts: CalendarAccount[] = [];
  for (const connection of connections) {
    const accountEmail = connection.accountId?.trim();
    if (!accountEmail) continue;
    if (
      connection.explicitGrant?.grantedByEmail.trim().toLowerCase() !== viewer
    )
      continue;
    const healthy =
      (storedStatus.get(connection.id) ?? connection.status) === "connected" &&
      hasCalendarReadScope(connection.scopes) &&
      hasCalendarReadScope(connection.explicitGrant.scopes);
    const { missingScopes } = connection.config;
    const partial = Array.isArray(missingScopes) && missingScopes.length > 0;
    accounts.push({
      accountEmail,
      connectionId: connection.id,
      status: healthy
        ? "connected"
        : partial
          ? "partial_grant"
          : "needs_reauth",
    });
  }
  return accounts;
}

async function listCalendarEventsForPath(
  account: CalendarAccount,
  calendarPathId: string,
  calendarMeta: {
    calendarId?: string;
    isPrimaryCalendar?: boolean;
    backgroundColor?: string;
  },
  window: { timeMin: string; timeMax: string; includeDeclined?: boolean },
): Promise<CalendarEvent[]> {
  const events: CalendarEvent[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    let result: unknown;
    try {
      result = await getRuntime().executeRequest({
        provider: "google_calendar",
        method: "GET",
        path: `/calendars/${calendarPathId}/events`,
        query: {
          timeMin: window.timeMin,
          timeMax: window.timeMax,
          singleEvents: true,
          orderBy: "startTime",
          maxResults: PAGE_SIZE,
          ...(pageToken ? { pageToken } : {}),
        },
        connectionId: account.connectionId,
        accountId: account.accountEmail,
        maxBytes: 2 * 1024 * 1024,
      });
    } catch (error) {
      if (error instanceof CalendarReadError) throw error;
      if (isTransportFailure(error)) {
        throw new CalendarReadError(
          "Could not reach Google Calendar. Check your connection and try again.",
          "calendar_network_error",
          502,
        );
      }
      throw new CalendarReadError(
        "Google Calendar is temporarily unavailable. Try again shortly.",
        "calendar_provider_unavailable",
        502,
      );
    }
    const envelope = EnvelopeSchema.safeParse(result);
    if (!envelope.success) throw invalidResponse();
    const response = envelope.data.response;
    if (response.status === 401 || response.status === 403) {
      const body = JSON.stringify(response.json ?? "");
      if (/ratelimit|quota/i.test(body)) {
        throw rateLimited();
      }
      if (/accessNotConfigured|SERVICE_DISABLED/.test(body)) {
        throw new CalendarReadError(
          "Google Calendar is temporarily unavailable. Try again shortly.",
          "calendar_provider_unavailable",
          502,
        );
      }
      throw new CalendarReauthRequired();
    }
    if (response.status === 429) throw rateLimited();
    if (!response.ok || response.status < 200 || response.status >= 300) {
      throw new CalendarReadError(
        "Google Calendar is temporarily unavailable. Try again shortly.",
        "calendar_provider_unavailable",
        502,
      );
    }
    if (response.truncated) {
      throw new CalendarReadError(
        "Google Calendar returned a truncated response. Try again.",
        "calendar_truncated",
        502,
      );
    }
    const body = EventsPageSchema.safeParse(response.json);
    if (!body.success) throw invalidResponse();
    try {
      for (const item of body.data.items ?? []) {
        const event = mapProviderCalendarEvent(item, account.accountEmail, {
          includeDeclined: window.includeDeclined === true,
          ...calendarMeta,
        });
        if (event) events.push(event);
      }
    } catch {
      throw invalidResponse();
    }
    pageToken = body.data.nextPageToken;
    if (!pageToken) return events;
  }
  throw new CalendarReadError(
    "This day has more events than can be shown. Narrow the window.",
    "calendar_truncated",
    502,
  );
}

async function listAccountCalendarEntries(
  account: CalendarAccount,
): Promise<CalendarListEntry[]> {
  const entries: CalendarListEntry[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    let result: unknown;
    try {
      result = await getRuntime().executeRequest({
        provider: "google_calendar",
        method: "GET",
        path: "/users/me/calendarList",
        query: {
          maxResults: PAGE_SIZE,
          showHidden: false,
          ...(pageToken ? { pageToken } : {}),
        },
        connectionId: account.connectionId,
        accountId: account.accountEmail,
        maxBytes: 2 * 1024 * 1024,
      });
    } catch (error) {
      if (error instanceof CalendarReadError) throw error;
      if (isTransportFailure(error)) {
        throw new CalendarReadError(
          "Could not reach Google Calendar. Check your connection and try again.",
          "calendar_network_error",
          502,
        );
      }
      throw new CalendarReadError(
        "Google Calendar is temporarily unavailable. Try again shortly.",
        "calendar_provider_unavailable",
        502,
      );
    }
    const envelope = EnvelopeSchema.safeParse(result);
    if (!envelope.success) throw invalidResponse();
    const response = envelope.data.response;
    if (response.status === 401 || response.status === 403) {
      const body = JSON.stringify(response.json ?? "");
      if (/ratelimit|quota/i.test(body)) throw rateLimited();
      if (/accessNotConfigured|SERVICE_DISABLED/.test(body)) {
        throw new CalendarReadError(
          "Google Calendar is temporarily unavailable. Try again shortly.",
          "calendar_provider_unavailable",
          502,
        );
      }
      throw new CalendarReauthRequired();
    }
    if (response.status === 429) throw rateLimited();
    if (!response.ok || response.status < 200 || response.status >= 300) {
      throw new CalendarReadError(
        "Google Calendar is temporarily unavailable. Try again shortly.",
        "calendar_provider_unavailable",
        502,
      );
    }
    if (response.truncated) {
      throw new CalendarReadError(
        "Google Calendar returned a truncated response. Try again.",
        "calendar_truncated",
        502,
      );
    }
    const parsed = CalendarListPageSchema.safeParse(response.json);
    if (!parsed.success) throw invalidResponse();
    for (const item of parsed.data.items ?? []) {
      if (item.hidden === true || item.deleted === true) continue;
      if (!item.primary && item.selected === false) continue;
      entries.push({
        id: item.primary ? "primary" : item.id,
        summary:
          item.summaryOverride?.trim() ||
          item.summary?.trim() ||
          (item.primary ? account.accountEmail : item.id),
        accountEmail: account.accountEmail,
        ...(item.primary ? { primary: true } : {}),
        ...(item.selected !== undefined ? { selected: item.selected } : {}),
        ...(item.backgroundColor
          ? { backgroundColor: item.backgroundColor }
          : {}),
        ...(item.accessRole ? { accessRole: item.accessRole } : {}),
      });
    }
    pageToken = parsed.data.nextPageToken;
    if (!pageToken) return entries;
  }
  throw new CalendarReadError(
    "Google Calendar returned a truncated response. Try again.",
    "calendar_truncated",
    502,
  );
}

async function listAccountEvents(
  account: CalendarAccount,
  window: {
    timeMin: string;
    timeMax: string;
    includeDeclined?: boolean;
    includeSecondaryCalendars?: boolean;
  },
): Promise<{
  events: CalendarEvent[];
  calendars: CalendarListEntry[];
  secondaryError?: unknown;
}> {
  if (!window.includeSecondaryCalendars) {
    const events = await listCalendarEventsForPath(
      account,
      "primary",
      { isPrimaryCalendar: true },
      window,
    );
    return { events, calendars: [] };
  }

  const calendars = await listAccountCalendarEntries(account);
  const effectiveCalendars: CalendarListEntry[] =
    calendars.length > 0
      ? calendars
      : [
          {
            id: "primary",
            summary: account.accountEmail,
            accountEmail: account.accountEmail,
            primary: true,
            selected: true,
          },
        ];

  const primaryEntry =
    effectiveCalendars.find((c) => c.primary || c.id === "primary") ??
    effectiveCalendars[0];
  if (!primaryEntry) {
    return { events: [], calendars: [] };
  }
  const secondaryEntries = effectiveCalendars.filter((c) => c !== primaryEntry);

  const primaryEvents = await listCalendarEventsForPath(
    account,
    "primary",
    {
      calendarId: primaryEntry.id,
      isPrimaryCalendar: true,
      ...(primaryEntry.backgroundColor
        ? { backgroundColor: primaryEntry.backgroundColor }
        : {}),
    },
    window,
  );

  const events: CalendarEvent[] = [...primaryEvents];
  let secondaryError: unknown;
  for (
    let offset = 0;
    offset < secondaryEntries.length;
    offset += SECONDARY_CALENDAR_CONCURRENCY
  ) {
    const secondarySettled = await Promise.allSettled(
      secondaryEntries
        .slice(offset, offset + SECONDARY_CALENDAR_CONCURRENCY)
        .map((entry) =>
          listCalendarEventsForPath(
            account,
            encodeURIComponent(entry.id),
            {
              calendarId: entry.id,
              isPrimaryCalendar: false,
              ...(entry.backgroundColor
                ? { backgroundColor: entry.backgroundColor }
                : {}),
            },
            window,
          ),
        ),
    );
    for (const outcome of secondarySettled) {
      if (outcome.status === "rejected") {
        secondaryError ??= outcome.reason;
        continue;
      }
      events.push(...outcome.value);
    }
  }
  return {
    events,
    calendars: effectiveCalendars,
    ...(secondaryError === undefined ? {} : { secondaryError }),
  };
}

function rateLimited() {
  return new CalendarReadError(
    "Google Calendar is temporarily rate limited. Try again shortly.",
    "calendar_rate_limited",
    429,
  );
}

function invalidResponse() {
  return new CalendarReadError(
    "Google Calendar returned an invalid response.",
    "calendar_invalid_response",
    502,
  );
}

export function compareMailCalendarEvents(
  a: Pick<CalendarEvent, "startAt">,
  b: Pick<CalendarEvent, "startAt">,
): number {
  return (
    Date.parse(a.startAt) - Date.parse(b.startAt) ||
    a.startAt.localeCompare(b.startAt)
  );
}

/**
 * Events overlapping [timeMin, timeMax) across the viewer's connected
 * calendars. "Not connected", "needs reconnect" and "read failed" stay distinct
 * outcomes: an empty `events` list only ever means the window is empty.
 */
export async function listMailCalendarEvents(
  viewerEmail: string,
  window: {
    timeMin: string;
    timeMax: string;
    includeDeclined?: boolean;
    includeSecondaryCalendars?: boolean;
  },
): Promise<CalendarEventsResult> {
  const accounts = await listMailCalendarAccounts(viewerEmail);
  const summary = accounts.map(({ accountEmail, status }) => ({
    accountEmail,
    status,
  }));
  if (accounts.length === 0) {
    return {
      status: "not_connected",
      accounts: [],
      events: [],
      failedAccounts: [],
    };
  }
  const connected = accounts.filter(({ status }) => status === "connected");
  if (connected.length === 0) {
    return {
      status: accounts.some(({ status }) => status === "partial_grant")
        ? "partial_grant"
        : "needs_reauth",
      accounts: summary,
      events: [],
      failedAccounts: [],
    };
  }

  const settled = await Promise.allSettled(
    connected.map((account) => listAccountEvents(account, window)),
  );
  const events: CalendarEvent[] = [];
  const calendars: CalendarListEntry[] = [];
  const failedAccounts: string[] = [];
  const reauth = new Set<string>();
  let firstError: unknown;
  let unreadAccounts = 0;
  settled.forEach((outcome, index) => {
    const account = connected[index];
    if (account === undefined) return;
    const { accountEmail } = account;
    if (outcome.status === "fulfilled") {
      events.push(...outcome.value.events);
      calendars.push(...outcome.value.calendars);
      if (outcome.value.secondaryError !== undefined) {
        failedAccounts.push(accountEmail);
      }
      return;
    }
    if (outcome.reason instanceof CalendarReauthRequired) {
      reauth.add(accountEmail);
      return;
    }
    firstError ??= outcome.reason;
    unreadAccounts += 1;
    failedAccounts.push(accountEmail);
  });
  if (unreadAccounts === connected.length) throw firstError;
  if (reauth.size === connected.length) {
    return {
      status: "needs_reauth",
      accounts: summary.map((account) => ({
        ...account,
        status: "needs_reauth",
      })),
      events: [],
      failedAccounts: [],
    };
  }
  return {
    status: "connected",
    accounts: summary.map((account) =>
      reauth.has(account.accountEmail)
        ? { ...account, status: "needs_reauth" }
        : account,
    ),
    ...(calendars.length > 0 ? { calendars } : {}),
    events: events.sort(compareMailCalendarEvents),
    failedAccounts,
  };
}

/**
 * Busy intervals for attendees, read through the viewer's own Google Calendar connection via the
 * free/busy endpoint. Google only returns busy data for calendars the viewer can see, so a calendar
 * it hides is reported as unavailable rather than silently empty.
 */
export async function queryAttendeeBusy(
  viewerEmail: string,
  input: {
    timeMin: string;
    timeMax: string;
    attendeeEmails: readonly string[];
  },
): Promise<AttendeeBusyResult> {
  const attendeeEmails = [...new Set(input.attendeeEmails)];
  if (attendeeEmails.length === 0) return { busy: [], unavailable: [] };
  const accounts = await listMailCalendarAccounts(viewerEmail);
  const account = accounts.find(({ status }) => status === "connected");
  if (!account) {
    return { busy: [], unavailable: attendeeEmails };
  }
  let result: unknown;
  try {
    result = await getRuntime().executeRequest({
      provider: "google_calendar",
      method: "POST",
      path: "/freeBusy",
      body: {
        timeMin: input.timeMin,
        timeMax: input.timeMax,
        items: attendeeEmails.map((id) => ({ id })),
      },
      connectionId: account.connectionId,
      accountId: account.accountEmail,
      maxBytes: 2 * 1024 * 1024,
    });
  } catch (error) {
    if (error instanceof CalendarReadError) throw error;
    if (isTransportFailure(error)) {
      throw new CalendarReadError(
        "Could not reach Google Calendar. Check your connection and try again.",
        "calendar_network_error",
        502,
      );
    }
    throw new CalendarReadError(
      "Google Calendar is temporarily unavailable. Try again shortly.",
      "calendar_provider_unavailable",
      502,
    );
  }
  const envelope = EnvelopeSchema.safeParse(result);
  if (!envelope.success) throw invalidResponse();
  const response = envelope.data.response;
  if (response.status === 401 || response.status === 403) {
    const body = JSON.stringify(response.json ?? "");
    if (/ratelimit|quota/i.test(body)) throw rateLimited();
    throw new CalendarReadError(
      "Google Calendar access expired. Reconnect to find times.",
      "calendar_provider_unavailable",
      502,
    );
  }
  if (response.status === 429) throw rateLimited();
  if (!response.ok || response.status < 200 || response.status >= 300) {
    throw new CalendarReadError(
      "Google Calendar is temporarily unavailable. Try again shortly.",
      "calendar_provider_unavailable",
      502,
    );
  }
  if (response.truncated) {
    throw new CalendarReadError(
      "Google Calendar returned a truncated response. Try again.",
      "calendar_truncated",
      502,
    );
  }
  const parsed = FreeBusySchema.safeParse(response.json);
  if (!parsed.success) throw invalidResponse();
  const busy: AttendeeBusyInterval[] = [];
  const unavailable: string[] = [];
  for (const email of attendeeEmails) {
    const calendar = parsed.data.calendars?.[email];
    if (!calendar || (calendar.errors?.length ?? 0) > 0) {
      unavailable.push(email);
      continue;
    }
    for (const interval of calendar.busy ?? []) {
      busy.push({ start: interval.start, end: interval.end });
    }
  }
  return { busy, unavailable };
}

export interface CalendarEventWrite {
  eventId: string;
  operation: "update" | "delete";
  title?: string;
  /** ISO instants with an offset; both are required to move a timed event. */
  startAt?: string;
  endAt?: string;
}

/** Event ids are `<account email>:<provider id>`; an email never holds a colon. */
export function parseMailCalendarEventId(eventId: string) {
  const split = eventId.indexOf(":");
  if (split <= 0 || split === eventId.length - 1) return null;
  return {
    accountEmail: eventId.slice(0, split),
    providerId: eventId.slice(split + 1),
  };
}

/**
 * Edits or deletes one event on the viewer's primary Google calendar through
 * the connection granted to Mail. Provider refusals stay distinct: a missing
 * write grant asks for reconnect, a gone event is not_found, never success.
 * No guest notifications are requested.
 */
export async function writeMailCalendarEvent(
  viewerEmail: string,
  write: CalendarEventWrite,
): Promise<void> {
  const parsed = parseMailCalendarEventId(write.eventId);
  const account = parsed
    ? (await listMailCalendarAccounts(viewerEmail)).find(
        ({ accountEmail, status }) =>
          accountEmail === parsed.accountEmail && status === "connected",
      )
    : undefined;
  if (!parsed) {
    throw new CalendarReadError(
      "Unknown event id. Use the id from list-calendar-events, in the form <account email>:<provider id>.",
      "calendar_event_not_found",
      404,
    );
  }
  if (!account) {
    throw new CalendarReadError(
      "This event's calendar is not connected.",
      "calendar_event_not_connected",
      409,
    );
  }
  const body =
    write.operation === "update"
      ? {
          ...(write.title !== undefined ? { summary: write.title } : {}),
          ...(write.startAt && write.endAt
            ? {
                start: { dateTime: write.startAt },
                end: { dateTime: write.endAt },
              }
            : {}),
        }
      : undefined;
  let result: unknown;
  try {
    result = await getRuntime().executeRequest({
      provider: "google_calendar",
      method: write.operation === "update" ? "PATCH" : "DELETE",
      path: `/calendars/primary/events/${encodeURIComponent(parsed.providerId)}`,
      query: { sendUpdates: "none" },
      ...(body ? { body } : {}),
      connectionId: account.connectionId,
      accountId: account.accountEmail,
      maxBytes: 2 * 1024 * 1024,
    });
  } catch (error) {
    if (error instanceof CalendarReadError) throw error;
    if (isTransportFailure(error)) {
      throw new CalendarReadError(
        "Could not reach Google Calendar. Check your connection and try again.",
        "calendar_network_error",
        502,
      );
    }
    throw new CalendarReadError(
      "Google Calendar is temporarily unavailable. Try again shortly.",
      "calendar_provider_unavailable",
      502,
    );
  }
  const envelope = EnvelopeSchema.safeParse(result);
  if (!envelope.success) throw invalidResponse();
  const { status, ok } = envelope.data.response;
  if (status === 429) throw rateLimited();
  if (status === 401 || status === 403) {
    throw new CalendarReadError(
      "Google Calendar needs permission to change events. Reconnect Google Calendar and try again.",
      "calendar_write_needs_reauth",
      403,
    );
  }
  if (status === 404 || status === 410) {
    throw new CalendarReadError(
      "This event no longer exists.",
      "calendar_event_not_found",
      404,
    );
  }
  if (!ok || status < 200 || status >= 300) {
    throw new CalendarReadError(
      "Google Calendar is temporarily unavailable. Try again shortly.",
      "calendar_provider_unavailable",
      502,
    );
  }
}
