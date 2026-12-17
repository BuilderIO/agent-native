import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { readInboxDensityPreference } from "../server/lib/inbox-density-settings.js";

export default defineAction({
  description:
    "Read the current user's mobile inbox density preference; it defaults to condensed.",
  schema: z.object({}),
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // an in-app setting read by the open screen
  run: async () => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to read inbox density settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return readInboxDensityPreference(email);
  },
});
