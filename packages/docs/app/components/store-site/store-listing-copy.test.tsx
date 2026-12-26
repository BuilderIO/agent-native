import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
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

describe("useListingCopy localized app-about packs", () => {
  it("renders translated overview and features for de-DE, ja-JP, and ar-SA", () => {
    const enMailcraft = listingCopy("mailcraft")!;
    for (const locale of ["de-DE", "ja-JP", "ar-SA"] as const) {
      const html = renderToStaticMarkup(
        <AgentNativeI18nProvider
          catalog={docsI18nCatalog}
          initialLocale={locale}
        >
          <Probe id="mailcraft" />
        </AgentNativeI18nProvider>,
      );
      expect(html).not.toContain(enMailcraft.overview);
      expect(html).not.toContain(enMailcraft.features[0]);
      expect(html).not.toContain("\u2014");
    }
  });
});
