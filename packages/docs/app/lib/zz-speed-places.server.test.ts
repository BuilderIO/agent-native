import { it } from "vitest";

import { reviews } from "../components/store-site/guides";
import { gridcraftWebTrial } from "../components/store-site/guides/excel-performance";
import { alternatives } from "../components/store-site/store-alternatives-data";
import {
  gradingTests,
  speedScores,
  type Trial,
} from "../components/store-site/store-fieldwork";
import { letterGrade } from "../components/store-site/store-grade";
import { benchmarkRows, guideScores } from "./store-report.server";
import { reviewReport } from "./store-review.server";

const wanted = /Excel|GridCraft/i;
const test = (trial: Trial | undefined) =>
  trial ? `${trial.metric ?? "?"} | ${trial.scope ?? "?"}` : "?";

function places() {
  const out: string[] = [];
  const add = (page: string, fieldwork: any, rows: any[], where: string) => {
    for (const row of rows) {
      const name = String(row.app ?? row.name ?? row.id ?? "");
      if (!wanted.test(name) || row.performance == null) continue;
      const trial: Trial | undefined = fieldwork?.trial;
      const timed = trial?.timedAs?.[name] ?? name;
      const names = [
        ...new Set([...(trial?.runs.map((run) => run.app) ?? []), timed]),
      ];
      const from = gradingTests(
        names,
        trial,
        fieldwork?.additionalTrials,
        "Microsoft Excel",
      )[names.indexOf(timed)];
      out.push(
        `${page} ; ${where} ; ${name} ; ${letterGrade(row.performance)} ${row.performance.toFixed(1)} ; retiming=${row.retiming ?? "-"} ; href=${row.performanceHref ?? "-"} ; ${test(from)}`,
      );
    }
  };
  const blocks = (page: string, fieldwork: any) => {
    for (const trial of [
      fieldwork?.trial,
      ...(fieldwork?.additionalTrials ?? []),
    ] as (Trial | undefined)[]) {
      if (!trial?.graded || !trial.apart) continue;
      const names = trial.runs.map((run) => run.app);
      if (!names.some((name) => wanted.test(name))) continue;
      speedScores(names, trial).forEach((result, i) => {
        if (result && wanted.test(names[i] ?? ""))
          out.push(
            `${page} ; own-block ; ${names[i]} ; ${letterGrade(result.score)} ${result.score.toFixed(1)} ; retiming=${trial.retiming ?? "-"} ; ${test(trial)}`,
          );
      });
    }
  };
  for (const guide of alternatives) {
    const scores = guideScores(guide);
    const page = `/apps/alternatives/${guide.slug}/`;
    add(
      page,
      scores.fieldwork,
      [{ ...scores.originalScores, app: guide.name }],
      "table(page app)",
    );
    add(page, scores.fieldwork, scores.rows, "table");
    blocks(page, scores.fieldwork);
  }
  for (const review of reviews) {
    const report: any = reviewReport(review);
    const scores = guideScores(
      alternatives.find((entry) => entry.slug === review.original)!,
      review,
    );
    const page = `review:${review.id}`;
    add(
      page,
      scores.fieldwork,
      scores.rows.filter((row: any) => row.id === review.id),
      "review grade",
    );
    add(
      page,
      scores.fieldwork,
      [
        {
          ...scores.originalScores,
          app: report.originalName ?? review.original,
        },
      ],
      "review original",
    );
    if (wanted.test(review.name) || wanted.test(review.original))
      blocks(page, report.fieldwork ?? scores.fieldwork);
  }
  for (const row of benchmarkRows() as any[])
    if (wanted.test(JSON.stringify(row).slice(0, 200)))
      out.push("benchmarks ; " + JSON.stringify(row).slice(0, 400));
  return out;
}

it("prints every Excel and GridCraft speed grade", () => {
  const after = places();
  const trial = gridcraftWebTrial as { -readonly [K in keyof Trial]: Trial[K] };
  delete trial.graded;
  delete trial.apart;
  delete trial.fullGroup;
  delete trial.retiming;
  const before = places();
  throw new Error(
    `\n@@AFTER@@\n${after.join("\n")}\n@@BEFORE@@\n${before.join("\n")}\n@@END@@`,
  );
});
