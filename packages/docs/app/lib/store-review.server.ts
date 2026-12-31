import {
  alternativesGuide,
  outsideApp,
  reviewFor,
  reviewOriginal,
  reviews,
  reviewSections,
} from "../components/store-site/guides";
import { highlightsFor } from "../components/store-site/guides/highlights";
import {
  clipMarkdown,
  fileTableMarkdown,
  fullCreditsMarkdown,
  galleryMarkdown,
  inlineMarkdown,
  pointsMarkdown,
  priceMarkdown,
  studiesMarkdown,
  switchingMarkdown,
} from "../components/store-site/guides/markdown";
import { reviewMedia } from "../components/store-site/guides/study-pictures";
import { switchingFor } from "../components/store-site/guides/switching";
import type { AppGuide } from "../components/store-site/guides/types";
import { creditParts } from "../components/store-site/guides/works";
import {
  reviewsDirectory,
  reviewsDirectoryMarkdown,
} from "../components/store-site/reviews-directory";
import { alternatives } from "../components/store-site/store-alternatives-data";
import {
  feedbackFor,
  feedbackMarkdown,
  feedbackMeaning,
} from "../components/store-site/store-community-data";
import { questionsFor } from "../components/store-site/store-comparison-questions";
import { editorPrice } from "../components/store-site/store-comparison-sources";
import { storeApps } from "../components/store-site/store-content";
import { dataDate } from "../components/store-site/store-data-date";
import { developmentMarkdown } from "../components/store-site/store-development";
import {
  overSign,
  withoutQuickTasks,
} from "../components/store-site/store-fieldwork";
import { psdNote } from "../components/store-site/store-file-fidelity";
import type { guideScore as scoreGuide } from "../components/store-site/store-file-results";
import { modIntro } from "../components/store-site/store-mod-ideas";
import {
  labels,
  evidenceUrl,
} from "../components/store-site/store-photo-report-data";
import { reviewCopy } from "../components/store-site/store-review-data";
import {
  appValues,
  featuresText,
  developmentReasons,
  gradeCoverage,
  gradeNotesMarkdown,
  gradesMarkdown,
  originalValues,
} from "../components/store-site/store-scoring";
import enUS from "../i18n/en-US";
import { ownReports, storeFieldwork } from "./store-fieldwork.server";
import { guideScores, reviewGrid } from "./store-report.server";

function requiredCell<T>(cells: T[], index: number) {
  const value = cells.at(index);
  if (value === undefined) throw new Error("Incomplete review matrix");
  return value;
}
export function reviewReport(review: AppGuide) {
  const guide = alternatives.find((g) => g.slug === review.original);
  if (!guide) throw new Error("Missing comparison: " + review.original);
  const scores = guideScores(guide, review);
  const { rows, originalScores } = scores;
  const separateTrial =
    review.id === "marktext" || review.id === "stackedit"
      ? storeFieldwork("en-US", review.id)?.trial
      : undefined;
  const fieldwork =
    scores.fieldwork && separateTrial
      ? {
          ...scores.fieldwork,
          additionalTrials: [{ ...separateTrial, graded: false, apart: true }],
        }
      : scores.fieldwork;
  const grid = reviewGrid(guide, review) ?? fieldwork?.grid;
  if (!grid) throw new Error("Missing feature grid");
  const score = rows.find((row) => row.id === review.id);
  if (!score) throw new Error("Missing score for " + review.id);
  const names = [review.name, reviewOriginal(review).name];
  const indices = names.map((name) => grid.apps.indexOf(name));
  if (indices.includes(-1)) throw new Error("Missing editor for " + review.id);
  const pair = {
    apps: names,
    rows: grid.rows.map((row) => ({
      ...row,
      note: review.notes?.[row.id] ?? row.note,
      values: indices.map((i) => requiredCell(row.values, i)),
      sources: indices.map((i) => requiredCell(row.sources, i)),
      tested: indices.flatMap((i, index) =>
        row.tested?.includes(i) ? [index] : [],
      ),
      // These point at columns too, so they move with them.
      ...(row.reasons && {
        reasons: indices.map((i) => row.reasons?.[i] ?? ""),
      }),
      ...(row.shown && {
        shown: indices.flatMap((i, index) =>
          row.shown?.includes(i) ? [index] : [],
        ),
      }),
    })),
  };
  const shared = fieldwork?.trial;
  // Without performance text the page has no timing section, so Markdown skips it too.
  const has = (trial: { runs: { app: string }[] }) =>
    trial.runs.some((run) => run.app === review.name);
  const apart = fieldwork?.additionalTrials?.find(
    (trial) => (trial.apart || trial.graded) && has(trial),
  );
  const timedApart = Boolean(apart && !(shared && has(shared)));
  const panelTrials = [
    ...(shared ? [shared] : []),
    ...(fieldwork?.additionalTrials ?? []),
  ];
  const originalName = reviewOriginal(review).name;
  // The test a review draws first stays, even when it is apart from the main one.
  const drawn = fieldwork?.additionalTrials?.find(
    (trial) =>
      String(trial.runs.map((run) => run.app)) ===
      String(review.performanceText?.chart),
  );
  const everyTrial = review.performance
    ? [
        ...(shared && !timedApart
          ? [
              {
                ...shared,
                ...(review.speed && { scope: review.speed }),
                runs: shared.fullGroup
                  ? shared.runs
                  : shared.runs.filter((run) => pair.apps.includes(run.app)),
              },
            ]
          : []),
        ...(fieldwork?.additionalTrials ?? [])
          // Every app ran the launch test, which a review can leave out.
          .filter(
            (trial) =>
              has(trial) &&
              (trial === drawn || !(trial.apart && shared && has(shared))) &&
              (trial.graded || trial.runs.length <= 2 || review.launch),
          )
          .map((trial) =>
            trial.runs.length > 2 && !trial.apart && !trial.fullGroup
              ? {
                  ...trial,
                  ...(review.launch && { scope: review.launch }),
                  runs: trial.runs.filter((run) => pair.apps.includes(run.app)),
                }
              : trial,
          ),
      ]
    : [];
  // A grade comes from the whole group, so its review shows every task that counts.
  // Without one, a task that’s quick in both of these apps stays out.
  const speedGrade = score.performance ?? originalScores.performance;
  // The page needs both texts to show the times behind this app’s grade. A grade
  // from another guide’s test links to the times there instead.
  if (
    score.performance !== null &&
    !score.performanceHref &&
    !(review.performance?.trim() && reviewOriginal(review).performance)
  )
    throw new Error("Missing performance text: " + review.id);
  const trials =
    speedGrade === null
      ? everyTrial.flatMap((trial) => withoutQuickTasks(trial) ?? [])
      : everyTrial;
  const guideOutside = alternativesGuide(guide.slug)?.outside ?? [];
  const related = [
    {
      name: reviewOriginal(review).guideLink,
      path: guide.path,
      icon: reviewOriginal(review).icon,
    },
    ...guide.apps
      .filter((app) => app.id !== review.id)
      .map((app) => {
        const other = reviewFor(app.id);
        const icon = "/store-preview/icons/" + app.icon;
        return other
          ? { name: other.name + " review", path: other.path, icon }
          : { name: app.name, path: "/apps/store/" + app.id + "/", icon };
      }),
    // These links stay on this site, so an app outside the Store needs a review.
    // A review can bring its own app, which its guide may not list.
    ...reviews
      .filter(
        ({ id, original }) =>
          id !== review.id &&
          (original === review.original ||
            guideOutside.some((app) => app.id === id)) &&
          !guide.apps.some((app) => app.id === id),
      )
      .flatMap((other) => {
        const app =
          outsideApp(other.name) ?? storeApps.find(({ id }) => id === other.id);
        return app
          ? [
              {
                name: other.name + " review",
                path: other.path,
                icon: "/store-preview/icons/" + app.icon,
              },
            ]
          : [];
      }),
  ];
  const originalInReviewTrials = trials.some((trial) =>
    trial.runs.some((run) => run.app === originalName),
  );
  const originalSpeedHref =
    originalScores.performance !== null && !originalInReviewTrials
      ? guide.path + "#performance"
      : undefined;
  const separateSpeedNotice =
    timedApart &&
    score.performance !== null &&
    originalScores.performance !== null
      ? `${review.name} and ${originalName} were timed in separate tests, so their speed grades can’t be compared directly.`
      : undefined;
  return {
    review,
    score,
    originalScores,
    grid: pair,
    trials,
    panelTrials,
    originalSpeedHref,
    separateSpeedNotice,
    feedback: [
      ...(review.features || review.table
        ? []
        : (review.reports ?? []).map(ownReports)),
      ...(fieldwork?.feedback ?? []),
    ],
    highlights: highlightsFor(review.id),
    related,
  };
}

export function buildReviewPages(
  guideScore: typeof scoreGuide,
  siteUrl: string,
) {
  const directory = {
    path: reviewsDirectory.path,
    title: reviewsDirectory.title,
    description: reviewsDirectory.description,
    markdown: reviewsDirectoryMarkdown(siteUrl),
  };
  const pages = reviews.map((review) => {
    const canonical = new URL(review.path, siteUrl);
    const original = reviewOriginal(review);
    const pictures = reviewMedia(review);
    const { windows } = pictures;
    const slides = [...pictures.app, ...pictures.original];
    const outside = outsideApp(review.name);
    const {
      score: row,
      grid,
      trials,
      feedback,
      highlights,
      related,
      originalScores,
    } = reviewReport(review);
    const result = guideScore(row);
    const { project } = result;
    const grades = [
      { ...appValues(result), name: review.name },
      originalValues(originalScores),
    ] as const;
    const coverage = gradeCoverage([...grades]);
    const quotes = highlights.map(({ url: href, ...quote }) => ({
      ...quote,
      href,
    }));
    const samples = [review.name, original.name].flatMap((name) => {
      const item = feedbackFor({ feedback }, name);
      if (!item) return [];
      if (name !== review.name || !quotes.length) return [item];
      return [{ ...item, quotes }];
    });
    const { verdict } = review;
    const switching = switchingFor(
      review.original,
      [review],
      review.compatibility.samples ? undefined : review.compatibility,
    );
    const markdown = [
      "# " + review.title,
      ...(verdict?.intro === ""
        ? []
        : [verdict?.intro ?? review.intro ?? review.description]),

      "## Grades",
      "### " + review.name,
      gradesMarkdown(grades[0], coverage.shown).join("\n"),
      "### " + original.name,
      gradesMarkdown(grades[1], coverage.shown).join("\n"),
      gradeNotesMarkdown(coverage).replaceAll("](/", `](${siteUrl}/`),
      ...(review.gradeNote ? [review.gradeNote] : []),
      featuresText(original.name),
      ...(verdict ? pointsMarkdown(verdict, "##") : []),
      "## " + review.headline,
      review.body,
      ...galleryMarkdown([...(windows[0] ? windows : []), ...slides]),
      ...(review.clip ? [clipMarkdown(review.clip)] : []),
      ...(original.interfaceLink
        ? [inlineMarkdown([original.interfaceLink])]
        : []),
      review.result,
      review.snag,
      ...(review.proof
        ? [
            "[" +
              reviewCopy.proof +
              "](" +
              evidenceUrl.replace(
                "README.md",
                "fieldwork/visual/README.md#" + review.proof,
              ) +
              ")",
          ]
        : []),
      "## " + review.comparison,
      review.tradeoff,
      ...grid.rows.map(
        (item) =>
          "### " +
          item.name +
          "\n\n" +
          grid.apps
            .map((app, i) => {
              const reason = item.shown?.includes(i)
                ? item.reasons?.[i]
                : undefined;
              const text =
                app + " · " + (reason ?? labels[requiredCell(item.values, i)]);
              const source = item.sources[i];
              return source ? `[${text}](${source})` : text;
            })
            .join(" · ") +
          (item.note ? "\n\n" + item.note : ""),
      ),
      ...(switching ? switchingMarkdown(switching) : []),
      ...(switching && !review.compatibility.samples
        ? []
        : [
            (switching ? "### " : "## ") + review.compatibility.heading,
            ...(review.compatibility.table
              ? [fileTableMarkdown(review.compatibility.table)]
              : []),
            `${review.compatibility.body} [${review.compatibility.evidence.label}](${review.compatibility.evidence.href})`.trim(),
          ]),
      ...(review.compatibility.samples ? [psdNote] : []),
      ...(trials.length ? ["## Performance"] : []),
      ...trials.flatMap((t) => [
        t.summary,
        ...new Set(t.runs.flatMap(({ app }) => t.gradeNotes?.[app] ?? [])),
      ]),
      ...(trials.length ? [dataDate("performance")] : []),
      ...studiesMarkdown(reviewSections(review)),
      "## " + reviewCopy.cost,
      original.plans || undefined,
      ...grid.apps.map((name) => {
        return priceMarkdown(name, editorPrice(name), canonical.origin);
      }),
      "## " + reviewCopy.voice,
      feedbackMeaning,
      ...samples.flatMap((sample) => [
        "### " + sample.name,
        feedbackMarkdown(sample),
        ...(sample.href ? ["[Reports](" + sample.href + ")"] : []),
      ]),
      review.feedback,
      ...(review.credits
        ? [
            "## Credits",
            ...review.credits.map(
              (item) => "- " + inlineMarkdown(creditParts([item])),
            ),
          ]
        : []),
      fullCreditsMarkdown(enUS.templateLanding.assets.imageCredits),
      ...(project
        ? [
            "## Development",
            review.activity,
            developmentMarkdown(
              [review.name, original.name],
              developmentReasons(grades),
            ).join("\n"),
          ]
        : []),
      ...(modIntro(review.id, review.name)
        ? ["## Mods", modIntro(review.id, review.name)]
        : []),
      "## Should you switch?",
      review.takeaway,
      "## Frequently asked questions",
      ...(questionsFor(review.id) ?? []).flatMap(
        ([question, answer, label, href]) => [
          "### " + question,
          answer,
          `[${label}](${new URL(href, canonical).href})`,
        ],
      ),
      outside
        ? `[${outside.action}](${outside.href})`
        : `[Get ${review.name}](/apps/store/${review.id}/)`,
      ...(trials.length || review.method?.length
        ? ["## How we tested", review.edition]
        : []),
      ...(review.method ?? []).map(inlineMarkdown),
      ...trials.flatMap((t) => [
        t.scope,
        ...t.runs.flatMap((r) =>
          r.tasks.map(
            (task) =>
              r.app +
              " · " +
              task.task +
              " (ms) · " +
              task.ms.map((ms, i) => overSign(task, i) + ms).join(", "),
          ),
        ),
        ...new Set(t.runs.flatMap(({ app }) => t.detailNotes?.[app] ?? [])),
        t.method,
        "[Measurements](" + t.source + ")",
      ]),
      "## " + reviewCopy.related,
      ...related.map(
        ({ name, path }) => `- [${name}](${new URL(path, canonical).href})`,
      ),
    ]
      .filter((part) => part !== undefined)
      .join("\n\n");
    return {
      path: review.path,
      title: review.title,
      description: review.description,
      markdown,
    };
  });
  return [directory, ...pages];
}
