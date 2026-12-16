import { defineAction, fail } from "@agent-native/core/action";
import { readAppStateForCurrentTab } from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { readContactProfile } from "../server/lib/contact-profile.js";
import {
  GmailReadError,
  requireMail2ContactsAccess,
} from "../server/lib/gmail-connection.js";
import { navigationAllowsMailRead } from "../server/lib/mail-selection-guard.js";
import {
  ContactProfileResultSchema,
  type ContactProfileResult,
} from "../shared/contact-profile.js";

async function assertThreadSelected(threadId: string) {
  const [navigation, selection] = await Promise.all([
    readAppStateForCurrentTab("navigation"),
    readAppStateForCurrentTab("mail-selection"),
  ]);
  if (
    !navigationAllowsMailRead(navigation) ||
    selection?.selectedThreadId !== threadId
  ) {
    fail("Select a conversation before viewing contact details.", {
      errorCode: "mail_thread_not_selected",
      statusCode: 409,
    });
  }
}

async function assertMailDestination() {
  const navigation = await readAppStateForCurrentTab("navigation");
  if (!navigationAllowsMailRead(navigation)) {
    fail("Open Mail before viewing contact details.", {
      errorCode: "mail_thread_not_selected",
      statusCode: 409,
    });
  }
}

export default defineAction({
  description:
    "Read the Google Contacts details (photo, role, location, phone, links, bio) saved for the contact the user has open in Mail's right-hand contact panel. Call view-screen first: openContact.email is the address to pass as contactEmail (and openContact.threadId, when set, as threadId) so you read the contact the user is viewing. When the user is composing a new message, omit threadId and the card follows the first To recipient. Returns scope_required until the Gmail connection also holds the Google Contacts scopes.",
  schema: z.object({
    accountEmail: z.string().email(),
    // Omitted while composing a new message: the card then follows the To
    // recipient and there is no selected conversation to bind the read to.
    threadId: z.string().min(1).max(256).optional(),
    contactEmail: z.string().email(),
  }),
  outputSchema: ContactProfileResultSchema,
  http: { method: "POST" },
  readOnly: true,
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  },
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({
    accountEmail,
    threadId,
    contactEmail,
  }): Promise<ContactProfileResult> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to view contact details.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    if (threadId) await assertThreadSelected(threadId);
    else await assertMailDestination();
    try {
      const access = await requireMail2ContactsAccess(ownerEmail, accountEmail);
      const result = await readContactProfile(
        access,
        contactEmail.trim().toLowerCase(),
      );
      // The selection can move while the provider answers; never hand one
      // conversation's contact details to another.
      if (threadId) await assertThreadSelected(threadId);
      return result;
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
        ...(error instanceof GmailReadError && error.details
          ? { details: error.details }
          : {}),
      });
    }
  },
});
