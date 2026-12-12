import {
  SUPPORTED_LOCALES,
  resolveLocaleFromCandidates,
} from "../localization/shared.js";

let publishedLocale: string | undefined;

export function browserLanguageCandidates(): string[] {
  if (typeof navigator === "undefined") return [];
  const { languages, language } = navigator as Partial<Navigator>;
  return languages?.length ? [...languages] : language ? [language] : [];
}

/** Called by I18nProvider with the locale it resolved, so requests carry what the user reads. */
export function publishUiLocale(locale: string): void {
  if (typeof window === "undefined") return;
  publishedLocale = locale;
}

/** The provider's resolved locale; without a provider, the browser's best built-in match. */
export function getUiLocale(): string | undefined {
  if (publishedLocale) return publishedLocale;
  const candidates = browserLanguageCandidates();
  return candidates.length
    ? resolveLocaleFromCandidates(candidates, SUPPORTED_LOCALES)
    : undefined;
}

export function resetUiLocaleForTests(): void {
  publishedLocale = undefined;
}
