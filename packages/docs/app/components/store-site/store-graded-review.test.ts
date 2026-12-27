import { assert, expect, it, vi } from "vitest";

import { guideScores } from "../../lib/store-report.server";
import { reviewReport } from "../../lib/store-review.server";
import { reviewFor, reviewOriginal } from "./guides";
import { guideData } from "./guides/comparisons";
import { alternatives } from "./store-alternatives-data";
import type { Trial } from "./store-fieldwork";

vi.mock("../../../scripts/store-evidence/ranking.json", async (original) => {
  const { default: ranking } = await original<{ default: object }>();
  return {
    default: {
      ...ranking,
      speedGrades: ["excel", "tableplus", "datagrip", "typora", "marktext"],
    },
  };
});

/** Every number in this trial is made up. */
const trial: Trial = {
  summary: "",
  method: "",
  source: "",
  images: [],
  runs: Object.entries({
    "Microsoft Excel": 400,
    GridCraft: 500,
    "LibreOffice Calc": 1200,
  }).map(([app, ms]) => ({
    app,
    tasks: ["Open", "Sort", "Save"].map((task) => ({
      task,
      ms: [ms, ms, ms],
      rounds: [1, 2, 3],
    })),
  })),
};

it("shows every graded job on a review, or fails without text for them", () => {
  const review = reviewFor("gridcraft");
  const guide = guideData("excel");
  assert(review && guide);
  Object.assign(guide, { trial });
  const text = { summary: "", scope: "", method: "", limits: "", evidence: "" };
  Object.assign(reviewOriginal(review), { performance: text });
  // Both apps are quick here, but the third isn’t, so the group keeps all three.
  const report = reviewReport({ ...review, performance: "Made up." });
  expect(report.score.performance).toBe(100);
  expect(report.trials[0]?.runs.map(({ tasks }) => tasks.length)).toEqual([
    3, 3,
  ]);
  const { performance: _text, ...without } = review;
  expect(() => reviewReport(without)).toThrow("Missing performance text");
  expect(() => reviewReport({ ...review, performance: " " })).toThrow(
    "Missing performance text",
  );
});

it("keeps DBeaver’s DataGrip grade and range beside separate TablePlus times", () => {
  const data = guideData("datagrip");
  const table = guideData("tableplus");
  const guide = alternatives.find(({ slug }) => slug === "tableplus");
  const source = alternatives.find(({ slug }) => slug === "datagrip");
  assert(data && table && guide && source);
  // Synthetic rounds put DBeaver near a cutoff only in the DataGrip test.
  const run = (app: string, ms: number[]) => ({
    app,
    tasks: ["Open", "Sort", "Save"].map((task) => ({
      task,
      ms,
      rounds: [1, 2, 3],
    })),
  });
  const fast = [1000, 1000, 1000];
  const mysql = {
    ...trial,
    runs: [run("TablePlus", [2200, 2200, 2200]), run("DBeaver", fast)],
  };
  const postgres = {
    ...trial,
    runs: [run("DataGrip", fast), run("DBeaver", [1200, 1230, 1250])],
  };
  const before = [data.trial, table.trial];
  // oracle-change: Speed counts toward Overall now, so DBeaver no longer comes first.
  const dbeaver = ({ rows }: ReturnType<typeof guideScores>) =>
    rows.find(({ app }) => app === "DBeaver");
  const compare = () => {
    try {
      Object.assign(table, { trial: mysql });
      Object.assign(data, { trial: undefined });
      const missing = dbeaver(guideScores(guide))?.performance;
      Object.assign(data, { trial: postgres });
      const page = guideScores(guide);
      const db = dbeaver(guideScores(source));
      return { missing, page, db };
    } finally {
      Object.assign(data, { trial: before[0] });
      Object.assign(table, { trial: before[1] });
    }
  };
  const { missing, page, db } = compare();
  expect(missing).toBeNull();
  expect(page.originalScores.performance).toBeCloseTo(50);
  expect(page.fieldwork?.trial?.runs).toEqual(mysql.runs);
  expect(db?.performance).toBeCloseTo(89.43, 2);
  expect(db?.performanceRange).toBeDefined();
  expect(dbeaver(page)?.performance).toBe(db?.performance);
  expect(dbeaver(page)?.performanceRange).toEqual(db?.performanceRange);
});

// oracle-change: The Mac test grades Typora and Zettlr on the Typora guide and the Zettlr review. The MarkText review keeps the Linux grades.
it("shows the Mac grades on the Typora guide and Zettlr review, and the Linux grades on the MarkText review", () => {
  const letter = (v: number | null) =>
    v === null ? null : v >= 90 ? "A" : v >= 75 ? "B" : v >= 50 ? "C" : "D";
  const marktext = reviewFor("marktext");
  assert(marktext);
  const marktextReport = reviewReport(marktext);
  expect(letter(marktextReport.score.performance)).toBe("D");
  expect(marktextReport.score.performanceNote).toContain("Linux");
  expect(marktextReport.score.performanceNote).toContain(
    "Typora wasn't in this test",
  );
  // oracle-change: The review links to Typora’s separate Mac test without mixing it into the Linux trial.
  expect(marktextReport.originalScores.performance).toBeCloseTo(48.28, 2);
  expect(marktextReport.originalScores.performanceNote).toContain(
    "December 26, 2026",
  );
  expect(marktextReport.originalSpeedHref).toBe(
    "/apps/alternatives/typora/#performance",
  );
  expect(marktextReport.trials[0]?.runs.map(({ app }) => app)).toEqual([
    "MarkText",
    "Zettlr",
  ]);
  expect(marktextReport.trials[0]?.platform).toBe("linux");
  expect(marktext.performanceText?.method).toContain("Ubuntu");
  expect(marktext.performanceText?.limits).toContain("on Linux");
  const zettlr = reviewFor("zettlr");
  assert(zettlr);
  const zettlrReport = reviewReport(zettlr);
  expect(letter(zettlrReport.score.performance)).toBe("A");
  expect(zettlrReport.score.performanceNote).toContain("Mac");
  expect(letter(zettlrReport.originalScores.performance)).toBe("D");
  expect(zettlrReport.trials[0]?.runs.map(({ app }) => app).sort()).toEqual([
    "Typora",
    "Zettlr",
  ]);
  const guide = alternatives.find(({ slug }) => slug === "typora");
  assert(guide);
  const scores = guideScores(guide);
  const byApp = Object.fromEntries(
    scores.rows.map((row) => [row.app, row.performance]),
  );
  // oracle-change: the published MarkText review supplies the Linux grade on the Typora guide.
  expect(letter(byApp.MarkText ?? null)).toBe("D");
  expect(byApp.MarkText).toBe(marktextReport.score.performance);
  expect(
    scores.rows.find((row) => row.app === "MarkText")?.performanceHref,
  ).toBe("/apps/reviews/marktext/#performance");
  expect(letter(byApp.Zettlr ?? null)).toBe("A");
  expect(letter(scores.originalScores.performance)).toBe("D");
  expect(scores.order).toEqual(scores.rows.map((row) => row.id));
});
