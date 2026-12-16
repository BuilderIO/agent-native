import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "../server/db/index.js";
import { mailInboxThreads } from "../server/db/schema.js";
import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { readDurableThreadMetadata } from "../server/lib/gmail-thread-metadata-cache.js";

export const InboxPreviewsInputSchema = z
  .object({
    accountEmail: z.string().trim().email(),
    threadIds: z.array(z.string().trim().min(1).max(256)).min(1).max(25),
  })
  .strict();

export default defineAction({
  description: "Read transient previews for the active Mail inbox.",
  schema: InboxPreviewsInputSchema,
  http: { method: "POST" },
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ accountEmail, threadIds }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail)
      fail("Sign in to view inbox previews.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    try {
      await requireMail2GmailReadConnection(ownerEmail, accountEmail);
      const cached = await readDurableThreadMetadata({
        ownerEmail,
        accountEmail,
        threadIds,
      });
      const previews: Array<{ threadId: string; snippet: string }> = [];
      const missing: string[] = [];
      for (const threadId of threadIds) {
        const row = cached.get(threadId);
        const snippet =
          row && !row.deleted && row.thread ? row.thread.item.snippet : "";
        if (snippet) previews.push({ threadId, snippet });
        else missing.push(threadId);
      }
      // A thread without a stored snippet stays missing; the background sync
      // is the only Gmail reader. The inbox row carries a snippet when sync
      // stored one.
      if (missing.length) {
        const rows = await getDb()
          .select({
            threadId: mailInboxThreads.threadId,
            snippet: mailInboxThreads.snippet,
          })
          .from(mailInboxThreads)
          .where(
            and(
              eq(mailInboxThreads.ownerEmail, ownerEmail.trim().toLowerCase()),
              eq(
                mailInboxThreads.accountEmail,
                accountEmail.trim().toLowerCase(),
              ),
              inArray(mailInboxThreads.threadId, missing),
            ),
          );
        const bySnippet = new Map(rows.map((r) => [r.threadId, r.snippet]));
        for (const threadId of missing) {
          const snippet = bySnippet.get(threadId);
          if (snippet) previews.push({ threadId, snippet });
        }
      }
      return previews;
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
