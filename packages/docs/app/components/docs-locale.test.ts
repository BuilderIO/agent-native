import { describe, expect, it } from "vitest";

import {
  comparableDocsPath,
  docsLocaleFromSegment,
  docsMarkdownPathForSlug,
  docsPathForSlug,
  docsSlugFromPathname,
  DOCS_LOCALES,
  isSiteContentPathname,
  localizeDocsHref,
  localizeDocsMarkdownLinks,
  localizeSiteHref,
  localizeStoreHref,
  sitePathForLocale,
} from "./docs-locale";

describe("docsPathForSlug", () => {
  it("emits the canonical trailing-slash form for the default locale", () => {
    expect(docsPathForSlug("actions-overview")).toBe("/docs/actions-overview/");
  });

  it("emits the docs root for the start page rather than a slug path", () => {
    // oracle-change: /docs/ is the start page; Getting Started has its own address.
    expect(docsPathForSlug("index")).toBe("/docs/");
    expect(docsPathForSlug("getting-started")).toBe("/docs/getting-started/");
  });

  it("lowercases the locale segment for a non-default locale", () => {
    expect(docsPathForSlug("actions-overview", "es-ES")).toBe(
      "/es-es/docs/actions-overview/",
    );
  });

  it("emits the localized docs root for the start page", () => {
    expect(docsPathForSlug("index", "es-ES")).toBe("/es-es/docs/");
  });

  it.each(DOCS_LOCALES)(
    "emits a lowercase segment matching the locale tag for %s",
    (locale) => {
      const path = docsPathForSlug("actions-overview", locale);
      expect(path).toBe(path.toLowerCase());
      expect(path.endsWith("/")).toBe(true);
      if (locale !== "en-US") {
        expect(path.startsWith(`/${locale.toLowerCase()}/docs/`)).toBe(true);
      }
    },
  );
});

describe("sitePathForLocale", () => {
  it("canonicalizes a non-docs path for the default locale", () => {
    expect(sitePathForLocale("/apps")).toBe("/apps/");
  });

  it("prefixes and lowercases a non-docs path for a non-default locale", () => {
    expect(sitePathForLocale("/apps", "es-ES")).toBe("/es-es/apps/");
  });

  it("keeps the site root as the bare root", () => {
    expect(sitePathForLocale("/")).toBe("/");
    expect(sitePathForLocale("/", "es-ES")).toBe("/es-es/");
  });

  it("strips an existing locale prefix when switching to the default locale", () => {
    expect(sitePathForLocale("/ar-SA/apps")).toBe("/apps/");
  });

  it("is idempotent", () => {
    for (const locale of DOCS_LOCALES) {
      const once = sitePathForLocale("/apps", locale);
      expect(sitePathForLocale(once, locale)).toBe(once);
    }
  });

  it("leaves a file-like path unslashed", () => {
    expect(sitePathForLocale("/openapi.json")).toBe("/openapi.json");
  });
});

describe("localizeDocsHref", () => {
  it("keeps the fragment after the trailing slash", () => {
    expect(localizeDocsHref("/docs/client-data#usedbsync", "de-DE")).toBe(
      "/de-de/docs/client-data/#usedbsync",
    );
  });

  it("canonicalizes a default-locale href", () => {
    expect(localizeDocsHref("/docs/client-data", "en-US")).toBe(
      "/docs/client-data/",
    );
  });

  it("canonicalizes an already-prefixed href instead of passing it through", () => {
    expect(localizeDocsHref("/de-DE/docs/client-data", "de-DE")).toBe(
      "/de-de/docs/client-data/",
    );
  });

  it("keeps an href's own locale rather than the page's", () => {
    expect(localizeDocsHref("/fr-FR/docs/client-data", "de-DE")).toBe(
      "/fr-fr/docs/client-data/",
    );
  });

  it("preserves an explicit default-locale guide link", () => {
    expect(localizeDocsHref("/docs/en-US/server-database", "fr-FR")).toBe(
      "/docs/server-database/",
    );
  });

  it("keeps a query string after the trailing slash", () => {
    expect(localizeDocsHref("/docs/client-data?tab=api", "de-DE")).toBe(
      "/de-de/docs/client-data/?tab=api",
    );
  });

  it("keeps a query and a fragment together, in order", () => {
    expect(
      localizeDocsHref("/docs/client-data?tab=api#overview", "de-DE"),
    ).toBe("/de-de/docs/client-data/?tab=api#overview");
  });

  it("leaves a Markdown twin link alone", () => {
    expect(localizeDocsHref("/docs/client-data.md", "de-DE")).toBe(
      "/docs/client-data.md",
    );
  });

  it.each([
    "https://example.com/docs/client-data",
    "docs/client-data",
    "#usedbsync",
    "/apps/forms",
  ])("leaves %s alone", (href) => {
    expect(localizeDocsHref(href, "de-DE")).toBe(href);
  });
});

describe("localizeDocsMarkdownLinks", () => {
  it("rewrites same-site docs links in a body", () => {
    const body =
      "See [actions](/docs/actions-overview) and [data](/docs/client-data#usedbsync).";

    expect(localizeDocsMarkdownLinks(body, "es-ES")).toBe(
      "See [actions](/es-es/docs/actions-overview/) and [data](/es-es/docs/client-data/#usedbsync).",
    );
  });

  it("canonicalizes default-locale bodies too", () => {
    expect(
      localizeDocsMarkdownLinks("[a](/docs/actions-overview)", "en-US"),
    ).toBe("[a](/docs/actions-overview/)");
  });

  it("leaves external links and Markdown twins alone", () => {
    const body = "[x](https://example.com/docs/a) [y](/docs/a.md)";

    expect(localizeDocsMarkdownLinks(body, "es-ES")).toBe(body);
  });

  it("leaves links inside fenced code alone", () => {
    const body = [
      "Prose [a](/docs/actions-overview).",
      "",
      "```md",
      "Copy this: [Actions](/docs/actions-overview)",
      "```",
    ].join("\n");

    const out = localizeDocsMarkdownLinks(body, "en-US");

    expect(out).toContain("Prose [a](/docs/actions-overview/).");
    expect(out).toContain("Copy this: [Actions](/docs/actions-overview)");
  });

  it("leaves links inside inline code alone", () => {
    expect(localizeDocsMarkdownLinks("use `[a](/docs/x)` here", "en-US")).toBe(
      "use `[a](/docs/x)` here",
    );
  });
});

describe("localizeSiteHref", () => {
  it("localizes policy links and preserves fragments", () => {
    expect(localizeSiteHref("/legal/takedown#notice", "de-DE")).toBe(
      "/de-de/legal/takedown/#notice",
    );
    expect(localizeSiteHref("/privacy", "es-ES")).toBe("/es-es/privacy/");
  });

  it("keeps an explicit policy locale", () => {
    expect(localizeSiteHref("/fr-FR/terms", "de-DE")).toBe("/fr-fr/terms/");
  });

  it("leaves non-policy site links alone", () => {
    expect(localizeSiteHref("/apps/forms", "de-DE")).toBe("/apps/forms");
  });
});

describe("docsMarkdownPathForSlug", () => {
  it("appends .md without a trailing slash", () => {
    expect(docsMarkdownPathForSlug("actions-overview")).toBe(
      "/docs/actions-overview.md",
    );
  });

  it("does not double the slash for getting-started", () => {
    expect(docsMarkdownPathForSlug("getting-started")).toBe(
      "/docs/getting-started.md",
    );
  });

  it("lowercases the locale segment for a localized twin", () => {
    expect(docsMarkdownPathForSlug("actions-overview", "es-ES")).toBe(
      "/es-es/docs/actions-overview.md",
    );
  });

  it.each(DOCS_LOCALES)("never emits `/.md` for %s", (locale) => {
    for (const slug of ["getting-started", "actions-overview"]) {
      const path = docsMarkdownPathForSlug(slug, locale);
      expect(path).not.toContain("//");
      expect(path).not.toContain("/.md");
      expect(path.endsWith(".md")).toBe(true);
    }
  });
});

describe("comparableDocsPath", () => {
  // This is an equality key, not a URL — every inbound form of one doc must
  // collapse to the same token or every comparison against it silently fails.
  it("collapses every inbound form of one doc to a single key", () => {
    const forms = [
      "/docs/actions-overview",
      "/docs/actions-overview/",
      "/es-ES/docs/actions-overview",
      "/es-es/docs/actions-overview/",
    ];
    const keys = new Set(forms.map(comparableDocsPath));
    expect(keys).toEqual(new Set(["/docs/actions-overview"]));
  });

  it("collapses the docs index forms to the bare docs path", () => {
    for (const form of ["/docs", "/docs/", "/es-es/docs/", "/es-ES/docs"]) {
      expect(comparableDocsPath(form)).toBe("/docs");
    }
  });
});

describe("inbound path reading", () => {
  it.each([
    "/docs/actions-overview",
    "/docs/actions-overview/",
    "/es-ES/docs/actions-overview",
    "/es-es/docs/actions-overview/",
  ])("resolves %s to the same slug", (pathname) => {
    expect(docsSlugFromPathname(pathname)).toBe("actions-overview");
  });

  it.each(["/docs", "/docs/", "/es-es/docs/"])(
    "resolves %s to the start page",
    (pathname) => {
      expect(docsSlugFromPathname(pathname)).toBe("index");
    },
  );
});

describe("docsLocaleFromSegment", () => {
  it.each(DOCS_LOCALES)("resolves %s in either casing", (locale) => {
    expect(docsLocaleFromSegment(locale)).toBe(locale);
    expect(docsLocaleFromSegment(locale.toLowerCase())).toBe(locale);
  });

  it.each([
    "agent-surfaces",
    "actions-overview",
    "getting-started",
    "de",
    "",
    "not-a-locale",
  ])("does not resolve %s", (segment) => {
    expect(docsLocaleFromSegment(segment)).toBeUndefined();
  });

  it("ignores non-string values", () => {
    expect(docsLocaleFromSegment(undefined)).toBeUndefined();
    expect(docsLocaleFromSegment(null)).toBeUndefined();
  });
});

describe("isSiteContentPathname", () => {
  it.each([
    "/articles/actions-work-with-apps/",
    "/use-cases/daily-brief/",
    "/apps/reviews/figcraft/",
    "/oss-benchmarks/",
    "/oss-benchmarks/methodology/",
    "/fr-fr/articles/actions-work-with-apps/",
    "/fr-fr/use-cases/daily-brief/",
    "/fr-fr/apps/reviews/figcraft/",
    "/en-us/apps/reviews/figcraft/",
  ])("treats %s as English-only site content", (pathname) => {
    expect(isSiteContentPathname(pathname)).toBe(true);
  });

  it.each([
    "/apps/alternatives/figma/",
    "/fr-fr/apps/alternatives/figma/",
    "/apps/store/figcraft/",
    "/docs/actions-overview/",
    "/",
  ])("does not treat %s as English-only site content", (pathname) => {
    expect(isSiteContentPathname(pathname)).toBe(false);
  });
});

it("keeps English-only guides reachable from localized Store pages", () => {
  expect(localizeStoreHref("/apps/guides/open-ai-file/", "es-ES")).toBe(
    "/es-es/apps/guides/open-ai-file/",
  );
  expect(localizeStoreHref("/apps/guides/git-worktrees/", "es-ES")).toBe(
    "/apps/guides/git-worktrees/",
  );
  expect(localizeStoreHref("/apps/reviews/vectorcraft/", "es-ES")).toBe(
    "/es-es/apps/reviews/vectorcraft/",
  );
});

it("keeps the query and fragment when a guide translation exists", () => {
  expect(
    localizeStoreHref(
      "/apps/guides/fill-out-a-pdf-form/?from=store#forms",
      "ja-JP",
    ),
  ).toBe("/ja-jp/apps/guides/fill-out-a-pdf-form/?from=store#forms");
  expect(sitePathForLocale("/apps/guides/mermaid-er-diagram/", "ar-SA")).toBe(
    "/ar-sa/apps/guides/mermaid-er-diagram/",
  );
});
