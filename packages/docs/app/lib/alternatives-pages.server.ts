import type { AgentWebPage } from "../../../core/src/agent-web/index";
import { sitePathForLocale, type DocsLocale } from "../components/docs-locale";
import {
  benchmarkHref,
  benchmarkIndex,
  benchmarkMethodology,
} from "../components/store-site/benchmark-pages";
import {
  alternativesGuide,
  choiceDetails,
  choiceSource,
  inPageOrder,
  originalGuide,
  outsideApp,
  productText,
  reviewFor,
  reviews,
  ungradedApps,
} from "../components/store-site/guides";
import {
  guideData,
  sharedEntry,
} from "../components/store-site/guides/comparisons";
import {
  captioned,
  clipMarkdown,
  creditText,
  fileTableMarkdown,
  fullCreditsMarkdown,
  galleryMarkdown,
  inlineMarkdown,
  pointsMarkdown,
  priceMarkdown,
  switchingMarkdown,
} from "../components/store-site/guides/markdown";
import {
  studyPictures,
  withStudyPictures,
} from "../components/store-site/guides/study-pictures";
import { switchingFor } from "../components/store-site/guides/switching";
import type { AppReviewText } from "../components/store-site/guides/types";
import { creditParts } from "../components/store-site/guides/works";
import { additionalFeatures } from "../components/store-site/store-additional-features-data";
import {
  alternatives,
  storeEdition,
} from "../components/store-site/store-alternatives-data";
import {
  communitySample,
  feedbackMarkdown,
  quoteMarkdown,
  feedbackMeaning,
  feedbackFor,
  pilotIds,
} from "../components/store-site/store-community-data";
import {
  modGuide,
  comparisonPage,
} from "../components/store-site/store-comparison";
import { questionsFor } from "../components/store-site/store-comparison-questions";
import {
  editorPrice,
  options,
  prices,
  desktopSuites,
} from "../components/store-site/store-comparison-sources";
import {
  isLinuxOnly,
  isReleased,
  publisherOnlyUrl,
} from "../components/store-site/store-content";
import { dataDate } from "../components/store-site/store-data-date";
import { storeDownloadHash } from "../components/store-site/store-destination";
import {
  developmentMarkdown,
  developmentTitle,
} from "../components/store-site/store-development";
import { sampleFindings } from "../components/store-site/store-editor-timing";
import {
  hasGuideTimings,
  primaryTimingNames,
  matchedTasks,
  separateTests,
  type Feedback,
  type Trial,
} from "../components/store-site/store-fieldwork";
import {
  compositorPsdDetail,
  psdNote,
  templateMethod,
} from "../components/store-site/store-file-fidelity";
import { guideScore } from "../components/store-site/store-file-results";
import {
  publisherScreens,
  interfaceReferences,
} from "../components/store-site/store-interface-sources";
import { isModIndexable } from "../components/store-site/store-mod-details";
import { modIntro } from "../components/store-site/store-mod-ideas";
import { guideModSelection } from "../components/store-site/store-mod-order";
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
import { recommendationFor } from "../components/store-site/store-recommendations";
import {
  reviewCopy,
  reviewLinkLabel,
} from "../components/store-site/store-review-data";
import {
  appValues,
  developmentReasons,
  featuresText,
  gradeCoverage,
  gradeNotesMarkdown,
  gradesMarkdown,
  originalValues,
  ungradedValues,
} from "../components/store-site/store-scoring";
import { comparisonTrial } from "../components/store-site/store-trial-data";
import { localizedFeatureRows } from "./feature-rows.server";
import { walkGuideData } from "./guides-i18n-walk";
import { loadGuideI18n, resolveUnit } from "./guides-i18n.server";
import { storeMessages as messages } from "./store-messages.server";
import { guideScores, pageOrders } from "./store-report.server";

export { guideScore };

const evidence = (folder: string) =>
  evidenceUrl.replace("/README.md", "/" + folder + "/README.md");
const link = (label: string, href: string) => `[${label}](${href})`;

const compatibility: Partial<Record<string, string>> = {
  photoshop:
    "Of the 22 small sample PSDs we could compare, 17 looked right in PhotoCraft’s Mac app and again in Photoshop after saving. Compositor 2.1.1 managed nine. " +
    compositorPsdDetail +
    " " +
    psdNote +
    " All 26 files saved by PhotoCraft reopened in Photoshop. The edit was only an empty layer, so this doesn’t test changing a mask, text or a filter. " +
    templateMethod,
};

function performance(
  slug: string,
  names: readonly string[],
  trial: Trial | undefined,
  gradeNotes: readonly string[],
) {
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
    // A page can list apps we never timed. The ones we did time still compare.
    const timed = names.filter((name) =>
      trial.runs.some(({ app }) => app === name),
    );
    const notes = timed.flatMap((name) => trial.gradeNotes?.[name] ?? []);
    // Edition caveats belong beside each app's grade and its measurements.
    // Shared notes already printed under Grades need only one copy.
    for (const note of new Set(notes)) {
      if (
        notes.indexOf(note) !== notes.lastIndexOf(note) &&
        gradeNotes.includes(note)
      )
        continue;
      lines.push(note, "");
    }
    const matched = matchedTasks(timed, trial);
    for (const { task, values } of matched) {
      timed.forEach((name, i) => {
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
    const timedInGradedExtras = new Set(
      alternatives.flatMap((guide) =>
        (guideData(guide.slug)?.additionalTrials ?? [])
          .filter((t) => t.graded)
          .flatMap((t) => t.runs.map((r) => r.app)),
      ),
    );
    const missing = missingTimings(names, trial).filter(
      (name) => !timedInGradedExtras.has(name),
    );
    if (missing.length)
      lines.push("", "No timing available for " + missing.join(", ") + ".");
    const detailNotes = [
      ...new Set(timed.flatMap((name) => trial.detailNotes?.[name] ?? [])),
    ];
    methods.push(
      ...(singleApp ? [] : [trial.summary]),
      ...detailNotes,
      trial.method,
      link("Methodology", trial.source),
    );
  } else if (slug === "miro") {
    return [
      sampleFindings.boards,
      "",
      link(
        "Navigating diagrams",
        evidence("fieldwork/boards") + "#diagram-navigation",
      ),
      "",
    ];
  } else if (slug === "vs-code" && !guideData(slug)) {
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
      link("Large-file results", evidence("editors/edit")),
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

/** An app's written review, in the order the page shows it. */
function reviewMarkdown(review: AppReviewText) {
  return [
    ...(review.clip ? [clipMarkdown(review.clip)] : []),
    ...pointsMarkdown(review, "####"),
    ...(review.quotes ?? []).map(({ text, source, url }) =>
      quoteMarkdown(text, source, url),
    ),
    ...review.questions.flatMap(({ q, a, sources }) => [
      "#### " + q,
      a,
      sources.map(([label, url]) => link(label, url)).join(" · "),
    ]),
    ...(review.link ? [link(...review.link)] : []),
  ].flatMap((part) => [part, ""]);
}

function pilotFeedback(names: readonly string[]): Feedback[] {
  return names.flatMap((name) => {
    const id = pilotIds[name];
    if (!id) return [];
    const sample = communitySample(id);
    return [
      {
        ...sample,
        name,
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
      } = comparisonPage(locale, messages[locale], guide, pageOrders());
      const report =
        locale === "en-US" && guide ? guideScores(guide) : undefined;
      const fieldwork = report?.fieldwork;
      const results = (report?.rows ?? []).map((row) => ({
        ...guideScore(row),
        row,
      }));
      const ungraded = locale === "en-US" ? ungradedApps(guide?.slug) : [];
      const products = [
        originalValues(report?.originalScores),
        ...results.map((result) => appValues(result)),
        ...ungraded.map(({ name }) => ungradedValues(name)),
      ];
      const coverage = gradeCoverage(products);
      const slug = locale === "en-US" ? guide?.slug : undefined;
      const method = guideData(slug)?.method ?? products[0]?.cells[1]?.native;
      const original = originalGuide(slug);
      const source = guide ? alternativesGuide(guide.slug) : undefined;
      const words = slug ? source : undefined;
      const bundle =
        guide && !slug ? loadGuideI18n(locale, "comparison", guide.slug) : null;
      const opening = (key: "lead" | "quickTake") => {
        const text = source?.[key];
        if (!text || !guide) return;
        return slug
          ? text
          : resolveUnit(bundle, "alt:" + guide.slug + ":" + key, text);
      };
      const quickTake = opening("quickTake");
      // Short translated editions omit the English tables. Keep a shared
      // timing qualification with its translated result, once per comparison.
      const data = guide && bundle && guideData(guide.slug);
      const local =
        data &&
        walkGuideData(
          {
            slug: data.slug,
            trial: data.trial,
            additionalTrials: data.additionalTrials,
          },
          (id, en) => resolveUnit(bundle, id, en) ?? "",
        );
      const paired = local
        ? [local.trial, ...(local.additionalTrials ?? [])].flatMap((test) => {
            if (!test?.summary) return [];
            const notes = test.runs.map(({ app }) => test.gradeNotes?.[app]);
            const shared = notes.filter(
              (note, i) => note && notes.indexOf(note) < i,
            );
            return shared.length
              ? [test.summary, "", ...new Set(shared), ""]
              : [];
          })
        : [];
      const trial = slug ? comparisonTrial(slug) : undefined;
      const sample = (label: string, file: string) =>
        `[${label}](https://www.agent-native.com/store-preview/samples/${file})`;
      const faq = slug ? questionsFor(slug) : undefined;
      const grid = fieldwork?.grid ?? (slug ? featureReport(slug) : undefined);
      const localizedGrid =
        guide && locale !== "en-US"
          ? (guideScores(guide).fieldwork?.grid ?? featureReport(guide.slug))
          : undefined;
      const localizedRows =
        guide && locale !== "en-US"
          ? localizedFeatureRows(locale, guide.slug, localizedGrid)
          : {};
      const names = grid?.apps ?? [];
      const listed = [
        ...new Set([...names, ...ungraded.map(({ name }) => name)]),
      ];
      const written = fieldwork?.feedback ?? pilotFeedback(names);
      // The page also shows the counts of apps without a text of their own.
      const feedback = [
        ...written,
        ...names.flatMap((name) => {
          const known = [
            name,
            name + " Browser",
            "Adobe " + name,
            "Microsoft " + name,
          ];
          const counted = written.some((item) => known.includes(item.name))
            ? undefined
            : feedbackFor(undefined, ...known);
          return counted ? [{ period: "", ...counted }] : [];
        }),
      ];
      const reviewQuotes = words
        ? [words.original, ...Object.values(words.apps)].flatMap(
            ({ review }) => review?.quotes ?? [],
          )
        : [];
      const verdict =
        reading?.takeaway ?? (slug ? recommendationFor(slug) : undefined);
      const publisher = sharedEntry(publisherScreens, slug);
      const reference = sharedEntry(interfaceReferences, slug);
      const desktop = sharedEntry(desktopSuites, slug);
      const tracker = sharedEntry(additionalFeatures, slug);
      const comparison =
        slug === "photoshop" ? undefined : (choice ?? reading?.comparison);
      const capture = (label: string, src: string) =>
        link(label, new URL(src, url(path)).href) +
        creditText(src, messages[locale]);
      const finding = slug && compatibility[slug];
      const switching =
        guide &&
        switchingFor(
          slug,
          inPageOrder(guide.slug, guide.apps, pageOrders()),
          finding ? undefined : words?.compatibility,
        );
      const pictures =
        slug &&
        studyPictures(slug, [...(guide?.apps ?? []), ...(words?.outside ?? [])])
          .placed;
      const hosts = [...new Set(tasks.map((t) => t.host))];
      const { featured, rows } = guideModSelection(
        [...new Set(tasks.map(({ mod }) => mod.app))],
        tasks.map(({ mod }) => mod),
      );
      const orderedMods = [...featured.map(({ mod }) => mod), ...rows];
      return {
        title,
        path: sitePathForLocale(path, locale),
        description,
        markdown: [
          "# " + title,
          "",
          opening("lead") ?? description,
          "",
          ...(quickTake
            ? [
                "## " + messages[locale].grades.quickTake,
                "",
                ...quickTake.split("\n").map((choice) => "- " + choice),
                "",
              ]
            : []),
          ...(slug === "photoshop"
            ? [
                ...reviews
                  .filter(({ original }) => original === slug)
                  .map(
                    (review) =>
                      link(review.name, url(review.path)) +
                      " · " +
                      review.reason,
                  ),
                "",
              ]
            : []),
          ...(slug && results.length
            ? [
                "## Grades",
                "",
                featuresText(),
                "",
                ...(guide && report?.rows.length
                  ? [
                      "### " + guide.name,
                      "",
                      ...gradesMarkdown(
                        originalValues(report.originalScores),
                        coverage.shown,
                      ),
                      "",
                    ]
                  : []),
                ...results.flatMap(({ row, ...result }) => {
                  const { compatibility } = result;
                  return [
                    "### " +
                      link(
                        row.app,
                        outsideApp(row.app)?.href ??
                          url(
                            slug === "photoshop"
                              ? benchmarkHref(row)
                              : "/apps/store/" + row.id + "/",
                          ),
                      ),
                    "",
                    ...gradesMarkdown(appValues(result), coverage.shown),
                    "- Feature checks · " +
                      row.supported +
                      " supported, " +
                      row.partial +
                      " partial, " +
                      row.missing +
                      " missing, " +
                      row.unknown +
                      " unverified",
                    ...(compatibility?.total
                      ? [
                          "- " +
                            compatibility.label +
                            " · " +
                            (compatibility.instead ??
                              compatibility.passed +
                                "/" +
                                compatibility.total) +
                            (compatibility.detail
                              ? ". " + compatibility.detail
                              : ""),
                        ]
                      : []),
                    ...(row.reports > 0
                      ? ["- Scored reports · " + row.reports]
                      : []),
                    "",
                  ];
                }),
                ...ungraded.flatMap(({ name, href }) => [
                  "### " + link(name, href),
                  "",
                  ...gradesMarkdown(ungradedValues(name), coverage.shown),
                  "",
                ]),
                gradeNotesMarkdown(coverage),
                ...(() => {
                  const found = fieldwork?.trial
                    ? separateTests(
                        fieldwork.trial,
                        fieldwork.additionalTrials ?? [],
                        guide &&
                          (fieldwork.trial.timedAs?.[guide.name] ?? guide.name),
                      )
                    : null;
                  return found ? [found.sentence, ""] : [];
                })(),
                ...(fieldwork?.trial?.timedVersions ?? []).flatMap(
                  ({ app, timed, checked, others }) =>
                    others
                      ? []
                      : [
                          `We timed ${app} ${timed}. We haven’t timed ${checked}, the version used for most checks on this page.`,
                          "",
                        ],
                ),
                "",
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
                !words && items.length === 1 && items.at(0)
                  ? "## " + items.at(0)?.name
                  : "## Top alternatives",
                "",
              ]
            : []),
          ...(slug && words
            ? [
                ...inPageOrder(
                  slug,
                  [
                    ...(guide?.apps ?? []).map(({ id, name }) => ({
                      id,
                      name,
                      href: url("/apps/store/" + id + "/"),
                    })),
                    ...(words.outside ?? []).map((entry) => {
                      const app = storeEdition(entry);
                      return app && isReleased(app.id)
                        ? { ...entry, href: url("/apps/store/" + app.id + "/") }
                        : entry;
                    }),
                  ],
                  pageOrders(),
                ),
                { id: "original", name: guide?.name ?? "", href: undefined },
              ].flatMap(({ id, name, href }) => {
                const download = publisherOnlyUrl(id);
                const text = productText(words, id);
                const review = id === "original" ? undefined : reviewFor(id);
                const opening =
                  id === "original" ? original?.window : review?.window;
                const slides = withStudyPictures(
                  text?.slides ?? review?.slides ?? [],
                  pictures ? pictures.get(id) : undefined,
                );
                return [
                  "### " + (href ? link(name, href) : name),
                  "",
                  ...(download
                    ? [
                        link(
                          messages[locale].downloadPage.downloadApp.replace(
                            "{{app}}",
                            name,
                          ),
                          download,
                        ),
                        "",
                      ]
                    : []),
                  ...[text?.intro, text?.unique, text?.good, text?.bad].flatMap(
                    (line) => (line ? [line, ""] : []),
                  ),
                  ...galleryMarkdown([opening, ...slides]).flatMap((line) => [
                    line,
                    "",
                  ]),
                  ...(id === "original" && original?.interfaceLink
                    ? [
                        link(
                          original.interfaceLink.text,
                          original.interfaceLink.href,
                        ),
                        "",
                      ]
                    : []),
                  ...(text?.review ? reviewMarkdown(text.review) : []),
                  ...(review
                    ? [link(reviewLinkLabel(review.name), url(review.path)), ""]
                    : []),
                ];
              })
            : []),
          ...(words ? [] : items).flatMap((item) => {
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
              ...(app && isReleased(app.id)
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
          ...(slug && (items.length > 0 || fieldwork?.trial)
            ? [
                "## Pictures",
                "",
                ...(decision
                  ? [
                      ...(shot ? [capture(decision.alt, shot.src), ""] : []),
                      capture(decision.editor.alt, decision.editor.src),
                      "",
                      link(decision.reference.name, decision.reference.url) +
                        " · " +
                        decision.reference.alt,
                      "",
                    ]
                  : [
                      ...(publisher
                        ? [
                            captioned(
                              capture(
                                publisher.app + " · " + publisher.alt,
                                publisher.src,
                              ),
                              publisher.caption,
                            ),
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
                          captioned(
                            capture(image.app + " · " + image.alt, image.src),
                            image.caption,
                          ),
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
                          capture(
                            item.name + " · " + item.description,
                            item.image,
                          ),
                          "",
                        ]),
                    ]),
              ]
            : []),
          ...(feedback.length
            ? [
                "## User feedback",
                "",
                feedbackMeaning,
                "",
                ...feedback.flatMap((item) => [
                  "### " +
                    (item.href ? link(item.name, item.href) : item.name) +
                    (item.period ? " · " + item.period : ""),
                  "",
                  feedbackMarkdown({
                    ...item,
                    quotes: (item.quotes ?? []).filter(
                      ({ href, text }) =>
                        !reviewQuotes.some(
                          (quote) => quote.url === href && quote.text === text,
                        ),
                    ),
                  }),
                  "",
                ]),
                dataDate("sentiment"),
                "",
              ]
            : []),
          ...(slug
            ? [
                ...featureReportMarkdown(slug, grid),
                ...(tracker && names.includes(tracker.app)
                  ? [
                      `### Additional ${tracker.app} features`,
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
                ...(trial && !finding && !guideData(slug)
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
          ...(guide &&
          locale !== "en-US" &&
          localizedGrid &&
          localizedRows.featureNames
            ? [
                ...featureReportMarkdown(
                  guide.slug,
                  localizedGrid,
                  localizedRows.featureNames,
                ),
              ]
            : []),
          ...(switching
            ? switchingMarkdown(switching).flatMap((part) => [part, ""])
            : []),
          ...(!finding && !switching && words?.compatibility
            ? [
                "## " + words.compatibility.heading,
                "",
                ...(words.compatibility.table
                  ? [fileTableMarkdown(words.compatibility.table), ""]
                  : []),
                words.compatibility.body,
                "",
                link(
                  words.compatibility.evidence.label,
                  new URL(words.compatibility.evidence.href, url("/")).href,
                ),
                "",
              ]
            : []),
          ...(finding
            ? [
                (switching ? "### " : "## ") + "File compatibility",
                "",
                finding,
                "",
                ...(slug === "photoshop"
                  ? [
                      sampleFindings.poster,
                      sample("Photoshop", "riviera-photoshop.webp"),
                      sample("Compositor", "riviera-compositor.webp"),
                      link(
                        "Poster results",
                        evidenceUrl.replace(
                          "/README.md",
                          "/fieldwork/visual/template-edits.md#riviera-travel-poster",
                        ),
                      ),
                      "",
                      "Three 32-bit files and one artboard with a different crop couldn’t be compared.",
                      link(
                        "How the two Mac apps compare",
                        evidence("psd-import/mac-apps"),
                      ),
                    ]
                  : []),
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
          ...(slug === "miro" && !guideData(slug)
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
                ...performance(
                  slug,
                  primaryTimingNames(fieldwork),
                  fieldwork?.trial,
                  coverage.notes,
                ),
                ...(fieldwork?.additionalTrials ?? []).flatMap((t) =>
                  performance(
                    slug,
                    t.runs.map((r) => r.app),
                    t,
                    coverage.notes,
                  ),
                ),
              ]
            : paired.length
              ? ["## " + messages[locale].section.performance, "", ...paired]
              : []),
          ...(slug
            ? [
                "## Price",
                "",
                ...(original?.plans ? [original.plans, ""] : []),
                ...listed.flatMap((name) => {
                  const price =
                    slug === "photoshop" ? editorPrice(name) : prices[name];
                  return price
                    ? [
                        "- " +
                          priceMarkdown(
                            name,
                            price,
                            "https://www.agent-native.com",
                          ),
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
                ...(results.length
                  ? [
                      "## " + developmentTitle,
                      "",
                      ...developmentMarkdown(
                        names,
                        developmentReasons(products),
                      ),
                      "",
                    ]
                  : []),
                ...(listed.some((name) => options[name])
                  ? [
                      "## Customization",
                      "",
                      ...listed.flatMap((name) => {
                        const custom = options[name];
                        return custom
                          ? [
                              "- " +
                                name +
                                " · " +
                                link(custom.note, custom.url),
                            ]
                          : [];
                      }),
                      "",
                    ]
                  : []),
              ]
            : []),
          ...hosts.flatMap((host) => [
            ...(slug ? ["## Mods for " + host, ""] : []),
            ...(slug
              ? [
                  modIntro(
                    tasks.find((t) => t.host === host)?.mod.app ?? "",
                    host,
                  ) +
                    " " +
                    link(
                      modGuide.name,
                      url(modGuide.about.path) + modGuide.about.hash,
                    ),
                  "",
                ]
              : []),
            ...(decision && host === choice?.columns[0]
              ? [decision.example, ""]
              : []),
            ...orderedMods
              .flatMap((mod) =>
                tasks.filter((t) => t.host === host && t.mod.id === mod.id),
              )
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
            ...((words?.modPrompt && host === hosts[0]) ||
            (choice && host === choice.columns[0])
              ? [
                  modGuide.example,
                  "",
                  "> " + (words?.modPrompt ?? choice?.prompt),
                  "",
                ]
              : []),
          ]),
          ...(original?.choices.length && guide
            ? [
                "## " +
                  store.otherAlternatives.replace("{{product}}", guide.name),
                "",
                reviewCopy.outside,
                "",
                ...original.choices.map((item) =>
                  [
                    "- " + link(item.name, item.href) + " " + item.fit,
                    choiceDetails(item),
                    item.source &&
                      link(
                        choiceSource(item, (date) =>
                          store.sourceChecked.replace("{{date}}", date),
                        ),
                        item.source[1],
                      ),
                  ]
                    .filter(Boolean)
                    .join(" "),
                ),
                "",
              ]
            : []),
          ...(verdict ? ["## Should you switch?", "", verdict, ""] : []),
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
          ...(slug && results.length && method
            ? ["## " + reviewCopy.methodology, "", method, ""]
            : []),
          ...(slug
            ? (guideData(slug)?.links ?? []).map(
                ({ label, href }) => "- " + link(label, href),
              )
            : []),
          ...(words?.credits
            ? [
                "## Credits",
                "",
                ...words.credits.map(
                  (item) => "- " + inlineMarkdown(creditParts([item])),
                ),
                "",
              ]
            : []),
          fullCreditsMarkdown(
            messages[locale].templateLanding.assets.imageCredits,
          ),
          "",
        ].join("\n"),
      };
    });
  });
}
