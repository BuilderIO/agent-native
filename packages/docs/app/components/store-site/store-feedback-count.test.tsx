// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render as testingRender } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, assert, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { benchmarkRows, guideScores } from "../../lib/store-report.server";
import { alternatives } from "./store-alternatives-data";
import { UserFeedback } from "./store-community";
import {
  benchmarkFeedback,
  feedbackMarkdown,
  type Reports,
} from "./store-community-data";
import { PreviewGrades } from "./store-grade-preview";
import { GradeTable, originalGrades } from "./store-grade-table";
import {
  gradeCoverage,
  gradesMarkdown,
  gradeText,
  originalValues,
  rankApps,
  rankingFields,
  type OriginalScores,
} from "./store-scoring";

function render(ui: ReactNode) {
  return testingRender(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      {ui}
    </AgentNativeI18nProvider>,
  );
}

afterEach(cleanup);

type Counts = [positive: number, mixed: number, negative: number];
/** Synthetic sources for the threshold cases. */
const reports = (finalCheck: boolean, ...counts: Counts[]): Reports => ({
  name: "Example",
  sources: counts.map((item, i) => ({
    label: "Source " + i,
    counts: item,
    rechecked: true,
    finalCheck,
  })),
});
const scores = (item: Reports): OriginalScores => {
  const { score, gap, count } = benchmarkFeedback(item.sources);
  return {
    name: item.name,
    features: null,
    performance: null,
    development: null,
    compares: false,
    feedback: score,
    feedbackGap: gap,
    feedbackCount: count,
  };
};
const product = (item: Reports) =>
  originalGrades(item.name, item.name, "", scores(item), "reports");
const counted = (n: number) =>
  `We’ve counted ${n} people’s reports. A grade needs 40.`;

// oracle-change: The cell says only that there are too few reports. The details give the number, from the first report on.
it.each([
  {
    counts: [[1, 0, 0]],
    cell: "Too few reports",
    reason: "We’ve counted one person’s report. A grade needs 40.",
  },
  { counts: [[12, 2, 5]], cell: "Too few reports", reason: counted(19) },
  {
    counts: [[12, 2, 6]],
    cell: "Too few reports",
    reason: counted(20),
    column: true,
  },
  {
    counts: [[20, 9, 10]],
    cell: "Too few reports",
    reason: counted(39),
    column: true,
  },
  { counts: [[20, 10, 10]], cell: "C · 62.5/100", column: true },
  {
    // oracle-change: Sources that disagree no longer withhold the letter.
    counts: [
      [26, 8, 20],
      [20, 0, 0],
    ],
    cell: "C · 67.6/100",
    column: true,
  },
] satisfies {
  counts: Counts[];
  cell: string;
  reason?: string;
  column?: boolean;
}[])("shows $cell for $counts", ({ counts, cell, reason, column = false }) => {
  const item = reports(true, ...counts);
  const values = originalValues(scores(item));
  expect(gradeText(values.cells.at(3) ?? { value: null })).toBe(cell);
  expect(values.cells.at(3)?.reason?.sentence).toBe(reason);
  const { shown } = gradeCoverage([values]);
  expect(shown[4]).toBe(column);
  expect(gradesMarkdown(values, Array(6).fill(true))).toContain(
    "- User feedback · " + cell,
  );
});

it("shows the column, cell and reason on a page where no app has a letter", () => {
  const item = reports(true, [12, 2, 6]);
  const { container } = render(<GradeTable products={[product(item)]} />);
  expect(container.textContent).toContain("User feedback");
  // oracle-change: The count is under the table, and the cell says only that there’s no grade.
  expect(container.querySelector("details")?.textContent).toContain(
    "User feedback: " + counted(20),
  );
  expect(container.querySelector("table")?.textContent).not.toContain("20");
  // It isn’t a grade, so it has no letter and no color.
  const cell = [...container.querySelectorAll("td")].find((td) =>
    td.textContent.includes("Too few reports"),
  );
  expect(cell).toBeDefined();
  expect(cell?.querySelector("strong")).toBeNull();
  expect(cell?.innerHTML).not.toMatch(/emerald|amber|rose/);
  cleanup();
  const row = render(
    <PreviewGrades
      product={product(item)}
      products={[product(item)]}
      reports={item}
    />,
  );
  expect(row.container.textContent).toContain("Too few reports");
  expect(row.container.textContent).toContain(counted(20));
  cleanup();
  const card = render(
    <UserFeedback id="reports" name="Example" reports={item} />,
  );
  expect(card.container.textContent).toContain(counted(20));
  expect(feedbackMarkdown(item)).toContain(
    "Not yet graded · 20 reports · Sources: Source 0\n\n" + counted(20),
  );
});

it("keeps a count back until the reports pass the last check", () => {
  expect(benchmarkFeedback(reports(false, [12, 2, 6]).sources)).toEqual({
    total: 20,
    score: null,
    gap: "few",
  });
  // oracle-change: Only an app with too few reports can still wait for the check.
  expect(feedbackMarkdown(reports(false, [12, 2, 6]))).toContain(
    "Not yet graded · 20 reports",
  );
});

it("ignores a source with no reports when it looks for disagreement", () => {
  expect(
    benchmarkFeedback(reports(true, [40, 0, 0], [0, 0, 0]).sources),
    // oracle-change: The only contributing source is disclosed beside the grade.
  ).toEqual({
    total: 40,
    score: 100,
    singleSource: { label: "Source 0", total: 40 },
  });
});

it("leaves the overall grade alone", () => {
  const values = (item: Reports) =>
    originalValues({ ...scores(item), features: 90, development: 100 });
  const { overall, pending } = values(reports(true, [12, 2, 6]));
  expect(overall).toBe(values(reports(true, [12, 2, 5])).overall);
  expect(pending).toBeUndefined();
});

// oracle-change: Photoshop now has 110 checked reports from 12 sources.
it("grades Photoshop on every checked source", () => {
  const guide = alternatives.find(({ slug }) => slug === "photoshop");
  assert(guide);
  const { originalScores } = guideScores(guide);
  expect(originalScores.feedbackCount).toBeUndefined();
  const cell = originalValues(originalScores).cells.at(3);
  assert(cell);
  expect(gradeText(cell)).toBe("C · 51.8/100");
});

it("counts the reports of an app that has no feedback text of its own", () => {
  const row = benchmarkRows().find(({ app }) => app === "LibreCAD");
  assert(row);
  expect(row.feedback).toBeNull();
  expect(row.feedbackCount).toBeGreaterThan(0);
});

it("gives the ranking a column for a count", () => {
  const guide = alternatives.find(({ slug }) => slug === "arc");
  assert(guide);
  const { rows } = guideScores(guide);
  const { count } = benchmarkFeedback(reports(true, [12, 2, 6]).sources);
  expect(count).toBe(20);
  const ranked = rankApps(
    rows.map((row) => ({ ...row, feedback: null, feedbackCount: count })),
  );
  expect(ranked.ranked.length).toBeGreaterThan(0);
  expect(rankingFields(ranked)).toContain("User feedback");
  const without = rankApps(
    rows.map((row) => ({ ...row, feedback: null, feedbackCount: undefined })),
  );
  expect(rankingFields(without)).not.toContain("User feedback");
});
