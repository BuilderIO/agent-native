import {
  AgentNativeI18nProvider,
  type LocaleCode,
} from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { ModsIntro } from "./store-mods-intro";

const locales: LocaleCode[] = [
  "en-US",
  "zh-CN",
  "zh-TW",
  "es-ES",
  "fr-FR",
  "de-DE",
  "ja-JP",
  "ko-KR",
  "pt-BR",
  "hi-IN",
  "ar-SA",
];

it.each(locales)(
  "links the app and the mod separately inside the %s caption",
  async (locale) => {
    const messages = await loadDocsMessages(locale);
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <AgentNativeI18nProvider
          catalog={docsI18nCatalog}
          initialLocale={locale}
          initialMessages={messages}
          persistPreference={false}
        >
          <ModsIntro search={null} searching={false} />
        </AgentNativeI18nProvider>
      </MemoryRouter>,
    );
    const caption = /<p[^>]*text-end[^>]*>(.*?)<\/p>/.exec(html)?.[1] ?? "";
    const links = [
      ...caption.matchAll(/<a[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/g),
    ]
      .map(([, href = "", label = ""]) => [
        href.slice(href.indexOf("/apps/")),
        label.replace(/<[^>]*>/g, ""),
      ])
      .sort();
    expect(links).toEqual([
      ["/apps/mods/photocraft-darkroom/", expect.stringMatching(/\S/)],
      ["/apps/store/photocraft/", "PhotoCraft"],
    ]);
    expect(html).not.toMatch(/<a\b(?:(?!<\/a>).)*<(?:a|button)\b/);
    expect(caption).not.toMatch(/\[(app|mod)\]|{{/);
  },
);
