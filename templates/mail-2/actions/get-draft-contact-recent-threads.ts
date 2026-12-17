import { defineAction, fail } from "@agent-native/core/action";
import { readAppStateForCurrentTab } from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { readRecentContactThreads } from "../server/lib/contact-recent-threads.js";
import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { readDurableDraftMetadata } from "../server/lib/gmail-draft-metadata-cache.js";
import { navigationAllowsMailRead } from "../server/lib/mail-selection-guard.js";
import {
  normalizeRecipientAddress,
  splitRecipientList,
} from "../shared/mail-recipient.js";

export default defineAction({
  description:
    "Read cached conversations with a recipient of a saved draft in Mail.",
  schema: z.object({
    accountEmail: z.string().email(),
    draftId: z.string().min(1).max(256),
    contactEmail: z.string().email(),
  }),
  outputSchema: z.object({
    items: z.array(
      z.object({
        id: z.string(),
        threadId: z.string(),
        from: z.string(),
        fromEmail: z.string(),
        participantCount: z.number(),
        messageCount: z.number(),
        subject: z.string(),
        snippet: z.string(),
        date: z.string(),
        isUnread: z.boolean(),
        isStarred: z.boolean(),
        hasAttachments: z.boolean().nullable().optional(),
        labels: z.array(z.string()),
      }),
    ),
  }),
  http: { method: "POST" },
  readOnly: true,
  uiOnly: true,
  agentTool: false,
  mcpTool: false,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ accountEmail, draftId, contactEmail }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to view contact messages.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    if (
      !navigationAllowsMailRead(await readAppStateForCurrentTab("navigation"))
    ) {
      return { items: [] };
    }
    const email = contactEmail.trim().toLowerCase();
    if (email === accountEmail.trim().toLowerCase()) return { items: [] };

    try {
      await requireMail2GmailReadConnection(ownerEmail, accountEmail);
      const drafts = await readDurableDraftMetadata({
        ownerEmail,
        accountEmail,
        draftIds: [draftId],
      });
      const draft = drafts.get(draftId);
      if (
        !draft ||
        !splitRecipientList(draft.to).some(
          (recipient) =>
            normalizeRecipientAddress(recipient).toLowerCase() === email,
        )
      )
        return { items: [] };

      const items = await readRecentContactThreads(
        ownerEmail,
        accountEmail,
        email,
        draft.threadId,
      );
      return navigationAllowsMailRead(
        await readAppStateForCurrentTab("navigation"),
      )
        ? { items }
        : { items: [] };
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
