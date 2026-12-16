import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import { saveMailDraftDeferred } from "../server/lib/mail-draft-deferred.js";
import {
  draftDeferredSchema,
  draftDeferredUpdateSchema,
} from "../shared/mail-draft-deferred.js";

export default defineAction({
  description:
    "Set or clear the Remind me time and Send later time held with a saved Gmail draft so every browser and the agent see the same values. Pass a time or null for each field.",
  schema: draftDeferredUpdateSchema,
  outputSchema: draftDeferredSchema,
  http: { method: "POST" },
  agentTool: true,
  retrySafe: true,
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  persistInBrowser: false,
  run: async ({ accountEmail, draftId, reminder, sendLaterAt }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail)
      fail("Sign in to change a draft's Remind me and Send later times.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    return saveMailDraftDeferred(ownerEmail, accountEmail, draftId, {
      reminder,
      sendLaterAt,
    });
  },
});
