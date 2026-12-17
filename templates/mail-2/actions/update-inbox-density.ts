import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { saveInboxDensityPreference } from "../server/lib/inbox-density-settings.js";
import { INBOX_DENSITIES } from "../shared/inbox-density.js";

export default defineAction({
  description:
    "Set the current user's mobile inbox density to condensed or minimal.",
  schema: z
    .object({
      density: z
        .enum(INBOX_DENSITIES)
        .describe('Inbox density: "condensed" or "minimal".'),
    })
    .strict(),
  agentTool: true,
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app setting
  run: async ({ density }) => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to change inbox density settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return saveInboxDensityPreference(email, density);
  },
});
