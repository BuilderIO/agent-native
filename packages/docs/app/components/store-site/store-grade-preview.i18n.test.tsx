import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { localizeFeatureGrid } from "../../lib/feature-rows.server";
import { guideScores } from "../../lib/store-report.server";
import { localizedTaskLabels } from "../../lib/task-labels.server";
import { DOCS_LOCALES } from "../docs-locale";
import { alternatives } from "./store-alternatives-data";
import { GoodAndBad } from "./store-app-review";
import { PreviewGrades } from "./store-grade-preview";
import { appGrades, originalGrades } from "./store-grade-table";

const NON_ENGLISH_LOCALES = DOCS_LOCALES.filter((l) => l !== "en-US");

async function renderGuidePreviews(
  slug: string,
  locale: (typeof DOCS_LOCALES)[number],
  name?: string,
) {
  const guide = alternatives.find((item) => item.slug === slug);
  if (!guide) throw new Error("Missing guide: " + slug);
  const messages = await loadDocsMessages(locale);
  const report = guideScores(guide);
  const grid = localizeFeatureGrid(locale, guide.slug, report.fieldwork?.grid);
  const trials = [
    ...(report.fieldwork?.trial ? [report.fieldwork.trial] : []),
    ...(report.fieldwork?.additionalTrials ?? []),
  ];
  const taskLabels = localizedTaskLabels(locale, trials);
  const original = originalGrades(
    guide.name,
    guide.name,
    "",
    report.originalScores,
    "reports",
  );
  const options = report.rows.map((row) =>
    appGrades(
      { id: row.id, name: row.app, icon: "" },
      row.app,
      row,
      report.fieldwork,
      "reports",
    ),
  );
  const products = [original, ...options];
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      initialLocale={locale}
      initialMessages={messages}
    >
      <div>
        {products
          .filter((item) => !name || item.name === name)
          .map((product) => (
            <PreviewGrades
              key={product.name}
              product={product}
              products={products}
              grid={grid}
              trials={trials}
              results={report.rows}
              taskLabels={taskLabels}
            />
          ))}
      </div>
    </AgentNativeI18nProvider>,
  );
  return { html, grid, taskLabels, trials };
}

describe("store-grade-preview i18n", () => {
  it.each(["en-US", "de-DE"] as const)(
    "shows the graded Mac workbook timings in the GenOffice Sheets preview (%s)",
    async (locale) => {
      const { html } = await renderGuidePreviews(
        "excel",
        locale,
        "GenOffice Sheets",
      );
      for (const time of ["1.31 s", "3.87 s", "2.86 s", "2.78 s"]) {
        expect(html).toContain(time);
      }
      expect(html).not.toContain("1.62 s");
      expect(html).not.toContain("1.57 s");
    },
  );

  it("localizes shared preview copy, feature rows, and speed task labels on German Ableton Live", async () => {
    const { html } = await renderGuidePreviews("ableton-live", "de-DE");
    expect(html).not.toContain("What openDAW can do");
    expect(html).not.toContain("What Ableton Live can do");
    expect(html).not.toContain("Recording a MIDI keyboard");
    expect(html).not.toContain("How long each task took");
    expect(html).not.toContain("Lower is faster.");
    expect(html).not.toContain("See the features table");
    expect(html).not.toContain("See the speed tests");
    expect(html).not.toContain("Partial support or a mod counts as half.");
    expect(html).not.toContain(
      "Export the 125-second song as 16-bit, 48 kHz stereo WAV",
    );
    expect(html).not.toContain(
      "Import a 24,000-note MIDI file into the piano roll",
    );
    expect(html).toContain("Was openDAW kann");
    expect(html).toContain("MIDI-Keyboard");
  });

  it("localizes shared preview copy, feature rows, and speed task labels on German Acrobat", async () => {
    const { html } = await renderGuidePreviews("acrobat", "de-DE");
    expect(html).not.toContain("What Adobe Acrobat can do");
    expect(html).not.toContain("How long each task took");
    expect(html).not.toContain("Lower is faster.");
    expect(html).not.toContain("See the features table");
    expect(html).not.toContain("See the speed tests");
    expect(html).not.toContain("Partial support or a mod counts as half.");
    expect(html).toContain("Was ");
  });

  it("resolves localized feature rows and speed task labels across all 10 non-English locales", async () => {
    for (const locale of NON_ENGLISH_LOCALES) {
      for (const slug of ["ableton-live", "acrobat"]) {
        const { html, taskLabels, trials } = await renderGuidePreviews(
          slug,
          locale,
        );
        expect(html, `${locale}/${slug} leaked What ... can do`).not.toContain(
          " can do</p>",
        );
        expect(
          html,
          `${locale}/${slug} leaked How long each task took`,
        ).not.toContain("How long each task took");
        expect(html, `${locale}/${slug} leaked Lower is faster`).not.toContain(
          "Lower is faster.",
        );
        expect(
          html,
          `${locale}/${slug} leaked See the features table`,
        ).not.toContain("See the features table");
        const taskCount = trials.reduce(
          (acc, tr) =>
            acc + tr.runs.reduce((rAcc, run) => rAcc + run.tasks.length, 0),
          0,
        );
        expect(
          Object.keys(taskLabels ?? {}).length,
          `${locale}/${slug} missing taskLabels`,
        ).toBeGreaterThanOrEqual(Math.min(taskCount, 1));
      }
    }
  });

  it("localizes Development panels (openDAW, Helio, PdfCraft), chart ranges, and caveats in German and Hindi", async () => {
    for (const [locale, november, autumn, summer] of [
      [
        "de-DE",
        "November 2026",
        "September bis November 2026",
        "Juni bis November 2026",
      ],
      ["hi-IN", "नवंबर 2026", "सितंबर से नवंबर 2026", "जून से नवंबर 2026"],
    ] as const) {
      const ableton = await renderGuidePreviews("ableton-live", locale);
      expect(ableton.html).not.toContain(
        "a public release in each of the last 12 months",
      );
      expect(ableton.html).not.toContain(
        "public releases in 2 of the last 12 months",
      );
      expect(ableton.html).not.toContain("June to November 2026");
      expect(ableton.html).toContain("openDAW");
      expect(ableton.html).toContain("Helio");
      expect(ableton.html).toContain("12");
      expect(ableton.html).toContain("2");

      const acrobat = await renderGuidePreviews("acrobat", locale);
      expect(acrobat.html).not.toContain(
        "public releases in 1 of 1 full month, November 2026",
      );
      expect(acrobat.html).not.toContain("September to November 2026");
      expect(acrobat.html).not.toContain("First released on");
      expect(acrobat.html).toContain("PdfCraft");

      expect(acrobat.html).toContain(november);
      expect(acrobat.html).toContain(autumn);
      expect(ableton.html).toContain(summer);
    }
  });

  it("localizes partial, historical, commercial special-case, and Photoshop release notes across all 10 locales while preserving English", async () => {
    const enAbleton = await renderGuidePreviews("ableton-live", "en-US");
    expect(enAbleton.html).toContain(
      "openDAW had a public release in each of the last 12 months",
    );
    expect(enAbleton.html).toContain(
      "Helio had public releases in 2 of the last 12 months",
    );
    const enAcrobat = await renderGuidePreviews("acrobat", "en-US");
    expect(enAcrobat.html).toContain(
      "PdfCraft had public releases in 1 of 1 full month, November 2026",
    );

    for (const locale of NON_ENGLISH_LOCALES) {
      for (const slug of ["photoshop", "miro", "apple-notes"]) {
        const { html } = await renderGuidePreviews(slug, locale);
        expect(
          html,
          `${locale}/${slug} leaked English releaseSummary`,
        ).not.toContain("public releases in ");
        expect(
          html,
          `${locale}/${slug} leaked English every-month`,
        ).not.toContain("a public release in each of the last ");
        expect(
          html,
          `${locale}/${slug} leaked English partialNote`,
        ).not.toContain("We couldn’t find release dates for");
        expect(
          html,
          `${locale}/${slug} leaked English Photoshop note`,
        ).not.toContain("Adobe calls 27.11 its September release");
        expect(
          html,
          `${locale}/${slug} leaked English macOS note`,
        ).not.toContain("is part of macOS, which Apple updated");
      }
    }
  });

  it("localizes The good and The bad headings in German and Hindi while preserving English", async () => {
    const verdict = { good: ["Fast."], bad: ["Large."] };
    for (const [locale, good, bad] of [
      ["en-US", "The good", "The bad"],
      ["de-DE", "Das Gute", "Das Schlechte"],
      ["hi-IN", "अच्छी बातें", "कमियाँ"],
    ] as const) {
      const messages = await loadDocsMessages(locale);
      const html = renderToStaticMarkup(
        <AgentNativeI18nProvider
          catalog={docsI18nCatalog}
          initialLocale={locale}
          initialMessages={messages}
        >
          <GoodAndBad verdict={verdict} />
        </AgentNativeI18nProvider>,
      );
      expect(html).toContain(good);
      expect(html).toContain(bad);
      expect(html.includes("The good")).toBe(locale === "en-US");
      expect(html.includes("The bad")).toBe(locale === "en-US");
    }
  });
});
