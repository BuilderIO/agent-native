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

const full = { ...row, performance: 83, feedback: 51 };
const photoshop = (feedback: number | null) =>
  originalGrades(
    "Adobe Photoshop",
    "Photoshop",
    "",
    {
      features: null,
      performance: null,
      feedback,
      development: null,
      compares: true,
    },
    "reports",
  );
const cells = (view: ReturnType<typeof render>, name: string) => {
  const line = view.getByRole("rowheader", { name }).closest("tr");
  assert(line);
  return within(line)
    .getAllByRole("cell")
    .map((cell) => cell.textContent);
};

it("gives an overall grade only to a product graded in every category", () => {
  expect(guideScore(full).score).not.toBeNull();
  expect(guideScore({ ...full, feedback: null }).score).toBeNull();
  const view = render(
    <GradeTable
      products={[
        photoshop(null),
        appGrades(app, "PhotoCraft", full, undefined, "reports"),
      ]}
    />,
  );
  expect(cells(view, "PhotoCraft")).not.toContain("Not yet graded");
  expect(cells(view, "Adobe Photoshop").slice(0, 6)).toEqual(
    Array(6).fill("Not yet graded"),
  );
});

it("counts a category that doesn’t apply as complete, not as missing", () => {
  const chat = { ...full, app: "PhotoCraft", slug: "chatgpt" };
  expect(guideScore(chat)).toMatchObject({
    compares: false,
    score: expect.any(Number),
  });
  expect(guideScore({ ...chat, slug: "miro" }).score).toBeNull();
});

it("leaves out a grade column only while nobody on the page has that grade", () => {
  const headers = (view: ReturnType<typeof render>) =>
    view.getAllByRole("columnheader").map((cell) => cell.textContent);
  const products = (feedback: number | null) => [
    photoshop(feedback),
    appGrades(
      app,
      "PhotoCraft",
      { ...full, performance: null, feedback: null },
      undefined,
      "reports",
    ),
  ];
  const empty = render(<GradeTable products={products(null)} />);
  expect(headers(empty)).not.toContain("Overall");
  expect(headers(empty)).not.toContain("User feedback");
  expect(
    empty.getByText(
      "Performance, user feedback and overall grades are coming.",
    ),
  ).toBeTruthy();
  cleanup();
  const weak = render(<GradeTable products={products(12)} />);
  expect(headers(weak)).toContain("User feedback");
  const column = headers(weak).indexOf("User feedback") - 1;
  expect(cells(weak, "Adobe Photoshop")[column]).toBe("D12");
  expect(cells(weak, "PhotoCraft")[column]).toBe("Not yet graded");
  expect(
    weak.getByText("Performance and overall grades are coming."),
  ).toBeTruthy();
});

it("gives no overall score without a measured performance score", () => {
  const measured = guideScore(full);
  expect(fitScore(measured, defaults).score).not.toBeNull();
  expect(fitScore({ ...measured, performance: null }, defaults)).toMatchObject({
    score: null,
    parts: [0, 0, 0, 0, 0],
  });
});
