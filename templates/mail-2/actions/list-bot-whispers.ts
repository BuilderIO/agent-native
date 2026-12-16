import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  listBotWhispers,
  requireBotWhisper,
} from "../server/lib/bot-whisper.js";
import {
  botWhisperSchema,
  botWhisperThreadSchema,
} from "../shared/bot-whisper.js";

export default defineAction({
  description:
    "Read the signed-in user's private bot requests and replies for one Mail conversation.",
  schema: botWhisperThreadSchema.strict(),
  outputSchema: z.object({ whispers: z.array(botWhisperSchema) }),
  http: { method: "POST" },
  mcpTool: "search",
  readOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async (thread) => {
    const { ownerEmail } = await requireBotWhisper();
    return { whispers: await listBotWhispers(ownerEmail, thread) };
  },
});
