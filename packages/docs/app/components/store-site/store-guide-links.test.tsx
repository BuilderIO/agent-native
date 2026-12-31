import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";

import fileGrades from "../../../scripts/store-evidence/file-grades.json";
import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { loadLocalizedReview } from "../../lib/localized-review.server";
import { loader } from "../../routes/apps.alternatives.$slug";
import { DOCS_LOCALES } from "../docs-locale";
import { alternativesGuide, reviewOriginal, reviews } from "./guides";
import { creditTexts } from "./guides/picture-credits";
import { switchingCopy } from "./guides/switching";
import { StoreAlternatives } from "./store-alternatives";
import { alternatives } from "./store-alternatives-data";
import { notEnoughReviews } from "./store-community-data";
import { options } from "./store-comparison-sources";
import evidence from "./store-evidence-labels.json";
import { fileNotesFor } from "./store-file-results";
import { StoreReview } from "./store-review";
import { editionNotes } from "./store-scoring";

// The notes a reader can see beside a grade or an editor. A new one needs a line
// in every language of store-evidence-labels.json.
const readerNotes = [
  ...new Set(
    [
      ...Object.values(fileGrades).flatMap((test) =>
        Object.keys({
          ...test.passed,
          ...("counts" in test ? (test.counts as object) : {}),
          ...("separate" in test ? (test.separate as object) : {}),
        }).flatMap(fileNotesFor),
      ),
      ...Object.values(editionNotes),
      notEnoughReviews + ".",
      // A review also shows the other app’s pictures.
      ...reviews.flatMap((review) =>
        reviewOriginal(review).slides.map((slide) =>
          "caption" in slide ? slide.caption : undefined,
        ),
      ),
      ...Object.values(options).flatMap((item) => [
        item?.note,
        item?.docs?.label,
      ]),
    ].filter((note): note is string => Boolean(note)),
  ),
];

// Screen readers hear a picture’s description, so it is checked as an attribute.
const originalDescriptions = reviews.flatMap((review) =>
  reviewOriginal(review).slides.map(
    ({ alt }) =>
      'alt="' +
      alt
        .replaceAll("&", "&amp;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#x27;") +
      '"',
  ),
);

it("translates every file, edition and editor note", () => {
  const missing = Object.entries(evidence).flatMap(([locale, catalog]) =>
    readerNotes
      .filter((note) => !(note in catalog))
      .map((note) => locale + ": " + note),
  );
  expect(missing).toEqual([]);
});

it.each(DOCS_LOCALES)(
  "resolves every guide fragment in %s",
  async (locale) => {
    const seg = locale === "en-US" ? undefined : locale.toLowerCase();
    const messages = await loadDocsMessages(locale);
    if (!messages) throw new Error(locale);
    const quickTakeLabel = messages.grades.quickTake;
    const compareApps = messages.alternatives.compareApps;
    const comparisonIntros: string[] = [];
    const quoteCounts: Record<string, number> = {};
    const missing: string[] = [];
    const englishNotes: string[] = [];
    const openingErrors: string[] = [];
    let photoshopFilesLinked = false;
    let oldDrawingExercise: boolean | undefined;
    let phoneCredits = 0;
    let notionHtml = "";
    let cadHtml = "";
    const filterPages: { html: string; times: string[] }[] = [];
    let docsHtml = "";
    let sheetsHtml = "";
    let photocraftHtml = "";
    let designerHtml = "";
    function check(path: string, node: React.ReactNode) {
      const html = renderToStaticMarkup(
        <AgentNativeI18nProvider
          catalog={docsI18nCatalog}
          initialLocale={locale}
          initialMessages={messages}
        >
          <MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>
        </AgentNativeI18nProvider>,
      );
      const slug = path.split("/").at(-2);
      if (locale !== "en-US")
        for (const note of readerNotes)
          if (note.includes(" ") && html.includes(note))
            englishNotes.push(path + ": " + note);
      if (locale !== "en-US" && path.includes("/reviews/"))
        for (const alt of originalDescriptions)
          if (html.includes(alt)) englishNotes.push(path + ": " + alt);
      // English pages keep both.
      if (
        locale === "en-US" &&
        path.endsWith("/reviews/freecad/") &&
        !(
          html.includes("Needs the Premium plan.") &&
          originalDescriptions.some((alt) => html.includes(alt))
        )
      )
        englishNotes.push(path + ": lost its English caption or description");
      if (slug === "capcut" || slug === "google-photos") {
        comparisonIntros.push(html.slice(0, html.indexOf("<table")));
      }
      const isReview = path.includes("/reviews/");
      const advice = slug && !isReview && alternativesGuide(slug)?.quickTake;
      if (slug && path.includes("/reviews/"))
        quoteCounts[slug] = html.match(/<blockquote\b/g)?.length ?? 0;
      const label = ">" + quickTakeLabel + "</strong>";
      // oracle-change: Reviews already summarize both sides in The good and The bad.
      if (isReview && html.includes(label)) openingErrors.push(path);
      const table = html.indexOf('id="score-');
      if (
        advice &&
        (html.split(label).length !== 2 ||
          (table >= 0 && html.indexOf(label) > table))
      )
        openingErrors.push(path);
      if (path.endsWith("/reviews/photocraft/")) photocraftHtml = html;
      if (path.endsWith("/alternatives/google-sheets/")) sheetsHtml = html;
      if (path.endsWith("/alternatives/notion/")) notionHtml = html;
      if (path.endsWith("/alternatives/substance-3d-designer/"))
        designerHtml = html;
      if (path.endsWith("/alternatives/google-docs/")) docsHtml = html;
      if (path.endsWith("/reviews/super-productivity/")) {
        phoneCredits =
          html
            .split('id="use-on-a-phone"')[1]
            ?.split("</section>")[0]
            ?.match(/Super Productivity \(MIT\)/g)?.length ?? 0;
      }
      if (path.endsWith("/alternatives/autocad/")) cadHtml = html;
      // The GridCraft review compares only Excel and GridCraft.
      if (path.endsWith("/alternatives/excel/"))
        filterPages.push({
          html,
          times: ["0.80 s", "0.50 s", "2.58 s", "0.23 s"],
        });
      if (path.endsWith("/reviews/gridcraft/"))
        filterPages.push({ html, times: ["0.80 s", "2.58 s"] });
      const ids = new Set(
        Array.from(html.matchAll(/ id="([^"]+)"/g), (m) => m[1]),
      );
      if (path.endsWith("/alternatives/tldraw/")) {
        oldDrawingExercise =
          ids.has("sample-files") ||
          html.includes("/store-preview/samples/bug-triage");
      }
      if (path.endsWith("/alternatives/photoshop/")) {
        photoshopFilesLinked = html.includes('href="#file-compatibility"');
      }
      for (const [, id] of html.matchAll(/ href="#([^"]+)"/g))
        if (!ids.has(id)) missing.push(path + "#" + id);
    }
    const prefix = seg ? "/" + seg : "";
    for (const { slug } of alternatives) {
      const path = prefix + "/apps/alternatives/" + slug + "/";
      const page = await loader({
        params: { slug, ...(seg ? { locale: seg } : {}) },
        request: new Request("https://www.agent-native.com" + path),
      });
      if (!("title" in page)) throw new Error(path);
      check(path, <StoreAlternatives page={page} />);
    }
    for (const { id } of reviews) {
      const report = await loadLocalizedReview(seg, id);
      if (!report?.grid) throw new Error(id);
      const { questions, ...props } = report;
      check(
        prefix + "/apps/reviews/" + id + "/",
        <StoreReview
          {...props}
          grid={report.grid}
          {...(questions && { questions })}
        />,
      );
    }
    expect(photocraftHtml).toContain(
      ">" +
        (locale === "en-US" ? "Source code" : messages.store.source) +
        "</a>",
    );
    expect(
      photocraftHtml.includes(">Download the editable poster (PSD)</a>"),
    ).toBe(locale === "en-US");
    expect(photocraftHtml).toContain(
      "/store-preview/samples/psd/riviera-type.psd",
    );
    expect(comparisonIntros).toHaveLength(2);
    for (const intro of comparisonIntros) {
      expect(intro).toContain(`href="#interface">${compareApps}</a>`);
      expect(intro).not.toContain("/download/#store=app/");
    }
    expect(quoteCounts).toMatchObject({
      // oracle-change: The extra Google Drive report appears outside the scored sample.
      stackedit: 9,
      photocraft: 4,
      figcraft: 4,
    });
    expect(openingErrors).toEqual([]);
    expect(englishNotes).toEqual([]);
    // Filtering isn’t graded, so its times must still be listed on the page.
    expect(filterPages).toHaveLength(2);
    const filterShown = locale === "en-US" ? filterPages : [];
    expect(
      filterShown.flatMap(({ html, times }) =>
        ["(not graded)", ...times].filter((shown) => !html.includes(shown)),
      ),
    ).toEqual([]);
    const row = (id: string) =>
      sheetsHtml.split('<tr id="score-' + id + '"')[1]?.split("</tr>")[0];
    expect(notionHtml).toContain("Two-way relation");
    expect(notionHtml.includes("Both links survived a restart.")).toBe(
      locale === "en-US",
    );
    const customHeading =
      locale === "en-US" ? "Customization" : evidence[locale].Customization;
    expect(sheetsHtml).toContain('id="customization"');
    expect(sheetsHtml).toContain(customHeading);
    expect(
      locale === "en-US" || !sheetsHtml.includes(">Customize with mods"),
    ).toBe(true);
    // oracle-change: GridCraft was retimed with the other spreadsheet apps on December 30.
    expect(row("gridcraft")).toContain(" · D · 41/100");
    expect(row("gridcraft")).toContain(
      'href="' + prefix + '/apps/alternatives/excel/#performance"',
    );
    // oracle-change: One Mac test on December 30 and 31 times all four apps, so the page has one speed section.
    expect(row("univer")).toContain('href="#performance"');
    expect(row("libreoffice")).toContain('href="#performance"');
    for (const phrase of [
      "its own tests.",
      // oracle-change: The Development rule was replaced.
      "Open source apps: We look at the code merged",
      "For open source apps, a change to 100 or more lines",
      "in the app’s menus.",
      // oracle-change: One four-app table replaces the two extra spreadsheet tables, so no More tasks heading is left.
      // oracle-change: The one speed table is headed by the test's own title, not the generic heading of the two removed tables.
      "Recalculating, pasting and sorting a 120,000-row workbook",
      "Methodology",
      "Recalculate after changing one rate",
      "Paste 60,000 rows",
      "Sort by three columns",
    ]) {
      expect(sheetsHtml.includes(phrase)).toBe(locale === "en-US");
    }
    // The desktop timings stay visible without a second, unscaled grade list.
    expect(docsHtml).toContain("google-docs-desktop/README.md");
    // oracle-change: LibreOffice Writer is now soonest at every job in the five-app Google Docs test.
    expect(docsHtml).toContain(">100<");
    expect(docsHtml).not.toContain(">99.7<");
    const download = designerHtml.match(
      /download="substance-3d-designer-measurements\.csv" href="data:text\/csv;charset=utf-8,([^"]+)">([^<]+)<\/a>/,
    );
    if (!download?.[1] || !download[2])
      throw new Error("Missing Designer measurements download");
    const count = decodeURIComponent(download[1]).split("\r\n").length - 1;
    expect(download[2]).toContain(String(count));
    expect(download[2].includes("measurements (CSV)")).toBe(locale === "en-US");
    expect(designerHtml).not.toContain("Overall lässt es aus.");
    expect(phoneCredits).toBe(1);
    for (const id of ["cadcraft-total-paths", "cadcraft-group-circles"]) {
      // oracle-change: The replacement CAD recordings use responsive posters and load video after hydration.
      expect(cadHtml).toContain(
        "/store-preview/mods/" + id + "-result-800.webp",
      );
      expect(cadHtml).not.toContain("/store-preview/mods/" + id + ".mp4");
      expect(cadHtml).toContain('href="' + prefix + "/apps/mods/" + id + '/"');
    }
    expect(oldDrawingExercise).toBe(false);
    expect(photoshopFilesLinked).toBe(true);
    expect([...new Set(missing)]).toEqual([]);
  },
  60000,
);

// Labels are keyed by their English words, so a new one needs a line in every
// language of store-evidence-labels.json.
it("translates every row label, picture label and caption", () => {
  const sources = [
    ...reviews,
    ...reviews.map(reviewOriginal),
    ...alternatives,
    ...alternatives.map(({ slug }) => alternativesGuide(slug)),
  ];
  const names = new Set<string>();
  const labels = new Set<string>();
  function walk(value: unknown, parent: string) {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      for (const item of value) walk(item, parent);
      return;
    }
    for (const [key, item] of Object.entries(value)) {
      if (typeof item === "string") {
        if (key === "name") names.add(item);
        if (
          (key === "app" && parent === "rows") ||
          (parent === "images" && (key === "label" || key === "caption"))
        )
          labels.add(item);
      } else walk(item, Array.isArray(item) ? key : parent);
    }
  }
  walk(sources, "");
  const missing = Object.entries(evidence).flatMap(([locale, catalog]) =>
    [...labels]
      .filter((label) => !names.has(label) && !(label in catalog))
      .map((label) => locale + ": " + label),
  );
  expect(missing).toEqual([]);
});

it("translates every switching table and worded picture credit", () => {
  const english = [
    ...[
      ...reviews.map(({ original }) => original),
      ...alternatives.map(({ slug }) => slug),
    ].flatMap(switchingCopy),
    ...creditTexts().filter((text) => / (by|of|on|and) /.test(text)),
  ];
  const missing = Object.entries(evidence).flatMap(([locale, catalog]) =>
    english
      .filter((text) => !(text in catalog))
      .map((text) => locale + ": " + text),
  );
  expect(missing).toEqual([]);
  // oracle-change: review pictures' captions are now checked with the other notes above, and on the rendered pages.
});
