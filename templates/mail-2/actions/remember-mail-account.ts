import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { rememberMailAccount } from "../server/lib/mail-last-account.js";

export default defineAction({
  description:
    "Remember the signed-in user's selected Mail account for their next visit. Use after navigate with accountEmail to make that mailbox the account Mail restores on the next load.",
  schema: z.object({ accountEmail: z.string().email() }).strict(),
  http: { method: "POST" },
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  persistInBrowser: false,
  retrySafe: true,
  run: async ({ accountEmail }) => {
    const owner = getRequestUserEmail();
    if (!owner)
      fail("Sign in to remember your Mail account.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    return rememberMailAccount(owner, accountEmail);
  },
});
