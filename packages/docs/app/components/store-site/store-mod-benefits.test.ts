import { assert, describe, expect, it } from "vitest";

import { loadDocsMessages } from "../../i18n";
import { modBenefits } from "./store-mod-benefits";

describe("localized modBenefits via per-locale loader", () => {
  it("loads translated mod benefits for de-DE, ja-JP, and ar-SA without English fallback", async () => {
    const en = modBenefits("figcraft-classic-tools", "en-US");
    assert(en);
    for (const locale of ["de-DE", "ja-JP", "ar-SA"] as const) {
      await loadDocsMessages(locale);
      const loc = modBenefits("figcraft-classic-tools", locale);
      assert(loc);
      expect(loc.intro).not.toBe(en.intro);
      expect(loc.howTo).not.toBe(en.howTo);
      expect(loc.points.length).toBe(en.points.length);
      expect(loc.points[0]).not.toBe(en.points[0]);
      expect(loc.intro + loc.howTo + loc.points.join("")).not.toContain(
        "\u2014",
      );
    }
  });
});
