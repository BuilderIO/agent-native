import { defineAction, defineActionErrors } from "@agent-native/core/action";
import {
  getRequestUserEmail,
  hasWorkspaceProviderOAuthCredentials,
} from "@agent-native/core/server";
import { z } from "zod";

const errors = defineActionErrors("unauthenticated");

export default defineAction({
  description:
    "Check whether this workspace can start Google Calendar sign-in.",
  schema: z.object({}).strict(),
  outputSchema: z.object({ configured: z.boolean() }),
  errors,
  http: { method: "GET" },
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  persistInBrowser: false,
  run: async () => {
    if (!getRequestUserEmail()) {
      return errors.noWrite(
        "Sign in to check Calendar setup.",
        "unauthenticated",
        {
          statusCode: 401,
        },
      );
    }
    return {
      configured: await hasWorkspaceProviderOAuthCredentials("google_calendar"),
    };
  },
});
