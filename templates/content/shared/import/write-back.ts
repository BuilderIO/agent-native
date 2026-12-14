import {
  type FrontmatterChange,
  type FrontmatterValue,
  type MarkdownSpliceEdit,
  spliceMarkdownFile,
  splitMarkdownFile,
} from "@agent-native/toolkit/markdown-splice";
import { parse as parseYaml } from "yaml";

import { docToNfm, nfmToDoc, type PMDoc, type PMNode } from "../nfm";
import { finalizeMarkdownImport } from "./finalize";
import {
  type MarkdownImportDraft,
  type MarkdownSourceMap,
  newTablePaddingBudget,
  parseMarkdownImport,
} from "./markdown";
import { pageBlocksToMarkdown, type PageMarkdownStyle } from "./page-markdown";
import { splitReferenceSuffix } from "./paths";
import type { ImportedPage, ImportResolvers } from "./types";

/** A page as Content holds it now. */
export interface PageEdit {
  doc: PMDoc;
  title: string;
  description: string | null;
  icon: string | null;
}

/** What the folder's files are in Content, as the last sync left them. */
export interface FileReferences {
  /** The Content URL of each image file the sync stored, by folder path. */
  assets: Readonly<Record<string, string>>;
  /** The page each Markdown file's links pointed at in the last sync. */
  links: Readonly<Record<string, string>>;
  /** The page of each Markdown file in the folder now, by folder path. */
  pages: ReadonlyMap<string, string>;
}

export interface WritePageInput {
  /** The file as the last sync read it. */
  original: string;
  /** Its path from the linked folder, as the sync imported it. */
  sourcePath: string;
  page: PageEdit;
  references: FileReferences;
  /** Frontmatter keys to change besides the title, description and icon. */
  frontmatter?: FrontmatterChange;
}

export type WritePageRefusal =
  /** The file isn't plain Markdown the page's blocks can be traced to. */
  | "not-traceable"
  /** The page holds something Markdown can't. */
  | "not-markdown"
  /** The page's footnotes changed; they are written in many places. */
  | "footnotes-changed"
  /** The change touches raw HTML, math or template syntax, kept as written. */
  | "locked-syntax-changed"
  | "frontmatter-unreadable"
  /** The written file wouldn't read back as the page. */
  | "unverifiable";

export type WritePageResult =
  | {
      ok: true;
      /** The new file. Equal to `original` when nothing changed. */
      text: string;
      changed: boolean;
      edits: MarkdownSpliceEdit[];
      /** The page the original file makes, to check against the stored one. */
      baseline: ImportedPage;
    }
  | {
      ok: false;
      reason: WritePageRefusal;
      /** A sentence for the row, saying what can't be written and why. */
      message: string;
      /** The line of the original file it is about, counting from 1. */
      line?: number;
      baseline?: ImportedPage;
    };

/**
 * The page a synced file made, rebuilt from the file and the references the
 * sync stored, without uploading anything.
 */
export function readSyncedPage(
  input: Pick<WritePageInput, "original" | "sourcePath" | "references">,
): ImportedPage {
  return readBaseline(input).baseline;
}

function readBaseline(
  input: Pick<WritePageInput, "original" | "sourcePath" | "references">,
) {
  const draft = parseMarkdownImport({
    sourcePath: input.sourcePath,
    text: input.original,
    tablePadding: newTablePaddingBudget(),
    sourceMap: true,
  });
  const reverse = new ReferenceWriter(
    input.sourcePath,
    draft,
    input.references,
  );
  const baseline = finalizeMarkdownImport(
    draft,
    reverse.resolvers(input.references.links),
    "apply",
  );
  return { draft, reverse, baseline };
}

/**
 * Writes a page's edits into the file it was synced from. Blocks the page
 * still holds unchanged keep the file's bytes; changed blocks are written as
 * Markdown at the lines they came from. The new file is read back the way the
 * next sync will read it and must make the same page, or nothing is written.
 */
export function writePageToMarkdownFile(
  edited: WritePageInput,
): WritePageResult {
  // The page as Content stores it, which is how the next sync compares it:
  // lists the editor shows apart with nothing between them are one list.
  const input = {
    ...edited,
    page: { ...edited.page, doc: nfmToDoc(docToNfm(edited.page.doc)) },
  };
  const { draft, reverse, baseline } = readBaseline(input);
  const map = draft.sourceMap;
  if (!map) {
    return refuse(
      "not-traceable",
      "This file isn't plain Markdown, so Content can't tell which lines each part of the page came from.",
      baseline,
    );
  }

  const baselineBlocks = withoutEmptyParagraphs(baseline.doc.content);
  const made =
    map.spans.reduce((sum, span) => sum + span.blocks, 0) -
    (map.titleTaken ? 1 : 0);
  if (baselineBlocks.length !== made + map.trailingBlocks) {
    return refuse(
      "not-traceable",
      "Content stores this file's page in a different shape than the file has, so it can't map edits back to lines.",
      baseline,
    );
  }

  const editedBlocks = withoutEmptyParagraphs(input.page.doc.content);
  const trailing = map.trailingBlocks;
  if (trailing) {
    const before = baselineBlocks.slice(-trailing).map(blockKey);
    const after = editedBlocks.slice(-trailing).map(blockKey);
    if (before.join("\n") !== after.join("\n")) {
      return refuse(
        "footnotes-changed",
        "The footnotes at the end of the page changed. Edit footnotes in the file on GitHub.",
        baseline,
      );
    }
  }

  const title = titleBlocks(map, draft, baseline, input.page);
  if ("problem" in title)
    return refuse("not-markdown", title.problem, baseline);
  const before = [...title.before, ...baselineBlocks.slice(0, made)];
  const after = [
    ...title.after,
    ...editedBlocks.slice(0, editedBlocks.length - trailing),
  ];
  const owners = spanOwners(map);

  const body = stitchBody(map, before, after, owners, (blocks) =>
    pageBlocksToMarkdown(blocks, {
      href: (href) => reverse.href(href),
      src: (src) => reverse.src(src),
      style: fileStyle(map.body),
    }),
  );
  if ("problem" in body) {
    return refuse(body.reason, body.problem, baseline, body.line);
  }

  const frontmatter = metadataChange(
    input.original,
    baseline,
    input.page,
    input.frontmatter,
  );
  if ("problem" in frontmatter) {
    return refuse("not-markdown", frontmatter.problem, baseline);
  }

  const spliced = spliceMarkdownFile(
    input.original,
    {
      body: body.text === map.body ? undefined : body.text,
      frontmatter: frontmatter.change,
    },
    { mdx: /\.mdx$/i.test(input.sourcePath) },
  );
  if (!spliced.ok) {
    return refuse(spliced.reason, spliced.message, baseline, spliced.line);
  }

  const difference = readBackDifference(
    input,
    spliced.text,
    reverse.resolvers({
      ...input.references.links,
      ...Object.fromEntries(input.references.pages),
    }),
  );
  if (difference) {
    return refuse(
      "unverifiable",
      `Written as Markdown, the page would read differently ${difference}, so it wasn't sent.`,
      baseline,
    );
  }
  return {
    ok: true,
    text: spliced.text,
    changed: spliced.changed,
    edits: spliced.edits,
    baseline,
  };
}

function refuse(
  reason: WritePageRefusal,
  message: string,
  baseline?: ImportedPage,
  line?: number,
): WritePageResult {
  return {
    ok: false,
    reason,
    message,
    ...(line === undefined ? {} : { line }),
    ...(baseline ? { baseline } : {}),
  };
}

/**
 * The title as a block in front of the body, when the file writes it as the
 * opening heading: the heading the importer took for the title, or a new one
 * when a page titled from its filename gets a title of its own.
 */
function titleBlocks(
  map: MarkdownSourceMap,
  draft: MarkdownImportDraft,
  baseline: ImportedPage,
  page: PageEdit,
): { before: PMNode[]; after: PMNode[] } | { problem: string } {
  const changed = page.title !== baseline.title;
  if (changed && !page.title.trim()) {
    return { problem: "The page has no title, and the file needs one." };
  }
  if (map.titleTaken) {
    const kept = titleHeading(draft.titleHeading ?? baseline.title, true);
    return {
      before: [kept],
      after: [changed ? titleHeading(page.title, false) : kept],
    };
  }
  if (changed && baseline.titleSource === "filename") {
    return { before: [], after: [titleHeading(page.title, false)] };
  }
  return { before: [], after: [] };
}

/** `kept` marks the file's own heading, which stays exactly as written. */
function titleHeading(text: string, kept: boolean): PMNode {
  return {
    type: "heading",
    attrs: { level: 1, ...(kept ? { title: "kept" } : {}) },
    content: [{ type: "text", text }],
  };
}

/** The span each block of the stitched sequence came from, in order. */
function spanOwners(map: MarkdownSourceMap): number[] {
  const owners: number[] = [];
  map.spans.forEach((span, index) => {
    for (let block = 0; block < span.blocks; block++) owners.push(index);
  });
  return owners;
}

type Stitched =
  | { text: string }
  | { problem: string; reason: WritePageRefusal; line?: number };

/**
 * The new body: each span whose blocks the page still holds in a row keeps
 * its text, and the blocks between them are written fresh in place of the
 * spans they replace.
 */
function stitchBody(
  map: MarkdownSourceMap,
  before: readonly PMNode[],
  after: readonly PMNode[],
  owners: readonly number[],
  write: (blocks: PMNode[]) => { markdown: string; problems: string[] },
): Stitched {
  const match = alignBlocks(before.map(blockKey), after.map(blockKey));
  const firstBlock: number[] = [];
  owners.forEach((owner, index) => {
    firstBlock[owner] ??= index;
  });
  const clean = map.spans.map((span, index) => {
    if (!span.blocks) return true;
    const first = firstBlock[index];
    for (let offset = 0; offset < span.blocks; offset++) {
      const matched = match[first + offset];
      if (matched === -1 || matched !== match[first] + offset) return false;
    }
    return true;
  });

  const problems: string[] = [];
  const parts: string[] = [];
  let previousSpan = -1;
  let next = 0;
  let replaced = false;
  let held: number[] = [];
  let lastWithBlocks = map.spans.length - 1;
  while (lastWithBlocks >= 0 && !map.spans[lastWithBlocks].blocks) {
    lastWithBlocks--;
  }

  const writeSpan = (index: number) => {
    const span = map.spans[index];
    if (index > 0 && previousSpan === index - 1 && parts.length) {
      parts.push(map.body.slice(map.spans[index - 1].end, span.start));
    } else if (!parts.length && index === 0) {
      parts.push(map.body.slice(0, span.start));
    } else if (parts.length) {
      parts.push("\n\n");
    }
    parts.push(map.body.slice(span.start, span.end));
    previousSpan = index;
  };
  const writeBlocks = (until: number) => {
    const blocks = after.slice(next, until);
    next = until;
    if (blocks.length) {
      const written = write(blocks);
      problems.push(...written.problems);
      const markdown = written.markdown.replace(/\n+$/, "");
      if (markdown) {
        if (parts.length) parts.push("\n\n");
        parts.push(markdown);
        previousSpan = -1;
      }
    }
    replaced = false;
    for (const index of held) writeSpan(index);
    held = [];
  };

  for (let index = 0; index < map.spans.length; index++) {
    const span = map.spans[index];
    // Definitions and comments show nothing. They stay beside the text around
    // them, except that text added at the end of the page goes above those
    // that end the file, such as link definitions.
    if (!span.blocks) {
      if (replaced || index > lastWithBlocks) held.push(index);
      else writeSpan(index);
      continue;
    }
    if (!clean[index]) {
      const source = map.body.slice(span.start, span.end);
      if (FOOTNOTE_REFERENCE_RE.test(source)) {
        return {
          reason: "footnotes-changed",
          problem:
            "An edited part of the page has a footnote marker, which Content shows as plain text. Edit it in the file on GitHub.",
          line: lineOf(map.body, span.start),
        };
      }
      replaced = true;
      previousSpan = -1;
      continue;
    }
    const start = match[firstBlock[index]];
    if (start < next) {
      return { reason: "unverifiable", problem: "The page's blocks moved." };
    }
    if (start > next || replaced || held.length) writeBlocks(start);
    writeSpan(index);
    next = start + span.blocks;
  }
  writeBlocks(after.length);
  if (problems.length) {
    return {
      reason: "not-markdown",
      problem: `Markdown can't hold ${listProblems(problems)}, so the page can't be written to the file. Remove ${problems.length === 1 ? "it" : "them"} to send the rest.`,
    };
  }
  const last = map.spans.length - 1;
  if (previousSpan === last && last >= 0) {
    parts.push(map.body.slice(map.spans[last].end));
  } else if (parts.length) {
    parts.push("\n");
  }
  return { text: parts.join("") };
}

const FOOTNOTE_REFERENCE_RE = /\[\^[^\]\s]+\]/;

function lineOf(text: string, offset: number): number {
  let line = 1;
  for (let index = 0; index < offset; index++) {
    if (text.charCodeAt(index) === 10) line++;
  }
  return line;
}

function listProblems(problems: readonly string[]): string {
  const unique = [...new Set(problems)];
  if (unique.length === 1) return unique[0];
  return `${unique.slice(0, -1).join(", ")} and ${unique[unique.length - 1]}`;
}

/**
 * For each key of `before`, the index of the same key in `after` on a longest
 * common subsequence, or -1. Past a size it can't search, the middle that
 * differs is left unmatched, which only writes more of the file fresh.
 */
export function alignBlocks(
  before: readonly string[],
  after: readonly string[],
): number[] {
  const match = new Array<number>(before.length).fill(-1);
  let head = 0;
  while (
    head < before.length &&
    head < after.length &&
    before[head] === after[head]
  ) {
    match[head] = head;
    head++;
  }
  let tail = 0;
  while (
    tail < before.length - head &&
    tail < after.length - head &&
    before[before.length - 1 - tail] === after[after.length - 1 - tail]
  ) {
    match[before.length - 1 - tail] = after.length - 1 - tail;
    tail++;
  }
  const rows = before.length - head - tail;
  const columns = after.length - head - tail;
  if (!rows || !columns || rows * columns > 4_000_000) return match;

  const width = columns + 1;
  const table = new Uint32Array((rows + 1) * width);
  for (let i = rows - 1; i >= 0; i--) {
    for (let j = columns - 1; j >= 0; j--) {
      table[i * width + j] =
        before[head + i] === after[head + j]
          ? table[(i + 1) * width + j + 1] + 1
          : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  let i = 0;
  let j = 0;
  while (i < rows && j < columns) {
    if (before[head + i] === after[head + j]) {
      match[head + i] = head + j;
      i++;
      j++;
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
      i++;
    } else {
      j++;
    }
  }
  return match;
}

function blockKey(block: PMNode): string {
  if (block.type === "heading" && block.attrs?.title === "kept") {
    return `\u0000title\u0000${JSON.stringify(block.content)}`;
  }
  return docToNfm({ type: "doc", content: [block] });
}

/** Blank lines on the page that Markdown has no way to write. */
function withoutEmptyParagraphs(blocks: readonly PMNode[]): PMNode[] {
  return blocks.filter((block) => !isEmptyParagraph(block));
}

function isEmptyParagraph(block: PMNode): boolean {
  return (
    block.type === "paragraph" &&
    (block.content ?? []).every(
      (node) => node.type === "text" && !(node.text ?? "").trim(),
    )
  );
}

/** The same blocks, without blank paragraphs at any depth Markdown can't keep. */
function comparable(blocks: readonly PMNode[]): string {
  const clean = (nodes: readonly PMNode[], container: string): PMNode[] => {
    const kept = nodes
      .filter((node) => !isEmptyParagraph(node))
      .map((node) =>
        node.content && node.type !== "paragraph" && node.type !== "heading"
          ? { ...node, content: clean(node.content, node.type) }
          : node,
      );
    if (
      (container === "listItem" || container === "taskItem") &&
      kept[0]?.type !== "paragraph"
    ) {
      return [{ type: "paragraph" }, ...kept];
    }
    return kept;
  };
  return docToNfm({ type: "doc", content: clean(blocks, "doc") });
}

/** Where the page the new file makes differs from the page, or null. */
function readBackDifference(
  input: WritePageInput,
  text: string,
  resolvers: ImportResolvers,
): string | null {
  const draft = parseMarkdownImport({
    sourcePath: input.sourcePath,
    text,
    tablePadding: newTablePaddingBudget(),
  });
  const page = finalizeMarkdownImport(draft, resolvers, "apply");
  if (page.title !== input.page.title) return "in its title";
  if ((page.description ?? "") !== (input.page.description ?? "")) {
    return "in its description";
  }
  if ((page.icon ?? "") !== (input.page.icon ?? "")) return "in its icon";
  const expected = comparable(input.page.doc.content);
  const actual = comparable(page.doc.content);
  if (expected === actual) return null;
  const expectedLines = expected.split("\n");
  const actualLines = actual.split("\n");
  const index = expectedLines.findIndex(
    (line, position) => line !== actualLines[position],
  );
  const line = expectedLines[index === -1 ? expectedLines.length - 1 : index];
  const sample = (line ?? "")
    .replace(/<[^>]*>/g, "")
    .trim()
    .slice(0, 80);
  return sample ? `near “${sample}”` : "near the end";
}

/** Turns the URLs the page holds back into the paths the file writes. */
class ReferenceWriter {
  private readonly pathByPage = new Map<string, string>();
  private readonly pathByAsset = new Map<string, string>();
  private readonly writtenLinks = new Map<string, string>();
  private readonly writtenAssets = new Map<string, string>();

  constructor(
    private readonly sourcePath: string,
    draft: MarkdownImportDraft,
    references: FileReferences,
  ) {
    for (const [path, id] of Object.entries(references.links)) {
      this.pathByPage.set(id, path);
    }
    for (const [path, id] of references.pages) {
      if (!this.pathByPage.has(id)) this.pathByPage.set(id, path);
    }
    for (const [path, url] of Object.entries(references.assets)) {
      this.pathByAsset.set(url, path);
    }
    for (const slot of draft.slots) {
      if (slot.role === "wiki" || slot.reference.kind !== "relative") continue;
      const { path, suffix } = splitReferenceSuffix(slot.written);
      const key = slot.reference.path + fragmentOf(suffix);
      const written =
        slot.role === "link" ? this.writtenLinks : this.writtenAssets;
      if (!written.has(key)) written.set(key, slot.written);
      if (!written.has(slot.reference.path)) {
        written.set(slot.reference.path, path);
      }
    }
  }

  resolvers(links: Readonly<Record<string, string>>): ImportResolvers {
    const assets = this.pathByAsset;
    const urlByPath = new Map([...assets].map(([url, path]) => [path, url]));
    return {
      asset: (request) => {
        if (request.kind !== "file") return { status: "missing" };
        const url = urlByPath.get(request.path);
        return url ? { status: "resolved", url } : { status: "missing" };
      },
      link: (path) => {
        const id = links[path];
        return id ? `/page/${id}` : null;
      },
    };
  }

  href(href: string): string {
    const page = /^\/page\/([^/?#]+)(#.*)?$/.exec(href);
    if (!page) return href;
    const path = this.pathByPage.get(page[1]);
    if (!path) return href;
    const fragment = page[2] ?? "";
    return (
      this.writtenLinks.get(path + fragment) ??
      (this.writtenLinks.has(path)
        ? `${this.writtenLinks.get(path)}${fragment}`
        : `${relativePath(this.sourcePath, path)}${fragment}`)
    );
  }

  src(src: string): string | null {
    const path = this.pathByAsset.get(src);
    if (path) {
      return (
        this.writtenAssets.get(path) ?? relativePath(this.sourcePath, path)
      );
    }
    return /^https?:\/\//i.test(src) ? src : null;
  }
}

function fragmentOf(suffix: string): string {
  const hash = suffix.indexOf("#");
  return hash === -1 || hash === suffix.length - 1 ? "" : suffix.slice(hash);
}

/** `to` as a link from the file at `from`, both paths from the same folder. */
export function relativePath(from: string, to: string): string {
  const fromParts = from.split("/").slice(0, -1);
  const toParts = to.split("/");
  let shared = 0;
  while (
    shared < fromParts.length &&
    shared < toParts.length - 1 &&
    fromParts[shared] === toParts[shared]
  ) {
    shared++;
  }
  const up = fromParts.length - shared;
  const rest = toParts.slice(shared).map(encodeURIComponent).join("/");
  return up ? `${"../".repeat(up)}${rest}` : rest;
}

/** The list and emphasis markers the file already uses. */
function fileStyle(body: string): PageMarkdownStyle {
  const bullets = { "-": 0, "*": 0, "+": 0 };
  for (const match of body.matchAll(/^[ \t]*([-*+])[ \t]+\S/gm)) {
    bullets[match[1] as "-" | "*" | "+"]++;
  }
  const bullet = (Object.entries(bullets) as Array<["-" | "*" | "+", number]>)
    .sort((a, b) => b[1] - a[1])
    .find(([, count]) => count > 0)?.[0];
  const underscores = (
    body.match(/(?:^|[\s(])_[^_\s][^_]*_(?=$|[\s).,;:!?])/gm) ?? []
  ).length;
  const stars = (
    body.match(/(?:^|[\s(])\*[^*\s][^*]*\*(?=$|[\s).,;:!?])/gm) ?? []
  ).length;
  return {
    bullet: bullet ?? "-",
    emphasis: underscores > stars ? "_" : "*",
    strong: /__[^_\s]/.test(body) && !/\*\*[^*\s]/.test(body) ? "_" : "*",
  };
}

/** The frontmatter keys the page's title, description and icon change. */
function metadataChange(
  original: string,
  baseline: ImportedPage,
  page: PageEdit,
  extra: FrontmatterChange | undefined,
): { change: FrontmatterChange | undefined } | { problem: string } {
  const set: Record<string, FrontmatterValue> = { ...(extra?.set ?? {}) };
  const remove = [...(extra?.remove ?? [])];
  const keys = frontmatterKeys(original);
  const keyFor = (names: string[]) =>
    keys.find((key) => names.includes(key.toLowerCase())) ?? names[0];

  if (baseline.titleSource === "frontmatter" && page.title !== baseline.title) {
    set[keyFor(["title"])] = page.title;
  }
  const description = page.description?.trim() ?? "";
  if (description !== (baseline.description ?? "")) {
    if (description) set[keyFor(["description"])] = description;
    else if (baseline.description) remove.push(keyFor(["description"]));
  }
  const icon = page.icon?.trim() ?? "";
  if (icon !== (baseline.icon ?? "")) {
    if (icon && !SINGLE_EMOJI_RE.test(icon)) {
      return {
        problem:
          "The page's icon isn't an emoji, and the file can only hold an emoji.",
      };
    }
    if (icon) set[keyFor(["icon", "emoji"])] = icon;
    else if (baseline.icon) remove.push(keyFor(["icon", "emoji"]));
  }
  if (!Object.keys(set).length && !remove.length) return { change: undefined };
  return {
    change: {
      ...(Object.keys(set).length ? { set } : {}),
      ...(remove.length ? { remove } : {}),
    },
  };
}

const SINGLE_EMOJI_RE =
  /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2})(?:[️‍\p{Emoji_Modifier}\p{Extended_Pictographic}])*$/u;

function frontmatterKeys(original: string): string[] {
  const raw = splitMarkdownFile(original).frontmatter;
  if (!raw?.trim()) return [];
  try {
    const data: unknown = parseYaml(raw, { maxAliasCount: 50 });
    return data && typeof data === "object" && !Array.isArray(data)
      ? Object.keys(data)
      : [];
  } catch {
    return [];
  }
}
