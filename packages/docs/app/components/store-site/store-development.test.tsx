// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import scores from "../../../scripts/store-evidence/activity/scores.json";
import {
  activitySummary,
  development,
  developmentMarkdown,
  type ActivityRecord,
} from "./store-development";
import { Development } from "./store-development-chart";
import { letterGrade } from "./store-grade";

afterEach(cleanup);

function required(name: string) {
  const item = development(name);
  if (!item) throw new Error("No development record for " + name);
  return item;
}

const records = Object.entries(scores as Record<string, ActivityRecord>);
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

// oracle-change: Development grades now come from the amount and steadiness of real work, not release months.
it("can rebuild every open source score from its weekly points", () => {
  for (const [name, { kind, weekPoints = [], weeks, score }] of records) {
    if (kind !== "open") continue;
    expect(weeks).toHaveLength(weekPoints.length);
    const n = weekPoints.length;
    const average = sum(weekPoints.map((p) => Math.min(20, p))) / n;
    const steady = sum(
      weekPoints.map((p) => (p >= 1 ? 1 : p === 0.5 ? 0.5 : 0)),
    );
    const rebuilt =
      60 * Math.min(1, Math.log1p(average) / Math.log(7)) + (40 * steady) / n;
    expect(Math.abs(rebuilt - score), name).toBeLessThan(0.06);
  }
});

it("never gives an F to a count that isn’t finished", () => {
  for (const [name, record] of records) {
    expect(["complete", "ended"], name).toContain(record.status);
    expect(record.score, name).toBeGreaterThanOrEqual(0);
  }
  // AutoCAD and PhotoCraft are still being counted.
  for (const name of ["AutoCAD", "PhotoCraft"]) {
    expect(letterGrade(required(name).score ?? 0)).toBe("A");
    expect(activitySummary(required(name))).toContain("earlier grade");
  }
});

it("grades originals and alternatives by the same rule, under either name", () => {
  expect(required("Adobe Photoshop")).toEqual(required("Photoshop"));
  expect(required("Syncthing").score).toBe(54.8);
  expect(required("Shotcut").score).toBe(89.8);
});

it("shows pull requests only when they cover this app alone", () => {
  expect(activitySummary(required("Syncthing"))).toMatch(
    /^Changes counted: [\d,]+\. Weeks with at least one: \d+ out of 26\. Pull requests merged in the same weeks: [\d,]+\. Opened: [\d,]+\.$/,
  );
  expect(activitySummary(required("LibreOffice Calc"))).not.toContain(
    "Pull requests",
  );
});

it("says a newer app is counted from its start and draws a bar for each week", () => {
  expect(activitySummary(required("GridCraft"))).toContain(
    "This app is newer than 26 weeks",
  );
  const view = render(<Development names={["GridCraft", "Syncthing"]} />);
  const [gridcraft, syncthing] = view
    .getAllByRole("img")
    .map((chart) => chart.querySelectorAll("rect").length);
  expect(gridcraft).toBe(11);
  expect(syncthing).toBe(26);
  expect(view.getByText(/on the same scale/)).toBeTruthy();
});

it("counts what a closed source maker announced", () => {
  expect(activitySummary(required("Ableton Live"))).toBe(
    "Improvements announced from December 2025 to November 2026: 5. Months with one: 2. Months with only fixes: 8.",
  );
  const view = render(<Development names={["Ableton Live"]} />);
  expect(view.queryByRole("img")).toBeNull();
  expect(
    view.getByRole("link", { name: "Ableton Live" }).getAttribute("href"),
  ).toMatch(/^https:\/\/www\.ableton\.com/);
});

it("gives an app that shut down an F", () => {
  const view = render(<Development names={["Arc"]} />);
  expect(view.container.textContent).toContain(
    "It shut down on December 22, 2026.",
  );
  expect(developmentMarkdown(["Arc"]).join("\n")).toContain("F (0)");
});

it("renders nothing for an app with no record", () => {
  expect(render(<Development names={["Unknown"]} />).container.innerHTML).toBe(
    "",
  );
});

it("gives the reason for a missing grade in place of the status, on the page and in Markdown", () => {
  const name = "Yogurt";
  const reason = "Yogurt has no public history to count yet.";
  const reasons = new Map([[name, reason]]);
  expect(development(name)?.score).toBeNull();
  const view = render(<Development names={[name]} reasons={reasons} />);
  const line = view.getByText(new RegExp(reason));
  expect(line.closest("details")).toBeNull();
  expect(developmentMarkdown([name], reasons).join("\n")).toContain(reason);
});

it("puts the grades and the source in Markdown", () => {
  const text = developmentMarkdown(["Syncthing", "Figma"]).join("\n");
  expect(text).toContain(
    "[Syncthing](https://github.com/syncthing/syncthing) · C (54.8) · Changes counted:",
  );
  expect(text).toMatch(/\[Figma\]\(https:\S+ · A \(100\) · Improvements/);
});
