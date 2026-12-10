import {
  SUPPORTED_LOCALES,
  resolveLocaleFromCandidates,
  type BuiltinLocaleCode,
} from "../localization/shared.js";

export function browserLanguageCandidates(): string[] {
  if (typeof navigator === "undefined") return [];
  const { languages, language } = navigator as Partial<Navigator>;
  return languages?.length ? [...languages] : language ? [language] : [];
}

/** The built-in locale a `system` preference resolves to; undefined without a browser. */
export function resolveBrowserLocale(): BuiltinLocaleCode | undefined {
  const candidates = browserLanguageCandidates();
  return candidates.length
    ? (resolveLocaleFromCandidates(
        candidates,
        SUPPORTED_LOCALES,
      ) as BuiltinLocaleCode)
    : undefined;
}
