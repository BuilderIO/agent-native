import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { disconnectMail2GmailAccount } from "../server/lib/gmail-connection.js";

export default defineAction({
  description:
    "Disconnect a Gmail mailbox from Mail so it stops reading, writing, and listing that account. The Google account is not deleted and Mail can connect it again later.",
  schema: z.object({
    accountEmail: z
      .string()
      .trim()
      .toLowerCase()
      .email()
      .describe("Email address of the connected mailbox to disconnect."),
  }),
  outputSchema: z.object({
    accountEmail: z.string(),
    disconnected: z.literal(true),
  }),
  http: { method: "POST" },
  agentTool: true,
  mcpTool: false,
  needsApproval: true,
  allowPersistentApproval: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: true,
    openWorldHint: false,
  },
  persistInBrowser: false,
  run: async ({ accountEmail }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to disconnect a mailbox.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const disconnected = await disconnectMail2GmailAccount(
      ownerEmail,
      accountEmail,
    );
    if (!disconnected) {
      fail("That mailbox is not connected to Mail.", {
        errorCode: "gmail_connection_unavailable",
        statusCode: 404,
      });
    }
    return { accountEmail, disconnected: true as const };
  },
});
