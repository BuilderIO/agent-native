import type { guideScores } from "../../lib/store-report.server";
import { guideData } from "./guides/comparisons";
import type { FeedbackGap } from "./store-community-data";
import { development } from "./store-development";
import { display, letterGrade, setsTheStandard } from "./store-grade";
import { countsTowardFeatures, type Status } from "./store-photo-report-data";

export type RankingRows = ReturnType<typeof guideScores>["rows"];
export type FileResult = {
  passed: number;
  total: number;
  label: string;
  /** What the count leaves out. Always shown with it. */
  note?: string | undefined;
  /** Shown in place of the count, when there was nothing to count. */
  instead?: string | undefined;
};
export type RankedApp = RankingRows[number] & {
  /** One of our own apps. */
  own?: boolean | undefined;
  /** Its file test has started and could still move its score a long way. */
  testing?: boolean | undefined;
  /** Why a grade isn’t coming, by category. */
  whyMissing?: Partial<Record<string, string | undefined>> | undefined;
  compatibility?: FileResult | undefined;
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
  "dropbox",
  "finder",
  "gmail",
  "google-chrome",
  "manus",
  "midjourney",
  "superhuman",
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
    waiting: missing,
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

const shownScore = ({ average }: { average: number | null }) =>
  average === null ? -1 : Number(display(average));

/**
 * Every app with a Features grade has a place, on the average of the grades it
 * has. Equal scores share a rank, with a complete one listed before one “so
 * far”. An app the weights leave nothing for goes last without one. Two kinds
 * of app wait without a score: our own, until every grade is in, and one whose
 * file test could still move it a long way.
 */
export function rankApps(
  rows: readonly RankedApp[],
  weights: Weights = defaults,
) {
  const scored = rows
    .map((row) => fitScore(row, weights))
    .sort((a, b) => a.app.localeCompare(b.app, "en"));
  const own = scored.filter((row) => row.own && !row.complete);
  const testing = scored.filter(
    (row) =>
      row.testing &&
      !own.includes(row) &&
      row.waiting.includes("Compatibility"),
  );
  const others = scored.filter(
    (row) => !own.includes(row) && !testing.includes(row),
  );
  const ranked = others
    .filter((row) => row.features !== null)
    .sort(
      (a, b) =>
        shownScore(b) - shownScore(a) ||
        Number(b.complete) - Number(a.complete) ||
        (b.average ?? 0) - (a.average ?? 0),
    );
  const shown = ranked.map((row) => display(row.average));
  return {
    ranked: ranked.map((row, i) => ({
      ...row,
      rank: row.average === null ? null : shown.indexOf(shown[i] ?? "") + 1,
    })),
    ungraded: others
      .filter((row) => row.features === null)
      .map((row) => row.app),
    // A row on hold shows only the grades that count.
    testing: testing.map((row) => ({
      ...row,
      values: row.values.map((value, i) =>
        notCounted.includes(benchmarkFields[i] ?? "") ? null : value,
      ),
    })),
    own: own.map((row) => row.app),
  };
}

/** A grade that doesn’t count gets its column with the first app that has one. */
export const rankingFields = ({
  ranked,
  testing,
}: Pick<ReturnType<typeof rankApps>, "ranked" | "testing">) =>
  benchmarkFields.filter(
    (field, i) =>
      !notCounted.includes(field) ||
      [...ranked, ...testing].some(({ values }) => values[i] != null),
  );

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
export type ProductGrades = {
  name?: string | undefined;
  overall: number | null;
  cells: GradeValue[];
  /** The app the others are compared with. */
  original?: boolean | undefined;
};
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
    original: true,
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

/** An app outside the feature table has no result, but can have a release history. */
export function appValues(
  result: ReturnType<typeof fitScore> | undefined,
  releases?: number | null,
): ProductGrades {
  const [features, files, speed, project = releases, feedback] =
    result?.values ?? [];
  return {
    name: result?.app,
    overall: result?.score ?? null,
    cells: [
      { value: features },
      { value: files, applies: result?.compares ?? true },
      { value: speed },
      { value: feedback, gap: result?.feedbackGap },
      { value: project },
    ],
  };
}

const listed = (names: readonly string[]) =>
  [names.slice(0, -1).join(", "), names.at(-1)].filter(Boolean).join(" and ");
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const lower = (names: readonly string[]) =>
  names.map((name) => name.toLowerCase());

const everyCategory = (left: readonly string[]) =>
  "every category that applies" +
  (left.length ? ", apart from " + listed(lower(left)) : "");

/** Says which of these categories Overall leaves out for now. */
export function notCountedText(names: readonly string[], left = notCounted) {
  const apart = names.filter((name) => left.includes(name));
  return apart.length
    ? capital(listed(lower(apart))) +
        (apart.length > 1 ? " don’t" : " doesn’t") +
        " count toward the overall grade yet."
    : undefined;
}

/** How the grades add up, for "How we grade". */
export function weightsText(left = notCounted) {
  const weights = overallWeights(left);
  const counted = benchmarkFields.flatMap((field, i) => {
    const weight = weights[i];
    const name = i === 1 ? "file compatibility" : field;
    return weight === undefined
      ? []
      : [name.toLowerCase() + " for " + Math.round(weight) + "%"];
  });
  return [
    capital(listed(counted)).replace(" for ", " count for ") + ".",
    notCountedText(benchmarkFields, left),
    left.includes("Performance")
      ? "We’re still testing speed, and we’ll count it once enough apps have a grade."
      : undefined,
    `An app gets an overall grade once it has a grade in ${everyCategory(left)}. A score of 90 earns an A, 75 a B and 50 a C.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Why an app's Features score can differ between pages. A review names the app it replaces. */
export const featuresText = (original?: string) =>
  (original
    ? `This page scores the features people need when switching from ${original}`
    : "Each page scores the features people need when switching from that app") +
  ", so an app’s score can differ from page to page.";

/** What to know before reading the ranking, while some scores are unfinished. */
export const rankingNote = ({ ranked }: ReturnType<typeof rankApps>) =>
  ranked.some((row) => !row.complete)
    ? "Scores marked “so far” use only the grades we have."
    : undefined;

const ours = "Agent-Native ";
/** The apps without a place yet, by name, and why. */
export function unrankedNote({ ungraded, own }: ReturnType<typeof rankApps>) {
  const several = own.length > 1;
  // "Agent-Native Clips and Design" reads better than the full name twice.
  const names = own.map((name, i) => (i ? name.replace(ours, "") : name));
  return [
    ungraded.length
      ? `Not ranked yet: ${listed(ungraded)}. We haven’t checked enough of ${ungraded.length > 1 ? "their" : "its"} features.`
      : undefined,
    own.length
      ? `We make ${listed(names)}, so we rank ${several ? "them" : "it"} only once every grade is in.`
      : undefined,
  ]
    .filter(Boolean)
    .join(" ");
}

const isUngraded = (names: readonly string[]) =>
  (names.length > 1 ? " aren’t" : " isn’t") + " graded.";

/** The grades a score “so far” is waiting for, or why one isn’t coming. */
export function waitingFor(
  missing: readonly string[],
  why: Partial<Record<string, string | undefined>> = {},
): string {
  const waiting = missing.filter((name) => !why[name]);
  return [
    ...missing.flatMap((name) =>
      why[name] ? [`${name} isn’t graded. ${why[name]}`] : [],
    ),
    ...(waiting.length
      ? [capital(listed(lower(waiting))) + isUngraded(waiting)]
      : []),
  ].join(" ");
}

const everyGrade = ({ overall, cells }: ProductGrades): GradeValue[] => [
  { value: overall },
  ...cells,
];

/**
 * Says why a page with one alternative leaves User feedback out when only the
 * original has that grade.
 */
export function feedbackNote(products: ProductGrades[]) {
  const feedback = ({ cells }: ProductGrades) =>
    cells.at(gradeColumns.indexOf("User feedback") - 1);
  const others = products.filter(({ original }) => !original);
  const app = others.at(0);
  const original = products.find((product) => product.original);
  if (!app?.name || others.length > 1 || !original) return;
  const own = feedback(app);
  if (own?.value != null || feedback(original)?.value == null) return;
  if (own?.gap === "few")
    return `${app.name} doesn’t have enough user reports for a grade.`;
  if (own?.gap === "unsearched")
    return `We’re still collecting user reports for ${app.name}.`;
}

/** These columns stay while they’re empty. Every app is due both grades. */
const alwaysShown = ["Features", "Development"];

/**
 * Which grades a page shows. A column comes with the first alternative that
 * has a grade in it. The original’s own grade isn’t enough, because there’s
 * nothing to compare it with.
 */
export function gradeCoverage(products: ProductGrades[], left = notCounted) {
  const columns = gradeColumns.map((label, i) => {
    const items = products.map((product) => ({
      ...everyGrade(product)[i],
      original: product.original,
    }));
    const graded = items.some(
      ({ value, original }) => value != null && !original,
    );
    const applies = items.some((item) => item.applies !== false);
    const shown = applies && (graded || alwaysShown.includes(label));
    return {
      label,
      shown,
      // A column on show with the original’s grade in it isn’t ungraded.
      ungraded:
        applies &&
        !graded &&
        !(shown && items.some(({ value }) => value != null)),
    };
  });
  const reports = feedbackNote(products);
  const missing = columns
    .filter(
      ({ ungraded, label }) =>
        ungraded && !(reports && label === "User feedback"),
    )
    .map(({ label }) => label);
  // Overall is the last to come, so it’s named last.
  const names = [
    ...missing.filter((name) => name !== "Overall"),
    ...missing.filter((name) => name === "Overall"),
  ];
  const shown = columns.map((column) => column.shown);
  const notes = [
    names.length ? waitingFor(names) : undefined,
    reports,
    shown[0]
      ? notCountedText(
          columns.flatMap((column) => (column.shown ? [column.label] : [])),
          left,
        )
      : undefined,
    shown[0] && products.some((product) => product.overall === null)
      ? `An app gets an overall grade once it has a grade in ${everyCategory(left)}.`
      : undefined,
  ];
  return { shown, note: notes.filter(Boolean).join(" ") || undefined };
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
  left = notCounted,
) {
  if (overall !== null || cells.some(({ gone }) => gone)) return;
  const missing = cells
    .map((cell, i) => ({
      ...cell,
      need: needs[i] ?? "",
      label: gradeColumns[i + 1] ?? "",
    }))
    .filter(
      ({ value, applies, label }) =>
        value == null && applies !== false && !left.includes(label),
    );
  // We can’t test files for every app, so this line doesn’t promise it.
  if (missing.some(({ label }) => label === "Compatibility")) {
    const names = missing.map(({ label }) => label);
    return (
      "No overall grade, because " + listed(lower(names)) + isUngraded(names)
    );
  }
  const gap = missing
    .map((cell) => cell.gap)
    .find((entry) => entry === "checking" || entry === "split");
  const needed = listed(
    missing.filter((cell) => !gap || cell.gap !== gap).map(({ need }) => need),
  );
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
