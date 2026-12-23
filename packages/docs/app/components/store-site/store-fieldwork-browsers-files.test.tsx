// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, assert, expect, it } from "vitest";

import { storeFieldwork } from "../../lib/store-fieldwork.server";
import {
  matchedTasks,
  speedRatios,
  type Trial,
  WorkflowTrial,
} from "./store-fieldwork";

afterEach(cleanup);

const syncTrial: Trial = {
  metric: "Syncing two folders on one Mac with Syncthing",
  summary: "All **24 file changes** reached the second folder.",
  method: "We didn’t time Dropbox.",
  source: "https://github.com/BuilderIO/agent-native",
  images: [],
  runs: [
    {
      app: "Syncthing",
      tasks: [
        {
          task: "Create a file",
          ms: [2282.726, 2280.852, 2290.367, 2335.794, 2293.032, 2312.043],
        },
        {
          task: "Edit the contents",
          ms: [2277.46, 2292.348, 2295.794, 2295.078, 2302.591, 2289.156],
        },
        {
          task: "Rename the file",
          ms: [2266.433, 2306.212, 2289.483, 2312.016, 2278.158, 2307.839],
        },
        {
          task: "Delete the file",
          ms: [2299.182, 6501.039, 2287.881, 2267.271, 2275.453, 2285.078],
        },
      ],
    },
  ],
};

const group = "Group two photos in a new folder";
const compress = "Compress two photos into a ZIP";
const commandTrial: Trial = {
  summary: "Both ZIPs preserved the original image bytes.",
  method: "Four pairs per task.",
  source: "https://github.com/BuilderIO/agent-native",
  images: [],
  runs: [
    {
      app: "Finder",
      tasks: [
        { task: group, ms: [381.976, 388.468, 379.913, 387.687] },
        { task: compress, ms: [382.019, 359.812, 383.767, 365.635] },
      ],
    },
    {
      app: "RustyFiles",
      tasks: [
        { task: group, ms: [354.914, 355.112, 353.817, 356.756] },
        { task: compress, ms: [351.315, 357.403, 357.637, 354.602] },
      ],
    },
  ],
};

it("shows the measured app and its result before standalone timings", () => {
  // oracle-change: The Dropbox guide no longer shows timings, so the same recorded runs live here.
  const data = storeFieldwork("en-US", "dropbox");
  assert.isDefined(data?.grid);
  expect(data.trial).toBeUndefined();
  const trial = syncTrial;
  const view = render(<WorkflowTrial trial={trial} names={data.grid.apps} />);
  expect(view.getByRole("heading").textContent).toContain("Syncthing");
  expect(view.queryByRole("figure")).toBeNull();
  expect(view.getByText("24 file changes").closest("details")).toBeNull();
  expect(view.getByText(/No comparable timing for Dropbox/)).toBeDefined();
  expect(view.getAllByRole("definition")).toHaveLength(4);
  expect(speedRatios(data.grid.apps, trial)).toEqual([null, null]);
});

it("times the two Mac file commands separately from the earlier copy check", () => {
  // oracle-change: The Finder guide no longer shows timings, so the same recorded runs live here.
  const data = storeFieldwork("en-US", "finder");
  assert.isDefined(data?.grid);
  expect(data.trial).toBeUndefined();
  const trial = commandTrial;
  const apps = data.grid.apps;
  expect(matchedTasks(apps, trial).map((row) => row.values)).toEqual([
    [expect.closeTo(384.83, 2), expect.closeTo(355.01, 2)],
    [expect.closeTo(373.83, 2), expect.closeTo(356, 2)],
  ]);
  expect(
    trial.runs.map((run) => run.tasks.map((task) => task.ms.length)),
  ).toEqual([
    [4, 4],
    [4, 4],
  ]);
  // oracle-change: Two tasks no longer earn a speed grade.
  expect(speedRatios(apps, trial)).toEqual([null, null]);
});
