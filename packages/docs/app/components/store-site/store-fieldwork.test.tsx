// @vitest-environment jsdom
import { render, cleanup } from "@testing-library/react";
import { assert, it, expect } from "vitest";

import { storeFieldwork } from "../../lib/store-fieldwork.server";
import { alternatives } from "./store-alternatives-data";
import { matchedTasks } from "./store-fieldwork";
import { GroupQuickReview } from "./store-quick-review";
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
  expect(
    v
      .getByText("RustyFiles")
      .closest("article")
      ?.querySelector('a[href="#reports"]')?.textContent,
  ).toBe("Sentiment—");
  cleanup();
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
