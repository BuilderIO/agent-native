import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { DOCS_LOCALES } from "../docs-locale";
import { ReviewMods } from "./store-app-mods";

const NON_ENGLISH_LOCALES = DOCS_LOCALES.filter((l) => l !== "en-US");

async function renderReviewMods(
  appId: string,
  name: string,
  locale: (typeof DOCS_LOCALES)[number],
) {
  const messages = await loadDocsMessages(locale);
  const seg = locale === "en-US" ? "" : `/${locale.toLowerCase()}`;
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[`${seg}/apps/reviews/${appId}/`]}>
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale={locale}
        initialMessages={messages}
      >
        <ReviewMods appId={appId} name={name} />
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
}

describe("ReviewMods i18n", () => {
  it("localizes German Audacity and PhotoCraft ReviewMods heading, modIntro, and What are mods? while preserving English", async () => {
    const deAudacityHtml = await renderReviewMods(
      "audacity",
      "Audacity",
      "de-DE",
    );
    expect(deAudacityHtml).not.toContain("What are mods?");
    expect(deAudacityHtml).not.toContain("See all mods");
    expect(deAudacityHtml).not.toContain("In the Agent-Native desktop app");
    expect(deAudacityHtml).not.toContain("Open a mod below");
    expect(deAudacityHtml).toContain("Alle Mods anzeigen");
    expect(deAudacityHtml).toContain("Was sind Mods?");
    expect(deAudacityHtml).not.toContain("KI-Konto");
    expect(deAudacityHtml).toContain("Agent-Native");

    const dePhotoCraftHtml = await renderReviewMods(
      "photocraft",
      "PhotoCraft",
      "de-DE",
    );
    expect(dePhotoCraftHtml).not.toContain("What are mods?");
    expect(dePhotoCraftHtml).not.toContain("In the Agent-Native desktop app");
    expect(dePhotoCraftHtml).toContain("PhotoCraft");
    expect(dePhotoCraftHtml).not.toContain("KI-Konto");

    const enAudacityHtml = await renderReviewMods(
      "audacity",
      "Audacity",
      "en-US",
    );
    expect(enAudacityHtml).toContain("What are mods?");
    expect(enAudacityHtml).toContain("See all mods");
    // oracle-change: Lead with what mods do, leaving account setup to installation.
    expect(enAudacityHtml).toContain("Add features</strong>");
    expect(enAudacityHtml).not.toContain("AI account connected to the app.");

    const enPhotoCraftHtml = await renderReviewMods(
      "photocraft",
      "PhotoCraft",
      "en-US",
    );
    // oracle-change: Source-editable apps use the current agent and the exact Desktop command.
    expect(enPhotoCraftHtml).toContain("Customize PhotoCraft further");
    expect(enPhotoCraftHtml).toContain(
      "Make a mod</strong> and tell your agent",
    );
  });

  it.each(NON_ENGLISH_LOCALES)(
    "names PhotoCraft in the %s mods introduction",
    async (locale) => {
      const html = await renderReviewMods("photocraft", "PhotoCraft", locale);
      expect(html).toContain("PhotoCraft");
    },
  );

  it("localizes ReviewMods across all 10 non-English locales with a highlighted benefit", async () => {
    for (const locale of NON_ENGLISH_LOCALES) {
      for (const [appId, name] of [
        ["audacity", "Audacity"],
        ["photocraft", "PhotoCraft"],
      ] as const) {
        const html = await renderReviewMods(appId, name, locale);
        expect(html).not.toContain("What are mods?");
        expect(html).not.toContain("See all mods");
        expect(html).not.toContain("In the Agent-Native desktop app");
        expect(html).not.toContain("Open a mod below");
        expect(html).toContain("Agent-Native");
        expect(html).toContain("<strong");
      }
    }
  });
});
