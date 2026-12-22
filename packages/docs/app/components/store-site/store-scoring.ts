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
  const sum =
    row.performance === null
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
  };
}

export type OriginalScores = {
  performance: number | null;
  feedback: number | null;
};
export type GradeValue = {
  value: number | null | undefined;
  grade?: string | undefined;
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
  return {
    overall: null,
    cells: [null, null, scores?.performance, scores?.feedback, null].map(
      (value) => ({ value }),
    ),
  };
}

export function appValues(
  result: ReturnType<typeof fitScore> | undefined,
): ProductGrades {
  const [features, files, speed, development, feedback] = result?.values ?? [];
  return {
    overall: result?.score ?? null,
    cells: [
      ...[features, files, speed, feedback].map((value) => ({ value })),
      { value: development, grade: result?.project?.grade },
    ],
  };
}

export function gradeText({ value, grade }: GradeValue) {
  return value == null
    ? notGraded
    : (grade ?? letterGrade(value)) + " · " + display(value) + "/100";
}

export function gradesMarkdown({ overall, cells }: ProductGrades) {
  return [{ value: overall }, ...cells].map(
    (item, i) => "- " + gradeColumns[i] + " · " + gradeText(item),
  );
}
