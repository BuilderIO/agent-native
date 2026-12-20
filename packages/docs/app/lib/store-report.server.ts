import pilotCounts from "../../scripts/store-evidence/community/december/counts.json";
import {
  alternatives,
  type Comparison,
} from "../components/store-site/store-alternatives-data";
import { appGroups, groupForApp } from "../components/store-site/store-content";
import { featureReport } from "../components/store-site/store-photo-report-data";
import en from "../i18n/en-US";
import { storeFieldwork } from "./store-fieldwork.server";

// Products in the original four guides have a dedicated collection. The same
// products can also appear in fieldwork samples, with overlapping accounts.
const pilotIds: Partial<Record<string, keyof typeof pilotCounts>> = {
  FigCraft: "figcraft",
  Figma: "figma",
  OpenPencil: "openpencil",
  PhotoCraft: "photocraft",
  Photoshop: "photoshop",
  Compositor: "compositor",
  Miro: "miro",
  Excalidraw: "excalidraw",
  "Mermaid Live Editor": "mermaid",
  "VS Code": "vscode",
  "VS Code (OSS)": "code-server",
  Lapce: "lapce",
  CodeEdit: "codeedit",
  Zed: "zed",
};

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
      features[bucket]++;
    }
  }
  const products = grid.apps.map((product, index) => {
    const id = pilotIds[product];
    const sources = fieldwork
      ? (fieldwork.feedback?.find(
          (item) => item.name === product || item.name === product + " Browser",
        )?.sources ?? [])
      : id
        ? Object.entries(pilotCounts[id]).map(([label, counts]) => ({
            label,
            counts,
          }))
        : [];
    const feedback = feedbackCounts();
    for (const { counts } of sources) {
      feedback.positive += counts[0] ?? 0;
      feedback.mixed += counts[1] ?? 0;
      feedback.negative += counts[2] ?? 0;
    }
    return {
      product,
      original: index === original,
      pilot: !fieldwork,
      feedback,
      includeInSplit: sources.some(
        (source) => source.label.toLowerCase() !== "github",
      ),
    };
  });
  const counts = feedbackCounts();
  for (const { feedback } of products) addFeedback(counts, feedback);
  return {
    comparison: {
      slug,
      name,
      category: en.store[groupForApp(guide.apps[0])],
      alternatives: grid.apps.filter((_, i) => i !== original),
      ...features,
      ...counts,
    },
    products,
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
      if (item.pilot || !unique.has(item.product))
        unique.set(item.product, item);
    }
  }
  const totals = feedbackCounts();
  const originalFeedback = { ...feedbackCounts(), products: 0 };
  const alternativeFeedback = { ...feedbackCounts(), products: 0 };
  for (const { original, feedback, includeInSplit } of unique.values()) {
    addFeedback(totals, feedback);
    if (!includeInSplit) continue;
    const side = original ? originalFeedback : alternativeFeedback;
    side.products++;
    addFeedback(side, feedback);
  }
  return {
    name,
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
  return {
    csvExports: ["datagrip", "tableplus"].map((slug) => {
      const runs = storeFieldwork("en-US", slug)?.trial?.runs;
      if (!runs?.length) throw new Error("Missing export results for " + slug);
      return { slug, runs };
    }),
    overall: summarize("All categories", guides),
    categories: appGroups.map(({ id }) =>
      summarize(
        en.store[id],
        guides.filter((g) => g.comparison.category === en.store[id]),
      ),
    ),
    comparisons: guides.map(({ comparison }) => comparison),
  };
}
