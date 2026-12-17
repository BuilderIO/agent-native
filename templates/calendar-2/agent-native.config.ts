import { defineAgentNativeConfig } from "@agent-native/core/config";

export default defineAgentNativeConfig({
  translations: {
    locales: [
      "en-US",
      "zh-CN",
      "zh-TW",
      "es-ES",
      "fr-FR",
      "de-DE",
      "ja-JP",
      "ko-KR",
      "pt-BR",
      "hi-IN",
      "ar-SA",
      "da-DK",
      "en-GB",
      "es-LA",
      "fi-FI",
      "id-ID",
      "it-IT",
      "nl-NL",
      "no-NO",
      "sv-SE",
      "th-TH",
      "vi-VN",
    ],
  },
  changelog: { enabled: true },
  harness: true,
  themeFamily: { families: ["agent-native"], defaultFamily: "agent-native" },
});
