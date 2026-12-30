import { assert, expect, it, vi } from "vitest";

import { guideScores } from "../../lib/store-report.server";
import { reviewReport } from "../../lib/store-review.server";
import { reviewFor, reviewOriginal } from "./guides";
import { guideData } from "./guides/comparisons";
import { alternatives } from "./store-alternatives-data";
import { speedScores, type Trial } from "./store-fieldwork";
import { guideScore } from "./store-file-results";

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

// oracle-change: One December 28 session times TablePlus, DBeaver and DbGate together on PostgreSQL.
// oracle-change: TablePlus’s page now grades DBeaver from the test with TablePlus, and DataGrip’s from its own.
it("grades DBeaver from the test with each page’s own product", () => {
  const grade = (slug: string) => {
    const guide = alternatives.find((page) => page.slug === slug);
    assert(guide);
    const row = guideScores(guide).rows.find(({ app }) => app === "DBeaver");
    assert(row);
    return row;
  };
  const tableplus = guideData("tableplus")?.trial;
  assert(tableplus);
  expect(grade("tableplus").performance).toBe(
    speedScores(["TablePlus", "DBeaver", "DbGate"], tableplus)[1]?.score,
  );
  expect(grade("tableplus").performanceHref).toBeUndefined();
  expect(grade("tableplus").performance).not.toBe(
    grade("datagrip").performance,
  );
});

// oracle-change: One Mac test now times MarkText, Typora and Zettlr, so every Typora page and review shows the same grades.
it("shows one set of Mac grades on the Typora guide and the MarkText and Zettlr reviews", () => {
  const letter = (v: number | null) =>
    v === null ? null : v >= 90 ? "A" : v >= 75 ? "B" : v >= 50 ? "C" : "D";
  const guide = alternatives.find(({ slug }) => slug === "typora");
  assert(guide);
  const scores = guideScores(guide);
  const byApp = Object.fromEntries(
    scores.rows.map((row) => [row.app, row.performance]),
  );
  expect(letter(byApp.MarkText ?? null)).toBe("D");
  // oracle-change: The PDF times now include the wait for the save window.
  expect(letter(byApp.Zettlr ?? null)).toBe("A");
  expect(letter(scores.originalScores.performance)).toBe("D");
  for (const id of ["marktext", "zettlr"] as const) {
    const review = reviewFor(id);
    assert(review);
    const report = reviewReport(review);
    expect(report.score.performance).toBe(
      byApp[id === "marktext" ? "MarkText" : "Zettlr"],
    );
    expect(report.originalScores.performance).toBe(
      scores.originalScores.performance,
    );
    expect(report.trials[0]?.runs.map(({ app }) => app)).toContain("Typora");
    expect(report.trials[0]?.platform).toBe("mac");
  }
  expect(scores.order).toEqual(scores.rows.map((row) => row.id));
});

it("counts all 20 Markdown files for Zettlr on both pages and 18 for the other editors", () => {
  const guide = alternatives.find(({ slug }) => slug === "typora");
  const review = reviewFor("zettlr");
  assert(guide && review);
  const { rows, originalScores } = guideScores(guide);
  const zettlr = rows.find(({ app }) => app === "Zettlr");
  const marktext = rows.find(({ app }) => app === "MarkText");
  assert(zettlr && marktext);
  const files = guideScore(zettlr).compatibility;
  expect(files).toMatchObject({ passed: 4, total: 20 });
  expect(guideScore(reviewReport(review).score).compatibility).toEqual(files);
  expect(guideScore(marktext).compatibility).toMatchObject({
    passed: 8,
    total: 18,
  });
  expect(originalScores.compatibility).toMatchObject({ passed: 7, total: 18 });
});
