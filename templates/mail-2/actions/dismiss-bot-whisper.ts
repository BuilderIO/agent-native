import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  dismissBotWhisper,
  requireBotWhisper,
} from "../server/lib/bot-whisper.js";
import { botWhisperThreadSchema } from "../shared/bot-whisper.js";

export default defineAction({
  description:
    "Delete a private bot whisper from the signed-in user's conversation.",
  schema: botWhisperThreadSchema.extend({ id: z.string().uuid() }).strict(),
  outputSchema: z.object({ id: z.string().uuid() }),
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  run: async ({ id, ...thread }) => {
    const { ownerEmail } = await requireBotWhisper();
    return await dismissBotWhisper(ownerEmail, thread, id);
  },
});
