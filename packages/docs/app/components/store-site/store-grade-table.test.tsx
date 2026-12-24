// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import {
  cleanup,
  render as testingRender,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, assert, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import {
  benchmarkRows,
  guideScores,
  pageOrders,
} from "../../lib/store-report.server";
import { reviewReport } from "../../lib/store-review.server";
import { methodologyMarkdown } from "./benchmark-methodology";
import { inPageOrder, reviews } from "./guides";
import { comparedFiles, standardFor } from "./guides/formats";
import { alternatives } from "./store-alternatives-data";
import { options, priceGrade, prices } from "./store-comparison-sources";
import { EvenIcon } from "./store-even-icon";
import { fileGrade, guideScore } from "./store-file-results";
import { display, letterGrade } from "./store-grade";
import { gradePanels, PreviewGrades } from "./store-grade-preview";
import type { GradeReasons } from "./store-grade-reasons";
import { appGrades, GradeTable, originalGrades } from "./store-grade-table";
import { featureReportMarkdown } from "./store-photo-report-data";
import {
  appValues,
  comparesFiles,
  defaults,
  featureScore,
  fileNotes,
  fitScore,
  gradeColumns,
  gradeNotesMarkdown,
  gradeCoverage,
  featuresText,
  gradesMarkdown,
  gradeText,
  originalValues,
  outsideOverall,
  overallValue,
  overallWeights,
  type RankingRows,
  rankApps,
  rankingNote,
  unrankedNote,
  waitingFor,
  weightsText,
} from "./store-scoring";

function render(ui: ReactNode, locale: "en-US" | "fr-FR" = "en-US") {
  return testingRender(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale={locale}>
      {ui}
    </AgentNativeI18nProvider>,
  );
}

afterEach(cleanup);

// oracle-change: PhotoCraft has a template count and no letter now. These checks need an app with a letter, so they keep its earlier one.
vi.mock(
  "../../../scripts/store-evidence/file-grades.json",
  async (importOriginal) => {
    const { default: grades } = await importOriginal<{
      default: Record<string, object>;
    }>();
    return {
      default: {
        ...grades,
        photoshop: {
          ...grades.photoshop,
          total: 22,
          passed: { PhotoCraft: 17 },
          note: "Graded on 22 small sample files.",
        },
      },
    };
  },
);

const row = benchmarkRows().find((entry) => entry.id === "photocraft");
const app = alternatives
  .find((guide) => guide.slug === "photoshop")
  ?.apps.find((entry) => entry.id === "photocraft");
assert.isDefined(row);
assert.isDefined(app);

const full: RankingRows[number] = {
  ...row,
  reasons: {},
  performance: 83,
  feedback: 51,
};
const photoshop = (feedback: number | null, reasons: GradeReasons = {}) =>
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
      reasons,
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

it("wraps a price between words and after hyphens, but never inside an amount", () => {
  const view = render(
    <GradeTable
      products={["Adobe Illustrator", "DataGrip"].map((name) =>
        originalGrades(name, name, "", undefined, "reports"),
      )}
    />,
  );
  const words = (name: string) => {
    const line = view.getByRole("rowheader", { name }).closest("tr");
    const price = line?.querySelector('a[href="#prices"]');
    const parts = [...(price?.querySelectorAll(".whitespace-nowrap") ?? [])];
    expect(price?.textContent).toBe(prices[name]?.label);
    return parts.map((part) => part.textContent);
  };
  expect(words("Adobe Illustrator")).toEqual(["$22.99/mo"]);
  expect(words("DataGrip")).toEqual([
    "Free",
    "for",
    "non-",
    "commercial",
    "use",
  ]);
});

it("colors every price by one rule, and customization beside it", () => {
  const uncolored = Object.values(prices).flatMap((price) =>
    price && !priceGrade(price.label) ? [price.label] : [],
  );
  expect(uncolored).toEqual(["Unavailable"]);
  const colors = {
    Free: "A",
    "Free tier": "A",
    "$11.99/mo": "C",
    "$19.99/mo": "C",
    "$20/mo": "D",
    "$129.99/yr": "C",
    "$240/yr": "D",
    "$2,095/yr": "D",
    "$99 once": "C",
    "$100 once": "D",
  };
  for (const [label, color] of Object.entries(colors))
    expect([label, priceGrade(label)]).toEqual([label, color]);
  const view = render(
    <GradeTable
      products={["Adobe Lightroom", "LightCraft"].map((name) =>
        originalGrades(name, name, "", undefined, "reports"),
      )}
    />,
  );
  const classes = (name: string) =>
    ["#prices", "#customization"].map(
      (href) =>
        view
          .getByRole("rowheader", { name })
          .closest("tr")
          ?.querySelector(`a[href="${href}"]`)
          ?.className.match(/emerald|amber|rose/)?.[0],
    );
  expect(classes("Adobe Lightroom")).toEqual(["amber", "amber"]);
  expect(classes("LightCraft")).toEqual(["emerald", "emerald"]);
});

it("knows when every category that counts is graded", () => {
  // oracle-change: A page shows an unfinished score too, so “complete” now says who gets a letter.
  expect(guideScore(full).complete).toBe(true);
  // oracle-change: User feedback no longer counts toward Overall, so an app can have an overall grade without it.
  expect(guideScore({ ...full, feedback: null }).complete).toBe(true);
  // oracle-change: Performance no longer counts toward Overall, so an app can have an overall grade without it too.
  expect(guideScore({ ...full, performance: null }).complete).toBe(true);
  for (const missing of [{ features: null }, { slug: "miro" }])
    expect(guideScore({ ...full, ...missing }).complete).toBe(false);
  // oracle-change: The other grades that count make an Overall without Features.
  expect(guideScore({ ...full, features: null })).toMatchObject({
    complete: false,
    waiting: ["Features"],
  });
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
    // oracle-change: Missing cells name the reason, without a grade.
    [
      "Not tested",
      "Not tested",
      "Not tested",
      "Not tested",
      "Not tested",
      // oracle-change: The public label describes what we could verify.
      "Couldn’t check",
    ],
  );
});

it.each(["guide", "review"])(
  "shows an explicit Not graded file result on the %s and in its text copy",
  (page) => {
    const sentence = "We checked the files but did not assign a grade.";
    const original = photoshop(null, {
      Compatibility: { status: "Not graded", sentence },
    });
    const alternative = appGrades(
      app,
      "PhotoCraft",
      full,
      undefined,
      "reports",
    );
    const products =
      page === "guide" ? [original, alternative] : [alternative, original];
    const view = render(
      <GradeTable
        products={products}
        panels={
          page === "review"
            ? (product) => gradePanels({ product, products })
            : undefined
        }
      />,
    );
    const column = gradeColumns.indexOf("Compatibility");
    expect(cells(view, original.name).at(column)).toContain("Not graded");
    const label = "Compatibility (Adobe Photoshop):";
    expect(view.getByText(label).parentElement?.textContent).toBe(
      label + " " + sentence,
    );

    const coverage = gradeCoverage(products);
    expect(gradesMarkdown(original, coverage.shown)).toContain(
      "- Compatibility · Not graded",
    );
    expect(gradeNotesMarkdown(coverage)).toContain(
      "**" + label + "** " + sentence,
    );
  },
);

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

/** PhotoCraft on a page, with some of its answers changed. */
const graded = (change: Partial<typeof full>) =>
  appValues(guideScore({ ...full, ...change }));
const overallLine = (product: ReturnType<typeof graded>) =>
  gradesMarkdown(product, [true]).join();

// oracle-change: An unfinished score has its letter too. The details say what’s missing.
it("gives an unfinished score its letter, and says what it’s missing", () => {
  const unfinished = graded({
    slug: "miro",
    features: 90,
    whyMissing: { Compatibility: "We can’t open its files." },
  });
  // oracle-change: PhotoCraft has fewer than six full months, leaving Features alone.
  const reason =
    "Compatibility isn’t graded. We can’t open its files. This score comes from its features grade alone.";
  // oracle-change: With one grade left, the sentence names it.
  expect(overallLine(unfinished)).toBe("- Overall · A · 90/100. " + reason);
  const product = {
    ...appGrades(app, "PhotoCraft", full, undefined, "reports"),
    ...unfinished,
    name: "PhotoCraft",
    cells: unfinished.cells.map((cell) => ({ ...cell, href: "scoring" })),
  };
  const products = [photoshop(null), product];
  for (const panels of [
    undefined,
    (item: typeof product | ReturnType<typeof photoshop>) =>
      gradePanels({ product: item, products }),
  ]) {
    const view = render(<GradeTable products={products} panels={panels} />);
    const cell = cells(view, "PhotoCraft").at(0);
    // oracle-change: The Development details may say “so far” about a short record. The score itself never does.
    expect(cell).not.toContain("so far");
    expect(view.container.querySelector("details")?.textContent).toContain(
      "Overall (PhotoCraft): Only features count for now, so the score can still change.",
    );
    expect(cell).toMatch(/^PhotoCraft Overall A90/);
    expect(cell).toContain(reason);
    cleanup();
  }
  const panel = gradePanels({ product, products }).at(0)?.panel;
  const text = render(<>{panel}</>).container.textContent;
  expect(text).toContain("How PhotoCraft’s score adds up for now");
  expect(text).toContain("Features100% of the scoreA90");
  // oracle-change: Use typographic apostrophes in grade labels and reasons.
  expect(text).toContain("CompatibilityCan’t test yet");
  // oracle-change: PhotoCraft has a Development grade now, but its record is too short to count.
  expect(text).toContain("DevelopmentNot counted yetA100");
});

it("excludes incomplete Office release histories on guides and their reviews", () => {
  const expected = new Map([
    // oracle-change: Printing and Word files are new confirmed features, so Overall is 97.4.
    ["Microsoft Word", "97.4"],
    ["Microsoft Excel", "100"],
    // oracle-change: Three everyday rows are new and confirmed, so Features is 14 of 15 and Overall 95.6.
    ["Microsoft PowerPoint", "95.6"],
    ["Microsoft OneNote", "81.6"],
    ["Microsoft Outlook", "78.1"],
  ]);
  let checked = 0;
  for (const guide of alternatives) {
    const score = expected.get(guide.name);
    if (!score) continue;
    for (const review of [
      undefined,
      ...reviews.filter((r) => r.original === guide.slug),
    ]) {
      const { originalScores } = guideScores(guide, review);
      const product = originalValues(originalScores);
      expect(originalScores.development).toBeNull();
      expect(product.cells.at(-1)?.reason?.status).toBe("No public record");
      expect(gradeText(product.cells.at(-1) ?? { value: null })).toBe(
        "Couldn’t check",
      );
      // oracle-change: Without a Features grade, Overall comes from the app’s own file format, if it has one.
      const withheld = originalScores.features === null;
      expect(product.overall === null ? null : display(product.overall)).toBe(
        withheld ? null : score,
      );
      expect(withheld || Boolean(product.pending)).toBe(
        withheld ||
          ["Microsoft OneNote", "Microsoft Outlook"].includes(guide.name),
      );
      expect(
        originalValues({ ...originalScores, features: null }).overall,
      ).toBe(product.cells.at(1)?.value ?? null);
      checked++;
    }
  }
  expect(checked).toBe(13);
});

it("keeps a checked zero and its release note beside the grade", () => {
  for (const [app, expected] of [
    // oracle-change: The release note uses a typographic apostrophe.
    ["SVG-Edit", "D · 0/100. SVG-Edit’s release list"],
    ["drawDB", "D · 8.3/100. November 2026"],
  ] as const) {
    const product = graded({ app });
    expect(product.cells.at(-1)?.reason).toBeUndefined();
    expect(gradesMarkdown(product, Array(6).fill(true)).join(" ")).toContain(
      expected,
    );
  }
});

// oracle-change: Steve approved showing Overall from the first grade that counts, on December 24, 2026. Our own apps, unfinished file tests and a missing Features grade no longer hold it back.
it("shows an Overall from the first grade that counts", () => {
  const page = { slug: "miro", features: 90 };
  const note = (...products: ReturnType<typeof graded>[]) =>
    gradeNotesMarkdown(gradeCoverage(products));
  const own = graded({ ...page, app: "Agent-Native Clips" });
  const files = graded({ ...page, app: "Zettlr", slug: "typora" });
  const releases = graded({ ...page, app: "LibreCAD", features: null });
  for (const product of [own, files]) expect(product.overall).not.toBeNull();
  expect(overallLine(own)).toMatch(/^- Overall · [A-D] · /);
  expect(gradeCoverage([own]).shown[0]).toBe(true);
  // LibreCAD has only its release history here, which isn’t enough.
  expect(releases.overall).toBeNull();
  // MaterialCraft came out too recently for its releases to count.
  const none = graded({ ...page, app: "MaterialCraft", features: null });
  expect(none.overall).toBeNull();
  expect(overallLine(none)).toBe("- Overall · Not tested");
  expect(gradeCoverage([none]).shown[0]).toBe(false);
  expect(note(none)).toContain(
    "MaterialCraft doesn’t have a features or file compatibility grade yet, so it has no overall score.",
  );
  // One app with a score brings the column, the original included.
  const original = originalValues({
    features: 90,
    performance: null,
    feedback: null,
    development: 80,
    compares: false,
  });
  expect(gradeCoverage([original, none]).shown[0]).toBe(true);
});

it("gives every app and original with a grade that counts an Overall", () => {
  let checked = 0;
  for (const guide of alternatives)
    for (const review of [
      undefined,
      ...reviews.filter(({ original }) => original === guide.slug),
    ]) {
      const { rows, originalScores } = guideScores(guide, review);
      for (const product of [
        originalValues(originalScores),
        ...rows.map((item) => appValues(guideScore(item))),
      ]) {
        const counts = [0, 1].some((i) => product.cells.at(i)?.value != null);
        expect([guide.slug, product.name, product.overall !== null]).toEqual([
          guide.slug,
          product.name,
          counts,
        ]);
        // A file count without a letter says it isn’t part of that Overall.
        const files = product.cells.at(1);
        const uncounted = Boolean(files?.note) && files?.value == null;
        expect([
          guide.slug,
          product.name,
          files?.note?.endsWith(outsideOverall) ?? false,
        ]).toEqual([guide.slug, product.name, uncounted && counts]);
        checked++;
      }
    }
  expect(checked).toBeGreaterThan(200);
  const rows = benchmarkRows();
  const { ranked, ungraded } = rankApps(rows.map(guideScore));
  // oracle-change: Brave and Umami lost their Features grades, so Development alone isn’t enough for an Overall.
  expect(ungraded).toEqual(["Brave", "Umami", "VS Code (OSS)"]);
  // oracle-change: Three apps have no Overall now, not one.
  expect(ranked).toHaveLength(rows.length - 3);
  for (const { rank, score } of ranked) {
    expect(rank).not.toBeNull();
    expect(score).not.toBeNull();
  }
});

it("gives a file count without a letter no weight", () => {
  const guide = alternatives.find(({ slug }) => slug === "acrobat");
  assert.isDefined(guide);
  const item = guideScores(guide).rows.find(({ id }) => id === "onlyoffice");
  assert.isDefined(item);
  const without = fitScore({ ...item, compatibility: undefined }, defaults);
  const counted = fitScore(
    {
      ...item,
      compatibility: { passed: 0, total: 0, label: "", note: "23 of 23 PDFs." },
    },
    defaults,
  );
  expect(counted.score).not.toBeNull();
  expect(counted.score).toBe(without.score);
  expect(guideScore(item).score).toBe(without.score);
});

it("gives the same page data the same Overall in the ranking and on the page", () => {
  const { ranked } = rankApps(benchmarkRows().map(guideScore));
  expect(ranked.length).toBeGreaterThan(40);
  for (const row of ranked) {
    const guide = alternatives.find(({ slug }) => slug === row.slug);
    assert.isDefined(guide);
    const review = reviews.find(
      ({ id, original }) => id === row.id && original === row.slug,
    );
    const pages = [
      guideScores(guide).rows.find(({ id }) => id === row.id),
      review && reviewReport(review).score,
    ].filter((entry) => entry !== undefined);
    expect(pages.length).toBeGreaterThan(0);
    // oracle-change: Every score has a letter, finished or not. No ranked app is on hold any more.
    const shown =
      letterGrade(row.score ?? 0) + " · " + display(row.score) + "/100";
    for (const page of pages)
      expect([
        row.app,
        gradeText(overallValue(appValues(guideScore(page)))),
      ]).toEqual([row.app, shown]);
  }
});

it("counts a category that doesn’t apply as complete, not as missing", () => {
  const chat = { ...full, app: "PhotoCraft", slug: "chatgpt" };
  expect(guideScore(chat)).toMatchObject({
    compares: false,
    score: expect.any(Number),
  });
  // oracle-change: Without its file grade the score is “so far”, not missing.
  expect(guideScore({ ...chat, slug: "miro" }).complete).toBe(false);
});

// oracle-change: An empty column is left out until the first alternative has a grade in it. The original’s own grade is enough only for Overall and User feedback.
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
  // oracle-change: Overall is there as soon as one app has a score, “so far” or not.
  // oracle-change: Photoshop’s user feedback grade is enough to show that column.
  expect(headers(empty)).toEqual([
    "Overall",
    "Features",
    "User feedback",
    "Development",
  ]);
  // oracle-change: The User feedback column is on show, so PhotoCraft says it has no grade there.
  expect(cells(empty, "PhotoCraft").at(2)).toBe("Not tested");
  expect(
    empty.getByText(
      // oracle-change: Some of these tests aren’t planned, so the line no longer says “yet”.
      // oracle-change: PhotoCraft has a score “so far”, so Overall isn’t in this list.
      // oracle-change: User feedback has its own column now, so only the two hidden grades are named.
      // oracle-change: The note says what the hidden compatibility grade adds to Photoshop’s Overall.
      "Only Adobe Photoshop has compatibility and performance grades. Its compatibility counts as 100 toward its overall grade. User feedback doesn’t count toward the overall grade yet.",
    ),
  ).toBeTruthy();
  cleanup();
  // Each column comes back with its first grade.
  expect(headers(table({ performance: null, feedback: null }))).toEqual([
    "Overall",
    "Features",
    "Compatibility",
    // oracle-change: Photoshop’s user feedback grade is enough to show that column.
    "User feedback",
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
  expect(cells(mixed, "Another app").at(3)).toBe("Not tested");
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
  // oracle-change: The original gets a score “so far” too, by the same rule.
  expect(originalValues(scores)).toMatchObject({
    overall: expect.closeTo((80 * 40 + 100 * 10) / 50),
    pending: { waiting: ["Compatibility"] },
  });
  const standard = standardFor("photoshop", "Adobe Photoshop");
  expect(standard).toBe(
    "PSD is Photoshop’s own format, so it’s the standard we compare the others with. We didn’t measure it.",
  );
  // It counts as 100, and the other grades are still needed for a letter.
  const own = originalValues({ ...scores, standard }, overallWeights([]));
  expect(own.overall).toBeCloseTo(32 + 20 + 18 + 10 + 6);
  expect(own.pending).toBeUndefined();
  // oracle-change: Features and Compatibility suffice when Development is excluded.
  expect(
    originalValues({ ...scores, standard, development: null }).pending,
  ).toBeUndefined();
  expect(
    originalValues({ ...scores, compares: false, development: null }),
  ).toMatchObject({ overall: 80, pending: { waiting: [] } });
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
  // oracle-change: The table shows only the letter. Its reason is a tap away and under the table.
  expect(cell).not.toContain("Sets the standard");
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
  expect(comparedFiles.audition).toEqual({ format: "WAV", own: false });
  expect(standardFor("audition", "Adobe Audition")).toBeUndefined();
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
  // oracle-change: A missing grade makes the score “so far”, not empty.
  expect(fitScore(silent, on).complete).toBe(false);
  // oracle-change: Development is excluded for PhotoCraft. Features and files keep their 40 : 20 ratio.
  const [features = 0, files = 0] = measured.values.map((value) => value ?? 0);
  const expected = (features * 4 + files * 2) / 6;
  expect(fitScore(silent, off).score).toBeCloseTo(expected);
  expect(fitScore(measured, off).score).toBeCloseTo(expected);
  // The grades themselves still show, and every other category is still needed.
  expect(fitScore(measured, off).values.slice(2)).toEqual([83, 100, 51]);
  // oracle-change: Files are the only grade left that counts.
  expect(fitScore({ ...silent, features: null }, off).score).toBeCloseTo(files);

  const original = {
    features: 100,
    performance: null,
    feedback: null,
    development: 90,
    compares: false,
  };
  // oracle-change: A missing grade makes the score “so far”, not empty.
  expect(originalValues(original, on).pending?.waiting).toEqual([
    "Performance",
    "User feedback",
  ]);
  expect(originalValues(original, off).overall).toBeCloseTo(98);

  // oracle-change: The page names what an unfinished score is missing, in the ranking’s words.
  const gap = (weights: typeof on) =>
    gradesMarkdown(appValues(fitScore(silent, weights)), [true]).join();
  expect(gap(on)).toContain(
    "/100. Performance and user feedback aren’t graded. This score is a weighted average of its other grades that count.",
  );
  expect(gap(overallWeights(["User feedback"]))).toContain(
    "/100. Performance isn’t graded. This score is a weighted average of its other grades that count.",
  );
  expect(weightsText([])).toMatch(
    // oracle-change: Extension support counts under Features, so only files are named here.
    // oracle-change: A Features or file compatibility grade is enough for a score now.
    // oracle-change: An unfinished score has a letter, and the text says it can change.
    // oracle-change: A Development grade from a short record shows, but doesn’t count yet.
    /^Features count for 40%, file compatibility for 20%, performance for 20%, development for 10% and user feedback for 10%\. An app needs a features or file compatibility grade to get a score\. When we can’t grade development, or an app has fewer than six full months on record, the other grades share its weight in the same proportions\. When another grade that counts is missing, the score leaves it out in the same way and can still change\./,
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
  // oracle-change: PhotoCraft has a Development grade now, but its record is too short to count.
  expect(text("Overall")).toContain("DevelopmentNot counted yetA100");
  expect(text("Overall")).not.toMatch(/User feedback|Performance/);
  for (const name of ["Performance", "User feedback"])
    expect(text(name)).toContain(
      name + " doesn’t count toward the overall grade yet.",
    );
  expect(text("Development")).not.toContain("overall grade");
  // oracle-change: Performance no longer counts toward Overall either.
  expect(weightsText()).toMatch(
    // oracle-change: Extension support counts under Features, so only files are named here.
    /^Features count for 57%, file compatibility for 29% and development for 14%\. Performance and user feedback don’t count toward the overall grade yet\. Too few apps have a speed grade to count it\./,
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
  ) => ({
    ...full,
    // oracle-change: Keep Development at 100 with a full year of evidence.
    app: "Brave",
    id: name,
    original: name,
    features,
    compatibility:
      files === null ? undefined : { passed: files, total: 100, label: "" },
  });
  const rows = [
    entry("complete", 80, 60),
    entry("tied", 80, 60),
    entry("unfinished", 90, null),
    entry("unchecked", null, 100),
    { ...entry("nothing", null, null), app: "MaterialCraft" },
  ];
  const places = (...weights: Parameters<typeof rankApps>[1][]) =>
    rankApps(rows, ...weights).ranked.map(({ id, rank }) => [id, rank]);
  const result = rankApps(rows);
  // oracle-change: One grade that counts is enough for a place, so “unchecked” ranks on its files and releases.
  expect(places()).toEqual([
    ["unchecked", 1],
    ["unfinished", 2],
    ["complete", 3],
    ["tied", 3],
  ]);
  // 90 × 40 and 100 × 10, over the 50 those two grades weigh.
  expect(result.ranked.at(1)).toMatchObject({
    // oracle-change: “score” is the number on show, finished or not.
    score: 92,
    complete: false,
    waiting: ["Compatibility"],
  });
  expect(result.ranked.at(2)?.score).toBeCloseTo((3200 + 1200 + 1000) / 70);
  expect(result.ungraded).toEqual(["MaterialCraft"]);
  expect(rankingNote(result)).toBe(
    "When a grade that counts is missing, the overall score can still change.",
  );
  // oracle-change: Only an app without any grade that counts has no place.
  expect(unrankedNote({ ...result, ungraded: ["A", "B"] })).toBe(
    "Not ranked yet: A and B don’t have a features or file compatibility grade yet, so they have no overall score.",
  );
  expect(unrankedNote({ ...result, ungraded: [] })).toBeUndefined();
  // All the weight on a grade it doesn’t have leaves an app nothing to rank on.
  expect(places([0, 100, undefined, 0, undefined])).toEqual([
    ["unchecked", 1],
    ["complete", 2],
    ["tied", 2],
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
    // oracle-change: Brave has a full year of dated releases.
    { ...guideScore(full), app: "Brave", features: 87.5, slug: "chatgpt" },
    defaults,
  );
  expect(display(even.score)).toBe("90");
  expect(letterGrade(even.score ?? 0)).toBe("A");
});

it("shows User feedback when only the original has that grade, and says why the other has none", () => {
  const product = (
    name: string,
    feedback: number | null,
    // oracle-change: One rule for every app leaves one reason.
    gap?: "few",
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
  // oracle-change: A missing feedback grade is explained even beside a graded original.
  const few = graded({
    feedback: null,
    feedbackGap: "few",
    reasons: {
      "User feedback": {
        status: "Too few reports",
        sentence: "There are too few reports.",
      },
    },
  });
  expect(gradeNotesMarkdown(gradeCoverage([original, few]))).toContain(
    "**User feedback (PhotoCraft):**",
  );
  // Either app’s grade shows the column. Without one, it stays out.
  const column = (...apps: ReturnType<typeof product>[]) =>
    gradeCoverage(apps).shown[4];
  expect(column(original, product("Compositor", null, "few"))).toBe(true);
  const ungraded = product("Photoshop", null, "few", true);
  expect(column(ungraded, product("PhotoCraft", 70))).toBe(true);
  expect(column(ungraded, product("Compositor", null, "few"))).toBe(false);
});

it("shows ungraded user feedback from the first reports on", () => {
  const product = appGrades(
    app,
    "PhotoCraft",
    { ...full, feedback: null },
    undefined,
    "reports",
  );
  const feedback = (positive: number) => {
    cleanup();
    const view = render(
      <PreviewGrades
        product={product}
        products={[product]}
        reports={{
          name: "PhotoCraft",
          love: "",
          miss: "",
          href: "",
          sources: [{ label: "Reddit", href: "", counts: [positive, 5, 5] }],
        }}
      />,
    );
    return view.container.textContent;
  };
  // oracle-change: Steve approved showing the counts from the first report on, on December 24, 2026.
  expect(feedback(9)).toContain("User feedbackNot tested");
  expect(feedback(9)).toContain("19 reports");
  expect(feedback(10)).toContain("20 reports");
});

// oracle-change: Reasons now cover individual cells as well as empty columns.
it("explains every missing guide and review grade and clears the reason when a grade arrives", () => {
  for (const guide of alternatives) {
    for (const review of [
      undefined,
      ...reviews.filter((r) => r.original === guide.slug),
    ]) {
      const { originalScores, rows } = guideScores(guide, review);
      for (const product of [
        originalValues(originalScores),
        ...rows
          .filter((row) => !review || row.id === review.id)
          .map((row) => appValues(guideScore(row))),
      ]) {
        for (const cell of [overallValue(product), ...product.cells]) {
          // oracle-change: Sources that disagree no longer withhold a letter, so no cell shows a count for it.
          const needsReason = cell.value == null;
          expect(cell.reason !== undefined).toBe(needsReason);
          expect(Boolean(cell.reason?.status)).toBe(needsReason);
          expect(
            cell.reason?.sentence === undefined ||
              cell.reason.sentence.endsWith("."),
          ).toBe(true);
        }
      }
    }
  }
  const reasons = {
    Performance: {
      status: "Not tested" as const,
      sentence: "We need comparable timings.",
    },
  };
  const first = graded({ performance: null, reasons });
  const second = graded({ app: "Compositor", performance: null, reasons });
  const notes = gradeNotesMarkdown(gradeCoverage([first, second]));
  expect(notes.match(/We need comparable timings\./g)).toHaveLength(1);
  expect(notes).toContain("**Performance:**");
  const products = [
    appGrades(
      app,
      "PhotoCraft",
      {
        ...full,
        performance: null,
        reasons,
        feedbackSource: "All 64 reports come from one source.",
      },
      undefined,
      "reports",
    ),
  ];
  const view = render(<GradeTable products={products} />);
  expect(view.getByText("Performance:").parentElement?.textContent).toBe(
    "Performance: We need comparable timings.",
  );
  // oracle-change: The source is under the table, not in it.
  const source = view.getByText("All 64 reports come from one source.");
  expect(source.textContent).toBe(
    "User feedback: All 64 reports come from one source.",
  );
  expect(source.closest("details")?.open).toBe(false);
  const timed = graded({ performance: 0, reasons });
  expect(timed.cells[2]?.reason).toBeUndefined();
  expect(gradeNotesMarkdown(gradeCoverage([timed, second]))).toContain(
    "**Performance (Compositor):**",
  );
});

// oracle-change: Count distinct explanations, including those for hidden columns.
// oracle-change: The table stands alone. Everything about its grades is in one fold below it.
it("keeps every explanation in one fold under the table", () => {
  const products = Array.from({ length: 5 }, (_, index) => {
    const name = "App " + index;
    const product = photoshop(51);
    const sentence = "We haven't checked " + name + ".";
    return {
      ...product,
      name,
      listed: name,
      cells: product.cells.map((cell, column) =>
        column === 1 || column === 2
          ? {
              ...cell,
              reason: {
                status: "Not tested" as const,
                sentence: column === 1 ? sentence : sentence.replace("'", "’"),
              },
            }
          : cell,
      ),
    };
  });
  const scored = appGrades(
    app,
    "PhotoCraft",
    { ...full, slug: "miro" },
    undefined,
    "reports",
  );
  const view = render(<GradeTable products={[scored, ...products]} />);
  const fold = view.getByText("About these grades").closest("details");
  expect(fold?.open).toBe(false);
  expect(fold?.textContent).toContain(
    "Compatibility (App 0) and Performance (App 0): We haven’t checked App 0.",
  );
  expect(fold?.textContent).toContain("We haven’t checked App 4.");
  expect(fold?.textContent).toContain("so the score can still change");
  expect(fold?.nextElementSibling).toBeNull();
  expect(
    gradeNotesMarkdown(gradeCoverage([scored, ...products])).match(
      /We haven’t checked App 0/g,
    ),
  ).toHaveLength(1);
});

it("says which grades only the original has, since they count toward its score", () => {
  const original = originalValues({
    name: "Figma",
    features: 90,
    performance: null,
    feedback: null,
    development: 100,
    compares: true,
    standard: "It made the format.",
  });
  const app = graded({ slug: "miro" });
  const note = (from: typeof original) => gradeCoverage([from, app]).note;
  expect(original.pending).toBeUndefined();
  expect(gradeCoverage([original, app]).shown[2]).toBe(false);
  // oracle-change: The note says how the hidden grade counts toward Overall.
  expect(note(original)).toContain(
    "Only Figma has a compatibility grade. It sets the standard, so it counts as 100 toward its overall grade.",
  );
  expect(note(original)).not.toContain("ompatibility isn’t graded");
  // The first alternative with the grade brings the column back.
  const tested = gradeCoverage([original, graded({})]);
  expect(tested.shown[2]).toBe(true);
  expect(tested.note).not.toContain("Only Figma");
});

it.each([
  // Without a features grade the original has no Overall.
  {
    features: null,
    standard: true,
    performance: null,
    says: "Only Figma has a compatibility grade, because it sets the standard for its own files.",
  },
  {
    features: 90,
    standard: false,
    performance: null,
    says: "Only Figma has a compatibility grade. Its 95 out of 100 counts toward its overall grade.",
  },
  {
    features: null,
    standard: false,
    performance: null,
    says: "Only Figma has a compatibility grade.",
  },
  {
    features: 90,
    standard: true,
    performance: 80,
    says: "Only Figma has compatibility and performance grades. Its compatibility counts as 100 toward its overall grade.",
  },
  {
    features: 90,
    standard: false,
    performance: 80,
    says: "Only Figma has compatibility and performance grades. Its compatibility counts as 95 toward its overall grade.",
  },
  {
    features: null,
    standard: true,
    performance: 80,
    says: "Only Figma has compatibility and performance grades.",
  },
])(
  "explains a compatibility grade only the original has: $says",
  ({ features, standard, performance, says }) => {
    const original = originalValues({
      name: "Figma",
      features,
      performance,
      feedback: null,
      development: 100,
      compares: true,
      ...(standard
        ? { standard: "It made the format." }
        : { compatibility: { passed: 19, total: 20, label: "Files" } }),
    });
    const app = graded({ slug: "miro", performance: null, feedback: null });
    const { note = "" } = gradeCoverage([original, app]);
    // The next sentence is about something else.
    const [sentence] = note.split(/ (?=User feedback|Performance|When|We )/);
    expect(sentence).toBe(says);
  },
);

it("doesn’t wait for grades of a product that’s no longer available", () => {
  const arc = originalValues({
    name: "Arc",
    features: null,
    performance: null,
    feedback: null,
    development: null,
    compares: false,
    discontinued: true,
  });
  expect(arc.pending).toBeUndefined();
  expect(arc.cells[3]?.reason?.status).not.toBe("No longer available");
  expect(overallLine(arc)).toBe("- Overall · No longer available");
  const zen = graded({ slug: "arc" });
  expect(gradeCoverage([arc, zen]).note ?? "").not.toContain("Arc");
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
    note: "Graded on 20 themes.",
    passed: { Zettlr: 7, StackEdit: 0 },
    instead: { StackEdit: "No way to open Typora themes" },
  };
  expect(fileGrade("typora", "Zettlr", { typora })).toEqual({
    passed: 7,
    total: 20,
    label: "Files",
    note: "Graded on 20 themes.",
  });
  // None is a result too, not a missing one.
  expect(fileGrade("typora", "StackEdit", { typora })).toMatchObject({
    passed: 0,
    // We tried none of the files, so the note about them stays away.
    note: undefined,
    instead: "No way to open Typora themes",
  });
  expect(fileGrade("typora", "MarkText", { typora })).toBeUndefined();
  // oracle-change: the scope sentence is now the note shown with the grade,
  // and the per-app fact moves to detail.
  expect(fileGrade("audition", "Audacity")).toMatchObject({
    passed: 20,
    total: 20,
    note: "Graded on 20 five-second recordings from one published collection. They don’t show how longer or multitrack projects open.",
    detail:
      "Audacity’s copies had very faint noise added outside the part we edited, too small to see in Audition’s normal view.",
  });
  expect(fileGrade("audition", "SoundCraft")).toMatchObject({
    passed: 20,
    total: 20,
    note: "Graded on 20 five-second recordings from one published collection. They don’t show how longer or multitrack projects open.",
    detail:
      "SoundCraft saves 16-bit recordings as 24-bit files, so the copies are larger.",
  });
  expect(fileGrade("audition", "Adobe Audition")).toMatchObject({
    passed: 20,
    total: 20,
    note: "Graded on 20 five-second recordings from one published collection. They don’t show how longer or multitrack projects open.",
    detail:
      "Audition added very faint noise inside the part we edited and faded the change in and out at its edges. Nothing else in the recordings changed.",
  });
  // A result only counts on the guide it was tested for.
  // oracle-change: PdfCraft has a file count without a grade now, so SoundCraft’s Audition result above shows this.
  expect(fileGrade("excel", "SoundCraft")).toBeUndefined();
  expect(fileGrade("acrobat", "PdfCraft")).toMatchObject({
    total: 0,
    note: expect.stringContaining("In 10 the pages looked right"),
  });
  // oracle-change: GridCraft has a new Excel result.
  expect(fileGrade("excel", "GridCraft")).toMatchObject({
    passed: 6,
    total: 20,
  });
});

// oracle-change: Steve approved an Overall from any grade that counts, on December 24, 2026.
it("gives an overall score without a features grade, and none without any grade", () => {
  const measured = guideScore(full);
  expect(fitScore(measured, defaults).score).not.toBeNull();
  expect(fitScore({ ...measured, features: null }, defaults)).toMatchObject({
    score: measured.values.at(1),
    waiting: ["Features"],
  });
  expect(
    fitScore(
      { ...measured, features: null, compatibility: undefined },
      defaults,
    ).score,
  ).toBeNull();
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

// oracle-change: The source moved from the table to the details under it.
it("names the sole source under the table and beside the grade in Markdown", () => {
  const feedbackSource = "All 64 reports come from Hacker News.";
  const product = appGrades(
    app,
    "PhotoCraft",
    { ...full, feedbackSource },
    undefined,
    "reports",
  );
  const view = render(<GradeTable products={[product]} />);
  expect(view.container.querySelector("table")?.innerHTML).not.toContain(
    feedbackSource,
  );
  expect(view.getByText(feedbackSource).closest("details")).toBeTruthy();
  expect(gradesMarkdown(product, Array(6).fill(true))).toContain(
    "- User feedback · C · 51/100. " + feedbackSource,
  );
  expect(
    gradesMarkdown(appValues(guideScore(full)), Array(6).fill(true)).join(" "),
  ).not.toContain(feedbackSource);
});

it("says once which files a letter comes from", () => {
  const files = { passed: 9, total: 10, label: "Files" };
  const graded = (name: string, note?: string) => ({
    ...appValues(
      fitScore(
        { ...full, app: name, compatibility: { ...files, note } },
        defaults,
      ),
    ),
    name,
  });
  const note = "Graded on ten small files.";
  // One note for the set, and an app’s own remark only in its panel.
  expect(
    fileGrade("sample", "One", {
      sample: { ...files, passed: { One: 9 }, note, notes: { One: "Remark." } },
    }),
  ).toMatchObject({ note, detail: "Remark." });
  const pair = [graded("One", note), graded("Two", note), graded("Three")];
  expect(fileNotes(pair)).toEqual(["One and Two: graded on ten small files."]);
  expect(gradeNotesMarkdown(gradeCoverage(pair))).toContain(
    "One and Two: graded on ten small files.",
  );
  // A review has one app beside the original, so it needs no name.
  expect(fileNotes([graded("One", note)])).toEqual([note]);
  expect(fileNotes([graded("Three")])).toEqual([]);
  const view = render(
    <GradeTable
      products={[
        photoshop(null),
        appGrades(app, "PhotoCraft", full, undefined, "reports"),
      ]}
    />,
  );
  expect(view.getByText(/^Graded on 22 small sample files/)).toBeTruthy();
});

it("shows a count as openly as a letter, without grading it", () => {
  const count =
    "0 of 20 projects opened correctly. We made the projects ourselves.";
  const sample = {
    label: "Projects",
    total: 20,
    passed: {},
    counts: { One: count },
  };
  const compatibility = fileGrade("sample", "One", { sample });
  expect(fileGrade("sample", "Two", { sample })).toBeUndefined();
  const counted = {
    ...appValues(fitScore({ ...full, app: "One", compatibility }, defaults)),
    name: "One",
  };
  const [, cell] = counted.cells;
  assert.isDefined(cell);
  // oracle-change: The page says that the count doesn’t change the Overall beside it.
  const note = count + " " + outsideOverall;
  expect(cell).toMatchObject({ value: null, note });
  expect(gradeText(cell)).toBe("Not graded");
  expect(fileNotes([counted])).toEqual([note]);
  const other = { ...appValues(fitScore(full, defaults)), name: "Two" };
  expect(gradeNotesMarkdown(gradeCoverage([counted, other]))).toContain(
    "One: " + note,
  );
});

it("grades an original from at least 20 results and shows its evidence once", () => {
  const guide = alternatives.find(({ slug }) => slug === "audition");
  assert.isDefined(guide);
  const { originalScores, rows } = guideScores(guide);
  const result = originalScores.compatibility;
  assert.isDefined(result);
  const product = originalGrades(
    guide.name,
    guide.name,
    "",
    originalScores,
    "reports",
  );
  expect(product.cells.at(1)?.standard).toBeUndefined();
  // oracle-change: One of Audition’s 15 features isn’t confirmed, so Features is 93.3 and Overall 95.6.
  expect(gradesMarkdown(product, [true, false, true])).toEqual([
    "- Overall · A · 95.6/100",
    "- Compatibility · A · 100/100",
  ]);
  const panel = gradePanels({
    product,
    products: [product],
    results: rows,
  }).find(({ label }) => label === "Compatibility")?.panel;
  const text = render(<>{panel}</>).container.textContent;
  expect(text).toContain("20 of 20");
  expect(text).toContain(
    "Audition added very faint noise inside the part we edited",
  );
  expect(text.match(/Graded on 20/g)).toHaveLength(1);

  const score = (passed: number, total: number) =>
    originalValues({
      ...originalScores,
      compatibility: { ...result, passed, total },
    }).cells.at(1)?.value;
  expect(score(19, 19)).toBeNull();
  expect(score(15, 20)).toBe(75);
  expect(score(0, 20)).toBe(0);
  const typora = alternatives.find(({ slug }) => slug === "typora");
  assert.isDefined(typora);
  const count = originalValues(guideScores(typora).originalScores).cells.at(1);
  expect(count?.value).toBeNull();
  expect(count?.note).toContain("7 of 18");
});

it("shows the original’s count in the open when no alternative has one", () => {
  const fileNote = "7 of 18 files displayed correctly.";
  const original = originalValues({
    name: "Typora",
    features: 90,
    performance: null,
    feedback: null,
    development: null,
    compares: true,
    compatibility: { passed: 0, total: 0, label: "Files", note: fileNote },
  });
  const app = { ...appValues(fitScore(full, defaults)), name: "One" };
  const [, cell] = app.cells;
  assert.isDefined(cell);
  const other = (note?: string) => ({
    ...app,
    cells: app.cells.map((item, i) => (i === 1 ? { ...cell, note } : item)),
  });
  // oracle-change: The page says that the count doesn’t change the Overall beside it.
  const note = fileNote + " " + outsideOverall;
  expect(original.cells.at(1)).toMatchObject({ value: null, note });
  expect(fileNotes([other(), original])).toEqual(["Typora: " + note]);
  // An alternative’s count already names the original’s.
  expect(fileNotes([other("8 of 18."), original])).toEqual(["8 of 18."]);
});

it("gives the same reason for a missing Overall in its panel as under the table", () => {
  const sentence = "Only 3 of 18 files passed, so we’re holding it back.";
  const product = {
    ...appGrades(app, "PhotoCraft", full, undefined, "reports"),
    overall: null,
    overallReason: { status: "Not graded" as const, sentence },
  };
  const panel = gradePanels({ product, products: [product] }).at(0)?.panel;
  expect(render(<>{panel}</>).container.textContent).toBe(sentence);
});

it.each([
  [
    "cursor",
    "zed",
    "vs-code",
    "B",
    // oracle-change: VS Code (OSS) was timed in the same test now, so one note covers both.
    "VS Code (OSS) and Zed got their speed letters in our test with VS Code. Cursor wasn’t in that test.",
  ],
  [
    "google-sheets",
    "gridcraft",
    "excel",
    "D",
    "GridCraft’s speed grade comes from our test against Excel. Google Sheets wasn’t in that test. We timed GridCraft’s Mac app. Get installs the web edition, and we haven’t tested its speed yet.",
  ],
] as const)(
  "links the %s speed grade to its original test",
  (slug, id, source, letter, note) => {
    const guide = alternatives.find((page) => page.slug === slug);
    const tested = alternatives.find((page) => page.slug === source);
    const entry = guide?.apps.find((item) => item.id === id);
    assert(guide && tested && entry);
    const page = guideScores(guide);
    const score = page.rows.find((item) => item.id === id);
    const original = guideScores(tested).rows.find((item) => item.id === id);
    assert(score && original && score.performance !== null);
    expect(page.originalScores.performance).toBeNull();
    expect(score.performance).toBe(original.performance);
    expect(letterGrade(score.performance)).toBe(letter);
    expect(score.performanceRange).toEqual(original.performanceRange);
    expect(score.reasons?.Performance).toBeUndefined();
    const product = appGrades(
      entry,
      score.app,
      score,
      page.fieldwork,
      "reports",
    );
    const products = [product];
    const href = tested.path + "#performance";
    const table = render(<GradeTable products={products} />);
    expect(
      table.container.querySelector('a[href="' + href + '"]'),
    ).toBeTruthy();
    expect(table.container.textContent).toContain(note);
    const panel = gradePanels({ product, products }).find(
      (item) => item.label === "Performance",
    );
    expect(panel?.href).toBe(href);
    const text = render(<>{panel?.panel}</>).container.textContent;
    expect(text).toContain(note);
    expect(text).not.toContain("has no speed grade");
  },
);

it("shows localized grade labels with the original first", async () => {
  const guide = alternatives.find((entry) => entry.slug === "lightroom");
  assert.isDefined(guide);
  const scores = guideScores(guide);
  const products = [
    originalGrades(
      guide.name,
      guide.name,
      "",
      scores.originalScores,
      "reports-original",
    ),
    ...inPageOrder("lightroom", guide.apps, pageOrders()).map((app) =>
      appGrades(
        app,
        app.name,
        scores.rows.find((row) => row.id === app.id),
        scores.fieldwork,
        "reports-" + app.id,
        "#option-" + app.id,
      ),
    ),
  ];
  const view = render(<GradeTable products={products} />, "fr-FR");
  await view.findByLabelText("Notes pour chaque application");
  const table = view.container.querySelector("table");
  if (!table) throw new Error("grade table missing");
  expect(table.textContent).toContain("Fonctionnalités");
  expect(table.textContent).toContain("Personnalisation");
  expect(table.textContent).not.toContain("Overall");
  // Sections that stay English-only must not be linked from translated pages.
  expect(view.container.innerHTML).not.toContain('href="#matrix"');
  expect(view.container.innerHTML).not.toContain('href="#performance"');
  expect(view.container.innerHTML).not.toContain('href="#development"');
  expect(view.container.innerHTML).not.toContain('href="#customization"');
  const rows = table.querySelectorAll("tbody tr");
  expect(rows[0]?.textContent).toContain("Lightroom");
  expect(rows[0]?.textContent).not.toContain(products[1]?.name ?? "");
});

it("says Unverified, without a grade or a link, when we have no Customization answer", async () => {
  expect(options.Loom).toBeUndefined();
  for (const [locale, label] of [
    ["en-US", "Unverified"],
    ["fr-FR", "Non vérifié"],
  ] as const) {
    const view = render(
      <GradeTable
        products={["Loom", "Cap"].map((name) =>
          originalGrades(name, name, "", undefined, "reports"),
        )}
      />,
      locale,
    );
    await view.findByText(label);
    const last = (name: string) =>
      view
        .getByRole("rowheader", { name })
        .closest("tr")
        ?.querySelector("td:last-child");
    expect(last("Loom")?.textContent).toBe(label);
    expect(last("Loom")?.querySelector("a")).toBeNull();
    expect(last("Loom")?.innerHTML).not.toMatch(/emerald|amber|rose/);
    expect(last("Cap")?.textContent).not.toBe(label);
    view.unmount();
  }
});
