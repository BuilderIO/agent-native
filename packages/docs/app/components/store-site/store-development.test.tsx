// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import projects from "../../../scripts/store-evidence/activity/repos.json";
import {
  development,
  developmentMarkdown,
  months,
  newSince,
  releaseScore,
  releaseSummary,
} from "./store-development";
import { Development } from "./store-development-chart";

afterEach(cleanup);

function required(name: string) {
  const item = development(name);
  if (!item) throw new Error("No development record for " + name);
  return item;
}

// oracle-change: Development grades now count months with a public release instead of weeks with commits.
it("scores the known months that had a release", () => {
  expect(releaseScore({ counted: 12, released: 9 })).toBe(75);
  expect(releaseScore({ counted: 1, released: 1 })).toBe(100);
  expect(releaseScore({ counted: 0, released: 0 })).toBeNull();
  expect(releaseScore({ counted: 12, released: 10, unknown: 2 })).toBe(100);
  expect(releaseScore({ counted: 12, released: 9, unknown: 3 })).toBeNull();
});

it("grades originals and alternatives by the same rule, under either name", () => {
  expect(required("Adobe Photoshop")).toEqual(required("Photoshop"));
  // oracle-change: Adobe dates its December 2025 and March 2026 releases, so only September has none and Photoshop has a grade.
  expect(required("Photoshop").score).toBeCloseTo(91.7, 1);
  expect(required("Adobe Acrobat").score).toBeNull();
  expect(required("Adobe InDesign").score).toBeCloseTo(83.3, 1);
  expect(required("Adobe Illustrator").score).toBe(75);
  expect(required("SVG-Edit").score).toBe(25);
  expect(releaseSummary(required("Excalidraw"))).toContain("not yet graded");
  // One rule for every product: name the months that count.
  expect(releaseSummary(required("GridCraft"))).toBe(
    "a public release in November 2026, its only full month so far",
  );
  expect(releaseSummary(required("OpenPencil"))).toBe(
    "public releases in 7 of its 9 full months, March to November 2026",
  );
  expect(releaseSummary(required("GenOffice Sheets"))).toBe(
    "a public release in all 3 of its full months, September to November 2026",
  );
  expect(releaseSummary(required("Compositor"))).toBe(
    "a public release in both of its full months, October to November 2026",
  );
  expect(releaseSummary(required("LibreOffice Calc"))).toBe(
    "public releases in 11 of the last 12 months",
  );
  expect(releaseSummary(required("Photoshop"))).toBe(
    "public releases in 11 of the last 12 months. Adobe calls 27.11 its September release, but it came out on October 5.",
  );
  expect(releaseSummary(required("Notion"))).toBe(
    "a public release in all 11 months we could check, out of the last 12",
  );
});

it("marks only products with less than a year of releases as new", () => {
  expect(newSince(required("GridCraft"))).toBe(
    "New: first released October 2026",
  );
  expect(newSince(required("Univer Sheets"))).toBeUndefined();
  expect(newSince(required("Adobe Illustrator"))).toBeUndefined();
});

it("has six months of activity for every listed repository", () => {
  expect(months).toHaveLength(6);
  for (const { name } of projects)
    for (const count of required(name).changes?.commits ?? [])
      expect(Number.isSafeInteger(count) && count >= 0).toBe(true);
});

it("starts each chart in the month the project began and keeps later zeros", () => {
  const labels = (name: string) => required(name).changes?.labels;
  expect(labels("GridCraft")).toEqual(["Oct", "Nov"]);
  // Its repository dates from 2018, so a quiet month counts.
  expect(required("Lapce").changes?.commits).toEqual([0, 0, 0, 17, 0, 7]);
  // Its repository was made on the last day of July, before it had any code.
  expect(labels("GenOffice Sheets")?.[0]).toBe("Aug");
  const { changes } = required("MaterialCraft");
  expect(changes?.period).toBe("November 2026");
  const view = render(<Development names={["MaterialCraft"]} />);
  // oracle-change: One month is no line, so its number is written out instead.
  expect(view.queryByRole("img")).toBeNull();
  expect(view.getByText(/changes in November 2026/).textContent).toBe(
    changes?.commits[0]?.toLocaleString("en-US") + " changes in November 2026",
  );
  expect(view.queryByText(/per month|same scale/)).toBeNull();
  view.rerender(<Development names={["MaterialCraft", "GridCraft"]} />);
  expect(view.getAllByRole("img")).toHaveLength(1);
  expect(view.getByText("Monthly changes to public code.")).toBeTruthy();
  view.rerender(
    <Development names={["MaterialCraft", "GridCraft", "Univer Sheets"]} />,
  );
  expect(view.getByText(/All line charts use the same scale/)).toBeTruthy();
});

it("draws public projects on one scale and leaves out private code", () => {
  const names = ["Microsoft Excel", "GridCraft", "Univer Sheets"];
  const view = render(<Development names={names} />);
  const charts = view.getAllByRole("img");
  expect(charts.map((chart) => chart.getAttribute("aria-label"))).toEqual([
    expect.stringMatching(
      /^Changes to GridCraft’s .* October to November 2026: Oct [\d,]+, Nov [\d,]+$/,
    ),
    expect.stringMatching(/^Changes to Univer Sheets’s .*Nov \d+$/),
  ]);
  const top = (chart: HTMLElement) =>
    Math.min(
      ...(chart.querySelector("polyline")?.getAttribute("points") ?? "")
        .split(" ")
        .map((point) => Number(point.split(",")[1])),
    );
  const [gridcraft, univer] = charts.map(top);
  expect(gridcraft).toBe(2);
  expect(univer).toBeGreaterThan(40);
  expect(view.getByText(/all on the same scale/)).toBeTruthy();
  expect(
    view.getByRole("link", { name: "Microsoft Excel" }).closest("li")
      ?.textContent,
  ).toBe("Microsoft Excel: a public release in each of the last 12 months");
});

it("shows the evidence straight away when there is nothing to chart", () => {
  const view = render(<Development names={["Microsoft Excel"]} />);
  expect(view.queryByRole("img")).toBeNull();
  expect(view.getByRole("group").hasAttribute("open")).toBe(true);
  expect(render(<Development names={["Unknown"]} />).container.innerHTML).toBe(
    "",
  );
});

it("puts the grades and the charts in Markdown", () => {
  const text = developmentMarkdown(["Microsoft Excel", "GridCraft"]).join("\n");
  expect(text).toContain(
    "A (100) · a public release in each of the last 12 months",
  );
  expect(text).toContain("New: first released October 2026");
  expect(text).toMatch(
    /\[GridCraft\]\(https:\/\/github\.com\S+\): Oct [\d,]+, Nov/,
  );
});
