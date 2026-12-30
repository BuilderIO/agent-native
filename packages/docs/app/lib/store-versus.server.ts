import { reviewFor } from "../components/store-site/guides";
import type {
  VersusApp,
  VersusGuide,
} from "../components/store-site/guides/versus/types";
import {
  benchmarkFeedback,
  feedbackFor,
} from "../components/store-site/store-community-data";
import { development } from "../components/store-site/store-development";
import {
  speedScores,
  withoutQuickTasks,
} from "../components/store-site/store-fieldwork";
import type { FeatureGrid } from "../components/store-site/store-photo-report-data";
import {
  featureScore,
  type RankingRows,
} from "../components/store-site/store-scoring";
import { reviewReport } from "./store-review.server";

type Row = RankingRows[number];

function counts(grid: FeatureGrid, index: number) {
  const marks = grid.rows.map(({ values }) => values.at(index));
  const count = (status: string) =>
    marks.filter((mark) => mark === status).length;
  return {
    supported: count("verified"),
    partial: count("mod") + count("partial"),
    missing: count("missing"),
    unknown: count("unknown"),
  };
}

/** What we already know about an app, whichever product its review is about. */
function known(app: VersusApp, slug: string): { row: Row; reports?: Reports } {
  const review = reviewFor(app.id);
  if (review) {
    const { score, feedback } = reviewReport(review);
    return { row: score, reports: feedbackFor({ feedback }, app.name) };
  }
  const reports = feedbackFor(
    app.reports && { feedback: [app.reports] },
    app.name,
  );
  const feedback = benchmarkFeedback(reports?.sources ?? []);
  return {
    reports,
    row: {
      app: app.name,
      id: app.id,
      slug,
      original: "",
      originalFeedback: { score: null, reports: 0 },
      category: "other",
      outside: Boolean(app.outside),
      reasons: {
        ...(!reports && {
          "User feedback": {
            status: "Not tested" as const,
            sentence: `We haven’t counted what people say about ${app.name} yet.`,
          },
        }),
        ...(!development(app.name) && {
          Development: {
            status: "Not tested" as const,
            sentence: `We haven’t checked ${app.name}’s recent changes yet.`,
          },
        }),
      },
      features: null,
      supported: 0,
      partial: 0,
      missing: 0,
      unknown: 0,
      performance: null,
      feedback: feedback.score,
      feedbackGap: feedback.gap,
      feedbackSource: undefined,
      feedbackCount: feedback.total || undefined,
      reports: feedback.total,
      whyMissing: { Compatibility: undefined },
    },
  };
}
type Reports = ReturnType<typeof feedbackFor>;

/**
 * Compatibility, Development and User feedback carry over from each app’s own
 * review. Features and Performance there compare it with another product, so
 * this page works both out again from its own table and timings.
 */
export function versusReport(guide: VersusGuide) {
  const names = guide.apps.map(({ name }) => name);
  if (String(guide.grid.apps) !== String(names))
    throw new Error(
      "The feature table needs both apps in order: " + guide.slug,
    );
  const { performance } = guide;
  const trials = performance
    ? [performance.trial, ...(performance.extras ?? [])].flatMap(
        (trial) => withoutQuickTasks(trial) ?? [],
      )
    : [];
  const speeds =
    performance && !performance.ungraded
      ? speedScores(names, performance.trial, performance.extras)
      : [];
  const apps = guide.apps.map((app, index) => {
    const { row, reports } = known(app, guide.slug);
    const {
      performanceHref: _href,
      performanceNote: _note,
      performanceRange: _range,
      retiming: _retiming,
      reasons,
      ...rest
    } = row;
    const speed = speeds.at(index);
    const note = performance?.trial.gradeNotes?.[app.name];
    const score: Row = {
      ...rest,
      ...(guide.compatibility === "none" && { slug: guide.slug }),
      // A review’s reasons are about the grades it gave, against another product.
      reasons: reviewFor(app.id) ? undefined : reasons,
      ...counts(guide.grid, index),
      features: featureScore(guide.grid.rows, index),
      performance: speed?.score ?? null,
      ...(speed?.range && { performanceRange: speed.range }),
      ...(speed && note && { performanceNote: note }),
    };
    return { ...app, score, reports, review: reviewFor(app.id)?.path };
  });
  return { guide, apps, trials };
}
