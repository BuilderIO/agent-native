import type { AgentWebPage } from "../../../core/src/agent-web/index";
import { sitePathForLocale, type DocsLocale } from "../components/docs-locale";
import { alternatives } from "../components/store-site/store-alternatives-data";
import { comparisonPage } from "../components/store-site/store-comparison";
import { isLinuxOnly } from "../components/store-site/store-content";
import { storeDownloadHash } from "../components/store-site/store-destination";
import { isModIndexable } from "../components/store-site/store-mod-details";
import { modName } from "../components/store-site/store-mods-copy";
import { storeModPath } from "../components/store-site/store-pages";
import { storeMessages as messages } from "./store-messages.server";

export function buildAlternativesPages(
  enabled: string | undefined,
): AgentWebPage[] {
  if (enabled === "false") return [];
  return Object.entries(messages).flatMap(([key, { store }]) => {
    const locale = key as DocsLocale;
    const url = (path: string) =>
      "https://www.agent-native.com" + sitePathForLocale(path, locale);
    return [undefined, ...alternatives].map((guide) => {
      const { title, description, path, items, tasks, decision, primaryId } =
        comparisonPage(locale, messages[locale], guide);
      const download = isLinuxOnly(primaryId)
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
          ...(decision
            ? [
                "## " + decision.test,
                decision.trial,
                "",
                decision.cost,
                "[" + decision.source + "](" + decision.url + ")",
                "",
                "## " + decision.customize,
                decision.example,
                "",
              ]
            : []),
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
          ...tasks.map(({ host, mod, summary }) => {
            const name = modName(mod.id);
            const label = isModIndexable(mod)
              ? `[${name}](${url(storeModPath(mod))})`
              : name;
            return `- ${host} · ${label} · ${summary}`;
          }),
          "",
          "[" +
            download +
            "](" +
            url("/download") +
            (guide ? storeDownloadHash({ type: "app", id: primaryId }) : "") +
            ")",
          "",
        ].join("\n"),
      };
    });
  });
}
