import {
  Document,
  isCollection,
  isMap,
  isScalar,
  isSeq,
  type Pair,
  parseDocument,
  Scalar,
} from "yaml";

import {
  applyEdits,
  type Eol,
  eolLengthAt,
  eolLengthBefore,
  type FrontmatterSpan,
  lineEndAt,
  lineStartAt,
  maybe,
  SpliceFailure,
  type TextEdit,
  withOffsetBase,
} from "./parse.js";

/** A value Content can write to one frontmatter key. */
export type FrontmatterValue =
  | string
  | number
  | boolean
  | null
  | readonly FrontmatterValue[]
  | { readonly [key: string]: FrontmatterValue };

/** Top-level frontmatter keys to set or remove. Keys not named keep their bytes. */
export interface FrontmatterChange {
  /** Keys to set. A key whose value is unchanged is left alone; a new key is added after the last one. */
  set?: Readonly<Record<string, FrontmatterValue>>;
  /** Keys to remove, with their own lines. Comments above them stay. */
  remove?: readonly string[];
}

type YamlPair = Pair<unknown, unknown>;

interface RangedNode {
  range: [number, number, number];
}

const WIDE = 1_000_000;

function hasRange(node: unknown): node is RangedNode {
  return (
    typeof node === "object" &&
    node !== null &&
    "range" in node &&
    Array.isArray(node.range)
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => deepEqual(item, b[index]))
    );
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = Object.keys(a);
    return (
      keys.length === Object.keys(b).length &&
      keys.every((key) => Object.hasOwn(b, key) && deepEqual(a[key], b[key]))
    );
  }
  return false;
}

function quoteStyle(node: unknown): Scalar.Type | undefined {
  if (!isScalar(node)) return undefined;
  const type = node.type;
  return type === Scalar.PLAIN ||
    type === Scalar.QUOTE_DOUBLE ||
    type === Scalar.QUOTE_SINGLE
    ? type
    : undefined;
}

function render(document: Document, padding = false): string {
  return document
    .toString({ lineWidth: WIDE, flowCollectionPadding: padding })
    .replace(/\n$/, "");
}

function styleItems(
  document: Document,
  itemStyle: Scalar.Type | undefined,
): void {
  if (!itemStyle || !isSeq(document.contents)) return;
  for (const item of document.contents.items) {
    if (isScalar(item) && typeof item.value === "string") item.type = itemStyle;
  }
}

function scalarText(value: FrontmatterValue, style?: Scalar.Type): string {
  const document = new Document(value);
  if (typeof value === "string" && isScalar(document.contents)) {
    if (value.includes("\n")) document.contents.type = Scalar.QUOTE_DOUBLE;
    else if (style) document.contents.type = style;
  }
  return render(document);
}

function flowText(
  value: FrontmatterValue,
  padding: boolean,
  itemStyle?: Scalar.Type,
): string {
  const document = new Document(value);
  if (isCollection(document.contents)) document.contents.flow = true;
  styleItems(document, itemStyle);
  return render(document, padding);
}

function blockLines(
  value: FrontmatterValue,
  itemStyle?: Scalar.Type,
): string[] {
  const document = new Document(value);
  styleItems(document, itemStyle);
  return render(document).split("\n");
}

function isCollectionValue(value: FrontmatterValue): boolean {
  return typeof value === "object" && value !== null;
}

function inlineText(value: FrontmatterValue): string {
  return isCollectionValue(value) ? flowText(value, false) : scalarText(value);
}

function isEmptyCollection(value: FrontmatterValue): boolean {
  if (Array.isArray(value)) return value.length === 0;
  return isPlainObject(value) && Object.keys(value).length === 0;
}

function trimEndIndex(text: string, end: number, floor: number): number {
  let index = end;
  while (index > floor && /\s/.test(text.charAt(index - 1))) index--;
  return index;
}

function unreadable(message: string, offset: number): SpliceFailure {
  return new SpliceFailure("frontmatter-unreadable", message, offset);
}

interface KeyLayout {
  keyStart: number;
  colonEnd: number;
}

function keyLayout(content: string, pair: YamlPair): KeyLayout {
  if (!isScalar(pair.key) || !hasRange(pair.key)) {
    throw unreadable("A frontmatter key is not a plain key.", 0);
  }
  const [keyStart, keyEnd] = pair.key.range;
  let colon = keyEnd;
  while (content[colon] === " " || content[colon] === "\t") colon++;
  if (content[colon] !== ":") {
    throw unreadable("A frontmatter key is not followed by a colon.", keyStart);
  }
  return { keyStart, colonEnd: colon + 1 };
}

function valueEdit(
  content: string,
  pair: YamlPair,
  value: FrontmatterValue,
): TextEdit {
  const { colonEnd } = keyLayout(content, pair);
  const node = pair.value;
  if (!hasRange(node) || node.range[0] === node.range[1]) {
    return { start: colonEnd, end: colonEnd, text: " " + inlineText(value) };
  }
  const start = node.range[0];
  const end = trimEndIndex(content, node.range[1], start);
  const sameKind =
    (isSeq(node) && Array.isArray(value)) ||
    (isMap(node) && isPlainObject(value));
  if (isScalar(node) && !isCollectionValue(value)) {
    const style = quoteStyle(node);
    if (
      node.type !== Scalar.BLOCK_LITERAL &&
      node.type !== Scalar.BLOCK_FOLDED
    ) {
      return { start, end, text: scalarText(value, style) };
    }
  } else if (sameKind && !isEmptyCollection(value) && isCollection(node)) {
    const firstItem: unknown = node.items[0];
    const itemStyle = quoteStyle(isSeq(node) ? firstItem : undefined);
    if (node.flow) {
      const padding = /^[[{][ \t]/.test(content.slice(start, end));
      return { start, end, text: flowText(value, padding, itemStyle) };
    }
    const indent = " ".repeat(start - lineStartAt(content, start));
    const eol = content.includes("\r\n") ? "\r\n" : "\n";
    return {
      start,
      end,
      text: blockLines(value, itemStyle).join(eol + indent),
    };
  }
  return { start: colonEnd, end, text: " " + inlineText(value) };
}

function removalEdit(content: string, pair: YamlPair): TextEdit {
  const { keyStart, colonEnd } = keyLayout(content, pair);
  const start = lineStartAt(content, keyStart);
  const valueEnd = hasRange(pair.value)
    ? trimEndIndex(content, pair.value.range[1], colonEnd)
    : colonEnd;
  const end = lineEndAt(content, Math.max(colonEnd, valueEnd));
  if (end < content.length) {
    return { start, end: end + eolLengthAt(content, end), text: "" };
  }
  if (start > 0) {
    return { start: start - eolLengthBefore(content, start), end, text: "" };
  }
  return { start: 0, end: content.length, text: "" };
}

function keyText(key: string): string {
  return scalarText(key);
}

interface AddedStyle {
  blockIndent: string | null;
  padding: boolean;
}

function addedStyle(content: string, pairs: readonly YamlPair[]): AddedStyle {
  for (const pair of pairs) {
    const node = pair.value;
    if (!isSeq(node) || !hasRange(node) || node.items.length === 0) continue;
    if (node.flow) {
      return {
        blockIndent: null,
        padding: /^\[[ \t]/.test(content.slice(node.range[0], node.range[1])),
      };
    }
    return {
      blockIndent: " ".repeat(
        node.range[0] - lineStartAt(content, node.range[0]),
      ),
      padding: false,
    };
  }
  return { blockIndent: null, padding: false };
}

function entryLines(
  key: string,
  value: FrontmatterValue,
  style: AddedStyle,
  eol: Eol,
): string {
  if (Array.isArray(value) && value.length > 0 && style.blockIndent !== null) {
    const indent = style.blockIndent;
    return [
      `${keyText(key)}:`,
      ...blockLines(value).map((line) => indent + line),
    ].join(eol);
  }
  const text = isCollectionValue(value)
    ? flowText(value, style.padding)
    : scalarText(value);
  return `${keyText(key)}: ${text}`;
}

function readMapping(content: string): {
  pairs: YamlPair[];
  current: Record<string, unknown>;
} {
  const document = parseDocument(content, { uniqueKeys: true });
  const error = maybe(document.errors[0]);
  if (error) {
    throw unreadable(
      `The frontmatter is not valid YAML: ${error.message}`,
      error.pos[0],
    );
  }
  const contents: unknown = document.contents;
  if (contents === null) return { pairs: [], current: {} };
  if (!isMap(contents)) {
    throw unreadable("The frontmatter is not a set of keys.", 0);
  }
  const current: unknown = document.toJS();
  return {
    pairs: contents.items as YamlPair[],
    current: isPlainObject(current) ? current : {},
  };
}

function findPair(
  pairs: readonly YamlPair[],
  key: string,
): YamlPair | undefined {
  return pairs.find(
    (pair) => isScalar(pair.key) && String(pair.key.value) === key,
  );
}

export function frontmatterEdits(
  rest: string,
  span: FrontmatterSpan | null,
  change: FrontmatterChange,
  eol: Eol,
): TextEdit[] {
  const sets = Object.entries(change.set ?? {});
  const removals = (change.remove ?? []).filter(
    (key) => !Object.hasOwn(change.set ?? {}, key),
  );
  if (span === null) {
    if (sets.length === 0) return [];
    const style: AddedStyle = { blockIndent: null, padding: false };
    const lines = sets.map(([key, value]) =>
      entryLines(key, value, style, eol),
    );
    const gap = rest.length > 0 && !/^(?:\r\n|\r|\n)/.test(rest) ? eol : "";
    return [
      {
        start: 0,
        end: 0,
        text: ["---", ...lines, "---", ""].join(eol) + gap,
      },
    ];
  }

  const content = span.content;
  const hasContentLine = span.hasContentLine;
  return withOffsetBase(span.contentStart, () =>
    contentEdits(content, hasContentLine, sets, removals, eol),
  ).map((edit) => ({
    start: edit.start + span.contentStart,
    end: edit.end + span.contentStart,
    text: edit.text,
  }));
}

function contentEdits(
  content: string,
  hasContentLine: boolean,
  sets: ReadonlyArray<[string, FrontmatterValue]>,
  removals: readonly string[],
  eol: Eol,
): TextEdit[] {
  const { pairs, current } = readMapping(content);
  const edits: TextEdit[] = [];
  const added: Array<[string, FrontmatterValue]> = [];
  for (const [key, value] of sets) {
    if (Object.hasOwn(current, key) && deepEqual(current[key], value)) continue;
    const pair = findPair(pairs, key);
    if (pair) edits.push(valueEdit(content, pair, value));
    else added.push([key, value]);
  }
  for (const key of removals) {
    const pair = findPair(pairs, key);
    if (pair) edits.push(removalEdit(content, pair));
  }
  if (added.length > 0) {
    const style = addedStyle(content, pairs);
    const firstPair = maybe(pairs[0]);
    const firstKey = firstPair ? keyLayout(content, firstPair).keyStart : 0;
    const indent = " ".repeat(firstKey - lineStartAt(content, firstKey));
    const lines = added
      .map(([key, value]) => indent + entryLines(key, value, style, eol))
      .join(eol);
    if (content.trim() === "") {
      edits.push({
        start: 0,
        end: content.length,
        text: hasContentLine ? lines : lines + eol,
      });
    } else {
      edits.push({
        start: content.length,
        end: content.length,
        text: eol + lines,
      });
    }
  }
  if (edits.length === 0) return [];

  const updated = applyEdits(content, edits);
  const expected: Record<string, unknown> = { ...current };
  for (const [key, value] of sets) expected[key] = value;
  for (const key of removals) delete expected[key];
  let check: { current: Record<string, unknown> };
  try {
    check = readMapping(updated);
  } catch {
    throw new SpliceFailure(
      "unverifiable",
      "The edited frontmatter did not read back as valid YAML, so nothing was written.",
      0,
    );
  }
  if (!deepEqual(check.current, expected)) {
    throw new SpliceFailure(
      "unverifiable",
      "The edited frontmatter did not read back with the requested values, so nothing was written.",
      0,
    );
  }
  return edits;
}
