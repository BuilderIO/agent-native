import { createHash } from "node:crypto";

import { fail } from "@agent-native/core/action";
import { runWithRequestContext } from "@agent-native/core/server/request-context";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "./db/index.js";
import {
  createSchedulingGoogleEvent,
  cancelSchedulingGoogleEvent,
  rescheduleSchedulingGoogleEvent,
  getSchedulingGoogleBusyIntervals,
  validateSchedulingGoogleCalendar,
} from "./google-calendar.js";

const storedDestinationSchema = z
  .object({
    calendarId: z.string().min(1),
    conflictCalendarIds: z.array(z.string().min(1)),
    consent: z.literal(true),
    ownerEmail: z.string().email(),
    orgId: z.string().nullable(),
    consentedAt: z.string().datetime(),
    consentVersion: z.literal(1),
  })
  .strict();

type Database = ReturnType<typeof getDb>;

function parseStoredDestination(value: unknown) {
  const parsed = storedDestinationSchema.safeParse(value);
  if (!parsed.success)
    fail("Scheduling provider consent could not be verified.", {
      errorCode: "scheduling_provider_conflict",
      statusCode: 409,
    });
  return parsed.data;
}

async function resolveLink(
  db: Database,
  linkId: string,
  requireActive = false,
) {
  const [link] = await db
    .select()
    .from(schema.schedulingLinks)
    .where(eq(schema.schedulingLinks.id, linkId))
    .limit(1);
  if (!link || (requireActive && !link.isActive)) {
    fail("Scheduling provider consent is unavailable.", {
      errorCode: "scheduling_provider_authorization_denied",
      statusCode: 403,
    });
  }
  const parsed = storedDestinationSchema.safeParse(link.providerDestination);
  if (
    !parsed.success ||
    parsed.data.ownerEmail.toLowerCase() !== link.ownerEmail.toLowerCase()
  ) {
    fail("Scheduling provider consent could not be verified.", {
      errorCode: "scheduling_provider_conflict",
      statusCode: 409,
    });
  }
  const destination = parsed.data;
  return { link, destination };
}

function withStoredOwner<T>(
  destination: z.infer<typeof storedDestinationSchema>,
  run: () => Promise<T>,
): Promise<T> {
  return Promise.resolve(
    runWithRequestContext(
      {
        userEmail: destination.ownerEmail,
        ...(destination.orgId
          ? { orgId: destination.orgId }
          : { orgScope: "personal" as const }),
      },
      run,
    ),
  );
}

export async function readSchedulingProviderBusy(
  db: Database,
  linkId: string,
  from: string,
  to: string,
  includeConflicts = true,
  excludedBookingId?: string,
) {
  const { destination } = await resolveLink(db, linkId, true);
  let excludeEvent: { calendarId: string; eventId: string } | undefined;
  if (excludedBookingId) {
    const [booking] = await db
      .select()
      .from(schema.schedulingBookings)
      .where(eq(schema.schedulingBookings.id, excludedBookingId))
      .limit(1);
    if (
      !booking ||
      booking.schedulingLinkId !== linkId ||
      !booking.providerStatus
    )
      throw new Error("Scheduling booking binding could not be verified.");
    const snapshot = parseStoredDestination(booking.providerDestination);
    if (
      snapshot.calendarId !== destination.calendarId ||
      snapshot.ownerEmail.toLowerCase() !==
        destination.ownerEmail.toLowerCase() ||
      snapshot.orgId !== destination.orgId ||
      booking.ownerEmail.toLowerCase() !== snapshot.ownerEmail.toLowerCase()
    )
      throw new Error("Scheduling booking binding could not be verified.");
    excludeEvent = {
      calendarId: snapshot.calendarId,
      eventId: `b${createHash("sha256").update(booking.id).digest("hex")}`,
    };
  }
  return withStoredOwner(destination, async () => {
    await validateSchedulingGoogleCalendar(
      destination.calendarId,
      destination.ownerEmail,
      true,
    );
    return getSchedulingGoogleBusyIntervals({
      ownerEmail: destination.ownerEmail,
      calendarIds: includeConflicts ? destination.conflictCalendarIds : [],
      ...(excludeEvent ? { excludeEvent } : {}),
      from,
      to,
    });
  });
}

/** Only the stored pending booking and its destination can identify a provider event. */
export async function createSchedulingProviderEvent(
  db: Database,
  bookingId: string,
): Promise<string> {
  const [booking] = await db
    .select()
    .from(schema.schedulingBookings)
    .where(eq(schema.schedulingBookings.id, bookingId))
    .limit(1);
  if (!booking || booking.providerStatus !== "creating")
    throw new Error("Creating booking is unavailable.");
  const { link, destination } = await resolveLink(db, booking.schedulingLinkId);
  const snapshot = parseStoredDestination(booking.providerDestination);
  if (
    booking.ownerEmail.toLowerCase() !== link.ownerEmail.toLowerCase() ||
    snapshot.calendarId !== destination.calendarId ||
    snapshot.ownerEmail.toLowerCase() !==
      destination.ownerEmail.toLowerCase() ||
    snapshot.orgId !== destination.orgId
  ) {
    fail("Scheduling provider booking binding changed.", {
      errorCode: "scheduling_provider_conflict",
      statusCode: 409,
    });
  }
  const payload = z
    .object({
      title: z.string(),
      timeZone: z.string(),
      location: z.string(),
      description: z.string(),
      meetingUrl: z.string(),
    })
    .strict()
    .parse(booking.providerPayload);
  return withStoredOwner(snapshot, () =>
    createSchedulingGoogleEvent({
      ownerEmail: snapshot.ownerEmail,
      calendarId: snapshot.calendarId,
      bookingId: booking.id,
      title: payload.title,
      startAt: booking.startAt,
      endAt: booking.endAt,
      timeZone: payload.timeZone,
      location: payload.location,
      description: payload.description,
    }),
  );
}

async function resolveBoundBooking(
  db: Database,
  bookingId: string,
  status: "cancelling" | "rescheduling",
) {
  const [booking] = await db
    .select()
    .from(schema.schedulingBookings)
    .where(eq(schema.schedulingBookings.id, bookingId))
    .limit(1);
  if (!booking || booking.providerStatus !== status)
    throw new Error("Scheduling booking operation is unavailable.");
  const { link, destination } = await resolveLink(db, booking.schedulingLinkId);
  const snapshot = parseStoredDestination(booking.providerDestination);
  if (
    booking.ownerEmail.toLowerCase() !== link.ownerEmail.toLowerCase() ||
    snapshot.ownerEmail.toLowerCase() !==
      destination.ownerEmail.toLowerCase() ||
    snapshot.orgId !== destination.orgId ||
    snapshot.calendarId !== destination.calendarId
  ) {
    fail("Scheduling provider booking binding changed.", {
      errorCode: "scheduling_provider_conflict",
      statusCode: 409,
    });
  }
  return { booking, snapshot };
}

export async function cancelSchedulingProviderEvent(
  db: Database,
  bookingId: string,
): Promise<void> {
  const { snapshot } = await resolveBoundBooking(db, bookingId, "cancelling");
  return withStoredOwner(snapshot, () =>
    cancelSchedulingGoogleEvent({
      ownerEmail: snapshot.ownerEmail,
      calendarId: snapshot.calendarId,
      bookingId,
    }),
  );
}

export async function rescheduleSchedulingProviderEvent(
  db: Database,
  bookingId: string,
): Promise<void> {
  const { booking, snapshot } = await resolveBoundBooking(
    db,
    bookingId,
    "rescheduling",
  );
  if (!booking.providerTargetStartAt || !booking.providerTargetEndAt)
    throw new Error("Scheduling target is unavailable.");
  const payload = z
    .object({
      title: z.string(),
      timeZone: z.string(),
      location: z.string(),
      description: z.string(),
      meetingUrl: z.string(),
    })
    .strict()
    .parse(booking.providerPayload);
  return withStoredOwner(snapshot, () =>
    rescheduleSchedulingGoogleEvent({
      ownerEmail: snapshot.ownerEmail,
      calendarId: snapshot.calendarId,
      bookingId,
      startAt: booking.providerTargetStartAt!,
      endAt: booking.providerTargetEndAt!,
      timeZone: payload.timeZone,
    }),
  );
}
