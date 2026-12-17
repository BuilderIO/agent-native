import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  listSilentPrepBots,
  requireSilentPrepBot,
} from "../server/silent-prep-bot.js";
import { silentPrepBotsSchema } from "../shared/silent-prep-bot.js";

export default defineAction({
  description:
    "List the built-in and current user's custom Calendar prep bots.",
  schema: z.object({}),
  outputSchema: silentPrepBotsSchema,
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false,
  run: async (_args, ctx) => {
    const { ownerEmail } = await requireSilentPrepBot(ctx);
    return listSilentPrepBots(ownerEmail);
  },
});
