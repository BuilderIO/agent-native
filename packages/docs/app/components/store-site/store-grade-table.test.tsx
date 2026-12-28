// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import {
  cleanup,
  render as testingRender,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, assert, expect, it, vi } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import {
  benchmarkRows,
  guideScores,
  pageOrders,
} from "../../lib/store-report.server";
import { reviewReport } from "../../lib/store-review.server";
import { DOCS_LOCALES } from "../docs-locale";
import { methodologyMarkdown } from "./benchmark-methodology";
import {
  alternativesGuide,
  inPageOrder,
  reviewOriginal,
  reviews,
} from "./guides";
import { comparedFiles, nativeFor } from "./guides/formats";
import { alternatives } from "./store-alternatives-data";
import { options, priceGrade, prices } from "./store-comparison-sources";
import { EvenIcon } from "./store-even-icon";
import { separateTests } from "./store-fieldwork";
import { fileGrade, guideScore } from "./store-file-results";
import { display, letterGrade } from "./store-grade";
import { localizedFileSample } from "./store-grade-labels";
import { gradePanels, PreviewGrades } from "./store-grade-preview";
import type { GradeReasons } from "./store-grade-reasons";
import {
  appGrades,
  GradeTable,
  originalGrades,
  QuickTake,
} from "./store-grade-table";
import { featureReportMarkdown } from "./store-photo-report-data";
import { Price, priceText } from "./store-price";
import {
  appValues,
  defaults,
  featureScore,
  fileNotes,
  fileSample,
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

it("shows every price in the reader’s language, with its amount from left to right", async () => {
  expect(prices["Codex CLI"]?.label).toBe("Free app, AI may cost extra");
  const arabic = await loadDocsMessages("ar-SA");
  const labels = Object.values(prices).flatMap((price) =>
    price ? [price.label] : [],
  );
  expect(labels.filter((label) => !priceText(label).key)).toEqual([]);
  const shown = (initialLocale: "ar-SA" | "en-US", label: string) => {
    const view = testingRender(
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale={initialLocale}
        {...(initialLocale === "ar-SA" && { initialMessages: arabic })}
      >
        <Price label={label} />
      </AgentNativeI18nProvider>,
    );
    const amounts = [...view.container.querySelectorAll('[dir="ltr"]')];
    return [view.container.textContent, ...amounts.map((a) => a.textContent)];
  };
  expect(shown("ar-SA", "$2,820/yr")).toEqual(["$2,820 سنويًا", "$2,820"]);
  expect(shown("ar-SA", "Free")).toEqual(["مجاني"]);
  for (const label of new Set(labels)) {
    expect(shown("en-US", label)[0]).toBe(label);
    expect(shown("ar-SA", label)[0]).not.toMatch(/Free|once|\/mo|\/yr/);
  }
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
    [...(view.getByRole("rowheader", { name }).closest("tr")?.children ?? [])]
      .slice(-2)
      .map(
        (cell) =>
          cell.firstElementChild?.className.match(/emerald|amber|rose/)?.[0],
      );
  expect(classes("Adobe Lightroom")).toEqual(["amber", "amber"]);
  expect(classes("LightCraft")).toEqual(["emerald", "emerald"]);
  // oracle-change: “Free” is plain text. Other prices still lead to the price section.
  expect(
    [...view.container.querySelectorAll('a[href="#prices"]')].map(
      (link) => link.closest("tr")?.querySelector("th")?.textContent,
    ),
  ).toEqual(["Adobe Lightroom"]);
});

it("knows when every category that counts is graded", () => {
  // oracle-change: A page shows an unfinished score too, so “complete” now says who gets a letter.
  expect(guideScore(full).complete).toBe(true);
  // oracle-change: Performance and user feedback count toward Overall now, so a score without them is unfinished.
  for (const missing of [
    { features: null },
    { feedback: null },
    { performance: null },
    { slug: "miro" },
  ])
    expect(guideScore({ ...full, ...missing }).complete).toBe(false);
  // oracle-change: Without a Features grade there is no Overall.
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
it("gives an unfinished score its letter, and says what it’s missing", async () => {
  const unfinished = graded({
    slug: "miro",
    features: 90,
    performance: null,
    feedback: null,
    whyMissing: { Compatibility: "We can’t open its files." },
  });
  // oracle-change: Short release records count toward Overall.
  const reason =
    // oracle-change: Performance and user feedback count now, so the sentence names them too.
    "Compatibility isn’t graded. We can’t open its files. Performance and user feedback aren’t graded. This score is a weighted average of its other grades.";
  // oracle-change: With one grade left, the sentence names it.
  // oracle-change: The line says how much we’ve tested.
  expect(overallLine(unfinished)).toBe(
    "- Overall · A · 92/100 · 50% tested. " + reason,
  );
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
      "Overall (PhotoCraft): Only features and development count for now, so the score can still change. 50% tested.",
    );
    expect(cell).toMatch(/^PhotoCraft Overall A92/);
    expect(cell).toContain(reason);
    cleanup();
  }
  const panel = gradePanels({ product, products }).at(0)?.panel;
  const text = render(<>{panel}</>).container.textContent;
  expect(text).toContain("How PhotoCraft’s score adds up for now");
  expect(text).toContain("Features80% of the scoreA90");
  // oracle-change: Use typographic apostrophes in grade labels and reasons.
  expect(text).toContain("CompatibilityCan’t test yet");
  // oracle-change: PhotoCraft’s short release history counts.
  expect(text).toContain("Development20% of the scoreA100");
  const french = testingRender(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      initialLocale="fr-FR"
      initialMessages={await loadDocsMessages("fr-FR")}
    >
      {panel}
    </AgentNativeI18nProvider>,
  ).container.textContent;
  expect(french).toContain(
    "Comment est calculé pour l’instant le score de PhotoCraft",
  );
  expect(french).toContain("80 % du score");
  expect(french).not.toContain("of the score");
});

it("counts the twelve verified Office release months on guides and their reviews", () => {
  const office = [
    "Microsoft Word",
    "Microsoft Excel",
    "Microsoft PowerPoint",
    "Microsoft OneNote",
    "Microsoft Outlook",
  ];
  let checked = 0;
  for (const guide of alternatives) {
    if (!office.includes(guide.name)) continue;
    for (const review of [
      undefined,
      ...reviews.filter((r) => r.original === guide.slug),
    ]) {
      const { originalScores } = guideScores(guide, review);
      const product = originalValues(originalScores);
      // oracle-change: Excel, Word, PowerPoint and Outlook announced enough for an A, and OneNote enough for a B.
      expect(originalScores.development).toBeGreaterThanOrEqual(75);
      expect(product.cells.at(-1)?.reason).toBeUndefined();
      expect(gradeText(product.cells.at(-1) ?? { value: null })).toBe(
        (Number(originalScores.development) >= 90 ? "A" : "B") +
          " · " +
          originalScores.development +
          "/100",
      );
      // Overall still requires a Features grade.
      const withheld = originalScores.features === null;
      // oracle-change: Performance and user feedback count now, so the score is worked out here from the grades on the page.
      const parts = [40, 20, 20, 10, 10].flatMap((weight, i) => {
        const value = product.cells.at(i)?.value;
        return value == null ? [] : [{ weight, value }];
      });
      const weight = parts.reduce((n, part) => n + part.weight, 0);
      const sum = parts.reduce((n, part) => n + part.weight * part.value, 0);
      expect(product.overall?.toFixed(6) ?? null).toBe(
        withheld ? null : (sum / weight).toFixed(6),
      );
      // oracle-change: Steve decided on December 27, 2026 that an original’s own format says Native, with no grade, and isn’t part of Overall.
      const applies = product.cells.at(1)?.native ? 80 : 100;
      expect(withheld || product.measured === (weight * 100) / applies).toBe(
        true,
      );
      // oracle-change: The original’s own file format isn’t enough without a Features grade.
      expect(
        originalValues({ ...originalScores, features: null }).overall,
      ).toBeNull();
      checked++;
    }
  }
  expect(checked).toBe(13);
});

it("shows Development grades with a release note only when needed", () => {
  for (const [app, expected] of [
    // oracle-change: Development grades now count how much work landed and how steadily.
    ["SVG-Edit", "Development · D · 36.8/100"],
    ["drawDB", "Development · C · 58.3/100"],
  ] as const) {
    const product = graded({ app });
    expect(product.cells.at(-1)?.reason).toBeUndefined();
    expect(gradesMarkdown(product, Array(6).fill(true)).join(" ")).toContain(
      expected,
    );
  }
});

// oracle-change: Steve approved showing Overall from the first grade that counts, on December 24, 2026. Our own apps, unfinished file tests and a missing Features grade no longer hold it back.
// oracle-change: Since December 25, 2026, a score needs a Features grade.
it("shows an Overall as soon as an app has a Features grade", () => {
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
    "MaterialCraft doesn’t have a features grade yet, so it has no overall score.",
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
        // oracle-change: Only a Features grade makes an Overall now.
        const counts = product.cells.at(0)?.value != null;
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
  // oracle-change: Brave and Umami now have verified Features scores.
  expect(ungraded).toEqual([]);
  // oracle-change: VS Code (OSS) also has a Features score now.
  expect(ranked).toHaveLength(rows.length);
  // oracle-change: Every app has a score. One needs 80% tested for a place too.
  for (const { rank, score, measured } of ranked) {
    expect(rank === null).toBe(measured < 80);
    expect(score).not.toBeNull();
  }
});

it("gives a file count without a letter no weight", () => {
  const guide = alternatives.find(({ slug }) => slug === "acrobat");
  assert.isDefined(guide);
  const item = guideScores(guide).rows.find(({ id }) => id === "onlyoffice");
  assert.isDefined(item);
  // oracle-change: Use an uncatalogued name to avoid the real ONLYOFFICE grade.
  const ungraded = {
    ...item,
    app: "Sample PDF editor",
    compatibility: { passed: 0, total: 0, label: "", note: "23 of 23 PDFs." },
  };
  const without = fitScore({ ...ungraded, compatibility: undefined }, defaults);
  const counted = fitScore(ungraded, defaults);
  expect(counted.score).not.toBeNull();
  expect(counted.score).toBe(without.score);
  expect(guideScore(ungraded).score).toBe(without.score);
});

it("counts ONLYOFFICE PDFs against Pro originals with Reader returns", () => {
  expect(fileGrade("acrobat", "ONLYOFFICE Document Editor")).toMatchObject({
    passed: 21,
    total: 23,
    detail: expect.stringContaining(
      "checked in Acrobat Reader rather than Pro",
    ),
  });
});

it("counts the same PowerPoint return test toward both apps’ overall grades", () => {
  const guide = alternatives.find((g) => g.slug === "powerpoint");
  assert(guide);
  for (const app of ["Google Slides", "DeckCraft"]) {
    const row = guideScores(guide).rows.find((r) => r.app === app);
    assert(row);
    const scored = guideScore(row);
    assert(scored.compatibility);
    expect(fileSample(scored.compatibility)).toBe("12 of 19 files");
    expect(scored.counted).toContain("Compatibility");
    expect(appValues(scored).cells[1]?.value).toBe(1200 / 19);
    expect(scored.compatibility.separate).toBeFalsy();
  }
});

it("shows separate file grades without changing Overall or file-only rankings", () => {
  for (const [slug, app, passed, total, openingOnly] of [
    ["lucidchart", "Excalidraw", 10, 10, true],
    ["lucidchart", "Mermaid Live Editor", 10, 10, true],
    ["lucidchart", "drawDB", 5, 10, true],
    ["figma", "Agent-Native Design", 21, 21, true],
    ["photoshop", "GIMP", 6, 12, true],
    ["illustrator", "Inkscape", 11, 12, true],
    // oracle-change: Google Slides now has the same full return test as DeckCraft.
    // oracle-change: Both editors saved a one-word edit. Zed also added a final newline in one project.
    ["vs-code", "Zed", 9, 10, false],
    ["cursor", "Zed", 9, 10, false],
    ["vs-code", "VS Code (OSS)", 10, 10, false],
    ["cursor", "VS Code (OSS)", 10, 10, false],
    ["claude-code", "OpenCode", 10, 10, false],
    // oracle-change: Both CLIs now use the same ten projects, including agent-base.
    ["claude-code", "Codex CLI", 10, 10, false],
    ["chatgpt", "Open WebUI", 10, 10, true],
    ["chatgpt", "Gemini", 10, 10, true],
    // oracle-change: iTerm2’s themes now count toward Overall, as Ghostty’s do.
    ["conductor", "T3 Code", 10, 10, false],
    // oracle-change: Emdash saved the same ten edits without a return test.
    ["conductor", "Emdash", 10, 10, false],
  ] as const) {
    const guide = alternatives.find((g) => g.slug === slug);
    assert(guide);
    const row = guideScores(guide).rows.find((r) => r.app === app);
    assert(row);
    const scored = guideScore(row);
    expect(scored.compatibility).toMatchObject({
      passed,
      total,
      openingOnly,
      separate: true,
    });
    expect(appValues(scored).cells[1]?.value).toBe((100 * passed) / total);
    expect(scored.score).toBe(fitScore(row, defaults).score);
    expect(scored.measured).toBe(fitScore(row, defaults).measured);
    expect(scored.counted).not.toContain("Compatibility");
    expect(rankApps([scored], [0, 100, 0, 0, 0]).ranked[0]?.rank).toBeNull();
  }
  const blankLine = fileGrade("claude-code", "Codex CLI");
  assert(blankLine);
  expect(fileSample(blankLine)).toBe(
    "10 of 10 projects, exact blank-line saves only",
  );
  for (const app of ["Codex CLI", "OpenCode"]) {
    expect(fileGrade("claude-code", app)?.note).toContain("all 74 files");
  }
  const saved = fileGrade("vs-code", "Zed");
  assert(saved);
  expect(fileSample(saved)).toBe("9 of 10 projects, save fidelity only");
  // oracle-change: Both importers now use the same 63 Sibelius exports.
  for (const [app, passed] of [
    ["MuseScore Studio", 41],
    ["LilyPond and Frescobaldi", 2],
  ] as const) {
    const result = fileGrade("sibelius", app);
    expect(result).toMatchObject({ passed, total: 63, openingOnly: true });
    expect(result?.separate).toBeFalsy();
    expect(result?.note).toContain("Karen Desmond, CC BY 3.0 US");
  }
  for (const [slug, app, passed, total] of [
    ["photoshop", "GIMP", 6, 12],
    // oracle-change: The shared 19-deck test replaces opening 11 different decks.
    ["illustrator", "Inkscape", 11, 12],
  ] as const) {
    const other = fileGrade(slug, app);
    assert(other);
    expect(fileSample(other)).toBe(
      `${passed} of ${total} different files, opening only`,
    );
  }
  const themes = fileGrade("warp", "iTerm2");
  assert(themes);
  // oracle-change: iTerm2’s count reads like Ghostty’s now that both count.
  expect(fileSample(themes)).toBe("20 of 20 files");
  const chats = fileGrade("chatgpt", "Open WebUI");
  assert(chats);
  expect(fileSample(chats)).toBe("10 of 10 chats, JSON import only");
  // oracle-change: Each imported event had one wrong OS version, outside the 248 passing checks.
  const imported = fileGrade("amplitude", "PostHog");
  assert(imported);
  expect(imported.passed).toBe(10 + 5 + 248);
  expect(imported.total).toBe(imported.passed + 10);
  expect(fileSample(imported)).toBe("263 of 273 import checks");
  expect(imported.detail).toContain("OS version");
  // oracle-change: drawDB and ChartDB are graded on the same ten designs.
  expect(fileGrade("dbdiagram-io", "drawDB")).toMatchObject({
    passed: 7,
    total: 10,
  });
});

// oracle-change: Four of the nine successful returns also matched Word in the editor.
it("grades ONLYOFFICE on both checks for Word and opening alone for Google Docs", () => {
  const word = fileGrade("word", "ONLYOFFICE Document Editor");
  const docs = fileGrade("google-docs", "ONLYOFFICE Document Editor");
  assert(word && docs);
  expect(fileSample(word)).toBe("4 of 12 files");
  expect(word.separate).toBeFalsy();
  // oracle-change: The Word note now spells out the nine returns and four combined passes.
  expect(word.detail).toContain("Nine copies looked right back in Word.");
  expect(word.detail).toContain("all four kept the edit in Word");
  expect(fileSample(docs)).toBe("4 of 12 files, opening only");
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
    const fromGuide = guideScores(guide).rows.find(({ id }) => id === row.id);
    const video =
      row.slug === "premiere-pro" &&
      ["filmcraft", "kdenlive", "shotcut"].includes(row.id);
    // oracle-change: The ranking and reviews use the Get edition. Adobe comparisons time the Mac apps.
    const macComparison =
      row.id === "texturecraft" || row.id === "materialcraft";
    const pages = [
      (video || macComparison) && fromGuide
        ? {
            ...fromGuide,
            performance: review
              ? reviewReport(review).score.performance
              : fromGuide.performance,
          }
        : fromGuide,
      review && reviewReport(review).score,
    ]
      .filter((entry) => entry !== undefined)
      .map((entry) =>
        row.app === "MarkText" && entry.performance === null
          ? { ...entry, performance: row.performance }
          : entry,
      );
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

// oracle-change: Compatibility applies everywhere except where there’s nothing to bring along.
it("counts a category that doesn’t apply as complete, not as missing", () => {
  const chat = { ...full, app: "PhotoCraft", slug: "tinypng" };
  expect(guideScore(chat)).toMatchObject({
    compares: false,
    score: expect.any(Number),
  });
  // oracle-change: Without its file grade the score is “so far”, not missing.
  for (const slug of ["miro", "chatgpt", "vs-code", "google-chrome"])
    expect(guideScore({ ...chat, slug })).toMatchObject({
      compares: true,
      complete: false,
    });
});

// oracle-change: The original’s speed contributes to Overall even when no alternative was timed.
it("shows the original’s speed beside an untimed alternative", () => {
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
      // oracle-change: Steve decided on December 27, 2026 that the original’s own format says Native.
      native: "Its own format.",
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
  const empty = table({
    slug: "miro",
    performance: null,
    feedback: null,
    feedbackCount: undefined,
  });
  // oracle-change: Overall is there as soon as one app has a score, “so far” or not.
  // oracle-change: Photoshop’s user feedback grade is enough to show that column.
  // oracle-change: Compatibility shows with only the original’s grade in it.
  expect(headers(empty)).toEqual([...gradeColumns]);
  expect(cells(empty, "PhotoCraft").slice(2, 5)).toEqual([
    "Not tested",
    "Not tested",
    "Not tested",
  ]);
  expect(cells(empty, "Adobe Photoshop")[3]).toContain("90");
  expect(empty.container.textContent).not.toContain(
    "Only Adobe Photoshop has a performance grade.",
  );
  cleanup();
  expect(headers(table({ performance: null, feedback: null }))).toEqual([
    ...gradeColumns,
  ]);
  cleanup();
  const all = table({});
  expect(headers(all)).toEqual([...gradeColumns]);
  // oracle-change: Every grade counts toward Overall now.
  expect(all.container.textContent).not.toMatch(/count toward the overall/);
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
  // oracle-change: Only here is there nothing to bring along, whatever the original has.
  expect(headers(table({ slug: "tinypng" }))).not.toContain("Compatibility");
  cleanup();
  expect(headers(table({ slug: "chatgpt" }))).toContain("Compatibility");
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

// oracle-change: Steve decided on December 27, 2026 that an original’s own format says Native, with no grade, and isn’t part of Overall.
const nativeScores = {
  features: 80,
  performance: 90,
  feedback: 60,
  development: 100,
  compares: true,
  native: nativeFor("solidworks", "SOLIDWORKS"),
};

it("shares Native’s weight among all the other grades", () => {
  expect(nativeScores.native).toBe(
    "SLDPRT is SOLIDWORKS’s own format, so there’s nothing to grade.",
  );
  const own = originalValues(nativeScores);
  expect(own.overall).toBeCloseTo(
    (80 * 40 + 90 * 20 + 100 * 10 + 60 * 10) / 80,
  );
  expect(own.measured).toBe(100);
  expect(own.pending).toBeUndefined();
  expect(own.cells.at(1)).toMatchObject({ value: null });
  expect(own.cells.at(1)?.reason).toBeUndefined();
  const lines = gradesMarkdown(own, Array(6).fill(true));
  expect(lines[0]).toBe("- Overall · B · 82.5/100");
  expect(lines).toContain("- Compatibility · Native. " + nativeScores.native);
});

it("still counts a missing performance grade beside Native", () => {
  const own = originalValues({ ...nativeScores, performance: null });
  expect(own.overall).toBeCloseTo((80 * 40 + 100 * 10 + 60 * 10) / 60);
  expect(own.measured).toBe(75);
  expect(own.pending?.waiting).toEqual(["Performance"]);
  const lines = gradesMarkdown(own, Array(6).fill(true));
  expect(lines[0]).toContain("75% tested. Performance isn’t graded.");
  expect(lines[0]).not.toContain("Compatibility");
  expect(originalValues({ ...nativeScores, features: null })).toMatchObject({
    overall: null,
    measured: undefined,
  });
});

it("keeps an original’s measured file result", () => {
  for (const [passed, overall] of [
    [0, 66],
    [20, 86],
  ] as const) {
    const own = originalValues({
      ...nativeScores,
      compatibility: { passed, total: 20, label: "Files" },
    });
    expect(own.overall).toBeCloseTo(overall);
    expect(own.measured).toBe(100);
    expect(own.cells.at(1)?.value).toBe(passed * 5);
    expect(own.cells.at(1)?.native).toBeUndefined();
  }
});

it("leaves a page where Compatibility doesn’t apply as it was", () => {
  const own = originalValues({ ...nativeScores, compares: false });
  expect(own.cells.at(1)).toMatchObject({ applies: false, value: null });
  expect(own.cells.at(1)?.native).toBeUndefined();
  expect(gradeText(own.cells.at(1) ?? { value: null })).toBe("Doesn’t apply");
});

it("never says Native for a product that shut down", () => {
  expect(nativeFor("arc", "Arc")).toBeUndefined();
  const gone = originalValues({ ...nativeScores, discontinued: true });
  expect(gone.overall).toBeNull();
  expect(gone.pending).toBeUndefined();
  expect(gone.cells.at(1)?.native).toBeUndefined();
});

it("shows Native in gray, with its reason for screen readers too", async () => {
  const product = originalGrades(
    "SOLIDWORKS",
    "SOLIDWORKS",
    "",
    nativeScores,
    "reports",
  );
  const products = [
    product,
    appGrades(app, "PhotoCraft", full, undefined, "reports"),
  ];
  const column = gradeColumns.indexOf("Compatibility");
  const view = render(
    <GradeTable
      products={products}
      panels={(item) => gradePanels({ product: item, products })}
    />,
  );
  const cell = cells(view, "SOLIDWORKS").at(column);
  expect(cell).toContain("Native. " + nativeScores.native);
  expect(cell).not.toMatch(/\d+\/100|Not yet graded/);
  const mark = view.getAllByText("Native", { exact: false }).at(0);
  expect(mark?.closest("span")?.className).toContain("--b-text-secondary");
  const overall = gradePanels({ product, products })[0]?.panel;
  cleanup();
  const panel = render(<>{overall}</>).container.textContent;
  expect(panel).toContain("CompatibilityNative");
  expect(panel).not.toContain("so the score can still change");
  cleanup();
  const preview = render(
    <PreviewGrades product={product} products={products} />,
  );
  expect(preview.container.textContent).toContain("Native");
  cleanup();
  // The guides’ table has no other panels, and still gives the reason.
  const guide = render(<GradeTable products={products} />);
  expect(cells(guide, "SOLIDWORKS").at(column)).toContain(nativeScores.native);
  cleanup();
  const french = render(<GradeTable products={products} />, "fr-FR");
  expect(await french.findAllByText(/Format natif/)).not.toHaveLength(0);
  expect(french.container.textContent).toContain(
    "C’est le format propre à SOLIDWORKS",
  );
  expect(french.container.textContent).not.toContain(nativeScores.native);
  expect(cells(french, "SOLIDWORKS").at(column)).toContain(
    "SOLIDWORKS Compatibilité",
  );
});

// oracle-change: Since December 26, free originals and originals with shared export formats qualify too.
it("says Native only on the original row, including when the app is an alternative elsewhere", () => {
  for (const guide of alternatives) {
    const { originalScores, rows } = guideScores(guide);
    for (const row of rows)
      // oracle-change: Steve decided on December 27, 2026 that only an original’s own format says Native.
      expect(appValues(guideScore(row)).cells.at(1)?.native).toBeUndefined();
    const cell = originalValues(originalScores).cells.at(1);
    // oracle-change: Arc shut down before the migration check and isn’t Native.
    const native =
      // oracle-change: Skydive has no grades, so it isn’t Native either.
      // oracle-change: Wispr Flow isn’t Native.
      guide.slug !== "wispr-flow" &&
      guide.slug !== "openai-skydive" &&
      guide.slug !== "arc" &&
      guide.slug !== "tinypng" &&
      !cell?.fileResult;
    const nativeReason = expect.stringContaining("nothing to grade.");
    expect(cell?.native).toEqual(native ? nativeReason : undefined);
    expect(!native || cell?.value === null).toBe(true);
  }
  expect(nativeFor("arc", "Arc")).toBeUndefined();
  expect(nativeFor("miro", "Miro")).toContain("Boards are Miro’s own");
  expect(nativeFor("tldraw", "tldraw")).toContain(".tldr");
  expect(comparedFiles.audition).toEqual({ format: "WAV", own: false });
  expect(nativeFor("after-effects", "Adobe After Effects")).toContain(
    "After Effects’ own format",
  );
  // oracle-change: Steve decided on December 27, 2026 there’s nothing to grade, so Acrobat’s reason says that.
  expect(nativeFor("acrobat", "Adobe Acrobat")).toBe(
    "Adobe created PDF, so there’s nothing to grade.",
  );
});

// oracle-change: All five grades count since December 25, 2026, so there’s no setting to leave one out.
it("shares the weight of a missing grade among the grades an app has", () => {
  expect(defaults).toEqual([40, 20, 20, 10, 10]);
  const measured = guideScore(full);
  const [features = 0, files = 0] = measured.values.map((value) => value ?? 0);
  // PhotoCraft’s Development grade contributes its full 10%.
  expect(measured.score).toBeCloseTo(
    (features * 40 + files * 20 + 83 * 20 + 51 * 10 + 1000) / 100,
  );
  expect(measured.measured).toBe(100);
  const silent = { ...measured, feedback: null, performance: null };
  expect(fitScore(silent, defaults)).toMatchObject({
    complete: false,
    measured: 70,
    score: expect.closeTo((features * 4 + files * 2 + 100) / 7),
  });
  // A grade of zero is a result, not a gap.
  expect(fitScore({ ...measured, performance: 0 }, defaults)).toMatchObject({
    measured: 100,
    score: expect.closeTo((features * 40 + files * 20 + 51 * 10 + 1000) / 100),
  });
  // Without Features there’s no score, whatever else we have.
  expect(fitScore({ ...measured, features: null }, defaults)).toMatchObject({
    score: null,
    counted: [],
  });
  // Moving a weight changes the score, never how much we’ve tested.
  expect(fitScore(measured, [100, 0, 0, 0, 0])).toMatchObject({
    score: expect.closeTo(features),
    measured: 100,
  });

  const original = {
    features: 100,
    performance: null,
    feedback: null,
    development: 90,
    compares: true,
  };
  expect(originalValues(original)).toMatchObject({
    overall: expect.closeTo(98),
    measured: 50,
    pending: { waiting: ["Compatibility", "Performance", "User feedback"] },
  });

  // oracle-change: The page names what an unfinished score is missing and how much we’ve tested.
  expect(
    gradesMarkdown(appValues(fitScore(silent, defaults)), [true]).join(),
  ).toContain(
    "/100 · 70% tested. Performance and user feedback aren’t graded. This score is a weighted average of its other grades.",
  );
  // oracle-change: Steve decided on December 27, 2026 that the original says Native and gets no 100.
  expect(weightsText()).toMatch(
    /^Features count for 40%, compatibility for 20%, performance for 20%, development for 10% and user feedback for 10%\. An app needs a features grade to get a score\. Missing grades share their weight among the available grades\. On its own page, the original app says Native for Compatibility when its files are its own and we haven’t graded them\. Overall then leaves Compatibility out\./,
  );
});

// oracle-change: Performance and user feedback count toward Overall since December 25, 2026.
it("shows what each grade adds to the overall grade", () => {
  const product = appGrades(app, "PhotoCraft", full, undefined, "reports");
  const panels = gradePanels({ product, products: [product] });
  const text = (name: string) => {
    const panel = panels.find(({ label }) => label === name)?.panel;
    assert.isDefined(panel);
    return render(<>{panel}</>).container.textContent;
  };
  // oracle-change: PhotoCraft’s short release history counts.
  expect(text("Overall")).toContain("Development10% of the gradeA100");
  expect(text("Overall")).toMatch(/Performance20% of the grade/);
  expect(text("Overall")).toMatch(/User feedback10% of the grade/);
  expect(text("Overall")).not.toContain("% tested");
  for (const [name, weight] of [
    ["Features", 40],
    ["Compatibility", 20],
    ["Performance", 20],
    ["Development", 10],
    ["User feedback", 10],
  ] as const)
    expect(methodologyMarkdown()).toContain(`### ${name} · ${weight}%`);
});

it("ranks every app with a Features grade, on the grades it has", () => {
  const entry = (
    name: string,
    features: number | null,
    files: number | null,
  ) => ({
    ...full,
    // oracle-change: Keep Development at 100 with an app that earns it under the new rule.
    app: "Zed",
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
  // oracle-change: A place needs a Features grade, so “unchecked” has none.
  expect(places()).toEqual([
    ["unfinished", 1],
    ["complete", 2],
    ["tied", 2],
  ]);
  // oracle-change: Performance (83) and user feedback (51) count now. Compatibility’s 20 is shared among the rest.
  expect(result.ranked.at(0)).toMatchObject({
    // oracle-change: “score” is the number on show, finished or not.
    score: expect.closeTo((3600 + 1660 + 1000 + 510) / 80),
    measured: 80,
    complete: false,
    waiting: ["Compatibility"],
  });
  expect(result.ranked.at(1)?.score).toBeCloseTo(
    (3200 + 1200 + 1660 + 1000 + 510) / 100,
  );
  expect(result.ungraded).toEqual(["MaterialCraft", "Zed"]);
  expect(rankingNote(result)).toBe(
    "When a grade is missing, the others share its weight, and the overall score can still change.",
  );
  // oracle-change: An app without a Features grade has no place.
  expect(unrankedNote({ ...result, ungraded: ["A", "B"] })).toBe(
    "Not ranked yet: A and B don’t have a features grade yet, so they have no overall score.",
  );
  expect(unrankedNote({ ...result, ungraded: [] })).toBeUndefined();
  // All the weight on a grade it doesn’t have leaves an app nothing to rank on.
  expect(places([0, 100, 0, 0, 0])).toEqual([
    ["complete", 1],
    ["tied", 1],
    ["unfinished", null],
  ]);
  // At the same score, the one we’ve tested more is listed first.
  const even = rankApps(
    [
      { ...entry("a", 80, 80), performance: 80, feedback: null },
      { ...entry("b", 80, 80), performance: 80, feedback: 80 },
      { ...entry("testing", 100, null), performance: 100, feedback: null },
      // oracle-change: Every listed app has a Development grade now, so these rows use a made-up one.
    ].map((item) => ({ ...item, app: "Unlisted" })),
  );
  expect(even.ranked.map(({ id, rank }) => [id, rank])).toEqual([
    ["b", 1],
    ["a", 1],
    ["testing", null],
  ]);
  expect(even.ranked.at(2)).toMatchObject({ score: 100, testing: true });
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
    {
      ...guideScore(full),
      app: "Brave",
      features: 87.5,
      compatibility: undefined,
      performance: null,
      feedback: null,
      slug: "chatgpt",
    },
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

it("grades feedback without a feature column and keeps the sample size", () => {
  const product = appGrades(app, app.name, undefined, undefined, "reports");
  const feedback = product.cells.at(3);
  if (!feedback) throw new Error("Missing feedback cell");
  expect(feedback.value).toBeTypeOf("number");
  expect(feedback.count).toBeGreaterThanOrEqual(10);
  expect(product.cells[0]?.value).toBeUndefined();
});

it("keeps the missing grade explanation without a count in the link", () => {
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
    return view.container;
  };
  // oracle-change: Report counts stay in the details behind the grade.
  for (const n of [9, 10]) {
    const row = feedback(n);
    expect(row.textContent).toContain("User feedback isn’t graded.");
    expect(row.querySelector("button[aria-controls]")).toBeNull();
    const link = row.querySelector('a[aria-controls][href="#reports"]');
    assert(link);
    expect(link.textContent).not.toContain(n + 10 + " reports");
  }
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
          // oracle-change: Steve decided on December 27, 2026 that Native isn’t a missing grade, so it has no reason for one.
          const needsReason = cell.value == null && !cell.native;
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

// oracle-change: The column used to wait for an alternative’s grade, with a note about the original’s.
it("shows Compatibility when only the original has a grade in it", () => {
  const original = originalValues({
    name: "Figma",
    features: 90,
    performance: null,
    // oracle-change: User feedback counts now.
    feedback: 60,
    development: 100,
    compares: true,
    // oracle-change: Steve decided on December 27, 2026 that the original’s own format says Native.
    native: "It made the format.",
  });
  const app = graded({ slug: "miro" });
  const note = (from: typeof original) => gradeCoverage([from, app]).note;
  expect(original.pending?.waiting).toEqual(["Performance"]);
  expect(gradeCoverage([original, app]).shown[2]).toBe(true);
  expect(note(original) ?? "").not.toContain("Only Figma");
  const tested = gradeCoverage([original, graded({})]);
  expect(tested.shown[2]).toBe(true);
  expect(tested.note ?? "").not.toContain("Only Figma");
});

it("gives Arc an F for Development, without an Overall grade or a rank", () => {
  const guide = alternatives.find((item) => item.slug === "arc");
  assert.isDefined(guide);
  const arc = originalGrades(
    "Arc",
    "Arc",
    "/arc.svg",
    guideScores(guide).originalScores,
    "reports",
  );
  const view = render(<GradeTable products={[arc]} />);
  // oracle-change: The date range belongs in the details, outside the grade cell.
  const heading = view.getByRole("columnheader", { name: "Development" });
  const column = heading.closest("th")?.cellIndex;
  assert.isDefined(column);
  const row = view.container.querySelector("tbody tr");
  const cell = row?.children.item(column);
  expect(cell?.textContent).toContain("F0");
  expect(cell?.textContent).not.toContain("12/2025–11/2026");
  expect(gradesMarkdown(arc, [true, true, true, true, true, true])).toContain(
    "- Development · F · 0/100",
  );
  expect(arc.cells[4]?.value ?? null).toBe(0);
  expect(arc.overall).toBeNull();
  expect(overallLine(arc)).toBe("- Overall · No longer available");
  expect(
    rankApps(benchmarkRows().map(guideScore)).ranked.some(
      (row) => row.app === "Arc",
    ),
  ).toBe(false);
});

it("doesn’t wait for grades of a product that’s no longer available", () => {
  const arc = originalValues({
    name: "Arc",
    features: null,
    performance: null,
    feedback: null,
    development: 100,
    compares: false,
    discontinued: true,
  });
  expect(arc.pending).toBeUndefined();
  // oracle-change: A shut-down app shows its Development grade.
  expect(arc.cells[4]?.value).toBe(100);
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
    total: 23,
    passed: 10,
    detail: expect.stringContaining("In 10 the pages looked right"),
  });
  // oracle-change: GridCraft has a new Excel result.
  expect(fileGrade("excel", "GridCraft")).toMatchObject({
    passed: 6,
    total: 20,
  });
});

// oracle-change: Since December 25, 2026, a score needs a Features grade.
it("gives no overall score without a features grade", () => {
  const measured = guideScore(full);
  expect(fitScore(measured, defaults).score).not.toBeNull();
  expect(fitScore({ ...measured, features: null }, defaults)).toMatchObject({
    score: null,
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
    { ...full, feedbackSource, feedbackCount: 64 },
    undefined,
    "reports",
  );
  const view = render(<GradeTable products={[product]} />);
  expect(view.container.querySelector("table")?.innerHTML).not.toContain(
    feedbackSource,
  );
  expect(view.getByText(feedbackSource).closest("details")).toBeTruthy();
  expect(gradesMarkdown(product, Array(6).fill(true))).toContain(
    "- User feedback · C · 51/100 · 64 reports. " + feedbackSource,
  );
  expect(
    gradesMarkdown(appValues(guideScore(full)), Array(6).fill(true)).join(" "),
  ).not.toContain(feedbackSource);
});

it("folds opening-only counts into the notes and keeps them accessible in the table and text edition", () => {
  const compatibility = fileGrade("sample", "One", {
    sample: {
      openingOnly: true,
      label: "Files",
      total: 10,
      passed: { One: 8 },
    },
  });
  const product = originalGrades(
    "One",
    "One",
    "",
    {
      features: 80,
      performance: null,
      development: null,
      feedback: null,
      compares: true,
      compatibility,
    },
    "reports",
  );
  const sample = "8 of 10 files, opening only";
  expect(gradesMarkdown(product, Array(6).fill(true))).toContain(
    "- Compatibility · B · 80/100 · " + sample,
  );
  const view = render(<GradeTable products={[product]} />);
  const label = view.getByText(sample);
  expect(label.closest(".sr-only")).not.toBeNull();
  expect(
    view.container.querySelector("details:not([open])")?.textContent,
  ).toContain("One · " + sample);
  expect(label.closest("td")?.textContent).toContain("80");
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
  // A label must preserve the spelling of the name that starts a finding.
  const findings = ["T3 Code", "OpenCode", "Codex CLI"].map((name) =>
    graded(name, name + " saved the change."),
  );
  expect(fileNotes(findings)).toEqual([
    "T3 Code saved the change.",
    "OpenCode saved the change.",
    "Codex CLI saved the change.",
  ]);
  const pair = [graded("One", note), graded("Two", note), graded("Three")];
  // oracle-change: Preserve capitalization when a shared note follows a label.
  expect(fileNotes(pair)).toEqual(["One and Two: Graded on ten small files."]);
  expect(gradeNotesMarkdown(gradeCoverage(pair))).toContain(
    "One and Two: Graded on ten small files.",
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
  // oracle-change: The cell shows the count itself.
  expect(gradeText(cell)).toBe("0 of 20 · Not graded");
  expect(fileNotes([counted])).toEqual([note]);
  const other = { ...appValues(fitScore(full, defaults)), name: "Two" };
  expect(gradeNotesMarkdown(gradeCoverage([counted, other]))).toContain(
    "One: " + note,
  );
});

it("grades an original from at least 10 results and shows its evidence once", () => {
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
  // oracle-change: Steve decided on December 27, 2026 that a measured result keeps its grade.
  expect(product.cells.at(1)?.native).toBeUndefined();
  // oracle-change: Audition’s verified commercial release brings Overall to A.
  expect(gradesMarkdown(product, [true, false, true])).toEqual([
    "- Overall · A · 96.5/100",
    "- Compatibility · A · 100/100 · 20 of 20 files",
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
  // oracle-change: Steve decided on December 27, 2026 that below the floor the original is Native, not 100.
  expect(score(9, 9)).toBeNull();
  expect(score(0, 10)).toBe(0);
  expect(score(10, 10)).toBe(100);
  expect(score(15, 20)).toBe(75);
  expect(score(0, 20)).toBe(0);
  const typora = alternatives.find(({ slug }) => slug === "typora");
  assert.isDefined(typora);
  const count = originalValues(guideScores(typora).originalScores).cells.at(1);
  expect(count?.value).toBeCloseTo(700 / 18);
  expect(count?.fileResult?.detail).toContain("7 of 18");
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
  // oracle-change: The embedded editor now has its own run on the Cursor page.
  [
    "google-sheets",
    "gridcraft",
    "excel",
    "D",
    // oracle-change: The Excel test now times GridCraft’s web edition.
    "GridCraft’s speed grade comes from our test against Excel. Its web edition also ran in our separate test against Google Sheets. This grade covers opening, pasting and saving in GridCraft’s web edition. It leaves out recalculating, filtering, sorting and PivotTables.",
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
    // oracle-change: Cursor joined the three-editor trial on December 27.
    // oracle-change: Google Sheets has its own speed test against GridCraft’s web edition.
    expect(page.originalScores.performance?.toFixed(2)).toBe("26.11");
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

// oracle-change: The Windows test gives SOLIDWORKS a measured speed grade.
it("shows the Windows trial in the SOLIDWORKS Performance panel", () => {
  const slug = "solidworks";
  const guide = alternatives.find((entry) => entry.slug === slug);
  assert(guide);
  const scores = guideScores(guide);
  expect(scores.originalScores.performance).toBeCloseTo(12.6, 1);
  const product = originalGrades(
    guide.name,
    guide.name,
    "",
    scores.originalScores,
    "reports-original",
  );
  const trial = scores.fieldwork?.trial;
  assert(trial);
  const panel = gradePanels({
    product,
    products: [product],
    trials: [trial],
  }).find((item) => item.label === "Performance");
  const text = render(<>{panel?.panel}</>).container.textContent;
  expect(text).not.toContain("has no speed grade");
  expect(text).toContain("Move one part by 10 mm");
  expect(panel?.href).toBe("#performance");
});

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

// oracle-change: Loom now has a Customization answer, so the gap uses a name with none.
it("says Unverified, without a grade or a link, when we have no Customization answer", async () => {
  expect(options["DeskDive"]).toBeUndefined();
  for (const [locale, label] of [
    ["en-US", "Unverified"],
    ["fr-FR", "Non vérifié"],
  ] as const) {
    const view = render(
      <GradeTable
        products={["DeskDive", "Cap"].map((name) =>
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
    expect(last("DeskDive")?.textContent).toBe(label);
    expect(last("DeskDive")?.querySelector("a")).toBeNull();
    expect(last("DeskDive")?.innerHTML).not.toMatch(/emerald|amber|rose/);
    expect(last("Cap")?.textContent).not.toBe(label);
    view.unmount();
  }
});

// oracle-change: The AutoCAD and CADCraft speed grades are back, so this checks that their Overall counts Performance and no note says it was left out.
it("counts AutoCAD’s and CADCraft’s speed in their Overall, with no note about leaving it out", () => {
  const guide = alternatives.find(({ slug }) => slug === "autocad");
  assert(guide);
  const { originalScores, rows } = guideScores(guide);
  const products = [
    originalValues(originalScores),
    ...rows.map((entry) => appValues(guideScore(entry))),
  ].map((product) => {
    const name = product.name ?? "";
    const cells = product.cells.map((cell) => ({ ...cell, href: "scoring" }));
    return { ...product, name, listed: name, icon: null, cells };
  });
  expect(products.length).toBeGreaterThan(1);
  for (const product of products) {
    const speed = product.cells[gradeColumns.indexOf("Performance")];
    assert.isDefined(speed);
    expect(speed.value).not.toBeNull();
  }
  expect(gradeCoverage(products).note).toBeUndefined();
  expect(rows.length).toBeGreaterThan(0);
  expect(
    render(<GradeTable products={products} />, "fr-FR").queryByText(
      /^Pour le moment, Performance ne compte pas/,
    ),
  ).toBeNull();
});

it("pins every generated separate-tests note across comparisons and reviews and counts 3+ tests", () => {
  // oracle-change: A test with the page’s own product now grades the apps in it, and each note says so.
  const expectedBySlug: Record<string, string> = {
    // oracle-change: RapidRAW and the desktop edition of LightCraft have a separate four-editor test.
    lightroom:
      "Speed grades here come from two separate tests, so they can’t all be compared with each other. darktable appears in both tests; its grade comes from the one with Lightroom Classic.",
    // oracle-change: The additional long-note trial includes Obsidian.
    "apple-notes":
      "Compare Obsidian with Apple Notes, AFFiNE and Memos in the four-app table. The main table keeps the other three apps’ grades from their original comparison.",
    // oracle-change: All four editors now share one trial.
    // oracle-change: Helio and openDAW were retimed on a Mac on December 27.
    // oracle-change: Ableton Live’s page now grades all three apps from one session.
    // oracle-change: Midjourney’s page now takes all three grades from one test, so it has no note.
    // oracle-change: Notion’s page now takes all three grades from one test, so it has no note.
    // oracle-change: Nextcloud is linked to the Dropbox test through Syncthing.
    dropbox:
      "Speed grades here come from two tests. Syncthing ran in both, and we used it to put Nextcloud on the same scale as the Dropbox test. This assumes Nextcloud and Syncthing would differ by as much on those jobs.",

    // oracle-change: Open WebUI keeps the Jan result across both separate composer tests.
    // oracle-change: The Figma viewing result is distinct from the three editing grades.
    figma:
      "Figma’s and FigCraft’s speed grades cover viewing the same file, with Figma in its signed-out online preview, including the network wait. OpenPencil and Agent-Native Design were graded in a separate editing test.",
    // oracle-change: ChatGPT’s page now grades all four apps from one session.
    // oracle-change: The two new Mac tests keep the Linux photo and Cap editing grades separate.
    // oracle-change: Google Calendar and Thunderbird now share a direct calendar test.
    "google-calendar":
      "Google Calendar and Thunderbird are graded against each other. Agent-Native Calendar’s grade compares its local edition with Google Calendar.",
    // oracle-change: The December 27 Mac test of Immich and Ente replaces the Linux one.
    "google-photos":
      "Speed grades here come from two separate tests, so they can’t all be compared with each other. Immich appears in both tests; its grade comes from the one with Google Photos.",
    // oracle-change: Cap and Loom now have a separate recording comparison.
    loom: "Loom’s table grade covers recording against Clips. Cap recorded locally, while Loom uploaded the video. Their head-to-head results appear separately.",
    // oracle-change: Both Umami tests now ran on Macs.
    amplitude:
      "Speed grades here come from two separate tests, so they can’t all be compared with each other. PostHog appears in both tests; its grade comes from the one with Amplitude.",
    // oracle-change: the HyperFrames and EffectCraft rendering test now ran on a Mac too.
    "after-effects":
      "Speed grades here come from two separate tests, so they can’t all be compared with each other. EffectCraft appears in both tests; its grade comes from the one with Adobe After Effects.",
    // oracle-change: Only the separate 2,400-page test grades GenOffice Docs.
    word: "The table uses the illustrated Word test. We graded GenOffice Docs separately against LibreOffice Writer on a 2,400-page document. Writer keeps its Word test grade here.",
    // oracle-change: The separate PDF jobs have their own grades outside the Acrobat table.
    acrobat:
      "Compare ONLYOFFICE’s speed with PdfCraft, Stirling PDF and Preview in the four-app table. PdfCraft keeps its grade from the Acrobat test.",
    // oracle-change: Calc keeps its Mac grade in the table. Its Linux result against GenOffice is shown separately.
    // oracle-change: Univer Sheets was retimed on a Mac.
    excel:
      "You can compare the speed grades of Excel, LibreOffice Calc, GridCraft and GenOffice Sheets with each other. They cover only opening, pasting and saving, not recalculating, filtering, sorting or PivotTables. Univer Sheets’ grade comes from a separate comparison with GridCraft, so it isn’t on the same scale.",
    // oracle-change: Google Sheets has its own test against GridCraft’s web edition, so the note names all three tests.
    // oracle-change: One Mac test on December 27 grades all three Sibelius page apps, so that page has no two-test note.
    // oracle-change: The desktop comparison supplies OpenClaw’s grade alongside the separate Hermes terminal test.
    manus:
      "Speed grades here come from two separate tests, so they can’t all be compared with each other. OpenClaw appears in both tests; its grade comes from the one with Manus.",
    // oracle-change: OneNote was timed against NoteCraft on December 27, apart from the AFFiNE test.
    onenote:
      "Speed grades here come from two separate tests, so they can’t all be compared with each other. NoteCraft appears in both tests; its grade comes from the one with Microsoft OneNote.",
    // oracle-change: Vikunja now uses the network trial against Todoist.
    todoist:
      "Speed grades here come from two separate tests, so they can’t all be compared with each other. Vikunja appears in both tests; its grade comes from the one with Todoist.",
    // oracle-change: three desktop apps were timed against Google Docs on a Mac.
    // oracle-change: One scale now, through Google Docs.
    "google-docs":
      "Speed grades here come from two tests. Google Docs ran in both, and we used it to put ONLYOFFICE Document Editor and GenOffice Docs on the same scale as the Google Docs test. This assumes ONLYOFFICE Document Editor and GenOffice Docs and Google Docs would differ by as much on those jobs.",
    // oracle-change: Calc is now linked through GridCraft, and Univer keeps its own test’s grade.
    "google-sheets":
      "Speed grades here come from separate tests. GridCraft ran the same jobs against Google Sheets, Univer Sheets and LibreOffice Calc on a Mac, and we used it to put Univer Sheets and LibreOffice Calc on Google Sheets’ scale. GridCraft’s table grade is from the Excel comparison and covers opening, pasting and saving.",
    // oracle-change: These tests can’t be linked job by job, so each app keeps its own test’s grade.
    illustrator:
      "Speed grades here come from two separate tests, so they can’t all be compared with each other. VectorCraft appears in both tests; its grade comes from the one with Adobe Illustrator.",
    indesign:
      "Speed grades here come from two separate tests, so they can’t all be compared with each other. DesignCraft appears in both tests; its grade comes from the one with Adobe InDesign.",
    // oracle-change: LibreCAD now has its own Mac test with CADCraft, beside the Linux one.
    // oracle-change: AutoCAD’s page now grades all four apps from one session.
    // oracle-change: Lucidchart has no note. Graphviz Online and Mermaid Live Editor show their grades only under Performance.
    // oracle-change: PowerPoint has no line under its table. The test details say which test each grade comes from.
    // oracle-change: iTerm2 is now on Ghostty’s scale through Warp.
    warp: "Speed grades here come from two tests. Warp ran in both, and we used it to put iTerm2 on the same scale as the Warp test. This assumes iTerm2 and Warp would differ by as much on those jobs.",
    // oracle-change: The three-app test is separate from the main pair grades.
    pixelmator:
      "The table compares Pixelmator Pro with Compositor on one file and PhotoCraft with Compositor on another. The M5 test below uses the same file for all three and doesn’t affect Overall.",
    // oracle-change: DbGate is now linked to the DBeaver test through DataGrip.
    datagrip:
      "Speed grades here come from two tests. DataGrip ran in both, and we used it to put DbGate on the same scale as the DataGrip test. This assumes DbGate and DataGrip would differ by as much on those jobs.",
    // oracle-change: Photoshop has no line under its table. The test details say which test each grade comes from.
  };
  // oracle-change: Emdash and Nextcloud are no longer linked, so their pages name two separate tests.
  // oracle-change: Conductor’s page now has one test for all three apps, so it has no two-test note.
  delete expectedBySlug.conductor;
  expectedBySlug.dropbox =
    "Speed grades here come from two separate tests, so they can’t all be compared with each other. Syncthing appears in both tests; its grade comes from the one with Dropbox.";
  const actualBySlug: Record<string, string> = {};
  for (const guide of alternatives) {
    const { originalScores, rows, fieldwork } = guideScores(guide);
    if (!fieldwork?.trial) continue;
    const note = separateTests(
      fieldwork.trial,
      fieldwork.additionalTrials ?? [],
      fieldwork.trial.timedAs?.[guide.name] ?? guide.name,
    )?.sentence;
    if (!note) continue;
    actualBySlug[guide.slug] = note;
    const products = [
      originalGrades(guide.name, guide.name, "", originalScores, "r0"),
      ...guide.apps.map((app) => {
        const row = rows.find((item) => item.id === app.id);
        return appGrades(
          app,
          row?.app ?? app.name,
          row,
          fieldwork,
          "r-" + app.id,
        );
      }),
    ];
    const view = render(<GradeTable products={products} notice={note} />);
    const noticeEl = Array.from(view.container.querySelectorAll("p")).find(
      (el) => el.textContent === note,
    );
    const table = view.container.querySelector("table");
    assert(table && noticeEl);
    expect(
      noticeEl.closest("details")?.querySelector("summary")?.textContent,
    ).toContain("About these grades");
  }
  // oracle-change: the second Dropbox page test now has Dropbox too, so the note names Google Drive.
  assert(expectedBySlug.dropbox);
  expectedBySlug.dropbox = expectedBySlug.dropbox.replace(
    "the one with Dropbox.",
    "the one with Google Drive.",
  );
  expect(actualBySlug).toEqual(expectedBySlug);

  // oracle-change: LibreCAD and QCAD now share AutoCAD’s session, so their reviews carry no note.
  const actualReviews: Record<string, string> = {};
  for (const rev of reviews) {
    const report = reviewReport(rev);
    if (report.separateSpeedNotice) {
      actualReviews[rev.id] = report.separateSpeedNotice;
    }
  }
  expect(actualReviews).toEqual({
    // oracle-change: Both Substance comparisons use Mac apps, while Get installs the web editions.
    texturecraft:
      "TextureCraft and Substance 3D Painter were timed in separate tests, so their speed grades can’t be compared directly.",
    materialcraft:
      "MaterialCraft and Substance 3D Designer were timed in separate tests, so their speed grades can’t be compared directly.",
    // oracle-change: Google Calendar now takes its grade from the Thunderbird comparison.
    calendar:
      "Agent-Native Calendar and Google Calendar were timed in separate tests, so their speed grades can’t be compared directly.",
    // oracle-change: The new Lucidchart test is separate from the Linux flowchart trial.
    mermaid:
      "Mermaid Live Editor and Lucidchart were timed in separate tests, so their speed grades can’t be compared directly.",
    // oracle-change: Super Productivity keeps its December 26 grade.
    "super-productivity":
      "Super Productivity and Todoist were timed in separate tests, so their speed grades can’t be compared directly.",
    // oracle-change: MarkText and Typora are now timed in one test, so its note is gone.
    // oracle-change: VS Code and the OSS edition now share one trial.
    hyperframes:
      "HyperFrames and Adobe After Effects were timed in separate tests, so their speed grades can’t be compared directly.",
    // oracle-change: StackEdit was timed against Zettlr separately from Typora.
    stackedit:
      "StackEdit and Typora were timed in separate tests, so their speed grades can’t be compared directly.",
  });

  const base = {
    summary: "",
    method: "",
    source: "",
    images: [],
    platform: "mac" as const,
    runs: [
      { app: "AppA", tasks: [] },
      { app: "AppB", tasks: [] },
    ],
  };
  const three = separateTests(base, [
    {
      ...base,
      graded: true,
      platform: "linux",
      runs: [
        { app: "AppB", tasks: [] },
        { app: "AppC", tasks: [] },
      ],
    },
    {
      ...base,
      graded: true,
      platform: "linux",
      runs: [
        { app: "AppB", tasks: [] },
        { app: "AppD", tasks: [] },
      ],
    },
  ]);
  expect(three?.sentence).toContain("three separate tests");
});

it("never says a graded app has no speed grade on any comparison or review panel", () => {
  const panels = new Map<string, { text: string; href: string | undefined }>();
  for (const guide of alternatives) {
    const { originalScores, rows, fieldwork } = guideScores(guide);
    const trials = [
      ...(fieldwork?.trial ? [fieldwork.trial] : []),
      ...(fieldwork?.additionalTrials ?? []),
    ];
    if (!trials.length) continue;
    const outside = alternativesGuide(guide.slug)?.outside ?? [];
    const products = [
      originalGrades(guide.name, guide.name, "", originalScores, "r0"),
      ...[...guide.apps, ...outside].map((app) => {
        const row = rows.find((item) => item.id === app.id);
        return appGrades(
          app,
          row?.app ?? app.name,
          row,
          fieldwork,
          "r-" + app.id,
        );
      }),
    ];
    for (const product of products) {
      if (product.cells[2]?.value == null) continue;
      const panel = gradePanels({ product, products, trials }).find(
        (item) => item.label === "Performance",
      );
      const text = render(<>{panel?.panel}</>).container.textContent;
      const key = guide.slug + " / " + product.name;
      expect({ key, text }).not.toMatchObject({
        text: expect.stringContaining("has no speed grade"),
      });
      panels.set(key, { text, href: panel?.href });
    }
  }
  for (const rev of reviews) {
    const report = reviewReport(rev);
    const original = reviewOriginal(rev);
    const own = appGrades(
      { id: rev.id, name: rev.name, icon: "" },
      rev.name,
      report.score,
      undefined,
      "r1",
    );
    const originalProduct = originalGrades(
      original.name,
      original.name,
      "",
      report.originalScores,
      "r0",
    );
    if (report.originalSpeedHref && originalProduct.cells[2]) {
      originalProduct.cells[2] = {
        ...originalProduct.cells[2],
        performanceHref: report.originalSpeedHref,
      };
    }
    const products = [own, originalProduct];
    for (const product of products) {
      if (product.cells[2]?.value == null) continue;
      const panel = gradePanels({
        product,
        products,
        trials: report.panelTrials,
      }).find((item) => item.label === "Performance");
      const text = render(<>{panel?.panel}</>).container.textContent;
      const key = "reviews/" + rev.id + " / " + product.name;
      expect({ key, text }).not.toMatchObject({
        text: expect.stringContaining("has no speed grade"),
      });
      panels.set(key, { text, href: panel?.href });
    }
  }
  const scribus = panels.get("indesign / Scribus");
  expect(scribus?.text).toContain("DesignCraft");
  expect(scribus?.text).toContain("Scribus");
  // oracle-change: LibreCAD and QCAD were timed beside AutoCAD, so their reviews need no separate-test panel.
  for (const id of ["librecad", "qcad"])
    expect(panels.get("reviews/" + id + " / AutoCAD")?.text).not.toContain(
      "separate test",
    );
});

it("counts the ten native CapCut projects for Concat alone", () => {
  const guide = alternatives.find((g) => g.slug === "capcut");
  assert(guide);
  const row = guideScores(guide).rows.find((r) => r.app === "Concat");
  assert(row);
  const scored = guideScore(row);
  expect(scored.compatibility).toMatchObject({ passed: 7, total: 10 });
  expect(appValues(scored).cells[1]?.value).toBe(70);
  expect(letterGrade(70)).toBe("C");
  expect(scored.counted).toContain("Compatibility");
  expect(fileGrade("capcut", "Shotcut")?.total).toBe(2);
});

it.each(["de-DE", "hi-IN"] as const)(
  "keeps cross-guide speed links in %s in the table and popover",
  async (locale) => {
    const guide = alternatives.find((entry) => entry.slug === "excel");
    assert.isDefined(guide);
    const scores = guideScores(guide);
    const app = guide.apps.find((entry) => entry.id === "univer");
    assert.isDefined(app);
    const row = scores.rows.find((entry) => entry.id === app.id);
    assert.isDefined(row);
    const product = appGrades(
      app,
      app.name,
      row,
      scores.fieldwork,
      "reports-univer",
    );
    const products = [product];
    const messages = await loadDocsMessages(locale);
    const expected =
      "/" +
      locale.toLowerCase() +
      "/apps/alternatives/google-sheets/#performance";
    for (const withPanels of [false, true]) {
      const view = testingRender(
        <AgentNativeI18nProvider
          catalog={docsI18nCatalog}
          initialLocale={locale}
          initialMessages={messages}
        >
          <GradeTable
            products={products}
            panels={
              withPanels
                ? (product) => gradePanels({ product, products })
                : undefined
            }
          />
        </AgentNativeI18nProvider>,
      );
      const links = view.container.querySelectorAll(
        'a[href$="/google-sheets/#performance"]',
      );
      expect(Array.from(links, (link) => link.getAttribute("href"))).toEqual(
        withPanels ? [expected, expected] : [expected],
      );
      view.unmount();
    }
  },
);

it("keeps each recommendation with its qualification in a separate list item", () => {
  const text = alternativesGuide("arc")?.quickTake;
  assert.isDefined(text);
  const { getAllByRole } = render(<QuickTake text={text} />);
  const choices = getAllByRole("listitem");
  expect(choices).toHaveLength(3);
  expect(choices.at(0)?.textContent).toContain("Zen");
  expect(choices.at(0)?.textContent).toContain("verify the import");
  expect(choices.at(1)?.textContent).toContain("Brave");
  expect(choices.at(2)?.textContent).toContain("Arc");
});

it("names Firefox in the Chrome Quick take and counts bookmark imports", () => {
  const chrome = alternativesGuide("google-chrome");
  // oracle-change: The hero raises the extension question. App names belong in the Quick take.
  expect(chrome?.lead).toContain("extension Chrome dropped");
  expect(chrome?.quickTake).toContain("Firefox");
  expect(chrome?.overview).toContain("Firefox");
  for (const slug of ["arc", "google-chrome"]) {
    for (const app of ["Brave", "Zen", "Firefox"]) {
      const result = fileGrade(slug, app);
      assert.isDefined(result);
      expect(fileSample(result)).toBe("20 of 20 bookmarks");
    }
  }
});

it.each(DOCS_LOCALES)(
  "keeps the folder copy scope in the compatibility cell, preview and panel in %s",
  async (locale) => {
    const guide = alternatives.find((g) => g.slug === "finder");
    assert(guide);
    const scores = guideScores(guide);
    // oracle-change: RustyFiles' count now includes making and unpacking a ZIP, which lost a link.
    for (const [id, passed, total, key] of [
      ["rustyfiles", "10", "12", "folderZipCount"],
      ["mucommander", "0", "10", "folderCopyCount"],
    ] as const) {
      const app = [
        ...guide.apps,
        ...(alternativesGuide("finder")?.outside ?? []),
      ].find((a) => a.id === id);
      assert(app, id);
      const row = scores.rows.find((r) => r.id === app.id);
      assert(row, id);
      const product = appGrades(
        app,
        app.name,
        row,
        scores.fieldwork,
        "reports-" + app.id,
      );
      const products = [product];
      const messages = await loadDocsMessages(locale);
      assert(messages);
      const expected = messages.grades[key]
        .replace("{{passed}}", passed)
        .replace("{{total}}", total);
      const panel = gradePanels({ product, products }).find(
        (p) => p.label === "Compatibility",
      )?.panel;
      const view = testingRender(
        <AgentNativeI18nProvider
          catalog={docsI18nCatalog}
          initialLocale={locale}
          initialMessages={messages}
        >
          <GradeTable products={products} />
          <PreviewGrades product={product} products={products} />
          <section>{panel}</section>
        </AgentNativeI18nProvider>,
      );
      expect(
        view.getAllByText(expected).filter((el) => el.closest(".sr-only")),
      ).toHaveLength(2);
      expect(view.container.querySelector("section")?.textContent).toContain(
        expected,
      );
      view.unmount();
    }
  },
);

it.each(DOCS_LOCALES.filter((locale) => locale !== "en-US"))(
  "keeps the localized save scope in the compatibility cell, preview and panel in %s",
  async (locale) => {
    const guide = alternatives.find((g) => g.slug === "vs-code");
    assert(guide);
    const scores = guideScores(guide);
    const app = guide.apps.find((a) => a.name === "Zed");
    assert(app);
    const row = scores.rows.find((r) => r.id === app.id);
    assert(row);
    const product = appGrades(
      app,
      app.name,
      row,
      scores.fieldwork,
      "reports-zed",
    );
    const products = [product];
    const messages = await loadDocsMessages(locale);
    assert(messages);
    const expected = messages.grades.saveProjectCount
      .replace("{{passed}}", "9")
      .replace("{{total}}", "10");
    const panel = gradePanels({ product, products }).find(
      (p) => p.label === "Compatibility",
    )?.panel;
    const view = testingRender(
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale={locale}
        initialMessages={messages}
      >
        <GradeTable products={products} />
        <PreviewGrades product={product} products={products} />
        <section>{panel}</section>
      </AgentNativeI18nProvider>,
    );
    expect(
      view.getAllByText(expected).filter((el) => el.closest(".sr-only")),
    ).toHaveLength(2);
    expect(view.container.querySelector("section")?.textContent).toContain(
      expected,
    );
    expect(view.container.textContent).toContain(
      messages.grades.separateFileTest,
    );
    expect(view.container.textContent).not.toContain("save fidelity only");
  },
);

it("selects the translation for each specific file test", () => {
  for (const [slug, app, key] of [
    ["chatgpt", "Open WebUI", "chatJsonCount"],
    ["chatgpt", "Gemini", "markdownTextCount"],
    ["chatgpt", "Jan", "markdownIndexCount"],
    ["manus", "OpenClaw", "skillFileCount"],
    ["claude-code", "Codex CLI", "blankLineCount"],
    ["lucidchart", "drawDB", "openFormatCount"],
    ["photoshop", "GIMP", "otherFilesCount"],
    ["figma", "Agent-Native Design", "openingCount"],
  ] as const) {
    const result = fileGrade(slug, app);
    assert(result);
    expect(localizedFileSample(result, (key) => key)).toBe("grades." + key);
  }
});
