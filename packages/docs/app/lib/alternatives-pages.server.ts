import type { AgentWebPage } from "../../../core/src/agent-web/index";
import { sitePathForLocale, type DocsLocale } from "../components/docs-locale";
import { alternatives } from "../components/store-site/store-alternatives-data";
import {
  customizationLabel,
  comparisonPage,
} from "../components/store-site/store-comparison";
import { questions } from "../components/store-site/store-comparison-questions";
import { isLinuxOnly } from "../components/store-site/store-content";
import { storeDownloadHash } from "../components/store-site/store-destination";
import { matchedTasks } from "../components/store-site/store-fieldwork";
import { isModIndexable } from "../components/store-site/store-mod-details";
import { modName } from "../components/store-site/store-mods-copy";
import { storeModPath } from "../components/store-site/store-pages";
import { featureReportMarkdown } from "../components/store-site/store-photo-report-data";
import {
  comparisonTrial,
  palettes,
  drawings,
} from "../components/store-site/store-trial-data";
import { storeFieldwork } from "./store-fieldwork.server";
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
      const {
        title,
        description,
        path,
        items,
        tasks,
        choice,
        decision,
        reading,
        reverse,
      } = comparisonPage(locale, messages[locale], guide);
      const fieldwork = storeFieldwork(locale, guide?.slug);
      const trial =
        guide && locale === "en-US" ? comparisonTrial(guide.slug) : undefined;
      const diagram = messages[locale].alternatives.diagram;
      const sample = (label: string, file: string) =>
        `[${label}](https://www.agent-native.com/store-preview/samples/${file})`;
      const faq =
        guide && locale === "en-US" ? questions[guide.slug] : undefined;
      const notes =
        reading?.notes.flatMap((note) => [
          "## " + note.title,
          "",
          note.detail,
          "",
          "[" + note.label + "](" + note.url + ")",
          "",
        ]) ?? [];
      return {
        title,
        path: sitePathForLocale(path, locale),
        description,
        markdown: [
          "# " + title,
          "",
          description,
          "",
          ...(choice
            ? [
                "## Where they differ",
                "",
                ...(decision ? [decision.summary, ""] : []),
                ...choice.rows.flatMap(([key, a, b]) => [
                  "### " + key,
                  "",
                  choice.columns[0] + " · " + a,
                  "",
                  choice.columns[1] + " · " + b,
                  "",
                ]),
                "## From people using the tools",
                "",
                ...choice.voices.flatMap(({ label, url, body }) => [
                  "[" + label + "](" + url + ")",
                  body,
                  "",
                ]),
                "## Product documentation",
                "",
                ...choice.sources.map(
                  ({ label, url }) => "- [" + label + "](" + url + ")",
                ),
                "",
              ]
            : []),
          ...(decision
            ? [
                "## " + decision.customize,
                decision.overview,
                decision.example,
                "",
                "[" +
                  decision.reference.name +
                  "](" +
                  decision.reference.url +
                  ") · " +
                  decision.reference.caption,
                "",
              ]
            : []),
          ...(guide && locale === "en-US"
            ? featureReportMarkdown(guide.slug, fieldwork?.grid)
            : []),
          ...(fieldwork?.trial
            ? [
                "## What we tried",
                "",
                fieldwork.trial.summary,
                "",
                ...matchedTasks(
                  fieldwork.grid?.apps ?? [],
                  fieldwork.trial,
                ).flatMap(({ task, values }) =>
                  values.map(
                    (value, i) =>
                      "- " +
                      fieldwork.grid?.apps[i] +
                      " · " +
                      task +
                      " · median " +
                      Number(value.toFixed(2)) +
                      " ms",
                  ),
                ),
                "",
                fieldwork.trial.method,
                "",
                "[Test setup and results](" + fieldwork.trial.source + ")",
                "",
              ]
            : []),
          ...(fieldwork?.feedback
            ? [
                "## What people reported",
                "",
                "These discussions are a sample, not a satisfaction survey.",
                "",
                ...fieldwork.feedback.flatMap(
                  ({ name, href, takeaway, sources }) => [
                    "### [" + name + "](" + href + ")",
                    "",
                    takeaway,
                    "",
                    ...sources.map(
                      ({ label, counts }) =>
                        "- " +
                        label +
                        " · " +
                        counts[0] +
                        " positive, " +
                        counts[1] +
                        " mixed, " +
                        counts[2] +
                        " negative",
                    ),
                    "",
                  ],
                ),
              ]
            : []),
          ...(guide?.slug === "tldraw"
            ? [
                "## " + diagram.test,
                diagram.steps,
                sample(diagram.original, drawings[0]),
                sample(diagram.imported, drawings[1]),
                "",
                "## " + diagram.colors,
                diagram.fix,
                palettes[0]
                  .map((color, i) => color + " → " + palettes[1][i])
                  .join(" · "),
                sample(drawings[2], drawings[2]),
                sample(drawings[3], drawings[3]),
                ...(reverse ? [reverse, ""] : []),
                diagram.method,
                "",
              ]
            : []),
          ...(trial && guide?.slug !== "photoshop"
            ? [
                "## " + trial.heading,
                trial.instructions,
                trial.check,
                ...trial.samples.map(([label, file]) => sample(label, file)),
                trial.caption ?? "",
                "",
              ]
            : []),
          ...(reading?.perspective
            ? [
                "## " + reading.perspective.heading,
                "",
                reading.perspective.text,
                "",
                ...(reading.perspective.source
                  ? [
                      "[" +
                        reading.perspective.source.label +
                        "](" +
                        reading.perspective.source.url +
                        ")",
                      "",
                    ]
                  : []),
              ]
            : []),
          ...(reading?.comparison
            ? [
                "## Where they differ",
                "",
                ...reading.comparison.rows.flatMap(([key, ...cells]) => [
                  "### " + key,
                  "",
                  ...cells.map(
                    (cell, index) =>
                      reading.comparison?.columns[index] + " · " + cell,
                  ),
                  "",
                ]),
              ]
            : []),
          ...items.flatMap((item) => {
            const app = guide?.apps.find((entry) => entry.name === item.name);
            const option = app && reading?.options[app.id];
            return [
              (app ? "## " : "- ") +
                "[" +
                item.name +
                "](" +
                url(item.path) +
                ")",
              item.description,
              ...(option
                ? [
                    option.detail,
                    ...(option.example
                      ? ["", "```", option.example, "```"]
                      : []),
                  ]
                : choice
                  ? []
                  : (item.features?.map((feature) => "- " + feature) ?? [])),
              ...(app
                ? [
                    "[" +
                      (isLinuxOnly(app.id)
                        ? messages[locale].downloadPage.platforms.linux.primary
                        : store.modDetail.get) +
                      " · " +
                      item.name +
                      "](" +
                      url("/download") +
                      storeDownloadHash({ type: "app", id: app.id }) +
                      ")",
                  ]
                : []),
              ...(item.source
                ? ["[" + store.source + "](" + item.source + ")"]
                : []),
              "",
            ];
          }),
          ...notes,
          ...(reading?.takeaway
            ? ["## Our recommendation", "", reading.takeaway, ""]
            : []),
          ...tasks
            .filter(({ host }) => !choice || host === choice.columns[0])
            .map(({ host, mod, summary }) => {
              const name = modName(mod.id);
              const label = isModIndexable(mod)
                ? `[${name}](${url(storeModPath(mod))})`
                : name;
              return `- ${host} · ${label} · ${summary}`;
            }),
          "",
          ...(choice && tasks.length
            ? [
                customizationLabel(choice.columns[0]),
                "",
                "> " + choice.prompt,
                "",
              ]
            : []),
          ...(faq?.length
            ? [
                "## Frequently asked questions",
                "",
                ...faq.flatMap(([question, answer, label, href]) => [
                  "### " + question,
                  "",
                  answer,
                  "",
                  "[" + label + "](" + new URL(href, url(path)).href + ")",
                  "",
                ]),
              ]
            : []),
          "",
        ].join("\n"),
      };
    });
  });
}
