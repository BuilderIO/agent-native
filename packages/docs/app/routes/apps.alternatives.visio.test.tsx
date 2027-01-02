import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { assert, expect, it } from "vitest";

import { DOCS_LOCALES, sitePathForLocale } from "../components/docs-locale";
import { alternateLinksForPath } from "../components/docs-seo";
import { docsI18nCatalog, loadDocsMessages } from "../i18n";
import { storeMessages } from "../lib/store-messages.server";
import Page, { loader, meta } from "./$locale.apps.alternatives.visio";

const canonical = "/apps/alternatives/visio/";
it.each(DOCS_LOCALES)(
  "serves the Visio guide at its alternatives URL in %s",
  async (locale) => {
    const path = sitePathForLocale(canonical, locale);
    const params = locale === "en-US" ? {} : { locale: locale.toLowerCase() };
    const page = loader({
      request: new Request("https://www.agent-native.com" + path),
      params,
    } as Parameters<typeof loader>[0]);
    assert("page" in page);
    const copy = storeMessages[locale].store.howto.visio;
    expect(page.page).toEqual({
      path,
      title: copy.title,
      description: copy.description,
    });
    expect(meta({ loaderData: page } as Parameters<typeof meta>[0])).toEqual(
      expect.arrayContaining([
        { title: copy.title + " | Agent-Native" },
        { name: "description", content: copy.description },
      ]),
    );
    expect(alternateLinksForPath(path)).toHaveLength(DOCS_LOCALES.length + 1);
    expect(alternateLinksForPath(path)).toContainEqual({
      hrefLang: "x-default",
      path: canonical,
    });
    const router = createMemoryRouter(
      [{ id: "visio", path, Component: Page }],
      {
        initialEntries: [path],
        hydrationData: { loaderData: { visio: page } },
      },
    );
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale={locale}
        initialMessages={await loadDocsMessages(locale)}
      >
        <RouterProvider router={router} />
      </AgentNativeI18nProvider>,
    );
    router.dispose();
    expect(html).toContain(copy.title);
    expect(html).toContain(copy.download);
    expect(html).toContain(copy.method);
    expect(html).not.toMatch(/@[a-z]+|\{\{app\}\}/);
    for (const target of [
      "/apps/store/drawio/",
      "/apps/reviews/excalidraw/",
      "/apps/reviews/mermaid/",
      "/apps/guides/mermaid-sequence-diagram/",
    ])
      expect(html).toContain(
        'href="' + sitePathForLocale(target, locale) + '"',
      );
  },
);
