import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { listBulkActions } from "../server/lib/bulk-actions-store.js";

export default defineAction({
  description:
    "List the user's bulk actions from the last 7 days, newest first, with the threads each run touched.",
  schema: z.object({}).strict(),
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // lists bulk actions for the open screen
  run: async () => {
    const owner = getRequestUserEmail();
    if (!owner)
      fail("Sign in to read your bulk actions.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    return { actions: await listBulkActions(owner) };
  },
});
