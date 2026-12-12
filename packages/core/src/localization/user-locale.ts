import { getRequestLocale } from "../server/request-context.js";
import { getUserSetting } from "../settings/user-settings.js";
import {
  DEFAULT_LOCALE,
  LOCALIZATION_SETTING_KEY,
  SUPPORTED_LOCALES,
  isLocaleCode,
  normalizeLocaleCode,
  normalizeLocalizationPreference,
  type BuiltinLocaleCode,
} from "./shared.js";

/**
 * The language to write server-side messages in: the user's pinned locale, else
 * the locale their UI resolved for this request, which only stands in for a
 * `system` preference (the browser's language, known only to the client), else
 * English.
 */
export async function resolveUserLocale(
  userEmail?: string | null,
): Promise<BuiltinLocaleCode> {
  if (userEmail) {
    const preference = normalizeLocalizationPreference(
      await getUserSetting(userEmail, LOCALIZATION_SETTING_KEY),
    );
    if (preference.locale !== "system") {
      const pinned = normalizeLocaleCode(preference.locale, SUPPORTED_LOCALES);
      return isLocaleCode(pinned) ? pinned : DEFAULT_LOCALE;
    }
  }
  const requested = getRequestLocale();
  return isLocaleCode(requested) ? requested : DEFAULT_LOCALE;
}
