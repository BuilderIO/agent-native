import { expect, it } from "vitest";

import { guideScores } from "../../lib/store-report.server";
import { reviewReport } from "../../lib/store-review.server";
import { reviews } from "./guides";
import { alternatives } from "./store-alternatives-data";
import { guideScore } from "./store-file-results";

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
