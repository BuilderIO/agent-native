import { assert, expect, it } from "vitest";

import { storeFieldwork } from "../../lib/store-fieldwork.server";
import { guideScores } from "../../lib/store-report.server";
import { reviewReport } from "../../lib/store-review.server";
import { reviewFor } from "./guides";
import { alternatives } from "./store-alternatives-data";
import { speedRatios } from "./store-fieldwork";

// oracle-change: The self-hosted apps completed three matched rounds. Google Photos was not timed.
it("grades only the two self-hosted photo libraries and omits the void round", () => {
  const data = storeFieldwork("en-US", "google-photos");
  assert.isDefined(data?.grid);
  assert.isDefined(data.trial);
  expect(data.trial.platform).toBe("linux");
  expect(data.trial.runs.map((run) => run.app)).toEqual([
    "Immich",
    "Ente Photos",
  ]);
  for (const run of data.trial.runs) {
    expect(run.tasks).toHaveLength(3);
    for (const task of run.tasks) expect(task.rounds).toEqual([1, 2, 4]);
  }
  const [google, immich, ente] = speedRatios(data.grid.apps, data.trial);
  expect(google).toBeNull();
  expect(immich).toBe(1);
  assert(ente);
  expect(100 / ente).toBeCloseTo(12.39268, 5);
});

it("shows the same Immich score on both pages and leaves Google Photos ungraded", () => {
  const guide = alternatives.find((page) => page.slug === "google-photos");
  const review = reviewFor("immich");
  assert(guide && review);
  const comparison = guideScores(guide);
  const page = reviewReport(review);
  expect(comparison.originalScores.performance).toBeNull();
  expect(page.originalScores.performance).toBeNull();
  expect(comparison.rows.find((row) => row.id === "immich")?.performance).toBe(
    100,
  );
  expect(
    comparison.rows.find((row) => row.id === "ente")?.performance,
  ).toBeCloseTo(12.39268, 5);
  expect(page.score.performance).toBe(100);
  expect(page.trials[0]?.runs.map((run) => run.app)).toEqual([
    "Immich",
    "Ente Photos",
  ]);
});
