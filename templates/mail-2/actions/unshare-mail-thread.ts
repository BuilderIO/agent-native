import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { ensureMail2Database } from "../server/lib/mail2-database.js";
import { revokeShare } from "../server/lib/shared-conversations.js";

export default defineAction({
  description:
    "Stop sharing a conversation by link from one Gmail account. Only the person who shared it can stop it; the link then reports that the conversation is no longer shared. revoked is false when there was no live link to stop.",
  schema: z
    .object({
      accountEmail: z.string().email(),
      threadId: z.string().min(1).max(512),
    })
    .strict(),
  outputSchema: z.object({ revoked: z.boolean() }),
  http: { method: "POST" },
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: true,
    openWorldHint: true,
  },
  audit: { recordInputs: false },
  persistInBrowser: false,
  persistInChatHistory: false,
  retrySafe: true,
  run: async ({ accountEmail, threadId }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to stop sharing.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    await ensureMail2Database();
    return {
      revoked: await revokeShare({
        ownerEmail,
        accountEmail,
        kind: "thread",
        targetId: threadId,
      }),
    };
  },
});
