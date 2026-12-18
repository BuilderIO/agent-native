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
import {
  importImageMediaType,
  isMarkdownFilePath,
  splitReferenceSuffix,
} from "./paths";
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
      /**
       * The page the new file makes, read the way the next sync will read it
       * with the references the last sync stored. It matches the page except
       * for blank paragraphs, which Markdown has no way to write, so they stay
       * only in Content. The next sync can still read the file differently
       * when the folder changes in between, such as an image it stores then,
       * so a sender should know its own commit by the file's GitHub hash,
       * not by comparing pages.
       */
      readBack: ImportedPage;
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
  const slots = slotsByBlock(map, draft);
  const style = fileStyle(map.body);

  const body = stitchBody(map, before, after, owners, (blocks, replaced) => {
    reverse.spellFrom(replaced.flatMap((block) => itemAt(slots, block) ?? []));
    return pageBlocksToMarkdown(blocks, {
      href: (href) => reverse.href(href),
      src: (src) => reverse.src(src),
      style,
    });
  });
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
      ...(body.text === map.body ? {} : { body: body.text }),
      ...(frontmatter.change ? { frontmatter: frontmatter.change } : {}),
    },
    { mdx: /\.mdx$/i.test(input.sourcePath) },
  );
  if (!spliced.ok) {
    return refuse(spliced.reason, spliced.message, baseline, spliced.line);
  }

  const unknownImages = new Set<string>();
  const readBack = readNewFile(
    input,
    spliced.text,
    reverse.resolvers(
      {
        ...input.references.links,
        ...Object.fromEntries(input.references.pages),
      },
      unknownImages,
    ),
  );
  const image = itemAt([...unknownImages], 0);
  if (image !== undefined) {
    return refuse(
      "unverifiable",
      `The page links to ${image}, which the next sync would copy into Content, so the link wouldn't stay as written.`,
      baseline,
    );
  }
  const difference = readBackDifference(input.page, readBack);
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
    readBack,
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

/**
 * `kept` marks the file's own heading, which stays exactly as written. Either
 * way the title aligns only with a title, never with a heading in the body
 * that reads the same.
 */
function titleHeading(text: string, kept: boolean): PMNode {
  return {
    type: "heading",
    attrs: { level: 1, title: kept ? "kept" : "new" },
    content: [{ type: "text", text }],
  };
}

/**
 * The reference slots each block of the stitched sequence holds, in file
 * order, so a rewritten block spells its links as the file did. Empty when
 * the draft's blocks can't be told apart.
 */
function slotsByBlock(
  map: MarkdownSourceMap,
  draft: MarkdownImportDraft,
): number[][] {
  const owners = spanOwners(map);
  const byBlock = owners.map((): number[] => []);
  const title = map.titleTaken ? 1 : 0;
  const blocks = withoutEmptyParagraphs(draft.doc.content);
  if (blocks.length !== owners.length - title + map.trailingBlocks) {
    return byBlock;
  }
  const prefix = draft.referencePrefix;
  const read = (attrs: Record<string, unknown> | undefined, into: number[]) => {
    for (const value of Object.values(attrs ?? {})) {
      if (typeof value !== "string" || !value.startsWith(prefix)) continue;
      const index = Number(value.slice(prefix.length));
      if (Number.isInteger(index)) into.push(index);
    }
  };
  const visit = (node: PMNode, into: number[]) => {
    read(node.attrs, into);
    for (const mark of node.marks ?? []) read(mark.attrs, into);
    for (const child of node.content ?? []) visit(child, into);
  };
  byBlock.forEach((into, index) => {
    const block = itemAt(blocks, index - title);
    if (block) visit(block, into);
  });
  // A link whose text changes formatting marks each piece with its slot.
  return byBlock.map((slots) => [...new Set(slots)]);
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
 * old blocks they replace, which `write` is told by their place in `before`.
 */
function stitchBody(
  map: MarkdownSourceMap,
  before: readonly PMNode[],
  after: readonly PMNode[],
  owners: readonly number[],
  write: (
    blocks: PMNode[],
    replaced: readonly number[],
  ) => { markdown: string; problems: string[] },
): Stitched {
  const match = alignBlocks(before.map(blockKey), after.map(blockKey));
  const firstBlock: number[] = [];
  owners.forEach((owner, index) => {
    firstBlock[owner] ??= index;
  });
  const startOf = (index: number) => {
    const first = itemAt(firstBlock, index);
    return first === undefined ? -1 : (itemAt(match, first) ?? -1);
  };
  const clean = map.spans.map((span, index) => {
    if (!span.blocks) return true;
    const first = itemAt(firstBlock, index);
    const start = startOf(index);
    if (first === undefined || start === -1) return false;
    for (let offset = 0; offset < span.blocks; offset++) {
      if (itemAt(match, first + offset) !== start + offset) return false;
    }
    return true;
  });

  const problems: string[] = [];
  const parts: string[] = [];
  let previousSpan = -1;
  let next = 0;
  // Since the last span kept as written: the spans being rewritten, how many
  // blocks they made, and the definitions and comments among them, each with
  // the number of rewritten blocks before it.
  let run: number[] = [];
  let runBlocks = 0;
  let held: Array<{ span: number; at: number }> = [];

  const writeSpan = (index: number) => {
    const span = itemAt(map.spans, index);
    if (!span) return;
    const previous = itemAt(map.spans, index - 1);
    if (previous && previousSpan === index - 1 && parts.length) {
      parts.push(map.body.slice(previous.end, span.start));
    } else if (!parts.length && index === 0) {
      parts.push(map.body.slice(0, span.start));
    } else if (parts.length) {
      parts.push("\n\n");
    }
    parts.push(map.body.slice(span.start, span.end));
    previousSpan = index;
  };
  const writeFresh = (blocks: PMNode[], replaced: readonly number[]) => {
    if (!blocks.length) return;
    const written = write(blocks, replaced);
    problems.push(...written.problems);
    const markdown = written.markdown.replace(/\n+$/, "");
    if (markdown) {
      if (parts.length) parts.push("\n\n");
      parts.push(markdown);
      previousSpan = -1;
    }
  };
  // Definitions and comments show nothing, and a comment usually speaks to
  // what follows it, so each stays above the block it was above: each new
  // block is placed after the old block it most resembles, and a new block
  // that resembles none follows the one before it. Text added at the end of
  // the page goes above the definitions and comments that end the file.
  const flush = (until: number) => {
    const fresh = after.slice(next, until);
    next = until;
    const old: PMNode[] = [];
    const places: number[] = [];
    for (const span of run) {
      const first = itemAt(firstBlock, span) ?? 0;
      const count = itemAt(map.spans, span)?.blocks ?? 0;
      for (let place = first; place < first + count; place++) {
        const block = itemAt(before, place);
        if (!block) continue;
        old.push(block);
        places.push(place);
      }
    }
    if (!old.length) {
      writeFresh(fresh, []);
      for (const { span } of held) writeSpan(span);
    } else {
      const groups = old.map((): PMNode[] => []);
      let anchor = 0;
      matchBlocks(old, fresh).forEach((match, index) => {
        if (match !== -1) anchor = match;
        const block = itemAt(fresh, index);
        if (block) itemAt(groups, anchor)?.push(block);
      });
      const starts = groups.flatMap((group, at) => (group.length ? [at] : []));
      let waiting = 0;
      for (const [at, group] of groups.entries()) {
        for (let entry = itemAt(held, waiting); entry?.at === at; ) {
          writeSpan(entry.span);
          entry = itemAt(held, ++waiting);
        }
        if (!group.length) continue;
        // The old blocks this group replaces, from the one it follows up to
        // the next group's, so it can spell their links as they were.
        const position = starts.indexOf(at);
        const from = position === 0 ? 0 : at;
        const to = itemAt(starts, position + 1) ?? old.length;
        writeFresh(group, places.slice(from, to));
      }
      for (const { span } of held.slice(waiting)) writeSpan(span);
    }
    run = [];
    runBlocks = 0;
    held = [];
  };

  for (const [index, span] of map.spans.entries()) {
    if (!span.blocks) {
      held.push({ span: index, at: runBlocks });
      continue;
    }
    if (!clean[index]) {
      if (span.footnoteMarker) {
        return {
          reason: "footnotes-changed",
          problem:
            "An edited part of the page has a footnote marker, which Content shows as plain text. Edit it in the file on GitHub.",
          line: lineOf(map.body, span.start),
        };
      }
      run.push(index);
      runBlocks += span.blocks;
      continue;
    }
    const start = startOf(index);
    if (start < next) {
      return { reason: "unverifiable", problem: "The page's blocks moved." };
    }
    flush(start);
    writeSpan(index);
    next = start + span.blocks;
  }
  flush(after.length);
  if (problems.length) {
    return {
      reason: "not-markdown",
      problem: `Markdown can't hold ${listProblems(problems)}, so the page can't be written to the file. Remove ${problems.length === 1 ? "it" : "them"} to send the rest.`,
    };
  }
  const last = itemAt(map.spans, map.spans.length - 1);
  if (last && previousSpan === map.spans.length - 1) {
    parts.push(map.body.slice(last.end));
  } else if (parts.length) {
    parts.push("\n");
  }
  return { text: parts.join("") };
}

function lineOf(text: string, offset: number): number {
  let line = 1;
  for (let index = 0; index < offset; index++) {
    if (text.charCodeAt(index) === 10) line++;
  }
  return line;
}

function listProblems(problems: readonly string[]): string {
  const unique = [...new Set(problems)];
  const last = unique.pop() ?? "";
  return unique.length ? `${unique.join(", ")} and ${last}` : last;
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
  // The longest common run from (i, j) on; cells past either end hold 0.
  const kept = (i: number, j: number) => itemAt(table, i * width + j) ?? 0;
  for (let i = rows - 1; i >= 0; i--) {
    for (let j = columns - 1; j >= 0; j--) {
      table[i * width + j] =
        before[head + i] === after[head + j]
          ? kept(i + 1, j + 1) + 1
          : Math.max(kept(i + 1, j), kept(i, j + 1));
    }
  }
  let i = 0;
  let j = 0;
  while (i < rows && j < columns) {
    if (before[head + i] === after[head + j]) {
      match[head + i] = head + j;
      i++;
      j++;
    } else if (kept(i + 1, j) >= kept(i, j + 1)) {
      i++;
    } else {
      j++;
    }
  }
  return match;
}

/**
 * For each block of `fresh`, the index of the block of `old` it replaces, or
 * -1: blocks of one type whose words mostly agree, paired in order so the
 * pairs resemble each other most in total. Past a size it can't search,
 * nothing is paired.
 */
function matchBlocks(
  old: readonly PMNode[],
  fresh: readonly PMNode[],
): number[] {
  const matched = fresh.map(() => -1);
  const rows = fresh.length;
  const columns = old.length;
  if (!rows || !columns || rows * columns > 40_000) return matched;

  const oldWords = old.map(blockWords);
  const freshWords = fresh.map(blockWords);
  const likeness = new Float64Array(rows * columns);
  for (const [i, block] of fresh.entries()) {
    for (const [j, other] of old.entries()) {
      if (block.type !== other.type) continue;
      const score = dice(
        itemAt(freshWords, i) ?? new Map(),
        itemAt(oldWords, j) ?? new Map(),
      );
      if (score >= 0.3) likeness[i * columns + j] = score;
    }
  }
  const like = (i: number, j: number) => itemAt(likeness, i * columns + j) ?? 0;

  const width = columns + 1;
  const table = new Float64Array((rows + 1) * width);
  // The most likeness pairs from (i, j) on can add up to; 0 past either end.
  const best = (i: number, j: number) => itemAt(table, i * width + j) ?? 0;
  for (let i = rows - 1; i >= 0; i--) {
    for (let j = columns - 1; j >= 0; j--) {
      const pair = like(i, j);
      table[i * width + j] = Math.max(
        best(i + 1, j),
        best(i, j + 1),
        pair ? pair + best(i + 1, j + 1) : 0,
      );
    }
  }
  let i = 0;
  let j = 0;
  while (i < rows && j < columns) {
    const pair = like(i, j);
    if (pair && best(i, j) === pair + best(i + 1, j + 1)) {
      matched[i] = j;
      i++;
      j++;
    } else if (best(i + 1, j) >= best(i, j + 1)) {
      i++;
    } else {
      j++;
    }
  }
  return matched;
}

/** The words of a block, and the links and images it holds, with counts. */
function blockWords(block: PMNode): Map<string, number> {
  const words = new Map<string, number>();
  const add = (word: string) => words.set(word, (words.get(word) ?? 0) + 1);
  const visit = (node: PMNode) => {
    const alt: unknown = node.attrs?.alt;
    const text = `${node.text ?? ""} ${typeof alt === "string" ? alt : ""}`;
    for (const [word] of text.toLowerCase().matchAll(/[\p{L}\p{N}]+/gu)) {
      add(word);
    }
    const src: unknown = node.attrs?.src;
    if (typeof src === "string") add(`\u0000${src}`);
    for (const mark of node.marks ?? []) {
      if (mark.type === "link") add(`\u0000${String(mark.attrs?.href ?? "")}`);
    }
    for (const child of node.content ?? []) visit(child);
  };
  visit(block);
  return words;
}

/** How much two bags of words share, from 0 to 1. */
function dice(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>) {
  let size = 0;
  let shared = 0;
  for (const count of a.values()) size += count;
  for (const [word, count] of b) {
    size += count;
    shared += Math.min(count, a.get(word) ?? 0);
  }
  return size ? (2 * shared) / size : 1;
}

function blockKey(block: PMNode): string {
  const title = block.type === "heading" ? block.attrs?.title : undefined;
  if (title === "kept" || title === "new") {
    return `\u0000${title}-title\u0000${JSON.stringify(block.content)}`;
  }
  return docToNfm({ type: "doc", content: [block] });
}

/** Blank lines on the page that Markdown has no way to write. */
function withoutEmptyParagraphs(blocks: readonly PMNode[]): PMNode[] {
  return blocks.filter((block) => !isEmptyParagraph(block));
}

/** A blank paragraph with a background color shows, so it isn't empty. */
function isEmptyParagraph(block: PMNode): boolean {
  return (
    block.type === "paragraph" &&
    !String(block.attrs?.color ?? "").endsWith("_bg") &&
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
      itemAt(kept, 0)?.type !== "paragraph"
    ) {
      return [{ type: "paragraph" }, ...kept];
    }
    return kept;
  };
  return docToNfm({ type: "doc", content: clean(blocks, "doc") });
}

/** The page the new file makes. */
function readNewFile(
  input: WritePageInput,
  text: string,
  resolvers: ImportResolvers,
): ImportedPage {
  const draft = parseMarkdownImport({
    sourcePath: input.sourcePath,
    text,
    tablePadding: newTablePaddingBudget(),
  });
  return finalizeMarkdownImport(draft, resolvers, "apply");
}

/** Where the page the new file makes differs from the page, or null. */
function readBackDifference(
  edited: PageEdit,
  page: ImportedPage,
): string | null {
  if (page.title !== edited.title) return "in its title";
  if ((page.description ?? "") !== (edited.description ?? "")) {
    return "in its description";
  }
  if ((page.icon ?? "") !== (edited.icon ?? "")) return "in its icon";
  const expected = comparable(edited.doc.content);
  const actual = comparable(page.doc.content);
  if (expected === actual) return null;
  const expectedLines = expected.split("\n");
  const actualLines = actual.split("\n");
  const index = expectedLines.findIndex(
    (line, position) => line !== actualLines[position],
  );
  const line = itemAt(
    expectedLines,
    index === -1 ? expectedLines.length - 1 : index,
  );
  const sample = (line ?? "")
    .replace(/<[^>]*>/g, "")
    .trim()
    .slice(0, 80);
  return sample ? `near “${sample}”` : "near the end";
}

type SpelledRole = "link" | "asset";

/** Turns the URLs the page holds back into the paths the file writes. */
class ReferenceWriter {
  private readonly pathByPage = new Map<string, string>();
  /** Identical images share one stored URL, so a URL can have many paths. */
  private readonly pathsByAsset = new Map<string, string[]>();
  private readonly urlByPath = new Map<string, string>();
  /** The first spelling of each path, and of each path and fragment. */
  private readonly writtenLinks = new Map<string, string>();
  private readonly writtenAssets = new Map<string, string>();
  /** How the blocks being rewritten spelled each reference, in order. */
  private spellings = new Map<string, string[]>();
  /** Files the original reads that the last sync didn't store. */
  private readonly unstored = new Set<string>();
  private readonly links: Readonly<Record<string, string>>;

  constructor(
    private readonly sourcePath: string,
    private readonly draft: MarkdownImportDraft,
    references: FileReferences,
  ) {
    this.links = references.links;
    for (const [path, id] of Object.entries(references.links)) {
      this.pathByPage.set(id, path);
    }
    for (const [path, id] of references.pages) {
      if (!this.pathByPage.has(id)) this.pathByPage.set(id, path);
    }
    for (const [path, url] of Object.entries(references.assets)) {
      this.urlByPath.set(path, url);
      const paths = this.pathsByAsset.get(url);
      if (paths) paths.push(path);
      else this.pathsByAsset.set(url, [path]);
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

  /**
   * Resolves the file's references as the last sync stored them. With
   * `unknownImages`, images in the folder that neither the sync stored nor
   * the original file read go there: the next sync would copy them in, so
   * the page they make can't be checked here.
   */
  resolvers(
    links: Readonly<Record<string, string>>,
    unknownImages?: Set<string>,
  ): ImportResolvers {
    return {
      asset: (request) => {
        if (request.kind !== "file") return { status: "missing" };
        const url = this.urlByPath.get(request.path);
        if (url) return { status: "resolved", url };
        if (!unknownImages) this.unstored.add(request.path);
        else if (
          !this.unstored.has(request.path) &&
          importImageMediaType(request.path)
        ) {
          unknownImages.add(request.path);
        }
        return { status: "missing" };
      },
      link: (path) => {
        const id = links[path];
        return id ? `/page/${id}` : null;
      },
    };
  }

  /**
   * The reference slots of the blocks about to be rewritten, in order. Each
   * is queued under what it became in Content, the way the last sync
   * resolved it, so twin images and links that differ only in a query or
   * title keep their own spellings.
   */
  spellFrom(slots: readonly number[]) {
    this.spellings = new Map();
    for (const index of slots) {
      const slot = itemAt(this.draft.slots, index);
      if (!slot || slot.role === "wiki" || slot.reference.kind !== "relative") {
        continue;
      }
      const { path } = slot.reference;
      let key: string | undefined;
      if (slot.role === "asset") {
        const url = this.urlByPath.get(path);
        if (url) key = `asset:${url}`;
      } else if (isMarkdownFilePath(path)) {
        const id = this.links[path];
        const fragment = fragmentOf(splitReferenceSuffix(slot.written).suffix);
        if (id) key = `link:/page/${id}${fragment}`;
      } else {
        const url = this.urlByPath.get(path);
        if (url) key = `link:${url}`;
      }
      if (key === undefined) continue;
      const queue = this.spellings.get(key);
      if (queue) queue.push(slot.written);
      else this.spellings.set(key, [slot.written]);
    }
  }

  href(href: string): string {
    const spelled = this.spellings.get(`link:${href}`)?.shift();
    if (spelled !== undefined) return spelled;
    const page = /^\/page\/([^/?#]+)(#.*)?$/.exec(href);
    if (page) {
      const id = itemAt(page, 1);
      const path = id === undefined ? undefined : this.pathByPage.get(id);
      return path ? this.spell("link", [path], itemAt(page, 2) ?? "") : href;
    }
    // A link to an image in the folder reads as the image's stored URL.
    const paths = this.pathsByAsset.get(href);
    return paths ? this.spell("link", paths, "") : href;
  }

  src(src: string): string | null {
    const spelled = this.spellings.get(`asset:${src}`)?.shift();
    if (spelled !== undefined) return spelled;
    const paths = this.pathsByAsset.get(src);
    if (paths) return this.spell("asset", paths, "");
    return /^https?:\/\//i.test(src) ? src : null;
  }

  /** How the file first spelled a reference to one of `paths`. */
  private spell(
    role: SpelledRole,
    paths: readonly string[],
    fragment: string,
  ): string {
    const written = role === "link" ? this.writtenLinks : this.writtenAssets;
    for (const path of paths) {
      const exact = written.get(path + fragment);
      if (exact !== undefined) return exact;
      const bare = written.get(path);
      if (bare !== undefined) return `${bare}${fragment}`;
    }
    const path = itemAt(paths, 0) ?? "";
    return `${relativePath(this.sourcePath, path)}${fragment}`;
  }
}

function itemAt<T>(items: ArrayLike<T>, index: number): T | undefined {
  return items[index];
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
  const keyFor = (name: string, ...aliases: string[]) =>
    keys.find((key) => [name, ...aliases].includes(key.toLowerCase())) ?? name;

  if (baseline.titleSource === "frontmatter" && page.title !== baseline.title) {
    set[keyFor("title")] = page.title;
  }
  const description = page.description?.trim() ?? "";
  if (description !== (baseline.description ?? "")) {
    if (description) set[keyFor("description")] = description;
    else if (baseline.description) remove.push(keyFor("description"));
  }
  const icon = page.icon?.trim() ?? "";
  if (icon !== (baseline.icon ?? "")) {
    if (icon && !SINGLE_EMOJI_RE.test(icon)) {
      return {
        problem:
          "The page's icon isn't an emoji, and the file can only hold an emoji.",
      };
    }
    if (icon) set[keyFor("icon", "emoji")] = icon;
    else if (baseline.icon) remove.push(keyFor("icon", "emoji"));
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
    // coercion-ok: YAML that won't parse has no keys to match; the splice refuses to write it.
    return [];
  }
}
