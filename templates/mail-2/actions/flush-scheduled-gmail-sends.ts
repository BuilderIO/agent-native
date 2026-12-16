import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { sendDueScheduledGmailSends } from "../server/lib/gmail-scheduled-send.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";

export default defineAction({
  description:
    "Send the signed-in user's scheduled Gmail sends that are due. UI-only: the open app calls it so a due send still goes out while background Gmail traffic is paused, because the person's own browser session is the interactive caller.",
  schema: z.object({}).strict(),
  outputSchema: z.object({
    results: z.array(
      z.object({
        id: z.string(),
        status: z.enum(["completed", "retry", "failed"]),
        errorCode: z.string().optional(),
      }),
    ),
  }),
  http: { method: "POST" },
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  audit: { recordInputs: false },
  persistInBrowser: false,
  run: async () => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to send scheduled messages.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    await ensureMail2Database();
    return { results: await sendDueScheduledGmailSends({ ownerEmail }) };
  },
});
