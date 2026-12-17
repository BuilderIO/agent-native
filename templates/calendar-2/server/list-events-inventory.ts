import { CALENDAR_COLOR_HEX } from "../shared/calendar-color-hex.js";
import type { CalendarEvent, CalendarPayload } from "../shared/types.js";
import { localTimeFields } from "./display-time-zone.js";

export const INVENTORY_EVENT_LIMIT = 1_000;
export const INVENTORY_MAX_PAGE_SIZE = 250;
export const NOT_CONNECTED = "NOT_CONNECTED";
// A2A truncates a caller response at 32,768 characters, which turns the JSON
// into unreadable data, so a page is sized by its compact serialized length.
// The action returns that compact text itself: an object result would be
// indented by the agent tool path before any cap applies.
export const INVENTORY_RESPONSE_BUDGET = 28_000;
const MAX_TITLE = 500;
const MAX_LOCATION = 500;
const MAX_MEETING_URL = 2_000;
const MAX_ITEM_CHARS = 4_000;
const MINIMAL_TITLE = 200;

type InventoryError = { code: string; message: string; retryable: boolean };
type PayloadInput = Pick<
  CalendarPayload,
  "calendars" | "events" | "eventReadIssues" | "coverage"
> & {
  googleCalendar?: { status: string; connected: boolean };
  googleScopeFailure?: boolean;
};

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const ISO_WITH_ZONE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;

// Date.parse rolls 2026-02-30 over to March; content-2 rejects it.
function isRealDate(value: string) {
  const midnight = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  return (
    !Number.isNaN(Date.parse(value)) &&
    !Number.isNaN(midnight.getTime()) &&
    midnight.toISOString().slice(0, 10) === value.slice(0, 10)
  );
}

function isTimeZone(value: string | undefined): value is string {
  if (!value) return false;
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function decodeInventoryCursorRange(cursor: string | undefined): {
  offset: number;
  snapshotId?: string;
  from?: string;
  to?: string;
} {
  if (!cursor) return { offset: 0 };
  try {
    const { offset, from, to, snapshotId } = JSON.parse(
      Buffer.from(cursor, "base64url").toString("utf8"),
    );
    if (typeof offset === "number" && Number.isInteger(offset) && offset >= 0) {
      const timestamp = (value: unknown) =>
        typeof value === "string" && Number.isFinite(Date.parse(value))
          ? value
          : undefined;
      const cursorFrom = timestamp(from);
      const cursorTo = timestamp(to);
      return {
        offset,
        ...(typeof snapshotId === "string" ? { snapshotId } : {}),
        ...(cursorFrom ? { from: cursorFrom } : {}),
        ...(cursorTo ? { to: cursorTo } : {}),
      };
    }
  } catch {
    // Reported below with the other invalid-cursor cases.
  }
  throw new Error("cursor is not a valid event continuation cursor.");
}

export function decodeInventoryCursor(cursor: string | undefined) {
  return decodeInventoryCursorRange(cursor).offset;
}

function nextDay(date: string) {
  return new Date(Date.parse(`${date}T00:00:00.000Z`) + 86_400_000)
    .toISOString()
    .slice(0, 10);
}

// A record that can't be expressed in the inventory shape is reported, never
// silently dropped, so the caller can't read the window as fully covered.
function inventoryItem(event: CalendarEvent) {
  const start = event.allDay
    ? (event.startDate ?? event.startAt.slice(0, 10))
    : event.startAt;
  let end = event.allDay
    ? (event.endDate ?? event.endAt.slice(0, 10))
    : event.endAt;
  // An all-day end that is a real date but not after the start is a one-day event.
  if (
    event.allDay &&
    DATE_ONLY.test(start) &&
    DATE_ONLY.test(end) &&
    isRealDate(start) &&
    isRealDate(end) &&
    end <= start
  ) {
    end = nextDay(start);
  }
  const valid = event.allDay
    ? DATE_ONLY.test(start) &&
      DATE_ONLY.test(end) &&
      isRealDate(start) &&
      isRealDate(end) &&
      end > start
    : ISO_WITH_ZONE.test(start) &&
      ISO_WITH_ZONE.test(end) &&
      isRealDate(start) &&
      isRealDate(end) &&
      Date.parse(end) >= Date.parse(start);
  if (!valid) return null;
  const meeting = event.conferenceLinks?.[0];
  return {
    id: event.id,
    key: `${event.calendarId}:${event.id}`,
    title: event.title,
    start,
    end,
    allDay: event.allDay,
    ...(event.status ? { status: event.status } : {}),
    ...(event.responseStatus
      ? { selfResponseStatus: event.responseStatus }
      : {}),
    ...(CALENDAR_COLOR_HEX[event.calendarColor]
      ? { calendarColor: CALENDAR_COLOR_HEX[event.calendarColor] }
      : {}),
    ...(event.providerCalendarColor
      ? { providerCalendarColor: event.providerCalendarColor }
      : {}),
    ...(event.location ? { location: event.location } : {}),
    ...(meeting
      ? { meeting: { url: meeting.url, provider: meeting.provider } }
      : {}),
  };
}

type InventoryItem = NonNullable<ReturnType<typeof inventoryItem>>;

// Never split a surrogate pair, which would leave an unpaired half in the JSON.
function clip(text: string, max: number) {
  if (text.length <= max) return text;
  const end = /[\ud800-\udbff]/.test(text[max - 2] ?? "") ? max - 2 : max - 1;
  return `${text.slice(0, end)}\u2026`;
}

// Optional fields are trimmed to fixed caps, and an item still over
// MAX_ITEM_CHARS keeps only what content-2 requires, so one heavy event can't
// overflow the page. A cut meeting URL would be a broken Join link, so it is
// dropped whole.
function fitItem(item: InventoryItem): InventoryItem {
  const trimmed: InventoryItem = {
    ...item,
    title: clip(item.title, MAX_TITLE),
    ...(item.location ? { location: clip(item.location, MAX_LOCATION) } : {}),
  };
  if (item.meeting && item.meeting.url.length > MAX_MEETING_URL) {
    delete trimmed.meeting;
  }
  if (JSON.stringify(trimmed).length <= MAX_ITEM_CHARS) return trimmed;
  return {
    id: item.id,
    key: item.key,
    title: clip(item.title, MINIMAL_TITLE),
    start: item.start,
    end: item.end,
    allDay: item.allDay,
  };
}

// Everything about a window that doesn't depend on which page is asked for:
// the sorted, fitted items and the coverage. A snapshot of this can serve every
// page of one read.
export function prepareInventory(input: {
  ownerEmail: string;
  payload: PayloadInput;
  from: string;
  to: string;
}) {
  const { payload } = input;
  const events = [...payload.events].sort(
    (left, right) =>
      Date.parse(left.startAt) - Date.parse(right.startAt) ||
      left.title.localeCompare(right.title) ||
      left.id.localeCompare(right.id),
  );
  const unreadable = payload.eventReadIssues?.unreadableEvents ?? 0;
  // A repeated key would make content-2 reject the whole read, so the repeat is
  // counted as unreadable instead of being silently dropped.
  const seenKeys = new Set<string>();
  const mapped = events.map((event) => {
    const item = inventoryItem(event);
    if (!item || seenKeys.has(item.key)) return { event, item: null };
    seenKeys.add(item.key);
    return { event, item };
  });
  const unmappable = mapped.filter(({ item }) => !item).length;

  const connections = new Map<string, { email: string; error?: string }>();
  for (const calendar of payload.calendars) {
    if (!calendar.connectionId) continue;
    const entry = connections.get(calendar.connectionId) ?? {
      email: calendar.accountLabel || calendar.connectionId,
    };
    if (
      calendar.connectionStatus &&
      calendar.connectionStatus !== "connected"
    ) {
      entry.error = `Google Calendar connection is ${calendar.connectionStatus}.`;
    }
    connections.set(calendar.connectionId, entry);
  }
  const googleStatus = payload.googleCalendar?.status;
  const hasLocalCalendars = payload.calendars.some(
    (calendar) => !calendar.connectionId,
  );
  const unnamedGoogleFailure =
    connections.size === 0 &&
    googleStatus !== undefined &&
    !["connected", "not_connected", "disabled"].includes(googleStatus);
  const windowError =
    payload.coverage?.complete === false
      ? "The event window was not fully read (too many events, or a granted account was unavailable)."
      : unreadable + unmappable > 0
        ? `${unreadable + unmappable} event records could not be read.`
        : undefined;

  const failure = (message: string): InventoryError => ({
    code: "coverage_incomplete",
    message,
    retryable: true,
  });
  const counts = new Map<string, number>();
  for (const { event } of mapped) {
    const id = event.connectionId ?? "";
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const accountRow = (email: string, id: string, message?: string) => {
    const error = message ?? windowError;
    return {
      accountEmail: email,
      status: error ? ("error" as const) : ("ok" as const),
      count: counts.get(id) ?? 0,
      exhausted: !error,
      ...(error ? { error: failure(error) } : {}),
    };
  };
  const ownerRow = accountRow(input.ownerEmail, "");
  const accounts = [
    ...(connections.size > 0 || ownerRow.status === "error" ? [ownerRow] : []),
    ...[...connections].map(([id, c]) => accountRow(c.email, id, c.error)),
  ];
  const sourceCoverage = [
    ...(payload.googleScopeFailure
      ? [
          {
            source: "google" as const,
            id: "google_calendar",
            status: "error" as const,
            error: {
              code: "MISSING_SCOPES",
              message:
                "Calendar account requires additional permissions. Reconnect account.",
              retryable: false,
            },
          },
        ]
      : []),
    ...[...connections].map(([id, c]) => {
      const error = c.error ?? windowError;
      return {
        source: "google" as const,
        id,
        status: error ? ("error" as const) : ("ok" as const),
        ...(error ? { error: failure(error) } : {}),
      };
    }),
    ...(unnamedGoogleFailure && !payload.googleScopeFailure
      ? [
          {
            source: "google" as const,
            id: "google_calendar",
            status: "error" as const,
            error: failure(`Google Calendar status is ${googleStatus}.`),
          },
        ]
      : []),
    // A scoped read that finds no connection can't tell "never connected" from
    // "connection not visible to this caller", so it is never a clean empty.
    ...(connections.size === 0 &&
    !hasLocalCalendars &&
    !unnamedGoogleFailure &&
    !payload.googleScopeFailure
      ? [
          {
            source: "google" as const,
            id: "owned-accounts",
            status: "error" as const,
            error: {
              code: NOT_CONNECTED,
              message: "No Google Calendar connection was reachable.",
              retryable: false,
            },
          },
        ]
      : []),
  ];
  const coverageComplete =
    accounts.every((a) => a.status === "ok") &&
    sourceCoverage.every((s) => s.status === "ok");

  const items = mapped.flatMap(({ item }) => {
    if (!item) return [];
    const fitted = fitItem(item);
    return [{ item: fitted, chars: JSON.stringify(fitted).length }];
  });
  const timezone =
    payload.calendars.find((c) => c.primary && isTimeZone(c.timeZone))
      ?.timeZone ??
    payload.calendars.find((c) => isTimeZone(c.timeZone))?.timeZone ??
    "UTC";
  return {
    query: { timezone, from: input.from, to: input.to },
    items,
    accounts,
    sourceCoverage,
    coverageComplete,
  };
}

export type PreparedInventory = ReturnType<typeof prepareInventory>;

type DisplayInventoryItem = InventoryItem & {
  startLocal?: string;
  endLocal?: string;
};

function displayInventoryItem(
  item: InventoryItem,
  displayTimeZone: string | null,
): DisplayInventoryItem {
  if (!displayTimeZone) return item;
  return {
    ...item,
    ...localTimeFields(
      {
        startAt: item.start,
        endAt: item.end,
        allDay: item.allDay,
        startDate: item.start,
        endDate: item.end,
      },
      displayTimeZone,
    ),
  };
}

export function pageInventory(
  prepared: PreparedInventory,
  offset: number,
  pageSize: number,
  displayTimeZone: string | null = null,
  cursorFrom?: string,
  cursorTo?: string,
  snapshotId?: string,
) {
  const total = prepared.items.length;
  const cursor = (nextOffset: number) =>
    Buffer.from(
      JSON.stringify({
        offset: nextOffset,
        ...(snapshotId ? { snapshotId } : {}),
        ...(cursorFrom ? { from: cursorFrom } : {}),
        ...(cursorTo ? { to: cursorTo } : {}),
      }),
    ).toString("base64url");
  const page = (items: DisplayInventoryItem[]) => {
    const hasMore = items.length > 0 && offset + items.length < total;
    return {
      query: prepared.query,
      items,
      accounts: prepared.accounts,
      sourceCoverage: prepared.sourceCoverage,
      coverageComplete: prepared.coverageComplete,
      complete: prepared.coverageComplete && !hasMore,
      ...(displayTimeZone ? { displayTimeZone } : {}),
      page: {
        returned: items.length,
        ...(hasMore ? { nextCursor: cursor(offset + items.length) } : {}),
        hasMore,
      },
    };
  };

  // Fill the page by measured length. The shell is measured once, with a
  // cursor for the largest offset, then each item adds its own length and a
  // comma.
  const shell = JSON.stringify({
    ...page([]),
    page: {
      returned: 1e6,
      nextCursor: cursor(1e9),
      hasMore: true,
    },
  }).length;
  const items: DisplayInventoryItem[] = [];
  let size = shell;
  for (const { item, chars } of prepared.items.slice(
    offset,
    offset + pageSize,
  )) {
    const displayItem = displayInventoryItem(item, displayTimeZone);
    const itemChars = displayTimeZone
      ? JSON.stringify(displayItem).length
      : chars;
    if (items.length > 0 && size + itemChars + 1 > INVENTORY_RESPONSE_BUDGET)
      break;
    items.push(displayItem);
    size += itemChars + 1;
  }
  let result = page(items);
  while (
    items.length > 1 &&
    JSON.stringify(result).length > INVENTORY_RESPONSE_BUDGET
  ) {
    items.pop();
    result = page(items);
  }
  return result;
}

export function buildInventory(input: {
  ownerEmail: string;
  payload: PayloadInput;
  from: string;
  to: string;
  offset: number;
  pageSize: number;
}) {
  return pageInventory(
    prepareInventory(input),
    input.offset,
    input.pageSize,
    null,
    input.from,
    input.to,
  );
}
