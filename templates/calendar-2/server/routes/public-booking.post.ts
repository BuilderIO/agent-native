import { runWithGoogleCalendarInteractiveScope } from "@agent-native/core/provider-api/google-calendar-call-gate";
import { getConfiguredAppBasePath } from "@agent-native/core/server";
import {
  bookingQuestionAnswersRecordSchema,
  guestBookingInputSchema,
  publicBookingManagementActionSchema,
  publicBookingManagementTokenSchema,
  type GuestBookingInput,
} from "@shared/calendar-booking";
import { defineEventHandler, readBody } from "h3";

import { createPublicSchedulingBooking } from "../scheduling-link-store.js";
import {
  cancelPublicSchedulingBooking,
  getPublicBookingManagement,
  PublicSchedulingBookingError,
  reschedulePublicSchedulingBooking,
} from "../scheduling-link-store.js";

type PublicBookingRequest = {
  intent?: unknown;
  token?: unknown;
  startAt?: unknown;
  reason?: unknown;
  // Booking inputs: the scheduling page used to send these through a route action.
  id?: unknown;
  slug?: unknown;
  guestName?: unknown;
  guestEmail?: unknown;
  guestPhone?: unknown;
  bookingToken?: unknown;
  timeZone?: unknown;
  bookingQuestionAnswers?: unknown;
};

const supportedTimeZoneValue = (value: unknown): string | null => {
  if (typeof value !== "string" || !value.trim()) return null;
  const zone = value.trim();
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return zone;
  } catch {
    return null;
  }
};

const asString = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

export type PublicBookingDependencies = {
  getPublicBookingManagement: typeof getPublicBookingManagement;
  cancelPublicSchedulingBooking: typeof cancelPublicSchedulingBooking;
  reschedulePublicSchedulingBooking: typeof reschedulePublicSchedulingBooking;
};

/**
 * The decision itself, kept apart from the HTTP wrapper so the refusal codes are testable without a
 * request object — the same cases the route action used to carry.
 */
export async function publicBookingResponse(
  body: PublicBookingRequest,
  deps: PublicBookingDependencies = {
    getPublicBookingManagement,
    cancelPublicSchedulingBooking,
    reschedulePublicSchedulingBooking,
  },
  basePath = "",
) {
  const intent = asString(body?.intent);
  // A guest's own book, cancel or reschedule submit is a person acting, so it may reach the host's
  // Google calendar under the foreground-only pause. Without this every booking on a host with Google
  // connected failed its strict re-check. Page loads and `load` stay background traffic.
  if (intent === "book" || intent === "cancel" || intent === "reschedule") {
    return runWithGoogleCalendarInteractiveScope(true, () =>
      decidePublicBooking(intent, body, deps, basePath),
    );
  }
  return decidePublicBooking(intent, body, deps, basePath);
}

function managementErrorCode(
  code: PublicSchedulingBookingError["code"],
): "slot_unavailable" | "unavailable" | "server" {
  if (code === "slot_unavailable") return "slot_unavailable";
  if (code === "provider_pending") return "server";
  return "unavailable";
}

async function decidePublicBooking(
  intent: string | undefined,
  body: PublicBookingRequest,
  deps: PublicBookingDependencies,
  basePath: string,
) {
  const rawToken = asString(body?.token) ?? "";
  const reasonText = asString(body?.reason);
  const reason: string | undefined = reasonText;
  const startAt = asString(body?.startAt) ?? "";
  // The route action validated both of these with zod before it touched the store, and two refusal
  // codes depend on that: a malformed token is `invalid`, and an over-long reason is `invalid` rather
  // than the store's generic failure.
  if (intent === "book") {
    const id = asString(body?.id);
    const slug = asString(body?.slug);
    if (!id || !slug)
      return { kind: "error" as const, code: "unavailable" as const };
    const visitorTimeZone = supportedTimeZoneValue(body?.timeZone);
    const answers = bookingQuestionAnswersRecordSchema.safeParse(
      body?.bookingQuestionAnswers ?? {},
    );
    if (!answers.success)
      return { kind: "error" as const, code: "invalid" as const };
    const parsed = guestBookingInputSchema.safeParse({
      startAt: asString(body?.startAt),
      guestName: asString(body?.guestName),
      guestEmail: asString(body?.guestEmail),
      guestPhone: asString(body?.guestPhone),
      ...(body?.bookingToken === undefined
        ? {}
        : { bookingToken: body.bookingToken }),
      ...(Object.keys(answers.data).length
        ? { bookingQuestionAnswers: answers.data }
        : {}),
    });
    if (!parsed.success)
      return { kind: "error" as const, code: "invalid" as const };
    try {
      const booking = await createPublicSchedulingBooking(
        id,
        slug,
        parsed.data as GuestBookingInput,
      );
      const { managementToken, ...confirmation } = booking;
      return {
        kind: "booked" as const,
        ...confirmation,
        timeZone: visitorTimeZone ?? confirmation.timeZone,
        managementPath: `${basePath}/booking/manage/${managementToken}`,
      };
    } catch (error) {
      if (error instanceof PublicSchedulingBookingError) {
        const code = (error as { code?: string }).code;
        return {
          kind: "error" as const,
          code:
            code === "provider_pending"
              ? ("pending" as const)
              : code === "provider_authorization"
                ? ("authorization_required" as const)
                : code === "provider_conflict"
                  ? ("provider_conflict" as const)
                  : code === "slot_unavailable"
                    ? ("slot_unavailable" as const)
                    : code === "invalid_guest_details"
                      ? ("invalid" as const)
                      : ("unavailable" as const),
        };
      }
      console.error("Unexpected public booking failure", error);
      return { kind: "error" as const, code: "server" as const };
    }
  }

  const tokenSchema = publicBookingManagementTokenSchema.safeParse(rawToken);
  const actionSchema = publicBookingManagementActionSchema.safeParse({
    intent,
    ...(body?.startAt === undefined ? {} : { startAt }),
    ...(body?.reason === undefined ? {} : { reason }),
  });
  if (!tokenSchema.success || !actionSchema.success) {
    return { kind: "error" as const, code: "invalid" as const };
  }
  const token = tokenSchema.data;

  if (intent === "load") {
    if (!token) return { kind: "error" as const, code: "invalid" as const };
    try {
      const page = await deps.getPublicBookingManagement(token);
      if (!page) return { kind: "error" as const, code: "invalid" as const };
      return { kind: "loaded" as const, page };
    } catch (error) {
      if (error instanceof PublicSchedulingBookingError) {
        return { kind: "error" as const, code: "unavailable" as const };
      }
      console.error("Unexpected public booking management failure", error);
      return { kind: "error" as const, code: "server" as const };
    }
  }

  if (intent === "cancel") {
    if (!token) return { kind: "error" as const, code: "invalid" as const };
    try {
      await deps.cancelPublicSchedulingBooking(token, {
        reason,
      });
      return { kind: "cancelled" as const };
    } catch (error) {
      if (error instanceof PublicSchedulingBookingError) {
        return {
          kind: "error" as const,
          code: managementErrorCode(error.code),
        };
      }
      console.error("Unexpected public booking management failure", error);
      return { kind: "error" as const, code: "server" as const };
    }
  }

  if (intent === "reschedule") {
    if (!token || !startAt) {
      return { kind: "error" as const, code: "invalid" as const };
    }
    try {
      const updated = await deps.reschedulePublicSchedulingBooking(
        token,
        startAt,
        {
          reason,
        },
      );
      return {
        kind: "rescheduled" as const,
        startAt: updated.startAt,
        timeZone: updated.timeZone,
        managementPath: `${basePath}/booking/manage/${updated.managementToken}`,
      };
    } catch (error) {
      if (error instanceof PublicSchedulingBookingError) {
        return {
          kind: "error" as const,
          code: managementErrorCode(error.code),
        };
      }
      console.error("Unexpected public booking management failure", error);
      return { kind: "error" as const, code: "server" as const };
    }
  }

  return { kind: "error" as const, code: "invalid" as const };
}

export function publicBookingBasePath(pathname: string): string {
  const suffix = "/public-booking";
  const clean = pathname.replace(/\/+$/, "");
  return clean.endsWith(suffix) ? clean.slice(0, -suffix.length) : "";
}

export default defineEventHandler(async (event) => {
  const body = await readBody<PublicBookingRequest>(event).catch(
    () => ({}) as PublicBookingRequest,
  );
  return publicBookingResponse(
    body ?? {},
    undefined,
    getConfiguredAppBasePath() ||
      publicBookingBasePath(event.path.split("?")[0] ?? ""),
  );
});
