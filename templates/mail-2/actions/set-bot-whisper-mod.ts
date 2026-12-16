import { readMods } from "@agent-native/toolkit/app/house/mods-server";
import { defineAction, fail } from "@agent-native/core/action";
import { mutateUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import {
  BOT_WHISPER_SETTING,
  parseBotWhisperSettings,
  whisperOwner,
} from "../server/lib/bot-whisper.js";

const schema = z.object({ enabled: z.boolean() }).strict();

export default defineAction({
  description:
    "Enable or disable Private Bot Whisper for the signed-in Mail user.",
  schema,
  outputSchema: schema,
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async ({ enabled }) => {
    const ownerEmail = whisperOwner();
    if (enabled && !(await readMods("mail-2", ownerEmail)))
      fail("Mods are off. Turn mods on before turning this one on.", {
        errorCode: "mods_off",
        statusCode: 409,
      });
    await mutateUserSetting(ownerEmail, BOT_WHISPER_SETTING, (current) => ({
      ...parseBotWhisperSettings(current),
      enabled,
    }));
    return { enabled };
  },
});
