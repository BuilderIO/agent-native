// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, assert, expect, it } from "vitest";

import { storeFieldwork } from "../../lib/store-fieldwork.server";
import { guideScores } from "../../lib/store-report.server";
import { reviewReport } from "../../lib/store-review.server";
import { reviewFor } from "./guides";
import { excel } from "./guides/comparisons/excel";
import { alternatives } from "./store-alternatives-data";
import {
  ApartGrades,
  matchedTasks,
  speedScores,
  speedRatios,
  type Trial,
  WorkflowTrial,
} from "./store-fieldwork";
import { guideScore } from "./store-file-results";
import { originalValues } from "./store-scoring";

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
  const data = storeFieldwork("en-US", "dropbox");
  assert.isDefined(data?.grid);
  const trial = syncTrial;
  const view = render(<WorkflowTrial trial={trial} names={data.grid.apps} />);
  expect(view.getByRole("heading").textContent).toContain("Syncthing");
  expect(view.queryByRole("figure")).toBeNull();
  expect(view.getByText("24 file changes").closest("details")).toBeNull();
  expect(view.getByText(/No comparable timing for Dropbox/)).toBeDefined();
  expect(view.getAllByRole("definition")).toHaveLength(4);
  // oracle-change: Google Drive is the fourth column and has no comparable timing.
  expect(speedRatios(data.grid.apps, trial)).toEqual([null, null, null, null]);
});

// oracle-change: Nextcloud shares Syncthing with the three-app Mac trial.
it("links the two Mac sync tests without displaying a second grade list", () => {
  const guide = alternatives.find((page) => page.slug === "dropbox");
  const review = reviewFor("syncthing");
  assert(guide && review);
  const comparison = guideScores(guide);
  const page = reviewReport(review);
  const speed = (id: string) =>
    comparison.rows.find((row) => row.id === id)?.performance;
  expect(comparison.originalScores.performance).toBeCloseTo(73.2, 1);
  expect(page.originalScores.performance).toBe(
    comparison.originalScores.performance,
  );
  expect(speed("google-drive")).toBeCloseTo(14.8, 1);
  expect(speed("syncthing")).toBeCloseTo(76.6, 1);
  // oracle-change: Nextcloud was retimed on Macs and is linked to the Dropbox test through Syncthing.
  const extra = comparison.fieldwork?.additionalTrials?.[0];
  // oracle-change: Linked tests are now scaled job by job and need the same jobs and close shared times.
  expect(extra?.linkThrough).toBeUndefined();
  expect(extra?.apart).toBeFalsy();
  // oracle-change: Nextcloud’s grade now comes from the Dec 28 test that also has Dropbox.
  expect(speed("nextcloud")).toBeCloseTo(57.16197, 3);
  expect(page.score.performance).toBe(speed("syncthing"));
  expect(page.trials[0]?.runs.map((run) => run.app)).toEqual([
    "Syncthing",
    "Dropbox",
    "Google Drive",
  ]);
  expect(
    storeFieldwork("en-US", "dropbox")?.additionalTrials?.[0]?.runs.map(
      (run) => run.app,
    ),
  ).toEqual(["Syncthing", "Dropbox", "Nextcloud"]);
});

it("grades RustyFiles, muCommander and Finder on both pages", () => {
  const guide = alternatives.find((page) => page.slug === "finder");
  const review = reviewFor("rustyfiles");
  assert(guide && review);
  const comparison = guideScores(guide);
  const page = reviewReport(review);
  // oracle-change: The December 30 test, all three apps in one session, replaces the December 24 to 27 one.
  for (const scores of [comparison.originalScores, page.originalScores]) {
    expect(scores.performance).toBeCloseTo(54.43, 2);
    expect(scores.performanceRange).toBeUndefined();
  }
  const rusty = comparison.rows.find((row) => row.id === "rustyfiles");
  for (const scores of [rusty, page.score]) {
    expect(scores?.performance).toBeCloseTo(71.88, 2);
    expect(scores?.performanceRange).toBeUndefined();
  }
  const mu = comparison.rows.find((row) => row.id === "mucommander");
  expect(mu?.performance).toBeCloseTo(37.12, 2);
  expect(mu?.performanceRange).toBeUndefined();
  expect(page.trials[0]?.runs).toEqual(comparison.fieldwork?.trial?.runs);
  expect(
    page.trials[0]?.runs.map((run) => run.tasks.map((t) => t.ms.length)),
  ).toEqual([
    [5, 5, 5],
    [5, 5, 5],
    [5, 5, 5],
  ]);
});

it("keeps the earlier two-command check separate from the graded trial", () => {
  // oracle-change: The new three-job trial replaces the untimed state.
  const data = storeFieldwork("en-US", "finder");
  assert.isDefined(data?.grid);
  assert.isDefined(data.trial);
  const trial = commandTrial;
  // oracle-change: muCommander is now a third app on this page, and it wasn’t in this test.
  const apps = data.grid.apps.filter((app) => app !== "muCommander");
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

it("keeps all three browsers in the speed comparison on both guides and reviews", () => {
  const scores = (slug: string) => {
    const guide = alternatives.find((page) => page.slug === slug);
    assert.isDefined(guide);
    return guideScores(guide);
  };
  const chrome = scores("google-chrome");
  const arc = scores("arc");
  // oracle-change: The Google Chrome page now uses its own December 28 test; Arc keeps the earlier one.
  expect(chrome.originalScores.performance).toBeCloseTo(47.28, 2);
  expect(arc.originalScores.performance).toBeNull();
  // oracle-change: The shorter Arc note still excludes Arc from the timed browsers.
  const note =
    // oracle-change: The same gap, said as what it leaves unanswered.
    "We have no speed results for Arc, so we can’t say whether Zen or Brave is faster than Arc.";
  for (const page of [chrome, arc]) {
    const brave = page.rows.find((row) => row.id === "brave");
    expect(brave?.performance).toBeCloseTo(page === arc ? 49.33 : 47.41, 2);
    expect(page.rows.find((row) => row.id === "zen")?.performance).toBe(100);
  }
  expect(arc.rows.find((row) => row.id === "zen")?.performanceNote).toBe(note);
  expect(arc.rows.find((row) => row.id === "brave")?.performanceNote).toBe(
    note,
  );
  const brave = reviewFor("brave");
  const zen = reviewFor("zen");
  assert(brave && zen);
  const bravePage = reviewReport(brave);
  const zenPage = reviewReport(zen);
  expect(bravePage.score.performance).toBe(
    chrome.rows.find((row) => row.id === "brave")?.performance,
  );
  expect(bravePage.originalScores.performance).toBe(
    chrome.originalScores.performance,
  );
  expect(zenPage.score.performance).toBe(100);
  expect(zenPage.score.performanceNote).toBe(note);
  expect(zenPage.originalScores.performance).toBeNull();
  for (const [page, guide, apps] of [
    [bravePage, chrome, ["Google Chrome", "Brave", "Firefox", "Zen"]],
    [zenPage, arc, ["Google Chrome", "Brave", "Zen"]],
  ] as const) {
    expect(page.trials[0]?.runs).toEqual(guide.fieldwork?.trial?.runs);
    expect(page.trials[0]?.runs.map(({ app }) => app)).toEqual(apps);
  }
});

it("grades local video editing on the Mac and keeps Linux downloads separate", () => {
  const guide = alternatives.find((page) => page.slug === "loom");
  const review = reviewFor("clips");
  assert(guide && review);
  const comparison = guideScores(guide);
  // oracle-change: the December 30 online rerun replaced the December 27 times. Keep local recording and editing separate.
  // oracle-change: A December 31 five-round rerun with a stricter end replaces the December 30 times.
  expect(comparison.originalScores.performance).toBeCloseTo(82.39, 1);
  const recordings =
    storeFieldwork("en-US", "loom")?.additionalTrials?.filter((t) => t.apart) ??
    [];
  // oracle-change: Cap and Loom now have their own recording comparison.
  // oracle-change: The local Clips recording test is off the page, whose Get button opens hosted Clips.
  expect(recordings).toHaveLength(2);
  const [recording, cap] = recordings;
  assert.isDefined(cap);
  expect(cap.runs.map((run) => run.tasks.map((task) => task.actions))).toEqual([
    [1, 2, 2],
    [1, 2, 2],
  ]);
  expect(
    speedScores(["Cap", "Loom"], cap).map((result) => result?.score.toFixed(2)),
  ).toEqual(["100.00", "20.94"]);
  assert.isDefined(recording);
  const apps = ["Loom", "Agent-Native Clips"];
  const hosted = speedScores(apps, recording);
  // oracle-change: Clips stopped and reopened sooner in the rerun.
  // oracle-change: Same December 31 rerun.
  expect(hosted[0]?.score).toBeCloseTo(82.39, 1);
  expect(hosted[1]?.score).toBe(100);
  // oracle-change: The note now says “Clips is our own app”.
  expect(recording.gradeNotes?.Loom).toContain("Clips is our own app");
  // oracle-change: The close call stays, without the decimal score.
  expect(recording.gradeNotes?.Loom).toContain(
    "Without our first round, it would get a C.",
  );
  // Clips had not finished one Stop when the screen recording ended.
  expect(recording.runs[1]?.tasks[1]).toMatchObject({ moreThan: [4] });
  expect(comparison.rows.find((row) => row.app === "Cap")?.performance).toBe(
    100,
  );
  // oracle-change: The Loom page and the Clips review grade Clips from the test with Loom.
  expect(reviewReport(review).score.performance).toBe(100);
  expect(
    comparison.rows.find((row) => row.app === "Agent-Native Clips")
      ?.performance,
  ).toBe(100);
  // The note beside the editing times names the letters that test gives alone.
  const editing = storeFieldwork("en-US", "loom")?.trial;
  assert.isDefined(editing);
  expect(
    speedScores(["Cap", "Agent-Native Clips"], editing).map((result) =>
      result?.score.toFixed(2),
    ),
    // oracle-change: The December 31 editing rerun on a newer Clips build replaces the December 30 times.
  ).toEqual(["86.34", "45.88"]);
  // oracle-change: The same two letters in plainer words.
  expect(editing.timesNote).toContain("Cap gets a B and Clips a D");
  // oracle-change: In the December 31 rerun two Clips imports had not finished when recording stopped.
  expect(editing.runs[1]?.tasks[1]).toMatchObject({ moreThan: [2, 4] });
  const linux = storeFieldwork("en-US", "loom")?.additionalTrials?.[0];
  expect(linux?.platform).toBe("linux");
  expect(linux?.graded).toBeFalsy();
  expect(linux?.method).toContain("stored original unchanged");
});

it("uses the same hosted inbox for Gmail and Mail and borrows Thunderbird’s grade from the Outlook test", () => {
  const guide = alternatives.find((page) => page.slug === "gmail");
  const review = reviewFor("mail");
  assert(guide && review);
  const comparison = guideScores(guide);
  // oracle-change: The December 27 hosted retest includes five rounds after the inbox fix.
  expect(comparison.originalScores.performance).toBeCloseTo(99.2502, 4);
  const [, mail] = speedScores(
    ["Gmail", "Agent-Native Mail"],
    comparison.fieldwork?.trial,
  );
  expect(mail?.range?.[0]).toBeCloseTo(86.9865, 4);
  expect(mail?.range?.[1]).toBeCloseTo(90.7661, 4);
  // oracle-change: Thunderbird’s letter now comes from the ordinary-mailbox test on the Outlook page.
  expect(
    comparison.rows.find((row) => row.app === "Thunderbird")?.performance,
  ).toBeCloseTo(
    // oracle-change: Two more start rounds on the Outlook test make five, which moves these speed scores slightly.
    57.71221,
    4,
  );
  expect(reviewReport(review).score.performance).toBeCloseTo(90.8428, 4);
});

// oracle-change: One Mac test grades four spreadsheet apps, so only the pair keeps scores of its own.
// oracle-change: A December 30 Mac test of GenOffice Sheets and Calc replaces the Linux one.
it("grades the four spreadsheet apps together and the GenOffice and Calc pair apart", () => {
  const { trial } = excel;
  const pair = excel.additionalTrials?.find((t) => t.apart);
  assert(trial && pair);
  // oracle-change: The pair was timed on a Mac, where GenOffice earns a C.
  expect(pair.platform).toBe("mac");
  const score = (test: typeof trial) =>
    speedScores(
      test.runs.map((run) => run.app),
      test,
    ).map((item) => Number(item?.score.toFixed(1)));
  expect(trial.runs.map((run) => run.app)).toEqual([
    "Microsoft Excel",
    "LibreOffice Calc",
    "GridCraft",
    "GenOffice Sheets",
  ]);
  // oracle-change: A second December 30 run replaces the morning one.
  expect(score(trial)).toEqual([80.7, 56.6, 41, 41.7]);
  // oracle-change: The summary leads with the risk to the reader, and the method says how the grades would change.
  expect(trial.summary).toContain(
    "then left the old total on screen after we filtered the table",
  );
  expect(trial.summary).toContain("GridCraft is by far the slowest to filter.");
  expect(trial.method).toContain(
    "Counting it would lower Excel’s speed grade from B to C",
  );
  // Filter times are shown, and no grade counts them.
  expect(
    matchedTasks(
      trial.runs.map((run) => run.app),
      trial,
    ).map((row) => row.task),
  ).toEqual([
    "Open a workbook with 120,000 rows",
    "Paste 10,000 rows",
    "Save an Excel copy",
  ]);
  const rows = render(<ApartGrades trial={pair} />).getAllByRole("listitem");
  expect(score(pair)).toEqual([67, 100]);
  score(pair).forEach((value, index) =>
    expect(rows[index]?.textContent).toContain(String(value)),
  );
});

it("keeps the Excel page's overall letters and order", () => {
  const guide = alternatives.find((page) => page.slug === "excel");
  assert(guide);
  const { originalScores, rows } = guideScores(guide);
  const overall = (name: string) => {
    const row = rows.find((item) => item.app === name);
    assert(row);
    return guideScore(row).score ?? 0;
  };
  expect(originalValues(originalScores).overall).toBeCloseTo(83.0, 0);
  expect(overall("LibreOffice Calc")).toBeCloseTo(68.5, 0);
  expect(overall("GridCraft")).toBeCloseTo(60.5, 0);
  expect(overall("GenOffice Sheets")).toBeCloseTo(60.3, 0);
  expect(overall("GridCraft")).toBeGreaterThan(overall("GenOffice Sheets"));
});

// oracle-change: One Chrome 159 session timed all four chat apps, so it replaces the separate draft tests. Saved chats are listed without a grade.
it("grades all four chat apps from one session", () => {
  const data = storeFieldwork("en-US", "chatgpt");
  assert(data?.trial);
  const table = speedScores(
    ["ChatGPT", "Open WebUI", "Jan", "Gemini"],
    data.trial,
    data.additionalTrials,
  );
  [52.55, 52.92, 99.95, 35.98].forEach((score, index) =>
    expect(table[index]?.score).toBeCloseTo(score, 1),
  );
});

// oracle-change: Manus and OpenClaw now use the desktop trial. Hermes keeps its separate terminal trial.
it("grades local commands separately from Manus and AI answers", () => {
  const data = storeFieldwork("en-US", "manus");
  assert(data?.trial);
  for (const run of data.trial.runs)
    expect(run.tasks.map((t) => t.actions)).toEqual([1, 1, 7]);
  const names = ["Manus", "OpenClaw", "Hermes Agent"];
  const scores = speedScores(names, data.trial, data.additionalTrials);
  // oracle-change: Manus’s screen switches are now timed until its fade has finished.
  expect(scores[0]?.score).toBeCloseTo(79.7882, 4);
  expect(scores[1]?.score).toBeCloseTo(85.5597, 4);
  // oracle-change: A later December 30 run times five rounds and adds a question job, with Hermes starting from nothing running.
  expect(scores[2]?.score).toBeCloseTo(35.68625, 3);
  const guide = alternatives.find(({ slug }) => slug === "manus");
  const review = reviewFor("openclaw");
  assert(guide && review);
  const comparison = guideScores(guide);
  // oracle-change: Same Manus retiming.
  expect(comparison.originalScores.performance).toBeCloseTo(79.7882, 4);
  const terminal = speedScores(names, data.additionalTrials?.[0]);
  expect(terminal[0]).toBeNull();
  // oracle-change: Same five-round December 30 run.
  expect(terminal[1]?.score).toBeCloseTo(100, 3);
  expect(terminal[2]?.score).toBeCloseTo(35.68625, 3);
  expect(
    comparison.rows.find((row) => row.app === "OpenClaw")?.performance,
  ).toBeCloseTo(85.5597, 4);
  // oracle-change: Same five-round December 30 run.
  expect(
    comparison.rows.find((row) => row.app === "Hermes Agent")?.performance,
  ).toBeCloseTo(35.68625, 3);
  expect(reviewReport(review).score.performance).toBeCloseTo(85.5597, 4);
});
