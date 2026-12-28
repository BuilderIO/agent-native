// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, onTestFinished } from "vitest";

import scores from "../../../scripts/store-evidence/activity/scores.json";
import {
  activitySummary,
  development,
  developmentMarkdown,
  takeaway,
  takeawayText,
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
  // oracle-change: Each chart has its own scale and names its tallest bar.
  expect(view.getAllByText(/^Tallest bar: [\d,]+ a week$/)).toHaveLength(2);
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

const tooltip = (view: ReturnType<typeof render>) =>
  // Date ranges have thin spaces in them.
  view
    .queryByRole("tooltip", { hidden: true })
    ?.textContent.replace(/\s/g, " ");

it("shows the date and count of a bar on focus, and arrows go to the next", () => {
  const view = render(<Development names={["Syncthing"]} />);
  const [first, second] = view.getAllByRole("button", {
    name: /^Week of/,
  }) as [HTMLElement, HTMLElement];
  expect(first.getAttribute("aria-label")).toMatch(
    /^Week of June 29, 2026\. Counted changes: \d+$/,
  );
  fireEvent.focus(first);
  // oracle-change: The tooltip has the week as its title and the count beside its label.
  expect(tooltip(view)).toMatch(/^Jun 29 – Jul 5, 2026Counted changes\d+$/);
  fireEvent.keyDown(first, { key: "ArrowRight" });
  expect(document.activeElement).toBe(second);
  expect(tooltip(view)).toMatch(/^Jul 6 – 12, 2026/);
  // Tab reaches the chart once.
  expect([first.tabIndex, second.tabIndex]).toEqual([-1, 0]);
  fireEvent.blur(second);
  expect(tooltip(view)).toBeUndefined();
});

it("follows the mouse, and stays after a tap", () => {
  const view = render(<Development names={["Syncthing"]} />);
  const [first, second] = view.getAllByRole("button", {
    name: /^Week of/,
  }) as [HTMLElement, HTMLElement];
  const left = () => view.queryByRole("tooltip", { hidden: true })?.style.left;
  Object.defineProperty(document.documentElement, "clientWidth", {
    configurable: true,
    value: 1000,
  });
  onTestFinished(() => {
    Reflect.deleteProperty(document.documentElement, "clientWidth");
  });
  const mouse = { pointerType: "mouse", clientY: 200 };
  fireEvent.pointerMove(first, { ...mouse, clientX: 100 });
  expect(left()).toBe("114px");
  fireEvent.pointerMove(first, { ...mouse, clientX: 130 });
  expect(left()).toBe("144px");
  // Past the edge it goes to the other side of the mouse.
  fireEvent.pointerMove(first, { ...mouse, clientX: 990 });
  expect(left()).toBe("976px");
  fireEvent.pointerLeave(first, mouse);
  expect(tooltip(view)).toBeUndefined();
  fireEvent.pointerDown(second, { pointerType: "touch", clientX: 50 });
  fireEvent.pointerLeave(second, { pointerType: "touch" });
  expect(tooltip(view)).toMatch(/^Jul 6/);
  fireEvent.pointerDown(document.body);
  expect(tooltip(view)).toBeUndefined();
});

it("draws unread months, zeros and counts differently", () => {
  const view = render(<Development names={["Premiere Pro"]} />);
  const months = view.getAllByRole("button");
  const kinds = months.map((month) =>
    month.querySelector("[data-unread]")
      ? null
      : month.querySelector("[data-zero]")
        ? 0
        : Number(month.getAttribute("aria-label")?.match(/\d+$/)?.[0]),
  );
  // oracle-change: An unread month is hatched and explained under the chart, not left empty.
  expect(kinds).toEqual(required("Premiere Pro").changes?.values);
  expect(view.getByText("Months we couldn’t read")).toBeTruthy();
  expect(months[0]?.getAttribute("aria-label")).toBe(
    "December 2025: we couldn’t read this month",
  );
  expect(view.getByText(/^Improvements came in at least/).textContent).toBe(
    "Improvements came in at least 5 of 12 months, usually 3 or more in each.",
  );
});

// Every app’s takeaway, beside the counts it comes from.
const takeaways = records.flatMap(([name]) => {
  const item = required(name);
  const said = takeaway(item);
  if (!item.changes || !said) return [];
  const { values } = item.changes;
  return {
    name,
    ...said.values,
    values,
    active: values.filter((value) => value !== null && value > 0).map(Number),
    sentence: takeawayText[said.key],
    unsure: values.includes(null) || item.record?.atLeast === true,
  };
});
const names = (items: typeof takeaways) => items.map(({ name }) => name);

it("never says more than the counts do", () => {
  expect(takeaways.length).toBeGreaterThan(100);
  const wrong = {
    counts: takeaways.filter(
      ({ busy, total, active, values }) =>
        busy !== active.length || total !== values.length,
    ),
    every: takeaways.filter(
      ({ sentence, busy, total }) =>
        /every month|in all/.test(sentence) && busy !== total,
    ),
    atLeast: takeaways.filter(
      ({ sentence, unsure }) =>
        unsure && !/at least|every month|Only fixes/.test(sentence),
    ),
    orMore: takeaways.filter(
      ({ sentence, unsure }) =>
        unsure &&
        sentence.includes("{{usual}}") &&
        !sentence.includes("{{usual}} or more"),
    ),
    usual: takeaways.filter(
      ({ sentence, usual, active }) =>
        sentence.includes("{{usual}}") &&
        (active.length < 3 ||
          active.filter((value) => value >= usual - 0.5).length * 2 <
            active.length),
    ),
  };
  expect(
    Object.fromEntries(
      Object.entries(wrong).map(([rule, items]) => [rule, names(items)]),
    ),
  ).toEqual({ counts: [], every: [], atLeast: [], orMore: [], usual: [] });
});

it("puts dates, totals and the method in the foldout, and the takeaway under its chart", () => {
  const view = render(<Development names={["FilmCraft", "Premiere Pro"]} />);
  const details = view.container.querySelector("details");
  expect(details?.open).toBe(false);
  expect(details?.textContent).toContain("Pull requests merged");
  details?.remove();
  const cards = [...view.container.querySelectorAll("section > ul > li")];
  expect(cards.map((card) => card.textContent.match(/20\d\d/))).toEqual([
    null,
    null,
  ]);
  expect(cards[0]?.textContent).toContain("Changes landed in");
  expect(cards[1]?.textContent).toContain("Improvements came in");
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
