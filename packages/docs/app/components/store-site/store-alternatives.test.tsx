import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { buildAlternativesPages } from "../../lib/alternatives-pages.server";
import { loader } from "../../routes/apps.alternatives.$slug";
import { DOCS_LOCALES } from "../docs-locale";
import { StoreAlternatives } from "./store-alternatives";
import { alternatives, alternativesForApp } from "./store-alternatives-data";
import { appScreenshots, storeApps } from "./store-content";
import { listingCopy } from "./store-listing-copy";

const siteUrl = "https://www.agent-native.com";

it("groups public listings by product and keeps their canonical paths", () => {
  for (const app of storeApps) {
    // oracle-change: A listing can stand on its own without a replacement claim.
    const product = listingCopy(app.id)?.alternative;
    const products = alternativesForApp(app.id).map((guide) => guide.name);
    expect(products).toEqual(expect.arrayContaining(product ? [product] : []));
    expect(products.length > 0).toBe(!!product);
  }
  // oracle-change: One guide covers both directions of the diagram comparison.
  expect(alternatives).toHaveLength(56);
  expect(
    alternatives.find((g) => g.slug === "google-docs")?.apps.map((a) => a.id),
  ).toEqual(["wordcraft"]);
  expect(alternatives.find((g) => g.slug === "figma")?.apps[0].id).toBe(
    "openpencil",
  );
  expect(
    alternatives
      .find(({ slug }) => slug === "figma")
      ?.apps.map((app) => app.id),
  ).toEqual(expect.arrayContaining(["figcraft", "openpencil", "design"]));
  expect(alternativesForApp("code-server")).toContainEqual(
    expect.objectContaining({ path: "/apps/alternatives/vs-code/" }),
  );
  // oracle-change: FilmCraft remains available for CapCut workflows after OpenCut left Desktop browsing.
  expect(alternativesForApp("opencut")).toEqual([]);
  expect(alternativesForApp("filmcraft")).toContainEqual(
    expect.objectContaining({ path: "/apps/alternatives/capcut/" }),
  );
  for (const guide of alternatives) {
    expect(appScreenshots(guide.apps[0]).length).toBeGreaterThan(0);
  }
});

it("keeps app links and visible switching advice in the generated guides", async () => {
  const request = new Request(siteUrl + "/apps/alternatives/photoshop/");
  const page = await loader({ params: { slug: "photoshop" }, request });
  if (!("title" in page)) throw new Error("Expected a comparison");
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  const hero = html
    .split(">")
    .find((image) =>
      image.includes('src="/store-preview/apps/photocraft.webp"'),
    );
  expect(hero).toContain('loading="eager"');
  expect(html).toContain('href="/apps/store/photocraft/"');
  expect(html).toContain('href="agentnative-app://store/app/photocraft"');
  expect(html).toContain("layered PSD");
  expect(html).toContain("Work in layers to change one part");
  // oracle-change: The lead explains the alternative once instead of repeating it under the app name.
  expect(html).toContain("a free, open-source Photoshop alternative");
  expect(html).not.toContain("Open source Adobe Photoshop alternative");
  // oracle-change: The actual migration test is now the lead, without generic FAQs.
  expect(html).toContain(page.description);
  expect(html).not.toContain("How can I customize");
  expect(html).toContain('href="/download/#store=app/photocraft"');
  expect(html.indexOf('href="/download/#store=app/photocraft"')).toBeLessThan(
    html.indexOf('href="agentnative-app:'),
  );
  const pages = buildAlternativesPages(undefined);
  expect(
    pages.filter(({ path }) => path.endsWith("/alternatives/photoshop/")),
  ).toHaveLength(DOCS_LOCALES.length);
  expect(new Set(pages.map(({ path }) => path)).size).toBe(pages.length);
  expect(buildAlternativesPages("false")).toEqual([]);
});

it("does not serve a directory for an unknown product", async () => {
  const request = new Request(siteUrl + "/apps/alternatives/unknown/");
  expect(await loader({ params: { slug: "unknown" }, request })).toMatchObject({
    init: { status: 404 },
  });
});

it.each(["polypane", "chromatic", "fresco", "postman"])(
  "retires %s in every locale",
  async (slug) => {
    for (const locale of DOCS_LOCALES) {
      const request = new Request(siteUrl + "/apps/alternatives/" + slug + "/");
      expect(await loader({ params: { slug, locale }, request })).toMatchObject(
        { init: { status: 404 } },
      );
    }
  },
);

it.each([
  ["figma", "figcraft", "Classic UI", "https://www.figma.com/pricing/"],
  [
    "photoshop",
    "photocraft",
    "History wipe",
    "https://www.adobe.com/products/photoshop/plans.html",
  ],
])(
  "pairs the %s trial with the featured editor and plan source",
  async (slug, app, mod, source) => {
    const path = "/apps/alternatives/" + slug + "/";
    const page = await loader({
      params: { slug },
      request: new Request(siteUrl + path),
    });
    if (!("title" in page)) throw new Error("Expected a comparison");
    expect(page.items[0]?.path).toBe("/apps/store/" + app + "/");
    expect(
      page.tasks.filter((t) => t.mod.app === app).length,
    ).toBeLessThanOrEqual(3);
    expect(
      page.tasks.some(({ mod }) =>
        ["compositor-follow-system", "compositor-navigator"].includes(mod.id),
      ),
    ).toBe(false);
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter initialEntries={[path]}>
          <StoreAlternatives page={page} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    const markdown = buildAlternativesPages(undefined).find(
      (entry) => entry.path === path,
    )?.markdown;
    expect(html).toContain('href="agentnative-app://store/app/' + app + '"');
    expect(html).toContain('src="/store-preview/apps/' + app + ".webp");
    for (const content of [html, markdown]) {
      expect(content).toContain(source);
      expect(content).toContain(mod);
      expect(content).toContain("/download/#store=app/" + app);
    }
  },
);

it("includes the editable drawing pairs in every language and keeps the PDF test in its English edition", () => {
  const pages = buildAlternativesPages(undefined);
  const diagrams = pages.filter((p) =>
    p.path.endsWith("/alternatives/tldraw/"),
  );
  expect(diagrams).toHaveLength(DOCS_LOCALES.length);
  for (const page of diagrams) {
    for (const suffix of [
      ".tldr",
      ".excalidraw",
      "-palette.tldr",
      "-palette.excalidraw",
    ]) {
      expect(page.markdown).toContain(
        "/store-preview/samples/bug-triage" + suffix,
      );
    }
    expect(page.markdown).toContain("Triage");
  }
  expect(
    pages
      .filter((p) => p.markdown?.includes("fieldwork-ordered.pdf"))
      .map((p) => p.path),
  ).toEqual(["/apps/alternatives/figma/"]);
});
