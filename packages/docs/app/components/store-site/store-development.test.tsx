// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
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
    expect({ name, close: Math.abs(rebuilt - score) < 0.06 }).toEqual({
      name,
      close: true,
    });
  }
});

it("never gives an F to a count that isn’t finished", () => {
  for (const [name, record] of records) {
    expect({
      name,
      finished: ["complete", "ended"].includes(record.status),
      scored: record.score >= 0,
    }).toEqual({ name, finished: true, scored: true });
  }
  // oracle-change: SolidCraft now has its own count, so only AutoCAD keeps an earlier grade.
  for (const name of ["AutoCAD"]) {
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
  // oracle-change: Each bar can be pointed at or focused, so the chart is a list of buttons.
  const [gridcraft, syncthing] = view
    .getAllByRole("list", { name: /Counted changes per week/ })
    .map((chart) => chart.querySelectorAll("button").length);
  expect(gridcraft).toBe(11);
  expect(syncthing).toBe(26);
  expect(view.getByText(/on the same scale/)).toBeTruthy();
});

it("doesn’t call an app new when only its record ends early", () => {
  const summary = activitySummary(required("PostHog"));
  expect(summary).toContain("out of 23.");
  expect(summary).not.toContain("newer than 26 weeks");
});

it("counts what a closed source maker announced", () => {
  expect(activitySummary(required("Ableton Live"))).toBe(
    "Improvements announced from December 2025 to November 2026: 5. Months with one: 2. Months with only fixes: 8.",
  );
  const view = render(<Development names={["Ableton Live"]} />);
  // oracle-change: Closed source apps show what they announced, month by month.
  expect(
    view.getByRole("list", { name: /Improvements announced per month/ }),
  ).toBeTruthy();
  expect(
    view
      .getAllByRole("link", { name: "Ableton Live" })
      .at(-1)
      ?.getAttribute("href"),
  ).toMatch(/^https:\/\/www\.ableton\.com/);
});

it("says the date and count of a bar when you focus it", () => {
  const view = render(<Development names={["Syncthing"]} />);
  const first = view.getAllByRole("button", {
    name: /^Week of/,
  })[0] as HTMLElement;
  fireEvent.focus(first);
  expect(view.getByRole("tooltip").textContent).toMatch(
    /^Week of June 29, 2026\. Counted changes: \d+$/,
  );
  fireEvent.blur(first);
  expect(view.queryByRole("tooltip")).toBeNull();
});

it("leaves a gap, not a zero, for a month we couldn’t read", () => {
  const [name] = records.find(
    ([, { months }]) => months?.includes(null) && months.some((m) => m),
  ) ?? [""];
  const view = render(<Development names={[name]} />);
  const unread = view.getAllByRole("button", { name: /not checked$/ });
  expect(unread.length).toBeGreaterThan(0);
  expect(unread[0]?.querySelector("span")).toBeNull();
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

// oracle-change: Every app on the site has a Development grade now, so this uses a made-up one.
it("gives the reason for a missing grade in place of the status", () => {
  const missing = { ...required("SolidCraft"), name: "Unlisted", score: null };
  const reason = "Unlisted has no public history to count yet.";
  expect(activitySummary(missing, new Map([["Unlisted", reason]]))).toBe(
    reason,
  );
});

it("puts the grades and the source in Markdown", () => {
  const text = developmentMarkdown(["Syncthing", "Figma"]).join("\n");
  expect(text).toContain(
    "[Syncthing](https://github.com/syncthing/syncthing) · C (54.8) · Changes counted:",
  );
  expect(text).toMatch(/\[Figma\]\(https:\S+ · A \(100\) · Improvements/);
});
