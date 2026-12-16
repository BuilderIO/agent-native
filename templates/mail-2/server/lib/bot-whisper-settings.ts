import { getUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { whisperBotSchema } from "../../shared/bot-whisper.js";
import { MAIL_BOT_WHISPER } from "../../shared/feature-flags.js";

export const BOT_WHISPER_SETTING = MAIL_BOT_WHISPER.key;
export const MAX_CUSTOM_WHISPER_BOTS = 20;

const botWhisperSettingsSchema = z.object({
  enabled: z.boolean(),
  bots: z.array(whisperBotSchema).max(MAX_CUSTOM_WHISPER_BOTS),
});

export function parseBotWhisperSettings(value: Record<string, unknown> | null) {
  return value === null
    ? { enabled: false, bots: [] }
    : botWhisperSettingsSchema.parse(value);
}

export async function readBotWhisperSettings(ownerEmail: string) {
  return parseBotWhisperSettings(
    await getUserSetting(ownerEmail, BOT_WHISPER_SETTING),
  );
}
