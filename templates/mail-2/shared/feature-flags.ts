import { defineFeatureFlag } from "@agent-native/core/feature-flags/registry";

export const MAIL_BOT_WHISPER = defineFeatureFlag({
  key: "mail-2.bot-whisper",
  displayName: "Private Bot Whisper",
  description: "Ask a bot for a private reply inside a Mail conversation.",
});
