import type { BuiltinLocaleCode } from "@agent-native/core/client/i18n";

const enUS = {
  sectionApps: "Apps",
};

export type MvpMentionsMessages = Record<keyof typeof enUS, string>;

export const mvpMentionsMessages = {
  "en-US": enUS,
  "zh-CN": { sectionApps: "应用" },
  "zh-TW": { sectionApps: "應用程式" },
  "es-ES": { sectionApps: "Apps" },
  "fr-FR": { sectionApps: "Applications" },
  "de-DE": { sectionApps: "Apps" },
  "ja-JP": { sectionApps: "アプリ" },
  "ko-KR": { sectionApps: "앱" },
  "pt-BR": { sectionApps: "Apps" },
  "hi-IN": { sectionApps: "ऐप्स" },
  "ar-SA": { sectionApps: "التطبيقات" },
} satisfies Record<BuiltinLocaleCode, MvpMentionsMessages>;
