import type { benchmarkRows } from "../../lib/store-report.server";
import { guideData } from "./guides/comparisons";
import { development } from "./store-development";
import { display, letterGrade } from "./store-grade";
import type { Status } from "./store-photo-report-data";

export type RankingRows = ReturnType<typeof benchmarkRows>;
export type RankedApp = RankingRows[number] & {
  compatibility?: { passed: number; total: number; label: string } | undefined;
};
export const defaults = [40, 20, 20, 10, 10];
export const benchmarkFields = [
  "Features",
  "Compatibility",
  "Performance",
  "Development",
  "User feedback",
];
export const notGraded = "Not yet graded";
export const discontinued = "No longer available";
export function featureScore(
  rows: readonly { values: readonly Status[] }[],
  index: number,
) {
  const known = rows.flatMap(({ values }) => {
    const status = values.at(index) ?? "unknown";
    return status === "unknown" ? [] : [status];
  });
  if (!known.length || (rows.length - known.length) * 5 > rows.length)
    return null;
  const points = known.reduce(
    (sum, status) =>
      sum + (status === "verified" ? 1 : status === "missing" ? 0 : 0.5),
    0,
  );
  return (points * 100) / known.length;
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
  "tableplus",
  "warp",
]);
const codeEditors = new Set(["vs-code", "cursor"]);
export function comparesFiles(slug: string, hasResult = false) {
  return codeEditors.has(slug)
    ? hasResult && !guideData(slug)
    : !noFiles.has(slug);
}

function weightOf(
  values: readonly (number | null)[],
  weights: readonly number[],
  compares: boolean,
) {
  const complete = values.every(
    (value, i) => value !== null || (i === 1 && !compares),
  );
  return complete
    ? weights.reduce((n, w, i) => n + (values[i] === null ? 0 : w), 0)
    : 0;
}

export function fitScore(row: RankedApp, weights: number[]) {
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
  const sum = weightOf(values, weights, compares);
  const parts = values.map((v, i) =>
    sum ? ((v ?? 0) * (weights[i] ?? 0)) / sum : 0,
  );
  return {
    ...row,
    compatibility,
    values,
    parts,
    score: sum ? parts.reduce((a, b) => a + b, 0) : null,
    project,
    total,
    compares,
  };
}

export type OriginalScores = {
  features: number | null;
  performance: number | null;
  feedback: number | null;
  development: number | null;
  compares: boolean;
  discontinued?: boolean | undefined;
};
export type GradeValue = {
  value: number | null | undefined;
  applies?: boolean;
  gone?: boolean | undefined;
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
): ProductGrades {
  const gone = scores?.discontinued;
  const values = [
    gone ? null : (scores?.features ?? null),
    null,
    scores?.performance ?? null,
    gone ? null : (scores?.development ?? null),
    scores?.feedback ?? null,
  ];
  const sum = weightOf(values, defaults, scores?.compares ?? true);
  return {
    overall: sum
      ? values.reduce<number>(
          (n, value, i) => n + ((value ?? 0) * (defaults[i] ?? 0)) / sum,
          0,
        )
      : null,
    cells: [
      { value: values[0], gone },
      { value: null, applies: scores?.compares ?? true },
      { value: scores?.performance, gone },
      { value: scores?.feedback },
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
      { value: feedback },
      { value: development },
    ],
  };
}

const everyGrade = ({ overall, cells }: ProductGrades): GradeValue[] => [
  { value: overall },
  ...cells,
];

export function gradeCoverage(products: ProductGrades[]) {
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
        (names.length > 1 ? " grades are coming." : " grade is coming.")
      : products.some((product) => product.overall === null)
        ? "An app gets an overall grade once it has a grade in every category."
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
export function missingGrades(name: string, { overall, cells }: ProductGrades) {
  if (overall !== null || cells.some(({ gone }) => gone)) return;
  const missing = cells
    .map((cell, i) => ({ ...cell, need: needs[i] }))
    .filter(({ value, applies }) => value == null && applies !== false)
    .map(({ need }) => need);
  const list = [missing.slice(0, -1).join(", "), missing.at(-1)]
    .filter(Boolean)
    .join(" and ");
  return `No overall grade yet. ${name} needs ${list}.`;
}

export function gradeText({ value, applies, gone }: GradeValue) {
  return value == null
    ? gone
      ? discontinued
      : applies === false
        ? doesNotApply
        : notGraded
    : letterGrade(value) + " · " + display(value) + "/100";
}

export function gradesMarkdown(product: ProductGrades, shown: boolean[]) {
  return everyGrade(product).flatMap((item, i) =>
    shown[i] ? ["- " + gradeColumns[i] + " · " + gradeText(item)] : [],
  );
}
