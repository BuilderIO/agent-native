import type { benchmarkRows } from "../../lib/store-report.server";
import { guideData } from "./guides/comparisons";
import type { FeedbackGap } from "./store-community-data";
import { development } from "./store-development";
import { display, letterGrade, setsTheStandard } from "./store-grade";
import { countsTowardFeatures, type Status } from "./store-photo-report-data";

export type RankingRows = ReturnType<typeof benchmarkRows>;
export type RankedApp = RankingRows[number] & {
  compatibility?: { passed: number; total: number; label: string } | undefined;
};
export const benchmarkFields = [
  "Features",
  "Compatibility",
  "Performance",
  "Development",
  "User feedback",
];
const fieldWeights = [40, 20, 20, 10, 10];
/**
 * These have their own grades beside Overall and don’t count toward it yet.
 * Take a name out of this list to count it again. The other categories keep
 * their weights relative to each other.
 */
export const notCounted: readonly string[] = ["Performance", "User feedback"];

/** One weight per field, adding up to 100. A field that doesn’t count has none. */
export type Weights = readonly (number | undefined)[];
export function overallWeights(left = notCounted): Weights {
  const weights = benchmarkFields.map((field, i) =>
    left.includes(field) ? undefined : (fieldWeights[i] ?? 0),
  );
  const sum = weights.reduce<number>((n, weight) => n + (weight ?? 0), 0);
  return weights.map((weight) =>
    weight === undefined ? undefined : (weight * 100) / sum,
  );
}
export const defaults = overallWeights();
export const notGraded = "Not yet graded";
export const discontinued = "No longer available";
type FeatureRow = {
  id?: string;
  values: readonly Status[];
  sources: readonly string[];
  tested?: readonly number[];
};
function share(statuses: readonly Status[]) {
  const points = statuses.reduce(
    (sum, status) =>
      sum +
      (status === "verified"
        ? 1
        : status === "missing" || status === "unknown"
          ? 0
          : 0.5),
    0,
  );
  return (points * 100) / statuses.length;
}
function cautiousShare(statuses: readonly Status[]) {
  const known = statuses.filter((status) => status !== "unknown");
  if (!known.length || (statuses.length - known.length) * 5 > statuses.length)
    return null;
  const worst = share(statuses);
  return letterGrade(share(known)) === letterGrade(worst) ? worst : null;
}
/**
 * The Features grade. A row we couldn’t check can’t raise it, and neither can
 * the extra features we checked for one app only. Source access is part of
 * Customization, so its row isn’t counted here as well.
 */
export function featureScore(
  rows: readonly FeatureRow[],
  index: number,
  extra: readonly Status[] = [],
) {
  const shared = rows
    .filter(countsTowardFeatures)
    .map(({ values, sources, tested }): Status => {
      const status = values.at(index) ?? "unknown";
      const backed = sources.at(index) || tested?.includes(index);
      return status === "verified" && !backed ? "unknown" : status;
    });
  const score = cautiousShare(shared);
  const longer = cautiousShare([...shared, ...extra]);
  return score === null || longer === null ? null : Math.min(score, longer);
}
export const doesNotApply = "Doesn’t apply";

const noFiles = new Set([
  "amplitude",
  "arc",
  "chatgpt",
  "claude-code",
  "conductor",
  "datagrip",
  "google-chrome",
  "manus",
  "midjourney",
  "tableplus",
  "warp",
]);
const codeEditors = new Set(["vs-code", "cursor"]);
export function comparesFiles(slug: string, hasResult = false) {
  return codeEditors.has(slug)
    ? hasResult && !guideData(slug)
    : !noFiles.has(slug);
}

/**
 * The one calculation behind every Overall, on guides, reviews and the ranking.
 * A category that doesn’t apply shares its weight among the rest. While a
 * grade is missing there’s an average of the others, but no Overall.
 */
function overallGrade(
  values: readonly (number | null)[],
  weights: Weights,
  compares: boolean,
) {
  // A weight of zero still counts, so moving a slider can’t complete an app.
  const missing = benchmarkFields.filter(
    (_, i) =>
      weights[i] !== undefined && values[i] == null && (i !== 1 || compares),
  );
  const used = values.map((value, i) =>
    value === null ? 0 : (weights[i] ?? 0),
  );
  const sum = used.reduce((a, b) => a + b, 0);
  const parts = values.map((value, i) =>
    sum ? ((value ?? 0) * (used[i] ?? 0)) / sum : 0,
  );
  const average = sum ? parts.reduce((a, b) => a + b, 0) : null;
  return {
    missing,
    complete: missing.length === 0,
    parts,
    average,
    score: missing.length ? null : average,
  };
}

export function fitScore(row: RankedApp, weights: Weights) {
  const project = development(row.app);
  const compares = comparesFiles(row.slug, Boolean(row.compatibility?.total));
  const compatibility = compares ? row.compatibility : undefined;
  const total = row.supported + row.partial + row.missing + row.unknown;
  const values = [
    row.features,
    compatibility?.total
      ? (compatibility.passed * 100) / compatibility.total
      : null,
    row.performance,
    project?.score ?? null,
    row.feedback,
  ];
  return {
    ...row,
    compatibility,
    values,
    ...overallGrade(values, weights, compares),
    project,
    total,
    compares,
  };
}

/**
 * Every app with a Features grade has a place, on the average of the grades it
 * has. Equal scores share a rank. An app the weights leave nothing for goes
 * last without one.
 */
export function rankApps(
  rows: readonly RankedApp[],
  weights: Weights = defaults,
) {
  const scored = rows
    .map((row) => fitScore(row, weights))
    .sort((a, b) => a.app.localeCompare(b.app, "en"));
  const ranked = scored
    .filter((row) => row.features !== null)
    .sort((a, b) => (b.average ?? -1) - (a.average ?? -1));
  const shown = ranked.map((row) => display(row.average));
  return {
    ranked: ranked.map((row, i) => ({
      ...row,
      rank: row.average === null ? null : shown.indexOf(shown[i] ?? "") + 1,
    })),
    ungraded: scored
      .filter((row) => row.features === null)
      .map((row) => row.app),
  };
}

export type OriginalScores = {
  feedbackGap?: FeedbackGap | undefined;
  features: number | null;
  performance: number | null;
  feedback: number | null;
  development: number | null;
  compares: boolean;
  /** Why the original gets an A for files in its own format. */
  standard?: string | undefined;
  discontinued?: boolean | undefined;
};
export type GradeValue = {
  value: number | null | undefined;
  applies?: boolean;
  gap?: FeedbackGap | undefined;
  gone?: boolean | undefined;
  /** Why this is an A by definition. Unset when we measured the grade. */
  standard?: string | undefined;
};
export type ProductGrades = { overall: number | null; cells: GradeValue[] };
export const gradeColumns = [
  "Overall",
  "Features",
  "Compatibility",
  "Performance",
  "User feedback",
  "Development",
];

export function originalValues(
  scores: OriginalScores | undefined,
  weights: Weights = defaults,
): ProductGrades {
  const gone = scores?.discontinued;
  const standard = scores?.standard;
  const files = standard ? 100 : null;
  const values = [
    gone ? null : (scores?.features ?? null),
    files,
    scores?.performance ?? null,
    gone ? null : (scores?.development ?? null),
    scores?.feedback ?? null,
  ];
  return {
    overall: overallGrade(values, weights, scores?.compares ?? true).score,
    cells: [
      { value: values[0], gone },
      { value: files, applies: scores?.compares ?? true, standard },
      { value: scores?.performance, gone },
      { value: scores?.feedback, gap: scores?.feedbackGap },
      { value: values[3], gone },
    ],
  };
}

export function appValues(
  result: ReturnType<typeof fitScore> | undefined,
): ProductGrades {
  const [features, files, speed, development, feedback] = result?.values ?? [];
  return {
    overall: result?.score ?? null,
    cells: [
      { value: features },
      { value: files, applies: result?.compares ?? true },
      { value: speed },
      { value: feedback, gap: result?.feedbackGap },
      { value: development },
    ],
  };
}

const everyCategory = (countsFeedback: boolean) =>
  "every category that applies" +
  (countsFeedback ? "" : ", apart from user feedback");

/** How the grades add up, for "How we grade". */
export const weightsText = (countsFeedback = feedbackCountsTowardOverall) =>
  (countsFeedback
    ? "Features count for 40%, file or extension compatibility for 20%, performance for 20%, development for 10% and user feedback for 10%."
    : "Features count four times as much as development. File or extension compatibility and performance each count twice as much. User feedback has its own grade and doesn’t count toward the overall one.") +
  ` An app gets an overall grade once it has a grade in ${everyCategory(countsFeedback)}. A score of 90 earns an A, 75 a B and 50 a C.`;

/** Why an app's Features score can differ between pages. A review names the app it replaces. */
export const featuresText = (original?: string) =>
  (original
    ? `This page scores the features people need when switching from ${original}`
    : "Each page scores the features people need when switching from that app") +
  ", so an app’s score can differ from page to page.";

/** Why some apps on the ranking page have no place in it. */
export function rankingNote(
  { ranked, unranked }: ReturnType<typeof rankApps>,
  countsFeedback = feedbackCountsTowardOverall,
) {
  if (!unranked.length) return;
  if (ranked.length)
    return `We rank an app once it has a grade in ${everyCategory(countsFeedback)}. So far that’s ${ranked.length} of these ${ranked.length + unranked.length}.`;
  return unranked.some((row) => row.complete)
    ? "Compatibility doesn’t apply to the apps we can rank, so give another category some weight."
    : `None of these apps has a grade in ${everyCategory(countsFeedback)} yet, so we can’t rank them.`;
}

const everyGrade = ({ overall, cells }: ProductGrades): GradeValue[] => [
  { value: overall },
  ...cells,
];

export function gradeCoverage(
  products: ProductGrades[],
  countsFeedback = feedbackCountsTowardOverall,
) {
  const columns = gradeColumns.map((label, i) => {
    const items = products.flatMap((product) => everyGrade(product)[i] ?? []);
    return {
      label,
      shown: items.some(({ value }) => value != null),
      applies: items.some(({ applies }) => applies !== false),
    };
  });
  const missing = columns
    .filter((column) => !column.shown && column.applies)
    .map(({ label }) => label.toLowerCase());
  const names = [
    ...missing.filter((name) => name !== "overall"),
    ...missing.filter((name) => name === "overall"),
  ];
  const list = [names.slice(0, -1).join(", "), names.at(-1)]
    .filter(Boolean)
    .join(" and ");
  return {
    shown: columns.map((column) => column.shown),
    note: list
      ? list.charAt(0).toUpperCase() +
        list.slice(1) +
        (names.length > 1 ? " aren’t graded yet." : " isn’t graded yet.")
      : products.some((product) => product.overall === null)
        ? `An app gets an overall grade once it has a grade in ${everyCategory(countsFeedback)}.`
        : undefined,
  };
}

const needs = [
  "a feature check",
  "file tests",
  "speed tests",
  "more user reports",
  "a public release history",
];
export function missingGrades(
  name: string,
  { overall, cells }: ProductGrades,
  countsFeedback = feedbackCountsTowardOverall,
) {
  if (overall !== null || cells.some(({ gone }) => gone)) return;
  const missing = cells
    .map((cell, i) => ({
      ...cell,
      need: needs[i],
      counts: countsFeedback || gradeColumns[i + 1] !== "User feedback",
    }))
    .filter(
      ({ value, applies, counts }) =>
        value == null && applies !== false && counts,
    );
  const gap = missing
    .map((cell) => cell.gap)
    .find((entry) => entry && entry !== "few");
  const list = missing
    .filter((cell) => !gap || cell.gap !== gap)
    .map(({ need }) => need);
  const needed = [list.slice(0, -1).join(", "), list.at(-1)]
    .filter(Boolean)
    .join(" and ");
  return [
    "No overall grade yet.",
    ...(needed ? [`${name} needs ${needed}.`] : []),
    ...(gap === "checking"
      ? [`We’re ${needed ? "also " : ""}still checking ${name}’s user reports.`]
      : []),
    ...(gap === "split"
      ? [`${name}’s user reports differ too much from one source to the next.`]
      : []),
  ].join(" ");
}

export function gradeText({ value, applies, gone, standard }: GradeValue) {
  return value == null
    ? gone
      ? discontinued
      : applies === false
        ? doesNotApply
        : notGraded
    : letterGrade(value) +
        " · " +
        (standard ? setsTheStandard : display(value) + "/100");
}

export function gradesMarkdown(product: ProductGrades, shown: boolean[]) {
  return everyGrade(product).flatMap((item, i) =>
    shown[i]
      ? [
          "- " +
            gradeColumns[i] +
            " · " +
            gradeText(item) +
            (item.standard ? ". " + item.standard : ""),
        ]
      : [],
  );
}
