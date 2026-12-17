import { createHash, randomBytes, randomUUID } from "node:crypto";

import { fail } from "@agent-native/core/action";
import { getConfiguredAppBasePath } from "@agent-native/core/server";
import { getRequestContext } from "@agent-native/core/server/request-context";
import { getUserProfile } from "@agent-native/core/user-profile/server";
import { isEmailDerivedName } from "@agent-native/core/user-profile/shared";
import {
  and,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm";

import {
  guestBookingChangeReasonSchema,
  guestBookingInputSchema,
  guestBookingPhoneSchema,
  publicBookingManagementTokenSchema,
  toPublicSchedulingLink,
  validateBookingQuestionAnswers,
  type GuestBookingInput,
  type PublicSchedulingLink,
  type SchedulingSlot,
} from "../shared/calendar-booking.js";
import {
  schedulingLinkPersistSchema,
  schedulingLinkRecordSchema,
  schedulingLinkUpdateSchema,
  type CalendarSchedulingLink,
  type SchedulingLinkInput,
  type SchedulingLinkPatch,
} from "../shared/calendar-scheduling.js";
import { schedulingLinkAcceptsBookings } from "../shared/scheduling-link-availability.js";
import { ensureCalendarStudioDatabase, getDb, schema } from "./db/index.js";
import { validateSchedulingGoogleCalendar } from "./google-calendar.js";
import {
  bookingMonthRange,
  listBookableSlots,
  PUBLIC_BOOKING_MONTH_SLOT_LIMIT,
  type BusyInterval,
} from "./scheduling-booking.js";
import { getBookingCalendarSync } from "./scheduling-calendar-sync.js";
import {
  createSchedulingProviderEvent,
  cancelSchedulingProviderEvent,
  rescheduleSchedulingProviderEvent,
  readSchedulingProviderBusy,
} from "./scheduling-provider-capability.js";
import {
  classifySchedulingProviderFailure,
  type SchedulingProviderFailure,
} from "./scheduling-provider-errors.js";
import {
  schedulingProviderMachine,
  transitionSchedulingProviderBooking,
} from "./scheduling-provider-state.js";

async function getReadyDb() {
  await ensureCalendarStudioDatabase();
  return getDb();
}

export type PublicSchedulingPage = {
  link: PublicSchedulingLink;
  hostName: string;
  slots: ReturnType<typeof listBookableSlots>;
};

export type PublicSchedulingMonthRequest = {
  month: string;
  timeZone: string;
};

export type PublicBookingManagementPage = {
  booking: {
    title: string;
    startAt: string;
    endAt: string;
    timeZone: string;
    canReschedule: boolean;
  };
  slots: SchedulingSlot[];
};

export class PublicSchedulingBookingError extends Error {
  constructor(
    readonly code:
      | "not_found"
      | "slot_unavailable"
      | "invalid_guest_details"
      | "calendar_unavailable"
      | "provider_pending"
      | "provider_authorization"
      | "provider_conflict",
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = "PublicSchedulingBookingError";
  }
}

export async function listSchedulingLinks(
  ownerEmail: string,
): Promise<CalendarSchedulingLink[]> {
  const db = await getReadyDb();
  const rows = await db
    .select()
    .from(schema.schedulingLinks)
    .where(
      and(
        eq(schema.schedulingLinks.ownerEmail, ownerEmail),
        isNull(schema.schedulingLinks.trashedAt),
      ),
    )
    .orderBy(desc(schema.schedulingLinks.updatedAt));
  return rows.filter(canReadPrivateSchedulingLink).map(parseSchedulingLinkRow);
}

export async function getSchedulingLink(
  ownerEmail: string,
  id: string,
): Promise<CalendarSchedulingLink | null> {
  const db = await getReadyDb();
  const [row] = await db
    .select()
    .from(schema.schedulingLinks)
    .where(
      and(
        eq(schema.schedulingLinks.ownerEmail, ownerEmail),
        eq(schema.schedulingLinks.id, id),
        isNull(schema.schedulingLinks.trashedAt),
      ),
    );
  return row && canReadPrivateSchedulingLink(row)
    ? parseSchedulingLinkRow(row)
    : null;
}

export async function createSchedulingLink(
  ownerEmail: string,
  input: SchedulingLinkInput,
): Promise<CalendarSchedulingLink> {
  const config = schedulingLinkPersistSchema.parse(input);
  const db = await getReadyDb();
  await ensureUniqueSlug(db, ownerEmail, config.slug);

  const now = new Date().toISOString();
  const providerDestination = config.providerDestination
    ? await authorizeProviderDestination(
        ownerEmail,
        config.providerDestination,
        now,
      )
    : null;
  const id = randomUUID();
  await db.insert(schema.schedulingLinks).values({
    id,
    ownerEmail,
    title: config.title,
    slug: config.slug,
    availabilityType: config.availabilityType,
    durationMinutes: config.durationMinutes,
    minimumNoticeMinutes:
      config.minimumNoticeMinutes === undefined
        ? 60
        : config.minimumNoticeMinutes,
    maximumWindowDays:
      config.maximumWindowDays === undefined
        ? config.availabilityType === "recurring"
          ? 30
          : null
        : config.maximumWindowDays,
    bookingWindowExpanded: config.bookingWindowExpanded ?? true,
    singleUse: config.singleUse ?? false,
    phoneCall: config.phoneCall ?? false,
    avoidConflicts: config.avoidConflicts ?? true,
    bookingQuestions: config.bookingQuestions ?? [],
    firstBookedAt: null,
    providerDestination,
    timeZone: config.timeZone,
    oneOffStartAt:
      config.availabilityType === "one_off" ? config.oneOffStartAt! : null,
    oneOffEndAt:
      config.availabilityType === "one_off" ? config.oneOffEndAt! : null,
    expiresAt: config.expiresAt ?? null,
    weeklyAvailability:
      config.availabilityType === "recurring"
        ? (config.weeklyAvailability ?? [])
        : [],
    description: config.description ?? "",
    location: config.location ?? "",
    meetingUrl: config.meetingUrl ?? "",
    isActive: config.isActive ?? true,
    createdAt: now,
    updatedAt: now,
  });

  const created = await getSchedulingLink(ownerEmail, id);
  if (!created) {
    fail("The scheduling link was not saved. Try again.", {
      errorCode: "scheduling_link_write_unverified",
      statusCode: 500,
    });
  }
  return created;
}

export async function updateSchedulingLink(
  ownerEmail: string,
  id: string,
  patch: SchedulingLinkPatch,
): Promise<CalendarSchedulingLink> {
  const db = await getReadyDb();
  const current = await getSchedulingLink(ownerEmail, id);
  if (!current) {
    fail("Scheduling link not found.", {
      errorCode: "scheduling_link_not_found",
      statusCode: 404,
    });
  }
  if (
    current.firstBookedAt &&
    patch.singleUse !== undefined &&
    patch.singleUse !== current.singleUse
  ) {
    fail("This setting cannot be changed after a booking has been made.", {
      errorCode: "scheduling_link_setting_locked",
      statusCode: 409,
    });
  }

  if (
    patch.providerDestination !== undefined &&
    patch.providerDestination?.calendarId !==
      current.providerDestination?.calendarId &&
    current.firstBookedAt
  ) {
    fail("This calendar cannot be changed for this scheduling link.", {
      errorCode: "scheduling_link_destination_locked",
      statusCode: 409,
    });
  }
  const merged = schedulingLinkUpdateSchema.safeParse({
    title: current.title,
    slug: current.slug,
    availabilityType: current.availabilityType,
    durationMinutes: current.durationMinutes,
    minimumNoticeMinutes: current.minimumNoticeMinutes,
    maximumWindowDays: current.maximumWindowDays,
    bookingWindowExpanded: current.bookingWindowExpanded,
    singleUse: current.singleUse,
    phoneCall: current.phoneCall,
    avoidConflicts: current.avoidConflicts,
    bookingQuestions: current.bookingQuestions,
    providerDestination: current.providerDestination,
    timeZone: current.timeZone,
    oneOffStartAt: current.oneOffStartAt,
    oneOffEndAt: current.oneOffEndAt,
    expiresAt: current.expiresAt,
    weeklyAvailability: current.weeklyAvailability,
    description: current.description,
    location: current.location,
    meetingUrl: current.meetingUrl,
    isActive: current.isActive,
    ...patch,
  });
  if (!merged.success) {
    fail(
      merged.error.issues[0]?.message ?? "The link settings are not valid.",
      {
        errorCode: "scheduling_link_invalid",
        statusCode: 400,
      },
    );
  }
  const config = merged.data;
  await ensureUniqueSlug(db, ownerEmail, config.slug, id);

  const updatedAt = new Date().toISOString();
  const providerDestination =
    patch.providerDestination === undefined
      ? undefined
      : patch.providerDestination === null
        ? null
        : await authorizeProviderDestination(
            ownerEmail,
            patch.providerDestination,
            updatedAt,
          );
  await db.transaction(async (transaction) => {
    await lockSchedulingLinks(transaction, ownerEmail);
    const [locked] = await transaction
      .select()
      .from(schema.schedulingLinks)
      .where(
        and(
          eq(schema.schedulingLinks.ownerEmail, ownerEmail),
          eq(schema.schedulingLinks.id, id),
        ),
      )
      .limit(1);
    if (!locked || locked.updatedAt !== current.updatedAt) {
      fail("This scheduling link changed. Refresh and retry.", {
        errorCode: "scheduling_link_write_conflict",
        statusCode: 409,
      });
    }
    if (patch.providerDestination !== undefined && locked.providerDestination) {
      const context = getRequestContext();
      if (
        context?.userEmail?.trim().toLowerCase() !==
          locked.providerDestination.ownerEmail ||
        (context.orgId?.trim() || null) !== locked.providerDestination.orgId
      ) {
        fail("This scheduling destination belongs to another workspace.", {
          errorCode: "scheduling_link_scope_mismatch",
          statusCode: 403,
        });
      }
    }
    if (
      providerDestination &&
      locked.providerDestination &&
      (providerDestination.orgId !== locked.providerDestination.orgId ||
        providerDestination.ownerEmail !==
          locked.providerDestination.ownerEmail)
    ) {
      fail("This scheduling destination belongs to another workspace.", {
        errorCode: "scheduling_link_scope_mismatch",
        statusCode: 403,
      });
    }
    if (
      patch.providerDestination !== undefined &&
      patch.providerDestination?.calendarId !==
        locked.providerDestination?.calendarId
    ) {
      const [booking] = await transaction
        .select({ id: schema.schedulingBookings.id })
        .from(schema.schedulingBookings)
        .where(
          and(
            eq(schema.schedulingBookings.schedulingLinkId, id),
            eq(schema.schedulingBookings.ownerEmail, ownerEmail),
          ),
        )
        .limit(1);
      if (locked.firstBookedAt || booking)
        fail("This calendar cannot be changed for this scheduling link.", {
          errorCode: "scheduling_link_destination_locked",
          statusCode: 409,
        });
    }
    await transaction
      .update(schema.schedulingLinks)
      .set({
        title: config.title,
        slug: config.slug,
        availabilityType: config.availabilityType,
        durationMinutes: config.durationMinutes,
        minimumNoticeMinutes: config.minimumNoticeMinutes ?? null,
        maximumWindowDays: config.maximumWindowDays ?? null,
        bookingWindowExpanded: config.bookingWindowExpanded ?? true,
        singleUse: config.singleUse ?? false,
        phoneCall: config.phoneCall ?? false,
        avoidConflicts: config.avoidConflicts ?? true,
        bookingQuestions: config.bookingQuestions ?? [],
        ...(providerDestination !== undefined ? { providerDestination } : {}),
        timeZone: config.timeZone,
        oneOffStartAt:
          config.availabilityType === "one_off" ? config.oneOffStartAt! : null,
        oneOffEndAt:
          config.availabilityType === "one_off" ? config.oneOffEndAt! : null,
        expiresAt: config.expiresAt ?? null,
        weeklyAvailability:
          config.availabilityType === "recurring"
            ? (config.weeklyAvailability ?? [])
            : [],
        description: config.description ?? "",
        location: config.location ?? "",
        meetingUrl: config.meetingUrl ?? "",
        isActive: config.isActive ?? true,
        updatedAt,
      })
      .where(
        and(
          eq(schema.schedulingLinks.ownerEmail, ownerEmail),
          eq(schema.schedulingLinks.id, id),
        ),
      );
  });

  const updated = await getSchedulingLink(ownerEmail, id);
  if (!updated) {
    fail("The scheduling link could not be verified after saving.", {
      errorCode: "scheduling_link_write_unverified",
      statusCode: 500,
    });
  }
  return updated;
}

export async function deleteSchedulingLink(
  ownerEmail: string,
  id: string,
): Promise<{ deleted: true; id: string }> {
  const db = await getReadyDb();
  const deletedRows = await db.transaction(async (transaction) => {
    await lockSchedulingLinks(transaction, ownerEmail);
    const [link] = await transaction
      .select()
      .from(schema.schedulingLinks)
      .where(
        and(
          eq(schema.schedulingLinks.ownerEmail, ownerEmail),
          eq(schema.schedulingLinks.id, id),
        ),
      )
      .limit(1);
    if (link?.providerDestination && !canReadPrivateSchedulingLink(link))
      fail("Scheduling link not found.", {
        errorCode: "scheduling_link_not_found",
        statusCode: 404,
      });
    if (link) {
      const [booking] = await transaction
        .select({ id: schema.schedulingBookings.id })
        .from(schema.schedulingBookings)
        .where(
          and(
            eq(schema.schedulingBookings.schedulingLinkId, id),
            eq(schema.schedulingBookings.ownerEmail, ownerEmail),
          ),
        )
        .limit(1);
      if (booking)
        fail("Cancel this link's bookings before deleting it.", {
          errorCode: "scheduling_link_has_bookings",
          statusCode: 409,
        });
    }
    if (link?.providerDestination) {
      return transaction
        .update(schema.schedulingLinks)
        .set({
          isActive: false,
          trashedAt: new Date().toISOString(),
          trashedOriginalSlug: link.slug,
          slug: `trashed-${link.id}`,
        })
        .where(
          and(
            eq(schema.schedulingLinks.ownerEmail, ownerEmail),
            eq(schema.schedulingLinks.id, id),
            isNull(schema.schedulingLinks.trashedAt),
          ),
        )
        .returning({ id: schema.schedulingLinks.id });
    }
    return transaction
      .delete(schema.schedulingLinks)
      .where(
        and(
          eq(schema.schedulingLinks.ownerEmail, ownerEmail),
          eq(schema.schedulingLinks.id, id),
        ),
      )
      .returning({ id: schema.schedulingLinks.id });
  });
  if (!deletedRows.length) {
    fail("Scheduling link not found.", {
      errorCode: "scheduling_link_not_found",
      statusCode: 404,
    });
  }
  return { deleted: true, id };
}

export async function getPublicSchedulingPage(
  id: string,
  slug: string,
  now = new Date(),
): Promise<PublicSchedulingPage | null> {
  return loadPublicSchedulingPage(id, slug, now);
}

export async function isPublicSchedulingLinkExpired(
  id: string,
  slug: string,
  now = new Date(),
): Promise<boolean> {
  const db = await getReadyDb();
  const [row] = await db
    .select({ expiresAt: schema.schedulingLinks.expiresAt })
    .from(schema.schedulingLinks)
    .where(
      and(
        eq(schema.schedulingLinks.id, id),
        eq(schema.schedulingLinks.slug, slug),
        eq(schema.schedulingLinks.isActive, true),
        isNull(schema.schedulingLinks.trashedAt),
      ),
    )
    .limit(1);
  return (
    !!row?.expiresAt &&
    Number.isFinite(Date.parse(row.expiresAt)) &&
    Date.parse(row.expiresAt) <= now.getTime()
  );
}

export async function getPublicSchedulingMonthPage(
  id: string,
  slug: string,
  request: PublicSchedulingMonthRequest,
  now = new Date(),
): Promise<PublicSchedulingPage | null> {
  const range = bookingMonthRange(request.month, request.timeZone);
  if (!range) throw new RangeError("Invalid public scheduling month request.");
  return loadPublicSchedulingPage(id, slug, now, {
    range,
    slotLimit: PUBLIC_BOOKING_MONTH_SLOT_LIMIT,
  });
}

async function loadPublicSchedulingPage(
  id: string,
  slug: string,
  now: Date,
  availability?: { range: BusyInterval; slotLimit: number },
): Promise<PublicSchedulingPage | null> {
  const db = await getReadyDb();
  const link = await findActivePublicLink(db, id, slug, now);
  if (!link) return null;
  if (!schedulingLinkAcceptsBookings(link, now.getTime())) return null;
  const publicLink = toPublicSchedulingLink(link);
  const profile = await getUserProfile(link.ownerEmail);
  const hostName = isEmailDerivedName(profile.name, link.ownerEmail)
    ? ""
    : profile.name;
  return {
    link: publicLink,
    hostName,
    slots: await getAvailableSlots(db, link, now, undefined, availability),
  };
}

export async function createPublicSchedulingBooking(
  id: string,
  slug: string,
  input: GuestBookingInput,
  now = new Date(),
): Promise<{
  title: string;
  startAt: string;
  endAt: string;
  timeZone: string;
  managementToken: string;
  meetingUrl: string;
}> {
  const guest = guestBookingInputSchema.parse(input);
  const db = await getReadyDb();
  const requestedStartAt = new Date(guest.startAt).toISOString();
  if (guest.bookingToken) {
    const existing = await findBookingByTokenHash(
      db,
      hashManagementToken(guest.bookingToken),
    );
    if (existing) {
      if (existing.booking.providerStatus) {
        return await createProviderPublicBooking(db, id, slug, guest, now);
      }
      if (
        existing.booking.schedulingLinkId !== id ||
        existing.link.slug !== slug ||
        existing.booking.providerInputHash !==
          providerInputHash(id, slug, guest)
      ) {
        throw new PublicSchedulingBookingError(
          "invalid_guest_details",
          "Enter valid booking details.",
          400,
        );
      }
      return {
        title: existing.link.title,
        startAt: existing.booking.startAt,
        endAt: existing.booking.endAt,
        timeZone: existing.link.timeZone,
        meetingUrl: existing.link.meetingUrl,
        managementToken: guest.bookingToken,
      };
    }
  }
  if (guest.bookingToken) {
    const [receipt] = await db
      .select({ tokenHash: schema.schedulingCancellationReceipts.tokenHash })
      .from(schema.schedulingCancellationReceipts)
      .where(
        eq(
          schema.schedulingCancellationReceipts.tokenHash,
          hashManagementToken(guest.bookingToken),
        ),
      )
      .limit(1);
    if (receipt)
      throw new PublicSchedulingBookingError(
        "invalid_guest_details",
        "Enter valid booking details.",
        400,
      );
  }
  const [providerLink] = await db
    .select({ providerDestination: schema.schedulingLinks.providerDestination })
    .from(schema.schedulingLinks)
    .where(
      and(
        eq(schema.schedulingLinks.id, id),
        eq(schema.schedulingLinks.slug, slug),
      ),
    )
    .limit(1);
  if (providerLink?.providerDestination) {
    try {
      return await createProviderPublicBooking(db, id, slug, guest, now);
    } catch (error) {
      if (error instanceof PublicSchedulingBookingError) throw error;
      const failure = classifySchedulingProviderFailure(error);
      if (failure) throw providerBlockedError(failure);
      throw error;
    }
  }
  const candidate = await findActivePublicLink(db, id, slug, now);
  if (!candidate) {
    throw new PublicSchedulingBookingError(
      "not_found",
      "This booking page is no longer available.",
      404,
    );
  }
  const sync = getBookingCalendarSync();
  let providerEventRef: string | null = null;
  try {
    return await db.transaction(async (transaction) => {
      await lockSchedulingLinks(transaction, candidate.ownerEmail);
      const link = await findActivePublicLink(transaction, id, slug, now);
      if (!link) {
        throw new PublicSchedulingBookingError(
          "not_found",
          "This booking page is no longer available.",
          404,
        );
      }
      if (link.providerDestination) {
        throw new PublicSchedulingBookingError(
          "provider_pending",
          "This booking is being processed. Try again.",
          503,
        );
      }
      if (guest.bookingToken) {
        const existing = await findBookingByTokenHash(
          transaction,
          hashManagementToken(guest.bookingToken),
        );
        if (existing) {
          if (
            existing.booking.schedulingLinkId !== id ||
            existing.booking.ownerEmail !== link.ownerEmail ||
            existing.booking.providerStatus ||
            existing.booking.providerInputHash !==
              providerInputHash(id, slug, guest)
          ) {
            throw new PublicSchedulingBookingError(
              "invalid_guest_details",
              "Enter valid booking details.",
              400,
            );
          }
          return {
            title: existing.link.title,
            startAt: existing.booking.startAt,
            endAt: existing.booking.endAt,
            timeZone: existing.link.timeZone,
            meetingUrl: existing.link.meetingUrl,
            managementToken: guest.bookingToken,
          };
        }
        const [receipt] = await transaction
          .select({
            tokenHash: schema.schedulingCancellationReceipts.tokenHash,
          })
          .from(schema.schedulingCancellationReceipts)
          .where(
            eq(
              schema.schedulingCancellationReceipts.tokenHash,
              hashManagementToken(guest.bookingToken),
            ),
          )
          .limit(1);
        if (receipt)
          throw new PublicSchedulingBookingError(
            "invalid_guest_details",
            "Enter valid booking details.",
            400,
          );
      }
      if (link.singleUse && link.firstBookedAt) {
        throw unavailableBookingPageError();
      }
      let guestPhone: string | null = null;
      if (link.phoneCall) {
        const parsedPhone = guestBookingPhoneSchema.safeParse(guest.guestPhone);
        if (!parsedPhone.success) {
          throw new PublicSchedulingBookingError(
            "invalid_guest_details",
            "Enter valid booking details.",
            400,
          );
        }
        guestPhone = parsedPhone.data;
      }
      const bookingQuestionAnswers = validateBookingQuestionAnswers(
        link.bookingQuestions,
        guest.bookingQuestionAnswers ?? {},
      );
      if (!bookingQuestionAnswers) {
        throw new PublicSchedulingBookingError(
          "invalid_guest_details",
          "Enter valid booking details.",
          400,
        );
      }
      const slots = await getAvailableSlots(
        transaction,
        link,
        now,
        undefined,
        undefined,
        { strictCalendar: true },
      );
      const selected = slots.find((slot) => slot.startAt === requestedStartAt);
      if (!selected) {
        throw new PublicSchedulingBookingError(
          "slot_unavailable",
          "That time is no longer available. Choose another time.",
          409,
        );
      }

      const timestamp = new Date().toISOString();
      const managementToken = guest.bookingToken ?? createManagementToken();
      // A host with a Google calendar gets the booking there; the local calendar
      // row below is only for hosts who have none.
      try {
        providerEventRef = await sync.create(link.ownerEmail, {
          title: link.title,
          startAt: selected.startAt,
          endAt: selected.endAt,
          timeZone: link.timeZone,
          location: link.location,
          description: providerEventDescription(link.title, link.meetingUrl),
          guestName: guest.guestName,
          guestEmail: guest.guestEmail.toLowerCase(),
        });
      } catch (error) {
        console.error(
          "Scheduling could not create the host calendar event",
          error,
        );
        throw new PublicSchedulingBookingError(
          "calendar_unavailable",
          "This meeting could not be added to the host's calendar. Try again.",
          503,
        );
      }
      const eventId = randomUUID();
      const bookingId = randomUUID();
      if (!providerEventRef) {
        const calendar = await getOrCreateBookingCalendar(
          transaction,
          link.ownerEmail,
          timestamp,
        );
        await transaction.insert(schema.calendarEvents).values({
          id: eventId,
          calendarId: calendar.id,
          title: link.title,
          startAt: selected.startAt,
          endAt: selected.endAt,
          allDay: false,
          location: link.location,
          description: guest.bookingToken
            ? bookingEventDescription(link.meetingUrl)
            : managementLinkDescription(managementToken, link.meetingUrl),
          ownerEmail: link.ownerEmail,
          createdAt: timestamp,
          updatedAt: timestamp,
        });
      }
      await transaction.insert(schema.schedulingBookings).values({
        id: bookingId,
        schedulingLinkId: link.id,
        calendarEventId: eventId,
        providerEventRef,
        guestName: guest.guestName,
        guestEmail: guest.guestEmail.toLowerCase(),
        guestPhone,
        bookingQuestionAnswers,
        managementTokenHash: hashManagementToken(managementToken),
        providerInputHash: guest.bookingToken
          ? providerInputHash(id, slug, guest)
          : null,
        startAt: selected.startAt,
        endAt: selected.endAt,
        ownerEmail: link.ownerEmail,
        createdAt: timestamp,
      });
      const [trackedLink] = await transaction
        .update(schema.schedulingLinks)
        .set({ firstBookedAt: link.firstBookedAt ?? timestamp })
        .where(
          and(
            eq(schema.schedulingLinks.id, link.id),
            eq(schema.schedulingLinks.ownerEmail, link.ownerEmail),
          ),
        )
        .returning({ id: schema.schedulingLinks.id });
      if (!trackedLink) {
        fail("The scheduling link could not be verified after booking.", {
          errorCode: "scheduling_link_write_unverified",
          statusCode: 500,
        });
      }

      const [booking] = await transaction
        .select({
          title: schema.schedulingLinks.title,
          startAt: schema.schedulingBookings.startAt,
          endAt: schema.schedulingBookings.endAt,
          timeZone: schema.schedulingLinks.timeZone,
          meetingUrl: schema.schedulingLinks.meetingUrl,
        })
        .from(schema.schedulingBookings)
        .innerJoin(
          schema.schedulingLinks,
          and(
            eq(
              schema.schedulingBookings.schedulingLinkId,
              schema.schedulingLinks.id,
            ),
            eq(
              schema.schedulingBookings.ownerEmail,
              schema.schedulingLinks.ownerEmail,
            ),
          ),
        )
        .where(eq(schema.schedulingBookings.id, bookingId))
        .limit(1);
      if (!booking) {
        fail("The booking could not be verified after saving.", {
          errorCode: "scheduling_booking_write_unverified",
          statusCode: 500,
        });
      }
      return { ...booking, managementToken };
    });
  } catch (error) {
    // The transaction rolled back, so the host must not keep an event for it.
    if (providerEventRef) {
      await sync
        .remove(candidate.ownerEmail, providerEventRef)
        .catch((removeError) =>
          console.error(
            "Scheduling could not undo the host event",
            removeError,
          ),
        );
    }
    throw error;
  }
}

export async function getPublicBookingManagement(
  token: string,
  now = new Date(),
): Promise<PublicBookingManagementPage | null> {
  const parsedToken = publicBookingManagementTokenSchema.safeParse(token);
  if (!parsedToken.success) return null;
  const db = await getReadyDb();
  const found = await findBookingByTokenHash(
    db,
    hashManagementToken(parsedToken.data),
  );
  if (!found || Date.parse(found.booking.startAt) <= now.getTime()) {
    return null;
  }

  const canReschedule =
    found.link.isActive &&
    !found.link.singleUse &&
    (!found.link.expiresAt || Date.parse(found.link.expiresAt) > now.getTime());
  const slots = canReschedule
    ? (
        await getAvailableSlots(
          db,
          found.booking.providerStatus
            ? found.link
            : { ...found.link, providerDestination: null },
          now,
          {
            bookingId: found.booking.id,
            eventId: found.booking.calendarEventId,
            legacyProviderRef: found.booking.providerEventRef,
          },
        )
      ).filter((slot) => slot.startAt !== found.booking.startAt)
    : [];

  return {
    booking: {
      title: found.link.title,
      startAt: found.booking.startAt,
      endAt: found.booking.endAt,
      timeZone: found.link.timeZone,
      canReschedule,
    },
    slots,
  };
}

export async function cancelPublicSchedulingBooking(
  token: string,
  options: { reason?: string | undefined; now?: Date } = {},
): Promise<{ cancelled: true }> {
  const reason =
    guestBookingChangeReasonSchema.parse(options.reason) || undefined;
  const now = options.now ?? new Date();
  const parsedToken = publicBookingManagementTokenSchema.parse(token);
  const tokenHash = hashManagementToken(parsedToken);
  const db = await getReadyDb();
  const candidate = await findBookingByTokenHash(db, tokenHash);
  if (!candidate) {
    const [receipt] = await db
      .select()
      .from(schema.schedulingCancellationReceipts)
      .where(eq(schema.schedulingCancellationReceipts.tokenHash, tokenHash))
      .limit(1);
    if (receipt?.outcome === "cancelled") return { cancelled: true };
    throw unavailableBookingError();
  }
  if (candidate.booking.providerStatus) {
    return cancelProviderBooking(
      db,
      candidate.booking.id,
      tokenHash,
      reason,
      now,
    );
  }
  if (Date.parse(candidate.booking.startAt) <= now.getTime())
    throw unavailableBookingError();

  return db.transaction(async (transaction) => {
    await lockSchedulingLinks(transaction, candidate.booking.ownerEmail);
    const found = await findBookingByTokenHash(transaction, tokenHash);
    if (!found || Date.parse(found.booking.startAt) <= now.getTime()) {
      throw unavailableBookingError();
    }

    await recordSchedulingBookingChange(transaction, {
      bookingId: found.booking.id,
      createdAt: now.toISOString(),
      linkId: found.link.id,
      ownerEmail: found.booking.ownerEmail,
      reason,
      type: "cancel",
    });

    if (found.booking.providerEventRef) {
      // Removing the host's Google event first: if the rows then fail to
      // delete, a retry finds the event already gone and finishes the cancel.
      try {
        await getBookingCalendarSync().remove(
          found.booking.ownerEmail,
          found.booking.providerEventRef,
        );
      } catch (error) {
        console.error("Scheduling could not remove the host event", error);
        throw new PublicSchedulingBookingError(
          "calendar_unavailable",
          "This booking could not be removed from the host's calendar. Try again.",
          503,
        );
      }
    } else {
      const deletedEvent = await transaction
        .delete(schema.calendarEvents)
        .where(
          and(
            eq(schema.calendarEvents.id, found.booking.calendarEventId),
            eq(schema.calendarEvents.ownerEmail, found.booking.ownerEmail),
          ),
        )
        .returning({ id: schema.calendarEvents.id });
      if (!deletedEvent.length) {
        fail("The booking event could not be verified after cancellation.", {
          errorCode: "scheduling_booking_event_delete_unverified",
          statusCode: 500,
        });
      }
    }
    const deleted = await transaction
      .delete(schema.schedulingBookings)
      .where(
        and(
          eq(schema.schedulingBookings.id, found.booking.id),
          eq(schema.schedulingBookings.ownerEmail, found.booking.ownerEmail),
          eq(schema.schedulingBookings.managementTokenHash, tokenHash),
        ),
      )
      .returning({ id: schema.schedulingBookings.id });
    if (!deleted.length) throw unavailableBookingError();
    await transaction
      .insert(schema.schedulingCancellationReceipts)
      .values({
        tokenHash,
        ownerEmail: found.booking.ownerEmail,
        linkId: found.link.id,
        cancelledAt: now.toISOString(),
      })
      .onConflictDoNothing();
    return { cancelled: true };
  });
}

export async function reschedulePublicSchedulingBooking(
  token: string,
  startAt: string,
  options: { reason?: string | undefined; now?: Date } = {},
): Promise<{
  title: string;
  startAt: string;
  endAt: string;
  timeZone: string;
  managementToken: string;
}> {
  const reason =
    guestBookingChangeReasonSchema.parse(options.reason) || undefined;
  const now = options.now ?? new Date();
  const parsedToken = publicBookingManagementTokenSchema.parse(token);
  const tokenHash = hashManagementToken(parsedToken);
  const requestedStartAt = new Date(startAt).toISOString();
  const db = await getReadyDb();
  const candidate = await findBookingByTokenHash(db, tokenHash);
  if (!candidate) throw unavailableBookingError();
  if (candidate.booking.providerStatus) {
    try {
      return await rescheduleProviderBooking(
        db,
        tokenHash,
        requestedStartAt,
        reason,
        now,
        parsedToken,
      );
    } catch (error) {
      if (error instanceof PublicSchedulingBookingError) throw error;
      const failure = classifySchedulingProviderFailure(error);
      if (failure) throw providerBlockedError(failure);
      throw error;
    }
  }
  if (Date.parse(candidate.booking.startAt) <= now.getTime())
    throw unavailableBookingError();

  const sync = getBookingCalendarSync();
  const moved: {
    event: {
      ownerEmail: string;
      ref: string;
      from: { startAt: string; endAt: string; timeZone: string };
    } | null;
  } = { event: null };
  try {
    return await db.transaction(async (transaction) => {
      await lockSchedulingLinks(transaction, candidate.booking.ownerEmail);
      const found = await findBookingByTokenHash(transaction, tokenHash);
      if (
        !found ||
        Date.parse(found.booking.startAt) <= now.getTime() ||
        !found.link.isActive ||
        found.link.singleUse ||
        (found.link.expiresAt &&
          Date.parse(found.link.expiresAt) <= now.getTime())
      ) {
        throw unavailableBookingError();
      }

      const slots = await getAvailableSlots(
        transaction,
        { ...found.link, providerDestination: null },
        now,
        {
          bookingId: found.booking.id,
          eventId: found.booking.calendarEventId,
          legacyProviderRef: found.booking.providerEventRef,
        },
        undefined,
        { strictCalendar: true },
      );
      const selected = slots.find(
        (slot) =>
          slot.startAt === requestedStartAt &&
          slot.startAt !== found.booking.startAt,
      );
      if (!selected) {
        throw new PublicSchedulingBookingError(
          "slot_unavailable",
          "That time is no longer available. Choose another time.",
          409,
        );
      }

      const managementToken = createManagementToken();
      const timestamp = new Date().toISOString();
      if (found.booking.providerEventRef) {
        try {
          await sync.move(
            found.booking.ownerEmail,
            found.booking.providerEventRef,
            {
              startAt: selected.startAt,
              endAt: selected.endAt,
              timeZone: found.link.timeZone,
            },
          );
        } catch (error) {
          console.error("Scheduling could not move the host event", error);
          throw new PublicSchedulingBookingError(
            "calendar_unavailable",
            "This booking could not be moved on the host's calendar. Try again.",
            503,
          );
        }
        moved.event = {
          ownerEmail: found.booking.ownerEmail,
          ref: found.booking.providerEventRef,
          from: {
            startAt: found.booking.startAt,
            endAt: found.booking.endAt,
            timeZone: found.link.timeZone,
          },
        };
      } else {
        const updatedEvent = await transaction
          .update(schema.calendarEvents)
          .set({
            startAt: selected.startAt,
            endAt: selected.endAt,
            description: found.booking.providerInputHash
              ? bookingEventDescription(found.link.meetingUrl)
              : managementLinkDescription(
                  managementToken,
                  found.link.meetingUrl,
                ),
            updatedAt: timestamp,
          })
          .where(
            and(
              eq(schema.calendarEvents.id, found.booking.calendarEventId),
              eq(schema.calendarEvents.ownerEmail, found.booking.ownerEmail),
            ),
          )
          .returning({ id: schema.calendarEvents.id });
        if (!updatedEvent.length) {
          fail("The booking event could not be verified after saving.", {
            errorCode: "scheduling_booking_event_write_unverified",
            statusCode: 500,
          });
        }
      }

      const updatedBooking = await transaction
        .update(schema.schedulingBookings)
        .set({
          startAt: selected.startAt,
          endAt: selected.endAt,
          managementTokenHash: hashManagementToken(managementToken),
        })
        .where(
          and(
            eq(schema.schedulingBookings.id, found.booking.id),
            eq(schema.schedulingBookings.ownerEmail, found.booking.ownerEmail),
            eq(schema.schedulingBookings.managementTokenHash, tokenHash),
          ),
        )
        .returning({ id: schema.schedulingBookings.id });
      if (!updatedBooking.length) {
        fail("The booking could not be verified after saving.", {
          errorCode: "scheduling_booking_write_unverified",
          statusCode: 500,
        });
      }

      if (found.booking.providerInputHash) {
        await transaction
          .insert(schema.schedulingCancellationReceipts)
          .values({
            tokenHash,
            ownerEmail: found.booking.ownerEmail,
            linkId: found.link.id,
            cancelledAt: timestamp,
            outcome: "rescheduled",
            providerInputHash: found.booking.providerInputHash,
          })
          .onConflictDoNothing();
      }

      await recordSchedulingBookingChange(transaction, {
        bookingId: found.booking.id,
        createdAt: timestamp,
        linkId: found.link.id,
        ownerEmail: found.booking.ownerEmail,
        reason,
        type: "reschedule",
      });

      return {
        title: found.link.title,
        startAt: selected.startAt,
        endAt: selected.endAt,
        timeZone: found.link.timeZone,
        managementToken,
      };
    });
  } catch (error) {
    // The rows rolled back, so put the host's Google event back where it was.
    if (moved.event) {
      const undo = moved.event;
      await sync
        .move(undo.ownerEmail, undo.ref, undo.from)
        .catch((moveError) =>
          console.error("Scheduling could not undo the host move", moveError),
        );
    }
    throw error;
  }
}

async function findActivePublicLink(
  db: ReturnType<typeof getDb>,
  id: string,
  slug: string,
  now: Date,
) {
  const [row] = await db
    .select()
    .from(schema.schedulingLinks)
    .where(
      and(
        eq(schema.schedulingLinks.id, id),
        eq(schema.schedulingLinks.slug, slug),
        eq(schema.schedulingLinks.isActive, true),
        isNull(schema.schedulingLinks.trashedAt),
      ),
    )
    .limit(1);
  if (!row) return null;
  const link = parseSchedulingLinkRow(row);
  return link.expiresAt && Date.parse(link.expiresAt) <= now.getTime()
    ? null
    : link;
}

async function getAvailableSlots(
  db: ReturnType<typeof getDb>,
  link: CalendarSchedulingLink,
  now: Date,
  exclude?: {
    bookingId: string;
    eventId: string;
    legacyProviderRef?: string | null;
  },
  availability?: { range: BusyInterval; slotLimit: number },
  options: { strictCalendar?: boolean } = {},
) {
  const publicLink = toPublicSchedulingLink(link);
  const slotOptions = availability
    ? { range: availability.range, slotLimit: availability.slotLimit }
    : {};
  const candidates = listBookableSlots({
    link: publicLink,
    now,
    busyIntervals: [],
    ...slotOptions,
  });
  if (!candidates.length) return [];

  const from = candidates[0]!.startAt;
  const to = candidates[candidates.length - 1]!.endAt;
  const overlapFilter = and(
    eq(schema.calendarEvents.ownerEmail, link.ownerEmail),
    lt(schema.calendarEvents.startAt, to),
    gt(schema.calendarEvents.endAt, from),
  );
  // "Avoid conflicts" is on by default, so a link's bookable slots skip the
  // owner's existing events. Turning it off still blocks slots already booked
  // through the link, so the same link is never double-booked.
  const events =
    link.avoidConflicts !== false
      ? await db
          .select({
            startAt: schema.calendarEvents.startAt,
            endAt: schema.calendarEvents.endAt,
          })
          .from(schema.calendarEvents)
          .where(
            and(
              overlapFilter,
              ...(exclude
                ? [ne(schema.calendarEvents.id, exclude.eventId)]
                : []),
            ),
          )
      : [];
  const bookings = await db
    .select({
      startAt: schema.schedulingBookings.startAt,
      endAt: schema.schedulingBookings.endAt,
      targetStartAt: schema.schedulingBookings.providerTargetStartAt,
      targetEndAt: schema.schedulingBookings.providerTargetEndAt,
    })
    .from(schema.schedulingBookings)
    .where(
      and(
        eq(schema.schedulingBookings.ownerEmail, link.ownerEmail),
        or(
          and(
            lt(schema.schedulingBookings.startAt, to),
            gt(schema.schedulingBookings.endAt, from),
          ),
          and(
            lt(schema.schedulingBookings.providerTargetStartAt, to),
            gt(schema.schedulingBookings.providerTargetEndAt, from),
          ),
        ),
        ...(exclude
          ? [ne(schema.schedulingBookings.id, exclude.bookingId)]
          : []),
      ),
    );
  const targets = bookings.flatMap((booking) =>
    booking.targetStartAt && booking.targetEndAt
      ? [{ startAt: booking.targetStartAt, endAt: booking.targetEndAt }]
      : [],
  );
  const providerBusy = link.providerDestination
    ? await readSchedulingProviderBusy(
        db,
        link.id,
        from,
        to,
        link.avoidConflicts !== false,
        exclude?.bookingId,
      )
    : link.avoidConflicts !== false
      ? await hostCalendarBusy(link.ownerEmail, from, to, {
          ...options,
          ...(exclude?.legacyProviderRef
            ? { excludedEventRef: exclude.legacyProviderRef }
            : {}),
        })
      : [];
  const busyIntervals: BusyInterval[] = [
    ...events,
    ...bookings,
    ...targets,
    ...providerBusy,
  ];
  return listBookableSlots({
    link: publicLink,
    now,
    busyIntervals,
    ...slotOptions,
  });
}

async function hostCalendarBusy(
  ownerEmail: string,
  from: string,
  to: string,
  options: { strictCalendar?: boolean; excludedEventRef?: string },
): Promise<BusyInterval[]> {
  try {
    return await getBookingCalendarSync().busy(
      ownerEmail,
      { startAt: from, endAt: to },
      {
        fresh: options.strictCalendar === true,
        ...(options.excludedEventRef
          ? { excludedEventRef: options.excludedEventRef }
          : {}),
      },
    );
  } catch (error) {
    if (options.strictCalendar) {
      console.error("Scheduling could not read the host calendar", error);
      throw new PublicSchedulingBookingError(
        "calendar_unavailable",
        "This time could not be checked against the host's calendar. Try again.",
        503,
      );
    }
    console.warn("Scheduling page could not read the host calendar", error);
    return [];
  }
}

async function findBookingByTokenHash(
  db: ReturnType<typeof getDb>,
  tokenHash: string,
) {
  const [row] = await db
    .select({
      booking: schema.schedulingBookings,
      link: schema.schedulingLinks,
    })
    .from(schema.schedulingBookings)
    .innerJoin(
      schema.schedulingLinks,
      and(
        eq(
          schema.schedulingBookings.schedulingLinkId,
          schema.schedulingLinks.id,
        ),
        eq(
          schema.schedulingBookings.ownerEmail,
          schema.schedulingLinks.ownerEmail,
        ),
      ),
    )
    .where(eq(schema.schedulingBookings.managementTokenHash, tokenHash))
    .limit(1);
  return row
    ? {
        booking: row.booking,
        link: parseSchedulingLinkRow(row.link),
      }
    : null;
}

async function lockSchedulingLinks(
  db: ReturnType<typeof getDb>,
  ownerEmail: string,
) {
  await db
    .select({ id: schema.schedulingLinks.id })
    .from(schema.schedulingLinks)
    .where(eq(schema.schedulingLinks.ownerEmail, ownerEmail))
    .orderBy(schema.schedulingLinks.id)
    .for("update");
}

async function recordSchedulingBookingChange(
  db: ReturnType<typeof getDb>,
  change: {
    bookingId: string;
    createdAt: string;
    linkId: string;
    ownerEmail: string;
    reason?: string | undefined;
    type: "cancel" | "reschedule";
  },
) {
  if (!change.reason) return;
  const [record] = await db
    .insert(schema.schedulingBookingChanges)
    .values({
      id: randomUUID(),
      schedulingLinkId: change.linkId,
      bookingId: change.bookingId,
      action: change.type,
      reason: change.reason,
      ownerEmail: change.ownerEmail,
      createdAt: change.createdAt,
    })
    .returning({ id: schema.schedulingBookingChanges.id });
  if (!record) {
    fail("The booking reason could not be verified after saving.", {
      errorCode: "scheduling_booking_reason_write_unverified",
      statusCode: 500,
    });
  }
}

function createManagementToken(): string {
  return randomBytes(32).toString("base64url");
}

function hashManagementToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function bookingEventDescription(meetingUrl: string): string {
  return meetingUrl ? `Meeting link: ${meetingUrl}` : "";
}

function managementLinkDescription(token: string, meetingUrl: string): string {
  const lines = [
    `Manage this booking: ${getConfiguredAppBasePath()}/booking/manage/${token}`,
  ];
  if (meetingUrl) lines.push(`Meeting link: ${meetingUrl}`);
  return lines.join("\n");
}

function providerEventDescription(title: string, meetingUrl: string): string {
  const lines = [`Booked through the scheduling link "${title}".`];
  if (meetingUrl) lines.push(`Meeting link: ${meetingUrl}`);
  return lines.join("\n");
}

function unavailableBookingError(): PublicSchedulingBookingError {
  return new PublicSchedulingBookingError(
    "not_found",
    "This booking is no longer available to change.",
    404,
  );
}

function unavailableBookingPageError(): PublicSchedulingBookingError {
  return new PublicSchedulingBookingError(
    "not_found",
    "This booking page is no longer available.",
    404,
  );
}

async function getOrCreateBookingCalendar(
  db: ReturnType<typeof getDb>,
  ownerEmail: string,
  timestamp: string,
) {
  const name = "Scheduled meetings";
  const [existing] = await db
    .select()
    .from(schema.calendars)
    .where(
      and(
        eq(schema.calendars.ownerEmail, ownerEmail),
        eq(schema.calendars.name, name),
      ),
    )
    .limit(1);
  if (existing) return existing;

  const [calendar] = await db
    .insert(schema.calendars)
    .values({
      id: randomUUID(),
      name,
      color: "blue",
      visible: true,
      ownerEmail,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    .returning();
  if (!calendar) {
    fail("A calendar for scheduled meetings could not be created.", {
      errorCode: "scheduling_booking_calendar_unavailable",
      statusCode: 500,
    });
  }
  return calendar;
}

async function ensureUniqueSlug(
  db: ReturnType<typeof getDb>,
  ownerEmail: string,
  slug: string,
  excludingId?: string,
): Promise<void> {
  const duplicate = await db
    .select({ id: schema.schedulingLinks.id })
    .from(schema.schedulingLinks)
    .where(
      and(
        eq(schema.schedulingLinks.ownerEmail, ownerEmail),
        eq(schema.schedulingLinks.slug, slug),
        ...(excludingId ? [ne(schema.schedulingLinks.id, excludingId)] : []),
      ),
    );
  if (duplicate.length) {
    fail("The shared availability alias is already taken.", {
      errorCode: "scheduling_link_slug_taken",
      statusCode: 409,
    });
  }
}

async function authorizeProviderDestination(
  ownerEmail: string,
  destination: NonNullable<SchedulingLinkInput["providerDestination"]>,
  consentedAt: string,
) {
  const context = getRequestContext();
  const owner = ownerEmail.trim().toLowerCase();
  if (!context?.userEmail || context.userEmail.trim().toLowerCase() !== owner) {
    throw new Error("Scheduling destination requires an authenticated owner.");
  }
  await Promise.all([
    validateSchedulingGoogleCalendar(destination.calendarId, owner, true),
    ...destination.conflictCalendarIds.map((calendarId) =>
      validateSchedulingGoogleCalendar(calendarId, owner, false),
    ),
  ]);
  return {
    ...destination,
    ownerEmail: owner,
    orgId: context.orgId?.trim() || null,
    consentedAt,
    consentVersion: 1 as const,
  };
}

function canReadPrivateSchedulingLink(
  row: typeof schema.schedulingLinks.$inferSelect,
): boolean {
  if (!row.providerDestination) return true;
  const context = getRequestContext();
  return (
    context?.userEmail?.trim().toLowerCase() ===
      row.ownerEmail.trim().toLowerCase() &&
    typeof row.providerDestination.ownerEmail === "string" &&
    row.providerDestination.ownerEmail.trim().toLowerCase() ===
      row.ownerEmail.trim().toLowerCase() &&
    (context.orgId?.trim() || null) === row.providerDestination.orgId
  );
}

function parseSchedulingLinkRow(
  row: typeof schema.schedulingLinks.$inferSelect,
): CalendarSchedulingLink {
  const destination = row.providerDestination;
  const {
    trashedAt: _trashedAt,
    trashedOriginalSlug: _trashedOriginalSlug,
    ...visibleRow
  } = row;
  return schedulingLinkRecordSchema.parse({
    ...visibleRow,
    providerDestination: destination
      ? {
          calendarId: destination.calendarId,
          conflictCalendarIds: destination.conflictCalendarIds,
          consent: destination.consent,
        }
      : null,
  });
}

function providerInputHash(
  linkId: string,
  slug: string,
  guest: GuestBookingInput,
): string {
  const answers = Object.entries(guest.bookingQuestionAnswers ?? {}).sort(
    ([a], [b]) => a.localeCompare(b),
  );
  return createHash("sha256")
    .update(
      JSON.stringify([
        linkId,
        slug,
        new Date(guest.startAt).toISOString(),
        guest.guestName,
        guest.guestEmail.toLowerCase(),
        guest.guestPhone ?? null,
        answers,
      ]),
    )
    .digest("hex");
}

export async function createProviderPublicBooking(
  db: ReturnType<typeof getDb>,
  id: string,
  slug: string,
  guest: GuestBookingInput,
  now: Date,
) {
  if (!guest.bookingToken)
    throw new PublicSchedulingBookingError(
      "invalid_guest_details",
      "Enter valid booking details.",
      400,
    );
  const token = guest.bookingToken;
  const tokenHash = hashManagementToken(token);
  const inputHash = providerInputHash(id, slug, guest);
  const [candidate] = await db
    .select()
    .from(schema.schedulingLinks)
    .where(
      and(
        eq(schema.schedulingLinks.id, id),
        eq(schema.schedulingLinks.slug, slug),
      ),
    )
    .limit(1);
  if (!candidate || !candidate.providerDestination)
    throw unavailableBookingPageError();
  const booking = await db.transaction(async (transaction) => {
    await lockSchedulingLinks(transaction, candidate.ownerEmail);
    const [existing] = await transaction
      .select()
      .from(schema.schedulingBookings)
      .where(eq(schema.schedulingBookings.managementTokenHash, tokenHash))
      .limit(1);
    if (existing) {
      if (
        existing.schedulingLinkId !== id ||
        existing.ownerEmail !== candidate.ownerEmail ||
        existing.providerInputHash !== inputHash ||
        !existing.providerStatus
      ) {
        throw new PublicSchedulingBookingError(
          "invalid_guest_details",
          "Enter valid booking details.",
          400,
        );
      }
      return existing;
    }
    const [cancelled] = await transaction
      .select()
      .from(schema.schedulingCancellationReceipts)
      .where(eq(schema.schedulingCancellationReceipts.tokenHash, tokenHash))
      .limit(1);
    if (cancelled) {
      if (
        cancelled.outcome === "slot_unavailable" &&
        cancelled.linkId === id &&
        cancelled.providerInputHash === inputHash
      ) {
        throw new PublicSchedulingBookingError(
          "slot_unavailable",
          "That time is no longer available. Choose another time.",
          409,
        );
      }
      throw new PublicSchedulingBookingError(
        "invalid_guest_details",
        "Enter valid booking details.",
        400,
      );
    }
    const [link] = await transaction
      .select()
      .from(schema.schedulingLinks)
      .where(
        and(
          eq(schema.schedulingLinks.id, id),
          eq(schema.schedulingLinks.slug, slug),
          eq(schema.schedulingLinks.isActive, true),
        ),
      )
      .limit(1);
    if (
      !link?.providerDestination ||
      !schedulingLinkAcceptsBookings(link, now.getTime())
    ) {
      throw unavailableBookingPageError();
    }
    if (link.singleUse) {
      const [reserved] = await transaction
        .select({ id: schema.schedulingBookings.id })
        .from(schema.schedulingBookings)
        .where(
          and(
            eq(schema.schedulingBookings.schedulingLinkId, id),
            eq(schema.schedulingBookings.ownerEmail, link.ownerEmail),
          ),
        )
        .limit(1);
      if (reserved) throw unavailableBookingPageError();
    }
    const parsed = parseSchedulingLinkRow(link);
    let guestPhone: string | null = null;
    if (link.phoneCall) {
      const phone = guestBookingPhoneSchema.safeParse(guest.guestPhone);
      if (!phone.success)
        throw new PublicSchedulingBookingError(
          "invalid_guest_details",
          "Enter valid booking details.",
          400,
        );
      guestPhone = phone.data;
    }
    const answers = validateBookingQuestionAnswers(
      link.bookingQuestions,
      guest.bookingQuestionAnswers ?? {},
    );
    if (!answers)
      throw new PublicSchedulingBookingError(
        "invalid_guest_details",
        "Enter valid booking details.",
        400,
      );
    const slots = await getAvailableSlots(transaction, parsed, now);
    const selected = slots.find(
      (slot) => slot.startAt === new Date(guest.startAt).toISOString(),
    );
    if (!selected)
      throw new PublicSchedulingBookingError(
        "slot_unavailable",
        "That time is no longer available. Choose another time.",
        409,
      );
    const [inserted] = await transaction
      .insert(schema.schedulingBookings)
      .values({
        id: randomUUID(),
        schedulingLinkId: id,
        calendarEventId: randomUUID(),
        guestName: guest.guestName,
        guestEmail: guest.guestEmail.toLowerCase(),
        guestPhone,
        bookingQuestionAnswers: answers,
        managementTokenHash: tokenHash,
        providerStatus: schedulingProviderMachine.initial,
        providerInputHash: inputHash,
        providerDestination: link.providerDestination,
        providerPayload: {
          title: link.title,
          timeZone: link.timeZone,
          location: link.location,
          description: link.description,
          meetingUrl: link.meetingUrl,
        },
        startAt: selected.startAt,
        endAt: selected.endAt,
        ownerEmail: link.ownerEmail,
        createdAt: new Date().toISOString(),
      })
      .returning();
    if (!inserted)
      throw new Error("Booking reservation could not be verified.");
    return inserted;
  });

  if (booking.providerStatus === "pending")
    await preflightProviderBooking(db, booking);
  const [current] = await db
    .select()
    .from(schema.schedulingBookings)
    .where(eq(schema.schedulingBookings.id, booking.id))
    .limit(1);
  if (!current)
    throw new PublicSchedulingBookingError(
      "slot_unavailable",
      "That time is no longer available. Choose another time.",
      409,
    );
  if (current.providerStatus === "blocked")
    throw providerBlockedError(current.providerFailure);
  if (current.providerStatus === "creating")
    await finishProviderCreation(db, current);
  const [confirmed] = await db
    .select()
    .from(schema.schedulingBookings)
    .where(eq(schema.schedulingBookings.id, booking.id))
    .limit(1);
  if (
    !confirmed ||
    confirmed.providerStatus !== "confirmed" ||
    !confirmed.providerPayload
  )
    throw providerPendingError();
  return {
    title: confirmed.providerPayload.title,
    startAt: confirmed.startAt,
    endAt: confirmed.endAt,
    timeZone: confirmed.providerPayload.timeZone,
    meetingUrl: confirmed.providerPayload.meetingUrl,
    managementToken: token,
  };
}

async function preflightProviderBooking(
  db: ReturnType<typeof getDb>,
  booking: typeof schema.schedulingBookings.$inferSelect,
): Promise<void> {
  const [link] = await db
    .select()
    .from(schema.schedulingLinks)
    .where(eq(schema.schedulingLinks.id, booking.schedulingLinkId))
    .limit(1);
  if (!link || !booking.managementTokenHash) throw providerPendingError();
  let busy: Awaited<ReturnType<typeof readSchedulingProviderBusy>>;
  try {
    busy = await readSchedulingProviderBusy(
      db,
      link.id,
      booking.startAt,
      booking.endAt,
      link.avoidConflicts,
    );
  } catch (error) {
    throw await providerOperationError(db, booking.id, "pending", error);
  }
  if (
    busy.some(
      (interval) =>
        interval.startAt < booking.endAt && interval.endAt > booking.startAt,
    )
  ) {
    const refused = await db.transaction(async (transaction) => {
      const transitioned = await transitionSchedulingProviderBooking(
        transaction,
        booking.id,
        booking.ownerEmail,
        "pending",
        "refuse",
      );
      if (!transitioned) return false;
      const [removed] = await transaction
        .delete(schema.schedulingBookings)
        .where(
          and(
            eq(schema.schedulingBookings.id, booking.id),
            eq(schema.schedulingBookings.providerStatus, "refused"),
          ),
        )
        .returning();
      if (!removed) throw new Error("Booking refusal could not be verified.");
      await transaction.insert(schema.schedulingCancellationReceipts).values({
        tokenHash: booking.managementTokenHash!,
        ownerEmail: booking.ownerEmail,
        linkId: booking.schedulingLinkId,
        cancelledAt: new Date().toISOString(),
        outcome: "slot_unavailable",
        providerInputHash: booking.providerInputHash,
      });
      return true;
    });
    if (refused)
      throw new PublicSchedulingBookingError(
        "slot_unavailable",
        "That time is no longer available. Choose another time.",
        409,
      );
    return;
  }
  await transitionSchedulingProviderBooking(
    db,
    booking.id,
    booking.ownerEmail,
    "pending",
    "beginCreate",
  );
}

async function finishProviderCreation(
  db: ReturnType<typeof getDb>,
  booking: typeof schema.schedulingBookings.$inferSelect,
): Promise<void> {
  let eventId: string;
  try {
    eventId = await createSchedulingProviderEvent(db, booking.id);
  } catch (error) {
    throw await providerOperationError(db, booking.id, "creating", error);
  }
  await db.transaction(async (transaction) => {
    const [updated] = await transaction
      .update(schema.schedulingBookings)
      .set({
        providerStatus: schedulingProviderMachine.transition(
          "creating",
          "confirm",
        ),
        providerEventId: eventId,
      })
      .where(
        and(
          eq(schema.schedulingBookings.id, booking.id),
          eq(schema.schedulingBookings.providerStatus, "creating"),
        ),
      )
      .returning({ id: schema.schedulingBookings.id });
    if (updated)
      await transaction
        .update(schema.schedulingLinks)
        .set({
          firstBookedAt: sql`coalesce(${schema.schedulingLinks.firstBookedAt}, ${new Date().toISOString()})`,
        })
        .where(
          and(
            eq(schema.schedulingLinks.id, booking.schedulingLinkId),
            eq(schema.schedulingLinks.ownerEmail, booking.ownerEmail),
          ),
        );
  });
}

function providerPendingError(): PublicSchedulingBookingError {
  return new PublicSchedulingBookingError(
    "provider_pending",
    "Booking is still being confirmed. Retry this request.",
    503,
  );
}

async function cancelProviderBooking(
  db: ReturnType<typeof getDb>,
  bookingId: string,
  tokenHash: string,
  reason: string | undefined,
  now: Date,
): Promise<{ cancelled: true }> {
  const found = await findBookingByTokenHash(db, tokenHash);
  if (!found || found.booking.id !== bookingId) throw unavailableBookingError();
  if (found.booking.providerStatus === "confirmed") {
    if (Date.parse(found.booking.startAt) <= now.getTime())
      throw unavailableBookingError();
    await db
      .update(schema.schedulingBookings)
      .set({
        providerStatus: schedulingProviderMachine.transition(
          "confirmed",
          "cancel",
        ),
        providerChangeReason: reason ?? null,
      })
      .where(
        and(
          eq(schema.schedulingBookings.id, bookingId),
          eq(schema.schedulingBookings.ownerEmail, found.booking.ownerEmail),
          eq(schema.schedulingBookings.providerStatus, "confirmed"),
        ),
      );
  }
  const [booking] = await db
    .select()
    .from(schema.schedulingBookings)
    .where(eq(schema.schedulingBookings.id, bookingId))
    .limit(1);
  if (!booking) {
    const [receipt] = await db
      .select()
      .from(schema.schedulingCancellationReceipts)
      .where(eq(schema.schedulingCancellationReceipts.tokenHash, tokenHash))
      .limit(1);
    if (receipt) return { cancelled: true };
    throw providerPendingError();
  }
  if (booking.providerStatus === "blocked")
    throw providerBlockedError(booking.providerFailure);
  if (
    booking.providerStatus !== "cancelling" ||
    booking.managementTokenHash !== tokenHash
  )
    throw providerPendingError();
  try {
    await cancelSchedulingProviderEvent(db, bookingId);
  } catch (error) {
    throw await providerOperationError(db, bookingId, "cancelling", error);
  }
  await db.transaction(async (transaction) => {
    const transitioned = await transitionSchedulingProviderBooking(
      transaction,
      bookingId,
      booking.ownerEmail,
      "cancelling",
      "finishCancellation",
    );
    if (!transitioned) return;
    const [removed] = await transaction
      .delete(schema.schedulingBookings)
      .where(
        and(
          eq(schema.schedulingBookings.id, bookingId),
          eq(schema.schedulingBookings.providerStatus, "cancelled"),
          eq(schema.schedulingBookings.managementTokenHash, tokenHash),
        ),
      )
      .returning();
    if (!removed) return;
    await transaction
      .insert(schema.schedulingCancellationReceipts)
      .values({
        tokenHash,
        ownerEmail: removed.ownerEmail,
        linkId: removed.schedulingLinkId,
        cancelledAt: new Date().toISOString(),
        bookingSnapshot: {
          bookingId: removed.id,
          guestName: removed.guestName,
          guestEmail: removed.guestEmail,
          guestPhone: removed.guestPhone,
          bookingQuestionAnswers: removed.bookingQuestionAnswers,
          providerEventId: removed.providerEventId,
          startAt: removed.startAt,
          endAt: removed.endAt,
          destination: removed.providerDestination,
          payload: removed.providerPayload,
        },
      })
      .onConflictDoNothing();
    await recordSchedulingBookingChange(transaction, {
      bookingId,
      createdAt: now.toISOString(),
      linkId: removed.schedulingLinkId,
      ownerEmail: removed.ownerEmail,
      reason: removed.providerChangeReason ?? undefined,
      type: "cancel",
    });
  });
  const [receipt] = await db
    .select()
    .from(schema.schedulingCancellationReceipts)
    .where(eq(schema.schedulingCancellationReceipts.tokenHash, tokenHash))
    .limit(1);
  if (!receipt) throw providerPendingError();
  return { cancelled: true };
}

async function rescheduleProviderBooking(
  db: ReturnType<typeof getDb>,
  tokenHash: string,
  requestedStartAt: string,
  reason: string | undefined,
  now: Date,
  managementToken: string,
): Promise<{
  title: string;
  startAt: string;
  endAt: string;
  timeZone: string;
  managementToken: string;
}> {
  const candidate = await findBookingByTokenHash(db, tokenHash);
  if (!candidate) throw unavailableBookingError();
  const reserved = await db.transaction(async (transaction) => {
    await lockSchedulingLinks(transaction, candidate.booking.ownerEmail);
    const found = await findBookingByTokenHash(transaction, tokenHash);
    if (
      !found ||
      !found.booking.providerStatus ||
      !found.booking.providerPayload
    )
      throw unavailableBookingError();
    if (found.booking.providerStatus === "blocked")
      throw providerBlockedError(found.booking.providerFailure);
    if (found.booking.providerStatus === "rescheduling") {
      if (found.booking.providerTargetStartAt !== requestedStartAt)
        throw providerPendingError();
      return found.booking;
    }
    if (found.booking.providerStatus !== "confirmed")
      throw providerPendingError();
    if (found.booking.startAt === requestedStartAt) return found.booking;
    if (
      Date.parse(found.booking.startAt) <= now.getTime() ||
      !found.link.isActive ||
      found.link.singleUse ||
      (found.link.expiresAt &&
        Date.parse(found.link.expiresAt) <= now.getTime())
    )
      throw unavailableBookingError();
    const slots = await getAvailableSlots(transaction, found.link, now, {
      bookingId: found.booking.id,
      eventId: found.booking.calendarEventId,
    });
    const selected = slots.find((slot) => slot.startAt === requestedStartAt);
    if (!selected)
      throw new PublicSchedulingBookingError(
        "slot_unavailable",
        "That time is no longer available. Choose another time.",
        409,
      );
    const [updated] = await transaction
      .update(schema.schedulingBookings)
      .set({
        providerStatus: schedulingProviderMachine.transition(
          "confirmed",
          "reschedule",
        ),
        providerTargetStartAt: selected.startAt,
        providerTargetEndAt: selected.endAt,
        providerChangeReason: reason ?? null,
      })
      .where(
        and(
          eq(schema.schedulingBookings.id, found.booking.id),
          eq(schema.schedulingBookings.providerStatus, "confirmed"),
        ),
      )
      .returning();
    if (!updated) throw providerPendingError();
    return updated;
  });
  if (reserved.providerStatus === "rescheduling")
    await finishProviderReschedule(db, reserved, now);
  const [confirmed] = await db
    .select()
    .from(schema.schedulingBookings)
    .where(eq(schema.schedulingBookings.id, reserved.id))
    .limit(1);
  if (
    !confirmed ||
    confirmed.providerStatus !== "confirmed" ||
    confirmed.startAt !== requestedStartAt ||
    !confirmed.providerPayload
  )
    throw providerPendingError();
  return {
    title: confirmed.providerPayload.title,
    startAt: confirmed.startAt,
    endAt: confirmed.endAt,
    timeZone: confirmed.providerPayload.timeZone,
    managementToken,
  };
}

async function finishProviderReschedule(
  db: ReturnType<typeof getDb>,
  reserved: typeof schema.schedulingBookings.$inferSelect,
  now: Date,
): Promise<void> {
  const leaseId = randomUUID();
  const leaseNow = new Date();
  const [claimed] = await db
    .update(schema.schedulingBookings)
    .set({
      providerLeaseId: leaseId,
      providerLeaseUntil: new Date(leaseNow.getTime() + 120_000).toISOString(),
    })
    .where(
      and(
        eq(schema.schedulingBookings.id, reserved.id),
        eq(schema.schedulingBookings.providerStatus, "rescheduling"),
        or(
          isNull(schema.schedulingBookings.providerLeaseId),
          lt(
            schema.schedulingBookings.providerLeaseUntil,
            leaseNow.toISOString(),
          ),
        ),
      ),
    )
    .returning({ id: schema.schedulingBookings.id });
  if (!claimed) throw providerPendingError();
  try {
    await rescheduleSchedulingProviderEvent(db, reserved.id);
  } catch (error) {
    const mapped = await providerOperationError(
      db,
      reserved.id,
      "rescheduling",
      error,
      leaseId,
    );
    if (mapped.code === "provider_pending") {
      await db
        .update(schema.schedulingBookings)
        .set({ providerLeaseId: null, providerLeaseUntil: null })
        .where(
          and(
            eq(schema.schedulingBookings.id, reserved.id),
            eq(schema.schedulingBookings.providerLeaseId, leaseId),
            eq(schema.schedulingBookings.providerStatus, "rescheduling"),
          ),
        );
    }
    throw mapped;
  }
  await db.transaction(async (transaction) => {
    const [updated] = await transaction
      .update(schema.schedulingBookings)
      .set({
        startAt: reserved.providerTargetStartAt!,
        endAt: reserved.providerTargetEndAt!,
        providerTargetStartAt: null,
        providerTargetEndAt: null,
        providerLeaseId: null,
        providerLeaseUntil: null,
        providerStatus: schedulingProviderMachine.transition(
          "rescheduling",
          "confirm",
        ),
      })
      .where(
        and(
          eq(schema.schedulingBookings.id, reserved.id),
          eq(schema.schedulingBookings.providerStatus, "rescheduling"),
          eq(schema.schedulingBookings.providerLeaseId, leaseId),
          eq(
            schema.schedulingBookings.providerTargetStartAt,
            reserved.providerTargetStartAt!,
          ),
        ),
      )
      .returning();
    if (updated)
      await recordSchedulingBookingChange(transaction, {
        bookingId: updated.id,
        createdAt: now.toISOString(),
        linkId: updated.schedulingLinkId,
        ownerEmail: updated.ownerEmail,
        reason: updated.providerChangeReason ?? undefined,
        type: "reschedule",
      });
  });
}

function providerBlockedError(
  reason: string | null,
): PublicSchedulingBookingError {
  return reason === "conflict"
    ? new PublicSchedulingBookingError(
        "provider_conflict",
        "The calendar event could not be verified.",
        409,
      )
    : new PublicSchedulingBookingError(
        "provider_authorization",
        "The calendar connection needs the owner's attention.",
        403,
      );
}

async function providerOperationError(
  db: ReturnType<typeof getDb>,
  bookingId: string,
  from: "pending" | "creating" | "cancelling" | "rescheduling",
  error: unknown,
  leaseId?: string,
): Promise<PublicSchedulingBookingError> {
  const failure: SchedulingProviderFailure | null =
    classifySchedulingProviderFailure(error);
  if (!failure) return providerPendingError();
  const [blocked] = await db
    .update(schema.schedulingBookings)
    .set({
      providerStatus: schedulingProviderMachine.transition(from, "block"),
      providerFailure: failure,
      ...(leaseId ? { providerLeaseId: null, providerLeaseUntil: null } : {}),
    })
    .where(
      and(
        eq(schema.schedulingBookings.id, bookingId),
        eq(schema.schedulingBookings.providerStatus, from),
        ...(leaseId
          ? [eq(schema.schedulingBookings.providerLeaseId, leaseId)]
          : []),
      ),
    )
    .returning({ failure: schema.schedulingBookings.providerFailure });
  return blocked
    ? providerBlockedError(blocked.failure)
    : providerPendingError();
}

/** Resume only already-claimed provider operations; never starts legacy bookings. */
export async function reconcileSchedulingProviderOperations(options: {
  deadlineAt: number;
  signal?: AbortSignal;
}): Promise<{ attempted: number; pending: number }> {
  return reconcileSchedulingProviderOperationsForDb(
    await getReadyDb(),
    options,
  );
}

export async function reconcileSchedulingProviderOperationsForDb(
  db: ReturnType<typeof getDb>,
  options: { deadlineAt: number; signal?: AbortSignal },
): Promise<{ attempted: number; pending: number }> {
  const nowIso = new Date().toISOString();
  const rows = await db
    .select()
    .from(schema.schedulingBookings)
    .where(
      and(
        inArray(schema.schedulingBookings.providerStatus, [
          "pending",
          "creating",
          "cancelling",
          "rescheduling",
        ]),
        isNotNull(schema.schedulingBookings.providerDestination),
        isNotNull(schema.schedulingBookings.managementTokenHash),
        or(
          isNull(schema.schedulingBookings.providerLeaseUntil),
          lte(schema.schedulingBookings.providerLeaseUntil, nowIso),
        ),
      ),
    )
    .orderBy(schema.schedulingBookings.createdAt)
    .limit(10);
  let attempted = 0;
  let pending = 0;
  const reconcileBooking = async (
    booking: (typeof rows)[number],
  ): Promise<void> => {
    if (!booking.providerDestination || !booking.managementTokenHash) return;
    attempted += 1;
    try {
      if (booking.providerStatus === "pending") {
        await preflightProviderBooking(db, booking);
        const [claimed] = await db
          .select()
          .from(schema.schedulingBookings)
          .where(eq(schema.schedulingBookings.id, booking.id))
          .limit(1);
        if (claimed?.providerStatus === "creating")
          await finishProviderCreation(db, claimed);
      } else if (booking.providerStatus === "creating")
        await finishProviderCreation(db, booking);
      else if (booking.providerStatus === "cancelling") {
        await cancelProviderBooking(
          db,
          booking.id,
          booking.managementTokenHash,
          booking.providerChangeReason ?? undefined,
          new Date(),
        );
      } else if (booking.providerStatus === "rescheduling") {
        await finishProviderReschedule(db, booking, new Date());
      }
    } catch (error) {
      if (
        !(error instanceof PublicSchedulingBookingError) ||
        error.code === "provider_pending"
      )
        pending += 1;
    }
  };
  for (let start = 0; start < rows.length; start += 5) {
    if (options.signal?.aborted || Date.now() >= options.deadlineAt - 15_000)
      break;
    await Promise.all(rows.slice(start, start + 5).map(reconcileBooking));
  }
  return { attempted, pending };
}
