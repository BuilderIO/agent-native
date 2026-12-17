import { createHash, randomUUID } from "node:crypto";

import { fail } from "@agent-native/core/action";
import { platformWaitUntil } from "@agent-native/core/server";
import {
  getRequestOrgId,
  getRequestRunContext,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import { getUserSetting } from "@agent-native/core/settings";
import { listWorkspaceConnectionsForUser } from "@agent-native/core/workspace-connections";
import {
  and,
  asc,
  eq,
  gte,
  gt,
  inArray,
  lt,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import type { SQL } from "drizzle-orm";

import {
  CALENDAR_VIEW_SETTINGS_KEY,
  parseCalendarViewSettings,
} from "../shared/calendar-view-settings.js";
import { effectiveCalendarVisibility } from "../shared/calendar-visibility.js";
import { isGoogleEventColorId } from "../shared/event-colors.js";
import { isEventTitleOverwrite } from "../shared/event-title.js";
import { formatLocalEventId } from "../shared/local-event-id.js";
import { isHiddenQaFixtureCalendar } from "../shared/qa-fixture-calendar.js";
import {
  presentQaFixtureAccountLabel,
  presentQaFixtureCalendarName,
  presentQaFixtureDisplayName,
} from "../shared/qa-fixture-identity.js";
import type {
  CalendarColor,
  CalendarEventDeletionResult,
  CalendarEventBlockDetails,
  CalendarEventAttendee,
  CalendarEventAttendeeInput,
  CalendarEventAutoDeclineMode,
  CalendarEventConferenceAction,
  CalendarEventCreateType,
  CalendarEventResponseStatus,
  CalendarEventUpdateType,
  CalendarEvent,
  CalendarEventReminder,
  CalendarEventGuestUpdateMode,
  CalendarSource,
  GoogleEventColorId,
} from "../shared/types.js";
import {
  CALENDAR_COLORS,
  DEFAULT_CALENDAR_EVENT_LIMIT,
} from "../shared/types.js";
import {
  calendarWallTimeAt,
  formatWallDateKey,
  parseStrictTimestampMs,
  wallTimeToIso,
} from "../shared/zoned-wall-time.js";
import { getCalendarColors } from "./calendar-color-store.js";
import { refuseEventTitleOverwrite } from "./calendar-event-title-conflict.js";
import {
  readOwnerEventWriteStamps,
  recordCalendarEventWrite,
} from "./calendar-event-write-stamp.js";
import type { CalendarImportEvent } from "./calendar-import.js";
import {
  getRemovedCalendarIds,
  rememberListedCalendars,
} from "./calendar-list-removal-store.js";
import { localEventIdForWriteKey } from "./calendar-provider-write-key.js";
import {
  isProviderThrottledError,
  loadCoveringRangeSnapshot,
  saveRangeSnapshot,
  STALE_RANGE_MAX_AGE_MS,
  type StoredRangeSnapshot,
} from "./calendar-range-snapshot.js";
import { createCalendarReadTiming } from "./calendar-read-timing.js";
import { getCalendarVisibility } from "./calendar-visibility-store.js";
import { preservesCalendarCaptureIdentity } from "./capture-fixture.js";
import { ensureCalendarStudioDatabase, getDb, schema } from "./db/index.js";
import type { CalendarEventRecord, CalendarRecord } from "./db/schema.js";
import { resolveDisplayTimeZone } from "./display-time-zone.js";
import { resolveShortEventRef } from "./event-short-ref.js";
import {
  decodeGoogleCalendarId,
  decodeGoogleEventId,
} from "./google-calendar-contract.js";
import {
  createGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
  getAvailableConnections,
  getGoogleCalendarConnectionStatus,
  getGoogleCalendarEvent,
  listGoogleCalendarData,
  listAvailableGoogleCalendarSources,
  listWritablePrimaryGoogleCalendars,
  resolveDefaultGoogleCalendar,
  resolveGoogleCalendarAlias,
  resolveRawGoogleEventId,
  searchGoogleCalendarStream,
  updateGoogleCalendarEvent,
} from "./google-calendar.js";
import type { GoogleSearchCursor } from "./google-calendar.js";
import { isReadOnlyLocalCalendarName } from "./local-calendar-read-only.js";
import { rememberProviderCalendars } from "./provider-calendar-catalog.js";

async function getReadyDb() {
  await ensureCalendarStudioDatabase();
  return getDb();
}

export function requireUserEmail(email: string | undefined): string {
  if (!email)
    fail("Calendar requires an authenticated user.", {
      errorCode: "calendar_auth_required",
      statusCode: 401,
    });
  return email;
}

export function normalizeTimestamp(value: string, field: string): string {
  const ms = parseStrictTimestampMs(value);
  if (!Number.isFinite(ms)) {
    fail(`${field} must be a valid date and time.`, {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
  return new Date(ms).toISOString();
}

function calendarEventSeriesId(event: CalendarEvent): string | undefined {
  if (event.recurringEventId) return event.recurringEventId;
  if (!event.recurrence?.length) return undefined;
  return decodeGoogleEventId(event.id)?.eventId;
}

export async function listCalendars(
  ownerEmail: string,
): Promise<CalendarSource[]> {
  const db = await getReadyDb();
  const calendars = await db
    .select({
      id: schema.calendars.id,
      name: schema.calendars.name,
      color: schema.calendars.color,
      visible: schema.calendars.visible,
    })
    .from(schema.calendars)
    .where(eq(schema.calendars.ownerEmail, ownerEmail))
    .orderBy(asc(schema.calendars.createdAt), asc(schema.calendars.name));
  return calendars.map((calendar) => ({
    ...calendar,
    color: normalizeColor(calendar.color),
    ...(isReadOnlyLocalCalendarName(calendar.name) ? { readOnly: true } : {}),
  }));
}

const MAX_SEARCH_TERMS = 20;

async function listLocalCalendarEvents(input: {
  ownerEmail: string;
  from?: string | undefined;
  to?: string | undefined;
  query?: string | undefined;
  limit?: number | undefined;
  visibleCalendarIds?: string[] | undefined;
  /**
 * Calendars the user removed from the list. Applied to the query itself, so a
 * removed calendar's events never occupy the limit and hide a kept calendar's
 * events behind them.
 */
  excludedCalendarIds?: readonly string[] | undefined;
}): Promise<CalendarEvent[]> {
  if (input.visibleCalendarIds && input.visibleCalendarIds.length === 0)
    return [];
  const db = await getReadyDb();
  const filters: SQL[] = [
    eq(schema.calendarEvents.ownerEmail, input.ownerEmail),
    eq(schema.calendars.ownerEmail, input.ownerEmail),
    eq(schema.calendarEvents.calendarId, schema.calendars.id),
  ];
  if (input.visibleCalendarIds)
    filters.push(
      inArray(schema.calendarEvents.calendarId, input.visibleCalendarIds),
    );
  if (input.excludedCalendarIds && input.excludedCalendarIds.length > 0)
    filters.push(
      notInArray(schema.calendarEvents.calendarId, [
        ...input.excludedCalendarIds,
      ]),
    );
  if (input.from) filters.push(gt(schema.calendarEvents.endAt, input.from));
  if (input.to) filters.push(lt(schema.calendarEvents.startAt, input.to));
  if (input.query) {
    const terms = input.query
      .toLowerCase()
      .replace(/̇/g, "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, MAX_SEARCH_TERMS);
    if (terms.length > 0) {
      const termFilters = terms.flatMap((term) => {
        const fieldMatches = [
          schema.calendarEvents.title,
          schema.calendarEvents.location,
          schema.calendarEvents.description,
        ].map(
          (field) =>
            sql`strpos(normalize(lower(${field}), NFD), normalize(lower(${term}), NFD)) > 0`,
        );
        const match = or(...fieldMatches);
        return match ? [match] : [];
      });
      const allTerms = and(...termFilters);
      if (allTerms) filters.push(allTerms);
    }
  }

  const rows = await db
    .select({
      id: schema.calendarEvents.id,
      calendarId: schema.calendarEvents.calendarId,
      title: schema.calendarEvents.title,
      startAt: schema.calendarEvents.startAt,
      endAt: schema.calendarEvents.endAt,
      allDay: schema.calendarEvents.allDay,
      location: schema.calendarEvents.location,
      description: schema.calendarEvents.description,
      colorId: schema.calendarEvents.colorId,
      transparency: schema.calendarEvents.transparency,
      visibility: schema.calendarEvents.visibility,
      attendeesJson: schema.calendarEvents.attendeesJson,
      organizerEmail: schema.calendarEvents.organizerEmail,
      organizerDisplayName: schema.calendarEvents.organizerDisplayName,
      organizerSelf: schema.calendarEvents.organizerSelf,
      responseStatus: schema.calendarEvents.responseStatus,
      attachmentsJson: schema.calendarEvents.attachmentsJson,
      calendarName: schema.calendars.name,
      calendarColor: schema.calendars.color,
      calendarVisible: schema.calendars.visible,
    })
    .from(schema.calendarEvents)
    .innerJoin(
      schema.calendars,
      and(
        eq(schema.calendarEvents.calendarId, schema.calendars.id),
        eq(schema.calendarEvents.ownerEmail, schema.calendars.ownerEmail),
      ),
    )
    .where(and(...filters))
    .orderBy(
      asc(schema.calendarEvents.startAt),
      asc(schema.calendarEvents.title),
      asc(schema.calendarEvents.id),
    )
    .limit(input.limit ?? DEFAULT_CALENDAR_EVENT_LIMIT);

  const preserveIdentity = preservesCalendarCaptureIdentity(input.ownerEmail);
  return rows.map(
    ({
      transparency: rawTransparency,
      visibility: rawVisibility,
      attendeesJson: rawAttendeesJson,
      organizerEmail: rawOrganizerEmail,
      organizerDisplayName: rawOrganizerDisplayName,
      organizerSelf: rawOrganizerSelf,
      responseStatus: rawResponseStatus,
      attachmentsJson: rawAttachmentsJson,
      ...row
    }) => ({
      ...row,
      calendarName: preserveIdentity
        ? row.calendarName
        : presentQaFixtureCalendarName(row.calendarName),
      calendarColor: normalizeColor(row.calendarColor),
      ...localEventMetadata({
        preserveIdentity,
        transparency: rawTransparency,
        visibility: rawVisibility,
        attendeesJson: rawAttendeesJson,
        organizerEmail: rawOrganizerEmail,
        organizerDisplayName: rawOrganizerDisplayName,
        organizerSelf: rawOrganizerSelf,
        responseStatus: rawResponseStatus,
        attachmentsJson: rawAttachmentsJson,
      }),
      ...(isReadOnlyLocalCalendarName(row.calendarName)
        ? {
            readOnly: true,
            ...(!rawTransparency
              ? { transparency: "transparent" as const }
              : {}),
            ...(!rawVisibility ? { visibility: "public" as const } : {}),
          }
        : {}),
    }),
  );
}

function hasGoogleOnlyEventFields(input: {
  recurrenceScope?: "all" | "following";
  eventType?: CalendarEventUpdateType;
  recurrence?: string[];
  responseScope?: "single" | "all";
  remindersUseDefault?: boolean;
  reminders?: CalendarEventReminder[];
  conferenceAction?: CalendarEventConferenceAction;
  customConferenceUrl?: string;
  customConferenceName?: string;
  sendUpdates?: CalendarEventGuestUpdateMode;
}): boolean {
  return (
    input.recurrenceScope !== undefined ||
    input.eventType !== undefined ||
    input.recurrence !== undefined ||
    input.responseScope !== undefined ||
    input.remindersUseDefault !== undefined ||
    input.reminders !== undefined ||
    input.conferenceAction !== undefined ||
    input.customConferenceUrl !== undefined ||
    input.customConferenceName !== undefined ||
    (input.sendUpdates !== undefined && input.sendUpdates !== "none")
  );
}

function assertGoogleOnlyEventFields(
  input: Parameters<typeof hasGoogleOnlyEventFields>[0],
) {
  if (hasGoogleOnlyEventFields(input)) {
    fail(
      "Event types, recurrence, reminders, and conferencing are only supported for Google Calendar events.",
      { errorCode: "calendar_provider_unsupported", statusCode: 400 },
    );
  }
}

export async function searchCalendarStream(input: {
  ownerEmail: string;
  query: string;
  direction: "forward" | "reverse";
  anchor: string;
  until: string;
  cursors?: GoogleSearchCursor[];
}) {
  const includeLocal =
    input.direction === "forward" && input.cursors === undefined;
  const [removedCalendarIds, colorOverrides] = await Promise.all([
    getRemovedCalendarIds(input.ownerEmail),
    getCalendarColors(input.ownerEmail),
  ]);
  const [google, local] = await Promise.all([
    searchGoogleCalendarStream({
      ...input,
      excludedCalendarIds: removedCalendarIds,
      visibilityPreferences: (ids) =>
        getCalendarVisibility(input.ownerEmail, ids),
    }),
    includeLocal
      ? listLocalCalendarEvents({
          ownerEmail: input.ownerEmail,
          query: input.query,
          excludedCalendarIds: removedCalendarIds,
          limit: 5001,
        })
      : Promise.resolve([]),
  ]);
  const localPreferences = includeLocal
    ? await getCalendarVisibility(input.ownerEmail, [
        ...new Set(local.map((event) => event.calendarId)),
      ])
    : [];
  const localEvents = local.slice(0, 5000).map((event) => ({
    ...event,
    calendarVisible: effectiveCalendarVisibility(
      event.calendarId,
      event.calendarVisible,
      localPreferences,
    ),
  }));
  const googleEvents =
    colorOverrides.size > 0
      ? google.events.map((event) => {
          const override = colorOverrides.get(event.calendarId);
          return override ? { ...event, calendarColor: override } : event;
        })
      : google.events;
  const events = await attachEventBlocks(input.ownerEmail, [
    ...localEvents,
    ...googleEvents,
  ]);
  return {
    events,
    cursors: google.cursors,
    incomplete: google.unreadableEvents > 0,
    limitReached: local.length > 5000,
  };
}

function presentQaFixtureCalendar(calendar: CalendarSource): CalendarSource {
  const name = presentQaFixtureCalendarName(calendar.name);
  const accountLabel = presentQaFixtureAccountLabel(calendar.accountLabel);
  return name === calendar.name && accountLabel === calendar.accountLabel
    ? calendar
    : {
        ...calendar,
        name,
        ...(accountLabel !== undefined ? { accountLabel } : {}),
      };
}

async function readCalendarPayload(input: {
  allowPartialView?: boolean;
  ownerEmail: string;
  from?: string | undefined;
  to?: string | undefined;
  query?: string | undefined;
  limit?: number | undefined;
  connectionId?: string | undefined;
  allowMissingScopes?: boolean | undefined;
  /**
 * The action asking for this payload (a view load, a sync, a prefetch), so
 * the provider call counter names the caller rather than collapsing every
 * read into one "list-events".
 */
  caller?: string | undefined;
  requestSource?: string | undefined;
}) {
  const timing = createCalendarReadTiming();
  let outcome: "success" | "error" = "error";
  try {
    const preserveIdentity = preservesCalendarCaptureIdentity(input.ownerEmail);
    const eventLimit = input.limit ?? DEFAULT_CALENDAR_EVENT_LIMIT;
    const [removedCalendarIds, colorOverrides] = await Promise.all([
      timing.measure("calendarListRemovals", () =>
        getRemovedCalendarIds(input.ownerEmail),
      ),
      timing.measure("calendarColors", () =>
        getCalendarColors(input.ownerEmail),
      ),
    ]);
    const [{ visibleCalendars, localEvents }, google] = await Promise.all([
      (async () => {
        const localCalendars = await timing.measure("localCalendars", () =>
          listCalendars(input.ownerEmail),
        );
        const fixtureCalendarIds = localCalendars
          .filter(
            (calendar) =>
              !preserveIdentity && isHiddenQaFixtureCalendar(calendar),
          )
          .map(({ id }) => id);
        const calendars = localCalendars.filter(
          ({ id }) => !fixtureCalendarIds.includes(id),
        );
        const preferences = await timing.measure("localVisibility", () =>
          getCalendarVisibility(
            input.ownerEmail,
            calendars.map(({ id }) => id),
          ),
        );
        const visibleCalendars = calendars.map((calendar) => ({
          ...calendar,
          ...(preserveIdentity && {
            referenceFixture: true as const,
            ...(calendar.id === "qa-cal-primary" && {
              primary: true,
              accountLabel: calendar.name,
            }),
          }),
          visible: effectiveCalendarVisibility(
            calendar.id,
            calendar.visible,
            preferences,
          ),
        }));
        const localEvents = await timing.measure("localEvents", () =>
          listLocalCalendarEvents({
            ...input,
            limit: eventLimit + 1,
            excludedCalendarIds: [...removedCalendarIds, ...fixtureCalendarIds],
            visibleCalendarIds: input.query?.trim()
              ? undefined
              : visibleCalendars
                  .filter(({ visible }) => visible)
                  .map(({ id }) => id),
          }),
        );
        return { visibleCalendars, localEvents };
      })(),
      listGoogleCalendarData({
        ...(input.allowPartialView ? { allowPartialView: true } : {}),
        timing,
        ...(input.connectionId !== undefined
          ? { connectionId: input.connectionId }
          : {}),
        visibilityPreferences: (ids) =>
          getCalendarVisibility(input.ownerEmail, ids),
        ...(input.from !== undefined ? { from: input.from } : {}),
        ...(input.to !== undefined ? { to: input.to } : {}),
        ...(input.query !== undefined ? { query: input.query } : {}),
        ...(input.limit !== undefined ? { limit: input.limit } : {}),
        // A removed calendar's events are not read, so they cannot consume the
        // event limit and hide a calendar the user still has in the list.
        excludedCalendarIds: removedCalendarIds,
        ...(input.caller !== undefined ? { caller: input.caller } : {}),
      }).catch((error: unknown) => {
        if (
          input.allowMissingScopes &&
          error instanceof Error &&
          "errorCode" in error &&
          error.errorCode === "MISSING_SCOPES"
        )
          return null;
        throw error;
      }),
    ]);
    // Keep local calendars and sample data separate from a connected provider's
    // calendar list. Local calendars are retained and become visible again after
    // the provider disconnects.
    const connectedProvider = Boolean(google?.connection.connected);
    const listedCalendars = connectedProvider ? [] : visibleCalendars;
    const listedLocalEvents = connectedProvider ? [] : localEvents;
    const localVisibility = new Map(
      listedCalendars.map((calendar) => [calendar.id, calendar.visible]),
    );
    const googleEventsWithColors =
      colorOverrides.size > 0
        ? (google?.events ?? []).map((event) => {
            const override = colorOverrides.get(event.calendarId);
            return override ? { ...event, calendarColor: override } : event;
          })
        : (google?.events ?? []);
    const allEvents = [
      ...listedLocalEvents.map((event) => ({
        ...event,
        calendarVisible:
          localVisibility.get(event.calendarId) ?? event.calendarVisible,
      })),
      ...googleEventsWithColors,
    ].sort(
      (left, right) =>
        Date.parse(left.startAt) - Date.parse(right.startAt) ||
        left.title.localeCompare(right.title) ||
        left.id.localeCompare(right.id),
    );
    // A calendar removed from the list keeps its provider record and stays
    // readable (the account's settings page lists it so it can come back), but
    // it is flagged out of the list and its events leave the grid.
    const removed = new Set(removedCalendarIds);
    const calendars = [...listedCalendars, ...(google?.calendars ?? [])]
      .map((calendar) => {
        const overrideColor = colorOverrides.get(calendar.id);
        const withColor = overrideColor
          ? { ...calendar, color: overrideColor }
          : calendar;
        return removed.has(calendar.id)
          ? { ...withColor, removedFromList: true, visible: false }
          : withColor;
      })
      .map((calendar) =>
        preserveIdentity ? calendar : presentQaFixtureCalendar(calendar),
      );
    // The provider calendars this read just returned are what a later calendar
    // write answers "is it primary, is it visible to me?" from, so the removal
    // action never needs a provider read of its own. It is a local record of
    // this read; a disconnected provider leaves the last good one in place.
    if (google)
      await timing.measure("providerCalendarCatalog", () =>
        rememberProviderCalendars(
          input.ownerEmail,
          {
            knownConnectionIds: google.connectionIds,
            readConnectionIds: google.catalogedConnectionIds,
            calendars: google.calendars,
          },
          input.requestSource
            ? { requestSource: input.requestSource }
            : undefined,
        ),
      );
    // The calendars this read listed are what makes "the last calendar in the
    // list" answerable by the removal write itself.
    if (google)
      await timing.measure("calendarListRecord", () =>
        rememberListedCalendars(
          input.ownerEmail,
          calendars
            .filter((calendar) => !removed.has(calendar.id))
            .map(({ id }) => id),
          input.requestSource
            ? { requestSource: input.requestSource }
            : undefined,
        ),
      );
    const events = allEvents
      .filter((event) => !removed.has(event.calendarId))
      .slice(0, eventLimit);
    const eventsWithBlocks = await timing.measure("eventBlocks", () =>
      attachEventBlocks(input.ownerEmail, events),
    );
    outcome = google ? "success" : "error";
    return {
      calendars,
      events: eventsWithBlocks,
      coverage: {
        complete: Boolean(
          input.from &&
          input.to &&
          !input.query &&
          google?.coverageComplete &&
          listedLocalEvents.length <= eventLimit &&
          allEvents.length <= eventLimit,
        ),
      },
      ...(google?.eventReadIssues
        ? { eventReadIssues: google.eventReadIssues }
        : {}),
      ...(google?.searchIncomplete ? { searchIncomplete: true } : {}),
      // Keep the busy marker on a stored mirror or an incomplete live view.
      ...(google?.providerPaused
        ? { providerPaused: google.providerPaused }
        : {}),
      googleCalendar: {
        status: google?.connection.status ?? "error",
        connected: google?.connection.connected ?? false,
      },
      ...(google === null ? { googleScopeFailure: true } : {}),
    };
  } finally {
    timing.finish(outcome);
  }
}

type CalendarPayload = Awaited<ReturnType<typeof readCalendarPayload>>;

type RangeScope = NonNullable<Parameters<typeof loadCoveringRangeSnapshot>[0]>;

const inflightRangeReads = new Set<{
  scope: RangeScope;
  startedAt: number;
  read: Promise<CalendarPayload>;
}>();

function cutToWindow(payload: CalendarPayload, scope: RangeScope) {
  const from = Date.parse(scope.from);
  const to = Date.parse(scope.to);
  return {
    ...payload,
    events: payload.events.filter(
      (event) =>
        Date.parse(event.startAt) < to && Date.parse(event.endAt) > from,
    ),
  };
}

async function hasWriteSince(
  ownerEmail: string,
  sinceMs: number,
): Promise<boolean> {
  const stamps = await readOwnerEventWriteStamps(ownerEmail);
  if (stamps.kind !== "read") return true;
  for (const at of stamps.byCalendar.values()) {
    if (at >= sinceMs) return true;
  }
  return false;
}

async function joinInflightRange(
  scope: RangeScope,
): Promise<CalendarPayload | null> {
  const owner = scope.ownerEmail.trim().toLowerCase();
  const wantFrom = Date.parse(scope.from);
  const wantTo = Date.parse(scope.to);
  for (const pending of inflightRangeReads) {
    const held = pending.scope;
    if (
      held.ownerEmail.trim().toLowerCase() !== owner ||
      (held.connectionId ?? "") !== (scope.connectionId ?? "") ||
      (held.limit ?? null) !== (scope.limit ?? null) ||
      Date.parse(held.from) > wantFrom ||
      Date.parse(held.to) < wantTo
    )
      continue;
    const payload = await pending.read.catch(() => null);
    if (
      payload &&
      payload.coverage.complete &&
      payload.googleCalendar.connected &&
      !payload.eventReadIssues &&
      !payload.providerPaused &&
      !(await hasWriteSince(scope.ownerEmail, pending.startedAt)) &&
      (await storedPayloadStillBound(payload, scope.connectionId))
    )
      return cutToWindow(payload, scope);
  }
  return null;
}

async function storedPayloadStillBound(
  payload: CalendarPayload,
  connectionId: string | undefined,
): Promise<boolean> {
  const bindings = new Map<string, string>();
  for (const calendar of payload.calendars) {
    const ref = decodeGoogleCalendarId(calendar.id);
    if (ref) bindings.set(ref.connectionId, ref.accountId);
  }
  const accounts = (await getAvailableConnections()).filter(
    (account) => connectionId === undefined || account.id === connectionId,
  );
  return (
    bindings.size === accounts.length &&
    accounts.every((account) => bindings.get(account.id) === account.accountId)
  );
}

async function storedPayloadForRange(
  scope: RangeScope,
  maxAgeMs?: number,
): Promise<StoredRangeSnapshot<
  CalendarPayload & { storedRangeSnapshot: true }
> | null> {
  const stored = await loadCoveringRangeSnapshot<CalendarPayload>(
    scope,
    Date.now(),
    maxAgeMs,
  );
  if (!stored) return null;
  const { payload } = stored;
  if (
    !payload.coverage?.complete ||
    !payload.googleCalendar?.connected ||
    payload.eventReadIssues
  )
    return null;
  const savedAt = Date.parse(stored.savedAt);
  if (await hasWriteSince(scope.ownerEmail, savedAt)) return null;
  if (!(await storedPayloadStillBound(payload, scope.connectionId)))
    return null;
  return {
    payload: { ...cutToWindow(payload, scope), storedRangeSnapshot: true },
    savedAt: stored.savedAt,
  };
}

export async function listCalendarPayload(
  input: Omit<Parameters<typeof readCalendarPayload>[0], "allowPartialView"> & {
    preferStored?: boolean;
    staleWhileRevalidate?: boolean;
  },
): Promise<
  CalendarPayload & {
    storedRangeSnapshot?: true;
  }
> {
  const scope =
    input.from && input.to && !input.query?.trim()
      ? {
          ownerEmail: input.ownerEmail,
          from: input.from,
          to: input.to,
          connectionId: input.connectionId,
          limit: input.limit,
        }
      : null;
  const { preferStored, staleWhileRevalidate, ...params } = input;
  const readInput = {
    ...params,
    ...(staleWhileRevalidate && params.caller === "view-load"
      ? { allowPartialView: true }
      : {}),
  };
  if (scope && staleWhileRevalidate) {
    let stored: Awaited<ReturnType<typeof storedPayloadForRange>> = null;
    try {
      stored = await storedPayloadForRange(scope, STALE_RANGE_MAX_AGE_MS);
    } catch (error) {
      console.warn(
        JSON.stringify({
          event: "calendar.range_snapshot.read_failed",
          message: error instanceof Error ? error.message : String(error),
        }),
      );
    }
    if (stored) {
      const matching = [...inflightRangeReads].some(
        (pending) =>
          pending.scope.ownerEmail.trim().toLowerCase() ===
            scope.ownerEmail.trim().toLowerCase() &&
          pending.scope.from === scope.from &&
          pending.scope.to === scope.to &&
          (pending.scope.connectionId ?? "") === (scope.connectionId ?? "") &&
          (pending.scope.limit ?? null) === (scope.limit ?? null),
      );
      if (!matching) {
        const startedAt = Date.now();
        const entry = {
          scope,
          startedAt,
          read: readAndStoreRange(scope, readInput, new Date(startedAt)),
        };
        inflightRangeReads.add(entry);
        const refresh = entry.read
          .catch(() => {
            console.warn(
              JSON.stringify({
                event: "calendar.range_snapshot.refresh_failed",
              }),
            );
          })
          .finally(() => inflightRangeReads.delete(entry));
        const waitUntil =
          getRequestRunContext()?.waitUntil ?? platformWaitUntil();
        if (waitUntil) waitUntil(refresh);
      }
      return stored.payload;
    }
  }
  if (scope && preferStored) {
    const stored = await storedPayloadForRange(scope).catch(() => null);
    if (stored) return stored.payload;
    const inflight = await joinInflightRange(scope);
    if (inflight) return inflight;
  }
  if (!scope || preferStored) return readAndStoreRange(scope, readInput);
  const startedAt = Date.now();
  const entry = {
    scope,
    startedAt,
    read: readAndStoreRange(scope, readInput, new Date(startedAt)),
  };
  inflightRangeReads.add(entry);
  try {
    return await entry.read;
  } finally {
    inflightRangeReads.delete(entry);
  }
}

async function readAndStoreRange(
  scope: RangeScope | null,
  readInput: Parameters<typeof readCalendarPayload>[0],
  readStartedAt = new Date(),
): Promise<CalendarPayload> {
  try {
    const payload = await readCalendarPayload(readInput);
    if (
      scope &&
      payload.coverage.complete &&
      payload.googleCalendar.connected &&
      !payload.eventReadIssues
    )
      await saveRangeSnapshot(scope, payload, readStartedAt).catch(() => {});
    return payload;
  } catch (error) {
    if (!scope || !isProviderThrottledError(error)) throw error;
    const stored = await storedPayloadForRange(scope, STALE_RANGE_MAX_AGE_MS);
    if (!stored) throw error;
    return {
      ...stored.payload,
      coverage: { complete: false },
      providerPaused: { storedAt: stored.savedAt },
    };
  }
}

async function attachEventBlocks(
  ownerEmail: string,
  events: CalendarEvent[],
): Promise<CalendarEvent[]> {
  if (events.length === 0) return events;
  const db = await getReadyDb();
  const rows = await db
    .select({
      sourceEventId: schema.eventBlocks.sourceEventId,
      destinationCalendarId: schema.eventBlocks.destinationCalendarId,
      details: schema.eventBlocks.details,
    })
    .from(schema.eventBlocks)
    .where(
      events.length > 1000
        ? eq(schema.eventBlocks.ownerEmail, ownerEmail)
        : and(
            eq(schema.eventBlocks.ownerEmail, ownerEmail),
            inArray(
              schema.eventBlocks.sourceEventId,
              events.map((event) => event.id),
            ),
          ),
    );
  const blocksBySource = new Map<string, CalendarEvent["blockedOnCalendars"]>();
  for (const row of rows) {
    const blocks = blocksBySource.get(row.sourceEventId) ?? [];
    blocks.push({
      calendarId: row.destinationCalendarId,
      details: row.details as CalendarEventBlockDetails,
    });
    blocksBySource.set(row.sourceEventId, blocks);
  }
  return events.map((event) => {
    const blockedOnCalendars = blocksBySource.get(event.id);
    return blockedOnCalendars ? { ...event, blockedOnCalendars } : event;
  });
}

export async function listExportableLocalCalendars(ownerEmail: string) {
  const [calendars, removedIds] = await Promise.all([
    listCalendars(ownerEmail),
    getRemovedCalendarIds(ownerEmail),
  ]);
  const removed = new Set(removedIds);
  return calendars
    .filter((calendar) => !calendar.readOnly && !removed.has(calendar.id))
    .map(({ id, name }) => ({ id, name }));
}

async function requireLocalTransferCalendar(
  ownerEmail: string,
  calendarId: string,
) {
  const calendar = (await listExportableLocalCalendars(ownerEmail)).find(
    ({ id }) => id === calendarId,
  );
  if (!calendar) {
    fail("Calendar not found.", {
      errorCode: "calendar_not_found",
      statusCode: 404,
    });
  }
  return calendar;
}

export async function readLocalCalendarForExport(
  ownerEmail: string,
  calendarId: string,
  limit: number,
) {
  const calendar = await requireLocalTransferCalendar(ownerEmail, calendarId);
  const events = await listLocalCalendarEvents({
    ownerEmail,
    visibleCalendarIds: [calendarId],
    limit,
  });
  return { calendar, events };
}

export async function importLocalCalendarEvents(
  ownerEmail: string,
  calendarId: string,
  events: CalendarImportEvent[],
) {
  await requireLocalTransferCalendar(ownerEmail, calendarId);

  const copies = new Map<string, number>();
  const now = new Date().toISOString();
  const values = events.map(({ uid, ...event }) => {
    let key: string;
    if (uid) {
      key = JSON.stringify(["uid", uid]);
    } else {
      const content = JSON.stringify(event);
      const index = copies.get(content) ?? 0;
      copies.set(content, index + 1);
      key = JSON.stringify(["row", content, index]);
    }
    const hex = createHash("sha256")
      .update(JSON.stringify(["calendar-import", ownerEmail, calendarId, key]))
      .digest("hex");
    return {
      ...event,
      id: formatLocalEventId(hex),
      calendarId,
      ownerEmail,
      createdAt: now,
      updatedAt: now,
    };
  });

  const db = await getReadyDb();
  const inserted = await db
    .insert(schema.calendarEvents)
    .values(values)
    .onConflictDoNothing({ target: schema.calendarEvents.id })
    .returning({ id: schema.calendarEvents.id });
  if (inserted.length) await recordLocalEventWrite(ownerEmail, calendarId);
  return {
    imported: inserted.length,
    skipped: values.length - inserted.length,
  };
}

export async function listCalendarEvents(input: {
  ownerEmail: string;
  from?: string;
  to?: string;
  query?: string;
  limit?: number;
  connectionId?: string;
  caller?: string;
}): Promise<CalendarEvent[]> {
  const payload = await listCalendarPayload({
    ...input,
    caller: input.caller ?? "list-events",
  });
  return payload.events;
}

const LOCAL_EVENT_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// A provider event id or an occurrence id (`<seriesId>_20270316T170000Z`), as the provider writes it.
const RAW_GOOGLE_EVENT_ID = /^[A-Za-z0-9_-]{5,1024}$/;

export async function canonicalEventId(
  ownerEmail: string,
  eventId: string,
): Promise<string> {
  if (eventId.startsWith("cev_"))
    return resolveShortEventRef(ownerEmail, eventId);
  if (
    eventId.startsWith("gcal_event_") ||
    LOCAL_EVENT_ID.test(eventId) ||
    !RAW_GOOGLE_EVENT_ID.test(eventId)
  )
    return eventId;
  const db = await getReadyDb();
  const [local] = await db
    .select({ id: schema.calendarEvents.id })
    .from(schema.calendarEvents)
    .where(
      and(
        eq(schema.calendarEvents.ownerEmail, ownerEmail),
        eq(schema.calendarEvents.id, eventId),
      ),
    )
    .limit(1);
  if (local) return eventId;
  return (await resolveRawGoogleEventId(eventId, ownerEmail)) ?? eventId;
}

export async function getCalendarEvent(input: {
  ownerEmail: string;
  eventId: string;
}): Promise<CalendarEvent | null> {
  const db = await getReadyDb();
  const [event] = await db
    .select({
      id: schema.calendarEvents.id,
      calendarId: schema.calendarEvents.calendarId,
      title: schema.calendarEvents.title,
      startAt: schema.calendarEvents.startAt,
      endAt: schema.calendarEvents.endAt,
      allDay: schema.calendarEvents.allDay,
      location: schema.calendarEvents.location,
      description: schema.calendarEvents.description,
      colorId: schema.calendarEvents.colorId,
      transparency: schema.calendarEvents.transparency,
      visibility: schema.calendarEvents.visibility,
      attendeesJson: schema.calendarEvents.attendeesJson,
      organizerEmail: schema.calendarEvents.organizerEmail,
      organizerDisplayName: schema.calendarEvents.organizerDisplayName,
      organizerSelf: schema.calendarEvents.organizerSelf,
      responseStatus: schema.calendarEvents.responseStatus,
      attachmentsJson: schema.calendarEvents.attachmentsJson,
      calendarName: schema.calendars.name,
      calendarColor: schema.calendars.color,
      calendarVisible: schema.calendars.visible,
    })
    .from(schema.calendarEvents)
    .innerJoin(
      schema.calendars,
      and(
        eq(schema.calendarEvents.calendarId, schema.calendars.id),
        eq(schema.calendarEvents.ownerEmail, schema.calendars.ownerEmail),
      ),
    )
    .where(
      and(
        eq(schema.calendarEvents.ownerEmail, input.ownerEmail),
        eq(schema.calendarEvents.id, input.eventId),
        eq(schema.calendars.ownerEmail, input.ownerEmail),
      ),
    )
    .limit(1);
  if (!event) return null;
  const {
    transparency: rawTransparency,
    visibility: rawVisibility,
    attendeesJson: rawAttendeesJson,
    organizerEmail: rawOrganizerEmail,
    organizerDisplayName: rawOrganizerDisplayName,
    organizerSelf: rawOrganizerSelf,
    responseStatus: rawResponseStatus,
    attachmentsJson: rawAttachmentsJson,
    ...rest
  } = event;
  const preserveIdentity = preservesCalendarCaptureIdentity(input.ownerEmail);
  return {
    ...rest,
    calendarName: preserveIdentity
      ? rest.calendarName
      : presentQaFixtureCalendarName(rest.calendarName),
    calendarColor: normalizeColor(rest.calendarColor),
    ...localEventMetadata({
      preserveIdentity,
      transparency: rawTransparency,
      visibility: rawVisibility,
      attendeesJson: rawAttendeesJson,
      organizerEmail: rawOrganizerEmail,
      organizerDisplayName: rawOrganizerDisplayName,
      organizerSelf: rawOrganizerSelf,
      responseStatus: rawResponseStatus,
      attachmentsJson: rawAttachmentsJson,
    }),
    ...(isReadOnlyLocalCalendarName(rest.calendarName)
      ? {
          readOnly: true,
          ...(!rawTransparency ? { transparency: "transparent" as const } : {}),
          ...(!rawVisibility ? { visibility: "public" as const } : {}),
        }
      : {}),
  };
}

export function throwCalendarNameTaken(): never {
  return fail("A calendar with that name already exists.", {
    errorCode: "calendar_name_taken",
    statusCode: 409,
  });
}

export async function createCalendar(input: {
  ownerEmail: string;
  name: string;
  color?: CalendarColor | undefined;
}): Promise<CalendarSource> {
  const name = input.name.trim();
  if (!name)
    fail("Calendar name cannot be empty.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  if ((await getGoogleCalendarConnectionStatus(input.ownerEmail)).connected)
    fail(
      "A Google Calendar account is connected, so a new local calendar would be hidden from every read. Write events to one of the connected account's calendars from list-events calendars[].id instead.",
      {
        errorCode: "local_calendar_unavailable",
        statusCode: 422,
      },
    );
  const db = await getReadyDb();
  const timestamp = new Date().toISOString();
  const [calendar] = await db
    .insert(schema.calendars)
    .values({
      id: randomUUID(),
      name,
      color: input.color ?? "blue",
      visible: true,
      ownerEmail: input.ownerEmail,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    .onConflictDoNothing()
    .returning();
  if (!calendar) throwCalendarNameTaken();
  await recordLocalEventWrite(input.ownerEmail, calendar.id);
  return toCalendarSource(calendar);
}

export async function updateCalendar(input: {
  ownerEmail: string;
  calendarId: string;
  name?: string | undefined;
  color?: CalendarColor | undefined;
  visible?: boolean | undefined;
}): Promise<CalendarSource> {
  if (
    input.name === undefined &&
    input.color === undefined &&
    input.visible === undefined
  ) {
    fail("Provide a calendar name, color, or visibility to update.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
  const name = input.name?.trim();
  if (input.name !== undefined && !name) {
    fail("Calendar name cannot be empty.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
  const db = await getReadyDb();
  if (name !== undefined) {
    const [currentCalendar] = await db
      .select({ name: schema.calendars.name })
      .from(schema.calendars)
      .where(
        and(
          eq(schema.calendars.ownerEmail, input.ownerEmail),
          eq(schema.calendars.id, input.calendarId),
        ),
      )
      .limit(1);
    if (!currentCalendar)
      fail("Calendar not found.", {
        errorCode: "calendar_not_found",
        statusCode: 404,
      });
    assertWritableLocalCalendarName(currentCalendar.name);
  }
  if (name) {
    const taken = await db
      .select({ id: schema.calendars.id })
      .from(schema.calendars)
      .where(
        and(
          eq(schema.calendars.ownerEmail, input.ownerEmail),
          eq(schema.calendars.name, name),
          ne(schema.calendars.id, input.calendarId),
        ),
      )
      .limit(1);
    if (taken.length) throwCalendarNameTaken();
  }
  const [calendar] = await db
    .update(schema.calendars)
    .set({
      ...(name ? { name } : {}),
      ...(input.color ? { color: input.color } : {}),
      ...(input.visible !== undefined ? { visible: input.visible } : {}),
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(schema.calendars.ownerEmail, input.ownerEmail),
        eq(schema.calendars.id, input.calendarId),
      ),
    )
    .returning();
  if (!calendar)
    fail("Calendar not found.", {
      errorCode: "calendar_not_found",
      statusCode: 404,
    });
  await recordLocalEventWrite(input.ownerEmail, calendar.id);
  return toCalendarSource(calendar);
}

type CreateCalendarEventInput = {
  ownerEmail: string;
  calendarId: string;
  /** Client-chosen provider event id; only Google calendars honor it. */
  eventId?: string;
  title: string;
  startAt: string;
  endAt: string;
  allDay?: boolean;
  eventType?: CalendarEventCreateType;
  autoDeclineMode?: CalendarEventAutoDeclineMode;
  location?: string;
  description?: string;
  colorId?: GoogleEventColorId | null;
  timeZone?: string;
  recurrence?: string[];
  attendees?: CalendarEventAttendeeInput[];
  transparency?: "opaque" | "transparent";
  visibility?: "default" | "public" | "private" | "confidential";
  remindersUseDefault?: boolean;
  reminders?: CalendarEventReminder[];
  conferenceAction?: CalendarEventConferenceAction;
  customConferenceUrl?: string;
  customConferenceName?: string;
  attachments?: Array<{ url: string; title: string }>;
  sendUpdates?: CalendarEventGuestUpdateMode;
};

async function resolveLocalDefaultCalendar(
  ownerEmail: string,
): Promise<string | null> {
  if ((await getGoogleCalendarConnectionStatus(ownerEmail)).connected)
    return null;
  const calendars = await listCalendars(ownerEmail);
  return (
    calendars.find((calendar) => calendar.visible)?.id ??
    calendars[0]?.id ??
    null
  );
}

export async function resolveSavedDefaultCalendar(
  ownerEmail: string,
): Promise<string | null> {
  const { defaultCalendarId } = parseCalendarViewSettings(
    await getUserSetting(ownerEmail, CALENDAR_VIEW_SETTINGS_KEY),
  );
  if (!defaultCalendarId) return null;
  const status = await getGoogleCalendarConnectionStatus(ownerEmail);
  const ref = decodeGoogleCalendarId(defaultCalendarId);
  if (ref) {
    const connection = status.connections.find(
      (entry) =>
        entry.id === ref.connectionId &&
        entry.status === "connected" &&
        entry.grantedToApp,
    );
    if (!connection) return null;
    const calendars = await listAvailableGoogleCalendarSources([connection.id]);
    const calendar = calendars.find(({ id }) => id === defaultCalendarId);
    return calendar &&
      calendar.readOnly !== true &&
      (calendar.accessRole === "owner" || calendar.accessRole === "writer")
      ? calendar.id
      : null;
  }
  if (defaultCalendarId.startsWith("gcal_calendar_") || status.connected)
    return null;
  const calendars = await listCalendars(ownerEmail);
  return calendars.some(({ id }) => id === defaultCalendarId)
    ? defaultCalendarId
    : null;
}

/** Creates on the named or saved writable calendar, else the sole writable Google primary or sole local calendar. */
export async function createCalendarEvent(
  input: Omit<CreateCalendarEventInput, "calendarId"> & {
    calendarId?: string | undefined;
  },
): Promise<CalendarEvent> {
  if (input.calendarId !== undefined)
    return createCalendarEventOn({ ...input, calendarId: input.calendarId });
  const calendarId = await resolveDefaultEventCalendar(input.ownerEmail);
  return createCalendarEventOn({ ...input, calendarId });
}

export async function resolveDefaultEventCalendar(
  ownerEmail: string,
): Promise<string> {
  const calendarId =
    (await resolveSavedDefaultCalendar(ownerEmail)) ??
    (await resolveDefaultGoogleCalendar(ownerEmail)) ??
    (await resolveLocalDefaultCalendar(ownerEmail));
  if (!calendarId) {
    // Ranked runs see this intermittently while the next read finds the granted account; these say
    // whether the request reached the connection store without its org (which lists no connections).
    const status = await getGoogleCalendarConnectionStatus(ownerEmail);
    const choices = (await listWritablePrimaryGoogleCalendars(ownerEmail)).map(
      (calendar) => ({
        calendarId: calendar.id,
        name: calendar.email ?? calendar.name,
      }),
    );
    fail(
      choices.length > 1
        ? `More than one connected account has a writable primary calendar and no default calendar is saved. Ask which to use (${choices
            .map(({ name }) => name)
            .join(
              ", ",
            )}) and pass its calendarId, or save a default calendar in settings.`
        : "No single writable primary calendar could be chosen. Pass calendarId from list-events calendars[].id.",
      {
        errorCode: "calendar_default_unavailable",
        statusCode: 422,
        details: {
          ...(choices.length > 1 ? { choices } : {}),
          requestOrgScoped: Boolean(getRequestOrgId()),
          googleConnections: status.connections.length,
          grantedGoogleConnections: status.connections.filter(
            (entry) => entry.status === "connected" && entry.grantedToApp,
          ).length,
        },
      },
    );
  }
  return calendarId;
}

/** "primary" or an email address: a provider-side name for a calendar, never a local calendar id. */
function isProviderCalendarAlias(calendarId: string): boolean {
  return (
    calendarId.trim().toLowerCase() === "primary" || calendarId.includes("@")
  );
}

function unresolvedCalendarAlias(input: { calendarId: string }): never {
  fail(
    `No single connected calendar answers to "${input.calendarId}". Pass calendarId from list-events calendars[].id, or omit calendarId to use the default calendar.`,
    { errorCode: "calendar_not_found", statusCode: 404 },
  );
}

async function createCalendarEventOn(
  input: CreateCalendarEventInput,
): Promise<CalendarEvent> {
  if (input.colorId != null && !isGoogleEventColorId(input.colorId)) {
    fail("Unsupported event color id.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
  if (input.calendarId.startsWith("gcal_calendar_")) {
    return createGoogleCalendarEvent(input);
  }
  if (hasGoogleOnlyEventFields(input)) {
    const alias = await resolveGoogleCalendarAlias(
      input.calendarId,
      input.ownerEmail,
    );
    if (alias)
      return createGoogleCalendarEvent({ ...input, calendarId: alias });
    // "primary" or an address is never a local calendar id, so "only supported for Google
    // Calendar events" would send the caller looking for a provider problem it does not have.
    if (isProviderCalendarAlias(input.calendarId))
      unresolvedCalendarAlias(input);
  }
  assertGoogleOnlyEventFields(input);
  const db = await getReadyDb();
  const title = input.title.trim();
  let startAt = normalizeTimestamp(input.startAt, "Start time");
  let endAt = normalizeTimestamp(input.endAt, "End time");
  if (Date.parse(endAt) <= Date.parse(startAt)) {
    fail("End time must be after start time.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
  let calendar = await findCalendar(input.ownerEmail, input.calendarId);
  if (!calendar) {
    const alias = await resolveGoogleCalendarAlias(
      input.calendarId,
      input.ownerEmail,
    );
    if (alias)
      return createGoogleCalendarEvent({ ...input, calendarId: alias });
    if (input.calendarId.trim().toLowerCase() === "primary") {
      const [match, duplicate] = (await listCalendars(input.ownerEmail)).filter(
        ({ name }) => name.trim().toLowerCase() === "primary",
      );
      if (match && !duplicate) {
        calendar = await findCalendar(input.ownerEmail, match.id);
      }
    }
  }
  if (!calendar) {
    fail("Calendar not found.", {
      errorCode: "calendar_not_found",
      statusCode: 404,
    });
  }
  assertWritableLocalCalendar(calendar);
  const timestamp = new Date().toISOString();
  // A keyed create (clientMutationId) inserts under an id derived from its key, so a retry after a
  // lost result returns the row the first attempt wrote instead of a duplicate.
  const keyedId = localEventIdForWriteKey(input.ownerEmail);
  if (keyedId) {
    const [existing] = await db
      .select()
      .from(schema.calendarEvents)
      .where(
        and(
          eq(schema.calendarEvents.ownerEmail, input.ownerEmail),
          eq(schema.calendarEvents.id, keyedId),
        ),
      )
      .limit(1);
    if (existing) return toCalendarEvent(existing, calendar);
  }
  if (
    input.allDay &&
    !startAt.endsWith("T00:00:00.000Z") &&
    getRequestUserEmail() === input.ownerEmail
  ) {
    const zone = await resolveDisplayTimeZone(input.ownerEmail);
    if (zone) {
      const start = calendarWallTimeAt(Date.parse(startAt), zone);
      const end = calendarWallTimeAt(Date.parse(endAt), zone);
      if (
        [start, end].every(
          (time) =>
            time.hour === 0 &&
            time.minute === 0 &&
            time.second === 0 &&
            time.millisecond === 0,
        )
      ) {
        startAt = `${formatWallDateKey(start)}T00:00:00.000Z`;
        endAt = `${formatWallDateKey(end)}T00:00:00.000Z`;
      }
    }
  }
  const createdAttendees =
    input.attendees !== undefined
      ? mergeLocalAttendees(undefined, input.attendees, input.ownerEmail)
      : undefined;
  const createdResponseStatus = createdAttendees?.find(
    (attendee) => attendee.self,
  )?.responseStatus;
  const createdAttachments =
    input.attachments !== undefined
      ? normalizeLocalAttachments(input.attachments)
      : undefined;
  const [event] = await db
    .insert(schema.calendarEvents)
    .values({
      id: keyedId ?? randomUUID(),
      calendarId: calendar.id,
      title,
      startAt,
      endAt,
      allDay: input.allDay ?? false,
      location: input.location?.trim() ?? "",
      description: input.description?.trim() ?? "",
      ...(input.colorId !== undefined ? { colorId: input.colorId } : {}),
      ...(input.transparency !== undefined
        ? { transparency: input.transparency }
        : {}),
      ...(input.visibility !== undefined
        ? { visibility: input.visibility }
        : {}),
      ...(createdAttendees !== undefined
        ? {
            attendeesJson: JSON.stringify(createdAttendees),
            organizerEmail: input.ownerEmail,
            organizerSelf: true,
            ...(createdResponseStatus
              ? { responseStatus: createdResponseStatus }
              : {}),
          }
        : {}),
      ...(createdAttachments && createdAttachments.length > 0
        ? { attachmentsJson: JSON.stringify(createdAttachments) }
        : {}),
      ownerEmail: input.ownerEmail,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    .returning();
  if (!event) throw new Error("Event was not created.");
  await recordLocalEventWrite(input.ownerEmail, calendar.id);
  return toCalendarEvent(event, calendar);
}

async function recordLocalEventWrite(ownerEmail: string, calendarId: string) {
  try {
    await recordCalendarEventWrite(ownerEmail, calendarId);
  } catch (error) {
    console.error(
      "[calendar-2] local event write stamp not recorded",
      error instanceof Error ? error.message : String(error),
    );
  }
}

export async function updateCalendarEvent(input: {
  recurrenceScope?: "all" | "following";
  /** A type change on update: default, focus time or out-of-office (never birthday). */
  eventType?: CalendarEventUpdateType;
  autoDeclineMode?: CalendarEventAutoDeclineMode;
  ownerEmail: string;
  eventId: string;
  calendarId?: string;
  title?: string;
  expectedTitles?: string[];
  startAt?: string;
  endAt?: string;
  allDay?: boolean;
  location?: string;
  description?: string;
  colorId?: GoogleEventColorId | null;
  timeZone?: string;
  recurrence?: string[];
  attendees?: CalendarEventAttendeeInput[];
  selfResponseStatus?: "accepted" | "declined" | "tentative";
  selfResponseComment?: string;
  /** How far the connected account's response reaches; "all" includes the series parent. */
  responseScope?: "single" | "all";
  selfResponse?: "accepted" | "declined" | "tentative";
  transparency?: "opaque" | "transparent";
  visibility?: "default" | "public" | "private" | "confidential";
  remindersUseDefault?: boolean;
  reminders?: CalendarEventReminder[];
  conferenceAction?: CalendarEventConferenceAction;
  customConferenceUrl?: string;
  customConferenceName?: string;
  attachments?: Array<{ url: string; title: string }>;
  sendUpdates?: CalendarEventGuestUpdateMode;
}): Promise<CalendarEvent> {
  if (input.colorId != null && !isGoogleEventColorId(input.colorId)) {
    fail("Unsupported event color id.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
  input = {
    ...input,
    eventId: await canonicalEventId(input.ownerEmail, input.eventId),
  };
  if (input.eventId.startsWith("gcal_event_")) {
    if (
      input.calendarId !== undefined &&
      !input.calendarId.startsWith("gcal_calendar_")
    ) {
      // The destination named as "primary" or an address: resolve it like a create does, so the
      // event's own calendar reads as "no move" instead of a move to another account.
      const alias = await resolveGoogleCalendarAlias(
        input.calendarId,
        input.ownerEmail,
      );
      if (!alias && isProviderCalendarAlias(input.calendarId))
        unresolvedCalendarAlias({ calendarId: input.calendarId });
      if (alias) input = { ...input, calendarId: alias };
    }
    const timingOnly =
      !input.recurrenceScope &&
      (input.startAt !== undefined ||
        input.endAt !== undefined ||
        input.allDay !== undefined);
    return updateGoogleCalendarEvent(
      timingOnly ? { ...input, refuseSeriesParentMove: true } : input,
    );
  }
  assertGoogleOnlyEventFields(input);
  const db = await getReadyDb();
  const nextSelfResponseStatus = input.selfResponseStatus ?? input.selfResponse;
  if (
    input.calendarId === undefined &&
    input.title === undefined &&
    input.startAt === undefined &&
    input.endAt === undefined &&
    input.allDay === undefined &&
    input.location === undefined &&
    input.description === undefined &&
    input.colorId === undefined &&
    input.transparency === undefined &&
    input.visibility === undefined &&
    input.attendees === undefined &&
    input.attachments === undefined &&
    nextSelfResponseStatus === undefined &&
    input.selfResponseComment === undefined
  ) {
    fail("Provide at least one event field to update.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
  const current = await getCalendarEvent({
    ownerEmail: input.ownerEmail,
    eventId: input.eventId,
  });
  if (!current)
    fail("Event not found.", {
      errorCode: "calendar_event_not_found",
      statusCode: 404,
    });
  assertWritableLocalCalendarName(current.calendarName);
  const title = input.title?.trim();
  const rename =
    title !== undefined && input.expectedTitles
      ? { title, expectedTitles: input.expectedTitles }
      : undefined;
  if (
    rename &&
    isEventTitleOverwrite(current.title, rename.expectedTitles, rename.title)
  )
    refuseEventTitleOverwrite();
  if (
    input.allDay !== undefined &&
    input.allDay !== current.allDay &&
    (input.startAt === undefined || input.endAt === undefined)
  ) {
    fail("Provide start and end times when changing all-day status.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
  const startAt =
    input.startAt !== undefined
      ? normalizeTimestamp(input.startAt, "Start time")
      : current.startAt;
  const endAt =
    input.endAt !== undefined
      ? normalizeTimestamp(input.endAt, "End time")
      : current.endAt;
  if (Date.parse(endAt) <= Date.parse(startAt)) {
    fail("End time must be after start time.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
  const calendar = await findCalendar(
    input.ownerEmail,
    input.calendarId ?? current.calendarId,
  );
  if (!calendar)
    fail("Calendar not found.", {
      errorCode: "calendar_not_found",
      statusCode: 404,
    });
  assertWritableLocalCalendarName(calendar.name);

  const attendeesMutated =
    input.attendees !== undefined ||
    nextSelfResponseStatus !== undefined ||
    input.selfResponseComment !== undefined;
  let nextAttendees =
    input.attendees !== undefined
      ? mergeLocalAttendees(
          current.attendees,
          input.attendees,
          input.ownerEmail,
        )
      : current.attendees
        ? [...current.attendees]
        : undefined;
  if (
    nextSelfResponseStatus !== undefined ||
    input.selfResponseComment !== undefined
  ) {
    nextAttendees = applyLocalSelfResponse(
      nextAttendees,
      input.ownerEmail,
      nextSelfResponseStatus,
      input.selfResponseComment,
    );
  }
  const nextResponseStatus =
    nextSelfResponseStatus ??
    nextAttendees?.find((attendee) => attendee.self)?.responseStatus;
  const nextAttachments =
    input.attachments !== undefined
      ? normalizeLocalAttachments(input.attachments)
      : undefined;

  const [event] = await db
    .update(schema.calendarEvents)
    .set({
      ...(input.calendarId !== undefined ? { calendarId: calendar.id } : {}),
      ...(title !== undefined ? { title } : {}),
      ...(input.startAt !== undefined ? { startAt } : {}),
      ...(input.endAt !== undefined ? { endAt } : {}),
      ...(input.allDay !== undefined ? { allDay: input.allDay } : {}),
      ...(input.location !== undefined
        ? { location: input.location.trim() }
        : {}),
      ...(input.description !== undefined
        ? { description: input.description.trim() }
        : {}),
      ...(input.colorId !== undefined ? { colorId: input.colorId } : {}),
      ...(input.transparency !== undefined
        ? { transparency: input.transparency }
        : {}),
      ...(input.visibility !== undefined
        ? { visibility: input.visibility }
        : {}),
      ...(attendeesMutated
        ? {
            attendeesJson:
              nextAttendees !== undefined
                ? JSON.stringify(nextAttendees)
                : null,
            ...(nextResponseStatus !== undefined
              ? { responseStatus: nextResponseStatus }
              : {}),
          }
        : {}),
      ...(nextAttachments !== undefined
        ? {
            attachmentsJson:
              nextAttachments.length > 0
                ? JSON.stringify(nextAttachments)
                : null,
          }
        : {}),
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(schema.calendarEvents.ownerEmail, input.ownerEmail),
        eq(schema.calendarEvents.id, input.eventId),
        rename
          ? inArray(schema.calendarEvents.title, [
              current.title,
              ...rename.expectedTitles,
              rename.title,
            ])
          : undefined,
        input.startAt !== undefined && input.endAt === undefined
          ? sql`${schema.calendarEvents.endAt}::timestamptz > ${startAt}::timestamptz`
          : undefined,
        input.endAt !== undefined && input.startAt === undefined
          ? sql`${schema.calendarEvents.startAt}::timestamptz < ${endAt}::timestamptz`
          : undefined,
      ),
    )
    .returning();
  if (!event) {
    const [still] = await db
      .select({
        id: schema.calendarEvents.id,
        title: schema.calendarEvents.title,
      })
      .from(schema.calendarEvents)
      .where(
        and(
          eq(schema.calendarEvents.ownerEmail, input.ownerEmail),
          eq(schema.calendarEvents.id, input.eventId),
        ),
      );
    if (
      still &&
      rename &&
      isEventTitleOverwrite(still.title, rename.expectedTitles, rename.title)
    )
      refuseEventTitleOverwrite();
    if (still)
      fail("The event changed while you were editing; reload and retry.", {
        errorCode: "calendar_event_conflict",
        statusCode: 409,
      });
    fail("Event not found.", {
      errorCode: "calendar_event_not_found",
      statusCode: 404,
    });
  }
  await recordLocalEventWrite(input.ownerEmail, calendar.id);
  if (current.calendarId !== calendar.id)
    await recordLocalEventWrite(input.ownerEmail, current.calendarId);
  return toCalendarEvent(event, calendar);
}

export async function deleteCalendarEvent(input: {
  ownerEmail: string;
  eventId: string;
  recurrenceScope?: "all" | "following";
  sendUpdates?: CalendarEventGuestUpdateMode;
}): Promise<void | CalendarEventDeletionResult> {
  input = {
    ...input,
    eventId: await canonicalEventId(input.ownerEmail, input.eventId),
  };
  if (input.eventId.startsWith("gcal_event_")) {
    const result = await deleteGoogleCalendarEvent({
      eventId: input.eventId,
      ...(input.recurrenceScope
        ? { recurrenceScope: input.recurrenceScope }
        : {}),
      ...(input.sendUpdates !== undefined
        ? { sendUpdates: input.sendUpdates }
        : {}),
    });
    await removeBlocksForDeletedSource(input.ownerEmail, input.eventId);
    if (result && "deletedSeries" in result) {
      await removeBlocksForDeletedSeries({
        ownerEmail: input.ownerEmail,
        calendarId: result.deletedSeries.calendarId,
        recurringEventId: result.deletedSeries.recurringEventId,
      });
    } else if (result && "truncatedSeries" in result) {
      await removeBlocksForDeletedSeries({
        ownerEmail: input.ownerEmail,
        calendarId: result.truncatedSeries.calendarId,
        recurringEventId: result.truncatedSeries.recurringEventId,
        fromOriginalStartAt: result.truncatedSeries.fromOriginalStartAt,
      });
    }
    return result;
  }
  if (input.recurrenceScope)
    fail("Series deletion requires a Google Calendar event.", {
      errorCode: "calendar_series_delete_unsupported",
      statusCode: 422,
    });
  if (input.sendUpdates !== undefined && input.sendUpdates !== "none") {
    fail(
      "Guest update delivery is only supported for Google Calendar events.",
      { errorCode: "calendar_provider_unsupported", statusCode: 400 },
    );
  }
  const current = await getCalendarEvent({
    ownerEmail: input.ownerEmail,
    eventId: input.eventId,
  });
  if (!current)
    fail("Event not found.", {
      errorCode: "calendar_event_not_found",
      statusCode: 404,
    });
  assertWritableLocalCalendarName(current.calendarName);
  await removeBlocksForDeletedSource(input.ownerEmail, input.eventId);
  const db = await getReadyDb();
  const deleted = await db
    .delete(schema.calendarEvents)
    .where(
      and(
        eq(schema.calendarEvents.ownerEmail, input.ownerEmail),
        eq(schema.calendarEvents.id, input.eventId),
      ),
    )
    .returning({
      id: schema.calendarEvents.id,
      calendarId: schema.calendarEvents.calendarId,
    });
  const deletedRow = deleted[0];
  if (!deletedRow)
    fail("Event not found.", {
      errorCode: "calendar_event_not_found",
      statusCode: 404,
    });
  await recordLocalEventWrite(input.ownerEmail, deletedRow.calendarId);
  await removeBlocksForDeletedSource(input.ownerEmail, input.eventId);
}

async function removeBlocksForDeletedSource(
  ownerEmail: string,
  eventId: string,
) {
  const db = await getReadyDb();
  const blocks = await db
    .select({ destinationCalendarId: schema.eventBlocks.destinationCalendarId })
    .from(schema.eventBlocks)
    .where(
      and(
        eq(schema.eventBlocks.ownerEmail, ownerEmail),
        eq(schema.eventBlocks.sourceEventId, eventId),
      ),
    )
    .catch((error: unknown) => {
      const cause =
        error instanceof Error && "cause" in error ? error.cause : undefined;
      if (
        cause instanceof Error &&
        "code" in cause &&
        cause.code === "42P01" &&
        cause.message.includes('"calendar_studio_event_blocks"')
      ) {
        return [];
      }
      throw error;
    });
  for (const block of blocks) {
    await removeCalendarEventBlock({
      ownerEmail,
      eventId,
      destinationCalendarId: block.destinationCalendarId,
    });
  }
}

async function removeBlocksForDeletedSeries(input: {
  ownerEmail: string;
  calendarId: string;
  recurringEventId: string;
  fromOriginalStartAt?: string;
}) {
  const db = await getReadyDb();
  const conditions = and(
    eq(schema.eventBlocks.ownerEmail, input.ownerEmail),
    eq(schema.eventBlocks.sourceCalendarId, input.calendarId),
    eq(schema.eventBlocks.sourceSeriesId, input.recurringEventId),
    ...(input.fromOriginalStartAt !== undefined
      ? [
          gte(
            schema.eventBlocks.sourceOriginalStartAt,
            input.fromOriginalStartAt,
          ),
        ]
      : []),
  );
  let blockCount: number;
  do {
    const blocks = await db
      .select({ sourceEventId: schema.eventBlocks.sourceEventId })
      .from(schema.eventBlocks)
      .where(conditions)
      .limit(100);
    for (const block of blocks) {
      await removeBlocksForDeletedSource(input.ownerEmail, block.sourceEventId);
    }
    blockCount = blocks.length;
  } while (blockCount === 100);
}

export async function createCalendarEventBlock(input: {
  ownerEmail: string;
  eventId: string;
  destinationCalendarId: string;
  details: CalendarEventBlockDetails;
  sourceCalendarId?: string;
}): Promise<{
  eventId: string;
  destinationCalendarId: string;
  blockedEventId: string;
  details: CalendarEventBlockDetails;
}> {
  const source = input.eventId.startsWith("gcal_event_")
    ? await getGoogleCalendarEvent({ eventId: input.eventId })
    : await getCalendarEvent({
        ownerEmail: input.ownerEmail,
        eventId: input.eventId,
      });
  if (!source)
    fail("The source event could not be found.", {
      errorCode: "calendar_event_not_found",
      statusCode: 404,
    });
  if (source.status === "cancelled") {
    fail("A cancelled event cannot be blocked.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
  if (source.calendarId === input.destinationCalendarId) {
    fail("Choose a different calendar for the event block.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }

  const db = await getReadyDb();
  const existing = await db
    .select({ id: schema.eventBlocks.id })
    .from(schema.eventBlocks)
    .where(
      and(
        eq(schema.eventBlocks.ownerEmail, input.ownerEmail),
        eq(schema.eventBlocks.sourceEventId, input.eventId),
        eq(
          schema.eventBlocks.destinationCalendarId,
          input.destinationCalendarId,
        ),
      ),
    )
    .limit(1);
  if (existing.length) {
    fail("This event is already blocked on that calendar.", {
      errorCode: "calendar_block_exists",
      statusCode: 409,
    });
  }

  const isGoogleDestination =
    input.destinationCalendarId.startsWith("gcal_calendar_");
  const includeDetails = input.details === "include-details";
  const created = await createCalendarEvent({
    ownerEmail: input.ownerEmail,
    calendarId: input.destinationCalendarId,
    title: includeDetails ? source.title : "Busy",
    startAt: source.startAt,
    endAt: source.endAt,
    allDay: source.allDay,
    ...(includeDetails
      ? { location: source.location, description: source.description }
      : {}),
    ...(isGoogleDestination
      ? {
          timeZone: source.startTimeZone,
          transparency: "opaque" as const,
          ...(!includeDetails ? { visibility: "private" as const } : {}),
        }
      : {}),
  });

  try {
    const inserted = await db
      .insert(schema.eventBlocks)
      .values({
        id: randomUUID(),
        sourceEventId: input.eventId,
        sourceCalendarId: input.sourceCalendarId ?? source.calendarId,
        sourceSeriesId: calendarEventSeriesId(source) ?? null,
        sourceOriginalStartAt: source.originalStartAt ?? null,
        destinationCalendarId: input.destinationCalendarId,
        blockedEventId: created.id,
        details: input.details,
        ownerEmail: input.ownerEmail,
      })
      .onConflictDoNothing()
      .returning({ id: schema.eventBlocks.id });
    if (!inserted.length) {
      fail("This event is already blocked on that calendar.", {
        errorCode: "calendar_block_exists",
        statusCode: 409,
      });
    }
  } catch (error) {
    try {
      await deleteCalendarEvent({
        ownerEmail: input.ownerEmail,
        eventId: created.id,
      });
    } catch {
      const rollbackError = new Error(
        "The block event was created but its link could not be saved or the event removed. Refresh the destination calendar and remove the extra event manually.",
      );
      Object.assign(rollbackError, { cause: error });
      throw rollbackError;
    }
    throw error;
  }

  return {
    eventId: input.eventId,
    destinationCalendarId: input.destinationCalendarId,
    blockedEventId: created.id,
    details: input.details,
  };
}

export async function removeCalendarEventBlock(input: {
  ownerEmail: string;
  eventId: string;
  destinationCalendarId: string;
}): Promise<{
  eventId: string;
  destinationCalendarId: string;
  removed: true;
}> {
  const db = await getReadyDb();
  const [block] = await db
    .select()
    .from(schema.eventBlocks)
    .where(
      and(
        eq(schema.eventBlocks.ownerEmail, input.ownerEmail),
        eq(schema.eventBlocks.sourceEventId, input.eventId),
        eq(
          schema.eventBlocks.destinationCalendarId,
          input.destinationCalendarId,
        ),
      ),
    )
    .limit(1);
  if (!block)
    fail("The event block could not be found.", {
      errorCode: "calendar_block_not_found",
      statusCode: 404,
    });

  let shouldDeleteBlockedEvent = true;
  if (block.blockedEventId.startsWith("gcal_event_")) {
    const target = decodeGoogleEventId(block.blockedEventId);
    const calendar = decodeGoogleCalendarId(input.destinationCalendarId);
    if (
      !target ||
      !calendar ||
      target.connectionId !== calendar.connectionId ||
      target.accountId !== calendar.accountId ||
      target.calendarId !== calendar.calendarId
    ) {
      fail("The saved event block destination is invalid.", {
        errorCode: "calendar_block_invalid",
        statusCode: 400,
      });
    }
  } else {
    const target = await getCalendarEvent({
      ownerEmail: input.ownerEmail,
      eventId: block.blockedEventId,
    });
    if (target && target.calendarId !== input.destinationCalendarId) {
      fail("The saved event block destination is invalid.", {
        errorCode: "calendar_block_invalid",
        statusCode: 400,
      });
    }
    if (!target) {
      shouldDeleteBlockedEvent = false;
    }
  }

  if (shouldDeleteBlockedEvent) {
    await deleteCalendarEvent({
      ownerEmail: input.ownerEmail,
      eventId: block.blockedEventId,
    });
  }
  const deleted = await db
    .delete(schema.eventBlocks)
    .where(
      and(
        eq(schema.eventBlocks.ownerEmail, input.ownerEmail),
        eq(schema.eventBlocks.id, block.id),
      ),
    )
    .returning({ id: schema.eventBlocks.id });
  if (!deleted.length) {
    fail(
      "The block event was removed, but its saved link could not be cleared. Refresh the calendar and try again.",
      { errorCode: "calendar_block_link_stale", statusCode: 409 },
    );
  }
  return {
    eventId: input.eventId,
    destinationCalendarId: input.destinationCalendarId,
    removed: true,
  };
}

export async function reconcileCalendarEventBlockRule(input: {
  ownerEmail: string;
  sourceCalendarId: string;
  destinationCalendarId: string;
  details: CalendarEventBlockDetails;
  from?: string;
  to?: string;
}): Promise<{
  ruleId: string;
  sourceCalendarId: string;
  destinationCalendarId: string;
  details: CalendarEventBlockDetails;
  created: number;
  moved: number;
  skipped: number;
  failed: number;
  blockedEventIds: string[];
}> {
  if (input.sourceCalendarId === input.destinationCalendarId) {
    fail("Choose a different calendar for the event block.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }

  const db = await getReadyDb();
  const nowIso = new Date().toISOString();
  const existingRule = await db
    .select({ id: schema.calendarEventBlockRules.id })
    .from(schema.calendarEventBlockRules)
    .where(
      and(
        eq(schema.calendarEventBlockRules.ownerEmail, input.ownerEmail),
        eq(
          schema.calendarEventBlockRules.sourceCalendarId,
          input.sourceCalendarId,
        ),
        eq(
          schema.calendarEventBlockRules.destinationCalendarId,
          input.destinationCalendarId,
        ),
      ),
    )
    .limit(1);

  let ruleId: string;
  if (existingRule.length) {
    ruleId = existingRule[0]!.id;
    await db
      .update(schema.calendarEventBlockRules)
      .set({ details: input.details, updatedAt: nowIso })
      .where(eq(schema.calendarEventBlockRules.id, ruleId));
  } else {
    ruleId = randomUUID();
    const insertedRule = await db
      .insert(schema.calendarEventBlockRules)
      .values({
        id: ruleId,
        ownerEmail: input.ownerEmail,
        sourceCalendarId: input.sourceCalendarId,
        destinationCalendarId: input.destinationCalendarId,
        details: input.details,
        createdAt: nowIso,
        updatedAt: nowIso,
      })
      .onConflictDoNothing()
      .returning({ id: schema.calendarEventBlockRules.id });
    if (insertedRule.length) {
      ruleId = insertedRule[0]!.id;
    } else {
      const [found] = await db
        .select({ id: schema.calendarEventBlockRules.id })
        .from(schema.calendarEventBlockRules)
        .where(
          and(
            eq(schema.calendarEventBlockRules.ownerEmail, input.ownerEmail),
            eq(
              schema.calendarEventBlockRules.sourceCalendarId,
              input.sourceCalendarId,
            ),
            eq(
              schema.calendarEventBlockRules.destinationCalendarId,
              input.destinationCalendarId,
            ),
          ),
        )
        .limit(1);
      ruleId = found!.id;
    }
  }

  const sourceEvents = await listCalendarEvents({
    ownerEmail: input.ownerEmail,
    ...(input.from ? { from: input.from } : {}),
    ...(input.to ? { to: input.to } : {}),
    caller: "calendar-block-rule",
  });
  const onSourceCalendar = sourceEvents.filter(
    (event) => event.calendarId === input.sourceCalendarId,
  );

  const blockedEventIds: string[] = [];
  let created = 0;
  let moved = 0;
  let skipped = 0;
  let failed = 0;
  const reconcileEvent = async (
    event: (typeof onSourceCalendar)[number],
  ): Promise<string | null> => {
    if (event.status === "cancelled") return null;
    try {
      const [existing] = await db
        .select()
        .from(schema.eventBlocks)
        .where(
          and(
            eq(schema.eventBlocks.ownerEmail, input.ownerEmail),
            eq(schema.eventBlocks.sourceEventId, event.id),
            eq(
              schema.eventBlocks.destinationCalendarId,
              input.destinationCalendarId,
            ),
          ),
        )
        .limit(1);
      if (existing) {
        await db
          .update(schema.eventBlocks)
          .set({
            sourceCalendarId: input.sourceCalendarId,
            sourceSeriesId: calendarEventSeriesId(event) ?? null,
            sourceOriginalStartAt: event.originalStartAt ?? null,
          })
          .where(eq(schema.eventBlocks.id, existing.id));
        const blocked = existing.blockedEventId.startsWith("gcal_event_")
          ? await getGoogleCalendarEvent({ eventId: existing.blockedEventId })
          : await getCalendarEvent({
              ownerEmail: input.ownerEmail,
              eventId: existing.blockedEventId,
            });
        if (
          blocked &&
          (blocked.startAt !== event.startAt ||
            blocked.endAt !== event.endAt ||
            blocked.allDay !== event.allDay)
        ) {
          await updateCalendarEvent({
            ownerEmail: input.ownerEmail,
            eventId: existing.blockedEventId,
            startAt: event.startAt,
            endAt: event.endAt,
            allDay: event.allDay,
            ...(existing.blockedEventId.startsWith("gcal_event_") &&
            !event.allDay &&
            event.startTimeZone
              ? { timeZone: event.startTimeZone }
              : {}),
          });
          moved += 1;
        } else {
          skipped += 1;
        }
        return null;
      }
      const block = await createCalendarEventBlock({
        ownerEmail: input.ownerEmail,
        eventId: event.id,
        destinationCalendarId: input.destinationCalendarId,
        details: input.details,
        sourceCalendarId: input.sourceCalendarId,
      });
      created += 1;
      return block.blockedEventId;
    } catch (error) {
      // Anything unexpected is reported so one bad event cannot hide.
      failed += 1;
      return null;
    }
  };
  for (let start = 0; start < onSourceCalendar.length; start += 5) {
    const createdIds = await Promise.all(
      onSourceCalendar.slice(start, start + 5).map(reconcileEvent),
    );
    for (const id of createdIds) if (id) blockedEventIds.push(id);
  }

  return {
    ruleId,
    sourceCalendarId: input.sourceCalendarId,
    destinationCalendarId: input.destinationCalendarId,
    details: input.details,
    created,
    moved,
    skipped,
    failed,
    blockedEventIds,
  };
}

/** Removes a calendar-pair rule and only the blocks it recorded. */
export async function unblockCalendarEventBlockRule(input: {
  ownerEmail: string;
  sourceCalendarId: string;
  destinationCalendarId: string;
}): Promise<{
  sourceCalendarId: string;
  destinationCalendarId: string;
  removedBlocks: number;
  failedBlocks: number;
  removedRule: boolean;
}> {
  const db = await getReadyDb();
  const blocks = await db
    .select({
      id: schema.eventBlocks.id,
      blockedEventId: schema.eventBlocks.blockedEventId,
    })
    .from(schema.eventBlocks)
    .where(
      and(
        eq(schema.eventBlocks.ownerEmail, input.ownerEmail),
        eq(schema.eventBlocks.sourceCalendarId, input.sourceCalendarId),
        eq(
          schema.eventBlocks.destinationCalendarId,
          input.destinationCalendarId,
        ),
      ),
    );

  let removedBlocks = 0;
  let failedBlocks = 0;
  const outcomes = await Promise.all(
    blocks.map(async (block) => {
      try {
        await deleteCalendarEvent({
          ownerEmail: input.ownerEmail,
          eventId: block.blockedEventId,
        });
        await db
          .delete(schema.eventBlocks)
          .where(
            and(
              eq(schema.eventBlocks.ownerEmail, input.ownerEmail),
              eq(schema.eventBlocks.id, block.id),
            ),
          );
        return true;
      } catch {
        return false;
      }
    }),
  );
  for (const ok of outcomes) {
    if (ok) removedBlocks += 1;
    else failedBlocks += 1;
  }

  const deletedRule = await db
    .delete(schema.calendarEventBlockRules)
    .where(
      and(
        eq(schema.calendarEventBlockRules.ownerEmail, input.ownerEmail),
        eq(
          schema.calendarEventBlockRules.sourceCalendarId,
          input.sourceCalendarId,
        ),
        eq(
          schema.calendarEventBlockRules.destinationCalendarId,
          input.destinationCalendarId,
        ),
      ),
    )
    .returning({ id: schema.calendarEventBlockRules.id });

  return {
    sourceCalendarId: input.sourceCalendarId,
    destinationCalendarId: input.destinationCalendarId,
    removedBlocks,
    failedBlocks,
    removedRule: deletedRule.length > 0,
  };
}

export async function listCalendarEventBlockRules(input: {
  ownerEmail: string;
}): Promise<
  Array<{
    id: string;
    sourceCalendarId: string;
    destinationCalendarId: string;
    details: CalendarEventBlockDetails;
  }>
> {
  const db = await getReadyDb();
  const rows = await db
    .select({
      id: schema.calendarEventBlockRules.id,
      sourceCalendarId: schema.calendarEventBlockRules.sourceCalendarId,
      destinationCalendarId:
        schema.calendarEventBlockRules.destinationCalendarId,
      details: schema.calendarEventBlockRules.details,
    })
    .from(schema.calendarEventBlockRules)
    .where(eq(schema.calendarEventBlockRules.ownerEmail, input.ownerEmail));
  return rows.map((row) => ({
    id: row.id,
    sourceCalendarId: row.sourceCalendarId,
    destinationCalendarId: row.destinationCalendarId,
    details: row.details as CalendarEventBlockDetails,
  }));
}

export async function createSampleCalendar(input: {
  ownerEmail: string;
  anchorDate: string;
  timeZone: string;
}): Promise<{
  created: boolean;
  calendarCount: number;
  eventCount: number;
  refused?: "connected-account";
}> {
  const db = await getReadyDb();
  /*
 * The sample set is QA scaffolding and never the reader's own data. An account
 * with a connected provider is the reader's own account, so seeding it would
 * mix fictional calendars and events into real calendars — the exact state a
 * tester reported as seeded "My calendars (Personal/Projects/Team)" beside a
 * connected account's real calendars. Refuse instead of seeding, so the sample
 * set can never be created in a real account in the first place; the guard
 * leaves already-connected accounts untouched rather than rewriting their data.
 */
  const connection = await getGoogleCalendarConnectionStatus(input.ownerEmail);
  const icloudConnections = connection.connected
    ? []
    : await listWorkspaceConnectionsForUser({
        provider: "icloud-dav-private",
        includeDisabled: true,
      });
  if (connection.connected || icloudConnections.length > 0) {
    const calendars = await listCalendars(input.ownerEmail);
    return {
      created: false,
      calendarCount: calendars.length,
      eventCount: 0,
      refused: "connected-account",
    };
  }
  const existing = await db
    .select({ id: schema.calendars.id })
    .from(schema.calendars)
    .where(eq(schema.calendars.ownerEmail, input.ownerEmail))
    .limit(1);
  if (existing.length) {
    const calendars = await listCalendars(input.ownerEmail);
    return { created: false, calendarCount: calendars.length, eventCount: 0 };
  }

  const [personalId, teamId, projectId] = [
    randomUUID(),
    randomUUID(),
    randomUUID(),
  ];
  const timestamp = new Date().toISOString();
  const newCalendars = await db
    .insert(schema.calendars)
    .values([
      {
        id: personalId,
        name: "Personal",
        color: "blue",
        visible: true,
        ownerEmail: input.ownerEmail,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
      {
        id: teamId,
        name: "Team",
        color: "green",
        visible: true,
        ownerEmail: input.ownerEmail,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
      {
        id: projectId,
        name: "Projects",
        color: "purple",
        visible: true,
        ownerEmail: input.ownerEmail,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    ])
    .onConflictDoNothing()
    .returning({ id: schema.calendars.id });

  if (newCalendars.length !== 3) {
    const calendars = await listCalendars(input.ownerEmail);
    return { created: false, calendarCount: calendars.length, eventCount: 0 };
  }

  const weekStart = startOfWeek(input.anchorDate);
  const definitions = [
    {
      day: 0,
      start: "10:00",
      end: "11:00",
      title: "Open studio",
      calendarId: personalId,
      allDay: false,
    },
    {
      day: 1,
      start: "09:00",
      end: "09:45",
      title: "Weekly planning",
      calendarId: teamId,
      allDay: false,
    },
    {
      day: 1,
      start: "11:00",
      end: "12:30",
      title: "Focus block",
      calendarId: personalId,
      allDay: false,
    },
    {
      day: 2,
      start: "13:00",
      end: "14:00",
      title: "Design critique",
      calendarId: projectId,
      allDay: false,
    },
    {
      day: 3,
      start: "11:30",
      end: "12:00",
      title: "Project review",
      calendarId: teamId,
      allDay: false,
    },
    {
      day: 3,
      start: "14:00",
      end: "15:30",
      title: "Research block",
      calendarId: projectId,
      allDay: false,
    },
    {
      day: 4,
      start: "10:00",
      end: "10:45",
      title: "Roadmap check-in",
      calendarId: teamId,
      allDay: false,
    },
    {
      day: 5,
      start: "09:30",
      end: "10:30",
      title: "Planning sync",
      calendarId: teamId,
      allDay: false,
    },
    {
      day: 5,
      start: "13:00",
      end: "14:00",
      title: "Studio notes",
      calendarId: projectId,
      allDay: false,
    },
    {
      day: 5,
      start: "16:00",
      end: "17:00",
      title: "Personal time",
      calendarId: personalId,
      allDay: false,
    },
    {
      day: 6,
      start: "12:00",
      end: "13:00",
      title: "Weekend walk",
      calendarId: personalId,
      allDay: false,
    },
  ];

  const events = definitions.map((definition) => ({
    id: randomUUID(),
    calendarId: definition.calendarId,
    title: definition.title,
    startAt: zonedTimeToIso(
      addDays(weekStart, definition.day),
      definition.start,
      input.timeZone,
    ),
    endAt: zonedTimeToIso(
      addDays(weekStart, definition.day),
      definition.end,
      input.timeZone,
    ),
    allDay: definition.allDay,
    location: "",
    description: "",
    ownerEmail: input.ownerEmail,
    createdAt: timestamp,
    updatedAt: timestamp,
  }));
  await db.insert(schema.calendarEvents).values(events);
  await Promise.all(
    [personalId, teamId, projectId].map((calendarId) =>
      recordLocalEventWrite(input.ownerEmail, calendarId),
    ),
  );
  return { created: true, calendarCount: 3, eventCount: events.length };
}

async function findCalendar(
  ownerEmail: string,
  calendarId: string,
): Promise<CalendarRecord | null> {
  const db = await getReadyDb();
  const [calendar] = await db
    .select()
    .from(schema.calendars)
    .where(
      and(
        eq(schema.calendars.ownerEmail, ownerEmail),
        eq(schema.calendars.id, calendarId),
      ),
    )
    .limit(1);
  return calendar ?? null;
}

function toCalendarSource(calendar: CalendarRecord): CalendarSource {
  return {
    id: calendar.id,
    name: calendar.name,
    color: normalizeColor(calendar.color),
    visible: calendar.visible,
    ...(isReadOnlyLocalCalendarName(calendar.name) ? { readOnly: true } : {}),
  };
}

function normalizeTransparency(
  value: string | null | undefined,
): CalendarEvent["transparency"] {
  if (value === "opaque" || value === "transparent") return value;
  return undefined;
}

function normalizeVisibility(
  value: string | null | undefined,
): CalendarEvent["visibility"] {
  if (
    value === "default" ||
    value === "public" ||
    value === "private" ||
    value === "confidential"
  ) {
    return value;
  }
  return undefined;
}

function normalizeResponseStatus(
  value: string | null | undefined,
): CalendarEventResponseStatus | undefined {
  if (
    value === "accepted" ||
    value === "declined" ||
    value === "tentative" ||
    value === "needsAction"
  ) {
    return value;
  }
  return undefined;
}

function parseStoredAttendees(
  value: string | null | undefined,
): CalendarEventAttendee[] | undefined {
  if (!value) return undefined;
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed)) {
    throw new Error("Stored calendar event attendees must be a JSON array.");
  }
  const attendees: CalendarEventAttendee[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    if (typeof record.email !== "string" || !record.email.trim()) continue;
    const responseStatus =
      typeof record.responseStatus === "string"
        ? normalizeResponseStatus(record.responseStatus)
        : undefined;
    attendees.push({
      email: record.email.trim(),
      ...(typeof record.displayName === "string" && record.displayName.trim()
        ? { displayName: record.displayName.trim() }
        : {}),
      ...(record.optional === true ? { optional: true } : {}),
      ...(responseStatus ? { responseStatus } : {}),
      ...(typeof record.comment === "string" && record.comment
        ? { comment: record.comment }
        : {}),
      ...(record.organizer === true ? { organizer: true } : {}),
      ...(record.self === true ? { self: true } : {}),
      ...(record.resource === true ? { resource: true } : {}),
    });
  }
  return attendees;
}

function mergeLocalAttendees(
  existing: CalendarEventAttendee[] | undefined,
  incoming: CalendarEventAttendeeInput[],
  ownerEmail: string,
): CalendarEventAttendee[] {
  const byEmail = new Map(
    (existing ?? []).map((attendee) => [
      attendee.email.toLowerCase(),
      attendee,
    ]),
  );
  const ownerKey = ownerEmail.toLowerCase();
  const seen = new Set<string>();
  const merged: CalendarEventAttendee[] = [];
  for (const entry of incoming) {
    const email = entry.email.trim();
    if (!email) continue;
    const key = email.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const prev = byEmail.get(key);
    const responseStatus = entry.responseStatus ?? prev?.responseStatus;
    const displayName = entry.displayName?.trim() || prev?.displayName;
    const isSelf = prev?.self === true || key === ownerKey;
    merged.push({
      email,
      ...(displayName ? { displayName } : {}),
      ...(entry.optional !== undefined
        ? entry.optional
          ? { optional: true }
          : {}
        : prev?.optional
          ? { optional: true }
          : {}),
      ...(responseStatus ? { responseStatus } : {}),
      ...(prev?.comment ? { comment: prev.comment } : {}),
      ...(prev?.organizer ? { organizer: true } : {}),
      ...(isSelf ? { self: true } : {}),
      ...(prev?.resource ? { resource: true } : {}),
    });
  }
  return merged;
}

function applyLocalSelfResponse(
  attendees: CalendarEventAttendee[] | undefined,
  ownerEmail: string,
  status: "accepted" | "declined" | "tentative" | undefined,
  comment: string | undefined,
): CalendarEventAttendee[] {
  const list = attendees ? [...attendees] : [];
  const ownerKey = ownerEmail.toLowerCase();
  let matched = false;
  const updated = list.map((attendee) => {
    if (attendee.self !== true && attendee.email.toLowerCase() !== ownerKey) {
      return attendee;
    }
    matched = true;
    const nextComment =
      comment !== undefined ? comment.trim() : attendee.comment;
    return {
      ...attendee,
      self: true,
      ...(status !== undefined ? { responseStatus: status } : {}),
      ...(nextComment ? { comment: nextComment } : {}),
    };
  });
  if (!matched) {
    updated.push({
      email: ownerEmail,
      self: true,
      ...(status !== undefined ? { responseStatus: status } : {}),
      ...(comment?.trim() ? { comment: comment.trim() } : {}),
    });
  }
  return updated;
}

function normalizeLocalAttachments(
  input: Array<{ url: string; title: string }>,
): Array<{ url: string; title: string }> {
  const seen = new Set<string>();
  const normalized: Array<{ url: string; title: string }> = [];
  for (const item of input) {
    const rawUrl = item.url.trim();
    if (!rawUrl) continue;
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      fail("Attachment URLs must be valid http or https links.", {
        errorCode: "calendar_input_invalid",
        statusCode: 400,
      });
    }
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      parsed.username ||
      parsed.password
    ) {
      fail("Attachment URLs must be valid http or https links.", {
        errorCode: "calendar_input_invalid",
        statusCode: 400,
      });
    }
    const key = rawUrl.replace(/\/$/, "");
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push({
      url: rawUrl,
      title: item.title.trim() || rawUrl,
    });
  }
  return normalized;
}

function parseStoredAttachments(
  value: string | null | undefined,
): Array<{ url: string; title: string }> | undefined {
  if (!value) return undefined;
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed)) {
    throw new Error("Stored calendar event attachments must be a JSON array.");
  }
  const attachments: Array<{ url: string; title: string }> = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const rawUrl = typeof record.url === "string" ? record.url.trim() : "";
    if (!rawUrl) continue;
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      continue;
    }
    if (
      (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") ||
      parsedUrl.username ||
      parsedUrl.password
    ) {
      continue;
    }
    const title =
      typeof record.title === "string" && record.title.trim()
        ? record.title.trim()
        : rawUrl;
    attachments.push({ url: rawUrl, title });
  }
  return attachments;
}

function localEventMetadata(fields: {
  preserveIdentity: boolean;
  transparency: string | null | undefined;
  visibility: string | null | undefined;
  attendeesJson: string | null | undefined;
  organizerEmail: string | null | undefined;
  organizerDisplayName: string | null | undefined;
  organizerSelf: boolean | null | undefined;
  responseStatus: string | null | undefined;
  attachmentsJson: string | null | undefined;
}): Partial<CalendarEvent> {
  const transparency = normalizeTransparency(fields.transparency);
  const visibility = normalizeVisibility(fields.visibility);
  const attendees = parseStoredAttendees(fields.attendeesJson)?.map(
    (attendee) => {
      const displayName = presentQaFixtureDisplayName(attendee.displayName);
      if (
        fields.preserveIdentity ||
        typeof displayName !== "string" ||
        displayName === attendee.displayName
      )
        return attendee;
      return { ...attendee, displayName };
    },
  );
  const organizerDisplayName = fields.preserveIdentity
    ? fields.organizerDisplayName
    : presentQaFixtureDisplayName(fields.organizerDisplayName);
  const attachments = parseStoredAttachments(fields.attachmentsJson);
  const responseStatus =
    normalizeResponseStatus(fields.responseStatus) ??
    attendees?.find((attendee) => attendee.self)?.responseStatus;
  return {
    ...(transparency ? { transparency } : {}),
    ...(visibility ? { visibility } : {}),
    ...(attendees !== undefined ? { attendees } : {}),
    ...(attachments !== undefined ? { attachments } : {}),
    ...(fields.organizerEmail ? { organizerEmail: fields.organizerEmail } : {}),
    ...(organizerDisplayName ? { organizerDisplayName } : {}),
    ...(fields.organizerSelf !== null && fields.organizerSelf !== undefined
      ? { organizerSelf: fields.organizerSelf }
      : {}),
    ...(responseStatus ? { responseStatus } : {}),
  };
}

function toCalendarEvent(
  event: CalendarEventRecord,
  calendar: CalendarRecord,
): CalendarEvent {
  const preserveIdentity = preservesCalendarCaptureIdentity(event.ownerEmail);
  return {
    id: event.id,
    calendarId: event.calendarId,
    title: event.title,
    startAt: event.startAt,
    endAt: event.endAt,
    allDay: event.allDay,
    location: event.location,
    description: event.description,
    calendarName: preserveIdentity
      ? calendar.name
      : presentQaFixtureCalendarName(calendar.name),
    calendarColor: normalizeColor(calendar.color),
    calendarVisible: calendar.visible,
    colorId: event.colorId,
    ...localEventMetadata({
      preserveIdentity,
      transparency: event.transparency,
      visibility: event.visibility,
      attendeesJson: event.attendeesJson,
      organizerEmail: event.organizerEmail,
      organizerDisplayName: event.organizerDisplayName,
      organizerSelf: event.organizerSelf,
      responseStatus: event.responseStatus,
      attachmentsJson: event.attachmentsJson,
    }),
    ...(isReadOnlyLocalCalendarName(calendar.name) ? { readOnly: true } : {}),
  };
}

function assertWritableLocalCalendar(calendar: CalendarRecord): void {
  assertWritableLocalCalendarName(calendar.name);
}

function assertWritableLocalCalendarName(name: string): void {
  if (!isReadOnlyLocalCalendarName(name)) return;
  fail("This calendar is read-only.", {
    errorCode: "calendar_read_only",
    statusCode: 403,
  });
}

function normalizeColor(value: string): CalendarColor {
  if (!CALENDAR_COLORS.includes(value as CalendarColor)) {
    fail(`Unsupported calendar color: ${value}`, {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
  return value as CalendarColor;
}

function startOfWeek(date: string): string {
  const value = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(value.getTime()))
    fail("anchorDate is invalid.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  value.setUTCDate(value.getUTCDate() - value.getUTCDay());
  return value.toISOString().slice(0, 10);
}

function addDays(date: string, amount: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

export function zonedTimeToIso(
  date: string,
  time: string,
  timeZone: string,
): string {
  return wallTimeToIso(`${date}T${time}`, timeZone);
}
