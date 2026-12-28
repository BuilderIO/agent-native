import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { localizeFeatureGrid } from "../../lib/feature-rows.server";
import { guideScores } from "../../lib/store-report.server";
import { localizedTaskLabels } from "../../lib/task-labels.server";
import { DOCS_LOCALES } from "../docs-locale";
import { alternatives } from "./store-alternatives-data";
import { PreviewGrades } from "./store-grade-preview";
import { appGrades, originalGrades } from "./store-grade-table";

const NON_ENGLISH_LOCALES = DOCS_LOCALES.filter((l) => l !== "en-US");

async function renderGuidePreviews(
  slug: string,
  locale: (typeof DOCS_LOCALES)[number],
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
        {products.map((product) => (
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
});
