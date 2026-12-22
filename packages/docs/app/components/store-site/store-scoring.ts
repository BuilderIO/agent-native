import type { benchmarkRows } from "../../lib/store-report.server";
import { development } from "./store-development";
import { display, letterGrade } from "./store-grade";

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
export const doesNotApply = "Doesn’t apply";

const noFiles = new Set([
  "amplitude",
  "arc",
  "chatgpt",
  "claude-code",
  "conductor",
  "datagrip",
  "google-chrome",
  "tableplus",
  "warp",
]);
const codeEditors = new Set(["vs-code", "cursor"]);
export function comparesFiles(slug: string, hasResult = false) {
  return codeEditors.has(slug) ? hasResult : !noFiles.has(slug);
}

export function fitScore(row: RankedApp, weights: number[]) {
  const project = development(row.app);
  const total = row.supported + row.partial + row.missing + row.unknown;
  const values = [
    total ? ((row.supported + row.partial / 2) * 100) / total : null,
    row.compatibility?.total
      ? (row.compatibility.passed * 100) / row.compatibility.total
      : null,
    row.performance,
    project
      ? project.kind === "repository" && project.releases
        ? project.releases.score
        : project.archived
          ? 0
          : (project.active * 100) / 12
      : null,
    row.feedback,
  ];
  const compares = comparesFiles(row.slug, Boolean(row.compatibility?.total));
  const complete = values.every(
    (value, i) => value !== null || (i === 1 && !compares),
  );
  const sum = !complete
    ? 0
    : weights.reduce((n, w, i) => n + (values[i] === null ? 0 : w), 0);
  const parts = values.map((v, i) =>
    sum ? ((v ?? 0) * (weights[i] ?? 0)) / sum : 0,
  );
  return {
    ...row,
    values,
    parts,
    score: sum ? parts.reduce((a, b) => a + b, 0) : null,
    project,
    total,
    compares,
  };
}

export type OriginalScores = {
  performance: number | null;
  feedback: number | null;
  compares: boolean;
  discontinued?: boolean | undefined;
};
export type GradeValue = {
  value: number | null | undefined;
  grade?: string | undefined;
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
  return {
    overall: null,
    cells: [
      { value: null, gone },
      { value: null, applies: scores?.compares ?? true },
      { value: scores?.performance, gone },
      { value: scores?.feedback },
      { value: null, gone },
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
      { value: development, grade: result?.project?.grade },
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

export function gradeText({ value, grade, applies, gone }: GradeValue) {
  return value == null
    ? gone
      ? discontinued
      : applies === false
        ? doesNotApply
        : notGraded
    : (grade ?? letterGrade(value)) + " · " + display(value) + "/100";
}

export function gradesMarkdown(product: ProductGrades, shown: boolean[]) {
  return everyGrade(product).flatMap((item, i) =>
    shown[i] ? ["- " + gradeColumns[i] + " · " + gradeText(item)] : [],
  );
}
