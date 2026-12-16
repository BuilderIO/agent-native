import { z } from "zod";

export const BOOKING_PAGE_ID = /^bp-[A-Za-z0-9_-]{4,64}$/;
export const AVAILABILITY_LINK_ID = /^av-[A-Za-z0-9_-]{4,64}$/;
export const BOOKING_TOKEN_ID = /^(?:bp|av)-[A-Za-z0-9_-]{4,64}$/;

export const BOOKING_DURATIONS = [15, 30, 45, 60, 90, 120] as const;

export const bookingPageSchema = z
  .object({
    id: z.string().regex(BOOKING_PAGE_ID),
    ownerEmail: z.string().email(),
    name: z.string().trim().min(1).max(160),
    durationMinutes: z.number().int().min(15).max(240),
    timezone: z.string().trim().min(1).max(100),
    days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    startHour: z.number().int().min(0).max(23),
    endHour: z.number().int().min(1).max(24),
    minimumNoticeMinutes: z.number().int().min(0).max(10_080),
    maximumDaysAhead: z.number().int().min(1).max(90),
    location: z.string().max(500).optional(),
    meetingProvider: z.enum(["meet", "zoom", "teams", "none"]).optional(),
    lastUsedAt: z.string().datetime().nullable().optional(),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .strict()
  .refine((page) => page.endHour > page.startHour, {
    message: "End hour must be after start hour.",
  });

export type BookingPage = z.infer<typeof bookingPageSchema>;

export const availabilitySlotSchema = z
  .object({
    startAt: z.string().datetime({ offset: true }),
    endAt: z.string().datetime({ offset: true }),
  })
  .strict()
  .refine((slot) => Date.parse(slot.endAt) > Date.parse(slot.startAt), {
    message: "Slot end must be after start.",
  });

export type AvailabilitySlot = z.infer<typeof availabilitySlotSchema>;

export const bookedSlotSchema = z
  .object({
    startAt: z.string().datetime({ offset: true }),
    endAt: z.string().datetime({ offset: true }),
    guestName: z.string().trim().min(1).max(160),
    guestEmail: z.string().email(),
    bookedAt: z.string().datetime(),
    eventId: z.string().min(1).optional(),
  })
  .strict();

export type BookedSlot = z.infer<typeof bookedSlotSchema>;

export const availabilityLinkSchema = z
  .object({
    id: z.string().regex(AVAILABILITY_LINK_ID),
    ownerEmail: z.string().email(),
    title: z.string().trim().min(1).max(160),
    durationMinutes: z.number().int().min(15).max(240),
    timezone: z.string().trim().min(1).max(100),
    slots: z.array(availabilitySlotSchema).min(1).max(120),
    bookedSlot: bookedSlotSchema.nullable().optional(),
    createdAt: z.string().datetime(),
  })
  .strict();

export type AvailabilityLink = z.infer<typeof availabilityLinkSchema>;

export const publicBookingResponseSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("not-found") }).strict(),
  z
    .object({
      status: z.literal("booked"),
      kind: z.enum(["recurring", "one-time"]),
      title: z.string(),
      ownerEmail: z.string().email(),
      durationMinutes: z.number().int(),
      timezone: z.string(),
      location: z.string().optional(),
      bookedSlot: bookedSlotSchema,
    })
    .strict(),
  z
    .object({
      status: z.literal("found"),
      kind: z.enum(["recurring", "one-time"]),
      id: z.string(),
      title: z.string(),
      ownerEmail: z.string().email(),
      durationMinutes: z.number().int(),
      timezone: z.string(),
      location: z.string().optional(),
      slots: z.array(availabilitySlotSchema),
    })
    .strict(),
]);

export type PublicBookingResponse = z.infer<typeof publicBookingResponseSchema>;

export function isWellFormedBookingToken(token: string): boolean {
  return BOOKING_TOKEN_ID.test(token);
}

export function bookingPagePath(id: string): string {
  return `/book/${encodeURIComponent(id)}`;
}

export function formatBookingLinkText(url: string): string {
  return `You can schedule here: ${url}`;
}

export function formatAvailabilityWithLinkText(
  plainTimesText: string,
  url: string,
): string {
  return `${plainTimesText}\n\n${formatBookingLinkText(url)}`;
}

export function validTimeZone(zone: string | undefined): string | undefined {
  if (!zone) return undefined;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return zone;
  } catch {
    return undefined;
  }
}

function zonedParts(ms: number, zone: string | undefined) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(new Date(ms));
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

function zonedWallToUtc(
  year: number,
  monthIndex: number,
  day: number,
  hour: number,
  zone: string | undefined,
): number {
  const wall = Date.UTC(year, monthIndex, day, hour, 0, 0);
  let guess = wall;
  for (let i = 0; i < 2; i += 1) {
    const p = zonedParts(guess, zone);
    const shown = Date.UTC(
      p.year,
      p.month - 1,
      p.day,
      p.hour,
      p.minute,
      p.second,
    );
    guess += wall - shown;
  }
  return guess;
}

export function computeBookingSlots(
  page: Pick<
    BookingPage,
    | "days"
    | "startHour"
    | "endHour"
    | "durationMinutes"
    | "minimumNoticeMinutes"
    | "maximumDaysAhead"
  > &
    Partial<Pick<BookingPage, "timezone">>,
  busy: ReadonlyArray<{ startAt: string; endAt: string }>,
  now: Date = new Date(),
  maxSlots = 48,
): AvailabilitySlot[] {
  const allowedDays = new Set(page.days);
  const minStartMs = now.getTime() + page.minimumNoticeMinutes * 60_000;
  const durationMs = page.durationMinutes * 60_000;
  const parsedBusy = busy
    .map((interval) => ({
      start: Date.parse(interval.startAt),
      end: Date.parse(interval.endAt),
    }))
    .filter(
      (interval) =>
        Number.isFinite(interval.start) &&
        Number.isFinite(interval.end) &&
        interval.end > interval.start,
    );

  const slots: AvailabilitySlot[] = [];
  const zone = validTimeZone(page.timezone);
  const today = zonedParts(now.getTime(), zone);

  for (let offset = 0; offset < page.maximumDaysAhead; offset += 1) {
    const dayUtc = new Date(
      Date.UTC(today.year, today.month - 1, today.day + offset),
    );
    if (!allowedDays.has(dayUtc.getUTCDay())) continue;
    const y = dayUtc.getUTCFullYear();
    const m = dayUtc.getUTCMonth();
    const d = dayUtc.getUTCDate();

    const open = {
      getTime: () => zonedWallToUtc(y, m, d, page.startHour, zone),
    };
    const close = {
      getTime: () => zonedWallToUtc(y, m, d, page.endHour, zone),
    };

    for (
      let cursor = open.getTime();
      cursor + durationMs <= close.getTime();
      cursor += durationMs
    ) {
      if (cursor < minStartMs) continue;
      const slotEnd = cursor + durationMs;
      const conflicts = parsedBusy.some(
        (interval) => interval.start < slotEnd && interval.end > cursor,
      );
      if (conflicts) continue;
      slots.push({
        startAt: new Date(cursor).toISOString(),
        endAt: new Date(slotEnd).toISOString(),
      });
      if (slots.length >= maxSlots) return slots;
    }
  }
  return slots;
}
