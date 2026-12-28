import { assert, describe, expect, it } from "vitest";

import { loadDocsMessages } from "../../i18n";
import { sourceHash } from "../../lib/guides-i18n-walk";
import { modBenefits } from "./store-mod-benefits";
import { mods } from "./store-mods-data";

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

it("keeps translated mod instructions in the same slots as the English page", async () => {
  const expected: Record<string, string> = {};
  for (const { id } of mods) {
    const content = modBenefits(id, "en-US");
    if (!content) continue;
    const prefix = "mod:" + id + ":";
    expected[prefix + "intro"] = sourceHash(content.intro);
    expected[prefix + "howTo"] = sourceHash(content.howTo);
    content.points.forEach((point, index) => {
      expected[prefix + "points." + index] = sourceHash(point);
    });
  }
  const bundles = import.meta.glob<{
    default: { units: Record<string, { h: string; t: string }> };
  }>("../../i18n/guides/*/mod-benefits.json");
  expect(Object.keys(bundles)).toHaveLength(10);
  for (const [file, load] of Object.entries(bundles)) {
    const {
      default: { units },
    } = await load();
    const actual = Object.fromEntries(
      Object.entries(units).map(([key, unit]) => [
        key,
        unit.t.trim() && unit.h,
      ]),
    );
    expect({ [file]: actual }).toEqual({ [file]: expected });
  }
});
