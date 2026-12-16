import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { demoModeSettingsSchema } from "@agent-native/toolkit/app/house/demo-mode";
import { z } from "zod";

import { mailDemoModeStore } from "../server/lib/mail-demo-mode.js";

export default defineAction({
  description:
    "Read whether Demo mode is on and what it hides: the instructions and the alwaysHide and neverHide lists. Change them with manage-demo-mode.",
  schema: z.object({}),
  outputSchema: demoModeSettingsSchema,
  http: { method: "GET" },
  readOnly: true,
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  persistInBrowser: false,
  run: async () => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to use Demo mode.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return mailDemoModeStore(ownerEmail).read();
  },
});
