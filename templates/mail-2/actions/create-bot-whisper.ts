import { randomUUID } from "node:crypto";

import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import {
  createBotWhisper,
  requireBotWhisper,
} from "../server/lib/bot-whisper.js";
import {
  botWhisperSchema,
  botWhisperThreadSchema,
  parseBotWhisper,
} from "../shared/bot-whisper.js";
import { SAMPLE_MAIL_ACCOUNT } from "../shared/sample-mail.js";

export default defineAction({
  description:
    "Save a private bot request for a conversation and return its ID for an in-app agent chat turn.",
  schema: botWhisperThreadSchema
    .extend({ text: z.string().trim().min(1).max(4000) })
    .strict(),
  outputSchema: z.object({ ...botWhisperSchema.shape, urlPath: z.string() }),
  agentTool: false,
  mcpTool: false,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ text, ...thread }) => {
    const { ownerEmail, bots } = await requireBotWhisper();
    const parsed = parseBotWhisper(text);
    const bot = bots.find(({ handle }) => handle === parsed?.handle);
    if (!parsed || !bot)
      fail("Choose a bot and enter a request.", {
        errorCode: "invalid_bot_whisper",
        statusCode: 400,
      });
    const saved = await createBotWhisper({
      ...thread,
      id: randomUUID(),
      ownerEmail,
      botName: bot.name,
      botHandle: bot.handle,
      prompt: parsed.prompt,
      createdAt: Date.now(),
    });
    return {
      ...saved,
      urlPath: `/home?${new URLSearchParams({ selected: thread.threadId, thread: thread.threadId, ...(thread.accountEmail === SAMPLE_MAIL_ACCOUNT ? { sample: "1" } : { account: thread.accountEmail }) })}`,
    };
  },
});
