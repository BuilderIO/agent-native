import { describe, expect, it } from "vitest";

import arSA from "../app/i18n/ar-SA";
import deDE from "../app/i18n/de-DE";
import enUS from "../app/i18n/en-US";
import esES from "../app/i18n/es-ES";
import frFR from "../app/i18n/fr-FR";
import hiIN from "../app/i18n/hi-IN";
import jaJP from "../app/i18n/ja-JP";
import koKR from "../app/i18n/ko-KR";
import ptBR from "../app/i18n/pt-BR";
import zhCN from "../app/i18n/zh-CN";
import zhTW from "../app/i18n/zh-TW";

const locales = {
  arSA,
  deDE,
  enUS,
  esES,
  frFR,
  hiIN,
  jaJP,
  koKR,
  ptBR,
  zhCN,
  zhTW,
};

// oracle-change(packages/docs/tests/footer-tagline.test.ts): the search title, footer and homepage share one brand line.
describe("footer tagline", () => {
  it("is the English homepage headline", () => {
    expect(enUS.homepage.footer.tagline).toBe(
      "Apps that adapt to every person.",
    );
  });

  it.each(Object.entries(locales))(
    "%s reuses its translated homepage headline",
    (_, locale) => {
      expect(locale.store.title).toBe(locale.homepage.footer.tagline);
      expect(locale.homepage.footer.tagline).toBe(
        locale.desktopHome.title.replace("{{word}}", locale.desktopHome.word),
      );
    },
  );
});
