import type { AgentWebPage } from "../../../core/src/agent-web/index";
import { sitePathForLocale, type DocsLocale } from "../components/docs-locale";
import { alternatives } from "../components/store-site/store-alternatives-data";
import { comparisonPage } from "../components/store-site/store-comparison";
import { isLinuxOnly } from "../components/store-site/store-content";
import { storeDownloadHash } from "../components/store-site/store-destination";
import { isModIndexable } from "../components/store-site/store-mod-details";
import { modName } from "../components/store-site/store-mods-copy";
import { storeModPath } from "../components/store-site/store-pages";
import { comparisonTrial } from "../components/store-site/store-trial-data";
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
      const trial =
        guide && locale === "en-US" ? comparisonTrial(guide.slug) : undefined;
      const diagram = messages[locale].alternatives.diagram;
      const sample = (label: string, file: string) =>
        `[${label}](https://www.agent-native.com/store-preview/samples/${file})`;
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
          ...(guide?.slug === "tldraw"
            ? [
                "## " + diagram.test,
                diagram.steps,
                sample(diagram.original, "bug-triage.excalidraw"),
                sample(diagram.imported, "bug-triage.tldr"),
                "",
                "## " + diagram.colors,
                diagram.fix,
                "#D0EBFF → #A5D8FF · #E5DBFF → #EEBEFA · #C3FAE8 → #B2F2BB",
                sample(
                  "bug-triage-palette.excalidraw",
                  "bug-triage-palette.excalidraw",
                ),
                sample("bug-triage-palette.tldr", "bug-triage-palette.tldr"),
                diagram.method,
                "",
              ]
            : []),
          ...(trial
            ? [
                "## " + trial.heading,
                trial.instructions,
                trial.text ?? "",
                trial.check,
                ...trial.samples.map(([label, file]) => sample(label, file)),
                trial.caption ?? "",
                "",
              ]
            : []),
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
