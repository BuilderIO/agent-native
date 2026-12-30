import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { assert, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { buildAlternativesPages } from "../../lib/alternatives-pages.server";
import { guideScores } from "../../lib/store-report.server";
import { buildReviewPages, reviewReport } from "../../lib/store-review.server";
import { loader } from "../../routes/apps.alternatives.$slug";
import { reviewFor, reviews } from "./guides";
import { gridcraftWebTrial } from "./guides/excel-performance";
import { StoreAlternatives } from "./store-alternatives";
import { alternatives } from "./store-alternatives-data";
import { speedRatios } from "./store-fieldwork";
import { guideScore } from "./store-file-results";
import { StoreReview } from "./store-review";

function rowsFor(slug: string) {
  const guide = alternatives.find((item) => item.slug === slug);
  if (!guide) throw new Error("Missing guide " + slug);
  return guideScores(guide).rows;
}

it("uses each Excel file result on the guide and the reviews", () => {
  const excel = rowsFor("excel").map(guideScore);
  const scores = (ids: string[]) => excel.filter((row) => ids.includes(row.id));
  // oracle-change: These apps have a file grade from 20 published workbooks.
  expect(
    Object.fromEntries(
      scores(["gridcraft", "libreoffice", "genoffice"]).map((row) => [
        row.id,
        row.compatibility?.passed,
      ]),
    ),
  ).toEqual({ gridcraft: 6, libreoffice: 7, genoffice: 8 });
  // oracle-change: Scores no longer have a hold, so there is none to check here or below.
  for (const result of scores(["gridcraft", "libreoffice", "genoffice"])) {
    expect(result.score).not.toBeNull();
  }
  // oracle-change: Univer Sheets can’t open Excel files, so it has a zero and no file count.
  const none = {
    // oracle-change: Univer’s test against GridCraft supplies the missing speed grade on Excel and the review.
    complete: true,
    feedback: 50,
    feedbackCount: 6,
    compatibility: {
      passed: 0,
      note: undefined,
      instead: expect.stringContaining("can’t open or save Excel files"),
    },
  };
  expect(scores(["univer"])).toMatchObject([none]);
  // oracle-change: Linked tests are now scaled job by job and need the same jobs and close shared times.
  // oracle-change: Univer Sheets was rerun within 15% of GridCraft, so it’s on Google Sheets’ scale.
  // oracle-change: The December 30 rerun stops each clock when every visible result cell has updated.
  expect(scores(["univer"])[0]?.values[2]).toBeCloseTo(3.712, 2);
  // oracle-change: GenOffice Sheets now shares one test with Excel, Calc and GridCraft.
  // oracle-change: All four apps were retimed on December 30.
  expect(scores(["genoffice"])[0]?.values[2]).toBeCloseTo(40.09, 3);
  const sheets = rowsFor("google-sheets");
  const gridcraft = sheets.find((row) => row.id === "gridcraft");
  if (!gridcraft) throw new Error("Missing GridCraft");
  const counted = guideScore(gridcraft);
  // oracle-change: GridCraft has a separate grade for opening ten published workbooks on the Sheets guide.
  expect(counted.complete).toBe(true);
  const [features, files, speed, development, feedback] = counted.values;
  assert(
    typeof features === "number" &&
      typeof files === "number" &&
      typeof speed === "number" &&
      typeof development === "number" &&
      typeof feedback === "number",
  );
  expect(feedback).toBeCloseTo(62.18, 2);
  expect(counted.score).toBeCloseTo(
    (features * 35 +
      files * 15 +
      speed * 20 +
      development * 10 +
      feedback * 20) /
      100,
    2,
  );
  // oracle-change: Calc uses the Excel workbook and speed tests, with its own Sheets feature list.
  const univer = sheets.find((row) => row.id === "univer");
  const calc = sheets.find((row) => row.id === "libreoffice");
  const reference = excel.find((row) => row.id === "libreoffice");
  assert(univer && calc && reference);
  // oracle-change: On the Sheets page the separate speed test completes the grades.
  expect(guideScore(univer)).toMatchObject({ ...none, complete: true });
  // oracle-change: Univer Sheets earned a speed grade on Linux against GridCraft, so its speed value is no longer missing.
  // oracle-change: Univer was retimed against GridCraft on a Mac.
  // oracle-change: Univer’s December 30 rerun times its sort until the last summary cell updates.
  expect(guideScore(univer).values[2]).toBeCloseTo(3.712, 2);
  const result = guideScore(calc);
  expect(result.complete).toBe(true);
  expect(result.score).not.toBeNull();
  // oracle-change: Calc’s speed on the Sheets page now comes from its December 28 run beside GridCraft.
  expect(result.values[2]).toBeCloseTo(54.86, 2);
  expect(result.values.filter((_, index) => index !== 2)).toEqual([
    81.25,
    reference.values[1],
    ...reference.values.slice(3),
  ]);
  expect(result.values.every((value) => typeof value === "number")).toBe(true);
  expect(result.compatibility).toMatchObject({
    passed: 7,
    total: 20,
    detail: expect.stringContaining("Excel workbooks"),
  });
  expect(result.compatibility?.openingOnly).toBeFalsy();
  // oracle-change: Calc was in a Sheets test, so no borrowed-grade note is left.
  expect(result.performanceNote).toBeUndefined();
  const scoreOf = (id: string) => {
    const review = reviews.find((item) => item.id === id);
    if (!review) throw new Error("Missing review " + id);
    return guideScore(reviewReport(review).score);
  };
  expect(scoreOf("univer")).toMatchObject(none);
  // oracle-change: The GridCraft review follows its Excel result.
  expect(scoreOf("gridcraft").score).toBe(
    excel.find((row) => row.id === "gridcraft")?.score,
  );
});

it("grades GridCraft’s files from the Excel round trip on the Google Sheets guide", () => {
  // oracle-change: GridCraft now has one file grade on both pages, from the twenty-workbook Excel test.
  const row = rowsFor("google-sheets").find((item) => item.id === "gridcraft");
  assert(row);
  const { compatibility, values } = guideScore(row);
  expect(compatibility).toMatchObject({
    passed: 6,
    total: 20,
    detail: expect.stringContaining("Excel workbooks"),
  });
  expect(values[1]).toBe(30);
});

const siteUrl = "https://www.agent-native.com";
const render = (page: ReactNode) =>
  renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>{page}</MemoryRouter>
    </AgentNativeI18nProvider>,
  );
async function guideHtml(slug: string) {
  const page = await loader({
    params: { slug, locale: undefined },
    request: new Request(siteUrl + "/apps/alternatives/" + slug + "/"),
  });
  assert("title" in page);
  return render(<StoreAlternatives page={page} />);
}

it("identifies GridCraft’s timed edition in the grade and performance details", async () => {
  // oracle-change: The Excel test now times GridCraft’s web edition.
  const note =
    "This grade covers opening, pasting and saving in GridCraft’s web edition. It leaves out recalculating, filtering, sorting and PivotTables.";
  const review = reviewFor("gridcraft");
  assert.isDefined(review);
  const guide = await guideHtml("excel");
  for (const html of [
    guide,
    render(<StoreReview {...reviewReport(review)} />),
  ]) {
    // oracle-change: In the details right under the table, which holds only grades.
    const under = html.split("About these grades")[1]?.split("</details>")[0];
    expect(under).toContain(note);
    // oracle-change: Performance explains the edition in How we timed it.
    const speed = html
      .split('id="performance"')
      .at(1)
      ?.split("</section>")
      .at(0);
    const method = speed
      ?.split("How we timed it")
      .at(1)
      ?.split("</details>")[0];
    expect(method).toContain(note);
  }
  const own = guide.split('id="option-gridcraft"')[1]?.split("</section>")[0];
  expect(own).toContain(note);
  const pages = [
    ...buildAlternativesPages(undefined),
    ...buildReviewPages(guideScore, siteUrl),
  ];
  for (const path of ["/apps/alternatives/excel/", review.path]) {
    const page = pages.find((item) => item.path === path)?.markdown;
    expect(page).toContain(note);
    expect(page?.split(note)).toHaveLength(3);
  }
  // oracle-change: Google Sheets now shows GridCraft’s Excel speed grade and its edition note.
  expect(await guideHtml("google-sheets")).toContain(note);
});

// oracle-change: The December 27 Excel and GridCraft web grades are back on their own test.
it("grades Excel and GridCraft’s web edition beside their own test", () => {
  expect(gridcraftWebTrial).toMatchObject({
    graded: true,
    apart: true,
    retiming: "retest",
  });
  const scores = speedRatios(
    ["Microsoft Excel", "GridCraft"],
    gridcraftWebTrial,
  ).map((ratio) => 100 / (ratio ?? 0));
  expect(scores[0]).toBeCloseTo(87.99, 2);
  expect(scores[1]).toBeCloseTo(35.88, 2);
});

it("keeps GridCraft’s December 27 result on its own review", () => {
  const review = reviewFor("gridcraft");
  assert(review);
  const html = render(<StoreReview {...reviewReport(review)} />);
  const speed = html
    .split('id="performance"')
    .at(1)
    ?.split("</section>")
    .at(0);
  expect(speed).toContain("35.9");
  expect(speed).toContain(
    "These grades come from our December 27 test of three other jobs, so they differ from the table.",
  );
});
