import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import german from "../../i18n/de-DE";
import { units } from "../../i18n/guides/de-DE/app-about.json";
import { storeApps } from "./store-content";
import { useListingCopy, listingCopy } from "./store-listing-copy";

function Probe({ id }: { id: string }) {
  const copy = useListingCopy(id);
  return (
    <div>
      <p data-overview>{copy?.overview}</p>
      <ul>
        {copy?.features.map((f, i) => (
          <li key={i}>{f}</li>
        ))}
      </ul>
    </div>
  );
}

async function renderListing(
  id: string,
  locale: Parameters<typeof loadDocsMessages>[0],
) {
  return renderToStaticMarkup(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      initialLocale={locale}
      initialMessages={await loadDocsMessages(locale)}
    >
      <Probe id={id} />
    </AgentNativeI18nProvider>,
  );
}

describe("useListingCopy localized app-about packs", () => {
  it("keeps a custom overview alongside translated features", async () => {
    const messages = await loadDocsMessages("de-DE");
    expect(messages?.store.listing.lightcraft).toMatchObject({
      overview: german.store.listing.lightcraft.overview,
      features: { "0": units["app:lightcraft:features.0"].t },
    });
  });

  it("identifies the managed Anarlog version in localized setup guidance", async () => {
    const version = storeApps.find((app) => app.id === "anarlog")?.version;
    if (!version) throw new Error("Missing Anarlog Store version");
    for (const locale of ["en-US", "de-DE", "ja-JP", "ar-SA"] as const) {
      const html = await renderListing("anarlog", locale);
      expect(html).toContain(version);
      expect(html).toContain("Apple Speech");
      expect(html).toContain("Ollama");
      expect(html).toContain("LM Studio");
    }
    const english = await renderListing("anarlog", "en-US");
    expect(english).toMatch(/blocks connections to [^.]*Ollama and LM Studio/);
  });

  it("renders translated overview and features for de-DE, ja-JP, and ar-SA", async () => {
    const enMailcraft = listingCopy("mailcraft");
    if (!enMailcraft) throw new Error("Missing MailCraft listing");
    for (const locale of ["de-DE", "ja-JP", "ar-SA"] as const) {
      const html = await renderListing("mailcraft", locale);
      expect(html).not.toContain(enMailcraft.overview);
      expect(html).not.toContain(enMailcraft.features[0]);
      expect(html).not.toContain("\u2014");
    }
  });
});
