import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { readLastUsedMailAccount } from "../server/lib/mail-last-account.js";

export default defineAction({
  description: "Read the signed-in user's most recently used Mail account.",
  schema: z.object({}).strict(),
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // an in-app setting read by the open screen
  run: async () => {
    const owner = getRequestUserEmail();
    if (!owner)
      fail("Sign in to restore your Mail account.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    return readLastUsedMailAccount(owner);
  },
});
