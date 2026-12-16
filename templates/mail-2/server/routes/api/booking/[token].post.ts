import {
  defineEventHandler,
  getRouterParam,
  readBody,
  setHeader,
  setResponseStatus,
  type H3Event,
} from "h3";
import { z } from "zod";

import {
  BookingPageError,
  bookPublicSlot,
} from "../../../lib/booking-pages.js";
import { ensureMail2Database } from "../../../lib/mail2-database.js";

const bookPayloadSchema = z
  .object({
    startAt: z.string().datetime({ offset: true }),
    endAt: z.string().datetime({ offset: true }),
    guestName: z.string().trim().min(1).max(160),
    guestEmail: z.string().email(),
  })
  .strict();

export default defineEventHandler(async (event: H3Event) => {
  setHeader(event, "Cache-Control", "no-store");
  setHeader(event, "X-Robots-Tag", "noindex, nofollow");
  const token = getRouterParam(event, "token") ?? "";
  await ensureMail2Database();

  const rawBody: unknown = await readBody(event);
  const parsed = bookPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    setResponseStatus(event, 400);
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid booking details.",
      code: "invalid_request",
    };
  }

  try {
    const bookedSlot = await bookPublicSlot(token, parsed.data);
    return { status: "booked", bookedSlot };
  } catch (error) {
    if (error instanceof BookingPageError) {
      setResponseStatus(event, error.statusCode);
      return { error: error.message, code: error.code };
    }
    setResponseStatus(event, 500);
    return { error: "Could not complete booking.", code: "internal_error" };
  }
});
