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
import { StoreAlternatives } from "./store-alternatives";
import { alternatives } from "./store-alternatives-data";
import { guideScore } from "./store-file-results";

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
    // oracle-change: Its speed and user feedback have no grade, and both count now.
    complete: false,
    compatibility: {
      passed: 0,
      note: undefined,
      instead: expect.stringContaining("can’t open or save Excel files"),
    },
  };
  expect(scores(["univer"])).toMatchObject([none]);
  // oracle-change: GridCraft has no file count here now. Its score so far includes the added formatting and printing rows.
  // oracle-change: Printing counts as partly there, because Print did nothing in Agent-Native Desktop.
  // oracle-change: Three everyday rows are new; GridCraft hasn't confirmed cross-sheet formulas, so its score is 9 of 16.
  const sheets = rowsFor("google-sheets");
  const gridcraft = sheets.find((row) => row.id === "gridcraft");
  if (!gridcraft) throw new Error("Missing GridCraft");
  const counted = guideScore(gridcraft);
  expect(counted.complete).toBe(false);
  // oracle-change: Its speed grade is removed while we check the test again, so it has none and the score is worked out from the other grades.
  const [features, files, speed, , feedback] = counted.values;
  expect(speed).toBeNull();
  // oracle-change: GridCraft now has a user feedback grade, and it counts too.
  expect([features, files]).toEqual([56.25, null]);
  expect(feedback).toBeCloseTo(62.18, 2);
  expect(counted.score).toBeCloseTo(
    (56.25 * 40 + (feedback ?? 0) * 10) / 50,
    2,
  );
  for (const row of sheets.filter((item) => item.id !== "gridcraft"))
    expect(guideScore(row)).toMatchObject(none);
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

it("keeps the Excel file grades off the Google Sheets guide", () => {
  // oracle-change: Only Univer Sheets has a result here, because it can’t open the files at all.
  for (const row of rowsFor("google-sheets").filter(
    ({ id }) => id !== "univer",
  )) {
    const { compatibility, values } = guideScore(row);
    expect(values[1]).toBeNull();
    expect(compatibility).toBeUndefined();
  }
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

it("shows no speed grade for GridCraft, LibreOffice Calc or Excel and says why", async () => {
  const note = "We timed GridCraft’s Mac app.";
  const reason =
    "We’re checking our speed test of Microsoft Excel, GridCraft and LibreOffice Calc again, so we’ve removed their speed grades for now.";
  // oracle-change: The Excel speed test is withdrawn, so the edition note beside GridCraft’s speed grade is gone and the guides say we’re checking the test again.
  const review = reviewFor("gridcraft");
  assert.isDefined(review);
  const excel = await guideHtml("excel");
  expect(excel).toContain(reason);
  expect(excel).not.toContain(note);
  expect(excel).not.toContain("nearly ten");
  const sheets = await guideHtml("google-sheets");
  expect(sheets).toContain(reason);
  expect(sheets).not.toContain(note);
  const pages = [
    ...buildAlternativesPages(undefined),
    ...buildReviewPages(guideScore, siteUrl),
  ];
  for (const path of ["/apps/alternatives/excel/", review.path]) {
    const page = pages.find((item) => item.path === path)?.markdown;
    expect(page).not.toContain(note);
  }
  for (const slug of ["excel", "google-sheets"])
    for (const row of rowsFor(slug).filter((item) =>
      ["gridcraft", "libreoffice"].includes(item.id),
    ))
      expect(row.performance).toBeNull();
});
