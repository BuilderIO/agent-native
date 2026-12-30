import {
  canonicalKey,
  collectDefinitions,
  contentChildren,
  type Definitions,
  linkTargetKey,
  plainText,
  similarity,
  stringField,
} from "./canonical.js";
import { lockedNodes } from "./locked.js";
import {
  applyEdits,
  BOM,
  endOf,
  type Eol,
  eolLengthAt,
  eolLengthBefore,
  firstOf,
  lastOf,
  lineEndAt,
  lineStartAt,
  type MdNode,
  must,
  parseMarkdown,
  SpliceFailure,
  startOf,
  type TextEdit,
} from "./parse.js";
import { type AlignOp, alignItems, diffSequences } from "./sequence-diff.js";

const CONTAINERS = new Set([
  "root",
  "blockquote",
  "listItem",
  "list",
  "footnoteDefinition",
]);

function toContinuation(lineText: string): string {
  return lineText.replace(/(?:[-*+]|\d{1,9}[.)])(?=[ \t]|$)/g, (marker) =>
    " ".repeat(marker.length),
  );
}

function markerWidth(sample: string): number {
  const match = /^([-*+]|\d{1,9}[.)])([ \t]*)/.exec(sample);
  if (!match) return 2;
  const marker = must(match[1]);
  const spaces = must(match[2]);
  const after = sample.charAt(match[0].length);
  if (
    spaces.length === 0 ||
    spaces.length > 4 ||
    spaces.includes("\t") ||
    after === "\n" ||
    after === "\r" ||
    after === ""
  ) {
    return marker.length + 1;
  }
  return marker.length + spaces.length;
}

function stripPrefix(line: string, prefix: string): string | null {
  let matched = 0;
  while (
    matched < prefix.length &&
    matched < line.length &&
    line[matched] === prefix[matched]
  ) {
    matched++;
  }
  const rest = line.slice(matched);
  if (matched === prefix.length) return rest;
  if (rest.trim() === "" && prefix.slice(matched).trim() === "") return "";
  return null;
}

function reindent(
  raw: string,
  from: string,
  to: string,
  eol: Eol,
): string | null {
  const lines = raw.split("\n");
  const out = [lines[0]];
  for (const line of lines.slice(1)) {
    const rest = stripPrefix(line, from);
    if (rest === null) return null;
    out.push(rest === "" ? to.trimEnd() : to + rest);
  }
  return out.join(eol);
}

interface SourceLine {
  text: string;
  start: number;
  end: number;
}

function splitLines(raw: string): SourceLine[] {
  const lines: SourceLine[] = [];
  const lineBreak = /\r\n|\r|\n/g;
  let start = 0;
  for (;;) {
    const match = lineBreak.exec(raw);
    if (!match) break;
    lines.push({
      text: raw.slice(start, match.index),
      start,
      end: match.index,
    });
    start = match.index + match[0].length;
  }
  lines.push({ text: raw.slice(start), start, end: raw.length });
  return lines;
}

const NAMED_REFERENCES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: String.fromCharCode(0xa0),
  copy: String.fromCharCode(0xa9),
  reg: String.fromCharCode(0xae),
  trade: String.fromCharCode(0x2122),
  hellip: String.fromCharCode(0x2026),
  mdash: String.fromCharCode(0x2014),
  ndash: String.fromCharCode(0x2013),
  lsquo: String.fromCharCode(0x2018),
  rsquo: String.fromCharCode(0x2019),
  ldquo: String.fromCharCode(0x201c),
  rdquo: String.fromCharCode(0x201d),
  laquo: String.fromCharCode(0xab),
  raquo: String.fromCharCode(0xbb),
  times: String.fromCharCode(0xd7),
  middot: String.fromCharCode(0xb7),
  bull: String.fromCharCode(0x2022),
  rarr: String.fromCharCode(0x2192),
  larr: String.fromCharCode(0x2190),
};

function decodeToken(token: string): string {
  return token
    .replace(/\\([!-/:-@[-`{-~])/g, "$1")
    .replace(
      /&(#\d{1,7}|#[xX][0-9a-fA-F]{1,6}|[A-Za-z][A-Za-z0-9]{1,31});/g,
      (whole, reference: string) => {
        if (reference.startsWith("#")) {
          const hex = reference[1] === "x" || reference[1] === "X";
          const code = Number.parseInt(
            reference.slice(hex ? 2 : 1),
            hex ? 16 : 10,
          );
          return code > 0 && code <= 0x10ffff
            ? String.fromCodePoint(code)
            : whole;
        }
        return NAMED_REFERENCES[reference] ?? whole;
      },
    );
}

interface Tokens {
  tokens: string[];
  separators: string[];
  starts: number[];
  ends: number[];
  keys: string[];
}

function tokenize(raw: string, value: string): Tokens {
  const tokens: string[] = [];
  const separators: string[] = [];
  const starts: number[] = [];
  const ends: number[] = [];
  const separator = /[ \t]*(?:\r\n|\r|\n)[ \t>]*|[ \t]+/g;
  let last = 0;
  for (;;) {
    const match = separator.exec(raw);
    if (!match) break;
    starts.push(last);
    tokens.push(raw.slice(last, match.index));
    ends.push(match.index);
    separators.push(match[0]);
    last = match.index + match[0].length;
  }
  starts.push(last);
  tokens.push(raw.slice(last));
  ends.push(raw.length);
  const valueTokens = value.split(/[ \t\r\n]+/);
  const keys =
    valueTokens.length === tokens.length
      ? valueTokens
      : tokens.map(decodeToken);
  return { tokens, separators, starts, ends, keys };
}

const hasLineBreak = (text: string | null) =>
  text !== null && /[\r\n]/.test(text);

function chooseSeparators(available: string[], needed: number): string[] {
  if (needed <= 0) return [];
  if (available.length <= needed) {
    return [
      ...available,
      ...Array.from({ length: needed - available.length }, () => " "),
    ];
  }
  return available
    .map((separator, index) => ({ separator, index }))
    .sort(
      (a, b) =>
        Number(hasLineBreak(b.separator)) - Number(hasLineBreak(a.separator)) ||
        a.index - b.index,
    )
    .slice(0, needed)
    .sort((a, b) => a.index - b.index)
    .map(({ separator }) => separator);
}

/**
 * The separator to write between two words: the file's own, which keeps where
 * its lines wrap, unless the new text spaces the words differently on one
 * line, as when two spaces are typed in a row.
 */
function spacing(kept: string, wanted: string | undefined): string {
  if (wanted === undefined || wanted === kept) return kept;
  // Where the new text wraps reads as one space, so the file's own wrap or
  // space stays, and only spacing that reads as more than one space changes.
  if (hasLineBreak(wanted)) {
    return hasLineBreak(kept) || kept === " " ? kept : " ";
  }
  return hasLineBreak(kept) && wanted === " " ? kept : wanted;
}

function interleave(tokens: string[], separators: string[]): string {
  return tokens
    .map((token, index) =>
      index === 0 ? token : separators[index - 1] + token,
    )
    .join("");
}

class MarkdownSource {
  readonly root: MdNode;
  readonly definitions: Definitions;
  private readonly parents = new Map<MdNode, MdNode>();
  private readonly keys = new Map<MdNode, string>();
  private readonly plains = new Map<MdNode, string>();
  private readonly prefixes = new Map<MdNode, string>();

  constructor(readonly text: string) {
    this.root = parseMarkdown(text);
    this.definitions = collectDefinitions(this.root);
    const visit = (node: MdNode) => {
      for (const child of node.children ?? []) {
        this.parents.set(child, node);
        visit(child);
      }
    };
    visit(this.root);
  }

  key(node: MdNode): string {
    let key = this.keys.get(node);
    if (key === undefined) {
      key = canonicalKey(node, this.definitions);
      this.keys.set(node, key);
    }
    return key;
  }

  plain(node: MdNode): string {
    let text = this.plains.get(node);
    if (text === undefined) {
      text = plainText(node);
      this.plains.set(node, text);
    }
    return text;
  }

  raw(node: MdNode): string {
    return this.text.slice(startOf(node), endOf(node));
  }

  parent(node: MdNode): MdNode | undefined {
    return this.parents.get(node);
  }

  lineText(offset: number): string {
    return this.text.slice(lineStartAt(this.text, offset), offset);
  }

  prefixInside(node: MdNode): string {
    let container: MdNode | undefined = node;
    while (container && !CONTAINERS.has(container.type)) {
      container = this.parents.get(container);
    }
    return container ? this.containerPrefix(container) : "";
  }

  private containerPrefix(container: MdNode): string {
    const cached = this.prefixes.get(container);
    if (cached !== undefined) return cached;
    let prefix = "";
    if (container.type !== "root") {
      const start = startOf(container);
      const lead = toContinuation(this.lineText(start));
      const sample = this.text.slice(start, start + 24);
      if (container.type === "blockquote") {
        prefix = lead + (/^>[ ]?/.exec(sample)?.[0] ?? "> ");
      } else if (container.type === "listItem") {
        prefix = lead + " ".repeat(markerWidth(sample));
      } else if (container.type === "footnoteDefinition") {
        prefix = lead + "    ";
      } else {
        prefix = lead;
      }
    }
    this.prefixes.set(container, prefix);
    return prefix;
  }
}

type Granularity = "inline" | "block" | "top";

type PairSplice = (original: MdNode, next: MdNode) => boolean;
type SegmentSplice = (
  deletes: MdNode[],
  inserts: MdNode[],
  before: MdNode | null,
  after: MdNode | null,
) => boolean;

class BodySplicer {
  readonly edits: TextEdit[] = [];

  constructor(
    private readonly orig: MarkdownSource,
    private readonly next: MarkdownSource,
    private readonly eol: Eol,
    private readonly granularity: Granularity,
    private readonly hasFrontmatter: boolean,
  ) {}

  run(): void {
    if (!this.spliceBlocks(this.orig.root, this.next.root)) {
      throw new SpliceFailure(
        "unverifiable",
        "The document's blocks could not be matched to the file.",
      );
    }
    this.spliceDefinitions();
  }

  private edit(start: number, end: number, text: string): void {
    if (this.orig.text.slice(start, end) !== text) {
      this.edits.push({ start, end, text });
    }
  }

  private pairCost(original: MdNode, next: MdNode): number {
    if (original.type !== next.type) return 1.999;
    return (
      1.998 * (1 - similarity(this.orig.plain(original), this.next.plain(next)))
    );
  }

  private spliceSequence(
    originals: MdNode[],
    nexts: MdNode[],
    pair: PairSplice,
    segment: SegmentSplice,
  ): boolean {
    const mark = this.edits.length;
    // The desired body has LF line endings even when the file uses CRLF.
    const lines = (raw: string) => raw.replace(/\r\n?/g, "\n");
    const originalRaws = originals.map((node) => lines(this.orig.raw(node)));
    const nextRaws = nexts.map((node) => lines(this.next.raw(node)));
    const regions = diffSequences(
      originals.map((node) => this.orig.key(node)),
      nexts.map((node) => this.next.key(node)),
      (a, b) => originalRaws[a] === nextRaws[b],
    );
    for (const region of regions) {
      if (region.kind === "equal") continue;
      const originalPart = originals.slice(region.aStart, region.aEnd);
      const nextPart = nexts.slice(region.bStart, region.bEnd);
      const ops = alignItems(originalPart.length, nextPart.length, (a, b) =>
        this.pairCost(must(originalPart[a]), must(nextPart[b])),
      );
      const before =
        region.aStart > 0 ? must(originals[region.aStart - 1]) : null;
      const after =
        region.aEnd < originals.length ? must(originals[region.aEnd]) : null;
      if (
        !this.walkOps(ops, originalPart, nextPart, before, after, pair, segment)
      ) {
        this.edits.length = mark;
        return false;
      }
    }
    return true;
  }

  private walkOps(
    ops: AlignOp[],
    originals: MdNode[],
    nexts: MdNode[],
    before: MdNode | null,
    after: MdNode | null,
    pair: PairSplice,
    segment: SegmentSplice,
  ): boolean {
    let anchor = before;
    let deletes: MdNode[] = [];
    let inserts: MdNode[] = [];
    const flush = (following: MdNode | null): boolean => {
      if (deletes.length === 0 && inserts.length === 0) return true;
      const done = segment(deletes, inserts, anchor, following);
      deletes = [];
      inserts = [];
      return done;
    };
    for (const op of ops) {
      if (op.kind === "delete") {
        deletes.push(must(originals[op.a]));
        continue;
      }
      if (op.kind === "insert") {
        inserts.push(must(nexts[op.b]));
        continue;
      }
      const original = must(originals[op.a]);
      const next = must(nexts[op.b]);
      if (!flush(original)) return false;
      if (!pair(original, next) && !this.replaceNode(original, next)) {
        return false;
      }
      anchor = original;
    }
    return flush(after);
  }

  private spliceBlocks(original: MdNode, next: MdNode): boolean {
    return this.spliceSequence(
      contentChildren(original),
      contentChildren(next),
      (a, b) => this.spliceBlockPair(a, b),
      (deletes, inserts, before, after) =>
        this.blockSegment(original, deletes, inserts, before, after),
    );
  }

  private spliceInline(original: MdNode, next: MdNode): boolean {
    const originals = original.children ?? [];
    const nexts = next.children ?? [];
    if (originals.length === 0 || nexts.length === 0) return false;
    return this.spliceSequence(
      originals,
      nexts,
      (a, b) => this.spliceInlinePair(a, b),
      (deletes, inserts, before, after) =>
        this.inlineSegment(original, deletes, inserts, before, after),
    );
  }

  private nextRawFor(node: MdNode, originalParent: MdNode): string | null {
    const nextParent = this.next.parent(node);
    const text = reindent(
      this.next.raw(node),
      nextParent ? this.next.prefixInside(nextParent) : "",
      this.orig.prefixInside(originalParent),
      this.eol,
    );
    if (text === null) return null;
    return node.type === "listItem" && originalParent.type === "list"
      ? this.matchListMarker(text, originalParent)
      : text;
  }

  private matchListMarker(text: string, list: MdNode): string {
    const first = firstOf(list.children ?? []);
    if (!first) return text;
    const start = startOf(first);
    const sample = this.orig.text.slice(start, start + 12);
    const bullet = /^[-*+]/.exec(sample);
    if (bullet) return text.replace(/^[-*+]/, bullet[0]);
    const ordered = /^\d{1,9}([.)])/.exec(sample);
    if (ordered) return text.replace(/^(\d{1,9})[.)]/, `$1${ordered[1]}`);
    return text;
  }

  private replaceNode(original: MdNode, next: MdNode): boolean {
    const parent = this.orig.parent(original);
    if (!parent) return false;
    const raw = this.nextRawFor(next, parent);
    if (raw === null) return false;
    this.edit(startOf(original), endOf(original), raw);
    return true;
  }

  private blockGap(parent: MdNode): string {
    const children = parent.children ?? [];
    const needsBlankLine = parent.type !== "list";
    for (let index = 0; index + 1 < children.length; index++) {
      const gap = this.orig.text.slice(
        endOf(must(children[index])),
        startOf(must(children[index + 1])),
      );
      if (!/^[ \t>]*(?:\r\n|\r|\n)[\s>]*$/.test(gap)) continue;
      if (needsBlankLine && !/(?:\r\n|\r|\n)[ \t>]*(?:\r\n|\r|\n)/.test(gap)) {
        continue;
      }
      return gap;
    }
    const prefix = this.orig.prefixInside(parent);
    if (parent.type === "list" && parent.spread !== true) {
      return this.eol + prefix;
    }
    return this.eol + prefix.trimEnd() + this.eol + prefix;
  }

  private blockSegment(
    parent: MdNode,
    deletes: MdNode[],
    inserts: MdNode[],
    before: MdNode | null,
    after: MdNode | null,
  ): boolean {
    const gap = this.blockGap(parent);
    const raws: string[] = [];
    for (const node of inserts) {
      const raw = this.nextRawFor(node, parent);
      if (raw === null) return false;
      raws.push(raw);
    }
    const joined = raws.join(gap);
    const first = firstOf(deletes);
    if (first) {
      const last = must(deletes[deletes.length - 1]);
      if (raws.length > 0 && this.adjacent(parent, first, last)) {
        this.edit(startOf(first), endOf(last), joined);
        return true;
      }
      this.deleteBlocks(parent, deletes);
      if (raws.length === 0) return true;
    }
    return this.insertBlocks(parent, joined, gap, before, after);
  }

  private adjacent(parent: MdNode, first: MdNode, last: MdNode): boolean {
    const children = parent.children ?? [];
    return children
      .slice(children.indexOf(first), children.indexOf(last) + 1)
      .every((child) => child.type !== "definition");
  }

  private deleteBlocks(parent: MdNode, deletes: MdNode[]): void {
    const children = parent.children ?? [];
    const indexes = deletes
      .map((node) => children.indexOf(node))
      .sort((a, b) => a - b);
    let runStart = 0;
    for (let index = 1; index <= indexes.length; index++) {
      const last = must(indexes[index - 1]);
      if (index < indexes.length && indexes[index] === last + 1) {
        continue;
      }
      const first = must(indexes[runStart]);
      const firstNode = must(children[first]);
      const lastNode = must(children[last]);
      if (first > 0) {
        this.edit(endOf(must(children[first - 1])), endOf(lastNode), "");
      } else if (last + 1 < children.length) {
        this.edit(startOf(firstNode), startOf(must(children[last + 1])), "");
      } else {
        this.edit(startOf(firstNode), endOf(lastNode), "");
      }
      runStart = index;
    }
  }

  private insertBlocks(
    parent: MdNode,
    joined: string,
    gap: string,
    before: MdNode | null,
    after: MdNode | null,
  ): boolean {
    if (before) {
      this.edit(endOf(before), endOf(before), gap + joined);
      return true;
    }
    if (after) {
      this.edit(startOf(after), startOf(after), joined + gap);
      return true;
    }
    const lastChild = lastOf(parent.children ?? []);
    if (lastChild) {
      const at = endOf(lastChild);
      this.edit(at, at, gap + joined);
      return true;
    }
    if (parent !== this.orig.root) return false;
    const body = this.orig.text;
    const lead = body === "" && this.hasFrontmatter ? this.eol : "";
    this.edit(0, body.length, body + lead + joined + this.eol);
    return true;
  }

  private spliceBlockPair(original: MdNode, next: MdNode): boolean {
    if (original.type !== next.type) return false;
    const inline = this.granularity === "inline";
    const nested = this.granularity !== "top";
    switch (original.type) {
      case "paragraph":
        return inline && this.spliceInline(original, next);
      case "heading":
        return (
          inline &&
          original.depth === next.depth &&
          this.spliceInline(original, next)
        );
      case "blockquote":
        return nested && this.spliceBlocks(original, next);
      case "footnoteDefinition":
        return (
          nested &&
          stringField(original, "identifier") ===
            stringField(next, "identifier") &&
          this.spliceBlocks(original, next)
        );
      case "list":
        return (
          nested &&
          original.ordered === next.ordered &&
          (original.ordered !== true ||
            (original.start ?? 1) === (next.start ?? 1)) &&
          this.spliceBlocks(original, next)
        );
      case "listItem":
        return nested && this.spliceListItem(original, next);
      case "code":
        return inline && this.spliceCode(original, next);
      case "table":
        return inline && this.spliceTable(original, next);
      default:
        return false;
    }
  }

  private spliceListItem(original: MdNode, next: MdNode): boolean {
    if (
      (original.children ?? []).length === 0 ||
      (next.children ?? []).length === 0
    ) {
      return false;
    }
    const mark = this.edits.length;
    if (original.checked !== next.checked) {
      if (
        typeof original.checked !== "boolean" ||
        typeof next.checked !== "boolean"
      ) {
        return false;
      }
      const start = startOf(original);
      const box = /^(?:[-*+]|\d{1,9}[.)])[ \t]+\[[ xX]\]/.exec(
        this.orig.text.slice(start, start + 32),
      );
      if (!box) return false;
      const at = start + box[0].length - 3;
      this.edit(at, at + 3, next.checked ? "[x]" : "[ ]");
    }
    if (this.spliceBlocks(original, next)) return true;
    this.edits.length = mark;
    return false;
  }

  private spliceInlinePair(original: MdNode, next: MdNode): boolean {
    if (original.type !== next.type) return false;
    switch (original.type) {
      case "text":
        return this.spliceText(original, next);
      case "emphasis":
      case "strong":
      case "delete":
        return this.spliceInline(original, next);
      case "link":
      case "linkReference":
        return (
          linkTargetKey(original, this.orig.definitions) ===
            linkTargetKey(next, this.next.definitions) &&
          this.spliceInline(original, next)
        );
      default:
        return false;
    }
  }

  private inlineSegment(
    parent: MdNode,
    deletes: MdNode[],
    inserts: MdNode[],
    before: MdNode | null,
    after: MdNode | null,
  ): boolean {
    let raw = "";
    const firstInsert = firstOf(inserts);
    if (firstInsert) {
      const nextParent = this.next.parent(firstInsert);
      const text = reindent(
        this.next.text.slice(
          startOf(firstInsert),
          endOf(must(inserts[inserts.length - 1])),
        ),
        nextParent ? this.next.prefixInside(nextParent) : "",
        this.orig.prefixInside(parent),
        this.eol,
      );
      if (text === null) return false;
      raw = text;
    }
    const firstDelete = firstOf(deletes);
    if (firstDelete) {
      this.edit(
        startOf(firstDelete),
        endOf(must(deletes[deletes.length - 1])),
        raw,
      );
      return true;
    }
    const at = before ? endOf(before) : after ? startOf(after) : null;
    if (at === null) return false;
    this.edit(at, at, raw);
    return true;
  }

  private spliceText(original: MdNode, next: MdNode): boolean {
    const base = startOf(original);
    const a = tokenize(this.orig.raw(original), original.value ?? "");
    const b = tokenize(this.next.raw(next), next.value ?? "");
    // Rewrites the file's separator after word `index` when the new text
    // spaces those words differently.
    const respace = (index: number, wanted: string | undefined) => {
      const kept = must(a.separators[index]);
      const text = spacing(kept, wanted);
      if (text === kept) return;
      this.edit(
        base + must(a.ends[index]),
        base + must(a.starts[index + 1]),
        text,
      );
    };
    for (const region of diffSequences(a.keys, b.keys)) {
      if (region.kind === "equal") {
        for (let offset = 0; offset < region.length - 1; offset++) {
          respace(region.aStart + offset, b.separators[region.bStart + offset]);
        }
        continue;
      }
      const added = b.tokens.slice(region.bStart, region.bEnd);
      const first = region.aStart;
      const end = region.aEnd;
      const wantedBefore =
        region.bStart > 0 ? b.separators[region.bStart - 1] : undefined;
      const wantedAfter =
        region.bEnd < b.tokens.length
          ? b.separators[region.bEnd - 1]
          : undefined;
      if (end > first && added.length > 0) {
        const separators = chooseSeparators(
          a.separators.slice(first, end - 1),
          added.length - 1,
        ).map((kept, index) =>
          spacing(kept, b.separators[region.bStart + index]),
        );
        if (first > 0) respace(first - 1, wantedBefore);
        this.edit(
          base + must(a.starts[first]),
          base + must(a.ends[end - 1]),
          interleave(added, separators),
        );
        if (end < a.tokens.length) respace(end - 1, wantedAfter);
      } else if (end > first) {
        this.deleteTokens(
          a,
          first,
          end,
          base,
          region.bStart < b.tokens.length ? wantedBefore : undefined,
        );
      } else {
        const text = interleave(
          added,
          b.separators
            .slice(region.bStart, region.bEnd - 1)
            .map((wanted) => spacing(" ", wanted)),
        );
        if (first > 0) {
          const at = base + must(a.ends[first - 1]);
          const before = spacing(" ", wantedBefore);
          if (first < a.tokens.length) {
            const after = spacing(must(a.separators[first - 1]), wantedAfter);
            this.edit(at, base + must(a.starts[first]), before + text + after);
          } else {
            this.edit(at, at, before + text);
          }
        } else {
          this.edit(base, base, text + spacing(" ", wantedAfter));
        }
      }
    }
    return true;
  }

  private deleteTokens(
    a: Tokens,
    first: number,
    end: number,
    base: number,
    wanted: string | undefined,
  ): void {
    const before = first > 0 ? must(a.separators[first - 1]) : null;
    const after = end < a.tokens.length ? must(a.separators[end - 1]) : null;
    const lastEnd = base + must(a.ends[end - 1]);
    if (before !== null && after !== null) {
      // The words on each side keep the separator that wraps the line, if
      // either does.
      const kept =
        hasLineBreak(before) && !hasLineBreak(after) ? before : after;
      this.edit(
        base + must(a.ends[first - 1]),
        base + must(a.starts[end]),
        spacing(kept, wanted),
      );
    } else if (before !== null) {
      this.edit(base + must(a.ends[first - 1]), lastEnd, "");
    } else if (after !== null) {
      this.edit(base + must(a.starts[first]), base + must(a.starts[end]), "");
    } else {
      this.edit(base + must(a.starts[first]), lastEnd, "");
    }
  }

  private spliceCode(original: MdNode, next: MdNode): boolean {
    if (
      stringField(original, "lang") !== stringField(next, "lang") ||
      stringField(original, "meta") !== stringField(next, "meta")
    ) {
      return false;
    }
    const parent = this.orig.parent(original);
    if (!parent) return false;
    const start = startOf(original);
    const prefix = this.orig.prefixInside(parent);
    const lines = splitLines(this.orig.raw(original));
    const openingLine = must(lines[0]);
    const closingLine = must(lines[lines.length - 1]);
    const opening = /^(`{3,}|~{3,})/.exec(openingLine.text);
    const fence = opening?.[1] ?? "";
    if (fence === "" || lines.length < 2) return false;
    const closingText = stripPrefix(closingLine.text, prefix);
    const closing =
      closingText === null
        ? null
        : /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(closingText);
    const closingFence = closing === null ? "" : must(closing[1]);
    const closed =
      closingFence.charAt(0) === fence.charAt(0) &&
      closingFence.length >= fence.length;
    const content = lines.slice(1, closed ? lines.length - 1 : lines.length);
    const originalValue = (original.value ?? "").replace(/\r\n?/g, "\n");
    const originalLines = content.length === 0 ? [] : originalValue.split("\n");
    if (originalLines.length !== content.length) return false;
    for (const [index, line] of content.entries()) {
      if (stripPrefix(line.text, prefix) !== originalLines[index]) {
        return false;
      }
    }
    const lineAt = (index: number) => must(content[index]);
    const nextValue = next.value ?? "";
    const nextLines = nextValue === "" ? [] : nextValue.split("\n");
    const asLine = (value: string) =>
      value === "" ? prefix.trimEnd() : prefix + value;
    for (const region of diffSequences(originalLines, nextLines)) {
      if (region.kind === "equal") continue;
      const added = nextLines.slice(region.bStart, region.bEnd).map(asLine);
      const first = region.aStart;
      const end = region.aEnd;
      if (end > first && added.length > 0) {
        this.edit(
          start + lineAt(first).start,
          start + lineAt(end - 1).end,
          added.join(this.eol),
        );
      } else if (end > first) {
        const following =
          end < content.length
            ? lineAt(end).start
            : closed
              ? closingLine.start
              : null;
        if (following !== null) {
          this.edit(start + lineAt(first).start, start + following, "");
        } else {
          const previousEnd =
            first > 0 ? lineAt(first - 1).end : openingLine.end;
          this.edit(start + previousEnd, start + lineAt(end - 1).end, "");
        }
      } else {
        const text = added.join(this.eol);
        if (first < content.length) {
          const at = start + lineAt(first).start;
          this.edit(at, at, text + this.eol);
        } else if (closed) {
          const at = start + closingLine.start;
          this.edit(at, at, text + this.eol);
        } else {
          const at = start + closingLine.end;
          this.edit(at, at, this.eol + text);
        }
      }
    }
    return true;
  }

  private spliceTable(original: MdNode, next: MdNode): boolean {
    if (
      JSON.stringify(original.align ?? null) !==
      JSON.stringify(next.align ?? null)
    ) {
      return false;
    }
    const rows = original.children ?? [];
    const nextRows = next.children ?? [];
    const header = firstOf(rows);
    const nextHeader = firstOf(nextRows);
    if (!header || !nextHeader) return false;
    const mark = this.edits.length;
    if (
      this.orig.key(header) !== this.next.key(nextHeader) &&
      !this.spliceRow(header, nextHeader)
    ) {
      this.edits.length = mark;
      return false;
    }
    const prefix = toContinuation(this.orig.lineText(startOf(original)));
    const done = this.spliceSequence(
      rows.slice(1),
      nextRows.slice(1),
      (a, b) => this.spliceRow(a, b),
      (deletes, inserts, before, after) =>
        this.rowSegment(header, prefix, deletes, inserts, before, after),
    );
    if (!done) this.edits.length = mark;
    return done;
  }

  private rowSegment(
    header: MdNode,
    prefix: string,
    deletes: MdNode[],
    inserts: MdNode[],
    before: MdNode | null,
    after: MdNode | null,
  ): boolean {
    const raws = inserts.map((row) => this.next.raw(row));
    if (raws.some((raw) => raw.includes("\n"))) return false;
    const joined = raws.join(this.eol + prefix);
    const text = this.orig.text;
    const first = firstOf(deletes);
    if (first) {
      const last = must(deletes[deletes.length - 1]);
      if (raws.length > 0) {
        this.edit(startOf(first), endOf(last), joined);
      } else {
        const lineStart = lineStartAt(text, startOf(first));
        this.edit(
          lineStart - eolLengthBefore(text, lineStart),
          endOf(last),
          "",
        );
      }
      return true;
    }
    if (before) {
      this.edit(endOf(before), endOf(before), this.eol + prefix + joined);
      return true;
    }
    if (after) {
      this.edit(startOf(after), startOf(after), joined + this.eol + prefix);
      return true;
    }
    const headerEnd = lineEndAt(text, endOf(header));
    const delimiterEnd = lineEndAt(
      text,
      headerEnd + eolLengthAt(text, headerEnd),
    );
    this.edit(delimiterEnd, delimiterEnd, this.eol + prefix + joined);
    return true;
  }

  private spliceRow(original: MdNode, next: MdNode): boolean {
    const cells = original.children ?? [];
    const nextCells = next.children ?? [];
    if (cells.length !== nextCells.length) return false;
    const mark = this.edits.length;
    for (const [index, cell] of cells.entries()) {
      const nextCell = must(nextCells[index]);
      if (this.orig.key(cell) === this.next.key(nextCell)) continue;
      if (!this.spliceInline(cell, nextCell)) {
        this.edits.length = mark;
        return false;
      }
    }
    return true;
  }

  private spliceDefinitions(): void {
    const added: string[] = [];
    for (const [identifier, definition] of this.next.definitions) {
      const existing = this.orig.definitions.get(identifier);
      if (!existing) {
        added.push(this.next.raw(definition).replace(/\n[ \t>]*/g, " "));
        continue;
      }
      if (
        stringField(existing, "url") === stringField(definition, "url") &&
        stringField(existing, "title") === stringField(definition, "title")
      ) {
        continue;
      }
      if (!this.replaceNode(existing, definition)) {
        throw new SpliceFailure(
          "unverifiable",
          `The link definition [${identifier}] could not be updated.`,
          startOf(existing),
        );
      }
    }
    if (added.length === 0) return;
    const root = this.orig.root;
    const lastChild = lastOf(root.children ?? []);
    const block = added.join(this.eol);
    if (lastChild) {
      const at = endOf(lastChild);
      this.edit(at, at, this.blockGap(root) + block);
      return;
    }
    const body = this.orig.text;
    const lead = body === "" || /[\r\n]$/.test(body) ? "" : this.eol;
    this.edit(body.length, body.length, lead + block + this.eol);
  }
}

const GRANULARITIES: readonly Granularity[] = ["inline", "block", "top"];

function definitionsCovered(
  original: MarkdownSource,
  next: MarkdownSource,
): boolean {
  for (const [identifier, definition] of next.definitions) {
    const existing = original.definitions.get(identifier);
    if (
      !existing ||
      stringField(existing, "url") !== stringField(definition, "url") ||
      stringField(existing, "title") !== stringField(definition, "title")
    ) {
      return false;
    }
  }
  return true;
}

function touchedLock(
  edits: readonly TextEdit[],
  locked: readonly MdNode[],
): MdNode | null {
  for (const node of locked) {
    const start = startOf(node);
    const end = endOf(node);
    for (const edit of edits) {
      const touches =
        edit.end > edit.start
          ? edit.start < end && edit.end > start
          : start < edit.start && edit.start < end;
      if (touches) return node;
    }
  }
  return null;
}

function lockedLabel(node: MdNode): string {
  switch (node.type) {
    case "html":
      return "raw HTML";
    case "math":
    case "inlineMath":
      return "math";
    default:
      return "MDX or template syntax";
  }
}

export interface BodySpliceOptions {
  mdx: boolean;
  hasFrontmatter: boolean;
}

export function spliceBody(
  originalBody: string,
  nextBody: string,
  eol: Eol,
  options: BodySpliceOptions,
): TextEdit[] {
  const orig = new MarkdownSource(originalBody);
  const next = new MarkdownSource(
    (nextBody.startsWith(BOM) ? nextBody.slice(BOM.length) : nextBody).replace(
      /\r\n?/g,
      "\n",
    ),
  );
  if (
    orig.key(orig.root) === next.key(next.root) &&
    definitionsCovered(orig, next)
  ) {
    return [];
  }
  const locked = lockedNodes(orig.root, orig.text, options.mdx);
  let lockedFailure: SpliceFailure | null = null;
  for (const granularity of GRANULARITIES) {
    const splicer = new BodySplicer(
      orig,
      next,
      eol,
      granularity,
      options.hasFrontmatter,
    );
    let text: string;
    try {
      splicer.run();
      text = applyEdits(orig.text, splicer.edits);
    } catch (error) {
      if (error instanceof SpliceFailure) continue;
      throw error;
    }
    const touched = touchedLock(splicer.edits, locked);
    if (touched) {
      lockedFailure ??= new SpliceFailure(
        "locked-syntax-changed",
        `The change alters ${lockedLabel(touched)}, which is kept exactly as written.`,
        startOf(touched),
      );
      continue;
    }
    const result = new MarkdownSource(text);
    if (result.key(result.root) === next.key(next.root)) return splicer.edits;
  }
  throw (
    lockedFailure ??
    new SpliceFailure(
      "unverifiable",
      "The edited file did not read back as the edited document, so nothing was written.",
    )
  );
}
