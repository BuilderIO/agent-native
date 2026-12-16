import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { requireBotWhisper } from "../server/lib/bot-whisper.js";
import { whisperBotSchema } from "../shared/bot-whisper.js";

export default defineAction({
  description: "List the signed-in user's available Private Bot Whisper bots.",
  schema: z.object({}).strict(),
  outputSchema: z.object({ bots: z.array(whisperBotSchema) }),
  http: { method: "GET" },
  mcpTool: "search",
  readOnly: true,
  run: async () => {
    const { bots } = await requireBotWhisper();
    return { bots };
  },
});
