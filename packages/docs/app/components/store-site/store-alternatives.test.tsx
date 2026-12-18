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
    expect(alternativesForApp(app.id).map((guide) => guide.name)).toContain(
      listingCopy(app.id)?.alternative,
    );
  }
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
  expect(html).toContain('href="/apps/store/photocraft/"');
  expect(html).toContain('href="agentnative-app://store/app/photocraft"');
  expect(html).toContain("layered PSD");
  expect(html).toContain("Work in layers to change one part");
  for (const { q, a } of page.questions) {
    expect(html).toContain(q);
    expect(html).toContain(a);
  }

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
