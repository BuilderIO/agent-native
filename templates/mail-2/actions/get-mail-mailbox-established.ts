import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { hasEstablishedMailbox } from "../server/lib/mail-mailbox-established.js";

export default defineAction({
  description:
    "Whether any known Mail account has finished split setup. First-run setup does not open for a completed account. Reads saved setup without a provider request and works while Gmail is paused.",
  schema: z.object({}).strict(),
  outputSchema: z.object({ established: z.boolean() }),
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // an in-app setting read by the open screen
  run: async () => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail)
      fail("Sign in to read your Mail setup.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    return { established: await hasEstablishedMailbox(ownerEmail) };
  },
});
