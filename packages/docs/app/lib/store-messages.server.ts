import type { DocsLocale } from "../components/docs-locale";
import ar from "../i18n/ar-SA";
import de from "../i18n/de-DE";
import en from "../i18n/en-US";
import es from "../i18n/es-ES";
import fr from "../i18n/fr-FR";
import hi from "../i18n/hi-IN";
import ja from "../i18n/ja-JP";
import ko from "../i18n/ko-KR";
import pt from "../i18n/pt-BR";
import zh from "../i18n/zh-CN";
import tw from "../i18n/zh-TW";

export const storeMessages = {
  "en-US": en,
  "de-DE": de,
  "ar-SA": ar,
  "fr-FR": fr,
  "es-ES": es,
  "hi-IN": hi,
  "ja-JP": ja,
  "ko-KR": ko,
  "pt-BR": pt,
  "zh-CN": zh,
  "zh-TW": tw,
} satisfies Record<
  DocsLocale,
  Pick<typeof en, "store" | "alternatives" | "templateLanding">
>;
