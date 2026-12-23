import {
  alternativesGuide,
  originalGuide,
} from "../components/store-site/guides";
import { sharedEntry } from "../components/store-site/guides/comparisons";
import { standardFor } from "../components/store-site/guides/formats";
import type { AppGuide } from "../components/store-site/guides/types";
import { additionalFeatures } from "../components/store-site/store-additional-features-data";
import {
  alternatives,
  type Comparison,
} from "../components/store-site/store-alternatives-data";
import {
  pilotIds,
  communitySample,
  benchmarkFeedback,
} from "../components/store-site/store-community-data";
import { development } from "../components/store-site/store-development";
import { speedRatios } from "../components/store-site/store-fieldwork";
import { performanceReading } from "../components/store-site/store-performance-reading";
import { featureReport } from "../components/store-site/store-photo-report-data";
import {
  comparesFiles,
  featureScore,
} from "../components/store-site/store-scoring";
import { ownReports, storeFieldwork } from "./store-fieldwork.server";

// Products in the original four guides have a dedicated collection. The same
// products can also appear in fieldwork samples, with overlapping accounts.
function featureCounts() {
  return { supported: 0, partial: 0, missing: 0, unknown: 0 };
}
/** The guide's rows with a review's app added, so the original scores the same on both pages. */
export function reviewGrid(guide: Comparison, review: AppGuide) {
  if (review.table) return review.table;
  const grid = featureReport(guide.slug, review.id);
  const features: Partial<AppGuide["features"]> = review.features;
  if (!grid || !features) return grid;
  const column = grid.apps.length;
  return {
    apps: [...grid.apps, review.name],
    rows: grid.rows.map((row) => {
      const answer = features[row.id];
      if (!answer)
        throw new Error("Missing " + row.id + " answer for " + review.id);
      return {
        ...row,
        note: answer.note,
        values: [...row.values, answer.value],
        sources: [...row.sources, answer.source],
        tested: [...(row.tested ?? []), ...(answer.tested ? [column] : [])],
      };
    }),
  };
}

function readGuide(guide: Comparison, review?: AppGuide) {
  const { slug, name } = guide;
  // A review with its own table came out first, so it takes nothing from the guide.
  const shared = review?.table ? undefined : storeFieldwork("en-US", slug);
  const own = (review?.features || review?.table) && reviewGrid(guide, review);
  const fieldwork = own
    ? {
        ...shared,
        grid: own,
        feedback: [
          ...(review.reports ?? []).map(ownReports),
          ...(shared?.feedback ?? []),
        ],
      }
    : shared;
  const grid = fieldwork?.grid ?? featureReport(slug);
  if (!grid) throw new Error("Missing comparison grid: " + slug);
  const originalName =
    slug === "vs-code" ? "VS Code" : slug === "photoshop" ? "Photoshop" : name;
  const original = grid.apps.indexOf(originalName);
  if (original < 0) throw new Error("Missing original product: " + slug);
  const tracker = sharedEntry(additionalFeatures, slug);
  const features = grid.apps.map((app, index) =>
    featureScore(
      grid.rows,
      index,
      app === tracker?.app ? tracker.rows.map(({ status }) => status) : [],
    ),
  );
  const byApp = grid.apps.map((app, index) => ({
    app,
    ...featureCounts(),
    features: features.at(index) ?? null,
  }));
  for (const row of grid.rows) {
    for (const [index, status] of row.values.entries()) {
      if (index === original) continue;
      const bucket =
        status === "verified"
          ? "supported"
          : status === "mod"
            ? "partial"
            : status;
      const app = byApp.at(index);
      if (!app) throw new Error("Unexpected comparison column: " + slug);
      app[bucket]++;
    }
  }
  const products = grid.apps.map((product) => {
    const id = pilotIds[product];
    const sources = id
      ? communitySample(id).sources
      : (fieldwork?.feedback?.find(
          (item) => item.name === product || item.name === product + " Browser",
        )?.sources ?? []);
    return { product, sources };
  });
  return {
    byApp: byApp.filter((_, i) => i !== original),
    products,
    fieldwork,
    grid,
    original,
    originalFeatures: features.at(original) ?? null,
  };
}
const groups = {
  creative: ["photoshop", "figma"],
  office: ["excel", "word", "powerpoint"],
  editors: ["vs-code", "claude-code"],
  data: ["miro", "datagrip", "google-chrome"],
};

// Both editions use the same fieldwork snapshot for scores and observations.
// A review can add an app the guide leaves out.
export function guideScores(guide: Comparison, review?: AppGuide) {
  const category =
    Object.entries(groups).find(([, slugs]) =>
      slugs.includes(guide.slug),
    )?.[0] ?? "other";
  const { byApp, products, fieldwork, grid, original, originalFeatures } =
    readGuide(guide, review);
  const trial = fieldwork?.trial;
  const ratios = speedRatios(
    grid.apps,
    trial,
    guide.slug,
    fieldwork?.additionalTrials,
  );
  const rows = byApp.flatMap((row) => {
    const index = products.findIndex((p) => p.product === row.app);
    const ratio = ratios[index];
    const app = [
      ...guide.apps,
      ...(review?.features || review?.table ? [review] : []),
    ].find((a) => a.name === row.app || a.name === row.app + " Browser");
    const outside = alternativesGuide(guide.slug)?.outside?.find(
      ({ name }) => name === row.app,
    );
    const id = app?.id ?? outside?.id;
    if (!id) return [];
    const sources = products[index]?.sources ?? [];
    const feedback = benchmarkFeedback(sources);
    return [
      {
        ...row,
        category,
        id,
        outside: Boolean(outside),
        slug: guide.slug,
        original: guide.name,
        performance: ratio ? 100 / ratio : null,
        reading: ratio
          ? undefined
          : performanceReading(
              row.app,
              [trial, ...(fieldwork?.additionalTrials ?? [])].find((t) =>
                t?.runs.some((run) => run.app === row.app),
              ) ?? trial,
            ),
        feedback: feedback.score,
        feedbackGap: feedback.gap,
        reports: feedback.total,
      },
    ];
  });
  const ratio = ratios.at(original);
  const feedback = benchmarkFeedback(products.at(original)?.sources ?? []);
  const originalScores = {
    features: originalFeatures,
    performance: ratio ? 100 / ratio : null,
    feedback: feedback.score,
    feedbackGap: feedback.gap,
    development: development(guide.name)?.score ?? null,
    compares: comparesFiles(guide.slug),
    standard: standardFor(guide.slug, guide.name),
    discontinued: originalGuide(guide.slug)?.discontinued,
  };
  return { rows, fieldwork, grid, original, originalScores };
}

export function benchmarkRows() {
  return alternatives.flatMap((guide) =>
    guideScores(guide).rows.filter(
      ({ category, id, outside }) =>
        !outside &&
        category !== "other" &&
        id !== "univer" &&
        id !== "openslide",
    ),
  );
}
