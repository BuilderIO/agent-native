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
  createAvailabilityLink,
} from "../server/lib/booking-pages.js";
import {
  availabilityLinkSchema,
  availabilitySlotSchema,
  bookingPagePath,
} from "../shared/booking-pages.js";

const schema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  durationMinutes: z.number().int().min(15).max(240).optional(),
  timezone: z.string().trim().min(1).max(100).optional(),
  slots: z.array(availabilitySlotSchema).min(1).max(120),
});

const outputSchema = z.object({
  availabilityLink: availabilityLinkSchema,
  path: z.string(),
});

export default defineAction({
  description:
    "Persist a one-time availability booking link with selected free time ranges for the signed-in user.",
  schema,
  outputSchema,
  agentTool: true,
  mcpTool: false,
  persistInBrowser: false,
  run: async (args) => {
    const viewerEmail = getRequestUserEmail();
    if (!viewerEmail) {
      fail("Sign in to create an availability link.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      const link = await createAvailabilityLink(viewerEmail, {
        ...(args.title ? { title: args.title } : {}),
        ...(args.durationMinutes !== undefined
          ? { durationMinutes: args.durationMinutes }
          : {}),
        timezone: args.timezone ?? getRequestTimezone() ?? "UTC",
        slots: args.slots,
      });
      const _receipt: WriteReceipt = {
        changed: true,
        verified: true,
        summary: "Created a one-time availability booking link.",
        subject: link.id,
      };
      return {
        availabilityLink: link,
        path: bookingPagePath(link.id),
        _receipt,
      };
    } catch (error) {
      if (error instanceof BookingPageError) {
        fail(error.message, {
          errorCode: error.code,
          statusCode: error.statusCode,
        });
      }
      throw error;
    }
  },
});
