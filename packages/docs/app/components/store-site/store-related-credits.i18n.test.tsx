// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { loadLocalizedReview } from "../../lib/localized-review.server";
import { DOCS_LOCALES } from "../docs-locale";
import { StoreReview } from "./store-review";

const NON_ENGLISH_LOCALES = DOCS_LOCALES.filter((l) => l !== "en-US");

async function renderReview(
  slug: string,
  locale: (typeof DOCS_LOCALES)[number],
) {
  const seg = locale === "en-US" ? undefined : locale.toLowerCase();
  const report = await loadLocalizedReview(seg, slug);
  if (!report?.grid) throw new Error(`Missing review ${slug} for ${locale}`);
  const { questions, ...props } = report;
  const messages = await loadDocsMessages(locale);
  const path = seg ? `/${seg}/apps/reviews/${slug}/` : `/apps/reviews/${slug}/`;
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale={locale}
        initialMessages={messages}
      >
        <StoreReview
          {...props}
          grid={report.grid}
          {...(questions && { questions })}
        />
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
}

describe("RelatedGuides and Credits i18n", () => {
  it("localizes ComfyUI DE/HI Related guides, Midjourney card, Credits, and localized links while preserving English", async () => {
    const deHtml = await renderReview("comfyui", "de-DE");
    expect(deHtml.includes('id="performance"')).toBe(true);
    const root = document.createElement("div");
    root.innerHTML = deHtml;
    expect(
      root.querySelector('#score-comfyui a[href="#performance"]'),
    ).toBeTruthy();
    expect(deHtml).toContain("Verwandte Ratgeber");
    expect(deHtml).toContain(
      "Die kostenlose Alternative zu Midjourney im Vergleich",
    );
    expect(deHtml).toContain(">Bildnachweise<");
    expect(deHtml).toContain('href="/de-de/apps/alternatives/midjourney/"');
    expect(deHtml).not.toContain("Related guides");
    expect(deHtml).not.toContain("Compare the free Midjourney alternative");
    expect(deHtml).not.toContain(">Credits<");

    const hiHtml = await renderReview("comfyui", "hi-IN");
    expect(hiHtml).toContain("संबंधित गाइड");
    expect(hiHtml).toContain("मुफ़्त Midjourney विकल्प की तुलना करें");
    expect(hiHtml).toContain(">श्रेय<");
    expect(hiHtml).toContain('href="/hi-in/apps/alternatives/midjourney/"');
    expect(hiHtml).not.toContain("Related guides");
    expect(hiHtml).not.toContain("Compare the free Midjourney alternative");
    expect(hiHtml).not.toContain(">Credits<");

    const enHtml = await renderReview("comfyui", "en-US");
    expect(enHtml).toContain("Related guides");
    expect(enHtml).toContain("Compare the free Midjourney alternative");
    expect(enHtml).toContain(">Credits<");
    expect(enHtml).toContain('href="/apps/alternatives/midjourney/"');
  });

  it("localizes RelatedGuides heading, all related card labels, Credits, and hrefs across all 10 non-English locales", async () => {
    for (const locale of NON_ENGLISH_LOCALES) {
      const seg = locale.toLowerCase();

      const comfyHtml = await renderReview("comfyui", locale);
      expect(
        comfyHtml,
        `${locale}/comfyui leaked Related guides`,
      ).not.toContain("Related guides");
      expect(
        comfyHtml,
        `${locale}/comfyui leaked English Midjourney card`,
      ).not.toContain("Compare the free Midjourney alternative");
      expect(comfyHtml, `${locale}/comfyui leaked Credits`).not.toContain(
        ">Credits<",
      );
      expect(comfyHtml, `${locale}/comfyui missing localized link`).toContain(
        `href="/${seg}/apps/alternatives/midjourney/"`,
      );

      const opendawHtml = await renderReview("opendaw", locale);
      expect(
        opendawHtml,
        `${locale}/opendaw leaked Related guides`,
      ).not.toContain("Related guides");
      expect(
        opendawHtml,
        `${locale}/opendaw leaked English sibling review label`,
      ).not.toContain("Helio review");
      expect(opendawHtml, `${locale}/opendaw leaked Credits`).not.toContain(
        ">Credits<",
      );
      expect(
        opendawHtml,
        `${locale}/opendaw missing localized guide link`,
      ).toContain(`href="/${seg}/apps/alternatives/ableton-live/"`);
      expect(
        opendawHtml,
        `${locale}/opendaw missing localized sibling review link`,
      ).toContain(`href="/${seg}/apps/reviews/helio/"`);
    }
  });
});
