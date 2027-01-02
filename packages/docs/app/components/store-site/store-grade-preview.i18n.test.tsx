import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { localizeFeatureGrid } from "../../lib/feature-rows.server";
import { guideScores } from "../../lib/store-report.server";
import { localizedTaskLabels } from "../../lib/task-labels.server";
import { DOCS_LOCALES } from "../docs-locale";
import {
  afterEffectsPerformance,
  afterEffectsTrial,
} from "./guides/after-effects-performance";
import { renderTrial } from "./guides/after-effects-render";
import { alternatives } from "./store-alternatives-data";
import { GoodAndBad } from "./store-app-review";
import { feedbackFor } from "./store-community-data";
import { EditorPerformance } from "./store-editor-performance";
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
              reports={feedbackFor(report.fieldwork, product.name)}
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
  it("keeps Hindi list endings consistent across ICU versions", async () => {
    const format = Intl.ListFormat.prototype.format;
    using formatter = vi
      .spyOn(Intl.ListFormat.prototype, "format")
      .mockImplementation(function (this: Intl.ListFormat, items) {
        const list = Array.from(items);
        const result = format.call(this, list);
        // Simulate Chromium's extra comma even on Node versions that omit it.
        return this.resolvedOptions().locale.startsWith("hi") && list.length > 2
          ? result.replace(/,? और /, ", और ")
          : result;
      });
    const { html } = await renderGuidePreviews("premiere-pro", "hi-IN");
    const timings = renderToStaticMarkup(
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale="hi-IN"
        initialMessages={await loadDocsMessages("hi-IN")}
      >
        <EditorPerformance
          trial={afterEffectsTrial}
          extras={[renderTrial]}
          slug="after-effects"
          text={afterEffectsPerformance}
          summary={afterEffectsPerformance.summary}
        />
      </AgentNativeI18nProvider>,
    );
    expect(timings).toContain(
      "Adobe After Effects, EffectCraft और HyperFrames",
    );
    expect(timings).toContain("HyperFrames · " + afterEffectsTrial.scope);
    expect(formatter).toHaveBeenCalled();
    expect(html).toContain("मिश्रित और");
    expect(html).not.toContain("मिश्रित, और");
  });
  it.each(["en-US", "de-DE"] as const)(
    "shows the graded Mac workbook timings in the GenOffice Sheets preview (%s)",
    async (locale) => {
      const { html } = await renderGuidePreviews(
        "excel",
        locale,
        "GenOffice Sheets",
      );
      // oracle-change: GenOffice Sheets and Excel were retimed on December 30.
      for (const time of ["1.28 s", "3.49 s", "2.14 s", "2.62 s"]) {
        // oracle-change: Times follow the reader’s number format.
        expect(html).toContain(
          locale === "de-DE" ? time.replace(".", ",") : time,
        );
      }
      expect(html).not.toMatch(/1[.,](62|57) s/);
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
      for (const slug of ["ableton-live", "acrobat", "indesign"]) {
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
        // oracle-change: A translated chart can still fall back to English for one task.
        for (const trial of trials) {
          for (const run of trial.runs) {
            for (const { task } of run.tasks) {
              expect(
                taskLabels?.[task],
                `${locale}/${slug} missing ${task}`,
              ).toBeTruthy();
            }
          }
        }
      }
    }
  });

  // oracle-change: Development panels say what the chart shows, without its dates and totals.
  it("says what each Development grade counted, in the reader’s language", async () => {
    const english = await renderGuidePreviews("ableton-live", "en-US");
    expect(english.html).toMatch(/The code (changes|has changed)/);
    expect(english.html).toContain("Counted changes per week<");
    for (const locale of NON_ENGLISH_LOCALES) {
      const { html } = await renderGuidePreviews("ableton-live", locale);
      const english =
        /The code|Counted changes|Tallest bar|Improvements (came|announced)/;
      expect({
        locale,
        named: html.includes("openDAW"),
        english: english.test(html),
      }).toEqual({ locale, named: true, english: false });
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
