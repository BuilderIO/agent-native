import { Buffer } from "node:buffer";

import { readAppSecret, writeAppSecret } from "@agent-native/core/secrets";
import { resolveAccess } from "@agent-native/core/sharing";
import { and, eq, isNull } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";
import { isCalendarEnabled, PRIMARY_CALENDAR_ID } from "./calendar-sources.js";
import {
  detectPlatform,
  getEvent,
  isPermanentRefreshFailure,
  pickJoinUrl,
  resolveGoogleOAuthCredentialCandidates,
  refreshAccessTokenWithFallback,
  type CalendarEvent,
} from "./google-calendar-client.js";
import {
  getActiveOrganizationId,
  getCurrentOwnerEmail,
  getDefaultRecordingVisibility,
  nanoid,
} from "./recordings.js";

export const CALENDAR_MEETING_ID_PREFIX = "gcal";

const CALENDAR_REQUEST_SAFETY_MARGIN_MS = 60 * 1000;

export interface CalendarAccountForEvents {
  id: string;
  provider: string;
  ownerEmail?: string | null;
  orgId?: string | null;
  accessTokenSecretRef?: string | null;
  refreshTokenSecretRef?: string | null;
}

export type CalendarAccess =
  | { ok: true; accessToken: string }
  | { ok: false; reason: string };

export interface CalendarFetchError {
  accountId: string;
  error: string;
  needsReauth: boolean;
}

interface AccessTokenBundle {
  accessToken: string;
  expiresAt?: number;
  tokenType?: string;
  scope?: string;
}

function parseAccessBundle(raw: string): AccessTokenBundle {
  try {
    const parsed = JSON.parse(raw) as AccessTokenBundle;
    if (parsed && typeof parsed.accessToken === "string") return parsed;
  } catch {
    // Older shape: raw token string.
  }
  return { accessToken: raw };
}

export function storedCalendarId(calendarId?: string | null): string | null {
  return calendarId && calendarId !== PRIMARY_CALENDAR_ID ? calendarId : null;
}

export function eventStartIso(event: CalendarEvent): string | null {
  return event.start?.dateTime || event.start?.date || null;
}

export function eventEndIso(event: CalendarEvent): string | null {
  return event.end?.dateTime || event.end?.date || null;
}

export function isTimedCalendarEvent(event: CalendarEvent): boolean {
  return !!(event.start?.dateTime && event.end?.dateTime);
}

export function shouldMarkNeedsReauth(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("google calendar list failed (401)") ||
    lower.includes("google calendar event failed (401)") ||
    lower.includes("invalid_grant") ||
    lower.includes("invalid_token") ||
    lower.includes("insufficient_scope")
  );
}

export async function resolveCalendarAccessToken(
  account: CalendarAccountForEvents,
): Promise<string | null> {
  const tokenAccess = await resolveCalendarAccess(account);
  return tokenAccess.ok ? tokenAccess.accessToken : null;
}

function unavailable(reason: string): CalendarAccess {
  return { ok: false, reason };
}

export async function resolveCalendarAccess(
  account: CalendarAccountForEvents,
): Promise<CalendarAccess> {
  const credentialCandidates = await resolveGoogleOAuthCredentialCandidates();
  if (!credentialCandidates.length) {
    return unavailable(
      "Clips has no Google OAuth client configured, so it can't read this calendar.",
    );
  }
  if (!account.ownerEmail) {
    return unavailable(
      "This calendar account has no owner, so Clips can't read its saved Google tokens.",
    );
  }

  let bundle: AccessTokenBundle | null = null;
  if (account.accessTokenSecretRef) {
    const stored = await readAppSecret({
      key: account.accessTokenSecretRef,
      scope: "user",
      scopeId: account.ownerEmail,
    });
    if (stored?.value) bundle = parseAccessBundle(stored.value);
  }

  if (
    bundle?.accessToken &&
    bundle.expiresAt &&
    Date.now() < bundle.expiresAt - 5 * 60 * 1000
  ) {
    return { ok: true, accessToken: bundle.accessToken };
  }
  if (bundle?.accessToken && !bundle.expiresAt) {
    return { ok: true, accessToken: bundle.accessToken };
  }

  if (!account.refreshTokenSecretRef) {
    return unavailable(
      "Google gave Clips no refresh token when this account was connected, so the access token couldn't be renewed once it expired.",
    );
  }
  const refreshSecret = await readAppSecret({
    key: account.refreshTokenSecretRef,
    scope: "user",
    scopeId: account.ownerEmail,
  });
  if (!refreshSecret?.value) {
    return unavailable(
      "Clips' saved Google refresh token for this account is missing.",
    );
  }

  let refreshed;
  try {
    refreshed = await refreshAccessTokenWithFallback({
      refreshToken: refreshSecret.value,
      credentials: credentialCandidates,
    });
  } catch (err) {
    if (isPermanentRefreshFailure(err)) {
      return unavailable(
        `Google refused to renew the access token. ${errorMessage(err)}`,
      );
    }
    if (
      bundle?.accessToken &&
      bundle.expiresAt &&
      bundle.expiresAt > Date.now() + CALENDAR_REQUEST_SAFETY_MARGIN_MS
    ) {
      return { ok: true, accessToken: bundle.accessToken };
    }
    throw err;
  }
  if (!refreshed.access_token) {
    return unavailable(
      "Google answered the token renewal without an access token.",
    );
  }
  if (account.accessTokenSecretRef) {
    await writeAppSecret({
      key: account.accessTokenSecretRef,
      value: JSON.stringify({
        accessToken: refreshed.access_token,
        expiresAt: refreshed.expires_in
          ? Date.now() + refreshed.expires_in * 1000
          : undefined,
        tokenType: refreshed.token_type,
        scope: refreshed.scope,
      }),
      scope: "user",
      scopeId: account.ownerEmail,
    });
  }
  return { ok: true, accessToken: refreshed.access_token };
}

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : typeof error === "string"
      ? error || "Calendar failed"
      : "Calendar failed";
}

function needsReconnectError(reason: string, at: string): string {
  const oneLine = reason.replace(/\s+/g, " ").trim();
  return `Google Calendar needs to be reconnected (since ${at}). ${oneLine}`.slice(
    0,
    500,
  );
}

export async function recordCalendarFetchSuccess(
  account: CalendarAccountForEvents,
) {
  if (!account.ownerEmail) return;
  const db = getDb();
  const now = new Date().toISOString();
  await db
    .update(schema.calendarAccounts)
    .set({
      lastSyncedAt: now,
      lastSyncError: null,
      updatedAt: now,
    })
    .where(
      and(
        eq(schema.calendarAccounts.id, account.id),
        eq(schema.calendarAccounts.ownerEmail, account.ownerEmail),
        eq(schema.calendarAccounts.status, "connected"),
      ),
    );
}

export async function recordCalendarFetchError(
  account: CalendarAccountForEvents,
  error: unknown,
  options: { needsReauth?: boolean } = {},
): Promise<CalendarFetchError> {
  const message = errorMessage(error);
  const needsReauth = options.needsReauth ?? shouldMarkNeedsReauth(message);
  if (!account.ownerEmail) {
    return { accountId: account.id, error: message, needsReauth };
  }
  const db = getDb();
  const now = new Date().toISOString();
  await db
    .update(schema.calendarAccounts)
    .set({
      ...(needsReauth ? { status: "needs-reauth" as const } : {}),
      lastSyncError: needsReauth ? needsReconnectError(message, now) : message,
      updatedAt: now,
    })
    .where(
      and(
        eq(schema.calendarAccounts.id, account.id),
        eq(schema.calendarAccounts.ownerEmail, account.ownerEmail),
      ),
    )
    .catch((writeErr: any) => {
      console.warn(
        `[calendar] failed to record calendar error for ${account.id}:`,
        writeErr?.message ?? writeErr,
      );
    });
  return { accountId: account.id, error: message, needsReauth };
}

export function encodeCalendarMeetingId(
  accountId: string,
  externalId: string,
  calendarId: string = PRIMARY_CALENDAR_ID,
): string {
  const encoded = Buffer.from(externalId, "utf8").toString("base64url");
  const id = `${CALENDAR_MEETING_ID_PREFIX}_${accountId}_${encoded}`;
  if (calendarId === PRIMARY_CALENDAR_ID) return id;
  return `${id}.${Buffer.from(calendarId, "utf8").toString("base64url")}`;
}

export function parseCalendarMeetingId(
  id: string,
): { accountId: string; externalId: string; calendarId: string } | null {
  const match = new RegExp(
    `^${CALENDAR_MEETING_ID_PREFIX}_([^_]+)_([^.]+)(?:[.](.+))?$`,
  ).exec(id);
  if (!match) return null;
  try {
    return {
      accountId: match[1],
      externalId: Buffer.from(match[2], "base64url").toString("utf8"),
      calendarId: match[3]
        ? Buffer.from(match[3], "base64url").toString("utf8") ||
          PRIMARY_CALENDAR_ID
        : PRIMARY_CALENDAR_ID,
    };
  } catch {
    return null;
  }
}

export function calendarEventParticipants(event: CalendarEvent) {
  return (event.attendees ?? [])
    .filter((a) => a.email)
    .map((a) => ({
      email: a.email!,
      name: a.displayName,
      responseStatus: a.responseStatus,
      isOrganizer: a.email === event.organizer?.email,
    }));
}

export function calendarEventToMeetingView(args: {
  account: CalendarAccountForEvents;
  event: CalendarEvent;
  calendarId?: string;
  meeting?: any;
}) {
  const startIso = eventStartIso(args.event);
  const endIso = eventEndIso(args.event);
  if (!args.event.id || !startIso || !endIso) return null;
  const joinUrl = pickJoinUrl(args.event);
  const meeting = args.meeting;
  const summary = (meeting?.summaryMd ?? "").trim();
  return {
    ...(meeting ?? {}),
    id:
      meeting?.id ??
      encodeCalendarMeetingId(args.account.id, args.event.id, args.calendarId),
    title: meeting?.title || args.event.summary || "Untitled event",
    scheduledStart: startIso,
    scheduledEnd: endIso,
    actualStart: meeting?.actualStart ?? null,
    actualEnd: meeting?.actualEnd ?? null,
    platform: meeting?.platform ?? detectPlatform(joinUrl),
    joinUrl: meeting?.joinUrl ?? joinUrl ?? null,
    source: "calendar",
    recordingId: meeting?.recordingId ?? null,
    transcriptStatus: meeting?.transcriptStatus ?? "idle",
    summaryMd: meeting?.summaryMd ?? "",
    summaryPreview: summary ? summary.replace(/\s+/g, " ").slice(0, 100) : null,
    userNotesMd: meeting?.userNotesMd ?? "",
    reminderFiredAt: meeting?.reminderFiredAt ?? null,
    participants: calendarEventParticipants(args.event),
    calendarAccountId: args.account.id,
    calendarExternalId: args.event.id,
    isVirtualCalendarEvent: !meeting,
  };
}

/**
 * Acquire the calendar account's write lock inside a caller-owned transaction.
 * Disconnect and materialization both take this lock before touching the
 * account's calendar events, so cleanup cannot race a meeting insert.
 */
export async function lockCalendarAccount(
  db: any,
  accountId: string,
  ownerEmail?: string | null,
): Promise<boolean> {
  const ownerFilter = ownerEmail
    ? eq(schema.calendarAccounts.ownerEmail, ownerEmail)
    : isNull(schema.calendarAccounts.ownerEmail);
  const locked = await db
    .update(schema.calendarAccounts)
    .set({ updatedAt: new Date().toISOString() })
    .where(and(eq(schema.calendarAccounts.id, accountId), ownerFilter))
    .returning({ id: schema.calendarAccounts.id });
  return locked.length > 0;
}

export class CalendarEventUnavailableError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message);
    this.name = "CalendarEventUnavailableError";
    if (options && "cause" in options) {
      (this as { cause?: unknown }).cause = options.cause;
    }
  }
}

export async function fetchLiveCalendarEventFromId(virtualId: string) {
  const parsed = parseCalendarMeetingId(virtualId);
  if (!parsed) return null;
  const access = await resolveAccess("calendar-account", parsed.accountId);
  if (!access) return null;

  const db = getDb();
  const [account] = await db
    .select()
    .from(schema.calendarAccounts)
    .where(eq(schema.calendarAccounts.id, parsed.accountId))
    .limit(1);
  if (!account || account.provider !== "google") return null;
  if (!isCalendarEnabled(account, parsed.calendarId)) return null;

  let tokenAccess: CalendarAccess;
  try {
    tokenAccess = await resolveCalendarAccess(account);
  } catch (err) {
    await recordCalendarFetchError(account, err);
    throw new CalendarEventUnavailableError(
      "Could not reach Google Calendar to load this event.",
      { cause: err },
    );
  }
  if (!tokenAccess.ok) {
    await recordCalendarFetchError(account, new Error(tokenAccess.reason), {
      needsReauth: true,
    });
    throw new CalendarEventUnavailableError(
      "Google Calendar needs to be reconnected before this event can load.",
    );
  }
  const accessToken = tokenAccess.accessToken;

  try {
    const event = await getEvent({
      accessToken,
      calendarId: parsed.calendarId,
      eventId: parsed.externalId,
    });
    if (event.status === "cancelled") return null;
    await recordCalendarFetchSuccess(account).catch(() => {});
    return { account, event, calendarId: parsed.calendarId };
  } catch (err) {
    await recordCalendarFetchError(account, err);
    throw new CalendarEventUnavailableError(
      "Could not load this event from Google Calendar.",
      { cause: err },
    );
  }
}

export async function upsertCalendarEventSnapshot(
  args: {
    account: CalendarAccountForEvents;
    event: CalendarEvent;
    calendarId?: string;
  },
  database: any = getDb(),
) {
  const db = database;
  const startIso = eventStartIso(args.event);
  const endIso = eventEndIso(args.event);
  if (!args.event.id || !startIso || !endIso) {
    throw new Error("Calendar event is missing a start or end time.");
  }
  const attendees = calendarEventParticipants(args.event);
  const joinUrl = pickJoinUrl(args.event);
  const calendarId = storedCalendarId(args.calendarId);
  const nowIso = new Date().toISOString();
  const [existing] = await db
    .select()
    .from(schema.calendarEvents)
    .where(
      and(
        eq(schema.calendarEvents.calendarAccountId, args.account.id),
        eq(schema.calendarEvents.externalId, args.event.id),
      ),
    )
    .limit(1);

  if (existing) {
    await db
      .update(schema.calendarEvents)
      .set({
        calendarId,
        title: args.event.summary ?? "",
        description: args.event.description ?? "",
        start: startIso,
        end: endIso,
        organizerEmail: args.event.organizer?.email ?? null,
        joinUrl: joinUrl ?? null,
        location: args.event.location ?? null,
        attendeesJson: JSON.stringify(attendees),
        providerUpdatedAt: args.event.updated ?? null,
        updatedAt: nowIso,
      })
      .where(eq(schema.calendarEvents.id, existing.id));
    return { ...existing, start: startIso, end: endIso, joinUrl };
  }

  const id = nanoid();
  await db.insert(schema.calendarEvents).values({
    id,
    calendarAccountId: args.account.id,
    externalId: args.event.id,
    calendarId,
    title: args.event.summary ?? "",
    description: args.event.description ?? "",
    start: startIso,
    end: endIso,
    organizerEmail: args.event.organizer?.email ?? null,
    joinUrl: joinUrl ?? null,
    location: args.event.location ?? null,
    attendeesJson: JSON.stringify(attendees),
    providerUpdatedAt: args.event.updated ?? null,
    meetingId: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  } as any);

  return {
    id,
    calendarAccountId: args.account.id,
    externalId: args.event.id,
    title: args.event.summary ?? "",
    start: startIso,
    end: endIso,
    joinUrl,
    meetingId: null,
  };
}

export async function materializeCalendarMeetingFromVirtualId(
  virtualId: string,
) {
  const live = await fetchLiveCalendarEventFromId(virtualId);
  if (!live) return null;
  const db = getDb();
  const ownerEmail = getCurrentOwnerEmail();
  const orgId = (await getActiveOrganizationId().catch(() => null)) ?? null;
  const defaultVisibility = await getDefaultRecordingVisibility(
    orgId ?? live.account.orgId,
    ownerEmail,
  );
  const joinUrl = pickJoinUrl(live.event);
  const meetingId = nanoid();
  const nowIso = new Date().toISOString();

  return db.transaction(async (tx: any) => {
    if (
      !(await lockCalendarAccount(tx, live.account.id, live.account.ownerEmail))
    )
      return null;

    const snapshot = await upsertCalendarEventSnapshot(live, tx);

    if (snapshot.meetingId) {
      const [existingMeeting] = await tx
        .select()
        .from(schema.meetings)
        .where(eq(schema.meetings.id, snapshot.meetingId))
        .limit(1);
      if (existingMeeting) {
        return { meeting: existingMeeting, created: false };
      }
    }

    const claimed = await tx
      .update(schema.calendarEvents)
      .set({ meetingId, updatedAt: nowIso })
      .where(
        and(
          eq(schema.calendarEvents.id, snapshot.id),
          isNull(schema.calendarEvents.meetingId),
        ),
      )
      .returning({ id: schema.calendarEvents.id });

    if (!claimed.length) {
      const [winnerEvent] = await tx
        .select({ meetingId: schema.calendarEvents.meetingId })
        .from(schema.calendarEvents)
        .where(eq(schema.calendarEvents.id, snapshot.id))
        .limit(1);
      if (winnerEvent?.meetingId) {
        const [winnerMeeting] = await tx
          .select()
          .from(schema.meetings)
          .where(eq(schema.meetings.id, winnerEvent.meetingId))
          .limit(1);
        if (winnerMeeting) {
          return { meeting: winnerMeeting, created: false };
        }
      }
      return null;
    }

    try {
      await tx.insert(schema.meetings).values({
        id: meetingId,
        organizationId: orgId ?? live.account.orgId ?? null,
        title: live.event.summary || "Untitled meeting",
        scheduledStart: eventStartIso(live.event),
        scheduledEnd: eventEndIso(live.event),
        actualStart: null,
        actualEnd: null,
        platform: detectPlatform(joinUrl),
        joinUrl: joinUrl ?? null,
        calendarEventId: snapshot.id,
        recordingId: null,
        transcriptStatus: "idle",
        shareTranscript: true,
        summaryMd: "",
        bulletsJson: "[]",
        actionItemsJson: "[]",
        source: "calendar",
        reminderFiredAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
        ownerEmail,
        orgId,
        visibility: defaultVisibility,
      } as any);

      const participants = calendarEventParticipants(live.event).filter(
        (p) => p.email,
      );
      if (participants.length) {
        await tx.insert(schema.meetingParticipants).values(
          participants.map((p) => ({
            id: nanoid(),
            meetingId,
            email: p.email,
            name: p.name ?? null,
            isOrganizer: !!p.isOrganizer,
            attendedAt: null,
            createdAt: nowIso,
          })) as any,
        );
      }
    } catch (err) {
      await tx
        .update(schema.calendarEvents)
        .set({ meetingId: null, updatedAt: new Date().toISOString() })
        .where(
          and(
            eq(schema.calendarEvents.id, snapshot.id),
            eq(schema.calendarEvents.meetingId, meetingId),
          ),
        )
        .catch(() => {});
      throw err;
    }

    const [meeting] = await tx
      .select()
      .from(schema.meetings)
      .where(eq(schema.meetings.id, meetingId))
      .limit(1);

    return { meeting, created: true };
  });
}
