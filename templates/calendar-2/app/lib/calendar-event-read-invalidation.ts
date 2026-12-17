/**
 * The calendar tab's event read is a live provider scan: `list-events` reads the
 * calendar list and then batches one Events.List per visible calendar. The shared
 * sync layer invalidates every `["action"]` query on any change event, so an
 * unrelated settings write, a theme change, a zoom connection, a feedback send or
 * a navigation each cost a full provider scan in every open tab.
 *
 * This predicate narrows the read to the changes that can actually change the
 * calendar: calendar writes, event writes, and this app's own calendar settings.
 * Every other query keeps the shared layer's behaviour untouched, because a query
 * that is not the calendar event read is never narrowed here.
 */

import {
  CALENDAR_EVENT_CHANGE_ACTIONS,
  CALENDAR_EVENT_CHANGE_SYNC_SOURCE,
  type CalendarEventChange,
} from "../../shared/calendar-event-change.js";
import { CALENDAR_PUSH_SYNC_SOURCE } from "../../shared/calendar-push-sync.js";

const EVENT_READ_ACTIONS = new Set(["list-events"]);

/** Actions that write the calendar list or the events it lists. Kept explicit so a
 * new read-only action cannot slip in and a new calendar write must be added. */
const CALENDAR_WRITE_ACTIONS = new Set([
  "manage-calendar",
  "create-event",
  "import-local-calendar",
  "confirm-calendar-draft",
  "manage-event",
  "rsvp-event",
  "calendar-2:provider-write-completed",
  "manage-event-block",
  "invite-event-participants",
  "set-calendar-visibility",
  "remove-calendar-from-list",
  "subscribe-to-calendar",
  "seed-demo-calendar",
  "grant-google-calendar-access",
  "disconnect-calendar-account",
  "update-conferencing-settings",
  "create-zoom-meeting",
]);

/** The settings the event read depends on: the calendar list, its visibility, its
 * colour catalog and the view settings that decide which calendars are read. */
const CALENDAR_SETTING_KEYS = new Set([
  "calendar-2-calendar-list-removals",
  "calendar-2-calendar-visibility",
  "calendar-2-provider-calendar-catalog",
  "calendar-2-view-settings",
]);

/** Actions that write something other than the calendar's events or its list. Kept
 * explicit so a new write action has to be classified here or in the set above. */
const NON_CALENDAR_WRITE_ACTIONS = new Set([
  "abandon-provider-write",
  "cancel-provider-write",
  "resume-provider-write",
  "delete-calendar-account",
  "disconnect-zoom-account",
  "ensure-calendar-push-channels",
  "update-calendar-username",
  "update-calendar-view-settings",
  "dismiss-google-calendar-connect-offer",
  "manage-scheduling-link",
  "manage-calendar-task",
  "manage-hold-group",
  "navigate",
  "send-feedback",
  "set-experience-profile",
  "set-google-calendar-pause",
  "update-profile-photo",
  "add-silent-prep-bot",
  "dismiss-silent-prep-brief",
  "request-silent-prep-brief",
  "save-silent-prep-brief",
  "set-conflict-preview-mod",
  "set-silent-prep-bot-mod",
  "manage-custom-view",
]);

export function calendarWriteActions(): ReadonlySet<string> {
  return CALENDAR_WRITE_ACTIONS;
}

export function nonCalendarWriteActions(): ReadonlySet<string> {
  return NON_CALENDAR_WRITE_ACTIONS;
}

export type SyncEventLike = {
  source?: string;
  key?: string;
  [field: string]: unknown;
};

export function isCalendarEventRead(queryKey: readonly unknown[]): boolean {
  return (
    queryKey[0] === "action" &&
    typeof queryKey[1] === "string" &&
    EVENT_READ_ACTIONS.has(queryKey[1])
  );
}

/**
 * What one open `list-events` read can be affected by: the span it shows, the calendars it lists
 * and the events it holds. Taken from the query's cached rows; a read with no rows yet (still
 * loading, or failed) says nothing, so every change refreshes it.
 */
export type EventReadView = {
  range: { from: number; to: number } | null;
  /** Calendars the cached payload lists as visible; null when nothing is cached. */
  /** Calendars the read lists as hidden; a write to any other id (an alias such as "primary") may show here. */
  hiddenCalendarIds: ReadonlySet<string> | null;
  visibleCalendarIds: ReadonlySet<string> | null;
  /** Every id an event in the cached rows can be named by; null when nothing is cached. */
  eventIds: ReadonlySet<string> | null;
};

type QueryLike = {
  queryKey: readonly unknown[];
  state?: { data?: unknown; error?: unknown; dataUpdatedAt?: number };
};

function parseTime(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const at = Date.parse(value);
  return Number.isFinite(at) ? at : null;
}

/** The view of a `list-events` query, or undefined when the query carries nothing to narrow by. */
export function eventReadViewOf(query: QueryLike): EventReadView | undefined {
  if (!query.state || !isCalendarEventRead(query.queryKey)) return undefined;
  const key = query.queryKey[2] as { from?: unknown; to?: unknown } | undefined;
  const from = parseTime(key?.from);
  const to = parseTime(key?.to);
  const data = (query.state as { data?: unknown }).data as
    | {
        calendars?: { id?: unknown; visible?: unknown }[];
        events?: {
          id?: unknown;
          providerEventId?: unknown;
          recurringEventId?: unknown;
        }[];
      }
    | undefined;
  const calendars = Array.isArray(data?.calendars) ? data.calendars : null;
  const events = Array.isArray(data?.events) ? data.events : null;
  let eventIds: Set<string> | null = null;
  if (events) {
    const collected = new Set<string>();
    for (const event of events)
      for (const id of [
        event.id,
        event.providerEventId,
        event.recurringEventId,
      ])
        if (typeof id === "string" && id) collected.add(id);
    eventIds = collected;
  }
  return {
    range: from !== null && to !== null ? { from, to } : null,
    hiddenCalendarIds: calendars
      ? new Set(
          calendars.flatMap((calendar) =>
            calendar.visible === false && typeof calendar.id === "string"
              ? [calendar.id]
              : [],
          ),
        )
      : null,
    visibleCalendarIds: calendars
      ? new Set(
          calendars.flatMap((calendar) =>
            calendar.visible !== false && typeof calendar.id === "string"
              ? [calendar.id]
              : [],
          ),
        )
      : null,
    eventIds,
  };
}

function changeAffectsRead(
  change: CalendarEventChange,
  view: EventReadView,
): boolean {
  if (change.calendarId && view.hiddenCalendarIds?.has(change.calendarId))
    return false;
  const start = parseTime(change.startAt);
  if (start !== null) {
    const end = change.open ? Infinity : parseTime(change.endAt);
    if (end === null || !view.range) return true;
    if (start < view.range.to && end > view.range.from) return true;
  }
  if (change.eventId) {
    if (!view.eventIds) return true;
    if (view.eventIds.has(change.eventId)) return true;
  }
  // A change that names neither a span nor an event says nothing about this read.
  return start === null && !change.eventId;
}

/** Whether one calendar-event-change detail can change a read. Unknown shapes always can. */
function detailAffectsRead(
  event: SyncEventLike,
  view: EventReadView | undefined,
): boolean {
  if (!view || event.wide !== false || !Array.isArray(event.changes))
    return true;
  const changes = event.changes as unknown[];
  if (changes.length === 0) return true;
  return changes.some(
    (change) =>
      !change ||
      typeof change !== "object" ||
      changeAffectsRead(change as CalendarEventChange, view),
  );
}

let ownRequestSourceReader: () => string | undefined = () => undefined;
function isOwnRequest(event: SyncEventLike): boolean {
  const own = ownRequestSourceReader();
  return !!own && event.requestSource === own;
}

const CREDIT_TTL_MS = 30_000;
const MAX_REMEMBERED = 500;
/** owner|action -> when each unclaimed detail event arrived. */
const detailCredits = new Map<string, number[]>();
/** event identity -> whether a detail event announced it. */
const genericCoverage = new Map<string, boolean>();
const seenDetails = new Set<string>();
const pushCredits = new Map<string, number[]>();
const pushCoverage = new Map<string, boolean>();

function remember<T>(
  map: Map<string, T> | Set<string>,
  key: string,
  value?: T,
) {
  if (map instanceof Map) map.set(key, value as T);
  else map.add(key);
  if (map.size > MAX_REMEMBERED) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
}

function eventIdentity(event: SyncEventLike): string | null {
  const version = typeof event.version === "number" ? event.version : 0;
  if (version <= 0) return null;
  return `${event.source}|${event.key}|${event.owner ?? ""}|${version}`;
}

function isDetailEvent(event: SyncEventLike): boolean {
  return event.source === CALENDAR_EVENT_CHANGE_SYNC_SOURCE;
}

function isNarrowableGeneric(event: SyncEventLike): boolean {
  return (
    event.source === "action" &&
    typeof event.key === "string" &&
    CALENDAR_EVENT_CHANGE_ACTIONS.has(event.key)
  );
}

/**
 * Pair each create-event / manage-event change event with the detail event its action published
 * just before it. The pairing is one detail per generic event, so a generic event with no detail (a
 * write path that published none, or a detail lost in transit) is never treated as covered: it
 * refreshes every read like any other calendar write. Safe to call repeatedly with the same events.
 */
export function noteCalendarSyncEvents(
  events: readonly SyncEventLike[],
  now = Date.now(),
): void {
  for (const event of events) {
    const identity = eventIdentity(event);
    if (isDetailEvent(event)) {
      if (!identity || seenDetails.has(identity)) continue;
      remember(seenDetails, identity);
      creditPushNotices(event, now);
      const slot = `${event.owner ?? ""}|${event.action ?? event.key}`;
      const live = (detailCredits.get(slot) ?? []).filter(
        (at) => now - at < CREDIT_TTL_MS,
      );
      live.push(now);
      detailCredits.set(slot, live);
    } else if (isNarrowableGeneric(event)) {
      if (!identity || genericCoverage.has(identity)) continue;
      const slot = `${event.owner ?? ""}|${event.key}`;
      const live = (detailCredits.get(slot) ?? []).filter(
        (at) => now - at < CREDIT_TTL_MS,
      );
      const covered = live.length > 0;
      if (covered) live.shift();
      detailCredits.set(slot, live);
      remember(genericCoverage, identity, covered);
    } else if (event.source === CALENDAR_PUSH_SYNC_SOURCE) {
      if (!identity || pushCoverage.has(identity)) continue;
      const slot = `${event.owner ?? ""}|${event.key}`;
      const live = (pushCredits.get(slot) ?? []).filter(
        (at) => now - at < PUSH_CREDIT_TTL_MS,
      );
      const covered = live.length > 0;
      if (covered) live.shift();
      pushCredits.set(slot, live);
      remember(pushCoverage, identity, covered);
    }
  }
}

const PUSH_CREDIT_TTL_MS = 15_000;

function creditPushNotices(event: SyncEventLike, now: number) {
  const calendars = new Set<string>();
  const named = [
    ...(Array.isArray(event.writtenCalendarIds)
      ? (event.writtenCalendarIds as unknown[])
      : []),
    ...(Array.isArray(event.changes)
      ? (event.changes as unknown[]).map((change) =>
          change && typeof change === "object"
            ? (change as CalendarEventChange).calendarId
            : undefined,
        )
      : []),
  ];
  for (const calendarId of named)
    if (typeof calendarId === "string" && calendarId) calendars.add(calendarId);
  for (const calendarId of calendars) {
    const slot = `${event.owner ?? ""}|${calendarId}`;
    const live = (pushCredits.get(slot) ?? []).filter(
      (at) => now - at < PUSH_CREDIT_TTL_MS,
    );
    live.push(now);
    remember(pushCredits, slot, live);
  }
}

/** Test seam: forget every pairing. */
export function resetCalendarSyncPairing(): void {
  detailCredits.clear();
  genericCoverage.clear();
  seenDetails.clear();
  pushCredits.clear();
  pushCoverage.clear();
}

/**
 * Whether the changes can change a calendar read. With no `view` the answer is the broad one: any
 * calendar write, any detail event and any push notice can. With a view, a change that provably
 * cannot reach the read (another calendar, another span, an event the read does not hold) does not.
 */
export function eventReadAffectedByChange(
  events: readonly SyncEventLike[],
  view?: EventReadView,
): boolean {
  noteCalendarSyncEvents(events);
  return events.some((event) => {
    if (typeof event.key !== "string") return false;
    if (event.source === "action") {
      if (!CALENDAR_WRITE_ACTIONS.has(event.key)) return false;
      // The detail event its action published decides for this one.
      if (isNarrowableGeneric(event)) {
        const identity = eventIdentity(event);
        if (identity && genericCoverage.get(identity) === true) return false;
      }
      return true;
    }
    if (event.source === "settings")
      return !isOwnRequest(event) && CALENDAR_SETTING_KEYS.has(event.key);
    if (isDetailEvent(event))
      return !isOwnRequest(event) && detailAffectsRead(event, view);
    // Google told the webhook that one calendar changed (server/google-push-channels.ts).
    if (event.source === CALENDAR_PUSH_SYNC_SOURCE) {
      const identity = eventIdentity(event);
      if (identity && pushCoverage.get(identity) === true) return false;
      return !(
        view?.visibleCalendarIds && !view.visibleCalendarIds.has(event.key)
      );
    }
    return false;
  });
}

export function calendarChangeEventIds(
  events: readonly SyncEventLike[],
): string[] {
  const ids = new Set<string>();
  for (const event of events) {
    if (!Array.isArray(event.changes)) continue;
    for (const change of event.changes) {
      const eventId =
        change && typeof change === "object"
          ? (change as CalendarEventChange).eventId
          : undefined;
      if (typeof eventId === "string" && eventId) ids.add(eventId);
    }
  }
  return [...ids];
}

/** Other reads that go to the provider on every refetch. The sync feed carries
 * every workspace app's writes, so left on the shared default an open recurring
 * event re-read its Google series on any other app's save. */
const PROVIDER_EVENT_READ_ACTIONS = new Set([
  "get-calendar-event",
  "get-event-series",
  "get-adjacent-event-instance",
  "suggest-meeting-times",
]);

const PROVIDER_READ_EXTRA_INPUTS = new Map<
  string,
  { setting: string; writer: string }
>([
  [
    "suggest-meeting-times",
    { setting: "localization", writer: "set-localization-preference" },
  ],
]);

function changesExtraInput(
  queryKey: readonly unknown[],
  events: readonly SyncEventLike[],
): boolean {
  const input =
    typeof queryKey[1] === "string"
      ? PROVIDER_READ_EXTRA_INPUTS.get(queryKey[1])
      : undefined;
  if (!input) return false;
  return events.some(
    (event) =>
      (event.source === "settings" &&
        event.key === input.setting &&
        !isOwnRequest(event)) ||
      (event.source === "action" && event.key === input.writer),
  );
}

function isProviderEventRead(queryKey: readonly unknown[]): boolean {
  return (
    isCalendarEventRead(queryKey) ||
    (queryKey[0] === "action" &&
      typeof queryKey[1] === "string" &&
      PROVIDER_EVENT_READ_ACTIONS.has(queryKey[1]))
  );
}

/** Store reads that only their own writes change. Left on the shared default, the
 * change event a page load itself causes (its navigation write) refetches them while
 * the first read is in flight, and that refetch goes out as background traffic. */
const STORE_READ_WRITERS = new Map<string, ReadonlySet<string>>([
  ["list-calendar-tasks", new Set(["manage-calendar-task"])],
  [
    "list-calendar-block-rules",
    new Set([
      "manage-event-block",
      "manage-calendar",
      "remove-calendar-from-list",
      "disconnect-calendar-account",
      "delete-calendar-account",
    ]),
  ],
  [
    "list-hold-groups",
    new Set([
      "manage-hold-group",
      "create-event",
      "manage-event",
      "delete-calendar-account",
    ]),
  ],
  [
    "get-profile-photo",
    new Set(["update-profile-photo", "delete-calendar-account"]),
  ],
  [
    "get-calendar-username",
    new Set(["update-calendar-username", "delete-calendar-account"]),
  ],
  [
    "get-conferencing-settings",
    new Set([
      "update-conferencing-settings",
      "disconnect-zoom-account",
      "delete-calendar-account",
    ]),
  ],
  [
    "get-zoom-connection",
    new Set([
      "disconnect-zoom-account",
      "update-conferencing-settings",
      "delete-calendar-account",
    ]),
  ],
  [
    "get-google-calendar-connection",
    new Set([
      "grant-google-calendar-access",
      "disconnect-calendar-account",
      "delete-calendar-account",
      "set-google-calendar-pause",
    ]),
  ],
  [
    "get-google-calendar-connect-offer-state",
    new Set([
      "dismiss-google-calendar-connect-offer",
      "grant-google-calendar-access",
      "disconnect-calendar-account",
      "delete-calendar-account",
    ]),
  ],
  [
    "list-people",
    new Set([
      "invite-event-participants",
      "create-event",
      "manage-event",
      "disconnect-calendar-account",
      "delete-calendar-account",
    ]),
  ],
  ["list-organization-members", new Set(["delete-calendar-account"])],
  [
    "resolve-contact-names",
    new Set([
      "grant-google-calendar-access",
      "disconnect-calendar-account",
      "delete-calendar-account",
    ]),
  ],
  [
    "get-calendar-view-settings",
    new Set(["update-calendar-view-settings", "delete-calendar-account"]),
  ],
  [
    "list-scheduling-links",
    new Set([
      "manage-scheduling-link",
      "disconnect-calendar-account",
      "remove-calendar-from-list",
      "delete-calendar-account",
    ]),
  ],
]);

const PAGE_STARTED_AT = performance.timeOrigin;
const CLOCK_SKEW_MS = 2_000;
const REPLAY_WINDOW_MS = 10_000;

function eventPredatesPageRead(event: SyncEventLike, readAt: number): boolean {
  return (
    performance.now() < REPLAY_WINDOW_MS &&
    readAt >= PAGE_STARTED_AT &&
    typeof event.version === "number" &&
    event.version > 0 &&
    event.version < PAGE_STARTED_AT - CLOCK_SKEW_MS
  );
}

export function calendarEventReadInvalidatePredicate(
  query: QueryLike,
  allEvents: readonly SyncEventLike[],
): boolean {
  const readAt = query.state?.dataUpdatedAt ?? 0;
  const events = allEvents.filter(
    (event) => !eventPredatesPageRead(event, readAt),
  );
  if (events.length === 0 && allEvents.length > 0) return false;
  const writers =
    query.queryKey[0] === "action" && typeof query.queryKey[1] === "string"
      ? STORE_READ_WRITERS.get(query.queryKey[1])
      : undefined;
  if (writers) {
    const setting =
      query.queryKey[1] === "get-calendar-view-settings"
        ? "calendar-2-view-settings"
        : undefined;
    return events.some(
      (event) =>
        (event.source === "action" &&
          typeof event.key === "string" &&
          writers.has(event.key)) ||
        (event.source === "settings" &&
          event.key === setting &&
          !isOwnRequest(event)),
    );
  }
  if (!isProviderEventRead(query.queryKey)) return events.some(changesAppRead);
  return (
    eventReadAffectedByChange(events, eventReadViewOf(query)) ||
    changesExtraInput(query.queryKey, events)
  );
}

const FRAMEWORK_READ_WRITERS = new Set([
  "set-feature-flag",
  "set-lab",
  "set-labs-show-all",
  "set-localization-preference",
  "set-theme-family",
]);

function changesAppRead(event: SyncEventLike): boolean {
  if (event.source === "app-state") return false;
  if (event.source === "settings")
    return !isOwnRequest(event) && event.key !== "*";
  if (event.source === "action")
    return (
      typeof event.key === "string" &&
      (CALENDAR_WRITE_ACTIONS.has(event.key) ||
        NON_CALENDAR_WRITE_ACTIONS.has(event.key) ||
        FRAMEWORK_READ_WRITERS.has(event.key))
    );
  return true;
}

export function calendarSyncOptions<TClient>(
  queryClient: TClient,
  ownRequestSource?: () => string | undefined,
) {
  if (ownRequestSource) ownRequestSourceReader = ownRequestSource;
  return {
    queryClient,
    actionInvalidatePredicate: calendarEventReadInvalidatePredicate,
  };
}

export function isNavigateCommandEvent(
  event: SyncEventLike,
  browserTabId: string | undefined,
): boolean {
  if (event.source !== "app-state" || typeof event.key !== "string")
    return false;
  return (
    event.key === "navigate" ||
    event.key === "*" ||
    (!!browserTabId && event.key === `navigate:${browserTabId}`)
  );
}
