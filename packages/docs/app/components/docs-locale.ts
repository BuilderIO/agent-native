import {
  DEFAULT_LOCALE,
  LOCALE_METADATA,
  localeDirection,
  normalizeLocaleCode,
} from "@agent-native/core/client/i18n";

export const DEFAULT_DOCS_LOCALE = DEFAULT_LOCALE;
export const DOCS_LOCALES = [
  "en-US",
  "es-ES",
  "fr-FR",
  "de-DE",
  "pt-BR",
  "zh-CN",
  "zh-TW",
  "ja-JP",
  "ko-KR",
  "hi-IN",
  "ar-SA",
] as const;
export type DocsLocale = (typeof DOCS_LOCALES)[number];
export const DOCS_HOME_SLUG = "index";
export const DOCS_LOCALE_METADATA = LOCALE_METADATA;
export { localeDirection };

export function docsLocaleOptionLabel(locale: DocsLocale) {
  const metadata = DOCS_LOCALE_METADATA[locale];
  return `${metadata.nativeName} (${locale})`;
}

function normalizePath(pathname: string) {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

function pathSegments(pathname: string) {
  return normalizePath(pathname).split("/").filter(Boolean);
}

function localeSegment(locale: DocsLocale) {
  return locale.toLowerCase();
}

function docsBasePath(locale: DocsLocale) {
  return locale === DEFAULT_DOCS_LOCALE
    ? "/docs"
    : `/${localeSegment(locale)}/docs`;
}

function isFileLikePath(pathname: string) {
  return (pathname.split("/").pop() ?? "").includes(".");
}

export function docsLocaleFromSegment(
  segment: unknown,
): DocsLocale | undefined {
  if (typeof segment !== "string") return undefined;
  const lower = segment.toLowerCase();
  return DOCS_LOCALES.find((locale) => locale.toLowerCase() === lower);
}

export function routeLocaleFromPathname(
  pathname: string,
): DocsLocale | undefined {
  const segments = pathSegments(pathname);
  const prefixLocale = docsLocaleFromSegment(segments[0]);
  if (prefixLocale) return prefixLocale;
  if (segments[0] === "docs") {
    return docsLocaleFromSegment(segments[1]);
  }
  return undefined;
}

// Use-case pages and articles are English unless one has a translation; any
// other locale-prefixed URL 301s to the English path, so nothing may offer a
// switch to it (see usePageLocales for the translated ones). Reviews are
// English until one is translated; their localized addresses temporarily
// redirect to the English review, so nothing may offer a switch to them
// either. The benchmark pages exist in English only and have no localized
// address at all.
export function isSiteContentPathname(pathname: string) {
  const segments = pathSegments(pathname);
  const rest = docsLocaleFromSegment(segments[0])
    ? segments.slice(1)
    : segments;
  return (
    rest[0] === "articles" ||
    rest[0] === "use-cases" ||
    rest[0] === "oss-benchmarks" ||
    (rest[0] === "apps" && rest[1] === "reviews")
  );
}

export function docsLocaleFromPathname(
  pathname: string,
): DocsLocale | undefined {
  if (!isDocsPath(pathname)) return undefined;
  return routeLocaleFromPathname(pathname);
}

export function docsSlugFromPathname(pathname: string): string | undefined {
  const segments = pathSegments(pathname);
  const prefixLocale = docsLocaleFromSegment(segments[0]);
  const docsIndex = prefixLocale ? 1 : 0;
  if (segments[docsIndex] !== "docs") return undefined;
  if (segments.length === docsIndex + 1) return DOCS_HOME_SLUG;

  if (!prefixLocale) {
    const legacyLocale = docsLocaleFromSegment(segments[1]);
    if (legacyLocale) return segments[2] ?? DOCS_HOME_SLUG;
  }

  return segments[docsIndex + 1] ?? DOCS_HOME_SLUG;
}

export function isDocsPath(pathname: string) {
  return docsSlugFromPathname(pathname) !== undefined;
}

export function docsPathForSlug(
  slug: string,
  locale: unknown = DEFAULT_DOCS_LOCALE,
) {
  const base = docsBasePath(
    docsLocaleFromSegment(locale) ?? DEFAULT_DOCS_LOCALE,
  );
  return slug === DOCS_HOME_SLUG ? `${base}/` : `${base}/${slug}/`;
}

export function docsMarkdownPathForSlug(
  slug: string,
  locale: unknown = DEFAULT_DOCS_LOCALE,
) {
  return `${docsBasePath(
    docsLocaleFromSegment(locale) ?? DEFAULT_DOCS_LOCALE,
  )}/${slug}.md`;
}

export function comparableDocsPath(pathname: string) {
  const slug = docsSlugFromPathname(pathname);
  return slug
    ? normalizePath(docsPathForSlug(slug, DEFAULT_DOCS_LOCALE))
    : normalizePath(pathname);
}

export function localizedDocsPath(pathname: string, locale: DocsLocale) {
  const slug = docsSlugFromPathname(pathname);
  if (!slug) return pathname;
  return docsPathForSlug(slug, locale);
}

export function sitePathForLocale(
  pathname: string,
  locale: unknown = DEFAULT_DOCS_LOCALE,
) {
  const docsLocale = docsLocaleFromSegment(locale) ?? DEFAULT_DOCS_LOCALE;
  const normalized = normalizePath(pathname);
  if (isFileLikePath(normalized)) return normalized;

  const docsSlug = docsSlugFromPathname(normalized);
  if (docsSlug) return docsPathForSlug(docsSlug, docsLocale);

  const segments = pathSegments(normalized);
  const prefixLocale = docsLocaleFromSegment(segments[0]);
  const unprefixedSegments = prefixLocale ? segments.slice(1) : segments;
  const unprefixedPath = unprefixedSegments.length
    ? `/${unprefixedSegments.join("/")}/`
    : "/";

  if (
    docsLocale === DEFAULT_DOCS_LOCALE ||
    (unprefixedPath.startsWith("/apps/guides/") &&
      !translatedTask(unprefixedPath))
  )
    return unprefixedPath;
  return unprefixedPath === "/"
    ? `/${localeSegment(docsLocale)}/`
    : `/${localeSegment(docsLocale)}${unprefixedPath}`;
}

// Only paths with routes and complete copy in every supported locale.
export const translatedTasks = {
  "/apps/alternatives/visio/": "visio",
  "/apps/guides/": "index",
  "/apps/guides/combine-pdfs/": "combinePdfs",
  "/apps/guides/mermaid-to-excalidraw/": "mermaidDrawing",
  "/apps/guides/open-webui-docker/": "webuiDocker",
  "/apps/guides/claude-md/": "claudeMd",
  "/apps/guides/raw-to-jpeg/": "rawExport",
  "/apps/guides/delete-a-page-from-a-pdf/": "deletePage",
  "/apps/guides/ghostty-split-panes/": "splitPanes",
  "/apps/guides/opencode-vs-pi/": "openCodePi",
  "/apps/guides/t3-code-vs-opencode/": "t3OpenCode",
  "/apps/guides/ghostty-themes/": "ghosttyThemes",
  "/apps/guides/mermaid-er-diagram/": "mermaidEr",
  "/apps/guides/obsidian-templates/": "obsidianTemplates",
  "/apps/guides/mermaid-sequence-diagram/": "mermaidSequence",
  "/apps/guides/sql-to-er-diagram/": "sqlDiagram",
  "/apps/guides/edit-text-in-a-psd/": "editPsd",
  "/apps/guides/open-ai-file/": "openAi",
  "/apps/guides/trace-a-png-logo/": "traceLogo",
  "/apps/guides/vs-code-custom-snippets/": "vsSnippets",
  "/apps/guides/fill-out-a-pdf-form/": "fillForm",
} as const;

export function translatedTask(path: string) {
  const [pathname = ""] = path.split(/[?#]/, 1);
  const key = pathname.replace(/\/?$/, "/");
  return Object.hasOwn(translatedTasks, key)
    ? translatedTasks[key as keyof typeof translatedTasks]
    : undefined;
}

/** Localize Store destinations without rewriting queries, fragments or external URLs. */
export function localizeStoreHref(href: string, locale: unknown) {
  if (href.startsWith("/apps/guides/") && !translatedTask(href)) return href;
  return href.replace(/^\/apps\/[^?#]*/, (path) =>
    sitePathForLocale(path, locale),
  );
}

export function localizeDocsHref(href: string, locale: DocsLocale): string {
  const suffixIndex = href.search(/[?#]/);
  const path = suffixIndex === -1 ? href : href.slice(0, suffixIndex);
  const suffix = suffixIndex === -1 ? "" : href.slice(suffixIndex);
  if (!path || !path.startsWith("/") || isFileLikePath(path)) return href;
  if (!isDocsPath(path)) return href;
  const slug = docsSlugFromPathname(path);
  if (!slug) return href;
  const target = routeLocaleFromPathname(path) ?? locale;
  return `${docsPathForSlug(slug, target)}${suffix}`;
}

const LOCALIZED_POLICY_ROOTS = new Set(["legal", "privacy", "terms"]);

export function localizeSiteHref(href: string, locale: DocsLocale): string {
  const localizedDocsHref = localizeDocsHref(href, locale);
  if (localizedDocsHref !== href) return localizedDocsHref;

  const suffixIndex = href.search(/[?#]/);
  const path = suffixIndex === -1 ? href : href.slice(0, suffixIndex);
  const suffix = suffixIndex === -1 ? "" : href.slice(suffixIndex);
  if (!path || !path.startsWith("/") || isFileLikePath(path)) return href;

  const segments = pathSegments(path);
  const prefixLocale = docsLocaleFromSegment(segments[0]);
  const unprefixedSegments = prefixLocale ? segments.slice(1) : segments;
  if (!LOCALIZED_POLICY_ROOTS.has(unprefixedSegments[0] ?? "")) return href;

  const target = prefixLocale ?? locale;
  return `${sitePathForLocale(
    `/${unprefixedSegments.join("/")}`,
    target,
  )}${suffix}`;
}

export function localizeDocsMarkdownLinks(
  markdown: string,
  locale: DocsLocale,
): string {
  return markdown
    .split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/g)
    .map((part, index) =>
      index % 2 === 1
        ? part
        : part.replace(
            /(\]\()(\/[^)\s]+)(\))/g,
            (_match, open: string, href: string, close: string) =>
              `${open}${localizeSiteHref(href, locale)}${close}`,
          ),
    )
    .join("");
}

export function browserDocsLocale() {
  if (typeof navigator === "undefined") return DEFAULT_DOCS_LOCALE;
  const candidates = navigator.languages?.length
    ? navigator.languages
    : [navigator.language];
  for (const candidate of candidates) {
    const locale = docsLocaleFromSegment(
      normalizeLocaleCode(candidate, DOCS_LOCALES),
    );
    if (locale) return locale;
  }
  return DEFAULT_DOCS_LOCALE;
}
