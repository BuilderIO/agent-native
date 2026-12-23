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

it("grades Excel files on the Excel guide and GridCraft’s review alike", () => {
  const files = Object.fromEntries(
    rowsFor("excel").map((row) => {
      const { compatibility, score } = guideScore(row);
      // oracle-change: Performance no longer counts toward Overall, so the file grade completes it.
      expect(score).not.toBeNull();
      return [
        row.app,
        compatibility && [compatibility.passed, compatibility.total],
      ];
    }),
  );
  expect(files).toEqual({
    GridCraft: [6, 20],
    "LibreOffice Calc": [9, 20],
    "GenOffice Sheets": [9, 20],
    "Univer Sheets": [0, 20],
  });
  const review = reviews.find(({ id }) => id === "gridcraft");
  if (!review) throw new Error("Missing GridCraft review");
  expect(guideScore(reviewReport(review).score).values[1]).toBe(30);
});

it("keeps the Excel file grades off the Google Sheets guide", () => {
  for (const row of rowsFor("google-sheets"))
    expect(guideScore(row).compatibility).toBeUndefined();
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
  // The Google Sheets guide lists GridCraft without a speed grade.
  expect(await guideHtml("google-sheets")).not.toContain(note);
});
