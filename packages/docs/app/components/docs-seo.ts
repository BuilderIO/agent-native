import { hasAvailableDoc } from "./docs-availability";
import {
  DEFAULT_DOCS_LOCALE,
  DOCS_LOCALES,
  translatedTasks,
  docsLocaleFromPathname,
  docsMarkdownPathForSlug,
  docsPathForSlug,
  docsSlugFromPathname,
  routeLocaleFromPathname,
  sitePathForLocale,
  type DocsLocale,
} from "./docs-locale";

export const CANONICAL_ALIASES: Record<string, string> = {
  "/docs/index": "/docs",
};

/**
 * Translated pages that aren't a doc, article or guide. Pages whose translation
 * is marked noindex or still shows English text don't belong here.
 */
const TRANSLATED_PAGES: readonly string[] = [
  "/",
  "/about/",
  ...Object.keys(translatedTasks),
  "/apps/clips/",
  "/apps/design/",
  "/apps/plan/",
  "/apps/slides/",
  "/brand/",
  "/contact/",
  "/download/",
  "/framework/",
  "/legal/",
  "/skills/",
];

export interface DocsAlternateLink {
  hrefLang: string;
  path: string;
}

function normalizePath(pathname: string) {
  return pathname.replace(/\/$/, "") || "/";
}

export function canonicalPathForPath(pathname: string) {
  // The router decodes Store IDs. Keep the canonical and og:url aligned
  // with the catalog even when a share encoded an unreserved character.
  const path = normalizePath(pathname).replace(
    /^(\/(?:[a-z]{2}-[a-z]{2}\/)?apps\/(?:store|mods)\/)([^/]*%[^/]*)$/i,
    (_, base: string, slug: string) =>
      base +
      slug.replace(/%[a-f0-9]{2}/gi, (encoded) => {
        const char = String.fromCharCode(Number.parseInt(encoded.slice(1), 16));
        return /[a-z0-9-]/.test(char) ? char : encoded;
      }),
  );
  const aliased = CANONICAL_ALIASES[path] ?? path;
  return sitePathForLocale(
    aliased,
    routeLocaleFromPathname(aliased) ?? DEFAULT_DOCS_LOCALE,
  );
}

function canonicalDocsPathForSlug(slug: string, locale: DocsLocale) {
  return canonicalPathForPath(docsPathForSlug(slug, locale));
}

export function docsMarkdownPathForDoc(
  slug: string,
  locale: DocsLocale = DEFAULT_DOCS_LOCALE,
) {
  const markdownLocale = hasAvailableDoc(locale, slug)
    ? locale
    : DEFAULT_DOCS_LOCALE;
  if (!hasAvailableDoc(markdownLocale, slug)) return null;
  return docsMarkdownPathForSlug(slug, markdownLocale);
}

export function docsMarkdownPathForPath(pathname: string) {
  const slug = docsSlugFromPathname(pathname);
  if (!slug) return null;
  return docsMarkdownPathForDoc(
    slug,
    docsLocaleFromPathname(pathname) ?? DEFAULT_DOCS_LOCALE,
  );
}

export function docsAlternateLinksForPath(
  pathname: string,
): DocsAlternateLink[] {
  const slug = docsSlugFromPathname(pathname);
  if (!slug || !hasAvailableDoc(DEFAULT_DOCS_LOCALE, slug)) return [];

  const links: DocsAlternateLink[] = [
    {
      hrefLang: DEFAULT_DOCS_LOCALE,
      path: canonicalDocsPathForSlug(slug, DEFAULT_DOCS_LOCALE),
    },
  ];

  for (const locale of DOCS_LOCALES) {
    if (locale === DEFAULT_DOCS_LOCALE) continue;
    links.push({
      hrefLang: locale,
      path: canonicalDocsPathForSlug(slug, locale),
    });
  }

  links.push({
    hrefLang: "x-default",
    path: canonicalDocsPathForSlug(slug, DEFAULT_DOCS_LOCALE),
  });

  return links;
}

/** The hreflang links for a page: each language version links to all of them, and English is the default. */
export function alternateLinksForPath(pathname: string): DocsAlternateLink[] {
  const english = sitePathForLocale(pathname);
  if (!TRANSLATED_PAGES.includes(english)) {
    return docsAlternateLinksForPath(pathname);
  }
  return [
    ...DOCS_LOCALES.map((locale) => ({
      hrefLang: locale,
      path: sitePathForLocale(english, locale),
    })),
    { hrefLang: "x-default", path: english },
  ];
}
