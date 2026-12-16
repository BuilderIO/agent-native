import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { ensureMail2Database } from "../server/lib/mail2-database.js";
import { listThreadComments } from "../server/lib/thread-comments.js";

export default defineAction({
  description:
    "List the signed-in user's plain-text comments on a conversation, oldest first.",
  schema: z
    .object({
      accountEmail: z.string().email().optional(),
      threadId: z.string().min(1).max(512),
    })
    .strict(),
  outputSchema: z.object({
    comments: z.array(
      z.object({
        id: z.string(),
        threadId: z.string(),
        authorEmail: z.string(),
        body: z.string(),
        createdAt: z.number(),
        isPublic: z.boolean(),
      }),
    ),
  }),
  http: { method: "GET" },
  readOnly: true,
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  persistInBrowser: false,
  run: async ({ accountEmail, threadId }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to read conversation comments.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    await ensureMail2Database();
    return {
      comments: await listThreadComments({
        ownerEmail,
        accountEmail,
        threadId,
      }),
    };
  },
});
