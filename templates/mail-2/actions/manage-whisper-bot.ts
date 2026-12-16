import { defineAction, fail } from "@agent-native/core/action";
import { mutateUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import {
  BOT_WHISPER_SETTING,
  MAX_CUSTOM_WHISPER_BOTS,
  parseBotWhisperSettings,
  requireBotWhisper,
  whisperNotFound,
} from "../server/lib/bot-whisper.js";
import {
  botHandleSchema,
  DEFAULT_WHISPER_BOTS,
  whisperBotSchema,
} from "../shared/bot-whisper.js";

export default defineAction({
  description:
    "Add, rename, or remove a personal bot by handle in Private Bot Whisper.",
  schema: z.discriminatedUnion("operation", [
    z.object({ operation: z.literal("save"), bot: whisperBotSchema }).strict(),
    z
      .object({ operation: z.literal("remove"), handle: botHandleSchema })
      .strict(),
  ]),
  outputSchema: z.object({ handle: botHandleSchema }),
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  run: async (input) => {
    const { ownerEmail } = await requireBotWhisper();
    const handle = input.operation === "save" ? input.bot.handle : input.handle;
    if (DEFAULT_WHISPER_BOTS.some((bot) => bot.handle === handle)) {
      fail("Built-in bots cannot be edited.", {
        errorCode: "reserved_bot_handle",
        statusCode: 400,
      });
    }
    await mutateUserSetting(ownerEmail, BOT_WHISPER_SETTING, (current) => {
      const settings = parseBotWhisperSettings(current);
      if (!settings.enabled) whisperNotFound();
      const bots = settings.bots.filter((bot) => bot.handle !== handle);
      if (input.operation === "save") bots.push(input.bot);
      if (bots.length > MAX_CUSTOM_WHISPER_BOTS)
        fail("The personal bot limit has been reached.", {
          errorCode: "bot_limit",
          statusCode: 400,
        });
      return { ...settings, bots };
    });
    return { handle };
  },
});
