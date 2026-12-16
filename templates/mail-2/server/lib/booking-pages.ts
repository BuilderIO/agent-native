import { randomBytes, randomUUID } from "node:crypto";

import {
  appStateCompareAndSetMany,
  appStateGet,
  compareAndSetAppState,
  listAppState,
  readAppState,
} from "@agent-native/core/application-state";
import { getDbExec } from "@agent-native/core/db";
import { z } from "zod";

import {
  AVAILABILITY_LINK_ID,
  BOOKING_PAGE_ID,
  availabilityLinkSchema,
  bookingPageSchema,
  bookedSlotSchema,
  computeBookingSlots,
  type AvailabilityLink,
  type AvailabilitySlot,
  type BookedSlot,
  type BookingPage,
  type PublicBookingResponse,
} from "../../shared/booking-pages.js";
import { listLocalCalendarEvents } from "./local-calendar-events.js";

const BOOKING_PAGE_PREFIX = "mail-2:booking-page:";
const AVAILABILITY_LINK_PREFIX = "mail-2:availability-link:";
const BOOKING_REVISION_KEY = "mail-2:booking-revision";
const LOCAL_EVENT_PREFIX = "mail-2:local-calendar-event:";

const bookingEventSchema = z.object({
  id: z.string(),
  source: z.literal("local"),
  title: z.string().trim().min(1).max(250),
  startAt: z.string().datetime({ offset: true }),
  endAt: z.string().datetime({ offset: true }),
  description: z.string().max(10_000),
  location: z.string().max(1_000),
  attendees: z.array(z.string().email()).max(100),
  timeZone: z.string().trim().min(1).max(100),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export class BookingPageError extends Error {
  constructor(
    message: string,
    readonly code:
      | "invalid_id"
      | "not_found"
      | "forbidden"
      | "already_booked"
      | "slot_unavailable"
      | "conflict",
    readonly statusCode: number,
  ) {
    super(message);
    this.name = "BookingPageError";
  }
}

export interface BookingPageInput {
  name: string;
  durationMinutes: number;
  timezone: string;
  days: number[];
  startHour: number;
  endHour: number;
  minimumNoticeMinutes?: number;
  maximumDaysAhead?: number;
  location?: string;
  meetingProvider?: "meet" | "zoom" | "teams" | "none";
}

export interface AvailabilityLinkInput {
  title?: string;
  durationMinutes?: number;
  timezone: string;
  slots: AvailabilitySlot[];
}

function bookingPageKey(id: string): string {
  if (!BOOKING_PAGE_ID.test(id)) {
    throw new BookingPageError("Invalid booking page id.", "invalid_id", 400);
  }
  return `${BOOKING_PAGE_PREFIX}${id}`;
}

function availabilityLinkKey(id: string): string {
  if (!AVAILABILITY_LINK_ID.test(id)) {
    throw new BookingPageError(
      "Invalid availability link id.",
      "invalid_id",
      400,
    );
  }
  return `${AVAILABILITY_LINK_PREFIX}${id}`;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function readPublicBookingState(
  key: string,
): Promise<{ sessionId: string; value: Record<string, unknown> } | null> {
  const { rows } = await getDbExec().execute({
    sql: "SELECT session_id FROM application_state WHERE key = ? LIMIT 2",
    args: [key],
  });
  if (rows.length > 1) {
    throw new BookingPageError("Booking token is ambiguous.", "conflict", 500);
  }
  const row = rows[0];
  if (!row) return null;
  if (typeof row.session_id !== "string" || !row.session_id) {
    throw new Error("Booking token owner is missing.");
  }
  const sessionId = row.session_id;
  const value = await appStateGet(sessionId, key);
  return value ? { sessionId, value } : null;
}

function parseBookingPage(value: Record<string, unknown>): BookingPage {
  const parsed = bookingPageSchema.safeParse(value);
  if (!parsed.success) {
    throw new BookingPageError(
      "Stored booking page is invalid.",
      "conflict",
      500,
    );
  }
  return parsed.data;
}

function parseAvailabilityLink(
  value: Record<string, unknown>,
): AvailabilityLink {
  const parsed = availabilityLinkSchema.safeParse(value);
  if (!parsed.success) {
    throw new BookingPageError(
      "Stored availability link is invalid.",
      "conflict",
      500,
    );
  }
  return parsed.data;
}

export async function listBookingPages(
  ownerEmail: string,
): Promise<BookingPage[]> {
  const viewer = normalizeEmail(ownerEmail);
  const entries = await listAppState(BOOKING_PAGE_PREFIX);
  const pages: BookingPage[] = [];
  for (const entry of entries) {
    const parsed = bookingPageSchema.safeParse(entry.value);
    if (!parsed.success) continue;
    if (normalizeEmail(parsed.data.ownerEmail) !== viewer) continue;
    pages.push(parsed.data);
  }
  return pages.sort((left, right) => {
    const leftUsed = left.lastUsedAt ? Date.parse(left.lastUsedAt) : 0;
    const rightUsed = right.lastUsedAt ? Date.parse(right.lastUsedAt) : 0;
    if (rightUsed !== leftUsed) return rightUsed - leftUsed;
    return Date.parse(right.createdAt) - Date.parse(left.createdAt);
  });
}

export async function createBookingPage(
  ownerEmail: string,
  input: BookingPageInput,
): Promise<BookingPage> {
  const id = `bp-${randomBytes(9).toString("base64url")}`;
  const now = new Date().toISOString();
  const page = bookingPageSchema.parse({
    id,
    ownerEmail: normalizeEmail(ownerEmail),
    name: input.name.trim() || `${input.durationMinutes} Min Meeting`,
    durationMinutes: input.durationMinutes,
    timezone: input.timezone,
    days: [...new Set(input.days)].sort((a, b) => a - b),
    startHour: input.startHour,
    endHour: input.endHour,
    minimumNoticeMinutes: input.minimumNoticeMinutes ?? 60,
    maximumDaysAhead: input.maximumDaysAhead ?? 14,
    ...(input.location?.trim() ? { location: input.location.trim() } : {}),
    ...(input.meetingProvider
      ? { meetingProvider: input.meetingProvider }
      : {}),
    lastUsedAt: null,
    createdAt: now,
    updatedAt: now,
  });
  const written = await compareAndSetAppState(bookingPageKey(id), null, page);
  if (!written) {
    throw new BookingPageError("Booking page already exists.", "conflict", 409);
  }
  return page;
}

export async function updateBookingPage(
  ownerEmail: string,
  id: string,
  patch: Partial<BookingPageInput> & { lastUsedAt?: string | null },
): Promise<BookingPage> {
  const key = bookingPageKey(id);
  const viewer = normalizeEmail(ownerEmail);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const stored = await readAppState(key);
    if (!stored) {
      throw new BookingPageError("Booking page not found.", "not_found", 404);
    }
    const previous = parseBookingPage(stored);
    if (normalizeEmail(previous.ownerEmail) !== viewer) {
      throw new BookingPageError(
        "Booking page belongs to another account.",
        "forbidden",
        403,
      );
    }
    const nextLocation =
      patch.location === undefined
        ? previous.location
        : patch.location.trim() || undefined;
    const updated = bookingPageSchema.parse({
      ...previous,
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.durationMinutes !== undefined
        ? { durationMinutes: patch.durationMinutes }
        : {}),
      ...(patch.timezone !== undefined ? { timezone: patch.timezone } : {}),
      ...(patch.days !== undefined
        ? { days: [...new Set(patch.days)].sort((a, b) => a - b) }
        : {}),
      ...(patch.startHour !== undefined ? { startHour: patch.startHour } : {}),
      ...(patch.endHour !== undefined ? { endHour: patch.endHour } : {}),
      ...(patch.minimumNoticeMinutes !== undefined
        ? { minimumNoticeMinutes: patch.minimumNoticeMinutes }
        : {}),
      ...(patch.maximumDaysAhead !== undefined
        ? { maximumDaysAhead: patch.maximumDaysAhead }
        : {}),
      ...(nextLocation ? { location: nextLocation } : {}),
      ...(patch.meetingProvider !== undefined
        ? { meetingProvider: patch.meetingProvider }
        : {}),
      ...(patch.lastUsedAt !== undefined
        ? { lastUsedAt: patch.lastUsedAt }
        : {}),
      updatedAt: new Date().toISOString(),
    });
    if (!nextLocation && "location" in updated) {
      delete updated.location;
    }
    if (await compareAndSetAppState(key, stored, updated)) return updated;
  }
  throw new BookingPageError(
    "Booking page changed concurrently; retry.",
    "conflict",
    409,
  );
}

export async function deleteBookingPage(
  ownerEmail: string,
  id: string,
): Promise<boolean> {
  const key = bookingPageKey(id);
  const viewer = normalizeEmail(ownerEmail);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const stored = await readAppState(key);
    if (!stored) return false;
    const previous = parseBookingPage(stored);
    if (normalizeEmail(previous.ownerEmail) !== viewer) {
      throw new BookingPageError(
        "Booking page belongs to another account.",
        "forbidden",
        403,
      );
    }
    if (await compareAndSetAppState(key, stored, null)) return true;
  }
  throw new BookingPageError(
    "Booking page changed concurrently; retry.",
    "conflict",
    409,
  );
}

export async function createAvailabilityLink(
  ownerEmail: string,
  input: AvailabilityLinkInput,
): Promise<AvailabilityLink> {
  const id = `av-${randomBytes(9).toString("base64url")}`;
  const now = new Date().toISOString();
  const record = availabilityLinkSchema.parse({
    id,
    ownerEmail: normalizeEmail(ownerEmail),
    title: input.title?.trim() || "Meeting",
    durationMinutes: input.durationMinutes ?? 30,
    timezone: input.timezone,
    slots: input.slots,
    bookedSlot: null,
    createdAt: now,
  });
  const written = await compareAndSetAppState(
    availabilityLinkKey(id),
    null,
    record,
  );
  if (!written) {
    throw new BookingPageError(
      "Availability link already exists.",
      "conflict",
      409,
    );
  }
  return record;
}

export async function readPublicBookingTarget(
  token: string,
  now: Date = new Date(),
): Promise<PublicBookingResponse> {
  if (BOOKING_PAGE_ID.test(token)) {
    const key = bookingPageKey(token);
    const stored = await readPublicBookingState(key);
    if (!stored) return { status: "not-found" };
    const page = parseBookingPage(stored.value);
    const localEvents = await listLocalCalendarEvents(stored.sessionId);
    const slots = computeBookingSlots(
      page,
      localEvents.map((ev) => ({ startAt: ev.startAt, endAt: ev.endAt })),
      now,
    );
    return {
      status: "found",
      kind: "recurring",
      id: page.id,
      title: page.name,
      ownerEmail: page.ownerEmail,
      durationMinutes: page.durationMinutes,
      timezone: page.timezone,
      ...(page.location ? { location: page.location } : {}),
      slots,
    };
  }

  if (AVAILABILITY_LINK_ID.test(token)) {
    const key = availabilityLinkKey(token);
    const stored = await readPublicBookingState(key);
    if (!stored) return { status: "not-found" };
    const link = parseAvailabilityLink(stored.value);
    if (link.bookedSlot) {
      return {
        status: "booked",
        kind: "one-time",
        title: link.title,
        ownerEmail: link.ownerEmail,
        durationMinutes: link.durationMinutes,
        timezone: link.timezone,
        bookedSlot: link.bookedSlot,
      };
    }
    const futureSlots = link.slots.filter(
      (slot) => Date.parse(slot.startAt) >= now.getTime(),
    );
    return {
      status: "found",
      kind: "one-time",
      id: link.id,
      title: link.title,
      ownerEmail: link.ownerEmail,
      durationMinutes: link.durationMinutes,
      timezone: link.timezone,
      slots: futureSlots,
    };
  }

  return { status: "not-found" };
}

function buildBookingEvent(
  title: string,
  timeZone: string,
  input: {
    startAt: string;
    endAt: string;
    guestName: string;
    guestEmail: string;
  },
  location?: string,
) {
  const now = new Date().toISOString();
  return bookingEventSchema.parse({
    id: `local-cal-${randomUUID()}`,
    source: "local",
    title: `${title} with ${input.guestName.trim()}`,
    startAt: input.startAt,
    endAt: input.endAt,
    description: "",
    location: location ?? "",
    attendees: [normalizeEmail(input.guestEmail)],
    timeZone,
    createdAt: now,
    updatedAt: now,
  });
}

function isSameBooking(
  booked: { startAt: string; endAt: string; guestEmail: string },
  input: { startAt: string; endAt: string; guestEmail: string },
): boolean {
  return (
    Date.parse(booked.startAt) === Date.parse(input.startAt) &&
    Date.parse(booked.endAt) === Date.parse(input.endAt) &&
    normalizeEmail(booked.guestEmail) === normalizeEmail(input.guestEmail)
  );
}

async function findReplayedBooking(
  page: BookingPage,
  sessionId: string,
  input: {
    startAt: string;
    endAt: string;
    guestName: string;
    guestEmail: string;
  },
): Promise<BookedSlot | null> {
  const guest = normalizeEmail(input.guestEmail);
  const events = await listLocalCalendarEvents(sessionId);
  const existing = events.find(
    (ev) =>
      ev.title === `${page.name} with ${input.guestName.trim()}` &&
      ev.attendees.length === 1 &&
      ev.attendees[0] === guest &&
      Date.parse(ev.startAt) === Date.parse(input.startAt) &&
      Date.parse(ev.endAt) === Date.parse(input.endAt),
  );
  if (!existing) return null;
  return bookedSlotSchema.parse({
    ...input,
    guestName: input.guestName.trim(),
    guestEmail: guest,
    bookedAt: existing.createdAt,
    eventId: existing.id,
  });
}

export async function bookPublicSlot(
  token: string,
  input: {
    startAt: string;
    endAt: string;
    guestName: string;
    guestEmail: string;
  },
  now: Date = new Date(),
): Promise<BookedSlot> {
  const startMs = Date.parse(input.startAt);
  const endMs = Date.parse(input.endAt);
  if (
    !Number.isFinite(startMs) ||
    !Number.isFinite(endMs) ||
    endMs <= startMs
  ) {
    throw new BookingPageError(
      "Selected slot is invalid.",
      "slot_unavailable",
      400,
    );
  }

  if (AVAILABILITY_LINK_ID.test(token)) {
    const key = availabilityLinkKey(token);
    const record = await readPublicBookingState(key);
    const stored = record?.value;
    if (!stored) {
      throw new BookingPageError("Booking link not found.", "not_found", 404);
    }
    const link = parseAvailabilityLink(stored);
    if (link.bookedSlot) {
      if (isSameBooking(link.bookedSlot, input)) return link.bookedSlot;
      throw new BookingPageError(
        "This availability link has already been booked.",
        "already_booked",
        409,
      );
    }
    const matchesWindow = link.slots.some(
      (slot) =>
        Date.parse(slot.startAt) <= startMs && Date.parse(slot.endAt) >= endMs,
    );
    if (startMs < now.getTime() || !matchesWindow) {
      throw new BookingPageError(
        "Selected time is no longer available.",
        "slot_unavailable",
        409,
      );
    }
    const event = buildBookingEvent(link.title, link.timezone, input);
    const bookedSlot = bookedSlotSchema.parse({
      ...input,
      guestName: input.guestName.trim(),
      guestEmail: normalizeEmail(input.guestEmail),
      bookedAt: now.toISOString(),
      eventId: event.id,
    });
    const updated = availabilityLinkSchema.parse({ ...link, bookedSlot });
    const saved = await appStateCompareAndSetMany(record.sessionId, [
      { key, expectedValue: stored, nextValue: updated },
      {
        key: `${LOCAL_EVENT_PREFIX}${event.id}`,
        expectedValue: null,
        nextValue: event,
      },
    ]);
    if (!saved) {
      throw new BookingPageError(
        "This availability link was just booked by someone else.",
        "already_booked",
        409,
      );
    }
    return bookedSlot;
  }

  if (BOOKING_PAGE_ID.test(token)) {
    const key = bookingPageKey(token);
    const record = await readPublicBookingState(key);
    const stored = record?.value;
    if (!stored) {
      throw new BookingPageError("Booking page not found.", "not_found", 404);
    }
    const page = parseBookingPage(stored);
    const replay = await findReplayedBooking(page, record.sessionId, input);
    if (replay) return replay;
    const event = buildBookingEvent(
      page.name,
      page.timezone,
      input,
      page.location,
    );
    const bookedSlot = bookedSlotSchema.parse({
      ...input,
      guestName: input.guestName.trim(),
      guestEmail: normalizeEmail(input.guestEmail),
      bookedAt: now.toISOString(),
      eventId: event.id,
    });
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const revision = await appStateGet(
        record.sessionId,
        BOOKING_REVISION_KEY,
      );
      const localEvents = await listLocalCalendarEvents(record.sessionId);
      const available = computeBookingSlots(
        page,
        localEvents.map((ev) => ({ startAt: ev.startAt, endAt: ev.endAt })),
        now,
      );
      const exactMatch = available.some(
        (slot) =>
          Date.parse(slot.startAt) === startMs &&
          Date.parse(slot.endAt) === endMs,
      );
      if (!exactMatch) {
        throw new BookingPageError(
          "Selected time is no longer available.",
          "slot_unavailable",
          409,
        );
      }
      const saved = await appStateCompareAndSetMany(record.sessionId, [
        {
          key: BOOKING_REVISION_KEY,
          expectedValue: revision,
          nextValue: { id: randomUUID() },
        },
        {
          key: `${LOCAL_EVENT_PREFIX}${event.id}`,
          expectedValue: null,
          nextValue: event,
        },
      ]);
      if (saved) return bookedSlot;
    }
    throw new BookingPageError(
      "Booking changed concurrently; retry.",
      "conflict",
      409,
    );
  }

  throw new BookingPageError("Booking page not found.", "not_found", 404);
}
