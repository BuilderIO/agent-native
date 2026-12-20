// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import projects from "../../../scripts/store-evidence/activity/repos.json";
import {
  activityGrade,
  development,
  months,
  through,
} from "./store-development";
import { Development } from "./store-development-chart";

afterEach(cleanup);

function requiredProject(name: string) {
  const item = development(name);
  if (!item) throw new Error("No activity for " + name);
  return item;
}

it("counts recent weeks, with no extra credit for volume", () => {
  const week = (active: number, stale = 0) =>
    Array.from({ length: 12 }, (_, i) =>
      i >= 12 - active - stale && i < 12 - stale ? "commit" : null,
    );
  expect(activityGrade(week(10), false)).toBe("A");
  expect(activityGrade(week(10, 2), false)).toBe("B");
  expect(activityGrade(week(6, 3), false)).toBe("B");
  expect(activityGrade(week(6, 4), false)).toBe("C");
  expect(activityGrade(week(1), false)).toBe("C");
  expect(activityGrade(week(0), false)).toBe("D");
  expect(activityGrade(week(12), true)).toBe("D");
  expect(development("Photoshop")).toBeUndefined();
});

it("keeps all upstream weeks inside their observation windows", () => {
  expect(months).toHaveLength(6);
  for (const { name } of projects) {
    const project = requiredProject(name);
    expect(project.weeks).toHaveLength(12);
    const outsideWindow = project.weeks.filter(
      (week, i) =>
        week !== null &&
        Math.floor((Date.parse(through) - Date.parse(week)) / 604800000) !==
          11 - i,
    );
    expect(outsideWindow).toEqual([]);
    expect(project.counts).toHaveLength(6);
    for (const row of project.counts) {
      expect(row).toHaveLength(5);
      expect(row.every((v) => Number.isSafeInteger(v) && v >= 0)).toBe(true);
    }
  }
});

it("switches both app charts, keeping disabled issue trackers distinct from zero activity", () => {
  const view = render(
    <Development names={["PhotoCraft", "Photoshop", "Brave"]} />,
  );
  const values = (name: string) =>
    Array.from(
      view
        .getByRole("list", { name })
        .querySelectorAll("[role=listitem] > span"),
      (bar) => bar.textContent,
    );
  expect(values("Brave · Commits")).toHaveLength(6);
  for (const [metric, label] of [
    "Issues opened",
    "Issues closed",
    "Pull requests opened",
    "Pull requests merged",
    "Commits",
  ].entries()) {
    fireEvent.change(view.getByRole("combobox"), {
      target: { value: String(metric) },
    });
    const expected = requiredProject("PhotoCraft").counts.map((row) => {
      const value = row.at(metric);
      if (value === undefined) throw new Error("Missing count for " + label);
      return value.toLocaleString("en-US");
    });
    expect(values("PhotoCraft · " + label)).toEqual(expected);
    expect(view.queryAllByText(/issues turned off/)).toHaveLength(
      metric < 2 ? 1 : 0,
    );
  }
});
