import { defineAction, defineActionErrors } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { adoptMail2GmailConnections } from "../server/lib/gmail-connection.js";

const errors = defineActionErrors("unauthenticated");

export default defineAction({
  description:
    "Let Mail use a Gmail connection the signed-in user already approved through a combined Google consent, such as connecting Calendar, so Mail does not ask them to connect Gmail again.",
  schema: z.object({}).strict(),
  outputSchema: z.object({ adopted: z.array(z.string()) }),
  errors,
  http: { method: "POST" },
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  retrySafe: true,
  run: async () => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      return errors.noWrite("Sign in to use Gmail.", "unauthenticated", {
        statusCode: 401,
      });
    }
    return { adopted: await adoptMail2GmailConnections(ownerEmail) };
  },
});
