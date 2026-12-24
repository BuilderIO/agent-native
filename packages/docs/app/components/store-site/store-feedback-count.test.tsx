// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, assert, expect, it } from "vitest";

import { guideScores } from "../../lib/store-report.server";
import { alternatives } from "./store-alternatives-data";
import { UserFeedback } from "./store-community";
import {
  benchmarkFeedback,
  countReasons,
  feedbackMarkdown,
  type Reports,
} from "./store-community-data";
import { PreviewGrades } from "./store-grade-preview";
import { GradeTable, originalGrades } from "./store-grade-table";
import {
  gradeCoverage,
  gradeNotesMarkdown,
  gradesMarkdown,
  gradeText,
  originalValues,
  rankApps,
  rankingFields,
  type OriginalScores,
} from "./store-scoring";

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
const split: Counts[] = [
  // oracle-change: Each side needs at least 20 reports for a split to withhold the letter.
  [26, 8, 20],
  [20, 0, 0],
];
const few = "A grade needs 40 reports.";

// oracle-change: Ungraded feedback keeps the count beside the reason label.
it.each([
  { counts: [[12, 2, 5]], cell: "Too few reports" },
  {
    counts: [[12, 2, 6]],
    cell: "Too few reports · 12 of 20 positive",
    reason: few,
  },
  {
    counts: [[20, 9, 10]],
    cell: "Too few reports · 20 of 39 positive",
    reason: few,
  },
  { counts: [[20, 10, 10]], cell: "C · 62.5/100" },
  {
    counts: split,
    // oracle-change: A checked disagreement shows the count alone and explains it below the table.
    cell: "46 of 74 positive",
    // oracle-change: Describe the leave-one-source-out check.
    reason:
      "The grade changes too much when we leave out one source, so we show only the count.",
  },
] satisfies { counts: Counts[]; cell: string; reason?: string }[])(
  "shows $cell for $counts",
  ({ counts, cell, reason }) => {
    const item = reports(true, ...counts);
    const values = originalValues(scores(item));
    expect(gradeText(values.cells.at(3) ?? { value: null })).toBe(cell);
    expect(values.cells.at(3)?.count?.reason).toBe(reason);
    const { shown } = gradeCoverage([values]);
    expect(shown[4]).toBe(cell !== "Too few reports");
    expect(gradesMarkdown(values, Array(6).fill(true))).toContain(
      "- User feedback · " + cell,
    );
  },
);

// oracle-change: Explain the split once below the table, including in Markdown.
it("explains a split between sources once", () => {
  const item = reports(true, ...split);
  const values = originalValues(scores(item));
  expect(values.cells.at(3)?.reason).toBeUndefined();
  expect(feedbackMarkdown(item)).not.toContain(countReasons.split);
  const page = render(
    <>
      <GradeTable products={[product(item)]} />
      <UserFeedback id="reports" name="Example" reports={item} />
    </>,
  );
  expect(page.container.textContent.split(countReasons.split)).toHaveLength(2);
  expect(gradeNotesMarkdown(gradeCoverage([values]))).toContain(
    "**User feedback:** The grade changes too much when we leave out one source, so we show only the count.",
  );
});

it("shows the column, cell and reason on a page where no app has a letter", () => {
  const item = reports(true, [12, 2, 6]);
  const { container } = render(<GradeTable products={[product(item)]} />);
  expect(container.textContent).toContain("User feedback");
  // oracle-change: The count is under the table, and the cell says only that there’s no grade.
  expect(container.querySelector("details")?.textContent).toContain(
    "User feedback: 12 of 20 positive.",
  );
  expect(container.querySelector("table")?.textContent).not.toContain("of 20");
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
  expect(row.container.textContent).toContain("12 of 20 positive");
  cleanup();
  const card = render(
    <UserFeedback id="reports" name="Example" reports={item} />,
  );
  expect(card.container.textContent).toContain("12 of 20 positive. " + few);
  expect(feedbackMarkdown(item)).toContain(
    "12 of 20 positive · 20 reports · Sources: Source 0\n\n" + few,
  );
});

it("keeps a count back until the reports pass the last check", () => {
  expect(benchmarkFeedback(reports(false, [12, 2, 6]).sources)).toEqual({
    total: 20,
    score: null,
    gap: "few",
  });
  expect(feedbackMarkdown(reports(false, ...split))).toContain(
    "Not yet graded · 74 reports",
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

it("shows Photoshop’s checked positive count without a letter", () => {
  const guide = alternatives.find(({ slug }) => slug === "photoshop");
  assert(guide);
  const { originalScores } = guideScores(guide);
  expect(originalScores.feedback).toBeNull();
  expect(originalScores.feedbackCount).toMatchObject({
    positive: 9,
    total: 29,
  });
  const cell = originalValues(originalScores).cells.at(3);
  assert(cell);
  expect(gradeText(cell)).toContain("9 of 29 positive");
});

it("gives the ranking a column for a count", () => {
  const guide = alternatives.find(({ slug }) => slug === "arc");
  assert(guide);
  const { rows } = guideScores(guide);
  const { count } = benchmarkFeedback(reports(true, [12, 2, 6]).sources);
  expect(count).toMatchObject({ positive: 12, total: 20 });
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
