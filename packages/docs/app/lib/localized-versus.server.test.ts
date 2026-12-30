import { readFileSync } from "node:fs";

import { expect, it } from "vitest";

import { openCodeVsPi } from "../components/store-site/guides/versus/opencode-vs-pi";
import { t3CodeVsOpenCode } from "../components/store-site/guides/versus/t3-code-vs-opencode";
import { walkVersusGuide } from "./guides-i18n-walk";
import { resolveUnit, type GuideI18nBundle } from "./guides-i18n.server";
import { storeMessages } from "./store-messages.server";

for (const guide of [openCodeVsPi, t3CodeVsOpenCode]) {
  it("covers the comparison text and timing labels for " + guide.slug, () => {
    for (const locale of Object.keys(storeMessages)) {
      if (locale === "en-US") continue;
      const { units } = JSON.parse(
        readFileSync(
          new URL(
            "../i18n/guides/" + locale + "/comparisons/" + guide.slug + ".json",
            import.meta.url,
          ),
          "utf8",
        ),
      ) as { units: GuideI18nBundle };
      const missing: string[] = [];
      const check = (id: string, en: string) => {
        const translation = resolveUnit(units, id, en);
        if (!translation && /[a-zA-Z]/.test(en)) missing.push(id);
        return translation ?? en;
      };
      const localized = walkVersusGuide(guide, check);
      guide.performance?.trial.runs[0]?.tasks.forEach(({ task }, index) =>
        check("vs:" + guide.slug + ".task[" + index + "]", task),
      );
      expect({ locale, missing }).toEqual({ locale, missing: [] });
      expect(localized.performance?.trial.runs).toEqual(
        guide.performance?.trial.runs,
      );
      expect(localized.grid.rows.map((row) => row.values)).toEqual(
        guide.grid.rows.map((row) => row.values),
      );
    }
  });
}
