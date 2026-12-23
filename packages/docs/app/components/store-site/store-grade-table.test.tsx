// @vitest-environment jsdom
import { cleanup, render, within } from "@testing-library/react";
import { afterEach, assert, expect, it } from "vitest";

import { benchmarkRows } from "../../lib/store-report.server";
import { methodologyMarkdown } from "./benchmark-methodology";
import { comparedFiles, standardFor } from "./guides/formats";
import { alternatives } from "./store-alternatives-data";
import { EvenIcon } from "./store-even-icon";
import { fileGrade, guideScore } from "./store-file-results";
import { display, letterGrade } from "./store-grade";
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
  feedbackNote,
  gradeCoverage,
  featuresText,
  gradesMarkdown,
  missingGrades,
  originalValues,
  overallWeights,
  type RankingRows,
  rankApps,
  rankingNote,
  unrankedNote,
  waitingFor,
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
  // oracle-change: Performance no longer counts toward Overall, so an app can have an overall grade without it too.
  expect(guideScore({ ...full, performance: null }).score).not.toBeNull();
  for (const missing of [{ features: null }, { slug: "miro" }])
    expect(guideScore({ ...full, ...missing }).score).toBeNull();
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
          overallWeights([]),
        ),
      ),
      [],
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

it("doesn’t promise a file test when compatibility is what’s missing", () => {
  const line = (...values: (number | null)[]) =>
    missingGrades("SolidCraft", {
      overall: null,
      cells: values.map((value) => ({ value })),
    });
  expect(line(90, null, null, null, 100)).toBe(
    "No overall grade, because compatibility isn’t graded.",
  );
  expect(line(90, null, null, null, null)).toBe(
    "No overall grade, because compatibility and development aren’t graded.",
  );
  expect(line(90, 80, null, null, null)).toBe(
    "No overall grade yet. SolidCraft needs a public release history.",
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

// oracle-change: An empty column is left out until the first alternative has a grade in it. The original’s own grade isn’t enough.
it("shows a column once one of the alternatives has a grade in it", () => {
  const headers = (view: ReturnType<typeof render>) =>
    view
      .getAllByRole("columnheader")
      .map((cell) => cell.textContent)
      .slice(1, -2);
  const original = originalGrades(
    "Adobe Photoshop",
    "Photoshop",
    "",
    {
      features: 100,
      performance: 90,
      feedback: 60,
      development: 100,
      compares: true,
      standard: "Its own format.",
    },
    "reports",
  );
  expect(original.overall).not.toBeNull();
  const table = (change: Partial<RankingRows[number]>) =>
    render(
      <GradeTable
        products={[
          original,
          appGrades(
            app,
            "PhotoCraft",
            { ...full, ...change },
            undefined,
            "reports",
          ),
        ]}
      />,
    );
  // On the Miro page nobody has tested PhotoCraft’s files.
  const empty = table({ slug: "miro", performance: null, feedback: null });
  expect(headers(empty)).toEqual(["Features", "Development"]);
  expect(empty.container.textContent).not.toContain("Not yet graded");
  expect(
    empty.getByText(
      // oracle-change: Some of these tests aren’t planned, so the line no longer says “yet”.
      "Compatibility, performance, user feedback and overall aren’t graded.",
    ),
  ).toBeTruthy();
  cleanup();
  // Each column comes back with its first grade.
  expect(headers(table({ performance: null, feedback: null }))).toEqual([
    "Overall",
    "Features",
    "Compatibility",
    "Development",
  ]);
  cleanup();
  const all = table({});
  expect(headers(all)).toEqual([...gradeColumns]);
  expect(
    all.getByText(
      "Performance and user feedback don’t count toward the overall grade yet.",
    ),
  ).toBeTruthy();
  cleanup();
  // An app without the grade says so beside one that has it.
  const mixed = render(
    <GradeTable
      products={[
        original,
        appGrades(app, "PhotoCraft", full, undefined, "reports"),
        {
          ...appGrades(
            app,
            "PhotoCraft",
            { ...full, performance: null },
            undefined,
            "reports",
          ),
          name: "Another app",
        },
      ]}
    />,
  );
  expect(cells(mixed, "Another app").at(3)).toBe("Not yet graded");
  cleanup();
  // The alternatives have no files to compare, whatever the original has.
  expect(headers(table({ slug: "chatgpt" }))).not.toContain("Compatibility");
  cleanup();
  const web = render(
    <GradeTable
      products={[
        photoshop(12),
        appGrades(app, "PhotoCraft", full, undefined, "reports"),
      ].map((product) => ({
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
  const own = originalValues({ ...scores, standard }, overallWeights([]));
  expect(own.overall).toBeCloseTo(32 + 20 + 18 + 10 + 6);
  expect(
    originalValues({ ...scores, standard, development: null }).overall,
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
  // oracle-change: The column needs a graded alternative, so PhotoCraft joins the table.
  const products = [
    product,
    appGrades(app, "PhotoCraft", full, undefined, "reports"),
  ];
  const view = render(
    <GradeTable
      products={products}
      panels={(item) => gradePanels({ product: item, products })}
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
  const guide = render(<GradeTable products={products} />);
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

it("can leave categories out of the overall grade with one setting", () => {
  const on = overallWeights([]);
  const off = overallWeights(["Performance", "User feedback"]);
  // oracle-change: Performance no longer counts toward Overall either.
  expect(defaults).toEqual(off);
  expect(on).toEqual([40, 20, 20, 10, 10]);
  expect(overallWeights(["User feedback"]).at(2)).toBeCloseTo(200 / 9);
  const measured = guideScore(full);
  const silent = { ...measured, feedback: null, performance: null };
  expect(fitScore(silent, on).score).toBeNull();
  // Without the two, the others keep 40 : 20 : 10.
  const [features = 0, files = 0, , development = 0] = measured.values.map(
    (value) => value ?? 0,
  );
  const expected = (features * 4 + files * 2 + development) / 7;
  expect(fitScore(silent, off).score).toBeCloseTo(expected);
  expect(fitScore(measured, off).score).toBeCloseTo(expected);
  // The grades themselves still show, and every other category is still needed.
  expect(fitScore(measured, off).values.slice(2)).toEqual([
    83,
    development,
    51,
  ]);
  expect(fitScore({ ...silent, features: null }, off).score).toBeNull();

  const original = {
    features: 100,
    performance: null,
    feedback: null,
    development: 90,
    compares: false,
  };
  expect(originalValues(original, on).overall).toBeNull();
  expect(originalValues(original, off).overall).toBeCloseTo(98);

  const gap = appValues(fitScore(silent, on));
  expect(missingGrades("PhotoCraft", gap, [])).toBe(
    "No overall grade yet. PhotoCraft needs speed tests and more user reports.",
  );
  expect(missingGrades("PhotoCraft", gap, ["User feedback"])).toBe(
    "No overall grade yet. PhotoCraft needs speed tests.",
  );
  expect(weightsText([])).toMatch(
    // oracle-change: Extension support counts under Features, so only files are named here.
    /^Features count for 40%, file compatibility for 20%, performance for 20%, development for 10% and user feedback for 10%\. An app gets an overall grade once it has a grade in every category that applies\./,
  );
});

it("shows performance and user feedback beside the overall grade, not as a share of it", () => {
  const product = appGrades(app, "PhotoCraft", full, undefined, "reports");
  const panels = gradePanels({ product, products: [product] });
  const text = (name: string) => {
    const panel = panels.find(({ label }) => label === name)?.panel;
    assert.isDefined(panel);
    return render(<>{panel}</>).container.textContent;
  };
  expect(text("Overall")).toContain("Development14% of the grade");
  expect(text("Overall")).not.toMatch(/User feedback|Performance/);
  for (const name of ["Performance", "User feedback"])
    expect(text(name)).toContain(
      name + " doesn’t count toward the overall grade yet.",
    );
  expect(text("Development")).not.toContain("overall grade");
  // oracle-change: Performance no longer counts toward Overall either.
  expect(weightsText()).toMatch(
    // oracle-change: Extension support counts under Features, so only files are named here.
    /^Features count for 57%, file compatibility for 29% and development for 14%\. Performance and user feedback don’t count toward the overall grade yet\. We’re still testing speed/,
  );
  expect(methodologyMarkdown()).not.toMatch(
    /(User feedback|Performance) · \d+%/,
  );
  expect(methodologyMarkdown()).toContain("### Performance · Not counted yet");
});

it("ranks every app on the grades it has, and our own only when they’re complete", () => {
  const entry = (
    name: string,
    features: number | null,
    files: number | null,
    own = false,
  ) => ({
    ...full,
    // Only PhotoCraft’s name has a release history behind it, always 100.
    id: name,
    original: name,
    features,
    own,
    compatibility:
      files === null ? undefined : { passed: files, total: 100, label: "" },
  });
  const rows = [
    entry("complete", 80, 60),
    entry("tied", 80, 60),
    entry("unfinished", 90, null),
    entry("unchecked", null, 100),
    entry("ours", 100, null, true),
    entry("ours, complete", 50, 50, true),
    { ...entry("in test", 95, null), testing: true },
    { ...entry("tested", 70, 40), testing: true },
  ];
  const places = (...weights: Parameters<typeof rankApps>[1][]) =>
    rankApps(rows, ...weights).ranked.map(({ id, rank }) => [id, rank]);
  const result = rankApps(rows);
  expect(places()).toEqual([
    ["unfinished", 1],
    ["complete", 2],
    ["tied", 2],
    ["tested", 4],
    ["ours, complete", 5],
  ]);
  // A test in progress keeps an app out only until its Compatibility grade is in.
  expect(result.testing.map(({ id }) => id)).toEqual(["in test"]);
  // 90 × 40 and 100 × 10, over the 50 those two grades weigh.
  expect(result.ranked.at(0)).toMatchObject({
    average: 92,
    score: null,
    waiting: ["Compatibility"],
  });
  expect(result.ranked.at(1)?.score).toBeCloseTo((3200 + 1200 + 1000) / 70);
  expect(result.ungraded).toHaveLength(1);
  expect(result.own).toHaveLength(1);
  expect(rankingNote(result)).toBe(
    "Scores marked “so far” use only the grades we have.",
  );
  expect(
    unrankedNote({
      ...result,
      ungraded: ["A", "B"],
      own: ["Agent-Native Clips", "Agent-Native Design"],
    }),
  ).toBe(
    "Not ranked yet: A and B. We haven’t checked enough of their features. We make Agent-Native Clips and Design, so we rank them only once every grade is in.",
  );
  // All the weight on a grade it doesn’t have leaves an app nothing to rank on.
  expect(places([0, 100, undefined, 0, undefined])).toEqual([
    ["complete", 1],
    ["tied", 1],
    ["ours, complete", 3],
    ["tested", 4],
    ["unfinished", null],
  ]);
  // At the same score, a complete one is listed before one “so far”.
  const even = rankApps([entry("a", 80, null), entry("b", 80, 84)]);
  expect(even.ranked.map(({ id, rank }) => [id, rank])).toEqual([
    ["b", 1],
    ["a", 1],
  ]);
  expect(waitingFor(["Compatibility", "Development"])).toBe(
    // oracle-change: Some of these tests aren’t planned, so the line no longer says “yet”.
    "Compatibility and development aren’t graded.",
  );
  // It never promises a test that isn’t coming.
  expect(
    waitingFor(["Compatibility", "Development"], {
      Compatibility: "We can’t open its files.",
    }),
  ).toBe(
    // oracle-change: Some of these tests aren’t planned, so the line no longer says “yet”.
    "Compatibility isn’t graded. We can’t open its files. Development isn’t graded.",
  );
  expect(rankingNote(rankApps(rows.slice(0, 2)))).toBeUndefined();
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

it("gives an exact 90 its A, however the computer adds it up", () => {
  // 87.5 × 40 + 100 × 10, over 50.
  const even = fitScore(
    { ...guideScore(full), features: 87.5, slug: "chatgpt" },
    defaults,
  );
  expect(display(even.score)).toBe("90");
  expect(letterGrade(even.score ?? 0)).toBe("A");
});

it("says why User feedback is left out when only the original has that grade", () => {
  const product = (
    name: string,
    feedback: number | null,
    gap?: "few" | "unsearched" | "checking",
    original?: boolean,
  ) => ({
    name,
    original,
    overall: null,
    cells: [90, null, null, feedback, 100].map((value, i) =>
      i === 3 ? { value, gap } : { value },
    ),
  });
  const original = product("Photoshop", 60, undefined, true);
  const note = (...apps: ReturnType<typeof product>[]) =>
    gradeCoverage([original, ...apps]).note;
  const others = "Compatibility, performance and overall aren’t graded.";
  expect(note(product("Compositor", null, "few"))).toBe(
    others + " Compositor doesn’t have enough user reports for a grade.",
  );
  expect(note(product("Compositor", null, "unsearched"))).toBe(
    others + " We’re still collecting user reports for Compositor.",
  );
  const general =
    "Compatibility, performance, user feedback and overall aren’t graded.";
  expect(note(product("Compositor", null, "checking"))).toBe(general);
  // With several alternatives, the sentence would single one out.
  expect(
    note(product("Compositor", null, "few"), product("GIMP", null, "few")),
  ).toBe(general);
  expect(feedbackNote([original, product("PhotoCraft", 70)])).toBeUndefined();
  expect(
    feedbackNote([
      product("Photoshop", null, "few", true),
      product("Compositor", null, "few"),
    ]),
  ).toBeUndefined();
});

it("only says a grade is missing when nothing in its column has one", () => {
  const cells = (...values: (number | null)[]) =>
    values.map((value) => ({ value }));
  const original = {
    original: true,
    overall: null,
    cells: cells(92.3, null, 97.9, null, 100),
  };
  const app = { overall: null, cells: cells(null, null, null, null, null) };
  // Features and Development stay on show with the original’s grades in them.
  // Performance is left out, so the page has no grade for it to point at.
  expect(gradeCoverage([original, app]).note).toBe(
    // oracle-change: Some of these tests aren’t planned, so the line no longer says “yet”.
    "Compatibility, performance, user feedback and overall aren’t graded.",
  );
  expect(gradeCoverage([app]).note).toBe(
    // oracle-change: Some of these tests aren’t planned, so the line no longer says “yet”.
    "Features, compatibility, performance, user feedback, development and overall aren’t graded.",
  );
});

it("shows the release history of an app outside the feature table", () => {
  const { overall, cells } = appValues(undefined, 16.7);
  expect(overall).toBeNull();
  expect(cells.map(({ value }) => value ?? null)).toEqual([
    null,
    null,
    null,
    null,
    16.7,
  ]);
});

it("grades files from the results file alone", () => {
  const typora = {
    label: "Files",
    total: 20,
    passed: { Zettlr: 7, StackEdit: 0 },
    instead: { StackEdit: "No way to open Typora themes" },
  };
  expect(fileGrade("typora", "Zettlr", { typora })).toEqual({
    passed: 7,
    total: 20,
    label: "Files",
  });
  // None is a result too, not a missing one.
  expect(fileGrade("typora", "StackEdit", { typora })).toMatchObject({
    passed: 0,
    instead: "No way to open Typora themes",
  });
  expect(fileGrade("typora", "MarkText", { typora })).toBeUndefined();
  // A result only counts on the guide it was tested for.
  expect(fileGrade("excel", "GridCraft")?.passed).toBe(6);
  expect(fileGrade("google-sheets", "GridCraft")).toBeUndefined();
});

// oracle-change: Performance no longer counts, so Features is the measured grade that has to be there.
it("gives no overall score without a features grade", () => {
  const measured = guideScore(full);
  expect(fitScore(measured, defaults).score).not.toBeNull();
  expect(fitScore({ ...measured, features: null }, defaults)).toMatchObject({
    score: null,
    waiting: ["Features"],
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
