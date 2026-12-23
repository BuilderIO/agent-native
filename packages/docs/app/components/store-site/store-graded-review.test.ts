import { assert, expect, it, vi } from "vitest";

import { reviewReport } from "../../lib/store-review.server";
import { reviewFor, reviewOriginal } from "./guides";
import { guideData } from "./guides/comparisons";
import type { Trial } from "./store-fieldwork";

vi.mock("../../../scripts/store-evidence/ranking.json", async (original) => {
  const { default: ranking } = await original<{ default: object }>();
  return { default: { ...ranking, speedGrades: ["excel"] } };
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
