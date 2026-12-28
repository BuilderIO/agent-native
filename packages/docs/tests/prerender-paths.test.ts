import { describe, expect, it } from "vitest";

import { DOCS_LOCALES, sitePathForLocale } from "../app/components/docs-locale";
import { isRedirectedDocsPath } from "../app/components/docs-slug-redirects";
import { storeApps } from "../app/components/store-site/store-content";
import { isModIndexable } from "../app/components/store-site/store-mod-details";
import { mods } from "../app/components/store-site/store-mods-data";
import enUS from "../app/i18n/en-US";
import {
  buildPrerenderPaths,
  isRequestRenderedAppPath,
} from "../app/vite-sitemap-plugin";

describe("isRedirectedDocsPath", () => {
  it("excludes docs slugs whose loader answers with a 301", () => {
    expect(isRedirectedDocsPath("/docs/server")).toBe(true);
    expect(isRedirectedDocsPath("/ja-JP/docs/core-philosophy")).toBe(true);
  });

  it("excludes redirected slugs in the canonical trailing-slash form", () => {
    expect(isRedirectedDocsPath("/docs/server/")).toBe(true);
    expect(isRedirectedDocsPath("/docs/actions/")).toBe(true);
    expect(isRedirectedDocsPath("/ja-jp/docs/core-philosophy/")).toBe(true);
  });

  it("keeps real docs pages and non-docs pages", () => {
    expect(isRedirectedDocsPath("/docs/server-overview")).toBe(false);
    expect(isRedirectedDocsPath("/docs/server-overview/")).toBe(false);
    expect(isRedirectedDocsPath("/docs")).toBe(false);
    expect(isRedirectedDocsPath("/docs/")).toBe(false);
    expect(isRedirectedDocsPath("/es-es/docs/")).toBe(false);
    expect(isRedirectedDocsPath("/apps/server")).toBe(false);
  });

  it("does not treat inherited Object properties as redirects", () => {
    expect(isRedirectedDocsPath("/docs/constructor")).toBe(false);
  });
});

describe("buildPrerenderPaths", () => {
  const paths = buildPrerenderPaths();

  it("renders Store URLs per request so shared filters and mod links retain their query", () => {
    expect(paths.filter((page) => /\/apps\/$/.test(page))).toEqual([]);
    expect(paths.some((path) => path.startsWith("/apps/community/"))).toBe(
      false,
    );
  });

  it("prerenders published docs and marketing pages", () => {
    expect(paths).toContain("/");
    expect(paths).toContain("/docs/actions-overview/");
    expect(paths).toContain("/docs/what-is-agent-native/");
    expect(paths).toContain("/ja-jp/docs/actions-overview/");
    expect(paths).toContain("/about/");
    expect(paths).toContain("/apps/calendar/");
    expect(paths).toContain("/apps/store/figcraft/");
    // oracle-change: Readest returned to the public catalog. Cover the whole current browse list.
    expect(
      paths.filter((path) => path.startsWith("/apps/store/")).sort(),
    ).toEqual(storeApps.map((app) => "/apps/store/" + app.id + "/").sort());
    expect(paths.every((page) => !isRedirectedDocsPath(page))).toBe(true);

    expect(paths.filter((page) => page !== page.toLowerCase())).toEqual([]);
  });

  it("prerenders only verified mod details and keeps the hub on SSR", () => {
    expect(
      paths.filter((page) => page.startsWith("/apps/mods/")).sort(),
    ).toEqual(
      mods
        .filter(isModIndexable)
        .map((mod) => "/apps/mods/" + mod.id + "/")
        .sort(),
    );
  });

  it("prerenders translated workflows except comparisons awaiting Desktop verification", () => {
    const rendered = new Set(paths);
    for (const locale of DOCS_LOCALES) {
      expect(rendered.has(sitePathForLocale("/apps/mods/", locale))).toBe(
        false,
      );
      for (const id of Object.keys(enUS.store.modGuides)) {
        const path = sitePathForLocale("/apps/mods/" + id + "/", locale);
        // oracle-change: These comparisons await verification in released Desktop.
        expect(rendered.has(path)).toBe(
          id !== "svgedit-merge-shades" &&
            id !== "photocraft-keep-the-warp" &&
            id !== "photocraft-smooth-brush",
        );
      }
    }
  });

  it("keeps query-sensitive Getting Started roots on the SSR path", () => {
    expect(paths.filter((page) => /\/docs\/$/.test(page))).toEqual([]);
  });

  // No doc is currently marked `draft: true` (agents.mdx, the last one, was
  // removed as a content-free stub), so there's nothing left to exercise the
  // draft-exclusion behavior against. Re-add a test here once a real draft
  // page exists: it should be missing from `paths` (a draft doc's loader
  // 404s unless VITE_SHOW_DRAFTS is set, so prerendering it would freeze a
  // 404 into a 200 static file) while still appearing in `sitemapPaths`.
});

describe("isRequestRenderedAppPath", () => {
  it("recognizes localized Store and community routes", () => {
    expect(isRequestRenderedAppPath("/es-es/apps/community/nomad/")).toBe(true);
    expect(isRequestRenderedAppPath("/apps/community/nomad/")).toBe(true);
    expect(isRequestRenderedAppPath("/apps/")).toBe(true);
    expect(isRequestRenderedAppPath("/es-es/apps/")).toBe(true);
    expect(isRequestRenderedAppPath("/apps/mods/")).toBe(true);
    expect(isRequestRenderedAppPath("/es-es/apps/mods/")).toBe(true);
    expect(isRequestRenderedAppPath("/apps/mods/figcraft-classic-tools/")).toBe(
      false,
    );
    expect(isRequestRenderedAppPath("/es-es/apps/calendar/")).toBe(false);
  });
});
