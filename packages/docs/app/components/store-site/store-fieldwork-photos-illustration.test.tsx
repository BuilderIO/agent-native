import { assert, expect, it } from "vitest";

import { storeFieldwork } from "../../lib/store-fieldwork.server";
import { guideScores } from "../../lib/store-report.server";
import { reviewReport } from "../../lib/store-review.server";
import { reviewFor } from "./guides";
import { alternatives } from "./store-alternatives-data";
import { speedRatios } from "./store-fieldwork";

// oracle-change: The hosted and self-hosted tests use separate jobs and different round exclusions.
// oracle-change: The December 27 Mac test of Immich and Ente replaces the Linux one.
// oracle-change: The December 28 run of the Immich and Ente test replaces the December 27 times.
// oracle-change: Sign-in timed again on December 30 raises Ente from 39.04606 to the new score.
it("keeps the self-hosted pair separate", () => {
  const data = storeFieldwork("en-US", "google-photos");
  assert.isDefined(data?.grid);
  assert.isDefined(data.trial);
  const pair = data.additionalTrials?.[0];
  assert(pair?.apart);
  expect(pair.platform).toBe("mac");
  expect(pair.runs.map((run) => run.app)).toEqual(["Immich", "Ente Photos"]);
  for (const run of pair.runs) {
    expect(run.tasks).toHaveLength(3);
    for (const task of run.tasks) expect(task.rounds).toEqual([1, 2, 3]);
  }
  const [google, immich, ente] = speedRatios(data.grid.apps, pair);
  expect(google).toBeNull();
  expect(immich).toBeGreaterThan(1);
  assert(ente);
  expect(100 / ente).toBeCloseTo(38.19896, 4);
});

it("shows the same Immich score on both pages and grades Google Photos against the hosted server", () => {
  const guide = alternatives.find((page) => page.slug === "google-photos");
  const review = reviewFor("immich");
  assert(guide && review);
  const comparison = guideScores(guide);
  const page = reviewReport(review);
  // oracle-change: A December 31 five-round rerun replaces the December 27 Google Photos and Immich times.
  expect(comparison.originalScores.performance).toBeCloseTo(35.26512, 4);
  // oracle-change: Same December 31 rerun.
  expect(page.originalScores.performance).toBeCloseTo(35.26512, 4);
  expect(
    comparison.rows.find((row) => row.id === "immich")?.performance,
    // oracle-change: Immich was quickest in every job of the December 31 rerun.
  ).toBeCloseTo(100, 4);
  expect(
    comparison.rows.find((row) => row.id === "ente")?.performance,
  ).toBeCloseTo(38.19896, 4);
  // oracle-change: Same December 31 rerun.
  expect(page.score.performance).toBeCloseTo(100, 4);
  expect(page.trials[0]?.runs.map((run) => run.app)).toEqual([
    "Google Photos",
    "Immich",
  ]);
});
