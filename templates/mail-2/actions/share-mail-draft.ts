import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { getGmailDraft } from "../server/lib/gmail-draft-list.js";
import { GmailReadError, getGmailThread } from "../server/lib/gmail-inbox.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";
import { sharedConversationLink } from "../server/lib/shared-conversation-link.js";
import {
  buildSharedConversationSnapshot,
  ensureShare,
} from "../server/lib/shared-conversations.js";

export default defineAction({
  description:
    "Share a Gmail draft by link, optionally together with its conversation. Stores a bounded plain-text snapshot of the conversation plus the draft text and returns the link (token, path, url). Calling it again for the same draft returns the same link and refreshes the draft text. Stop with unshare-mail-draft.",
  schema: z
    .object({
      accountEmail: z.string().email(),
      threadId: z.string().min(1).max(256).optional(),
      draftId: z.string().min(1).max(512),
      subject: z.string().max(10_000).default(""),
      to: z.string().max(10_000).default(""),
      body: z.string().max(250_000),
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
  run: async ({
    accountEmail,
    threadId,
    draftId,
    subject,
    to,
    body,
    participants,
  }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to share a draft.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      await ensureMail2Database();
      const messages = threadId
        ? (await getGmailThread({ ownerEmail, accountEmail, threadId }))
            .messages
        : [];
      const draftThreadId =
        threadId ??
        (
          await getGmailDraft({
            ownerEmail,
            accountEmail,
            draftId,
            metadataOnly: true,
          })
        ).threadId;
      if (!draftThreadId) {
        fail("Gmail did not return a thread ID for this draft.", {
          errorCode: "gmail_invalid_response",
          statusCode: 502,
        });
      }
      const { record, created } = await ensureShare({
        ownerEmail,
        accountEmail,
        kind: "draft",
        threadId: draftThreadId,
        targetId: draftId,
        snapshot: buildSharedConversationSnapshot({
          messages,
          draft: { subject, to, body, fromEmail: accountEmail },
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
