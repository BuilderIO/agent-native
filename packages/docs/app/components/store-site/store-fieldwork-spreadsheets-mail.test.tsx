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
      scores(["gridcraft", "libreoffice"]).map((row) => [
        row.id,
        row.compatibility?.passed,
      ]),
    ),
  ).toEqual({ gridcraft: 6, libreoffice: 7 });
  for (const result of scores(["gridcraft", "libreoffice"])) {
    expect(result.hold).toBeUndefined();
    expect(result.score).not.toBeNull();
  }
  for (const result of scores(["genoffice", "univer"]))
    expect(result).toMatchObject({ hold: "testing", score: null });
  for (const result of scores(["genoffice", "univer"]))
    expect(result.compatibility).toBeUndefined();
  // oracle-change: GridCraft's own count moves Overall by only five points.
  const sheets = rowsFor("google-sheets");
  const gridcraft = sheets.find((row) => row.id === "gridcraft");
  if (!gridcraft) throw new Error("Missing GridCraft");
  const counted = guideScore(gridcraft);
  expect(counted.hold).toBeUndefined();
  expect(counted.complete).toBe(false);
  expect(counted.score).toBeCloseTo(50, 5);
  for (const row of sheets.filter((item) => item.id !== "gridcraft"))
    expect(guideScore(row)).toMatchObject({ hold: "testing", score: null });
  const scoreOf = (id: string) => {
    const review = reviews.find((item) => item.id === id);
    if (!review) throw new Error("Missing review " + id);
    return guideScore(reviewReport(review).score);
  };
  expect(scoreOf("univer")).toMatchObject({ hold: "testing", score: null });
  // oracle-change: The GridCraft review follows its Excel result.
  expect(scoreOf("gridcraft").score).toBe(
    excel.find((row) => row.id === "gridcraft")?.score,
  );
});

it("keeps the Excel file grades off the Google Sheets guide", () => {
  // oracle-change: GridCraft shows its own Google Sheets count, without a grade.
  const sheets = rowsFor("google-sheets");
  const gridcraft = sheets.find((row) => row.id === "gridcraft");
  if (!gridcraft) throw new Error("Missing GridCraft");
  const counted = guideScore(gridcraft);
  expect(counted.values[1]).toBeNull();
  expect(counted.compatibility).toMatchObject({
    total: 0,
    note: expect.stringMatching(
      /^13 of 20 .*We made the spreadsheets ourselves\.$/,
    ),
  });
  for (const row of sheets.filter((item) => item.id !== "gridcraft")) {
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

it("says beside GridCraft’s speed grade which edition we timed", async () => {
  const note =
    "We timed GridCraft’s Mac app. Get installs the web edition, and we haven’t tested its speed yet.";
  const apart =
    " Performance and user feedback don’t count toward the overall grade yet.";
  const review = reviewFor("gridcraft");
  assert.isDefined(review);
  const guide = await guideHtml("excel");
  for (const html of [
    guide,
    render(<StoreReview {...reviewReport(review)} />),
  ]) {
    // In the open, under the table.
    const under = html.split("</table>")[1]?.split(note + apart)[0];
    assert.isDefined(under);
    expect(under.split("<details").length).toBe(
      under.split("</details>").length,
    );
    const speed = html.split('id="performance"')[1]?.split("<details")[0];
    expect(speed).toContain(note);
  }
  const own = guide.split('id="option-gridcraft"')[1]?.split("</section>")[0];
  expect(own).toContain(note);
  const pages = [
    ...buildAlternativesPages(undefined),
    ...buildReviewPages(guideScore, siteUrl),
  ];
  for (const path of ["/apps/alternatives/excel/", review.path]) {
    const page = pages.find((item) => item.path === path)?.markdown;
    expect(page).toContain(note + apart);
    expect(page?.split(note)).toHaveLength(3);
  }
  // oracle-change: Google Sheets now shows GridCraft’s Excel speed grade and its edition note.
  expect(await guideHtml("google-sheets")).toContain(note);
});
