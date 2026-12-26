import {
  type AgentNativeI18nCatalog,
  type LocaleCode,
} from "@agent-native/core/client/i18n";

import enUS, { type PluralLocaleMessages } from "./en-US";

type ListingTranslation = {
  overview?: string;
  features: Record<string, string>;
};

async function loadLocale(
  module: Promise<{
    default: PluralLocaleMessages;
    about: { units: Record<string, { t: string }> };
  }>,
) {
  const {
    default: messages,
    about: { units },
  } = await module;
  const listings: Partial<Record<string, ListingTranslation>> = {};
  for (const [key, { t }] of Object.entries(units)) {
    const match = /^app:([a-z0-9-]+):(overview|features\.(\d+))$/.exec(key);
    if (!match?.[1] || !t) continue;
    const listing = (listings[match[1]] ??= { features: {} });
    if (match[3]) listing.features[match[3]] = t;
    else listing.overview = t;
  }
  for (const [id, entry] of Object.entries(messages.store.listing)) {
    const translated = listings[id];
    listings[id] = {
      ...entry,
      features: {
        ...translated?.features,
        ...("features" in entry ? entry.features : {}),
      },
    };
  }
  return {
    ...messages,
    store: {
      ...messages.store,
      listing: { ...messages.store.listing, ...listings },
    },
  };
}

const localeLoaders: Partial<
  Record<LocaleCode, () => Promise<PluralLocaleMessages>>
> = {
  "zh-CN": () => loadLocale(import("./zh-CN")),
  "zh-TW": () => loadLocale(import("./zh-TW")),
  "es-ES": () => loadLocale(import("./es-ES")),
  "fr-FR": () => loadLocale(import("./fr-FR")),
  "de-DE": () => loadLocale(import("./de-DE")),
  "ja-JP": () => loadLocale(import("./ja-JP")),
  "ko-KR": () => loadLocale(import("./ko-KR")),
  "pt-BR": () => loadLocale(import("./pt-BR")),
  "hi-IN": () => loadLocale(import("./hi-IN")),
  "ar-SA": () => loadLocale(import("./ar-SA")),
};

export const docsI18nCatalog = {
  namespace: "docs",
  sourceLocale: "en-US",
  messages: enUS,
  loadMessages: async (locale) => localeLoaders[locale]?.() ?? null,
} satisfies AgentNativeI18nCatalog;

export async function loadDocsMessages(locale: LocaleCode) {
  if (locale === docsI18nCatalog.sourceLocale) return docsI18nCatalog.messages;
  return localeLoaders[locale]?.() ?? null;
}
