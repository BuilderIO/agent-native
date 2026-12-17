/**
 * The detail a calendar event write adds to the shared sync feed.
 *
 * The framework's own change event for an action carries only the action name, so a tab that hears
 * "manage-event" cannot tell whether the write touched the week it is showing. Every create-event and
 * manage-event call therefore also publishes one `calendar-event-change` event that says which
 * events and which time span it touched. The open calendar refreshes a read only when that detail can
 * change the read (app/lib/calendar-event-read-invalidation.ts); a write whose detail cannot be
 * narrowed is marked `wide` and refreshes every read, as before.
 */

/** Sync-event source the event write actions publish, one event per action call. */
export const CALENDAR_EVENT_CHANGE_SYNC_SOURCE = "calendar-event-change";

/** Actions that publish a detail event. The generic change event of exactly these actions is paired with it. */
export const CALENDAR_EVENT_CHANGE_ACTIONS: ReadonlySet<string> = new Set([
  "create-event",
  "manage-event",
]);

/** A span is padded by this much on both sides so a wall time with no zone, or an all-day date, still overlaps. */
const SPAN_PADDING_MS = 36 * 60 * 60 * 1000;
const MAX_CHANGES = 100;

export type CalendarEventChange = {
  calendarId?: string;
  eventId?: string;
  /** Padded span of the write, ISO. With `open`, `endAt` is absent: a recurring series has no end. */
  startAt?: string;
  endAt?: string;
  open?: true;
};

export type CalendarEventChangeDetail = {
  /** True when the write cannot be narrowed: the reader must refresh every read. */
  wide: boolean;
  changes: CalendarEventChange[];
};

type EventWriteInput = {
  operation?: string | undefined;
  eventId?: string | undefined;
  eventIds?: readonly string[] | undefined;
  calendarId?: string | undefined;
  startAt?: string | undefined;
  endAt?: string | undefined;
  recurrence?: readonly string[] | undefined;
  recurrenceScope?: string | undefined;
  timeZone?: string | undefined;
  updates?:
    | readonly {
        eventId: string;
        startAt?: string;
        endAt?: string;
        calendarId?: string;
        timeZone?: string;
      }[]
    | undefined;
};

const WIDE: CalendarEventChangeDetail = { wide: true, changes: [] };

function paddedSpan(
  startAt: string | undefined,
  endAt: string | undefined,
  open: boolean,
): Pick<CalendarEventChange, "startAt" | "endAt" | "open"> | null {
  if (typeof startAt !== "string") return null;
  const start = Date.parse(startAt);
  if (!Number.isFinite(start)) return null;
  const from = new Date(start - SPAN_PADDING_MS).toISOString();
  if (open) return { startAt: from, open: true };
  if (typeof endAt !== "string") return null;
  const end = Date.parse(endAt);
  if (!Number.isFinite(end)) return null;
  return {
    startAt: from,
    endAt: new Date(Math.max(start, end) + SPAN_PADDING_MS).toISOString(),
  };
}

/**
 * What a create-event or manage-event call touched. Anything not clearly one of the simple shapes
 * below is `wide`: series scopes, calendar moves, restores, recurrence or zone edits and a create
 * with no readable time all refresh every read.
 */
export function calendarEventChangeDetail(
  action: string,
  input: EventWriteInput,
): CalendarEventChangeDetail {
  if (!CALENDAR_EVENT_CHANGE_ACTIONS.has(action)) return WIDE;
  const operation = action === "create-event" ? "create" : input.operation;
  if (input.recurrenceScope) return WIDE;
  if (operation === "create") {
    const span = paddedSpan(
      input.startAt,
      input.endAt,
      Array.isArray(input.recurrence) && input.recurrence.length > 0,
    );
    if (!span) return WIDE;
    return {
      wide: false,
      changes: [
        {
          ...(input.calendarId ? { calendarId: input.calendarId } : {}),
          ...span,
        },
      ],
    };
  }
  if (operation === "delete") {
    const ids = input.eventIds ?? (input.eventId ? [input.eventId] : []);
    if (ids.length === 0 || ids.length > MAX_CHANGES) return WIDE;
    return { wide: false, changes: ids.map((eventId) => ({ eventId })) };
  }
  if (operation === "update") {
    if (input.updates) {
      if (input.updates.length === 0 || input.updates.length > MAX_CHANGES)
        return WIDE;
      const changes: CalendarEventChange[] = [];
      for (const update of input.updates) {
        if (update.calendarId || update.timeZone) return WIDE;
        const timed =
          update.startAt !== undefined || update.endAt !== undefined;
        const span = timed
          ? paddedSpan(update.startAt, update.endAt, false)
          : null;
        if (timed && !span) return WIDE;
        changes.push({ eventId: update.eventId, ...(span ?? {}) });
      }
      return { wide: false, changes };
    }
    // A move to another calendar, a recurrence edit or a zone change reshapes more than the one event.
    if (
      !input.eventId ||
      input.calendarId ||
      input.recurrence ||
      input.timeZone
    )
      return WIDE;
    const timed = input.startAt !== undefined || input.endAt !== undefined;
    const span = timed ? paddedSpan(input.startAt, input.endAt, false) : null;
    if (timed && !span) return WIDE;
    return {
      wide: false,
      changes: [{ eventId: input.eventId, ...(span ?? {}) }],
    };
  }
  return WIDE;
}

export function calendarEventChangeSyncEvent(input: {
  ownerEmail: string;
  action: string;
  detail: CalendarEventChangeDetail;
  requestSource?: string | null | undefined;
  writtenCalendarIds?: readonly string[] | undefined;
}) {
  return {
    source: CALENDAR_EVENT_CHANGE_SYNC_SOURCE,
    type: "change",
    key: input.action,
    owner: input.ownerEmail,
    action: input.action,
    wide: input.detail.wide,
    changes: input.detail.changes,
    ...(input.requestSource ? { requestSource: input.requestSource } : {}),
    ...(input.writtenCalendarIds?.length
      ? { writtenCalendarIds: [...input.writtenCalendarIds] }
      : {}),
  };
}
