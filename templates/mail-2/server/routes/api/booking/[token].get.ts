import {
  defineEventHandler,
  getRouterParam,
  setHeader,
  setResponseStatus,
  type H3Event,
} from "h3";

import { readPublicBookingTarget } from "../../../lib/booking-pages.js";
import { ensureMail2Database } from "../../../lib/mail2-database.js";

export default defineEventHandler(async (event: H3Event) => {
  setHeader(event, "Cache-Control", "no-store");
  setHeader(event, "X-Robots-Tag", "noindex, nofollow");
  const token = getRouterParam(event, "token") ?? "";
  await ensureMail2Database();
  const result = await readPublicBookingTarget(token);
  if (result.status === "not-found") setResponseStatus(event, 404);
  return result;
});
