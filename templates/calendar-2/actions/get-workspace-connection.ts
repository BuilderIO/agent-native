import { defineAction } from "@agent-native/core/action";
import { hasWorkspaceProviderOAuthCredentials } from "@agent-native/core/server";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";

export default defineAction({
  mcpTool: false, // Only the workspace connection dialog needs this status.
  description:
    "Read whether the Notion workspace OAuth sign-in is configured before starting a workspace connection. Credentials are never returned.",
  schema: z.object({}),
  outputSchema: z.object({
    oauthConfigured: z.boolean(),
  }),
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  run: async (_args, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail);
    return withCallerOrgContext(userEmail, async () => ({
      oauthConfigured: await hasWorkspaceProviderOAuthCredentials("notion"),
    }));
  },
});
