import { randomBytes } from "node:crypto";

import {
  defineEventHandler,
  getCookie,
  getRouterParam,
  readBody,
  setCookie,
  setHeader,
  setResponseStatus,
  type H3Event,
} from "h3";
import { z } from "zod";

import { ensureMail2Database } from "../../../lib/mail2-database.js";
import { postSharedConversationComment } from "../../../lib/shared-conversations.js";
import { THREAD_COMMENT_MAX_LENGTH } from "../../../lib/thread-comments.js";

const commentPayloadSchema = z
  .object({ body: z.string().trim().min(1).max(THREAD_COMMENT_MAX_LENGTH) })
  .strict();

export default defineEventHandler(async (event: H3Event) => {
  setHeader(event, "Cache-Control", "no-store");
  setHeader(event, "X-Robots-Tag", "noindex, nofollow");
  await ensureMail2Database();

  const rawBody: unknown = await readBody(event);
  const parsed = commentPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    setResponseStatus(event, 400);
    return {
      error: "Enter a comment before posting.",
      code: "invalid_request",
    };
  }

  const token = getRouterParam(event, "token") ?? "";
  const previousGuestId = getCookie(event, "mail_share_guest");
  const guestId =
    previousGuestId && /^[0-9a-f]{12}$/.test(previousGuestId)
      ? previousGuestId
      : randomBytes(6).toString("hex");
  const result = await postSharedConversationComment({
    token,
    guestId,
    body: parsed.data.body,
  });
  if (result.status === "revoked") {
    setResponseStatus(event, 410);
    return { status: "revoked" };
  }
  if (result.status !== "posted") {
    setResponseStatus(event, 404);
    return { status: "not-found" };
  }

  if (guestId !== previousGuestId) {
    setCookie(event, "mail_share_guest", guestId, {
      path: event.url.pathname,
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  setResponseStatus(event, 201);
  return result.comment;
});
