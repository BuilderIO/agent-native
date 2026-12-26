import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nProvider } from "@agent-native/core/client/i18n";
import { useListingCopy, listingCopy } from "./store-listing-copy";
import enUS from "../../i18n/en-US";
import deDE from "../../i18n/de-DE";
import jaJP from "../../i18n/ja-JP";
import arSA from "../../i18n/ar-SA";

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
    for (const [locale, messages] of [
      ["de-DE", deDE],
      ["ja-JP", jaJP],
      ["ar-SA", arSA],
    ] as const) {
      const html = renderToStaticMarkup(
        <I18nProvider locale={locale} messages={{ "en-US": enUS, [locale]: messages }}>
          <Probe id="mailcraft" />
        </I18nProvider>,
      );
      expect(html).not.toContain(enMailcraft.overview);
      expect(html).not.toContain(enMailcraft.features[0]);
      expect(html).not.toContain("\u2014");
    }
  });
});
