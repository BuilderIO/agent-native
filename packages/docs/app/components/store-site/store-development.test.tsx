// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import projects from "../../../scripts/store-evidence/activity/repos.json";
import {
  activityGrade,
  activitySummary,
  development,
  months,
  through,
} from "./store-development";
import { Development } from "./store-development-chart";

afterEach(cleanup);

function requiredProject(name: string) {
  const item = development(name);
  if (item?.kind !== "repository")
    throw new Error("No repository activity for " + name);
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

it("grades only stable Mac announcements for Chrome and keeps repository filters separate", () => {
  const item = development("Google Chrome");
  if (item?.kind !== "releases") throw new Error("Missing Chrome releases");
  expect(item.grade).toBe("A");
  expect(item.active).toBe(12);
  expect(item.total).toBe(17);
  expect(item.weeks.map((dates) => dates.length)).toEqual([
    2, 1, 2, 1, 2, 1, 2, 1, 1, 1, 1, 2,
  ]);
  expect(activitySummary(item.name)).toContain(
    "Stable Mac release announcements in 12/12 weeks",
  );
  expect(item).not.toHaveProperty("counts");
  expect(item).not.toHaveProperty("repo");
  const view = render(<Development names={[item.name, "Brave"]} />);
  const weekly = () => view.getByRole("list", { name: /Stable Mac releases/ });
  expect(weekly().children).toHaveLength(12);
  expect(
    view
      .getByRole("link", { name: /Latest announcement Dec 17, 2026/ })
      .getAttribute("href"),
  ).toBe(item.latest.source_url);
  fireEvent.change(view.getByRole("combobox"), { target: { value: "3" } });
  expect(
    view.getByRole("list", { name: "Brave · Pull requests merged" }),
  ).toBeTruthy();
  expect(weekly().children).toHaveLength(12);
  view.rerender(<Development names={[item.name]} />);
  expect(view.queryByRole("combobox")).toBeNull();
  expect(view.queryByText(/Last commit/)).toBeNull();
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
  // Only Brave had commits in the first three months. PhotoCraft's
  // first commits should show the new total without a growth rate.
  expect(view.getAllByText(/%/).map((el) => el.textContent)).toEqual([
    "+20.3%",
  ]);
  expect(view.getByText("21,277")).toBeTruthy();
  fireEvent.change(view.getByRole("combobox"), { target: { value: "3" } });
  expect(view.getAllByText(/%/).map((el) => el.textContent)).toEqual(["-4%"]);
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
