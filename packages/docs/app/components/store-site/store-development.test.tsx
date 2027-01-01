// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, onTestFinished } from "vitest";

import scores from "../../../scripts/store-evidence/activity/scores.json";
import {
  activitySummary,
  development,
  developmentMarkdown,
  similarScores,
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
  // oracle-change: Premiere Pro has too many unread months for a chart now, so this uses Lightroom.
  const view = render(<Development names={["Adobe Lightroom"]} />);
  const months = view.getAllByRole("button");
  const kinds = months.map((month) =>
    month.querySelector("[data-unread]")
      ? null
      : month.querySelector("[data-zero]")
        ? 0
        : Number(month.getAttribute("aria-label")?.match(/\d+$/)?.[0]),
  );
  // oracle-change: An unread month is hatched and explained under the chart, not left empty.
  expect(kinds).toEqual(required("Adobe Lightroom").changes?.values);
  expect(view.getByText("Months we couldn’t read")).toBeTruthy();
  expect(months[0]?.getAttribute("aria-label")).toBe(
    "December 2025: we couldn’t read this month",
  );
  expect(view.getByText(/^Improvements came in at least/).textContent).toBe(
    "Improvements came in at least 6 of 12 months, usually 2 or more in each.",
  );
});

const history = (months: (number | null)[]) => {
  const { changes, ...item } = required("Adobe Lightroom");
  if (!changes) throw new Error("No months for Adobe Lightroom");
  const sparse = months.filter((value) => value === null).length >= 6;
  return { ...item, changes: { ...changes, values: months, sparse } };
};

it("says what it found instead of a chart when half the months are unread", () => {
  const sparse = records.filter(([, { months, status }]) => {
    const unread = months?.filter((value) => value === null).length ?? 0;
    return status === "complete" && unread > 0 && unread * 2 >= 12;
  });
  for (const [name, { months = [] }] of sparse) {
    const view = render(<Development names={[name]} />);
    const read = months.filter((value) => value !== null);
    expect(view.queryByRole("list", { name: /per month/ })).toBeNull();
    expect(view.container.querySelector("section > ul p")?.textContent).toBe(
      `We found ${sum(read)} improvements in ${read.filter(Boolean).length} of 12 months. We couldn’t read ${12 - read.length} of the months, so there may be more.`,
    );
    const listed = [...view.container.querySelectorAll("details li li")];
    expect(
      listed.map(({ textContent }) =>
        textContent.endsWith(": we couldn’t read this month")
          ? null
          : Number(textContent.match(/Improvements: (\d+)$/)?.[1]),
      ),
    ).toEqual(months);
    view.unmount();
  }
  expect(
    records
      .filter(([name]) => required(name).changes?.sparse)
      .map(([name]) => name),
  ).toEqual(sparse.map(([name]) => name));
});

it("counts one improvement and none correctly when most months are unread", () => {
  const gaps = Array<null>(10).fill(null);
  expect(takeaway(history([...gaps, 1, 0]))?.key).toBe("monthLeast");
  expect(takeaway(history([...gaps, 0, 0]))?.key).toBe("monthUnread");
  expect(takeaway(history([...gaps, 2, 0]))).toEqual({
    key: "monthGaps",
    values: { busy: 1, total: 12, usual: 2, found: 2, unread: 10 },
  });
});

it("explains similar scores only when the counts are far apart", () => {
  const alike = (...names: string[]) => similarScores(names.map(required));
  expect(alike("FilmCraft", "Premiere Pro")).toBe(true);
  // Close counts, different scores, and one app alone.
  expect(alike("Photoshop", "Figma")).toBe(false);
  expect(alike("FilmCraft", "Syncthing")).toBe(false);
  expect(alike("FilmCraft")).toBe(false);
  // Neither has reached the most that the amount can earn.
  expect(alike("Meetily", "Loom")).toBe(false);
  const line = /^Very different counts can earn similar scores/;
  const view = render(<Development names={["FilmCraft", "Premiere Pro"]} />);
  expect(view.getByText(line).closest("details")).toBeNull();
  view.rerender(<Development names={["FilmCraft"]} />);
  expect(view.queryByText(line)).toBeNull();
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
        /every month|(?<!almost )every week/.test(sentence) && busy !== total,
    ),
    // oracle-change: The weekly sentence gives a share in words, so each word has to fit the count.
    share: takeaways.filter(({ sentence, busy, total }) => {
      const share = busy / total;
      return (
        (sentence.includes("almost every week") && share < 0.85) ||
        (sentence.includes("most weeks") && share < 0.6) ||
        (sentence.includes("half the weeks") && (share < 0.4 || share > 0.6)) ||
        (sentence.includes("now and then") && share >= 0.4)
      );
    }),
    atLeast: takeaways.filter(
      ({ sentence, unsure }) =>
        unsure && !/at least|every month|Only fixes|may be more/.test(sentence),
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
  ).toEqual({
    counts: [],
    every: [],
    share: [],
    atLeast: [],
    orMore: [],
    usual: [],
  });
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
  // oracle-change: The sentence says how often the code changes, and the chart has the counts.
  expect(cards[0]?.textContent).toMatch(/The code (changes|has changed)/);
  // oracle-change: Half of Premiere Pro’s months are unread, so it has a sentence and no chart.
  expect(cards[1]?.textContent).toContain("improvements in 5 of 12 months");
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
