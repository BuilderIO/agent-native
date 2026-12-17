import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import { requireSilentPrepBot } from "../server/silent-prep-bot.js";
import { dismissSilentPrepBrief } from "../server/silent-prep-brief-store.js";
import {
  silentPrepBriefSchema,
  silentPrepTargetSchema,
} from "../shared/silent-prep-bot.js";

export default defineAction({
  description:
    "Dismiss the current user's private prep brief or pending request for a Calendar event.",
  schema: silentPrepTargetSchema.extend({
    pendingOnly: z
      .boolean()
      .optional()
      .describe(
        "Cancel only a pending request and keep the previous brief. Defaults to false, which dismisses both.",
      ),
  }),
  outputSchema: silentPrepBriefSchema,
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  retrySafe: true,
  run: async ({ eventId, requestId, pendingOnly }, ctx) => {
    const owner = await requireSilentPrepBot(ctx);
    const brief = await dismissSilentPrepBrief(
      { ...owner, eventId, requestId },
      pendingOnly === true,
    );
    if (!brief) {
      fail("A newer prep request is active for this event.", {
        errorCode: "silent_prep_request_not_current",
        statusCode: 409,
      });
    }
    return brief;
  },
});
