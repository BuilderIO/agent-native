import { assert, expect, it } from "vitest";

import { storeFieldwork } from "../../lib/store-fieldwork.server";
import { guideScores } from "../../lib/store-report.server";
import { reviewReport } from "../../lib/store-review.server";
import { reviewFor } from "./guides";
import { alternatives } from "./store-alternatives-data";
import { speedRatios } from "./store-fieldwork";

// oracle-change: The hosted and self-hosted tests use separate jobs and different round exclusions.
it("keeps the Linux pair separate and omits the void round", () => {
  const data = storeFieldwork("en-US", "google-photos");
  assert.isDefined(data?.grid);
  assert.isDefined(data.trial);
  const linux = data.additionalTrials?.[0];
  assert(linux?.apart);
  expect(linux.platform).toBe("linux");
  expect(linux.runs.map((run) => run.app)).toEqual(["Immich", "Ente Photos"]);
  for (const run of linux.runs) {
    expect(run.tasks).toHaveLength(3);
    for (const task of run.tasks) expect(task.rounds).toEqual([1, 2, 4]);
  }
  const [google, immich, ente] = speedRatios(data.grid.apps, linux);
  expect(google).toBeNull();
  expect(immich).toBe(1);
  assert(ente);
  expect(100 / ente).toBeCloseTo(12.39268, 5);
});

it("shows the same Immich score on both pages and grades Google Photos against the hosted server", () => {
  const guide = alternatives.find((page) => page.slug === "google-photos");
  const review = reviewFor("immich");
  assert(guide && review);
  const comparison = guideScores(guide);
  const page = reviewReport(review);
  expect(comparison.originalScores.performance).toBeCloseTo(56.72668, 4);
  expect(page.originalScores.performance).toBeCloseTo(56.72668, 4);
  expect(
    comparison.rows.find((row) => row.id === "immich")?.performance,
  ).toBeCloseTo(95.29146, 4);
  expect(
    comparison.rows.find((row) => row.id === "ente")?.performance,
  ).toBeCloseTo(12.39268, 5);
  expect(page.score.performance).toBeCloseTo(95.29146, 4);
  expect(page.trials[0]?.runs.map((run) => run.app)).toEqual([
    "Google Photos",
    "Immich",
  ]);
});
