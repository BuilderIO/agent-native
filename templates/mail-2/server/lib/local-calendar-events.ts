import { randomUUID } from "node:crypto";

import {
  appStateList,
  compareAndSetAppState,
  compareAndSetManyAppState,
  listAppState,
  readAppState,
} from "@agent-native/core/application-state";
import { z } from "zod";

import {
  findRecurrenceOccurrence,
  localDateKey,
} from "../../shared/local-calendar-recurrence.js";

export const LOCAL_CALENDAR_EVENT_ID = /^local-cal-[A-Za-z0-9_-]{1,64}$/;
const EVENT_PREFIX = "mail-2:local-calendar-event:";

export const localCalendarRecurrenceSchema = z
  .object({
    interval: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
    endsOn: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine((value) => {
        const parsed = new Date(`${value}T00:00:00.000Z`);
        return (
          !Number.isNaN(parsed.getTime()) &&
          parsed.toISOString().slice(0, 10) === value
        );
      })
      .nullable(),
  })
  .strict();

const localCalendarEventSchema = z
  .object({
    id: z.string().regex(LOCAL_CALENDAR_EVENT_ID),
    source: z.literal("local"),
    title: z.string().trim().min(1).max(250),
    startAt: z.string().datetime({ offset: true }),
    endAt: z.string().datetime({ offset: true }),
    description: z.string().max(10_000),
    location: z.string().max(1_000),
    attendees: z.array(z.string().email()).max(100),
    recurrence: localCalendarRecurrenceSchema.nullable().optional(),
    timeZone: z.string().trim().min(1).max(100).nullable().optional(),
    recurrenceAnchorStartAt: z
      .string()
      .datetime({ offset: true })
      .nullable()
      .optional(),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .strict()
  .refine(
    (event) => Date.parse(event.endAt) > Date.parse(event.startAt),
    "Event end must be after its start.",
  );

export type LocalCalendarEvent = z.infer<typeof localCalendarEventSchema>;
export type LocalCalendarEventInput = Pick<
  LocalCalendarEvent,
  "title" | "startAt" | "endAt"
> &
  Partial<
    Pick<
      LocalCalendarEvent,
      "description" | "location" | "attendees" | "recurrence" | "timeZone"
    >
  >;
export type LocalCalendarEventPatch = Partial<LocalCalendarEventInput>;

export class LocalCalendarEventConflictError extends Error {
  constructor(
    message: string,
    readonly code: "id_conflict" | "concurrent_update",
  ) {
    super(message);
  }
}

export class LocalCalendarEventRecurrenceError extends Error {
  constructor(
    message: string,
    readonly code: "missing_recurrence" | "occurrence_not_found",
  ) {
    super(message);
  }
}

function eventKey(id: string): string {
  if (!LOCAL_CALENDAR_EVENT_ID.test(id)) {
    throw new Error("Invalid local calendar event ID.");
  }
  return `${EVENT_PREFIX}${id}`;
}

function parseStoredEvent(value: Record<string, unknown>): LocalCalendarEvent {
  const parsed = localCalendarEventSchema.safeParse(value);
  if (!parsed.success)
    throw new Error("Stored local calendar event is invalid.");
  return parsed.data;
}

export async function listLocalCalendarEvents(
  sessionId?: string,
): Promise<LocalCalendarEvent[]> {
  const entries = sessionId
    ? await appStateList(sessionId, EVENT_PREFIX)
    : await listAppState(EVENT_PREFIX);
  const events = entries.map((entry) => {
    const event = parseStoredEvent(entry.value);
    if (entry.key !== eventKey(event.id)) {
      throw new Error("Stored local calendar event key does not match its ID.");
    }
    return event;
  });
  return events.sort(
    (left, right) => Date.parse(left.startAt) - Date.parse(right.startAt),
  );
}

export async function getLocalCalendarEvent(
  id: string,
): Promise<LocalCalendarEvent | null> {
  const stored = await readAppState(eventKey(id));
  if (!stored) return null;
  const event = parseStoredEvent(stored);
  if (event.id !== id)
    throw new Error("Stored local calendar event ID does not match its key.");
  return event;
}

interface LocalCalendarEventFields {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  description?: string;
  location?: string;
  attendees?: string[];
  recurrence?: LocalCalendarEvent["recurrence"];
  timeZone?: string | null | undefined;
  recurrenceAnchorStartAt?: string | null | undefined;
}

/**
 * Build and fully validate a stored local event. Used before any write so a
 * rejected replacement cannot leave a half-applied change behind.
 */
function buildLocalCalendarEvent(
  fields: LocalCalendarEventFields,
  now: string,
): LocalCalendarEvent {
  return localCalendarEventSchema.parse({
    id: fields.id,
    source: "local",
    title: fields.title,
    startAt: fields.startAt,
    endAt: fields.endAt,
    description: fields.description ?? "",
    location: fields.location ?? "",
    attendees: fields.attendees ?? [],
    ...(fields.timeZone === undefined || fields.timeZone === null
      ? {}
      : { timeZone: fields.timeZone }),
    ...(fields.recurrenceAnchorStartAt === undefined ||
    fields.recurrenceAnchorStartAt === null
      ? {}
      : { recurrenceAnchorStartAt: fields.recurrenceAnchorStartAt }),
    ...(fields.recurrence === undefined
      ? {}
      : {
          recurrence:
            fields.recurrence === null
              ? null
              : {
                  interval: fields.recurrence.interval,
                  endsOn: fields.recurrence.endsOn,
                },
        }),
    createdAt: now,
    updatedAt: now,
  });
}

export async function createLocalCalendarEvent(
  input: LocalCalendarEventInput,
  requestedId?: string,
): Promise<LocalCalendarEvent> {
  const id = requestedId ?? `local-cal-${randomUUID()}`;
  const now = new Date().toISOString();
  const event = buildLocalCalendarEvent({ id, ...input }, now);

  if (!(await compareAndSetAppState(eventKey(id), null, event))) {
    throw new LocalCalendarEventConflictError(
      "A local calendar event with that ID already exists.",
      "id_conflict",
    );
  }
  return event;
}

/**
 * Build and validate the replacement for a stored event. Shared by the whole
 * series update and the first-occurrence branch of a split so both bind to the
 * same validated version. A moved start or a replaced repeat rule invalidates
 * the old wall-clock recurrence anchor; a title-only edit keeps it.
 */
function applyLocalCalendarEventPatch(
  previous: LocalCalendarEvent,
  patch: LocalCalendarEventPatch,
  now: string,
): LocalCalendarEvent {
  return localCalendarEventSchema.parse({
    ...previous,
    ...(patch.title === undefined ? {} : { title: patch.title }),
    ...(patch.startAt === undefined ? {} : { startAt: patch.startAt }),
    ...(patch.endAt === undefined ? {} : { endAt: patch.endAt }),
    ...(patch.description === undefined
      ? {}
      : { description: patch.description }),
    ...(patch.location === undefined ? {} : { location: patch.location }),
    ...(patch.attendees === undefined ? {} : { attendees: patch.attendees }),
    ...(patch.recurrence === undefined
      ? {}
      : {
          recurrence:
            patch.recurrence === null
              ? null
              : {
                  interval: patch.recurrence.interval,
                  endsOn: patch.recurrence.endsOn,
                },
        }),
    ...(patch.startAt === undefined && patch.recurrence === undefined
      ? {}
      : { recurrenceAnchorStartAt: null }),
    updatedAt: now,
  });
}

export async function updateLocalCalendarEvent(
  id: string,
  patch: LocalCalendarEventPatch,
): Promise<LocalCalendarEvent | null> {
  const key = eventKey(id);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const stored = await readAppState(key);
    if (!stored) return null;
    const previous = parseStoredEvent(stored);
    if (previous.id !== id) {
      throw new Error("Stored local calendar event ID does not match its key.");
    }
    const updated = applyLocalCalendarEventPatch(
      previous,
      patch,
      new Date().toISOString(),
    );
    if (await compareAndSetAppState(key, stored, updated)) return updated;
  }
  throw new LocalCalendarEventConflictError(
    "Local calendar event changed repeatedly; retry the update.",
    "concurrent_update",
  );
}

export interface LocalCalendarEventThisAndFollowingResult {
  series: LocalCalendarEvent;
  /** The edited remainder series, or null when the anchor was the first occurrence (an all-instances edit). */
  remainder: LocalCalendarEvent | null;
}

export async function updateLocalCalendarEventThisAndFollowing(
  id: string,
  occurrenceStartsAt: string,
  patch: LocalCalendarEventPatch,
  timeZone?: string | null,
): Promise<LocalCalendarEventThisAndFollowingResult | null> {
  const key = eventKey(id);
  const stored = await readAppState(key);
  if (!stored) return null;
  const previous = parseStoredEvent(stored);
  if (previous.id !== id) {
    throw new Error("Stored local calendar event ID does not match its key.");
  }
  const recurrence = previous.recurrence;
  if (!recurrence)
    throw new LocalCalendarEventRecurrenceError(
      "This local event does not repeat, so it has no later occurrences to move.",
      "missing_recurrence",
    );
  // The series' own stored zone wins; otherwise use the caller's (the
  // browser request timezone) so anchor validation matches the surface that
  // displayed the occurrence.
  const seriesTimeZone = previous.timeZone ?? timeZone ?? undefined;
  // The stored record names its fields `startAt`/`endAt`; the recurrence
  // helpers speak the calendar surface's `startsAt`/`endsAt` shape.
  const anchor = findRecurrenceOccurrence(
    {
      startsAt: previous.startAt,
      endsAt: previous.endAt,
      recurrence,
      timeZone: seriesTimeZone,
    },
    occurrenceStartsAt,
    seriesTimeZone,
  );
  if (!anchor)
    throw new LocalCalendarEventRecurrenceError(
      "The event does not occur at that instant.",
      "occurrence_not_found",
    );
  if (anchor.previousStartsAt === null) {
    // Bind this whole-series edit to the version the anchor was validated
    // against, so a concurrent replacement cannot smuggle in earlier
    // occurrences that fall before the selected anchor.
    const updated = applyLocalCalendarEventPatch(
      previous,
      patch,
      new Date().toISOString(),
    );
    if (!(await compareAndSetAppState(key, stored, updated))) {
      throw new LocalCalendarEventConflictError(
        "Local calendar event changed while splitting; retry the edit.",
        "concurrent_update",
      );
    }
    return { series: updated, remainder: null };
  }
  const now = new Date().toISOString();
  // Build and validate both records before writing so a rejected replacement
  const series = localCalendarEventSchema.parse({
    ...previous,
    recurrence: {
      interval: recurrence.interval,
      endsOn: localDateKey(new Date(anchor.previousStartsAt), seriesTimeZone),
    },
    updatedAt: now,
  });
  const remainderId = `local-cal-${randomUUID()}`;
  const remainder = buildLocalCalendarEvent(
    {
      id: remainderId,
      title: patch.title ?? previous.title,
      startAt: patch.startAt ?? anchor.startsAt,
      endAt: patch.endAt ?? anchor.endsAt,
      description: patch.description ?? previous.description,
      location: patch.location ?? previous.location,
      attendees: patch.attendees ?? previous.attendees,
      recurrence:
        patch.recurrence === undefined ? recurrence : patch.recurrence,
      timeZone: previous.timeZone ?? timeZone ?? undefined,
      // A title-only edit keeps the rule's original wall-clock origin, so a
      // gap-day split does not shift every later occurrence. A changed start
      // or rule re-anchors on the selected occurrence.
      ...(patch.startAt === undefined && patch.recurrence === undefined
        ? {
            recurrenceAnchorStartAt:
              previous.recurrenceAnchorStartAt ?? previous.startAt,
          }
        : {}),
    },
    now,
  );
  // Bind the whole split to the version read above: a concurrent edit fails
  // this transaction instead of being overwritten by the stale anchor.
  const changed = await compareAndSetManyAppState([
    { key, expectedValue: stored, nextValue: series },
    { key: eventKey(remainderId), expectedValue: null, nextValue: remainder },
  ]);
  if (!changed) {
    throw new LocalCalendarEventConflictError(
      "Local calendar event changed while splitting; retry the edit.",
      "concurrent_update",
    );
  }
  return { series, remainder };
}

export async function deleteLocalCalendarEvent(id: string): Promise<boolean> {
  const key = eventKey(id);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const stored = await readAppState(key);
    if (!stored) return false;
    if (parseStoredEvent(stored).id !== id) {
      throw new Error("Stored local calendar event ID does not match its key.");
    }
    if (await compareAndSetAppState(key, stored, null)) return true;
  }
  throw new LocalCalendarEventConflictError(
    "Local calendar event changed repeatedly; retry the delete.",
    "concurrent_update",
  );
}
