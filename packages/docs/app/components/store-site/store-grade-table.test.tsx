// @vitest-environment jsdom
import { cleanup, render, within } from "@testing-library/react";
import { afterEach, assert, expect, it } from "vitest";

import { benchmarkRows } from "../../lib/store-report.server";
import { alternatives } from "./store-alternatives-data";
import { guideScore } from "./store-benchmark-compatibility";
import { appGrades, GradeTable, originalGrades } from "./store-grade-table";
import { defaults, fitScore } from "./store-scoring";

afterEach(cleanup);

const row = benchmarkRows().find((entry) => entry.id === "photocraft");
const app = alternatives
  .find((guide) => guide.slug === "photoshop")
  ?.apps.find((entry) => entry.id === "photocraft");
assert.isDefined(row);
assert.isDefined(app);

it("gives an overall grade only to a product graded in every category", () => {
  expect(guideScore(row).score).not.toBeNull();
  expect(guideScore({ ...row, feedback: null }).score).toBeNull();
  const view = render(
    <GradeTable
      products={[
        originalGrades(
          "Adobe Photoshop",
          "Photoshop",
          "",
          undefined,
          "reports",
        ),
        appGrades(app, "PhotoCraft", row, undefined, "reports"),
      ]}
    />,
  );
  const cells = (name: string) => {
    const line = view.getByRole("rowheader", { name }).closest("tr");
    assert(line);
    return within(line)
      .getAllByRole("cell")
      .map((cell) => cell.textContent);
  };
  expect(cells("PhotoCraft")).not.toContain("Not yet graded");
  expect(cells("Adobe Photoshop").slice(0, 6)).toEqual(
    Array(6).fill("Not yet graded"),
  );
});

it("gives no overall score without a measured performance score", () => {
  expect(fitScore(row, defaults).score).not.toBeNull();
  expect(fitScore({ ...row, performance: null }, defaults)).toMatchObject({
    score: null,
    parts: [0, 0, 0, 0, 0],
  });
});
