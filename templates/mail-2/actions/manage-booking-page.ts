import {
  defineAction,
  fail,
  type WriteReceipt,
} from "@agent-native/core/action";
import {
  getRequestTimezone,
  getRequestUserEmail,
} from "@agent-native/core/server";
import { z } from "zod";

import {
  BookingPageError,
  createBookingPage,
  deleteBookingPage,
  updateBookingPage,
} from "../server/lib/booking-pages.js";
import {
  BOOKING_PAGE_ID,
  bookingPagePath,
  bookingPageSchema,
} from "../shared/booking-pages.js";

const schema = z.object({
  operation: z.enum(["create", "update", "delete", "mark_used"]),
  id: z.string().regex(BOOKING_PAGE_ID).optional(),
  name: z.string().trim().min(1).max(160).optional(),
  durationMinutes: z.number().int().min(15).max(240).optional(),
  timezone: z.string().trim().min(1).max(100).optional(),
  days: z.array(z.number().int().min(0).max(6)).min(1).max(7).optional(),
  startHour: z.number().int().min(0).max(23).optional(),
  endHour: z.number().int().min(1).max(24).optional(),
  minimumNoticeMinutes: z.number().int().min(0).max(10_080).optional(),
  maximumDaysAhead: z.number().int().min(1).max(90).optional(),
  location: z.string().max(500).optional(),
  meetingProvider: z.enum(["meet", "zoom", "teams", "none"]).optional(),
});

const outputSchema = z.object({
  bookingPage: bookingPageSchema.optional(),
  path: z.string().optional(),
  deleted: z.boolean().optional(),
});

export default defineAction({
  description:
    "Create, update, delete, or mark used a recurring booking page for the signed-in user.",
  schema,
  outputSchema,
  agentTool: true,
  mcpTool: false,
  persistInBrowser: false,
  run: async (args) => {
    const viewerEmail = getRequestUserEmail();
    if (!viewerEmail) {
      fail("Sign in to manage booking pages.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const requestTimezone = getRequestTimezone() || "UTC";

    try {
      if (args.operation === "create") {
        const durationMinutes = args.durationMinutes ?? 30;
        const page = await createBookingPage(viewerEmail, {
          name: args.name?.trim() || `${durationMinutes} Min Meeting`,
          durationMinutes,
          timezone: args.timezone ?? requestTimezone,
          days: args.days ?? [1, 2, 3, 4, 5],
          startHour: args.startHour ?? 9,
          endHour: args.endHour ?? 17,
          ...(args.minimumNoticeMinutes !== undefined
            ? { minimumNoticeMinutes: args.minimumNoticeMinutes }
            : {}),
          ...(args.maximumDaysAhead !== undefined
            ? { maximumDaysAhead: args.maximumDaysAhead }
            : {}),
          ...(args.location !== undefined ? { location: args.location } : {}),
          ...(args.meetingProvider !== undefined
            ? { meetingProvider: args.meetingProvider }
            : {}),
        });
        const _receipt: WriteReceipt = {
          changed: true,
          verified: true,
          summary: `Created booking page "${page.name}".`,
          subject: page.id,
        };
        return {
          bookingPage: page,
          path: bookingPagePath(page.id),
          _receipt,
        };
      }

      if (!args.id) {
        fail("A booking page id is required.", {
          errorCode: "booking_page_id_required",
          statusCode: 400,
        });
      }

      if (args.operation === "mark_used") {
        const page = await updateBookingPage(viewerEmail, args.id, {
          lastUsedAt: new Date().toISOString(),
        });
        return { bookingPage: page, path: bookingPagePath(page.id) };
      }

      if (args.operation === "update") {
        const page = await updateBookingPage(viewerEmail, args.id, {
          ...(args.name !== undefined ? { name: args.name } : {}),
          ...(args.durationMinutes !== undefined
            ? { durationMinutes: args.durationMinutes }
            : {}),
          ...(args.timezone !== undefined ? { timezone: args.timezone } : {}),
          ...(args.days !== undefined ? { days: args.days } : {}),
          ...(args.startHour !== undefined
            ? { startHour: args.startHour }
            : {}),
          ...(args.endHour !== undefined ? { endHour: args.endHour } : {}),
          ...(args.minimumNoticeMinutes !== undefined
            ? { minimumNoticeMinutes: args.minimumNoticeMinutes }
            : {}),
          ...(args.maximumDaysAhead !== undefined
            ? { maximumDaysAhead: args.maximumDaysAhead }
            : {}),
          ...(args.location !== undefined ? { location: args.location } : {}),
          ...(args.meetingProvider !== undefined
            ? { meetingProvider: args.meetingProvider }
            : {}),
        });
        const _receipt: WriteReceipt = {
          changed: true,
          verified: true,
          summary: `Updated booking page "${page.name}".`,
          subject: page.id,
        };
        return {
          bookingPage: page,
          path: bookingPagePath(page.id),
          _receipt,
        };
      }

      const deleted = await deleteBookingPage(viewerEmail, args.id);
      if (!deleted) {
        fail("Booking page not found.", {
          errorCode: "booking_page_not_found",
          statusCode: 404,
        });
      }
      const _receipt: WriteReceipt = {
        changed: true,
        verified: true,
        summary: "Deleted booking page.",
        subject: args.id,
      };
      return { id: args.id, deleted: true, _receipt };
    } catch (error) {
      if (error instanceof BookingPageError) {
        fail(error.message, {
          errorCode: error.code,
          statusCode: error.statusCode,
        });
      }
      if (error instanceof z.ZodError) {
        fail(error.issues[0]?.message ?? "Invalid booking page settings.", {
          errorCode: "invalid_booking_page",
          statusCode: 400,
        });
      }
      throw error;
    }
  },
});
