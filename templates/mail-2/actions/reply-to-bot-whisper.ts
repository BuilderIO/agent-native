import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { replyToBotWhisper } from "../server/lib/bot-whisper.js";

export default defineAction({
  description:
    "Save the plain-text answer or draft on the private whisper for this agent turn. Supply only the text the user should see in the card.",
  schema: z.object({ reply: z.string().trim().min(1).max(8000) }).strict(),
  outputSchema: z.object({ id: z.string().uuid() }),
  http: false,
  agentTool: true,
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ reply }) => await replyToBotWhisper(reply),
});
