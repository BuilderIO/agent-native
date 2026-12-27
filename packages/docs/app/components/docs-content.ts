import {
  docSourceFilenamesForSlug,
  docSourceSlugFromFilename,
  preferMdxDocSourceFiles,
} from "../../lib/docs-source";
import { hasDocBlockSyntax } from "./doc-block-detection";
import { preloadDocBlocksContent } from "./doc-block-renderer";
import {
  DEFAULT_DOCS_LOCALE,
  docsPathForSlug,
  docsLocaleFromSegment,
  type DocsLocale,
} from "./docs-locale";
import { docSourceLoaders, localizedDocLoaders } from "./docs-source-loaders";
import { slugifyHeading } from "./heading-slug";

export interface DocEntry {
  slug: string;
  title: string;
  englishTitle?: string;
  description: string;
  search: string;
  draft?: boolean;
  body: string;
  headings: { id: string; label: string; level: number }[];
}

export interface SearchEntry {
  page: string;
  path: string;
  section: string;
  sectionId: string;
  text: string;
  keywords: string;
}

interface MarkdownLine {
  lineNumber: number;
  text: string;
}

function parseFrontmatter(raw: string): {
  data: Record<string, string>;
  body: string;
} {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) return { data: {}, body: raw };

  const data: Record<string, string> = {};
  for (const line of match[1].split("\n")) {
    const m = line.match(/^(\w+):\s*"?(.*?)"?\s*$/);
    if (m) data[m[1]] = m[2];
  }
  return { data, body: match[2] };
}

function nonFencedMarkdownLines(body: string): MarkdownLine[] {
  const lines = body.split("\n");
  const result: MarkdownLine[] = [];
  let inFence = false;

  for (let index = 0; index < lines.length; index += 1) {
    const text = lines[index];
    if (/^\s*(?:```|~~~)/.test(text)) {
      inFence = !inFence;
      continue;
    }
    if (!inFence) {
      result.push({ lineNumber: index + 1, text });
    }
  }

  return result;
}

function extractHeadings(
  body: string,
): { id: string; label: string; level: number }[] {
  const headings: { id: string; label: string; level: number }[] = [];
  const pattern = /^(#{2,4})\s+(.+?)(?:\s+\{#([\w-]+)\})?\s*$/;
  let inMdxBlock = false;
  for (const line of nonFencedMarkdownLines(body)) {
    if (/^<[A-Z][A-Za-z]*[\s>]/.test(line.text)) {
      if (!line.text.trimEnd().endsWith("/>")) inMdxBlock = true;
      continue;
    }
    if (/^<\/[A-Z][A-Za-z]*>/.test(line.text) || /^\s*\/>/.test(line.text)) {
      inMdxBlock = false;
      continue;
    }
    if (inMdxBlock) continue;
    const match = line.text.match(pattern);
    if (!match) continue;
    const level = match[1].length;
    const label = match[2].replace(/`([^`]+)`/g, "$1").trim();
    const id = match[3] || slugifyHeading(label);
    headings.push({ id, label, level });
  }
  return headings;
}

const docs = new Map<string, DocEntry>();
const localizedDocs = new Map<DocsLocale, Map<string, DocEntry>>();
const docPromises = new Map<string, Promise<DocEntry | undefined>>();
const localizedDocPromises = new Map<string, Promise<DocEntry | undefined>>();

function docEntryFromPath(path: string, raw: string): DocEntry {
  const filename = path.split("/").pop()!;
  const slug = docSourceSlugFromFilename(filename);
  const { data, body } = parseFrontmatter(raw);
  const headings = extractHeadings(body);
  return {
    slug,
    title: data.title || slug,
    description: data.description || "",
    search: data.search || "",
    draft: data.draft === "true" || undefined,
    body,
    headings,
  };
}

function normalizeDocsLocale(locale: unknown): DocsLocale {
  return docsLocaleFromSegment(locale) ?? DEFAULT_DOCS_LOCALE;
}

function localizedDocKey(locale: DocsLocale, slug: string): string | undefined {
  for (const filename of docSourceFilenamesForSlug(slug)) {
    const key = `../../../core/docs/content/locales/${locale}/${filename}`;
    if (localizedDocLoaders[key]) return key;
  }
  return undefined;
}

function defaultDocKey(slug: string): string | undefined {
  return preferMdxDocSourceFiles(Object.keys(docSourceLoaders)).find(
    (path) => docSourceSlugFromFilename(path) === slug,
  );
}

function cacheLocalizedDoc(locale: DocsLocale, entry: DocEntry) {
  const localeDocs = localizedDocs.get(locale) ?? new Map<string, DocEntry>();
  localeDocs.set(entry.slug, entry);
  localizedDocs.set(locale, localeDocs);
}

export function getDoc(
  slug: string,
  locale: unknown = DEFAULT_DOCS_LOCALE,
): DocEntry | undefined {
  const docsLocale = normalizeDocsLocale(locale);
  if (docsLocale !== DEFAULT_DOCS_LOCALE) {
    const localized = localizedDocs.get(docsLocale)?.get(slug);
    if (localized) return localized;
  }
  return docs.get(slug);
}

export async function loadDoc(
  slug: string,
  locale: unknown = DEFAULT_DOCS_LOCALE,
): Promise<DocEntry | undefined> {
  const docsLocale = normalizeDocsLocale(locale);
  if (docsLocale === DEFAULT_DOCS_LOCALE) {
    const cached = docs.get(slug);
    if (cached) return cached;

    const key = defaultDocKey(slug);
    if (!key) return undefined;
    const existingPromise = docPromises.get(key);
    if (existingPromise) return existingPromise;

    const promise = docSourceLoaders[key]()
      .then((raw) => {
        const entry = docEntryFromPath(key, raw);
        docs.set(entry.slug, entry);
        return entry;
      })
      .catch((error) => {
        docPromises.delete(key);
        throw error;
      });
    docPromises.set(key, promise);
    return promise;
  }

  const cached = localizedDocs.get(docsLocale)?.get(slug);
  if (cached) return cached;

  const key = localizedDocKey(docsLocale, slug);
  if (!key) {
    return loadDoc(slug, DEFAULT_DOCS_LOCALE);
  }
  const loader = localizedDocLoaders[key];

  const existingPromise = localizedDocPromises.get(key);
  if (existingPromise) return existingPromise;

  const promise = loader()
    .then((raw) => {
      const entry = docEntryFromPath(key, raw);
      cacheLocalizedDoc(docsLocale, entry);
      return entry;
    })
    .catch((error) => {
      localizedDocPromises.delete(key);
      throw error;
    });
  localizedDocPromises.set(key, promise);
  return promise;
}

export async function loadDocRespectingDraftVisibility(
  slug: string,
  locale: unknown = DEFAULT_DOCS_LOCALE,
): Promise<DocEntry | undefined> {
  const doc = await loadDoc(slug, locale);
  if (!doc) return undefined;

  const docsLocale = normalizeDocsLocale(locale);
  const canonical =
    docsLocale === DEFAULT_DOCS_LOCALE
      ? doc
      : await loadDoc(slug, DEFAULT_DOCS_LOCALE);
  const isDraft = Boolean(doc.draft || canonical?.draft);

  if (isDraft && import.meta.env.VITE_SHOW_DRAFTS !== "true") return undefined;
  const visibleDoc =
    isDraft === Boolean(doc.draft) ? doc : { ...doc, draft: isDraft };

  return preloadDocBlocksForDoc(
    canonical && canonical !== doc
      ? { ...visibleDoc, englishTitle: canonical.title }
      : visibleDoc,
  );
}

export async function preloadDocBlocksForDoc(doc: DocEntry): Promise<DocEntry> {
  if (hasDocBlockSyntax(doc.body)) await preloadDocBlocksContent();
  return doc;
}

export function hasLocalizedDoc(locale: unknown, slug: string): boolean {
  const docsLocale = normalizeDocsLocale(locale);
  if (docsLocale === DEFAULT_DOCS_LOCALE) {
    return Boolean(docs.has(slug) || defaultDocKey(slug));
  }
  return Boolean(
    localizedDocs.get(docsLocale)?.has(slug) ||
    localizedDocKey(docsLocale, slug),
  );
}

export function getAllDocs(locale: unknown = DEFAULT_DOCS_LOCALE): DocEntry[] {
  const docsLocale = normalizeDocsLocale(locale);
  if (docsLocale === DEFAULT_DOCS_LOCALE) return Array.from(docs.values());

  const overrides = localizedDocs.get(docsLocale);
  if (!overrides) return Array.from(docs.values());

  return Array.from(docs.values()).map((doc) => overrides.get(doc.slug) ?? doc);
}

export async function loadAllDocs(
  locale: unknown = DEFAULT_DOCS_LOCALE,
): Promise<DocEntry[]> {
  const docsLocale = normalizeDocsLocale(locale);
  if (docsLocale === DEFAULT_DOCS_LOCALE) {
    await Promise.all(
      preferMdxDocSourceFiles(Object.keys(docSourceLoaders)).map((path) =>
        loadDoc(docSourceSlugFromFilename(path), docsLocale),
      ),
    );
    return Array.from(docs.values());
  }

  await loadAllDocs(DEFAULT_DOCS_LOCALE);
  const prefix = `../../../core/docs/content/locales/${docsLocale}/`;
  await Promise.all(
    preferMdxDocSourceFiles(
      Object.keys(localizedDocLoaders).filter((key) => key.startsWith(prefix)),
    ).map((key) => {
      const slug = docSourceSlugFromFilename(key);
      return loadDoc(slug, docsLocale);
    }),
  );
  return getAllDocs(docsLocale);
}

// Pictures and link addresses are not words a reader searches for.
function plainSearchText(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*_[\](){}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function buildSearchIndexFromDocs(
  docsList: DocEntry[],
  locale: unknown = DEFAULT_DOCS_LOCALE,
): Promise<SearchEntry[]> {
  const { docsBodyToMarkdownMirror } =
    await import("../../lib/docs-markdown-export");
  const entries: SearchEntry[] = [];
  const docsLocale = normalizeDocsLocale(locale);

  for (const doc of docsList) {
    const path = docsPathForSlug(doc.slug, docsLocale);
    const lines = nonFencedMarkdownLines(docsBodyToMarkdownMirror(doc.body));
    const lastLineNumber = lines.at(-1)?.lineNumber ?? 0;
    const sections: { id: string; label: string; startLine: number }[] = [];

    for (const line of lines) {
      const m = line.text.match(/^(#{2,3})\s+(.+?)(?:\s+\{#([\w-]+)\})?\s*$/);
      if (m) {
        const label = m[2].replace(/`([^`]+)`/g, "$1").trim();
        const id = m[3] || slugifyHeading(label);
        sections.push({ id, label, startLine: line.lineNumber });
      }
    }

    const introEndLine =
      sections.length > 0 ? sections[0].startLine - 1 : lastLineNumber;
    const introText = plainSearchText(
      lines
        .filter(
          (line) => line.lineNumber <= introEndLine, // i18n-ignore -- source-index field, not visible copy.
        )
        .map((line) => line.text)
        .filter((l) => !l.startsWith("#"))
        .join(" "),
    );

    const pageText =
      [doc.description, introText].filter(Boolean).join(" — ").trim() ||
      doc.title;
    entries.push({
      page: doc.title,
      path,
      section: doc.title,
      sectionId: "",
      text:
        pageText.length > 300
          ? pageText.slice(0, 300).replace(/\s\S*$/, "...")
          : pageText,
      keywords: doc.search,
    });

    for (let i = 0; i < sections.length; i++) {
      const section = sections[i];
      if (!section) continue;
      const endLine =
        i + 1 < sections.length
          ? sections[i + 1].startLine - 1
          : lastLineNumber;
      const text = plainSearchText(
        lines
          .filter(
            (line) =>
              line.lineNumber >= section.startLine &&
              line.lineNumber <= endLine,
          )
          .map((line) => line.text)
          .filter((l) => !l.startsWith("#"))
          .join(" "),
      );

      if (text.length < 10) continue;

      entries.push({
        page: doc.title,
        path,
        section: section.label,
        sectionId: section.id,
        text:
          text.length > 300
            ? text.slice(0, 300).replace(/\s\S*$/, "...")
            : text,
        keywords: "",
      });
    }
  }

  return entries;
}

export function buildSearchIndex(
  locale: unknown = DEFAULT_DOCS_LOCALE,
): Promise<SearchEntry[]> {
  return loadAllDocs(locale).then((docsList) =>
    buildSearchIndexFromDocs(docsList, locale),
  );
}

export async function buildSearchIndexAsync(
  locale: unknown = DEFAULT_DOCS_LOCALE,
): Promise<SearchEntry[]> {
  return buildSearchIndexFromDocs(await loadAllDocs(locale), locale);
}
