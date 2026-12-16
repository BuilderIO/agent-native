import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError, getGmailThread } from "../server/lib/gmail-inbox.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";
import { sharedConversationLink } from "../server/lib/shared-conversation-link.js";
import {
  buildSharedConversationSnapshot,
  ensureShare,
} from "../server/lib/shared-conversations.js";

export default defineAction({
  description:
    "Share one Gmail conversation by link. Stores a bounded plain-text snapshot and returns the link (token, path, url); anyone with the link can read the latest Gmail messages. Calling it again for an already shared conversation returns the same link; stop with unshare-mail-thread.",
  schema: z
    .object({
      accountEmail: z.string().email(),
      threadId: z.string().min(1).max(256),
      participants: z.array(z.string().min(1).max(320)).max(50).default([]),
    })
    .strict(),
  outputSchema: z.object({
    token: z.string(),
    path: z.string(),
    url: z.string(),
    created: z.boolean(),
  }),
  http: { method: "POST" },
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  },
  audit: { recordInputs: false },
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ accountEmail, threadId, participants }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to share a conversation.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      await ensureMail2Database();
      const thread = await getGmailThread({
        ownerEmail,
        accountEmail,
        threadId,
      });
      if (thread.messages.length === 0) {
        fail("The conversation has no readable messages.", {
          errorCode: "gmail_resource_not_found",
          statusCode: 404,
        });
      }
      const { record, created } = await ensureShare({
        ownerEmail,
        accountEmail,
        kind: "thread",
        threadId,
        targetId: threadId,
        snapshot: buildSharedConversationSnapshot({
          messages: thread.messages,
          invitedParticipants: participants,
        }),
      });
      return { ...sharedConversationLink(record.token), created };
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
        ...(error.details ? { details: error.details } : {}),
      });
    }
  },
});
