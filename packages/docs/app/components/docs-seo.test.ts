import { readdirSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { hasAvailableDoc } from "./docs-availability";
import { DOCS_LOCALES } from "./docs-locale";
import { alternateLinksForPath, docsAlternateLinksForPath } from "./docs-seo";

describe("docsAlternateLinksForPath", () => {
  it("self-references every locale, including ones with no translated doc", () => {
    expect(hasAvailableDoc("fr-FR", "environment-variables")).toBe(false);

    const links = docsAlternateLinksForPath("/docs/environment-variables/");
    const frLink = links.find((link) => link.hrefLang === "fr-FR");

    expect(frLink?.path).toBe("/fr-fr/docs/environment-variables/");
  });

  it("still lists the default locale and x-default for a fully translated doc", () => {
    expect(hasAvailableDoc("fr-FR", "internationalization")).toBe(true);

    const links = docsAlternateLinksForPath("/docs/internationalization/");
    const hrefLangs = links.map((link) => link.hrefLang);

    expect(hrefLangs).toContain("en-US");
    expect(hrefLangs).toContain("fr-FR");
    expect(hrefLangs).toContain("x-default");
  });

  it("returns no alternates for a path with no doc at all", () => {
    expect(docsAlternateLinksForPath("/docs/not-a-real-slug/")).toEqual([]);
  });
});

describe("alternateLinksForPath", () => {
  it.each([
    "/",
    "/framework/",
    "/apps/clips/",
    "/apps/guides/",
    "/apps/guides/combine-pdfs/",
    "/apps/guides/raw-to-jpeg/",
    "/apps/guides/delete-a-page-from-a-pdf/",
    "/apps/guides/vs-code-custom-snippets/",
    "/apps/guides/fill-out-a-pdf-form/",
  ])(
    "links every language version of %s from English and from a translation",
    (path) => {
      const links = alternateLinksForPath(path);

      expect(links.map(({ hrefLang }) => hrefLang)).toEqual([
        ...DOCS_LOCALES,
        "x-default",
      ]);
      expect(links).toContainEqual({
        hrefLang: "de-DE",
        path: "/de-de" + path,
      });
      expect(links.at(-1)).toEqual({ hrefLang: "x-default", path });
      expect(alternateLinksForPath("/de-DE" + path)).toEqual(links);
      expect(alternateLinksForPath("/de-de" + path.slice(0, -1))).toEqual(
        links,
      );
    },
  );

  it("still covers the docs", () => {
    const path = "/docs/internationalization/";
    expect(alternateLinksForPath(path)).toEqual(
      docsAlternateLinksForPath(path),
    );
  });

  it("has a decision for every page with a language in its address", () => {
    const ownLinks = [
      "apps.alternatives.$slug",
      "apps.alternatives._index",
      "apps.mods.$slug",
      "apps.store.$slug",
      "articles.$slug",
      "articles._index",
      "articles.page.$page",
      "docs.$slug",
      "docs._index",
      "docs.getting-started",
      "use-cases.$slug",
    ];
    // Their translations are marked noindex.
    const notIndexed = ["apps._index", "apps.mods._index"];
    // These show English text or lead to another page.
    const english = [
      "apps",
      "apps.$slug",
      "apps.analytics",
      "apps.assets",
      "apps.calendar",
      "apps.chat",
      "apps.community.$slug",
      "apps.content",
      "apps.dispatch",
      "apps.forms",
      "apps.legacy",
      "apps.mail",
      "apps.reviews.$slug",
      "apps.reviews._index",
      "legal.$policy",
      "mods",
      "pricing",
      "privacy",
      "terms",
      "use-cases._index",
    ];
    const sharedLinks = [
      "apps.alternatives.visio",
      "apps.guides.$slug",
      "apps.guides._index",
    ];
    const decided = [...sharedLinks, ...ownLinks, ...notIndexed, ...english];
    const undecided = readdirSync(new URL("../routes", import.meta.url))
      .filter((file) => /^\$locale\..+\.tsx$/.test(file))
      .map((file) => file.replace("$locale.", "").replace(/\.tsx$/, ""))
      // The old template addresses lead to the app pages.
      .filter((name) => name !== "templates" && !name.startsWith("templates."))
      .filter((name) => !decided.includes(name))
      .filter((name) => {
        const path = name === "_index" ? "/" : `/${name.replace(".", "/")}/`;
        return alternateLinksForPath(path).length === 0;
      });

    // Add a new translated page to TRANSLATED_PAGES, or say here why it has no links.
    expect(undecided).toEqual([]);
  });
});
