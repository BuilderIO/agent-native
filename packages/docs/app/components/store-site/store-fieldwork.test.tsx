// @vitest-environment jsdom
import { render, cleanup, within } from "@testing-library/react";
import { afterEach, assert, it, expect } from "vitest";

import { storeFieldwork } from "../../lib/store-fieldwork.server";
import { alternatives } from "./store-alternatives-data";
import { communityScore } from "./store-community-data";
import {
  FieldFeedback,
  matchedTasks,
  speedRatios,
  trialNames,
  WorkflowTrial,
} from "./store-fieldwork";
import { GroupQuickReview } from "./store-quick-review";
afterEach(cleanup);
it("withholds scores for issue-only samples", () => {
  const guide = alternatives.find((x) => x.slug === "finder");
  assert.isDefined(guide);
  const f = storeFieldwork("en-US", guide.slug);
  assert.isDefined(f);
  assert.isDefined(f.grid);
  assert.isDefined(f.feedback);
  const v = render(
    <>
      <GroupQuickReview guide={guide} group={f.grid} fieldwork={f} />
      {f.feedback.map((item) => (
        <FieldFeedback key={item.name} item={item} />
      ))}
    </>,
  );
  // oracle-change: Sample sizes stay in the feedback section, with no numeric score for issue-only samples.
  const reports = v
    .getAllByRole("link", { name: /Sentiment/ })
    .find((el) => el.textContent.includes("—"));
  assert.isDefined(reports);
  expect(v.getByText(/28 reports/)).toBeTruthy();
  // oracle-change: feedback now sits inside each app's section, which supplies the heading.
  expect(reports.getAttribute("href")).toBe("#reports");
  expect(reports.textContent).not.toContain("/100");
});

it("separates support, elapsed time and sample size on the scorecard", () => {
  const view = render(
    <GroupQuickReview
      group={{
        apps: ["Alpha", "Beta", "Gamma"],
        rows: [
          {
            id: "open",
            name: "Open",
            values: ["verified", "verified", "verified"],
            note: "",
            sources: [],
          },
          {
            id: "save",
            name: "Save",
            values: ["unknown", "missing", "verified"],
            note: "",
            sources: [],
          },
          {
            id: "edit",
            name: "Edit",
            values: ["partial", "mod", "verified"],
            note: "",
            sources: [],
          },
        ],
      }}
      fieldwork={{
        trial: {
          summary: "",
          method: "",
          images: [],
          source: "",
          runs: ["Alpha", "Beta", "Gamma"].map((app, i) => ({
            app,
            tasks: [
              {
                task: "Open a drawing",
                ms: [400, 200, 300].map((t) => t * (i + 1)),
              },
            ],
          })),
        },
        feedback: [
          {
            name: "Alpha",
            period: "",
            takeaway: "",
            href: "",
            // oracle-change: This positive control now needs 40 reports from the same source.
            sources: [{ label: "Forum", counts: [30, 8, 2] }],
          },
          {
            name: "Beta",
            period: "",
            takeaway: "",
            href: "",
            sources: [
              { label: "GitHub Issues", counts: [0, 1, 16] },
              { label: "Forum", counts: [3, 0, 0] },
            ],
          },
        ],
      }}
    />,
  );
  const [a, b, c] = view.getAllByRole("article").map((card) => within(card));
  assert.isDefined(a);
  assert.isDefined(b);
  assert.isDefined(c);
  // oracle-change: A single task cannot justify a speed grade.
  expect(
    [a, b, c].map(
      (card) => card.getByLabelText("Feature coverage grade").textContent,
    ),
  ).toEqual(["B", "C", "A"]);
  // oracle-change: An individual task belongs in the timing section, never in the grade slot.
  for (const card of [a, b, c]) {
    const performance = card.getByRole("link", { name: /Performance/ });
    expect(performance.textContent).toBe("PerformanceView timings");
    expect(performance.getAttribute("href")).toBe("#performance");
  }
  expect(
    [a, b, c].map(
      (card) => card.getByRole("link", { name: /Sentiment/ }).textContent,
    ),
  ).toEqual(["Sentiment85/100", "Sentiment—", "Sentiment—"]);
});

it("requires the same repeated task for every product in a speed comparison", () => {
  const trial = storeFieldwork("en-US", "tldraw")?.trial;
  assert.isDefined(trial);
  // oracle-change: Only full PNG export and warm reload have six comparable pairs. Drawing was driver-bound.
  expect(matchedTasks(["Excalidraw", "tldraw"], trial)).toEqual([
    {
      task: "Export 96 rectangles as PNG",
      values: [expect.closeTo(545.304, 4), expect.closeTo(352.3785, 4)],
    },
    {
      task: "Reload 96 rectangles from a warm cache",
      values: [expect.closeTo(148.051, 4), expect.closeTo(260.7185, 4)],
    },
  ]);
  expect(matchedTasks(["Excalidraw", "tldraw", "Miro"], trial)).toEqual([]);
  expect(matchedTasks(["tldraw"], trial)).toEqual([]);
  expect(
    matchedTasks(["Excalidraw", "tldraw"], {
      ...trial,
      runs: trial.runs.map((run) => ({
        ...run,
        tasks: run.tasks.map((task) => ({ ...task, ms: task.ms.slice(0, 2) })),
      })),
    }),
  ).toEqual([]);
});

it("requires unique tasks and participants before awarding a speed score", () => {
  const jump = { task: "Jump", ms: [1, 2, 3] };
  const select = { task: "Select", ms: [4, 5, 6] };
  const a = { app: "A", tasks: [jump, jump] };
  const b = { app: "B", tasks: [jump, select] };
  const trial = {
    summary: "",
    method: "",
    source: "",
    images: [],
    runs: [a, b],
  };
  expect(speedRatios(["A", "B"], trial)).toEqual([null, null]);
  expect(matchedTasks(["B", "A"], trial)).toEqual([]);
  expect(matchedTasks(["B", "B"], trial)).toEqual([]);
  const padded = { ...jump, task: "Jump " };
  expect(
    matchedTasks(["A", "B"], {
      ...trial,
      runs: [{ ...a, tasks: [jump, padded, select] }, b],
    }),
  ).toEqual([{ task: "Select", values: [5, 5] }]);
  expect(
    matchedTasks(["A", "B"], { ...trial, runs: [{ ...b, app: "A" }, b, b] }),
  ).toEqual([]);
  const distinct = { ...trial, runs: [{ ...a, tasks: [jump, select] }, b] };
  expect(speedRatios(["A", "B"], distinct)).toEqual([1, 1]);
});
it("keeps sources and feature cells aligned with the products in each English guide", () => {
  for (const guide of alternatives) {
    expect(storeFieldwork("es-ES", guide.slug)).toBeUndefined();
    const grid = storeFieldwork("en-US", guide.slug)?.grid;
    if (!grid) continue;
    assert.isAtLeast(grid.rows.length, 1);
    for (const row of grid.rows) {
      assert.lengthOf(row.values, grid.apps.length);
      assert.lengthOf(row.sources, grid.apps.length);
      // oracle-change: Mail and Calendar have no public source to cite.
      for (const [i, url] of row.sources.entries()) {
        if (/^Agent-Native (Mail|Calendar)$/.test(grid.apps[i] ?? ""))
          assert.equal(url, "");
        else assert.equal(new URL(url).protocol, "https:");
      }
    }
  }
});

it("shows the measured app and its result before standalone timings", () => {
  const data = storeFieldwork("en-US", "dropbox");
  assert.isDefined(data?.trial);
  assert.isDefined(data.grid);
  const { trial } = data;
  const view = render(<WorkflowTrial trial={trial} names={data.grid.apps} />);
  expect(view.getByRole("heading").textContent).toContain("Syncthing");
  expect(view.queryByRole("figure")).toBeNull();
  expect(view.getByText("24 file changes").closest("details")).toBeNull();
  expect(view.getByText(/No comparable timing for Dropbox/)).toBeDefined();
  expect(view.getAllByRole("definition")).toHaveLength(4);
  expect(speedRatios(data.grid.apps, trial)).toEqual([null, null]);
});

it.each([
  {
    slug: "figma",
    apps: ["Figma", "OpenPencil"],
    times: [
      [53.874, 55.219],
      [57.334, 50.205],
    ],
  },
  {
    slug: "photoshop",
    apps: ["Photoshop", "Compositor"],
    times: [
      [47.569, 133.772],
      [51.291, 125.666],
    ],
  },
])("shows only the timed pair in the $slug chart", ({ slug, apps, times }) => {
  const data = storeFieldwork("en-US", slug);
  assert.isDefined(data?.trial);
  // oracle-change: Small-image shortcuts are a secondary diagnostic below the native large PSD trial.
  const trial =
    slug === "photoshop"
      ? data.additionalTrials?.find((t) =>
          t.runs.some((r) =>
            r.tasks.some((task) => task.task === "Duplicate a layer"),
          ),
        )
      : data.trial;
  assert.isDefined(trial);
  expect(trialNames({ trial })).toEqual(apps);
  expect(matchedTasks(apps, trial).map((row) => row.values)).toEqual(
    times.map((row) => row.map((v) => expect.closeTo(v, 3))),
  );
  expect(speedRatios(apps, trial)).toEqual([null, null]);
  for (const run of trial.runs)
    expect(run.tasks.map(({ ms }) => ms.length)).toEqual([6, 6]);
});

it("keeps the long report timings ungraded after the disk filter changed", () => {
  const data = storeFieldwork("en-US", "typora");
  assert.isDefined(data?.trial);
  assert.isDefined(data.grid);
  expect(matchedTasks(data.grid.apps, data.trial)).toHaveLength(2);
  for (const run of data.trial.runs)
    expect(run.tasks.map((t) => [t.ms.length, t.attempts])).toEqual([
      [5, 8],
      [3, 12],
    ]);
  expect(speedRatios(data.grid.apps, data.trial)).toEqual([null, null]);
});

// oracle-change: The paired query study now supplies the grade. CSV export remains a separate diagnostic.
it("separates the CSV save from database query speed", () => {
  const data = storeFieldwork("en-US", "datagrip");
  assert.isDefined(data?.trial);
  assert.isDefined(data.grid);
  expect(speedRatios(data.grid.apps, data.trial)).toEqual([
    expect.closeTo((404.549 / 144.947 + 390.546 / 112.688) / 2, 4),
    1,
  ]);
  const csv = data.additionalTrials?.[0];
  assert.isDefined(csv);
  const view = render(<WorkflowTrial trial={csv} names={data.grid.apps} />);
  expect(view.getByRole("heading").textContent).toContain("CSV");
  expect(view.getByText(/already run the query/).closest("details")).toBeNull();
  expect(matchedTasks(data.grid.apps, csv)).toHaveLength(1);
  expect(speedRatios(data.grid.apps, csv)).toEqual([null, null]);
});

// oracle-change: The December 21 study matched the local Store build and Google Sheets on both selections.
it("grades only the two matched selections, excluding separate formula runs", () => {
  const data = storeFieldwork("en-US", "google-sheets");
  assert.isDefined(data?.grid);
  assert.isDefined(data.trial);
  expect(speedRatios(data.grid.apps, data.trial)).toEqual([
    expect.closeTo((1 + 24.75 / 22.35) / 2, 4),
    expect.closeTo((23.8 / 13.65 + 1) / 2, 4),
  ]);
});

it.each([
  [
    "google-sheets",
    [
      "2,663 / 4 of 4",
      "780 / 4 of 4",
      "65.05 / 6 of 6",
      "64.55 / 6 of 6",
      "120.35 / 6 of 6",
      "69.55 / 6 of 6",
      "53.9 / 6 of 6",
      "92.9 / 6 of 6",
      "17.26 / 6 of 6",
      "78.93 / 6 of 6",
      "139.5 / 6 of 6",
      "17.07 / 6 of 6",
    ],
  ],
] as const)(
  "shows each %s task separately with verified attempts",
  (slug, expected) => {
    const data = storeFieldwork("en-US", slug);
    assert.isDefined(data?.trial);
    assert.isDefined(data.grid);
    const view = render(
      <WorkflowTrial trial={data.trial} names={data.grid.apps} />,
    );
    // oracle-change: The chart now covers the verified local build.
    expect(view.getByRole("heading").textContent).toBe(
      "Selecting cells in Google Sheets and Univer Sheets",
    );
    const matched = matchedTasks(data.grid.apps, data.trial);
    expect(view.queryAllByRole("figure")).toHaveLength(1);
    expect(view.container.querySelectorAll("[style*=width]")).toHaveLength(4);
    for (const value of view.getAllByRole("definition")) {
      expect(value.closest("details")).toBeNull();
    }
    expect(data.trial).not.toHaveProperty("local");
    expect(view.container.textContent).toMatch(
      /These additional tasks lack matching runs across all apps/,
    );
    expect(
      view.getAllByRole("term", { hidden: true }).map((el) => el.textContent),
    ).toEqual(
      data.trial.runs.flatMap(({ app, tasks }) =>
        tasks
          .filter(({ task }) => !matched.some((row) => row.task === task))
          .map(() => expect.stringContaining(app)),
      ),
    );
    expect(
      view
        .getAllByRole("definition", { hidden: true })
        .map((el) => el.textContent),
    ).toEqual(
      expected.map(
        (pair) => pair.replace(" / ", " ms median") + " attempts verified",
      ),
    );
  },
);

// oracle-change: The native WordCraft comparisons supersede the mixed-edition checks.
it("keeps the two WordCraft studies separate and out of speed grades", () => {
  const word = storeFieldwork("en-US", "word");
  const docs = storeFieldwork("en-US", "google-docs");
  assert.isDefined(word?.trial);
  assert.isDefined(docs?.trial);
  expect(word.additionalTrials).toEqual([docs.trial]);
  expect(docs.additionalTrials).toBeUndefined();
  for (const [study, count, results] of [
    [
      word,
      4,
      [
        [557.18, 238.64],
        [299.31, 325.68],
        [297.93, 319.82],
      ],
    ],
    [
      docs,
      6,
      [
        [624.99, 326.55],
        [619.76, 320.13],
      ],
    ],
  ] as const) {
    assert.isDefined(study.grid);
    assert.isDefined(study.trial);
    const { apps } = study.grid;
    expect(speedRatios(apps, study.trial)).toEqual([null, null]);
    expect(study.trial).not.toHaveProperty("local");
    expect(
      matchedTasks(apps, study.trial).map(({ values }) =>
        values.map((ms) => Number(ms.toFixed(2))),
      ),
    ).toEqual(results);
    expect(study.trial.runs.map(({ app }) => app)).toEqual(apps);
    for (const run of study.trial.runs) {
      expect(run.tasks.map(({ ms }) => ms.length)).toEqual(
        results.map(() => count),
      );
    }
  }
});

// oracle-change: The Sibelius comparison covers First only, separate from the full product grid.
it.each([
  {
    slug: "excel",
    apps: ["Microsoft Excel", "Univer Sheets"],
    tasks: [
      {
        task: "Jump from A1 to A28",
        values: [expect.closeTo(149.146, 3), expect.closeTo(39.276, 3)],
      },
      {
        task: "Select A2 through A31",
        values: [expect.closeTo(139.972, 3), expect.closeTo(36.755, 3)],
      },
    ],
  },
  {
    slug: "illustrator",
    apps: ["Adobe Illustrator", "SVG-Edit"],
    tasks: [
      {
        task: "Select the square",
        values: [expect.closeTo(52.77, 3), expect.closeTo(43.204, 3)],
      },
      {
        task: "Move the square 10 units right",
        values: [expect.closeTo(58.952, 3), expect.closeTo(36.88, 3)],
      },
    ],
  },
  {
    slug: "sibelius",
    apps: ["Sibelius First", "MuseScore Studio"],
    tasks: [
      {
        task: "Select the last measure",
        values: [expect.closeTo(83.991, 3), expect.closeTo(76.579, 3)],
      },
      {
        task: "Select all 32 measures",
        values: [expect.closeTo(63.345, 3), expect.closeTo(64.843, 3)],
      },
    ],
  },
  {
    slug: "notion",
    apps: ["Notion", "StackEdit"],
    tasks: [
      {
        task: "Select to the end of the line",
        values: [expect.closeTo(52.567, 3), expect.closeTo(43.322, 3)],
      },
      {
        task: "Leave out the final period",
        values: [expect.closeTo(39.588, 3), expect.closeTo(30.653, 3)],
      },
    ],
  },
  {
    slug: "powerpoint",
    apps: ["Microsoft PowerPoint", "Open Slide"],
    tasks: [
      {
        task: "Click the first thumbnail from slide 3",
        values: [expect.closeTo(81.471, 3), expect.closeTo(80.3, 3)],
      },
      {
        task: "Press Down Arrow from slide 1 to slide 2",
        values: [expect.closeTo(59.806, 3), expect.closeTo(50.087, 3)],
      },
    ],
  },
])(
  "keeps the $slug pair separate from the full grid and out of speed grades",
  ({ slug, apps, tasks }) => {
    const data = storeFieldwork("en-US", slug);
    assert.isDefined(data?.grid);
    const trial = data.additionalTrials?.at(0);
    assert.isDefined(trial);
    expect(trial.runs.map(({ app }) => app)).toEqual(apps);
    expect(matchedTasks(data.grid.apps, trial)).toEqual([]);
    expect(speedRatios(apps, trial)).toEqual([null, null]);
    expect(matchedTasks(apps, trial)).toEqual(tasks);
    for (const run of trial.runs) {
      expect(run.tasks.map(({ ms }) => ms.length)).toEqual([6, 6]);
    }
  },
);

it.each([
  "excel",
  "powerpoint",
  "pitch",
  "autocad",
  "solidworks",
  "substance-3d-painter",
  // oracle-change: Gmail, Superhuman and Google Calendar tests covered older app versions and were removed.
  "loom",
  "outlook",
  "manus",
  "google-photos",
  "capcut",
  "acrobat",
  "lightroom",
  "onenote",
  "tinypng",
  "notion",
])("keeps %s checks without publishing an ineligible timing", (slug) => {
  const data = storeFieldwork("en-US", slug);
  assert.isDefined(data?.grid);
  assert.isDefined(data.trial);
  expect(data.trial.runs).toEqual([]);
  expect(data.trial).not.toHaveProperty("local");
  expect(data.trial.unranked).toBe(true);
  expect(data.trial.summary.trim()).not.toBe("");
  expect(data.trial.method.trim()).not.toBe("");
  expect(matchedTasks(data.grid.apps, data.trial)).toEqual([]);
  const view = render(
    <WorkflowTrial names={data.grid.apps} trial={data.trial} />,
  );
  expect(view.queryByRole("figure")).toBeNull();
  expect(view.container.textContent).not.toMatch(
    /ms median|lower is faster|attempts verified/i,
  );
});

it("compares the two warm photo views without ranking local and hosted libraries", () => {
  const data = storeFieldwork("en-US", "google-photos");
  assert.isDefined(data?.grid);
  const trial = data.additionalTrials?.at(0);
  assert.isDefined(trial);
  const { apps } = data.grid;
  expect(trial.runs.map((run) => run.app)).toEqual(["Google Photos", "Immich"]);
  for (const run of trial.runs) {
    expect(run.tasks.map(({ ms, attempts }) => [ms.length, attempts])).toEqual([
      [3, 6],
      [3, 6],
    ]);
  }
  expect(matchedTasks(apps, trial)).toEqual([
    {
      task: "Show the next photo",
      values: [expect.closeTo(367.029416, 6), expect.closeTo(65.317208, 6)],
    },
    {
      task: "Return to the previous photo",
      values: [expect.closeTo(361.586542, 6), expect.closeTo(62.931541, 6)],
    },
  ]);
  expect(speedRatios(apps, trial)).toEqual([null, null]);
});

it("compares completed image downloads without grading the encoders", () => {
  const data = storeFieldwork("en-US", "tinypng");
  assert.isDefined(data?.grid);
  const trial = data.additionalTrials?.at(0);
  assert.isDefined(trial);
  const { apps } = data.grid;
  expect(trial.runs.map(({ app }) => app)).toEqual(apps);
  expect(
    trial.runs.map((run) => run.tasks.map((t) => [t.ms.length, t.attempts])),
  ).toEqual([
    [
      [3, 5],
      [3, 5],
    ],
    [
      [3, 5],
      [3, 5],
    ],
  ]);
  expect(matchedTasks(apps, trial)).toEqual([
    {
      task: "Compress and save a JPEG",
      values: [expect.closeTo(2248.575, 3), expect.closeTo(3759.273, 3)],
    },
    {
      task: "Compress and save a transparent PNG",
      values: [expect.closeTo(1907.352, 3), expect.closeTo(5876.4345, 4)],
    },
  ]);
  expect(speedRatios(apps, trial)).toEqual([null, null]);
});

it("keeps additional tasks outside a matched comparison and withholds invalid measurements", () => {
  const trial = storeFieldwork("en-US", "tldraw")?.trial;
  assert.isDefined(trial);
  const names = ["Excalidraw", "tldraw"];
  const view = render(
    <WorkflowTrial
      names={names}
      trial={{
        ...trial,
        runs: trial.runs.map((run, i) => ({
          ...run,
          tasks: [
            ...run.tasks,
            { task: "Print", ms: i ? [0, 2, 3] : [1, 2, 3] },
          ],
        })),
      }}
    />,
  );
  const matched = view.getByRole("figure");
  const separate = view.getByRole("term");
  // oracle-change: Both matched tasks show two bars, with six submillisecond-precision samples per series.
  expect(matched.querySelectorAll("[style*=width]")).toHaveLength(4);
  const details = view.getByText("Methodology").closest("details");
  const milliseconds = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  });
  for (const { tasks } of trial.runs)
    for (const { ms } of tasks) {
      expect(ms).toHaveLength(6);
      expect(details?.textContent).toContain(
        ms.map((t) => milliseconds.format(t) + " ms").join(" · "),
      );
    }
  expect(matched.textContent).toContain("Export 96 rectangles as PNG");
  expect(matched.textContent).toContain(
    "Reload 96 rectangles from a warm cache",
  );
  expect(matched.textContent).not.toContain("Print");
  expect(separate.textContent).toContain("tldrawPrint");
  expect(separate.textContent).not.toContain("Excalidraw");
});

it("grades the two Mac file commands separately from the earlier copy check", () => {
  const data = storeFieldwork("en-US", "finder");
  assert.isDefined(data?.grid);
  assert.isDefined(data.trial);
  const apps = data.grid.apps;
  expect(matchedTasks(apps, data.trial).map((row) => row.values)).toEqual([
    [expect.closeTo(384.83, 2), expect.closeTo(355.01, 2)],
    [expect.closeTo(373.83, 2), expect.closeTo(356, 2)],
  ]);
  expect(
    data.trial.runs.map((run) => run.tasks.map((task) => task.ms.length)),
  ).toEqual([
    [4, 4],
    [4, 4],
  ]);
  expect(speedRatios(apps, data.trial, "finder")).toEqual([
    expect.closeTo(1.067, 3),
    1,
  ]);
});

it("links untimed checks to their evidence without implying a speed result", () => {
  // oracle-change: Finder now has paired trials. The standalone ComfyUI check remains untimed.
  const trial = storeFieldwork("en-US", "midjourney")?.trial;
  assert.isDefined(trial);
  const view = render(
    <WorkflowTrial names={["Midjourney", "ComfyUI"]} trial={trial} />,
  );
  // oracle-change: Checks without timings retain their result and evidence link inline.
  expect(view.queryByRole("figure")).toBeNull();
  expect(view.container.textContent).toContain(
    trial.summary.replaceAll("**", ""),
  );
  expect(
    view.getByRole("link", { name: "Test details" }).getAttribute("href"),
  ).toBe(trial.source);
});

it("withholds the After Effects grade when troubleshooting dominates the sample", () => {
  const sample = storeFieldwork("en-US", "after-effects")?.feedback?.find(
    (item) => item.name === "Adobe After Effects",
  );
  assert.isDefined(sample);
  expect(communityScore(sample.sources)).toEqual({
    score: null,
    // oracle-change: Five Capterra reports expand the sample while 166 support posts still dominate it.
    total: 200,
    issues: 166,
  });
});

it("keeps troubleshooting in sample totals without scoring it as user satisfaction", () => {
  expect(
    communityScore([
      { label: "Super User", counts: [0, 0, 6] },
      { label: "GitHub", counts: [4, 0, 0] },
      { label: "Forum", counts: [15, 4, 1] },
    ]),
  ).toEqual({ score: 85, total: 30, issues: 10 });
});

it("grades only the two shared database diagram tasks", () => {
  const data = storeFieldwork("en-US", "dbdiagram-io");
  assert.isDefined(data?.trial);
  assert.isDefined(data.grid);
  expect(matchedTasks(data.grid.apps, data.trial)).toEqual([
    {
      task: "Import a two-table PostgreSQL file",
      values: [expect.closeTo(1336.875, 4), expect.closeTo(137.73, 4)],
    },
    {
      task: "Expand the diagram to five tables",
      values: [expect.closeTo(555.135, 4), expect.closeTo(555.59, 4)],
    },
  ]);
  // The median of 554.80 and 555.47 should display as 555.14, including on the chart.
  const view = render(
    <WorkflowTrial trial={data.trial} names={data.grid.apps} />,
  );
  expect(within(view.getByRole("figure")).getByText("555.14 ms")).toBeTruthy();
});

it.each([
  [
    "amplitude",
    [
      [106.9, 45.9],
      [66, 49.45],
    ],
  ],
  [
    "google-sheets",
    [
      [13.65, 23.8],
      [24.75, 22.35],
    ],
  ],
] as const)(
  "compares only the two repeated interface tasks for %s",
  (slug, expected) => {
    const data = storeFieldwork("en-US", slug);
    assert.isDefined(data?.grid);
    assert.isDefined(data.trial);
    const rows = matchedTasks(data.grid.apps, data.trial);
    expect(rows.map((row) => row.values)).toEqual(
      expected.map((values) => values.map((value) => expect.closeTo(value, 4))),
    );
    for (const app of data.grid.apps) {
      const tasks = data.trial.runs.find((run) => run.app === app)?.tasks;
      for (const row of rows)
        expect(tasks?.find((item) => item.task === row.task)?.ms).toHaveLength(
          6,
        );
    }
  },
);

it("keeps five verified fits per app without grading Lucidchart navigation", () => {
  const data = storeFieldwork("en-US", "lucidchart");
  assert.isDefined(data?.grid);
  assert.isDefined(data.trial);
  // oracle-change: Equal pointer travel moved the diagrams different distances. Only Fit restored a common view.
  const apps = data.grid.apps;
  expect(speedRatios(apps, data.trial)).toEqual([null, null, null, null]);
  expect(matchedTasks(apps, data.trial)).toEqual([
    {
      task: "Fit the diagram back into view",
      values: [589.69, 65.36, 317.33, 48.17],
    },
  ]);
  for (const { tasks } of data.trial.runs) {
    const fit = tasks.find(
      (item) => item.task === "Fit the diagram back into view",
    );
    expect(fit?.ms).toHaveLength(5);
    expect(fit?.attempts).toBe(12);
  }
});

it("keeps the two-app diagram study separate from the four-app fit check", () => {
  const data = storeFieldwork("en-US", "lucidchart");
  const pair = data?.additionalTrials?.at(0);
  assert.isDefined(data?.grid);
  assert.isDefined(pair);
  const names = ["Lucidchart", "Graphviz Online"];
  expect(matchedTasks(data.grid.apps, pair)).toEqual([]);
  expect(speedRatios(names, pair)).toEqual([null, null]);
  expect(matchedTasks(names, pair)).toEqual([
    {
      task: "Reveal Schedules and Target date",
      values: [expect.closeTo(588.708, 3), expect.closeTo(578.4465, 4)],
    },
    { task: "Fit the entire diagram", values: [569.178, 186.549] },
  ]);
  for (const { tasks } of pair.runs) {
    expect(tasks.map(({ ms, attempts }) => [ms.length, attempts])).toEqual([
      [6, 10],
      [5, 18],
    ]);
  }
});

it("shows the isolated Cursor and Zed measurements without a speed grade", () => {
  const trial = storeFieldwork("en-US", "cursor")?.trial;
  assert.isDefined(trial);
  const names = ["Cursor", "Zed"];
  expect(matchedTasks(names, trial)).toEqual([
    { task: "Jump to the last line", values: [45.7591045, 70.279479] },
    { task: "Return to the first line", values: [53.5096875, 57.243104] },
  ]);
  expect(speedRatios(names, trial)).toEqual([null, null]);
  const view = render(<WorkflowTrial names={names} trial={trial} />);
  expect(view.getByText(/Different window sizes/)).toBeTruthy();
  expect(view.getByText(/Six of 20 pairs/)).toBeTruthy();
});

it("keeps the four terminal pairs separate from Ghostty’s launch diagnostic", () => {
  const data = storeFieldwork("en-US", "warp");
  assert.isDefined(data?.grid);
  assert.isDefined(data.trial);
  expect(data.trial.runs.map((r) => r.tasks.map((t) => t.ms.length))).toEqual([
    [4, 4],
    [4, 4],
  ]);
  const results = matchedTasks(data.grid.apps, data.trial);
  expect(results.map((row) => row.values.map((ms) => ms.toFixed(2)))).toEqual([
    ["326.12", "321.75"],
    ["123.08", "169.11"],
  ]);
  expect(speedRatios(data.grid.apps, data.trial)).toEqual([null, null]);
  expect(data.additionalTrials?.at(0)?.runs.map((r) => r.app)).toEqual([
    "Ghostty",
  ]);
});

it.each([
  [
    "acrobat",
    [6, 6],
    [
      [56.828, 76.573],
      [58.474, 40.313],
    ],
  ],
  [
    "indesign",
    [6, 4],
    [
      [38.274, 37.533],
      [35.221, 36.293],
    ],
  ],
  [
    "todoist",
    [6, 6],
    [
      [27.347, 30.991],
      [35.014, 30.273],
    ],
  ],
] as const)(
  "publishes only the matched Mac workflows for %s without a speed grade",
  (slug, counts, medians) => {
    const data = storeFieldwork("en-US", slug);
    assert.isDefined(data?.grid);
    assert.isDefined(data.trial);
    expect(data.trial.runs).toEqual([]);
    const study = data.additionalTrials?.[0];
    assert.isDefined(study);
    expect(speedRatios(data.grid.apps, study)).toEqual([null, null]);
    expect(
      matchedTasks(data.grid.apps, study).map(({ values }) =>
        values.map((ms) => Number(ms.toFixed(3))),
      ),
    ).toEqual(medians);
    for (const run of study.runs)
      expect(run.tasks.map((task) => task.ms.length)).toEqual(counts);
  },
);

it("uses the same PSD import and PNG write observations for all three native editors", () => {
  const trial = storeFieldwork("en-US", "photoshop")?.trial;
  assert.isDefined(trial);
  const apps = trialNames({ trial });
  expect(apps).toEqual(["Photoshop", "PhotoCraft", "Compositor"]);
  const rows = matchedTasks(apps, trial);
  expect(rows.map((row) => row.task)).toEqual([
    "Open a 340 MB PSD",
    "Write PNG after Save",
  ]);
  expect(rows.map((row) => row.values)).toEqual(
    [
      [378.908, 418.804, 1209.352],
      [215.449, 400.59, 407.583],
    ].map((r) => r.map((v) => expect.closeTo(v, 3))),
  );
  const extras = storeFieldwork("en-US", "photoshop")?.additionalTrials;
  // oracle-change: Saving and blur now count for the two editors that ran them,
  // and a geometric mean combines the tasks. Compositor skipped two of them, so
  // it has no grade. Launch and layer shortcuts stay out.
  expect(speedRatios(apps, trial, "photoshop", extras)).toEqual([
    expect.closeTo((820.844 / 755.542) ** (1 / 4), 4),
    expect.closeTo(
      ((418.804 / 378.908) * (400.59 / 215.449) * (132.261 / 129.212)) **
        (1 / 4),
      4,
    ),
    null,
  ]);
});

it("keeps launch and the excluded saves separate from the three-editor study", () => {
  const extra = storeFieldwork("en-US", "photoshop")?.additionalTrials ?? [];
  const launch = extra.find(
    (t) => t.runs[0]?.tasks[0]?.task === "Launch to Open dialog",
  );
  assert.isDefined(launch);
  expect(launch.unranked).toBe(true);
  expect(matchedTasks(["Photoshop", "PhotoCraft"], launch)[0]?.values).toEqual([
    3898.734, 1000.68,
  ]);
  const save = extra.find(
    (t) => t.runs[0]?.tasks[0]?.task === "Save a layered PSD",
  );
  assert.isDefined(save);
  expect(save.runs[0]?.tasks[0]?.attempts).toBe(5);
  expect(
    matchedTasks(["Photoshop", "PhotoCraft"], save).map((r) => r.values),
  ).toEqual([
    [820.844, 755.542],
    [129.212, 132.261],
  ]);
});
