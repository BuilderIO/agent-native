import {
  defineAction,
  fail,
  type WriteReceipt,
} from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { ensureMail2Database } from "../server/lib/mail2-database.js";
import {
  addThreadComment,
  THREAD_COMMENT_MAX_LENGTH,
} from "../server/lib/thread-comments.js";

export default defineAction({
  description:
    "Post a plain-text comment on a conversation. The comment is stored for the signed-in user and returns its id, author, body and timestamp.",
  schema: z
    .object({
      accountEmail: z.string().email().optional(),
      threadId: z.string().min(1).max(512),
      body: z.string().trim().min(1).max(THREAD_COMMENT_MAX_LENGTH),
    })
    .strict(),
  outputSchema: z.object({
    id: z.string(),
    threadId: z.string(),
    authorEmail: z.string(),
    body: z.string(),
    createdAt: z.number(),
    isPublic: z.boolean(),
  }),
  http: { method: "POST" },
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  persistInBrowser: false,
  run: async ({ accountEmail, threadId, body }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to comment on a conversation.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    await ensureMail2Database();
    const comment = await addThreadComment({
      ownerEmail,
      accountEmail,
      authorEmail: ownerEmail,
      threadId,
      body,
    });
    const _receipt: WriteReceipt = {
      changed: true,
      verified: true,
      summary: "Posted a conversation comment.",
      subject: threadId,
    };
    return { ...comment, _receipt };
  },
});
