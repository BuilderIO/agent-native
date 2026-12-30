// @vitest-environment jsdom
import { assert, expect, it } from "vitest";

import { storeFieldwork } from "../../lib/store-fieldwork.server";
import { matchedTasks, speedRatios, type Trial } from "./store-fieldwork";

const terminalTrial: Trial = {
  unranked: true,
  summary: "All eight copies contained exactly the three lines we wanted.",
  method: "Four pairs per task.",
  source: "dev/terminal.md",
  images: [],
  runs: [
    {
      app: "Warp",
      tasks: [
        {
          task: "Find an offscreen line",
          ms: [326.873, 325.358, 314.895, 346.012],
        },
        {
          task: "Copy earlier output",
          ms: [122.637, 122.357, 128.824, 123.52],
        },
      ],
    },
    {
      app: "Ghostty",
      tasks: [
        {
          task: "Find an offscreen line",
          ms: [322.221, 321.277, 322.286, 318.256],
        },
        {
          task: "Copy earlier output",
          ms: [180.524, 166.05, 168.607, 169.62],
        },
      ],
    },
  ],
};

it("matches the four terminal pairs without a speed grade", () => {
  // oracle-change: The Warp guide no longer shows timings, so the same recorded runs live here.
  const data = storeFieldwork("en-US", "warp");
  assert.isDefined(data?.grid);
  const trial = terminalTrial;
  expect(trial.runs.map((r) => r.tasks.map((t) => t.ms.length))).toEqual([
    [4, 4],
    [4, 4],
  ]);
  // oracle-change: iTerm2 is now a third app on this page, and it wasn’t in this test.
  const apps = data.grid.apps.filter((app) => app !== "iTerm2");
  const results = matchedTasks(apps, trial);
  expect(results.map((row) => row.values.map((ms) => ms.toFixed(2)))).toEqual([
    ["326.12", "321.75"],
    ["123.08", "169.11"],
  ]);
  expect(speedRatios(apps, trial)).toEqual([null, null]);
});
