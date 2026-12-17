import { defineAction } from "@agent-native/core/action";

import {
  addSilentPrepBot,
  requireSilentPrepBot,
} from "../server/silent-prep-bot.js";
import {
  silentPrepBotSchema,
  silentPrepBotsSchema,
} from "../shared/silent-prep-bot.js";

export default defineAction({
  description:
    "Add a named custom Calendar prep bot with a unique handle to the current user's list.",
  schema: silentPrepBotSchema,
  outputSchema: silentPrepBotsSchema,
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  retrySafe: true,
  audit: { recordInputs: false },
  run: async (bot, ctx) => {
    const { ownerEmail } = await requireSilentPrepBot(ctx);
    return addSilentPrepBot(ownerEmail, bot);
  },
});
