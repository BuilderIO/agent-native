import { getRequestLocale } from "../server/request-context.js";
import { getUserSetting } from "../settings/user-settings.js";
import {
  DEFAULT_LOCALE,
  LOCALIZATION_SETTING_KEY,
  isLocaleCode,
  normalizeLocalizationPreference,
  type BuiltinLocaleCode,
} from "./shared.js";

/**
 * The language to write server-side messages in: the user's pinned locale, else
 * the locale their UI resolved for this request (a `system` preference follows
 * the browser, which only the client knows), else English.
 */
export async function resolveUserLocale(
  userEmail?: string | null,
): Promise<BuiltinLocaleCode> {
  if (userEmail) {
    const preference = normalizeLocalizationPreference(
      await getUserSetting(userEmail, LOCALIZATION_SETTING_KEY),
    );
    if (isLocaleCode(preference.locale)) return preference.locale;
  }
  const requested = getRequestLocale();
  return isLocaleCode(requested) ? requested : DEFAULT_LOCALE;
}
