import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError, getGmailThread } from "../server/lib/gmail-inbox.js";
import { assertMailLocalFirstEnabled } from "../server/lib/mail-local-first-flag.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";
import type {
  InboxThreadDetailResult,
  PrefetchMailThreadSkipped,
} from "../shared/thread-detail.js";

export const PrefetchMailThreadInputSchema = z
  .object({
    accountEmail: z
      .string()
      .trim()
      .email()
      .transform((email) => email.toLowerCase()),
    threadId: z.string().trim().min(1).max(256),
    connectionId: z.string().min(1).max(256),
  })
  .strict();

export default defineAction({
  description:
    "Prefetch one downloaded Gmail conversation's messages into the active Mail UI's browser cache, so opening it renders with no network read. Called by the local cache for the top inbox rows and the open thread's neighbours; bodies return to the UI only and are never stored server-side.",
  schema: PrefetchMailThreadInputSchema,
  http: { method: "POST" },
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async (
    { accountEmail, threadId, connectionId },
    context,
  ): Promise<InboxThreadDetailResult | PrefetchMailThreadSkipped> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to prefetch this conversation.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    await assertMailLocalFirstEnabled(context);
    try {
      await ensureMail2Database();
      return await getGmailThread({
        ownerEmail,
        accountEmail,
        threadId,
        expectedConnectionId: connectionId,
        requireDownloaded: true,
      });
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      // The mailbox is syncing in the background, so this speculative read is
      // refused on purpose. Nothing failed: skip it and the reader fetches the
      // body when the person opens the conversation.
      if (error.errorCode === "gmail_background_deferred")
        return { skipped: "budget", threadId };
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
        ...(error.details ? { details: error.details } : {}),
      });
    }
  },
});
