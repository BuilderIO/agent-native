import type { benchmarkRows } from "../../lib/store-report.server";
import { development } from "./store-development";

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
