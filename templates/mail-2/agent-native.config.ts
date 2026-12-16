import { defineAgentNativeConfig } from "@agent-native/core";

export default defineAgentNativeConfig({
  translations: {
    locales: [
      "en-US",
      "de-DE",
      "es-ES",
      "fr-FR",
      "hi-IN",
      "ja-JP",
      "ko-KR",
      "pt-BR",
      "zh-CN",
      "zh-TW",
      "ar-SA",
    ],
  },
  changelog: { enabled: true },
  themeFamily: { families: ["agent-native"], defaultFamily: "agent-native" },
});
