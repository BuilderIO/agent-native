import {
  type AgentNativeI18nCatalog,
  type LocaleCode,
} from "@agent-native/core/client/i18n";

import enUS, { type PluralLocaleMessages } from "./en-US";
import { registerLocaleModBenefits } from "../components/store-site/store-mod-benefits";

type ListingTranslation = {
  overview?: string;
  features: Record<string, string>;
};

async function loadLocale(
  locale: LocaleCode,
  module: Promise<{
    default: PluralLocaleMessages;
    about: { units: Record<string, { t: string }> };
    modBenefits?: { units: Record<string, { t: string }> };
  }>,
) {
  const {
    default: messages,
    about: { units },
    modBenefits,
  } = await module;
  if (modBenefits?.units) {
    registerLocaleModBenefits(locale, modBenefits.units);
  }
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
  "zh-CN": () => loadLocale("zh-CN", import("./zh-CN")),
  "zh-TW": () => loadLocale("zh-TW", import("./zh-TW")),
  "es-ES": () => loadLocale("es-ES", import("./es-ES")),
  "fr-FR": () => loadLocale("fr-FR", import("./fr-FR")),
  "de-DE": () => loadLocale("de-DE", import("./de-DE")),
  "ja-JP": () => loadLocale("ja-JP", import("./ja-JP")),
  "ko-KR": () => loadLocale("ko-KR", import("./ko-KR")),
  "pt-BR": () => loadLocale("pt-BR", import("./pt-BR")),
  "hi-IN": () => loadLocale("hi-IN", import("./hi-IN")),
  "ar-SA": () => loadLocale("ar-SA", import("./ar-SA")),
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
