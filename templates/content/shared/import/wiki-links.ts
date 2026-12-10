import { type PendingWikiTarget, pendingWikiTarget } from "../wiki-link-href";
import {
  importImageMediaType,
  isMarkdownFilePath,
  withoutMarkdownExtension,
} from "./paths";
import type { WikiLinkResolution } from "./types";

export interface WikiLink {
  target: string;
  name: string;
  heading: string | null;
  label: string | null;
  image: boolean;
}

export interface WrittenWikiLink {
  link: WikiLink;
  written: string;
}

export interface WikiStandIns {
  text: string;
  restore: (value: string) => string;
  visible: (value: string) => string;
  pieces: (value: string) => Array<string | WrittenWikiLink>;
  rewrite: (value: string, text: (found: WrittenWikiLink) => string) => string;
}

export interface ExistingWikiPage {
  title: string;
  href: string;
}

export interface WikiLinkIndex {
  notes: ReadonlyMap<string, readonly IndexedPath[]>;
  files: ReadonlyMap<string, readonly IndexedPath[]>;
  aliases: ReadonlyMap<string, readonly string[]>;
  pages: ReadonlyMap<string, readonly ExistingWikiPage[]>;
}

interface IndexedPath {
  path: string;
  key: string;
  folder: string[];
}

const WIKI_LINK_RE = /!?\[\[([^[\]\n`]+)\]\]/g;
const WHOLE_WIKI_LINK_RE = /^(!?)\[\[([^[\]\n`]+)\]\]$/;
const PENDING_HREF_RE =
  /(?:\]\(<?|^[ \t]*\[[^\]\n]*\]:[ \t]*<?)(\/wiki\/[^()\s<>]*)/gm;
const IMAGE_SIZE_RE = /^\d+(?:x\d+)?$/;
const STAND_IN_MARKER_FIRST = 0xe005;
const STAND_IN_MARKER_LAST = 0xe0ff;
const STAND_IN_DIGIT_FIRST = 0xe100;
const STAND_IN_DIGIT_BASE = 0x1000;
const STAND_IN_DIGITS = 3;

export function parseWikiLink(written: string): WikiLink | null {
  const match = WHOLE_WIKI_LINK_RE.exec(written);
  if (!match) return null;
  const [, mark, inner = ""] = match;
  const bar = inner.indexOf("|");
  const rawTarget = bar === -1 ? inner : inner.slice(0, bar);
  const target = rawTarget.replace(/\\$/, "").trim();
  const hash = target.indexOf("#");
  const path = (hash === -1 ? target : target.slice(0, hash)).trim();
  const name = withoutMarkdownExtension(path).trim();
  const headings =
    hash === -1
      ? []
      : target
          .slice(hash + 1)
          .split("#")
          .map((part) => part.trim())
          .filter((part) => part && !part.startsWith("^"));
  const heading = headings[headings.length - 1] ?? null;
  if (!name && !heading) return null;
  const image = mark === "!" && !heading && importImageMediaType(path) !== null;
  let label = bar === -1 ? null : inner.slice(bar + 1).trim() || null;
  if (image && label) {
    label =
      label
        .split("|")
        .map((part) => part.trim())
        .filter((part) => part && !IMAGE_SIZE_RE.test(part))
        .join(" ") || null;
  }
  return { target, name, heading, label, image };
}

export function pendingWikiLink({
  name,
  heading,
}: PendingWikiTarget): WikiLink {
  return {
    target: heading ? `${name}#${heading}` : name,
    name,
    heading,
    label: null,
    image: false,
  };
}

export function wikiLinkText(link: WikiLink): string {
  if (link.label) return link.label;
  if (link.name && link.heading) return `${link.name} > ${link.heading}`;
  return link.heading ?? link.name;
}

export function wikiNameKey(name: string): string {
  return name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function wikiPageNameKey(name: string): string | null {
  if (isExplicitPath(name)) return null;
  return wikiNameKey(lastSegment(name)) || null;
}

export function wikiLinkNames(texts: Iterable<string>): Set<string> {
  const names = new Set<string>();
  const add = (name: string | undefined) => {
    const key = name ? wikiNameKey(lastSegment(name)) : "";
    if (key) names.add(key);
  };
  for (const text of texts) {
    for (const match of text.matchAll(WIKI_LINK_RE)) {
      add(parseWikiLink(match[0])?.name);
    }
    for (const [, href] of text.matchAll(PENDING_HREF_RE)) {
      add(pendingWikiTarget(href)?.name);
    }
  }
  return names;
}

export function standInWikiLinks(source: string): WikiStandIns | null {
  const found: WrittenWikiLink[] = [];
  const spans: Array<{ start: number; end: number }> = [];
  for (const match of source.matchAll(WIKI_LINK_RE)) {
    let start = match.index;
    let written = match[0];
    if (escapedAt(source, start)) {
      if (!written.startsWith("!")) continue;
      start += 1;
      written = written.slice(1);
    }
    const link = parseWikiLink(written);
    if (!link) continue;
    found.push({ link, written });
    spans.push({ start, end: start + written.length });
  }
  if (!found.length) return null;
  const markers = freeMarkers(source);
  if (!markers || found.length > STAND_IN_DIGIT_BASE ** STAND_IN_DIGITS) {
    return null;
  }
  const [open, close, pad] = markers;

  const parts: string[] = [];
  let last = 0;
  spans.forEach(({ start, end }, index) => {
    parts.push(
      source.slice(last, start),
      open,
      standInDigits(index),
      pad.repeat(end - start - STAND_IN_DIGITS - 2),
      close,
    );
    last = end;
  });
  parts.push(source.slice(last));

  const standInRe = () =>
    new RegExp(
      `${open}([\\u{${STAND_IN_DIGIT_FIRST.toString(16)}}-\\u{${(STAND_IN_DIGIT_FIRST + STAND_IN_DIGIT_BASE - 1).toString(16)}}]{${STAND_IN_DIGITS}})${pad}*${close}`,
      "gu",
    );
  const lookup = (digits: string): WrittenWikiLink | null => {
    let index = 0;
    for (const character of digits) {
      index =
        index * STAND_IN_DIGIT_BASE +
        ((character.codePointAt(0) ?? STAND_IN_DIGIT_FIRST) -
          STAND_IN_DIGIT_FIRST);
    }
    return found[index] ?? null;
  };
  const replaceWith =
    (text: (found: WrittenWikiLink) => string) => (value: string) =>
      value.includes(open)
        ? value.replace(standInRe(), (standIn, digits: string) => {
            const entry = lookup(digits);
            return entry ? text(entry) : standIn;
          })
        : value;

  return {
    text: parts.join(""),
    restore: replaceWith((entry) => entry.written),
    visible: replaceWith((entry) =>
      entry.link.image ? (entry.link.label ?? "") : wikiLinkText(entry.link),
    ),
    pieces: (value) => {
      if (!value.includes(open)) return [value];
      const out: Array<string | WrittenWikiLink> = [];
      let end = 0;
      for (const match of value.matchAll(standInRe())) {
        const [, digits = ""] = match;
        const entry = lookup(digits);
        if (!entry) continue;
        if (match.index > end) out.push(value.slice(end, match.index));
        out.push(entry);
        end = match.index + match[0].length;
      }
      if (end < value.length) out.push(value.slice(end));
      return out;
    },
    rewrite: (value, text) => replaceWith(text)(value),
  };
}

export function visibleWikiText(source: string): string {
  const wiki = standInWikiLinks(source);
  return wiki ? wiki.visible(wiki.text) : source;
}

export function frontmatterAliases(
  unmapped: Record<string, unknown> | null,
): string[] {
  if (!unmapped) return [];
  const aliases: string[] = [];
  for (const [key, value] of Object.entries(unmapped)) {
    const name = key.toLowerCase();
    if (name !== "aliases" && name !== "alias") continue;
    for (const alias of Array.isArray(value) ? value : [value]) {
      if (typeof alias !== "string" && typeof alias !== "number") continue;
      const text = String(alias).trim();
      if (text && !aliases.includes(text)) aliases.push(text);
    }
  }
  return aliases;
}

export function wikiLinkIndex(input: {
  notes: Iterable<string>;
  files: Iterable<string>;
  aliases?: ReadonlyMap<string, readonly string[]> | undefined;
  pages?: ReadonlyMap<string, readonly ExistingWikiPage[]> | undefined;
}): WikiLinkIndex {
  const aliases = new Map<string, string[]>();
  for (const [path, names] of input.aliases ?? []) {
    for (const alias of names) {
      const key = wikiNameKey(alias);
      if (!key) continue;
      const paths = aliases.get(key) ?? [];
      if (!paths.includes(path)) paths.push(path);
      aliases.set(key, paths);
    }
  }
  return {
    notes: indexPaths(input.notes, withoutMarkdownExtension),
    files: indexPaths(input.files, (path) => path),
    aliases,
    pages: input.pages ?? new Map(),
  };
}

export function matchWikiLink(
  index: WikiLinkIndex,
  link: WikiLink,
  sourcePath: string,
): WikiLinkResolution {
  if (!link.name) return { kind: "missing" };
  const sourceFolder = folderOf(sourcePath);
  const note = (): WikiLinkResolution | null => {
    const path = matchPath(index.notes, link.name, sourceFolder);
    return path ? { kind: "note", path } : null;
  };
  const file = (): WikiLinkResolution | null => {
    const path = matchPath(index.files, link.name, sourceFolder);
    return path ? { kind: "file", path } : null;
  };
  const [writtenPath = ""] = link.target.split("#");
  const inImport = link.image
    ? file()
    : (note() ?? (isMarkdownFilePath(writtenPath.trim()) ? null : file()));
  if (inImport) return inImport;
  if (isExplicitPath(link.name)) return { kind: "missing" };

  const key = wikiNameKey(lastSegment(link.name));
  const aliased = link.name.includes("/") ? [] : (index.aliases.get(key) ?? []);
  if (aliased.length > 1) {
    return { kind: "ambiguous", names: aliased.map(noteName) };
  }
  const aliasedPath = first(aliased);
  if (aliasedPath) return { kind: "note", path: aliasedPath };

  const pages = index.pages.get(key) ?? [];
  if (pages.length > 1) {
    return { kind: "ambiguous", names: pages.map((page) => page.title) };
  }
  const page = first(pages);
  if (page) return { kind: "page", href: page.href };
  return { kind: "missing" };
}

function first<T>(items: readonly T[]): T | undefined {
  return items[0];
}

function isExplicitPath(name: string): boolean {
  const parts = name.split("/").map((part) => part.trim());
  return name.startsWith("/") || parts.includes("..") || parts[0] === ".";
}

function indexPaths(
  paths: Iterable<string>,
  keyed: (path: string) => string,
): Map<string, IndexedPath[]> {
  const byName = new Map<string, IndexedPath[]>();
  for (const path of paths) {
    const segments = keyed(path).split("/");
    const key = segments.map(wikiNameKey).join("/");
    const name = key.slice(key.lastIndexOf("/") + 1);
    const entries = byName.get(name) ?? [];
    entries.push({ path, key, folder: segments.slice(0, -1) });
    byName.set(name, entries);
  }
  return byName;
}

function matchPath(
  byName: ReadonlyMap<string, readonly IndexedPath[]>,
  name: string,
  sourceFolder: readonly string[],
): string | null {
  const absolute = name.startsWith("/");
  const parts = name
    .split("/")
    .map((part) => part.trim())
    .filter((part) => part && part !== ".");
  const last = parts[parts.length - 1];
  if (!last) return null;
  const candidates = byName.get(wikiNameKey(last)) ?? [];
  if (!candidates.length) return null;

  if (parts.includes("..") || name.startsWith("./")) {
    const resolved = walk(absolute ? [] : sourceFolder, parts);
    if (!resolved) return null;
    const key = resolved.map(wikiNameKey).join("/");
    return candidates.find((entry) => entry.key === key)?.path ?? null;
  }

  const wanted = parts.map(wikiNameKey).join("/");
  if (parts.length > 1 || absolute) {
    const exact = candidates.find((entry) => entry.key === wanted);
    if (exact) return exact.path;
    if (absolute) return null;
    const relative = [...sourceFolder.map(wikiNameKey), wanted].join("/");
    const near = candidates.find((entry) => entry.key === relative);
    if (near) return near.path;
  }
  const matches = candidates.filter(
    (entry) => entry.key === wanted || entry.key.endsWith(`/${wanted}`),
  );
  return closest(matches, sourceFolder)?.path ?? null;
}

function closest(
  entries: readonly IndexedPath[],
  sourceFolder: readonly string[],
): IndexedPath | null {
  const sourceKeys = sourceFolder.map(wikiNameKey);
  const shared = (entry: IndexedPath) => {
    let count = 0;
    while (
      count < entry.folder.length &&
      count < sourceKeys.length &&
      wikiNameKey(entry.folder[count] ?? "") === sourceKeys[count]
    ) {
      count++;
    }
    return count;
  };
  const ranked = entries.map((entry) => {
    const common = shared(entry);
    const sameFolder =
      common === sourceKeys.length && entry.folder.length === common;
    return { entry, sameFolder, common };
  });
  ranked.sort(
    (a, b) =>
      Number(b.sameFolder) - Number(a.sameFolder) ||
      b.common - a.common ||
      a.entry.folder.length - b.entry.folder.length ||
      (a.entry.path < b.entry.path ? -1 : a.entry.path > b.entry.path ? 1 : 0),
  );
  return ranked[0]?.entry ?? null;
}

function walk(start: readonly string[], parts: readonly string[]) {
  const segments = [...start];
  for (const part of parts) {
    if (part === "..") {
      if (!segments.length) return null;
      segments.pop();
    } else {
      segments.push(part);
    }
  }
  return segments.length ? segments : null;
}

function folderOf(path: string): string[] {
  return path.replace(/\\/g, "/").split("/").filter(Boolean).slice(0, -1);
}

function lastSegment(name: string): string {
  const parts = name.split("/").filter((part) => part.trim());
  return parts[parts.length - 1] ?? name;
}

function noteName(path: string): string {
  return withoutMarkdownExtension(lastSegment(path));
}

function escapedAt(source: string, index: number): boolean {
  let backslashes = 0;
  for (let at = index - 1; at >= 0 && source[at] === "\\"; at--) backslashes++;
  return backslashes % 2 === 1;
}

function freeMarkers(source: string): [string, string, string] | null {
  const used = new Set<number>();
  for (const match of source.matchAll(/[-]/g)) {
    used.add(match[0].charCodeAt(0));
  }
  for (const match of source.matchAll(
    /&#(?:[xX]([0-9a-fA-F]{1,6})|(\d{1,7}));/g,
  )) {
    used.add(match[1] ? parseInt(match[1], 16) : Number(match[2]));
  }
  const free: string[] = [];
  for (
    let code = STAND_IN_MARKER_FIRST;
    code <= STAND_IN_MARKER_LAST && free.length < 3;
    code++
  ) {
    if (!used.has(code)) free.push(String.fromCharCode(code));
  }
  const [open, close, pad] = free;
  return open && close && pad ? [open, close, pad] : null;
}

function standInDigits(index: number): string {
  let digits = "";
  let rest = index;
  for (let place = 0; place < STAND_IN_DIGITS; place++) {
    digits =
      String.fromCharCode(STAND_IN_DIGIT_FIRST + (rest % STAND_IN_DIGIT_BASE)) +
      digits;
    rest = Math.floor(rest / STAND_IN_DIGIT_BASE);
  }
  return digits;
}
