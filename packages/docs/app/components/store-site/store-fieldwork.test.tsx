// @vitest-environment jsdom
import { render, cleanup, within } from "@testing-library/react";
import { afterEach, assert, it, expect } from "vitest";

import { storeFieldwork } from "../../lib/store-fieldwork.server";
import { alternatives } from "./store-alternatives-data";
import { matchedTasks, WorkflowTrial } from "./store-fieldwork";
import { GroupQuickReview } from "./store-quick-review";
afterEach(cleanup);
it("withholds scores for issue-only samples", () => {
  const guide = alternatives.find((x) => x.slug === "finder");
  assert.isDefined(guide);
  const f = storeFieldwork("en-US", guide.slug);
  assert.isDefined(f);
  assert.isDefined(f.grid);
  const v = render(
    <GroupQuickReview guide={guide} group={f.grid} fieldwork={f} />,
  );
  expect(v.getByText(/Issue reports only/)).toBeTruthy();
  // oracle-change: Insufficient evidence shows a sample count and reason instead of a dash.
  const reports = v.getByRole("link", {
    name: /28 reports.*Issue reports only/,
  });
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
  expect(
    a
      .getByRole("link", {
        name: /Full support.*1\/3.*1 partial.*1 unverified/i,
      })
      .getAttribute("href"),
  ).toBe("#matrix");
  expect(
    b.getByRole("link", { name: /1 with mod.*1 unavailable/i }),
  ).toBeTruthy();
  expect(view.getByText("Open a drawing")).toBeTruthy();
  expect(
    a
      .getByRole("link", { name: /300 ms.*lower is faster/i })
      .getAttribute("href"),
  ).toBe("#performance");
  expect(a.getByRole("link", { name: /85\/100.*20 reports/ })).toBeTruthy();
  expect(
    b.getByRole("link", { name: /20 reports.*Mostly issue reports/ }),
  ).toBeTruthy();
  expect(c.getByText("No reports collected")).toBeTruthy();
});

it("requires the same repeated task for every product in a speed comparison", () => {
  const trial = storeFieldwork("en-US", "tldraw")?.trial;
  assert.isDefined(trial);
  expect(
    matchedTasks(["Excalidraw", "tldraw"], trial).map((row) => row.values),
  ).toEqual([[803, 843]]);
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
  ["word", ["3,235 / 4 of 6", "696.5 / 4 of 4"]],
  [
    "excel",
    ["1,928 / 4 of 7", "4,145 / 4 of 6", "795 / 4 of 4", "780 / 4 of 4"],
  ],
  [
    "powerpoint",
    ["3,488 / 4 of 5", "20,538.5 / 4 of 9", "847 / 4 of 4", "811 / 4 of 4"],
  ],
  ["google-docs", ["2,043.5 / 2 of 7", "2,419.5 / 2 of 5", "696.5 / 4 of 4"]],
  ["google-sheets", ["2,663 / 4 of 4", "780 / 4 of 4"]],
] as const)(
  "shows each %s task separately with verified attempts",
  (slug, expected) => {
    const data = storeFieldwork("en-US", slug);
    assert.isDefined(data?.trial);
    assert.isDefined(data.grid);
    const view = render(
      <WorkflowTrial trial={data.trial} names={data.grid.apps} />,
    );
    expect(view.getByRole("heading").textContent).toBe("What we tried");
    expect(view.getByText(/can’t tell you which app is faster/)).toBeTruthy();
    expect(view.getAllByRole("term").map((el) => el.textContent)).toEqual(
      data.trial.runs.flatMap(({ app, tasks }) =>
        tasks.map(({ task }) => app + task),
      ),
    );
    expect(view.getAllByRole("definition").map((el) => el.textContent)).toEqual(
      expected.map(
        (pair) => pair.replace(" / ", " ms median") + " attempts verified",
      ),
    );
  },
);
