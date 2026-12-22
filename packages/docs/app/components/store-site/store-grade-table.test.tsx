// @vitest-environment jsdom
import { cleanup, render, within } from "@testing-library/react";
import { afterEach, assert, expect, it } from "vitest";

import { benchmarkRows } from "../../lib/store-report.server";
import { methodologyMarkdown } from "./benchmark-methodology";
import { comparedFiles, standardFor } from "./guides/formats";
import { alternatives } from "./store-alternatives-data";
import { EvenIcon } from "./store-even-icon";
import { guideScore } from "./store-file-results";
import { gradePanels } from "./store-grade-preview";
import { appGrades, GradeTable, originalGrades } from "./store-grade-table";
import { featureReportMarkdown } from "./store-photo-report-data";
import {
  appValues,
  comparesFiles,
  defaults,
  featureScore,
  fitScore,
  gradeColumns,
  featuresText,
  gradesMarkdown,
  missingGrades,
  originalValues,
  overallWeights,
  rankApps,
  rankingNote,
  weightsText,
} from "./store-scoring";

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

it("gives an overall grade only to a product graded in every category that counts", () => {
  expect(guideScore(full).score).not.toBeNull();
  // oracle-change: User feedback no longer counts toward Overall, so an app can have an overall grade without it.
  expect(guideScore({ ...full, feedback: null }).score).not.toBeNull();
  expect(guideScore({ ...full, performance: null }).score).toBeNull();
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

it("never lets a row we couldn’t check, or a list checked for one app, raise a grade", () => {
  type Row = Parameters<typeof featureScore>[0][number];
  const rows = (...statuses: Row["values"][number][]): Row[] =>
    statuses.map((status) => ({ values: [status], sources: ["source"] }));
  const yes = (count: number) => rows(...Array(count).fill("verified"));

  // A "yes" needs a source or a test of ours.
  const unsourced: Row = { values: ["verified"], sources: [""] };
  expect(featureScore([...yes(6), unsourced], 0)).toBeNull();
  expect(featureScore([...yes(6), { ...unsourced, tested: [0] }], 0)).toBe(100);

  // More than one unknown row in five.
  expect(
    featureScore([...yes(7), ...rows("unknown", "unknown")], 0),
  ).toBeNull();
  // The same letter either way shows the lower number.
  expect(featureScore([...yes(19), ...rows("unknown")], 0)).toBe(95);
  // A 100 without the unknown row and B 87.5 with it missing.
  expect(featureScore([...yes(7), ...rows("unknown")], 0)).toBeNull();

  // Source access is graded under Customization, so its row never counts, even
  // as an unknown one.
  const openSource: Row = {
    id: "open-source",
    values: ["missing"],
    sources: ["source"],
  };
  const uncheckedSource: Row = {
    ...openSource,
    id: "source-code",
    values: ["unknown"],
  };
  expect(featureScore([...yes(4), openSource], 0)).toBe(100);
  expect(featureScore([...yes(4), uncheckedSource], 0)).toBe(100);
  expect(featureScore([...yes(4), ...rows("missing"), openSource], 0)).toBe(80);
  const page = (slug: string) => featureReportMarkdown(slug).join("\n");
  for (const slug of ["notion", "vs-code"])
    expect(page(slug)).toContain("The open source row isn’t counted here");
  expect(page("amplitude")).toContain("The source code row isn’t counted here");
  expect(page("photoshop")).not.toContain("isn’t counted here");

  // The extra list can lower a score, never raise it.
  const mixed = [...yes(3), ...rows("missing")];
  expect(featureScore(mixed, 0)).toBe(75);
  expect(featureScore(mixed, 0, ["verified", "verified"])).toBe(75);
  expect(featureScore(mixed, 0, ["missing", "missing"])).toBe(50);
});

it("says why user feedback has no grade", () => {
  const line = (feedbackGap: "few" | "checking" | "split", performance = 83) =>
    missingGrades(
      "PhotoCraft",
      // This line only mentions feedback while it counts toward Overall.
      appValues(
        fitScore(
          guideScore({
            ...full,
            feedback: null,
            feedbackGap,
            performance: performance || null,
          }),
          overallWeights(true),
        ),
      ),
      true,
    );
  expect(line("few")).toBe(
    "No overall grade yet. PhotoCraft needs more user reports.",
  );
  expect(line("checking")).toBe(
    "No overall grade yet. We’re still checking PhotoCraft’s user reports.",
  );
  expect(line("checking", 0)).toBe(
    "No overall grade yet. PhotoCraft needs speed tests. We’re also still checking PhotoCraft’s user reports.",
  );
  expect(line("split")).toBe(
    "No overall grade yet. PhotoCraft’s user reports differ too much from one source to the next.",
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

// oracle-change: A grade nobody has yet keeps its column. Only one that doesn’t apply to the page is left out.
it("keeps every grade column that applies to the page", () => {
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
  expect(headers(empty).slice(1, 7)).toEqual([...gradeColumns]);
  for (const name of ["PhotoCraft", "Adobe Photoshop"])
    expect(cells(empty, name)[0]).toBe("Not yet graded");
  expect(
    empty.getByText(
      // oracle-change: Some of these tests may never happen, so the note no longer promises a grade.
      "Performance, user feedback and overall aren’t graded yet.",
    ),
  ).toBeTruthy();
  cleanup();
  const weak = render(<GradeTable products={products(12)} />);
  expect(headers(weak)).toContain("User feedback");
  const column = headers(weak).indexOf("User feedback") - 1;
  expect(cells(weak, "Adobe Photoshop")[column]).toBe("D12");
  expect(cells(weak, "PhotoCraft")[column]).toBe("Not yet graded");
  expect(
    // oracle-change: Same new wording, for two names.
    weak.getByText("Performance and overall aren’t graded yet."),
  ).toBeTruthy();
  cleanup();
  const web = render(
    <GradeTable
      products={products(12).map((product) => ({
        ...product,
        cells: product.cells.map((cell, i) =>
          i === 1 ? { ...cell, value: null, applies: false } : cell,
        ),
      }))}
    />,
  );
  expect(headers(web)).not.toContain("Compatibility");
  expect(headers(web)).toContain("Overall");
});

it("gives the original an A for its own file format, without a number", () => {
  const scores = {
    features: 80,
    performance: 90,
    feedback: 60,
    development: 100,
    compares: true,
  };
  expect(originalValues(scores).overall).toBeNull();
  const standard = standardFor("photoshop", "Adobe Photoshop");
  expect(standard).toBe(
    "PSD is Photoshop’s own format, so it’s the standard we compare the others with. We didn’t measure it.",
  );
  // It counts as 100, and the other grades are still needed.
  const own = originalValues({ ...scores, standard }, overallWeights(true));
  expect(own.overall).toBeCloseTo(32 + 20 + 18 + 10 + 6);
  expect(
    originalValues({ ...scores, standard, performance: null }).overall,
  ).toBeNull();
  expect(gradesMarkdown(own, Array(6).fill(true))).toContain(
    "- Compatibility · A · Sets the standard. " + standard,
  );

  const product = originalGrades(
    "Photoshop",
    "Photoshop",
    "",
    { ...scores, standard },
    "reports",
  );
  const view = render(
    <GradeTable
      products={[product]}
      panels={(item) => gradePanels({ product: item, products: [product] })}
    />,
  );
  const cell = cells(view, "Photoshop").at(
    gradeColumns.indexOf("Compatibility"),
  );
  expect(cell).toContain("ASets the standard");
  expect(cell).toContain(standard);
  expect(cell).not.toContain("100");
  cleanup();
  // The guides’ table has no other panels, and still gives the reason.
  const guide = render(<GradeTable products={[product]} />);
  expect(
    cells(guide, "Photoshop").at(gradeColumns.indexOf("Compatibility")),
  ).toContain(standard);
});

it("records which files every guide compares", () => {
  for (const { slug, name } of alternatives) {
    const applies = comparesFiles(slug);
    // Code editors compare extensions, and other guides have no files.
    expect([slug, Boolean(comparedFiles[slug])]).toEqual([slug, applies]);
    expect(applies || standardFor(slug, name) === undefined).toBe(true);
  }
  expect(standardFor("lightroom", "Adobe Lightroom")).toBeUndefined();
  expect(standardFor("after-effects", "Adobe After Effects")).toContain(
    "After Effects’ own format",
  );
  expect(standardFor("acrobat", "Adobe Acrobat")).toMatch(
    /^Adobe created PDF, .* We didn’t measure it\.$/,
  );
});

it("can leave user feedback out of the overall grade with one setting", () => {
  const on = overallWeights(true);
  const off = overallWeights(false);
  // oracle-change: User feedback no longer counts toward Overall, so the other weights grow in proportion.
  expect(defaults).toEqual(off);
  const measured = guideScore(full);
  const silent = { ...measured, feedback: null };
  expect(fitScore(silent, on).score).toBeNull();
  // Without feedback the other four keep 40 : 20 : 20 : 10.
  const [features = 0, files = 0, speed = 0, development = 0] =
    measured.values.map((value) => value ?? 0);
  const expected = (features * 4 + files * 2 + speed * 2 + development) / 9;
  expect(fitScore(silent, off).score).toBeCloseTo(expected);
  expect(fitScore(measured, off).score).toBeCloseTo(expected);
  // The grade itself still shows, and every other category is still needed.
  expect(fitScore(measured, off).values.at(4)).toBe(51);
  expect(fitScore({ ...silent, performance: null }, off).score).toBeNull();

  const original = {
    features: 100,
    performance: 80,
    feedback: null,
    development: 100,
    compares: false,
  };
  expect(originalValues(original, on).overall).toBeNull();
  expect(originalValues(original, off).overall).toBeCloseTo(660 / 7);

  const gap = appValues(fitScore({ ...silent, performance: null }, off));
  expect(missingGrades("PhotoCraft", gap, true)).toContain("more user reports");
  expect(missingGrades("PhotoCraft", gap, false)).toBe(
    "No overall grade yet. PhotoCraft needs speed tests.",
  );
  expect(rankApps([silent], on).ranked).toEqual([]);
  expect(rankApps([silent], off).ranked).toHaveLength(1);
  expect(rankingNote(rankApps([silent], on), true)).not.toContain("apart from");
  expect(weightsText(true)).toContain("user feedback for 10%");
  expect(weightsText(false)).toContain("doesn’t count toward the overall one");
});

it("shows user feedback beside the overall grade, not as a share of it", () => {
  const product = appGrades(app, "PhotoCraft", full, undefined, "reports");
  const panels = gradePanels({ product, products: [product] });
  expect(panels.map(({ label }) => label)).toContain("User feedback");
  const panel = panels.find(({ label }) => label === "Overall")?.panel;
  const { container } = render(<>{panel}</>);
  expect(container.textContent).toContain("Development11% of the grade");
  expect(container.textContent).not.toContain("User feedback");
  expect(weightsText()).toContain(
    "User feedback has its own grade and doesn’t count toward the overall one.",
  );
  expect(methodologyMarkdown()).not.toMatch(/User feedback · \d+%/);
});

it("says why an app’s features grade can differ between pages", () => {
  const why = ", so an app’s score can differ from page to page.";
  expect(featuresText()).toBe(
    "Each page scores the features people need when switching from that app" +
      why,
  );
  expect(featuresText("Photoshop")).toBe(
    "This page scores the features people need when switching from Photoshop" +
      why,
  );
});

it("gives no overall score without a measured performance score", () => {
  const measured = guideScore(full);
  expect(fitScore(measured, defaults).score).not.toBeNull();
  expect(fitScore({ ...measured, performance: null }, defaults)).toMatchObject({
    score: null,
    parts: [0, 0, 0, 0, 0],
  });
});

it("scales up icon files that leave space around the picture", () => {
  const view = render(
    <>
      <EvenIcon src="/store-preview/brands/excel.png" size={28} />
      <EvenIcon src="/store-preview/icons/gridcraft.png" size={28} />
    </>,
  );
  const scales = [...view.container.querySelectorAll("img")].map(
    (icon) => icon.style.scale,
  );
  expect(scales).toEqual(["1.25", ""]);
});
