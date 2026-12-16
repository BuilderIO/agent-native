import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import { readMailDraftDeferred } from "../server/lib/mail-draft-deferred.js";
import {
  draftDeferredInputSchema,
  draftDeferredSchema,
} from "../shared/mail-draft-deferred.js";

export default defineAction({
  description:
    "Read the Remind me time and Send later time held with a saved Gmail draft. The values survive across browsers and are visible to the agent.",
  schema: draftDeferredInputSchema,
  outputSchema: draftDeferredSchema,
  http: { method: "GET" },
  readOnly: true,
  agentTool: true,
  mcpTool: false,
  persistInBrowser: false,
  userTurn: "read",
  run: async ({ accountEmail, draftId }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail)
      fail("Sign in to read a draft's Remind me and Send later times.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    return readMailDraftDeferred(ownerEmail, accountEmail, draftId);
  },
});
