import {
  DEFAULT_DOCS_LOCALE,
  docsLocaleFromSegment,
  sitePathForLocale,
} from "../components/docs-locale";
import { reviewFor, reviewOriginal } from "../components/store-site/guides";
import { questionsFor } from "../components/store-site/store-comparison-questions";
import type { Trial } from "../components/store-site/store-fieldwork";
import {
  comparisonBundleInput,
  gradingTrialIndex,
  missingPairedNotes,
} from "./comparison-bundle.server";
import { localizedEvidenceLabels } from "./evidence-labels.server";
import {
  localizeFeatureGrid,
  localizedFeatureRows,
} from "./feature-rows.server";
import { walkGuideData } from "./guides-i18n-walk";
import { loadGuideI18n, resolveUnit } from "./guides-i18n.server";
import { localizedReviewCopy } from "./localized-review-copy.server";
import { socialCard } from "./social-card.server";
import { localizedSpeed } from "./store-report.server";
import { reviewReport } from "./store-review.server";
import { localizedTaskLabels } from "./task-labels.server";
export async function loadLocalizedReview(
  localeSegment: string | undefined,
  reviewId: string | undefined,
) {
  const review = reviewFor(reviewId);
  if (!review) return null;
  const locale = localeSegment
    ? docsLocaleFromSegment(localeSegment)
    : DEFAULT_DOCS_LOCALE;
  if (!locale) return null;
  if (locale === "en-US") {
    return {
      ...reviewReport(review),
      original: reviewOriginal(review),
      questions: undefined as ReturnType<typeof questionsFor>,
      taskLabels: undefined as Record<string, string> | undefined,
      locale,
      card: socialCard(review.path),
    };
  }
  const applied = localizedReviewCopy(locale, review);
  if (!applied) return null;
  const base = reviewReport(review);
  const slug = review.original;
  const labels = localizedFeatureRows(locale, slug, base.grid);
  const bundle = loadGuideI18n(locale, "comparison", slug);
  const { trial, additionalTrials, speedNotes } = comparisonBundleInput(slug);
  const local = walkGuideData(
    { slug, trial, additionalTrials, speedNotes },
    (key, en) => resolveUnit(bundle, key, en) ?? en,
  );
  const grid = {
    ...base.grid,
    rows: base.grid.rows.map((row) => {
      if (!row.note) return row;
      const note =
        review.notes?.[row.id] !== undefined
          ? applied.rev.notes?.[row.id]
          : resolveUnit(bundle, `cmp:${slug}:row:${row.id}.note`, row.note);
      return { ...row, note: note && note !== row.note ? note : undefined };
    }),
  };
  const paired = missingPairedNotes(trial, local.trial);
  function visible<T extends typeof base.score | typeof base.originalScores>(
    row: T,
  ) {
    if (!row.performanceNote) return localizedSpeed(row, paired);
    const app = "app" in row ? row.app : row.name;
    const name = trial?.timedAs?.[app] ?? app;
    const key = [base.review.id + ":" + app, app].find(
      (id) => speedNotes[id] === row.performanceNote,
    );
    // The note belongs to whichever of the page's tests graded the app.
    const index = gradingTrialIndex(
      trial,
      additionalTrials,
      name,
      row.performanceNote,
    );
    const note = key
      ? local.speedNotes[key]
      : [local.trial, ...(local.additionalTrials ?? [])][index]?.gradeNotes?.[
          name
        ];
    return localizedSpeed(row, paired, note);
  }
  function translateTrial(item: Trial): Trial {
    const matches = (source: Trial) =>
      source.source === item.source &&
      source.summary === item.summary &&
      source.method === item.method;
    const index = additionalTrials?.findIndex(matches) ?? -1;
    const translated =
      index >= 0
        ? local.additionalTrials?.[index]
        : trial && matches(trial)
          ? local.trial
          : undefined;
    if (!translated) return item;
    const localized = {
      ...item,
      method: translated.method,
      summary: translated.summary,
    };
    if (translated.gradeNotes) localized.gradeNotes = translated.gradeNotes;
    else delete localized.gradeNotes;
    if (translated.detailNotes) localized.detailNotes = translated.detailNotes;
    else delete localized.detailNotes;
    return localized;
  }
  const score = visible(base.score);
  const originalScores = visible(base.originalScores);
  const reason = applied.gr?.[review.name]?.Performance?.sentence;
  const originalOnly =
    score.performance === null && originalScores.performance !== null;
  const original = applied.orig ?? reviewOriginal(review);
  const guidePath = "/apps/alternatives/" + slug + "/";
  const related = base.related.map((item) =>
    item.path === guidePath && original.guideLink
      ? { ...item, name: original.guideLink }
      : item,
  );
  return {
    ...base,
    related,
    score,
    originalScores,
    originalSpeedHref:
      base.originalSpeedHref &&
      sitePathForLocale("/apps/alternatives/" + slug + "/", locale) +
        "#performance",
    translatedSpeedNotes:
      originalOnly &&
      reason &&
      reason !== base.score.reasons?.Performance?.sentence
        ? [
            review.name + ": " + reason,
            ...(originalScores.performanceNote
              ? [originalScores.performanceNote]
              : []),
          ]
        : [],
    trials: base.trials.map(translateTrial),
    panelTrials: base.panelTrials.map(translateTrial),
    ...labels,
    evidenceLabels: localizedEvidenceLabels(locale, base.grid.apps),
    grid: localizeFeatureGrid(locale, slug, grid, labels),
    taskLabels: localizedTaskLabels(locale, [
      ...base.trials,
      ...base.panelTrials,
    ]),
    review: applied.rev,
    original,
    highlights: applied.hl ?? [],
    ...(applied.rev.questions && { questions: applied.rev.questions }),
    locale,
    card: socialCard(review.path),
  };
}
