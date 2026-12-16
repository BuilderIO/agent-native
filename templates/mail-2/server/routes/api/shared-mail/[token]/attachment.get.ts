import {
  defineEventHandler,
  getQuery,
  getRouterParam,
  setHeader,
  setResponseStatus,
  type H3Event,
} from "h3";

import { GmailReadError } from "../../../../lib/gmail-connection.js";
import { ensureMail2Database } from "../../../../lib/mail2-database.js";
import { readSharedConversationAttachment } from "../../../../lib/shared-conversation-attachments.js";

export default defineEventHandler(async (event: H3Event) => {
  setHeader(event, "Cache-Control", "no-store");
  setHeader(event, "X-Content-Type-Options", "nosniff");
  setHeader(event, "X-Robots-Tag", "noindex, nofollow");
  const query = getQuery(event);
  if (
    typeof query.messageId !== "string" ||
    typeof query.partId !== "string" ||
    !query.messageId ||
    !query.partId
  ) {
    setResponseStatus(event, 400);
    return { status: "invalid-request" };
  }

  await ensureMail2Database();
  try {
    const result = await readSharedConversationAttachment({
      token: getRouterParam(event, "token") ?? "",
      messageId: query.messageId,
      partId: query.partId,
    });
    if (result.status !== "found") {
      setResponseStatus(event, result.status === "revoked" ? 410 : 404);
      return { status: result.status };
    }

    const encodedName = encodeURIComponent(result.name).replace(
      /['()*]/g,
      (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    setHeader(event, "Content-Type", "application/octet-stream");
    setHeader(
      event,
      "Content-Disposition",
      `attachment; filename="attachment"; filename*=UTF-8''${encodedName}`,
    );
    setHeader(event, "Content-Length", String(result.data.byteLength));
    return result.data;
  } catch (error) {
    if (!(error instanceof GmailReadError)) throw error;
    setResponseStatus(event, error.statusCode);
    return { status: "error", errorCode: error.errorCode };
  }
});
