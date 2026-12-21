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
      <FieldFeedback feedback={f.feedback} />
    </>,
  );
  // oracle-change: Sample sizes stay in the feedback section, with no numeric score for issue-only samples.
  const reports = v
    .getAllByRole("link", { name: /Sentiment/ })
    .find((el) => el.textContent.includes("—"));
  assert.isDefined(reports);
  expect(v.getByText(/28 reports/)).toBeTruthy();
  expect(reports.getAttribute("href")).toBe("#reports");
  // oracle-change: use the section name in navigation and headings.
  expect(v.getByRole("heading", { name: "User feedback" }).id).toBe(
    "sentiment",
  );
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
            sources: [{ label: "Forum", counts: [15, 4, 1] }],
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
it("keeps sources and feature cells aligned with the products in each English guide", () => {
  for (const guide of alternatives) {
    expect(storeFieldwork("es-ES", guide.slug)).toBeUndefined();
    const grid = storeFieldwork("en-US", guide.slug)?.grid;
    if (!grid) continue;
    assert.isAtLeast(grid.rows.length, 1);
    for (const row of grid.rows) {
      assert.lengthOf(row.values, grid.apps.length);
      assert.lengthOf(row.sources, grid.apps.length);
      for (const url of row.sources)
        assert.equal(new URL(url).protocol, "https:");
    }
  }
});

it.each([
  // oracle-change: Separate shared-load series keep their own verified samples and do not extend the local chart.
  [
    "word",
    [
      "3,235 / 4 of 6",
      "696.5 / 4 of 4",
      "708.81 / 7 of 13",
      "277.73 / 7 of 13",
      "102.49 / 7 of 13",
    ],
  ],
  [
    "excel",
    [
      "1,928 / 4 of 7",
      "4,145 / 4 of 6",
      "795 / 4 of 4",
      "316.3 / 7 of 13",
      "554.07 / 7 of 13",
      "68.31 / 7 of 13",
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
  [
    "powerpoint",
    [
      "3,488 / 4 of 5",
      "20,538.5 / 4 of 9",
      "847 / 4 of 4",
      "167.13 / 6 of 6",
      "176.53 / 6 of 6",
      "274.55 / 6 of 6",
      "249.65 / 6 of 6",
      "216.28 / 6 of 6",
      "811 / 4 of 4",
      "70.94 / 6 of 6",
      "137.07 / 6 of 6",
    ],
  ],
  [
    "google-docs",
    [
      "2,043.5 / 2 of 7",
      "2,419.5 / 2 of 5",
      "696.5 / 4 of 4",
      "708.81 / 7 of 13",
      "277.73 / 7 of 13",
      "102.49 / 7 of 13",
    ],
  ],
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
    // oracle-change: Only matched tasks get a comparison chart. Separate timings have one median per task.
    expect(view.getByRole("heading").textContent).toBe(
      slug === "google-docs"
        ? "Document navigation speed"
        : slug === "google-sheets"
          ? "Spreadsheet navigation speed"
          : "Performance comparison",
    );
    // oracle-change: Both navigation tasks share a scale. File exports and formula tests keep their own timing boundaries.
    const paired = ["excel", "word", "powerpoint"].includes(slug);
    const matched = matchedTasks(data.grid.apps, data.trial);
    // oracle-change: All three Office pages now have a second chart for web navigation.
    expect(view.queryAllByRole("figure")).toHaveLength(paired ? 2 : 1);
    expect(view.container.querySelectorAll("[style*=width]")).toHaveLength(
      slug === "powerpoint" || slug === "excel" ? 8 : slug === "word" ? 6 : 4,
    );
    for (const value of view.getAllByRole("definition")) {
      expect(value.closest("details")).toBeNull();
    }
    expect(data.trial.local?.runs.map((run) => run.ms.length)).toEqual(
      paired ? [5, 5] : undefined,
    );
    expect(view.container.textContent).toMatch(
      paired
        ? /Additional web tests/
        : /These additional tasks lack matching runs across all apps/,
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

it("labels a scoped run once without listing it as missing", () => {
  const trial = storeFieldwork("en-US", "tinypng")?.trial;
  assert.isDefined(trial);
  const view = render(
    <WorkflowTrial names={["TinyPNG", "Squoosh"]} trial={trial} />,
  );
  expect(view.getByText(/No comparable timing for TinyPNG\./)).toBeTruthy();
  expect(
    view
      .getAllByRole("term")
      .some((el) => el.textContent.includes("Squoosh with Limit size")),
  ).toBe(true);
  expect(view.queryByRole("figure")).toBeNull();
});

it("compares timeline edits and keeps FilmCraft’s export results separate", () => {
  const trial = storeFieldwork("en-US", "capcut")?.trial;
  assert.isDefined(trial);
  const view = render(
    <WorkflowTrial names={["CapCut", "FilmCraft"]} trial={trial} />,
  );
  // oracle-change: Both editors now have matched undo and redo observations. Only FilmCraft has an export.
  expect(view.queryByText(/No comparable timing for CapCut/)).toBeNull();
  expect(view.getByRole("definition").textContent).toBe(
    "2,725.49 ms median3 runs",
  );
  const chart = within(view.getByRole("figure"));
  expect(chart.getByText("Undo deleting a title")).toBeTruthy();
  expect(chart.getByText("Redo deleting a title")).toBeTruthy();
  expect(chart.queryByText(/Export a captioned MOV/)).toBeNull();
  expect(
    view
      .getByText(/2,725.49 ms · 2,719.87 ms · 4,249.72 ms/)
      .closest("details"),
  ).toBeTruthy();
  expect(chart.getByText(/lower is faster/i)).toBeTruthy();
  // oracle-change: Each of the two timeline rows has both brand icons and no preview image.
  expect(
    Array.from(view.container.querySelectorAll("img"), (icon) =>
      icon.getAttribute("src"),
    ),
  ).toEqual([
    "/store-preview/brands/capcut.png",
    "/store-preview/icons/filmcraft.png",
    "/store-preview/brands/capcut.png",
    "/store-preview/icons/filmcraft.png",
  ]);
  const details = view.getByText("Methodology").closest("details");
  expect(details?.open).toBe(false);
  expect(details?.textContent).toContain(trial.method);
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

it("leaves untimed checks in methodology without implying a speed result", () => {
  const trial = storeFieldwork("en-US", "finder")?.trial;
  assert.isDefined(trial);
  const view = render(
    <WorkflowTrial names={["Finder", "RustyFiles"]} trial={trial} />,
  );
  expect(view.getByText(/No reliable timings/)).toBeTruthy();
  expect(view.queryByRole("figure")).toBeNull();
  expect(
    view.getByText("Methodology").closest("details")?.textContent,
  ).toContain(trial.summary.replaceAll("**", ""));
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
});

it("matches the recreated Team Bulletin navigation without counting the local reload", () => {
  const data = storeFieldwork("en-US", "pitch");
  assert.isDefined(data?.trial);
  assert.isDefined(data.grid);
  expect(matchedTasks(data.grid.apps, data.trial)).toEqual([
    {
      task: "Advance to slide 2 in Team Bulletin",
      values: [11, expect.closeTo(48.52, 4)],
    },
    {
      task: "Return to slide 1 in Team Bulletin",
      values: [11.75, expect.closeTo(43.68, 4)],
    },
  ]);
});

it.each([
  [
    "loom",
    [
      [230.08, 221.425],
      [183.055, 210.765],
    ],
  ],
  [
    "amplitude",
    [
      [106.9, 45.9],
      [66, 49.45],
    ],
  ],
  [
    "word",
    [
      [274.062, 99.254],
      [274.855, 100.498],
    ],
  ],
  [
    "powerpoint",
    [
      [41.364, 76.8365, 38.6475],
      [52.082, 88.057, 40.8745],
    ],
  ],
  [
    "manus",
    [
      [29.65, 30.2],
      [24.3, 24.5],
    ],
  ],
  [
    "google-sheets",
    [
      [30.15, 31.05],
      [29.85, 28.75],
    ],
  ],
  [
    "google-docs",
    [
      [229.745, 173.78],
      [39.615, 322.965],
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

it.each([
  [
    "lightroom",
    [10, 10],
    6,
    [
      [34.235, 284.01],
      [35.405, 267.79],
    ],
  ],
  [
    "acrobat",
    [47, 28],
    [6, 5],
    [
      [32.4405, 60.4825],
      [33.333, 65.114],
    ],
  ],
  [
    "google-calendar",
    [11, 9],
    6,
    [
      [108.2405, 180.6005],
      [1129.717, 191.1845],
    ],
  ],
  [
    "onenote",
    [12, 12],
    6,
    [
      [24.8165, 358.269],
      [52.389, 121.948],
    ],
  ],
  [
    "capcut",
    [7, 7],
    6,
    [
      [96.8175, 46.181],
      [43.4745, 47.6345],
    ],
  ],
  [
    "google-photos",
    [8, 8],
    6,
    [
      [50.65, 28.35],
      [50, 30.45],
    ],
  ],
  [
    "excel",
    [19, 10],
    4,
    [
      [11.846041, 198.50925, 39.402229],
      [17.46, 256.852897, 33.777542],
    ],
  ],
  [
    "lucidchart",
    [12, 12],
    5,
    [
      [334.96, 221.33, 239.74, 223.75],
      [589.69, 65.36, 317.33, 48.17],
    ],
  ],
] as const)(
  "keeps only complete rounds for %s interactions",
  (slug, attempts, kept, expected) => {
    const data = storeFieldwork("en-US", slug);
    assert.isDefined(data?.grid);
    assert.isDefined(data.trial);
    const rows = matchedTasks(data.grid.apps, data.trial);
    expect(rows.map((row) => row.values)).toEqual(
      expected.map((values) => values.map((value) => expect.closeTo(value, 4))),
    );
    const { runs } = data.trial;
    for (const app of data.grid.apps) {
      const run = runs.find((item) => item.app === app);
      assert.isDefined(run);
      rows.forEach((row, index) => {
        const measurement = run.tasks.find((item) => item.task === row.task);
        assert.isDefined(measurement);
        const count = typeof kept === "number" ? kept : kept[index];
        assert.isDefined(count);
        expect(measurement.ms).toHaveLength(count);
        expect(measurement.attempts).toBe(attempts[index]);
      });
    }
  },
);

it("shows the two reading trials without scoring the missing Notion viewer", () => {
  const data = storeFieldwork("en-US", "notion");
  assert.isDefined(data?.grid);
  assert.isDefined(data.trial);
  expect(matchedTasks(data.grid.apps, data.trial)).toEqual([]);
  const view = render(
    <WorkflowTrial trial={data.trial} names={data.grid.apps} />,
  );
  expect(view.getByText(/No comparable timing for Notion\./)).toBeTruthy();
  expect(view.queryByRole("figure")).toBeNull();
  expect(view.getAllByText("6 of 9 attempts verified")).toHaveLength(4);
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
