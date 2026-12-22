import { readFileSync } from "node:fs";

import type { AgentWebPage } from "../../../core/src/agent-web/index";
import { sitePathForLocale, type DocsLocale } from "../components/docs-locale";
import {
  benchmarkHref,
  benchmarkIndex,
  benchmarkMethodology,
  codingStudy,
} from "../components/store-site/benchmark-pages";
import { reviews, originalGuide } from "../components/store-site/guides";
import { studyMarkdown } from "../components/store-site/guides/markdown";
import { additionalFeatures } from "../components/store-site/store-additional-features-data";
import { alternatives } from "../components/store-site/store-alternatives-data";
import {
  communitySample,
  feedbackMarkdown,
  pilotIds,
} from "../components/store-site/store-community-data";
import {
  modGuide,
  comparisonPage,
} from "../components/store-site/store-comparison";
import { questions } from "../components/store-site/store-comparison-questions";
import {
  editorPrice,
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
import { sampleFindings } from "../components/store-site/store-editor-timing";
import {
  hasGuideTimings,
  trialNames,
  matchedTasks,
  type Feedback,
  type Trial,
} from "../components/store-site/store-fieldwork";
import { compatibilityResults } from "../components/store-site/store-file-results";
import { display, letterGrade } from "../components/store-site/store-grade";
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
  formatMilliseconds,
  validSeries,
  desktopEditors,
  editorLaunchNote,
  textNavigation,
  largeEditorTask,
  extensionHeading,
  missingTimings,
} from "../components/store-site/store-performance-reading";
import {
  featureReportMarkdown,
  featureReport,
  evidenceUrl,
  labels,
} from "../components/store-site/store-photo-report-data";
import { recommendations } from "../components/store-site/store-recommendations";
import { reviewCopy } from "../components/store-site/store-review-data";
import {
  benchmarkFields,
  notGraded,
} from "../components/store-site/store-scoring";
import {
  comparisonTrial,
  drawings,
  palettes,
} from "../components/store-site/store-trial-data";
import { storeMessages as messages } from "./store-messages.server";
import { guideScores } from "./store-report.server";

// The sitemap runs while Vite is loading its config, before ?raw imports are available.
export const { guideScore } = compatibilityResults(
  readFileSync(
    new URL(
      "../../scripts/store-evidence/fieldwork/office/fidelity/cases.csv",
      import.meta.url,
    ),
    "utf8",
  ),
);

const evidence = (folder: string) =>
  evidenceUrl.replace("/README.md", "/" + folder + "/README.md");
const link = (label: string, href: string) => `[${label}](${href})`;

const compatibility: Partial<Record<string, string>> = {
  excel:
    "GridCraft kept all 160 formulas across 20 sample workbooks. Recalculation was checked only in GridCraft.",
  word: "All 20 sample documents kept the text and structure checked. In one document, WordCraft showed boxes for 東京 even though the saved text was intact.",
  powerpoint:
    "All 40 remaining slide titles across 20 sample decks stayed editable. One link lost its color and one deck displayed boxes for 東京 while preserving the text.",
  photoshop:
    "PhotoCraft and Photoshop produced 12 pixel-perfect matches among 22 comparable PNG pairs. Five more came close. All 26 files reopened in Photoshop. On two designs we also confirmed that a teammate could reverse changes to existing layers and recover the original image.",
  figma:
    "FigCraft and OpenPencil both opened all 25 files in the command-line test. Only 21 had usable previews for visual comparison. Text on a curve appeared straight in FigCraft.",
};

function performance(slug: string, names: readonly string[], trial?: Trial) {
  const lines: string[] = [];
  const methods: string[] = [];
  const singleApp = trial?.runs.length === 1;
  const row = (task: string, app: string, ms: number) =>
    `- ${task} · ${app} · ${formatMilliseconds(ms)}`;
  if (trial && !hasGuideTimings(trial))
    return [
      trial.summary,
      "",
      trial.method + " " + link("Test details", trial.source),
      "",
    ];
  if (trial) {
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
    if (separate.length && !singleApp)
      lines.push(
        "",
        "These tasks were timed separately. Their results can’t be compared across apps.",
        "",
      );
    lines.push(...separate);
    const missing = missingTimings(names, trial);
    if (missing.length)
      lines.push("", "No timing available for " + missing.join(", ") + ".");
    methods.push(
      ...(singleApp ? [] : [trial.summary]),
      trial.method,
      link("Methodology", trial.source),
    );
  } else if (slug === "miro") {
    return [
      sampleFindings.boards,
      "",
      link(
        "Diagram navigation tests",
        evidence("fieldwork/boards") + "#diagram-navigation",
      ),
      "",
    ];
  } else if (slug === "vs-code") {
    lines.push(
      "Desktop editors · We graded two separate M2 Pro tests. We timed the first readable text after launch and the first visible edit in an already open file of the same size.",
      "",
      editorLaunchNote,
      "",
    );
    for (const { name, low, high, edit, save } of desktopEditors) {
      lines.push(
        `- Time to readable text · ${name} · ${Math.floor(low)}–${Math.ceil(high)} ms`,
        row("First visible edit", name, edit),
        row("Edit and save", name, save),
      );
    }
    lines.push(
      "",
      "### " + textNavigation.title,
      "",
      textNavigation.summary,
      "",
    );
    for (const { label, values } of textNavigation.rows) {
      textNavigation.names.forEach((name, i) => {
        const ms = values.at(i);
        if (ms !== undefined) lines.push(row(label, name, ms));
      });
    }
    methods.push(
      link(
        textNavigation.link,
        evidenceUrl.replace("README.md", textNavigation.source),
      ),
    );
    const large = largeEditorTask();
    lines.push(
      "",
      "### " + extensionHeading,
      "",
      "These commands ran on a 50 MiB file. Timing ended when the command finished, before checking the screen.",
      "",
      row("Open a 50 MiB text file", "VS Code", large.openMs),
      row("Insert a character in 50 MiB", "VS Code", large.insertMs),
    );
    methods.push(
      link("Readable text", evidence("editors/readable")),
      link("Methodology for visible edits", evidence("editors/m2")),
      link("Methodology for saves", evidence("editors/save")),
      link("Large-file trials", evidence("editors/edit")),
    );
  } else return [];
  return [
    ...(slug === "photoshop"
      ? []
      : ["## " + (trial?.metric ?? "Performance comparison")]),
    "",
    ...(singleApp ? [trial.summary, ""] : []),
    ...(lines.some((line) => line.startsWith("- "))
      ? [singleApp ? "Median time" : "Median time · Lower is faster", ""]
      : []),
    ...lines,
    "",
    methods.join(trial ? "\n\n" : " · "),
    "",
    dataDate("performance"),
    "",
  ];
}

function pilotFeedback(names: readonly string[]): Feedback[] {
  return names.flatMap((name) => {
    const id = pilotIds[name];
    if (!id) return [];
    const sample = communitySample(id);
    return [
      {
        name,
        sources: sample.sources,
        href: sample.href,
        love: sample.love,
        miss: sample.miss,
        period: "",
      },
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
      const report =
        locale === "en-US" && guide ? guideScores(guide) : undefined;
      const fieldwork = report?.fieldwork;
      const slug = locale === "en-US" ? guide?.slug : undefined;
      const original = originalGuide(slug);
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
      const comparison =
        slug === "photoshop" ? undefined : (choice ?? reading?.comparison);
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
          ...(slug === "photoshop"
            ? [
                ...reviews.map(
                  (review) =>
                    link(review.name, url(review.path)) + " · " + review.reason,
                ),
                "",
              ]
            : []),
          ...(slug
            ? [
                "## Grades",
                "",
                ...(guide && report?.rows.length
                  ? [
                      "### " + guide.name,
                      "",
                      ...(
                        [
                          ["Overall", null],
                          [
                            benchmarkFields[2],
                            report.originalScores.performance,
                          ],
                          [benchmarkFields[4], report.originalScores.feedback],
                        ] as const
                      ).map(
                        ([field, value]) =>
                          "- " +
                          field +
                          " · " +
                          (value === null
                            ? notGraded
                            : letterGrade(value) +
                              " · " +
                              display(value) +
                              "/100"),
                      ),
                      "",
                    ]
                  : []),
                ...(report?.rows.flatMap((row) => {
                  const { score, values, project, compatibility } =
                    guideScore(row);
                  return [
                    "### " +
                      link(
                        row.app,
                        url(
                          slug === "photoshop"
                            ? benchmarkHref(row)
                            : "/apps/store/" + row.id + "/",
                        ),
                      ),
                    "",
                    "- Overall · " +
                      (score === null
                        ? notGraded
                        : letterGrade(score) + " · " + display(score) + "/100"),
                    ...values.map((value, i) => {
                      const grade =
                        value === null
                          ? notGraded
                          : (i === 3 && project
                              ? project.grade
                              : letterGrade(value)) +
                            " · " +
                            display(value) +
                            "/100";
                      return "- " + benchmarkFields[i] + " · " + grade;
                    }),
                    "- Feature checks · " +
                      row.supported +
                      " supported, " +
                      row.partial +
                      " partial, " +
                      row.missing +
                      " missing, " +
                      row.unknown +
                      " unverified",
                    ...(compatibility
                      ? [
                          "- " +
                            compatibility.label +
                            " · " +
                            compatibility.passed +
                            "/" +
                            compatibility.total,
                        ]
                      : []),
                    ...(row.reports
                      ? ["- Scored reports · " + row.reports]
                      : []),
                    "",
                  ];
                }) ?? []),
                link(
                  benchmarkMethodology.title,
                  url(benchmarkMethodology.path),
                ) +
                  " · " +
                  link(benchmarkIndex.title, url(benchmarkIndex.path)),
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
              ]
            : []),
          ...(feedback.length
            ? [
                "## User feedback",
                "",
                "These public discussions are a sample. Issue trackers tend to overrepresent problems.",
                "",
                ...feedback.flatMap(
                  ({ name, href, period, sources, ...text }) => [
                    "### " + link(name, href) + (period ? " · " + period : ""),
                    "",
                    feedbackMarkdown(text),
                    "",
                    ...sources.map(
                      ({ label, counts: [positive, mixed, negative] }) => {
                        const total = positive + mixed + negative;
                        return `- ${label} · ${total} ${total === 1 ? "report" : "reports"} · ${positive} positive, ${mixed} mixed, ${negative} negative`;
                      },
                    ),
                    "",
                  ],
                ),
                dataDate("sentiment"),
                "",
              ]
            : []),
          ...(slug
            ? [
                ...featureReportMarkdown(slug, grid),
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
                      "**" + trial.heading + "**",
                      "",
                      trial.instructions,
                      "",
                      trial.check,
                      "",
                      ...(trial.caption ? [trial.caption, ""] : []),
                      ...trial.samples.map(
                        ([label, file]) => "- " + sample(label, file),
                      ),
                      "",
                    ]
                  : []),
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
          ...(original?.studies ?? []).flatMap((study) => [
            studyMarkdown(study),
            "",
          ]),
          ...(finding
            ? [
                "## File compatibility",
                "",
                finding,
                "",
                ...(slug === "figma"
                  ? [
                      sampleFindings.figcraft,
                      sampleFindings.pencil,
                      sampleFindings.cli,
                      "",
                      link("Figma import results", evidence("fig-import")),
                      link("Preview comparisons", evidence("fig-files")),
                    ]
                  : slug === "photoshop"
                    ? [
                        sampleFindings.poster,
                        sample("PhotoCraft", "riviera-editor.webp"),
                        sample("Photoshop", "riviera-photoshop.webp"),
                        sample("Compositor", "riviera-compositor.webp"),
                        link("Poster results", evidence("photocraft")),
                        "",
                        sampleFindings.photo,
                        link(
                          "Compare the PNG exports",
                          evidence("psd-import/workflow"),
                        ),
                        "",
                        "Three 32-bit files and one artboard with a different crop couldn’t be compared.",
                        link(
                          "Per-file data (CSV)",
                          url("/store-preview/samples/psd/results.csv"),
                        ),
                        link(
                          "Reproduction instructions",
                          evidence("psd-import"),
                        ),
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
          ...(slug
            ? [
                ...(slug === "photoshop"
                  ? [
                      "## Performance",
                      "",
                      "The speed grades cover opening, PNG export, saving and blur. We combine the task ratios with a geometric mean. Compositor isn’t graded because we haven’t timed saving or blur in it. Photoshop wrote the PNG in about half the time of either alternative. PhotoCraft came close to Photoshop when opening the PSD.",
                      "",
                    ]
                  : []),
                ...performance(slug, trialNames(fieldwork), fieldwork?.trial),
                ...(fieldwork?.additionalTrials ?? []).flatMap((t) =>
                  performance(
                    slug,
                    t.runs.map((r) => r.app),
                    t,
                  ),
                ),
                ...(path === codingStudy.path
                  ? [
                      "## " + codingStudy.title,
                      "",
                      "Both clients preserved the existing files after a failed CSV edit and applied the same fix on retry. A script supplied the tool calls and the solution, so the test measures recovery and file preservation.",
                      "",
                      link(
                        "Recovery trials",
                        evidence("coding-tools/controls"),
                      ),
                      link("OpenCode", url("/apps/store/opencode/")),
                      link("T3 Code", url("/apps/store/t3/")),
                      "",
                    ]
                  : []),
              ]
            : []),
          ...(slug
            ? [
                "## Price",
                "",
                ...names.flatMap((name) => {
                  const price =
                    slug === "photoshop" ? editorPrice(name) : prices[name];
                  return price
                    ? [
                        "- " +
                          link(name + " · " + price.label, price.url) +
                          " " +
                          price.note,
                      ]
                    : [];
                }),
                "",
                ...(desktop
                  ? [
                      "## Other desktop suites to consider",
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
                "## " + developmentTitle + " · " + through,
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
                "## Customization",
                "",
                ...names.flatMap((name) => {
                  const custom = options[name];
                  return custom
                    ? ["- " + name + " · " + link(custom.note, custom.url)]
                    : [];
                }),
                "",
              ]
            : []),
          ...hosts.flatMap((host, i) => [
            ...(slug ? ["## Mods for " + host, ""] : []),
            ...(slug && i === 0
              ? [
                  link(
                    modGuide.name,
                    url(modGuide.about.path) + modGuide.about.hash,
                  ) +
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
          ...(original && guide
            ? [
                "## " +
                  store.otherAlternatives.replace("{{product}}", guide.name),
                "",
                reviewCopy.outside,
                "",
                ...original.choices.map(
                  ([name, href, fit]) => "- " + link(name, href) + " " + fit,
                ),
                "",
              ]
            : []),
          ...(verdict ? ["## Would we switch?", "", verdict, ""] : []),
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
          ...(choice
            ? [
                "## Further reading",
                "",
                ...choice.voices.flatMap((v) => [
                  link(v.label, v.url),
                  v.body,
                  "",
                ]),
                ...choice.sources.map((s) => "- " + link(s.label, s.url)),
              ]
            : []),
          "",
        ].join("\n"),
      };
    });
  });
}
