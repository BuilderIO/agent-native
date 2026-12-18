import type { AgentWebPage } from "../../../core/src/agent-web/index";
import { sitePathForLocale, type DocsLocale } from "../components/docs-locale";
import { alternatives } from "../components/store-site/store-alternatives-data";
import { comparisonPage } from "../components/store-site/store-comparison";
import { isLinuxOnly } from "../components/store-site/store-content";
import { modName, modSummary } from "../components/store-site/store-mods-copy";
import { modsForApp } from "../components/store-site/store-mods-data";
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

const messages = {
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
} satisfies Record<DocsLocale, Pick<typeof en, "store" | "alternatives">>;

export function buildAlternativesPages(
  enabled: string | undefined,
): AgentWebPage[] {
  if (enabled === "false") return [];
  return Object.entries(messages).flatMap(([key, { store }]) => {
    const locale = key as DocsLocale;
    const url = (path: string) =>
      "https://www.agent-native.com" + sitePathForLocale(path, locale);
    return [undefined, ...alternatives].map((guide) => {
      const { title, description, path, questions, items } = comparisonPage(
        locale,
        messages[locale],
        guide,
      );
      const download = isLinuxOnly(guide?.apps[0].id)
        ? messages[locale].downloadPage.platforms.linux.primary
        : store.download;
      return {
        title,
        path: sitePathForLocale(path, locale),
        description,
        markdown: [
          "# " + title,
          "",
          description,
          "",
          ...items.map(
            (item) =>
              "- [" +
              item.name +
              "](" +
              url(item.path) +
              ") · " +
              item.description +
              (item.source
                ? " [" + store.source + "](" + item.source + ")"
                : "") +
              (item.features?.map((feature) => "\n  - " + feature).join("") ??
                ""),
          ),
          ...(locale === "en-US" && guide
            ? guide.apps.flatMap((app) =>
                modsForApp(app.id).map(
                  (mod) =>
                    "- " +
                    app.name +
                    " · " +
                    modName(mod.id) +
                    " · " +
                    modSummary(mod.id),
                ),
              )
            : []),
          ...questions.flatMap(({ q, a }) => ["", "## " + q, "", a]),
          "",
          "[" + download + "](" + url("/download") + ")",
          "",
        ].join("\n"),
      };
    });
  });
}
