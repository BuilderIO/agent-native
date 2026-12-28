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
    expect(deAudacityHtml).toContain("KI-Konto");
    expect(deAudacityHtml).toContain("Agent-Native");

    const dePhotoCraftHtml = await renderReviewMods(
      "photocraft",
      "PhotoCraft",
      "de-DE",
    );
    expect(dePhotoCraftHtml).not.toContain("What are mods?");
    expect(dePhotoCraftHtml).not.toContain("In the Agent-Native desktop app");
    expect(dePhotoCraftHtml).toContain("PhotoCraft");
    expect(dePhotoCraftHtml).toContain("KI-Konto");

    const enAudacityHtml = await renderReviewMods(
      "audacity",
      "Audacity",
      "en-US",
    );
    expect(enAudacityHtml).toContain("What are mods?");
    expect(enAudacityHtml).toContain("See all mods");
    expect(enAudacityHtml).toContain("Open a mod below");
    expect(enAudacityHtml).toContain("AI account connected to the app.");

    const enPhotoCraftHtml = await renderReviewMods(
      "photocraft",
      "PhotoCraft",
      "en-US",
    );
    expect(enPhotoCraftHtml).toContain(
      "In the Agent-Native desktop app, you can ask AI for changes to PhotoCraft",
    );
  });

  it("localizes ReviewMods across all 10 non-English locales with AI connection disclosure preserved", async () => {
    for (const locale of NON_ENGLISH_LOCALES) {
      for (const [appId, name] of [
        ["audacity", "Audacity"],
        ["photocraft", "PhotoCraft"],
      ] as const) {
        const html = await renderReviewMods(appId, name, locale);
        expect(html, `${locale}/${appId} leaked What are mods?`).not.toContain(
          "What are mods?",
        );
        expect(html, `${locale}/${appId} leaked See all mods`).not.toContain(
          "See all mods",
        );
        expect(
          html,
          `${locale}/${appId} leaked English modIntro`,
        ).not.toContain("In the Agent-Native desktop app");
        expect(
          html,
          `${locale}/${appId} leaked English existing`,
        ).not.toContain("Open a mod below");
        expect(html, `${locale}/${appId} missing Agent-Native`).toContain(
          "Agent-Native",
        );
        if (appId === "photocraft") {
          expect(html, `${locale}/${appId} missing app name`).toContain(
            "PhotoCraft",
          );
        }
      }
    }
  });
});
