import { createToolkitI18nCatalog } from "@agent-native/toolkit/app/i18n";

import enUS from "./en-US";

export const calendarFullyTranslatedLocales = [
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
] as const;

export const calendarTranslatedLocales = [
  ...calendarFullyTranslatedLocales,
  "da-DK",
  "en-GB",
  "fi-FI",
  "id-ID",
  "it-IT",
  "nl-NL",
  "no-NO",
  "sv-SE",
  "th-TH",
  "vi-VN",
] as const;

export const calendarLocales = [
  ...calendarFullyTranslatedLocales,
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
] as const;

export const i18nCatalog = createToolkitI18nCatalog({
  messages: enUS,
  locales: [
    {
      code: "da-DK",
      englishName: "Danish",
      nativeName: "Dansk",
      dir: "ltr",
    },
    {
      code: "en-GB",
      englishName: "English (UK)",
      nativeName: "English (UK)",
      dir: "ltr",
    },
    {
      code: "es-LA",
      englishName: "Spanish (Latin America)",
      nativeName: "Español (Latinoamérica)",
      dir: "ltr",
    },
    {
      code: "fi-FI",
      englishName: "Finnish",
      nativeName: "Suomi",
      dir: "ltr",
    },
    {
      code: "id-ID",
      englishName: "Indonesian",
      nativeName: "Bahasa Indonesia",
      dir: "ltr",
    },
    {
      code: "it-IT",
      englishName: "Italian",
      nativeName: "Italiano",
      dir: "ltr",
    },
    {
      code: "nl-NL",
      englishName: "Dutch",
      nativeName: "Nederlands",
      dir: "ltr",
    },
    {
      code: "no-NO",
      englishName: "Norwegian",
      nativeName: "Norsk",
      dir: "ltr",
    },
    {
      code: "sv-SE",
      englishName: "Swedish",
      nativeName: "Svenska",
      dir: "ltr",
    },
    {
      code: "th-TH",
      englishName: "Thai",
      nativeName: "ไทย",
      dir: "ltr",
    },
    {
      code: "vi-VN",
      englishName: "Vietnamese",
      nativeName: "Tiếng Việt",
      dir: "ltr",
    },
  ],
  supportedLocales: calendarLocales,
  restrictToCatalogLocales: true,
  localeLoaders: {
    "zh-CN": () => import("./zh-CN"),
    "zh-TW": () => import("./zh-TW"),
    "es-ES": () => import("./es-ES"),
    "fr-FR": () => import("./fr-FR"),
    "de-DE": () => import("./de-DE"),
    "ja-JP": () => import("./ja-JP"),
    "ko-KR": () => import("./ko-KR"),
    "pt-BR": () => import("./pt-BR"),
    "hi-IN": () => import("./hi-IN"),
    "ar-SA": () => import("./ar-SA"),
    "da-DK": () => import("../lib/calendar-locale-overrides/da-DK"),
    "en-GB": () => import("../lib/calendar-locale-overrides/en-GB"),
    "es-LA": () => import("../lib/calendar-locale-overrides/es-LA"),
    "fi-FI": () => import("../lib/calendar-locale-overrides/fi-FI"),
    "id-ID": () => import("../lib/calendar-locale-overrides/id-ID"),
    "it-IT": () => import("../lib/calendar-locale-overrides/it-IT"),
    "nl-NL": () => import("../lib/calendar-locale-overrides/nl-NL"),
    "no-NO": () => import("../lib/calendar-locale-overrides/no-NO"),
    "sv-SE": () => import("../lib/calendar-locale-overrides/sv-SE"),
    "th-TH": () => import("../lib/calendar-locale-overrides/th-TH"),
    "vi-VN": () => import("../lib/calendar-locale-overrides/vi-VN"),
  },
});
