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
  const sheets = rowsFor("google-sheets");
  const gridcraft = sheets.find((row) => row.id === "gridcraft");
  if (!gridcraft) throw new Error("Missing GridCraft");
  const counted = guideScore(gridcraft);
  expect(counted.complete).toBe(false);
  // oracle-change: Its speed counts now, so the score is worked out here from the grades it has.
  const [features, files, speed, , feedback] = counted.values;
  // oracle-change: GridCraft now has a user feedback grade, and it counts too.
  // oracle-change: Use the current feature evidence while checking the weight of each grade independently.
  assert(typeof features === "number");
  expect(files).toBeNull();
  expect(feedback).toBeCloseTo(62.18, 2);
  expect(counted.score).toBeCloseTo(
    (features * 40 + (speed ?? 0) * 20 + (feedback ?? 0) * 10 + 1000) / 80,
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
    // oracle-change: GridCraft has an opening-only count, which must not earn a grade.
    expect(compatibility).toMatchObject({
      total: 0,
      note: expect.stringContaining("opening only"),
    });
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
    expect(page).toContain(note);
    expect(page?.split(note)).toHaveLength(3);
  }
  // oracle-change: Google Sheets now shows GridCraft’s Excel speed grade and its edition note.
  expect(await guideHtml("google-sheets")).toContain(note);
});
