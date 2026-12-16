import {
  defineEventHandler,
  getRouterParam,
  setHeader,
  setResponseStatus,
  type H3Event,
} from "h3";

import { ensureMail2Database } from "../../../lib/mail2-database.js";
import { readSharedConversation } from "../../../lib/shared-conversations.js";

// Public, unauthenticated read of one shared conversation by its link token
// (the auth plugin lists this path). It answers the snapshot and nothing else;
// a stopped or unknown link is a typed status, never an empty conversation.
export default defineEventHandler(async (event: H3Event) => {
  setHeader(event, "Cache-Control", "no-store");
  setHeader(event, "X-Robots-Tag", "noindex, nofollow");
  const token = getRouterParam(event, "token") ?? "";
  await ensureMail2Database();
  const result = await readSharedConversation(token);
  if (result.status === "not-found") setResponseStatus(event, 404);
  else if (result.status === "revoked") setResponseStatus(event, 410);
  return result;
});
