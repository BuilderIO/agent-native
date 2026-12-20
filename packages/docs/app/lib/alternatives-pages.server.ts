import type { AgentWebPage } from "../../../core/src/agent-web/index";
import diagrams from "../../public/store-preview/samples/diagram-export.json";
import edits from "../../scripts/store-evidence/editors/m2/medians.json";
import saves from "../../scripts/store-evidence/editors/save/results.json";
import exportsData from "../../scripts/store-evidence/figexports/chart-input.json";
import large from "../../scripts/store-evidence/psd-import/large.json";
import workflow from "../../scripts/store-evidence/psd-import/workflow/summary.json";
import { sitePathForLocale, type DocsLocale } from "../components/docs-locale";
import { additionalFeatures } from "../components/store-site/store-additional-features-data";
import { alternatives } from "../components/store-site/store-alternatives-data";
import {
  communitySample,
  pilotIds,
} from "../components/store-site/store-community-data";
import {
  modGuide,
  comparisonPage,
} from "../components/store-site/store-comparison";
import { questions } from "../components/store-site/store-comparison-questions";
import {
  options,
  prices,
  desktopSuites,
} from "../components/store-site/store-comparison-sources";
import { isLinuxOnly } from "../components/store-site/store-content";
import { dataDate } from "../components/store-site/store-data-date";
import { storeDownloadHash } from "../components/store-site/store-destination";
import {
  activitySummary,
  development,
  developmentRule,
  developmentTitle,
  through,
} from "../components/store-site/store-development";
import {
  matchedTasks,
  type Feedback,
  type Trial,
} from "../components/store-site/store-fieldwork";
import {
  publisherScreens,
  webScreens,
  interfaceReferences,
} from "../components/store-site/store-interface-sources";
import { isModIndexable } from "../components/store-site/store-mod-details";
import { modName } from "../components/store-site/store-mods-copy";
import { storeModPath } from "../components/store-site/store-pages";
import {
  medianMs,
  validSeries,
  performanceReading,
  missingTimings,
} from "../components/store-site/store-performance-reading";
import {
  featureReportMarkdown,
  featureReport,
  evidenceUrl,
  labels,
} from "../components/store-site/store-photo-report-data";
import { recommendations } from "../components/store-site/store-recommendations";
import {
  comparisonTrial,
  drawings,
  palettes,
} from "../components/store-site/store-trial-data";
import { storeFieldwork } from "./store-fieldwork.server";
import { storeMessages as messages } from "./store-messages.server";

const evidence = (folder: string) =>
  evidenceUrl.replace("/README.md", "/" + folder + "/README.md");
const link = (label: string, href: string) => `[${label}](${href})`;
const time = (ms: number) => Number(ms.toFixed(2)) + " ms";

const compatibility: Partial<Record<string, string>> = {
  excel:
    "GridCraft kept all 160 formulas across 20 sample workbooks. Recalculation was checked only in GridCraft.",
  word: "All 20 sample documents kept the text and structure checked. In one document, WordCraft showed boxes for 東京 even though the saved text was intact.",
  powerpoint:
    "All 40 remaining slide titles across 20 sample decks stayed editable. One link lost its color and one deck displayed boxes for 東京 while preserving the text.",
  photoshop:
    "PhotoCraft and Photoshop produced 12 pixel-perfect matches among 22 comparable PNG pairs. In 17 pairs, no channel differed by more than 8/255. Compositor’s reader decoded 23 of 26 files. Photoshop reopened all 26 PSDs with the new layer added in PhotoCraft. All 23 eight-bit files rendered identically in Photoshop before and after. Existing artwork was left untouched.",
  figma:
    "FigCraft and OpenPencil both opened all 25 files in the command-line test. Only 21 had usable previews for visual comparison. Text on a curve appeared straight in FigCraft.",
};

function performance(slug: string, names: readonly string[], trial?: Trial) {
  const lines: string[] = [];
  const methods: string[] = [];
  const row = (task: string, app: string, ms: number) =>
    `- ${task} · ${app} · ${time(ms)}`;
  if (trial) {
    if (trial.local) {
      lines.push(
        "Office for Mac and local Craft web builds on one M4 Max. Five runs per app from final action to file validation, including automation and transfer. " +
          trial.local.scope,
        "",
      );
      for (const run of trial.local.runs)
        lines.push(row(trial.local.task, run.app, medianMs(run.ms)));
    }
    if (trial.scope) lines.push(trial.scope, "");
    const matched = matchedTasks(names, trial);
    for (const { task, values } of matched) {
      names.forEach((name, i) => {
        const ms = values.at(i);
        if (ms !== undefined) lines.push(row(task, name, ms));
      });
    }
    const separate = trial.runs.flatMap(({ app, tasks }) =>
      tasks.flatMap((measurement) => {
        const { task, ms, attempts } = measurement;
        if (names.includes(app) && matched.some((r) => r.task === task))
          return [];
        if (!validSeries(measurement)) return [];
        const count =
          attempts === undefined
            ? ms.length + " runs"
            : ms.length + " of " + attempts + " attempts verified";
        return [row(task, app, medianMs(ms)) + " · " + count];
      }),
    );
    if (separate.length)
      lines.push(
        "",
        "These tasks were timed separately. Their results can’t be compared across apps.",
        "",
        ...separate,
      );
    const missing = missingTimings(names, trial);
    if (missing.length)
      lines.push("", "No timing available for " + missing.join(", ") + ".");
    methods.push(link("Methodology", trial.source));
  } else if (slug === "figma") {
    for (const format of ["PNG", "JPEG", "SVG", "PDF"])
      for (const app of names) {
        const result = exportsData.series.find(
          (r) => r.app === app && r.format === format,
        );
        if (result) lines.push(row("Export " + format, app, result.medianMs));
      }
    methods.push(link("Methodology", evidence("figexports")));
  } else if (slug === "photoshop") {
    lines.push(
      "The complete edit compares PhotoCraft web with Photoshop desktop.",
      "",
    );
    for (const [task, a, b] of [
      [
        "Open, edit and export",
        workflow.photocraft.medianMs,
        workflow.photoshop.medianMs,
      ],
      ["Open the 145 MiB PSD", large.photocraft.openMs, large.photoshop.openMs],
      ["Invert one layer", large.photocraft.invertMs, large.photoshop.invertMs],
      ["Export PNG", large.photocraft.pngMs, large.photoshop.pngMs],
      ["Export JPEG", large.photocraft.jpegMs, large.photoshop.jpegMs],
    ] as const)
      lines.push(row(task, "PhotoCraft", a), row(task, "Photoshop", b));
    const reader = performanceReading("Compositor");
    if (reader) {
      lines.push(
        "",
        "Compositor · " +
          reader.task +
          " · " +
          reader.time +
          " per file. Five in-memory reads per file, with 23 of 26 files decoded. Display and editing were outside this test.",
      );
      methods.push(link("Decoder results", evidence("psd-import/compositor")));
    }
    methods.push(link("Methodology", evidence("psd-import")));
  } else if (slug === "vs-code") {
    const editors = {
      "VS Code": "VS",
      "VS Code (OSS)": "OSS",
      Lapce: "Lapce",
      CodeEdit: "CodeEdit",
      Zed: "Zed",
    } as const;
    for (const [task, values] of [
      ["First visible edit", edits],
      ["Edit and save", saves.medians],
    ] as const)
      for (const [app, key] of Object.entries(editors))
        lines.push(row(task, app, values[key]));
    methods.push(
      link("Methodology for visible edits", evidence("editors/m2")),
      link("Methodology for saves", evidence("editors/save")),
    );
  } else if (slug === "miro") {
    lines.push(
      "These SVG exports measure the browser libraries. Miro’s hosted board wasn’t timed.",
      "",
    );
    for (const { count, mode, edit, runs } of diagrams.tests) {
      if (mode === "render" && !edit && count !== 255) continue;
      const task = edit
        ? "Recolor borders and export"
        : mode === "first"
          ? "First export from text"
          : mode === "reopen"
            ? "Reopen and export"
            : "Export a larger diagram after warm-up";
      for (const app of ["Excalidraw", "Mermaid"])
        lines.push(
          row(
            task,
            app,
            medianMs(
              runs
                .filter((r) => r.tool === app && r.valid && !r.warmup)
                .map((r) => r.ms),
            ),
          ),
        );
    }
    methods.push(link("Methodology", evidenceUrl + "#diagram-benchmark"));
  } else return [];
  return [
    "## Performance comparison",
    "",
    ...(lines.some((line) => line.startsWith("- "))
      ? ["Median time · Lower is faster", ""]
      : []),
    ...lines,
    "",
    methods.join(" · "),
    "",
    dataDate("performance"),
    "",
  ];
}

function pilotFeedback(names: readonly string[]): Feedback[] {
  return names.flatMap((name) => {
    const id = pilotIds[name];
    if (!id) return [];
    const { sources, href, praise, criticism } = communitySample(id);
    return [
      { name, sources, href, takeaway: praise + " " + criticism, period: "" },
    ];
  });
}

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
        shot,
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
      const slug = locale === "en-US" ? guide?.slug : undefined;
      const trial = slug ? comparisonTrial(slug) : undefined;
      const diagram = messages[locale].alternatives.diagram;
      const sample = (label: string, file: string) =>
        `[${label}](https://www.agent-native.com/store-preview/samples/${file})`;
      const faq = slug ? questions[slug] : undefined;
      const grid = fieldwork?.grid ?? (slug ? featureReport(slug) : undefined);
      const names = grid?.apps ?? [];
      const feedback = fieldwork?.feedback ?? pilotFeedback(names);
      const verdict =
        reading?.takeaway ?? (slug ? recommendations[slug] : undefined);
      const web = slug ? webScreens[slug] : undefined;
      const publisher = slug ? publisherScreens[slug] : undefined;
      const reference = slug ? interfaceReferences[slug] : undefined;
      const desktop = slug && desktopSuites[slug];
      const tracker = slug ? additionalFeatures[slug] : undefined;
      const comparison = choice ?? reading?.comparison;
      const capture = (label: string, src: string) =>
        link(label, new URL(src, url(path)).href);
      const finding = slug && compatibility[slug];
      const hosts = [...new Set(tasks.map((t) => t.host))];
      return {
        title,
        path: sitePathForLocale(path, locale),
        description,
        markdown: [
          "# " + title,
          "",
          description,
          "",
          ...(slug
            ? [
                "## Interface comparison",
                "",
                ...(decision
                  ? [
                      decision.overview,
                      "",
                      capture(
                        decision.canvas,
                        decision.galleryPair?.app.src ?? shot.src,
                      ),
                      "",
                      capture(
                        decision.originalCanvas,
                        decision.galleryPair?.original.src ??
                          decision.editor.src,
                      ),
                      "",
                      link(decision.reference.name, decision.reference.url) +
                        " · " +
                        decision.reference.caption,
                      "",
                    ]
                  : [
                      ...(web ? [capture(web.caption, web.src), ""] : []),
                      ...(publisher
                        ? [
                            capture(
                              publisher.app + " · " + publisher.caption,
                              publisher.src,
                            ) +
                              " · " +
                              link("Source", publisher.source),
                            "",
                          ]
                        : []),
                      ...(reference
                        ? [link(guide?.name + " interface", reference), ""]
                        : []),
                      ...(fieldwork?.trial?.images
                        .filter(
                          (image) => image.app && image.app !== "PDF output",
                        )
                        .flatMap((image) => [
                          capture(image.app + " · " + image.caption, image.src),
                          "",
                        ]) ?? []),
                      ...items
                        .filter(
                          (item) =>
                            !item.image.includes("/icons/") &&
                            !fieldwork?.trial?.images.some(
                              (image) => image.src === item.image,
                            ),
                        )
                        .flatMap((item) => [
                          capture(item.name, item.image) +
                            " · " +
                            item.description,
                          "",
                        ]),
                    ]),
                ...featureReportMarkdown(slug, grid),
                "### Price and customization",
                "",
                ...names.flatMap((name) => {
                  const price = prices[name],
                    custom = options[name];
                  return price && custom
                    ? [
                        "- " +
                          link(name + " · " + price.label, price.url) +
                          " " +
                          link(custom.note, custom.url),
                      ]
                    : [];
                }),
                "",
                "### " + developmentTitle + " · " + through,
                "",
                ...names.flatMap((name) => {
                  const project = development(name),
                    line = activitySummary(name);
                  return project && line
                    ? ["- " + link(line, project.url)]
                    : [];
                }),
                "",
                developmentRule,
                "",
                ...(desktop
                  ? [
                      "### Other desktop suites to consider",
                      "",
                      "Separate checks outside the grades. GenOffice used a command-line edit, LibreOffice saved unedited files and ONLYOFFICE is documented only.",
                      "",
                      ...desktop.map(
                        (item) =>
                          "- " +
                          link(item.name, item.url) +
                          " " +
                          link(item.note, item.source),
                      ),
                      "",
                    ]
                  : []),
                ...(tracker && names.includes(tracker.app)
                  ? [
                      "### Additional features",
                      "",
                      ...tracker.rows.map(
                        (r) =>
                          "- " +
                          link(r.feature, r.originalUrl) +
                          " · " +
                          link(tracker.app + " · " + labels[r.status], r.url) +
                          " · " +
                          r.note,
                      ),
                      "",
                    ]
                  : []),
                ...(comparison
                  ? [
                      "### Where they differ",
                      "",
                      ...(decision ? [decision.summary, ""] : []),
                      ...comparison.rows.flatMap(([key, ...cells]) => [
                        "**" + key + "**",
                        "",
                        ...cells.map(
                          (cell, i) =>
                            "- " + comparison.columns[i] + " · " + cell,
                        ),
                        "",
                      ]),
                    ]
                  : []),
                ...(choice
                  ? [
                      ...choice.sources.map((s) => "- " + link(s.label, s.url)),
                      "",
                    ]
                  : []),
                ...(reading?.perspective
                  ? [
                      "### " + reading.perspective.heading,
                      "",
                      reading.perspective.text,
                      "",
                      ...(reading.perspective.source
                        ? [
                            link(
                              reading.perspective.source.label,
                              reading.perspective.source.url,
                            ),
                            "",
                          ]
                        : []),
                    ]
                  : []),
                ...(reading?.notes.map(
                  (note) => "- " + link(note.label, note.url),
                ) ?? []),
                "",
                ...(trial && !finding
                  ? [
                      "### Sample files",
                      "",
                      ...trial.samples.map(
                        ([label, file]) => "- " + sample(label, file),
                      ),
                      "",
                    ]
                  : []),
                ...performance(slug, names, fieldwork?.trial),
              ]
            : []),
          ...(guide?.slug === "tldraw"
            ? [
                "## " + (slug ? "File compatibility" : diagram.test),
                "",
                diagram.steps,
                "",
                sample(diagram.original, drawings[0]),
                sample(diagram.imported, drawings[1]),
                "",
                ...(!slug ? ["## " + diagram.colors, ""] : []),
                diagram.fix,
                palettes[0]
                  .map((color, i) => color + " → " + palettes[1][i])
                  .join(" · "),
                "",
                sample(drawings[2], drawings[2]),
                sample(drawings[3], drawings[3]),
                "",
                ...(reverse ? [reverse, ""] : []),
                ...(slug ? ["### Methodology", ""] : []),
                diagram.method,
                "",
              ]
            : []),
          ...(finding
            ? [
                "## File compatibility",
                "",
                finding,
                "",
                ...(slug === "figma"
                  ? [
                      link("Figma import results", evidence("fig-import")),
                      link("Preview comparisons", evidence("fig-files")),
                    ]
                  : slug === "photoshop"
                    ? [
                        link("PSD import results", evidence("psd-import")),
                        link(
                          "Reopening in Photoshop",
                          evidence("psd-import/handoff"),
                        ),
                      ]
                    : [
                        link(
                          "Office file compatibility results and methodology",
                          evidence("fieldwork/office/fidelity"),
                        ),
                      ]),
                "",
              ]
            : []),
          ...(trial && finding
            ? [
                ...trial.samples.map(
                  ([label, file]) => "- " + sample(label, file),
                ),
                "",
              ]
            : []),
          ...(slug === "miro"
            ? [
                "## AI generation comparison",
                "",
                "Mermaid and Excalidraw rendered the same GPT Astra response to a request for a returns flowchart. Both showed a rejection rule the prompt left unspecified. This compares two renderings of one response.",
                "",
                sample("Excalidraw", "returns-excalidraw.webp"),
                sample("Mermaid", "returns-mermaid.webp"),
                sample("Mermaid source", "returns-flow.mmd"),
                link(
                  "Prompt and methodology",
                  evidenceUrl + "#one-prompt-two-diagrams",
                ),
                "",
              ]
            : []),
          ...(feedback.length || choice
            ? [
                "## What users are saying",
                "",
                "These public discussions are a sample. Issue trackers tend to overrepresent problems.",
                "",
                ...feedback.flatMap(
                  ({ name, href, period, takeaway, sources }) => [
                    "### " + link(name, href) + (period ? " · " + period : ""),
                    "",
                    takeaway,
                    "",
                    ...sources.map(
                      ({ label, counts: [positive, mixed, negative] }) =>
                        `- ${label} · ${positive + mixed + negative} reports · ${positive} positive, ${mixed} mixed, ${negative} negative`,
                    ),
                    "",
                  ],
                ),
                ...(choice?.voices.flatMap((v) => [
                  link(v.label, v.url),
                  v.body,
                  "",
                ]) ?? []),
                dataDate("sentiment"),
                "",
              ]
            : []),
          ...(slug
            ? [
                items.length === 1 && items.at(0)
                  ? "## " + items.at(0)?.name
                  : "## Top alternatives",
                "",
              ]
            : []),
          ...items.flatMap((item) => {
            const app = guide?.apps.find((entry) => entry.name === item.name);
            const option = app && reading?.options[app.id];
            return [
              slug && items.length === 1
                ? link("Learn more about " + item.name, url(item.path))
                : (app ? (slug ? "### " : "## ") : "- ") +
                  link(item.name, url(item.path)),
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
          ...hosts.flatMap((host, i) => [
            ...(slug ? ["## Mods for " + host, ""] : []),
            ...(slug && i === 0
              ? [
                  modGuide.intro +
                    link(modGuide.action, url(modGuide.path) + modGuide.hash) +
                    modGuide.end,
                  "",
                ]
              : []),
            ...(decision && host === choice?.columns[0]
              ? [decision.example, ""]
              : []),
            ...tasks
              .filter((t) => t.host === host)
              .map(({ mod, summary }) => {
                const name = modName(mod.id);
                const label = isModIndexable(mod)
                  ? link(name, url(storeModPath(mod)))
                  : name;
                return (
                  "- " + (slug ? "" : host + " · ") + label + " · " + summary
                );
              }),
            "",
            ...(choice && host === choice.columns[0]
              ? [modGuide.example, "", "> " + choice.prompt, ""]
              : []),
          ]),
          ...(verdict ? ["## Our recommendation", "", verdict, ""] : []),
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
