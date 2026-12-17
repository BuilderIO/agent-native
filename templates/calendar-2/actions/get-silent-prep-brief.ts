import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { requireSilentPrepBot } from "../server/silent-prep-bot.js";
import { getSilentPrepBrief } from "../server/silent-prep-brief-store.js";
import {
  silentPrepBriefSchema,
  silentPrepEventIdSchema,
} from "../shared/silent-prep-bot.js";

export default defineAction({
  description:
    "Read the current user's private prep brief or pending request for one saved Calendar event.",
  schema: z.object({ eventId: silentPrepEventIdSchema }),
  outputSchema: silentPrepBriefSchema,
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  mcpTool: false,
  run: async ({ eventId }, ctx) =>
    getSilentPrepBrief({
      ...(await requireSilentPrepBot(ctx)),
      eventId,
    }),
});
