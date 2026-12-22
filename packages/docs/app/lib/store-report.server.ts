import { alternativesGuide } from "../components/store-site/guides";
import {
  alternatives,
  type Comparison,
} from "../components/store-site/store-alternatives-data";
import {
  pilotIds,
  communitySample,
  communityScore,
  benchmarkFeedback,
} from "../components/store-site/store-community-data";
import { appGroups, groupForApp } from "../components/store-site/store-content";
import { development } from "../components/store-site/store-development";
import { speedRatios } from "../components/store-site/store-fieldwork";
import { performanceReading } from "../components/store-site/store-performance-reading";
import { featureReport } from "../components/store-site/store-photo-report-data";
import { comparesFiles } from "../components/store-site/store-scoring";
import en from "../i18n/en-US";
import { storeFieldwork } from "./store-fieldwork.server";

// Products in the original four guides have a dedicated collection. The same
// products can also appear in fieldwork samples, with overlapping accounts.
function featureCounts() {
  return { supported: 0, partial: 0, missing: 0, unknown: 0 };
}
function feedbackCounts() {
  return { positive: 0, mixed: 0, negative: 0 };
}
function readGuide(guide: Comparison) {
  const { slug, name } = guide;
  const fieldwork = storeFieldwork("en-US", slug);
  const grid = fieldwork?.grid ?? featureReport(slug);
  if (!grid) throw new Error("Missing comparison grid: " + slug);
  const originalName =
    slug === "vs-code" ? "VS Code" : slug === "photoshop" ? "Photoshop" : name;
  const original = grid.apps.indexOf(originalName);
  if (original < 0) throw new Error("Missing original product: " + slug);
  const features = featureCounts();
  const byApp = grid.apps.map((app) => ({ app, ...featureCounts() }));
  for (const row of grid.rows) {
    if (row.values[original] !== "verified") continue;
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
      features[bucket]++;
    }
  }
  const products = grid.apps.map((product, index) => {
    const id = pilotIds[product];
    const sources = id
      ? communitySample(id).sources
      : (fieldwork?.feedback?.find(
          (item) => item.name === product || item.name === product + " Browser",
        )?.sources ?? []);
    const feedback = feedbackCounts();
    for (const { counts } of sources) {
      feedback.positive += counts[0] ?? 0;
      feedback.mixed += counts[1] ?? 0;
      feedback.negative += counts[2] ?? 0;
    }
    return {
      product,
      sources,
      original: index === original,
      feedback,
      includeInSplit: communityScore(sources).score !== null,
    };
  });
  const alternatives = byApp.filter((_, i) => i !== original);
  const candidates = alternatives.filter((r) => !r.missing && !r.partial);
  const outcome = candidates.some((r) => r.supported > 0 && !r.unknown)
    ? "covered"
    : candidates.length
      ? "unclear"
      : "compromise";
  const counts = feedbackCounts();
  for (const { feedback } of products) addFeedback(counts, feedback);
  return {
    comparison: {
      slug,
      name,
      category: en.store[groupForApp(guide.apps[0])],
      alternatives: alternatives.map((r) => r.app),
      byApp: alternatives,
      outcome,
      ...features,
      ...counts,
    } as const,
    products,
    fieldwork,
    grid,
    original,
  };
}
function addFeedback(
  target: ReturnType<typeof feedbackCounts>,
  source: ReturnType<typeof feedbackCounts>,
) {
  target.positive += source.positive;
  target.mixed += source.mixed;
  target.negative += source.negative;
}
type Guide = ReturnType<typeof readGuide>;
function summarize(name: string, guides: Guide[]) {
  const features = featureCounts();
  const unique = new Map<string, Guide["products"][number]>();
  for (const { comparison, products } of guides) {
    features.supported += comparison.supported;
    features.partial += comparison.partial;
    features.missing += comparison.missing;
    features.unknown += comparison.unknown;
    for (const item of products) {
      unique.set(item.product, item);
    }
  }
  const forums = ["Hacker News", "Reddit"].map((label) => ({
    label,
    original: { positive: 0, total: 0 },
    alternative: { positive: 0, total: 0 },
  }));
  const totals = feedbackCounts();
  const sample = () => ({ ...feedbackCounts(), products: 0, soleProduct: "" });
  const originalFeedback = sample();
  const alternativeFeedback = sample();
  for (const {
    product,
    original,
    feedback,
    includeInSplit,
    sources,
  } of unique.values()) {
    addFeedback(totals, feedback);
    if (!includeInSplit) continue;
    for (const source of sources) {
      const forum = forums.find((f) => f.label === source.label);
      if (!forum) continue;
      const group = original ? forum.original : forum.alternative;
      group.positive += source.counts[0];
      group.total += source.counts.reduce((a, b) => a + b, 0);
    }
    const side = original ? originalFeedback : alternativeFeedback;
    side.soleProduct = side.products === 0 ? product : "";
    side.products++;
    for (const { counts } of sources) {
      side.positive += counts[0];
      side.mixed += counts[1];
      side.negative += counts[2];
    }
  }
  return {
    name,
    forums,
    guides: guides.length,
    ...features,
    products: unique.size,
    reports: totals.positive + totals.mixed + totals.negative,
    ...totals,
    originalFeedback,
    alternativeFeedback,
  };
}

export function storeReport() {
  const guides = alternatives.map(readGuide);
  const outcomes = { covered: 0, unclear: 0, compromise: 0 };
  for (const guide of guides) outcomes[guide.comparison.outcome]++;
  return {
    outcomes,
    pairedGuides: guides.filter(
      (g) =>
        g.products.some((p) => p.original && p.includeInSplit) &&
        g.products.some((p) => !p.original && p.includeInSplit),
    ).length,
    overall: summarize("All categories", guides),
    categories: appGroups.map(({ id }) => ({
      id,
      ...summarize(
        en.store[id],
        guides.filter((g) => g.comparison.category === en.store[id]),
      ),
    })),
    comparisons: guides.map(({ comparison }) => comparison),
  };
}

const groups = {
  creative: ["photoshop", "figma"],
  office: ["excel", "word", "powerpoint"],
  editors: ["vs-code", "claude-code"],
  data: ["miro", "datagrip", "google-chrome"],
};

// Both editions use the same fieldwork snapshot for scores and observations.
export function guideScores(guide: Comparison) {
  const category =
    Object.entries(groups).find(([, slugs]) =>
      slugs.includes(guide.slug),
    )?.[0] ?? "other";
  const { comparison, products, fieldwork, grid, original } = readGuide(guide);
  const trial = fieldwork?.trial;
  const ratios = speedRatios(
    grid.apps,
    trial,
    guide.slug,
    fieldwork?.additionalTrials,
  );
  const rows = comparison.byApp.flatMap((row) => {
    const index = products.findIndex((p) => p.product === row.app);
    const ratio = ratios[index];
    const app = guide.apps.find(
      (a) => a.name === row.app || a.name === row.app + " Browser",
    );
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
        reports: feedback.total,
      },
    ];
  });
  const ratio = ratios.at(original);
  // The original has no feature or compatibility grade.
  const originalScores = {
    performance: ratio ? 100 / ratio : null,
    feedback: benchmarkFeedback(products.at(original)?.sources ?? []).score,
    development: development(guide.name)?.score ?? null,
    compares: comparesFiles(guide.slug),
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
