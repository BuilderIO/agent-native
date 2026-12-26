// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render as testingRender } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, expect, it } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { benchmarkRows, guideScores } from "../../lib/store-report.server";
import { guideData } from "./guides/comparisons";
import { alternatives } from "./store-alternatives-data";
import { hasFeedbackQuotes, UserFeedback } from "./store-community";
import {
  benchmarkFeedback,
  feedbackFor,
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
// oracle-change: The page lead reworded this text.
const counted = (n: number) => `${n} firsthand reports. A grade needs 10.`;

// oracle-change: The cell says only that there are too few reports. The details give the number, from the first report on.
// oracle-change: Fewer than 10 reports no longer bring the column. The counts are in the details further down.
it.each([
  {
    counts: [[1, 0, 0]],
    cell: "Too few reports",
    reason: "One person’s report. A grade needs 10.",
  },
  { counts: [[4, 2, 2]], cell: "Too few reports", reason: counted(8) },
  {
    counts: [[4, 2, 3]],
    cell: "Too few reports",
    reason: counted(9),
  },
  {
    counts: [[5, 2, 3]],
    cell: "C · 60/100",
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

it("shows the counts and the reason on a page where no app has a letter", () => {
  const item = reports(true, [4, 2, 3]);
  const { container } = render(<GradeTable products={[product(item)]} />);
  // oracle-change: The count is under the table, and the cell says only that there’s no grade.
  expect(container.querySelector("details")?.textContent).toContain(
    "User feedback: " + counted(9),
  );
  // oracle-change: The grade table leaves User feedback out until an app has a letter.
  expect(container.querySelector("table")?.textContent).not.toMatch(
    /9|User feedback|Too few reports/,
  );
  cleanup();
  const row = render(
    <PreviewGrades
      product={product(item)}
      products={[product(item)]}
      reports={item}
    />,
  );
  // oracle-change: The app’s own row shows only the count. The table says there are too few reports.
  expect(row.container.textContent).toContain("9 reports");
  expect(row.container.querySelector('[role="img"]')).toBeNull();
  expect(row.container.textContent).toContain(counted(9));
  cleanup();
  const card = render(
    <UserFeedback id="reports" name="Example" reports={item} />,
  );
  expect(card.container.textContent).toContain(counted(9));
  expect(feedbackMarkdown(item)).toContain(
    "Not yet graded · 9 reports · 4 positive, 2 mixed, 3 negative · Sources: Source 0\n\n" +
      counted(9),
  );
});

it("keeps a count back until the reports pass the last check", () => {
  expect(benchmarkFeedback(reports(false, [4, 2, 3]).sources)).toEqual({
    total: 9,
    score: null,
    gap: "few",
  });
  // oracle-change: Only an app with too few reports can still wait for the check.
  expect(feedbackMarkdown(reports(false, [4, 2, 3]))).toContain(
    "Not yet graded · 9 reports",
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

// oracle-change: User feedback counts toward Overall since December 25, 2026, but only with a grade.
it("leaves the overall grade alone while there are too few reports", () => {
  const values = (item: Reports) =>
    originalValues({ ...scores(item), features: 90, development: 100 });
  const { overall, pending, measured } = values(reports(true, [4, 2, 3]));
  expect(overall).toBe(values(reports(true, [4, 2, 2])).overall);
  expect(pending?.waiting).toContain("User feedback");
  const graded = values(reports(true, [40, 0, 0]));
  expect(graded.overall).not.toBe(overall);
  expect(graded.measured).toBeGreaterThan(measured ?? 100);
});

// oracle-change: Photoshop now has 141 reports.
it("grades Photoshop on every checked source", () => {
  const guide = alternatives.find(({ slug }) => slug === "photoshop");
  assert(guide);
  const { originalScores } = guideScores(guide);
  expect(originalScores.feedbackCount).toBe(141);
  const cell = originalValues(originalScores).cells.at(3);
  assert(cell);
  expect(gradeText(cell)).toBe("C · 52.1/100");
});

// oracle-change: New rule. A grade that leans on X or on one forum says so.
it("says when a grade leans on one source", () => {
  const note = (slug: string, name: string) => {
    const guide = alternatives.find((item) => item.slug === slug);
    assert(guide);
    const { rows, originalScores } = guideScores(guide);
    return guide.name === name
      ? originalScores.feedbackSource
      : rows.find(({ app }) => app === name)?.feedbackSource;
  };
  expect(note("omnigraffle", "OmniGraffle")).toBeUndefined();
  expect(note("manus", "Hermes Agent")).toBeUndefined();
  expect(note("claude-code", "Codex CLI")).toBeUndefined();
  // oracle-change: RustyFiles now has 92 reports, so one YouTube video no longer decides whether it has a grade.
  expect(note("finder", "RustyFiles")).toBeUndefined();
  expect(note("word", "WordCraft")).toBe(
    "Without the 44 reports from X, WordCraft would score 54.9 (C) from 41 reports.",
  );
  expect(note("audition", "SoundCraft")).toBe(
    "37 of the 42 reports come from YouTube. Without them, there wouldn’t be enough for a grade.",
  );
  expect(note("gmail", "Thunderbird")).toBe(
    "Without the 17 reports from Talk Photography, Thunderbird would score 47.1 (D) from 68 reports.",
  );
  expect(note("solidworks", "SolidCraft")).toBe(
    "Without the 74 reports from six YouTube videos, SolidCraft would score 90.8 (A) from 49 reports.",
  );
  expect(note("lightroom", "darktable")).toBe(
    "Without the 18 reports from Cameraderie, darktable would score 51.2 (C) from 41 reports.",
  );
});

it.each(["word", "google-docs"])(
  "names the counted GenOffice Docs reports on the %s page",
  (slug) => {
    const row = guideScores(
      alternatives.find((guide) => guide.slug === slug) ?? assert.fail(slug),
    ).rows.find(({ app }) => app === "GenOffice Docs");
    assert(row);
    // oracle-change: Four more reports bring Docs to 9 positive, 7 mixed and 1 negative.
    expect(row.feedback).toBeCloseTo(73.53, 2);
    expect(guideData(slug)?.method).toContain(
      `We found ${row.reports} firsthand reports about GenOffice Docs.`,
    );
  },
);

it("counts the reports of an app that has no feedback text of its own", () => {
  const row = benchmarkRows().find(({ app }) => app === "LibreCAD");
  assert(row);
  // oracle-change: LibreCAD now has 50 reports, enough for a grade.
  expect(row.feedback).toBe(42);
  expect(row.reports).toBe(50);
});

it.each([
  [0, "No reports counted in this sample."],
  [1, "1 report"],
  [39, "39 reports"],
  [40, "40 reports"],
  [41, "41 reports"],
])("shows the details for %i reports", (total, text) => {
  const mixed = total > 2 ? 1 : 0;
  const negative = total > 2 ? 2 : 0;
  const item: Reports = {
    name: "Example",
    searched: true,
    sources: total
      ? [
          {
            label: "Hacker News",
            counts: [total - mixed - negative, mixed, negative],
            finalCheck: true,
            href: "https://example.com/reports.md#hacker-news",
          },
          { label: "A forum", counts: [0, 0, 0], finalCheck: true },
        ]
      : [],
  };
  const { container } = render(
    <UserFeedback id="reports" name="Example" reports={item} />,
  );
  // Count-only cards, including a search with no reports, need no quote column.
  expect(hasFeedbackQuotes(item)).toBe(false);
  expect(container.querySelector("#reports")?.className).toContain(
    "md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]",
  );
  const page = container.textContent;
  const bar = container.querySelector('[role="img"]');
  const kinds = `${total - mixed - negative} positive, ${mixed} mixed, ${negative} negative`;
  expect(page).toContain(text);
  expect(feedbackMarkdown(item)).toContain(text);
  expect(bar?.getAttribute("aria-label")).toBe(total ? kinds : undefined);
  // The words are on the page too, not only in the bar’s colors.
  expect(
    [...container.querySelectorAll("li")].map((li) => li.textContent),
  ).toEqual(total ? kinds.split(", ") : []);
  expect(container.querySelectorAll("strong")).toHaveLength(total < 10 ? 0 : 1);
  expect(page.includes("A grade needs 10.")).toBe(total > 0 && total < 10);
  // Only a source with an address is a link.
  expect(
    [...container.querySelectorAll("a")].map((a) => a.textContent),
  ).toEqual(total ? ["Hacker News"] : []);
  expect(page.includes("A forum")).toBe(total > 0);
});

it("identifies Helio’s mobile reviews in the report details", () => {
  const item = feedbackFor(undefined, "Helio");
  assert(item);
  const { getByText } = render(
    <UserFeedback id="reports" name="Helio" reports={item} />,
  );
  expect(
    getByText("5 of these 13 reports are about the iPhone and iPad app."),
  ).toBeTruthy();
});

it("shows every counted app’s reports on its comparison page", async () => {
  const { loader } = await import("../../routes/apps.alternatives.$slug");
  const { StoreAlternatives } = await import("./store-alternatives");
  for (const [slug, locale] of [
    ["autocad", "en-US"],
    ["autocad", "fr-FR"],
    ["photoshop", "en-US"],
  ] as const) {
    const params =
      locale === "en-US" ? { slug } : { slug, locale: locale.toLowerCase() };
    const page = await loader({
      params,
      request: new Request(
        "https://www.agent-native.com/apps/alternatives/" + slug + "/",
      ),
    });
    if (!("title" in page)) throw new Error("Expected a comparison");
    const { container } = testingRender(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale={locale}>
        <MemoryRouter>
          <StoreAlternatives page={page} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    const guide = alternatives.find((item) => item.slug === slug);
    assert(guide);
    let shown = 0;
    for (const { id, name } of guide.apps) {
      const reports = feedbackFor(page.fieldwork, name);
      if (!reports) continue;
      const total = reports.sources
        .flatMap(({ counts }) => counts)
        .reduce((a, b) => a + b, 0);
      const positive = reports.sources.reduce((n, s) => n + s.counts[0], 0);
      // The section can have a release chart too.
      const bar = container.querySelector(
        `#option-${id} [role="img"][aria-label^="${positive} "]`,
      );
      expect([name, Boolean(bar)]).toEqual([name, total > 0]);
      shown++;
    }
    expect(shown).toBeGreaterThan(0);
    cleanup();
  }
}, 60_000);

it("shows the search findings without opening report sources", async () => {
  const messages = await loadDocsMessages("fr-FR");
  assert(messages);
  for (const [name, key] of [
    ["Graphviz Online", "graphvizSearch"],
    ["Agent-Native Design", "designSearch"],
    ["muCommander", "twoRecent"],
    ["SVG-Edit", "twoRecent"],
    ["Concat", "twoRecent"],
    ["TextureCraft", "twoRecent"],
    ["Compositor", "threeRecent"],
    ["MAZANOKE", "fiveRecent"],
    ["MaterialCraft", "noneFound"],
    ["Agent-Native Clips", "designSearch"],
  ] as const) {
    const reports = feedbackFor(undefined, name);
    assert(reports);
    const { getByText } = testingRender(
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale="fr-FR"
        initialMessages={messages}
      >
        <UserFeedback id="reports" name={name} reports={reports} />
      </AgentNativeI18nProvider>,
    );
    expect(getByText(messages.feedback[key]).closest("[hidden]")).toBeNull();
    expect(feedbackMarkdown(reports)).toContain(
      docsI18nCatalog.messages.feedback[key],
    );
    cleanup();
  }
});
