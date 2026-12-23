import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { assert, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { loader } from "../../routes/apps.alternatives.$slug";
import { SITE_URL } from "../../seo";
import { StoreAlternatives } from "./store-alternatives";
import { alternatives } from "./store-alternatives-data";

// FigCraft’s neighbors keep their pictures. Nothing on the Photoshop guide does.
vi.mock("./store-content", async (original) => {
  const content = await original<typeof import("./store-content")>();
  const removed = ["figcraft", "photocraft", "compositor"];
  return {
    ...content,
    appScreenshots: (app: Parameters<typeof content.appScreenshots>[0]) =>
      removed.includes(app.id) ? [] : content.appScreenshots(app),
  };
});

async function open(slug?: string, locale?: string) {
  const path =
    (locale ? "/" + locale : "") +
    "/apps/alternatives/" +
    (slug ? slug + "/" : "");
  const page = await loader({
    params: { slug, locale },
    request: new Request(SITE_URL + path),
  });
  assert("items" in page);
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      initialLocale={page.locale}
    >
      <MemoryRouter initialEntries={[path]}>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  return { page, html };
}
const card = (html: string, slug: string) =>
  html.split(`href="/apps/alternatives/${slug}/"`)[1]?.split("</a>")[0];

it("gives an index card another app’s picture, or an icon when there’s none", async () => {
  const { html } = await open();
  expect(card(html, "figma")).toContain("/store-preview/apps/openpencil.webp");
  const photoshop = card(html, "photoshop");
  expect(photoshop).toContain("/store-preview/icons/photocraft");
  expect(photoshop).not.toContain("/store-preview/apps/");
  // Once, at a set size, and without the badge that would repeat it.
  expect(photoshop?.match(/<img/g)).toHaveLength(1);
  expect(photoshop).toContain('width="64"');
  expect(card(html, "figma")).toContain("/store-preview/brands/figma");
  // The first app stays first, whichever picture the card shows.
  expect(
    ["figma", "photoshop"].map(
      (slug) => alternatives.find((guide) => guide.slug === slug)?.apps[0]?.id,
    ),
  ).toEqual(["figcraft", "photocraft"]);
});

it("never shows another app’s picture as the first app’s on its guide", async () => {
  for (const locale of [undefined, "fr-fr"])
    expect((await open("figma", locale)).page.shot?.src ?? "").not.toContain(
      "/store-preview/apps/",
    );
});
