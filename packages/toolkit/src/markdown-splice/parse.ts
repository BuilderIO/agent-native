import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import { unified } from "unified";

export interface MdPoint {
  line: number;
  column: number;
  offset?: number;
}

export interface MdNode {
  type: string;
  children?: MdNode[];
  value?: string;
  position?: { start: MdPoint; end: MdPoint };
  [key: string]: unknown;
}

export type Eol = "\n" | "\r\n" | "\r";

export type SpliceRefusalReason =
  | "frontmatter-unreadable"
  | "locked-syntax-changed"
  | "unverifiable";

export class SpliceFailure extends Error {
  constructor(
    readonly reason: SpliceRefusalReason,
    message: string,
    readonly offset?: number,
  ) {
    super(message);
    this.name = "SpliceFailure";
  }
}

export interface TextEdit {
  start: number;
  end: number;
  text: string;
}

export function must<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new SpliceFailure(
      "unverifiable",
      "The document could not be read consistently.",
    );
  }
  return value;
}

export function maybe<T>(value: T | undefined): T | undefined {
  return value;
}

export function firstOf<T>(items: readonly T[]): T | undefined {
  return maybe(items[0]);
}

export function lastOf<T>(items: readonly T[]): T | undefined {
  return maybe(items[items.length - 1]);
}

export function orZero(value: number | undefined): number {
  return value ?? 0;
}

const processor = unified().use(remarkParse).use(remarkGfm).use(remarkMath);

export function parseMarkdown(text: string): MdNode {
  return processor.parse(text) as unknown as MdNode;
}

export function startOf(node: MdNode): number {
  const offset = node.position?.start.offset;
  if (offset === undefined) {
    throw new SpliceFailure(
      "unverifiable",
      `A ${node.type} node has no source position.`,
    );
  }
  return offset;
}

export function endOf(node: MdNode): number {
  const offset = node.position?.end.offset;
  if (offset === undefined) {
    throw new SpliceFailure(
      "unverifiable",
      `A ${node.type} node has no source position.`,
    );
  }
  return offset;
}

function isEolChar(code: number): boolean {
  return code === 10 || code === 13;
}

export function lineStartAt(text: string, offset: number): number {
  for (let index = offset; index > 0; index--) {
    if (isEolChar(text.charCodeAt(index - 1))) return index;
  }
  return 0;
}

export function lineEndAt(text: string, offset: number): number {
  for (let index = offset; index < text.length; index++) {
    if (isEolChar(text.charCodeAt(index))) return index;
  }
  return text.length;
}

export function eolLengthAt(text: string, offset: number): number {
  if (text.startsWith("\r\n", offset)) return 2;
  return offset < text.length && isEolChar(text.charCodeAt(offset)) ? 1 : 0;
}

export function eolLengthBefore(text: string, offset: number): number {
  if (offset >= 2 && text.slice(offset - 2, offset) === "\r\n") return 2;
  return offset >= 1 && isEolChar(text.charCodeAt(offset - 1)) ? 1 : 0;
}

export function lineNumberAt(text: string, offset: number): number {
  let line = 1;
  const end = Math.min(offset, text.length);
  for (let index = 0; index < end; index++) {
    const code = text.charCodeAt(index);
    if (code === 10) line++;
    else if (code === 13 && text.charCodeAt(index + 1) !== 10) line++;
  }
  return line;
}

export function detectEol(text: string): Eol {
  const crlf = text.split("\r\n").length - 1;
  const lf = text.split("\n").length - 1 - crlf;
  const cr = text.split("\r").length - 1 - crlf;
  if (crlf > 0 && crlf >= lf && crlf >= cr) return "\r\n";
  if (cr > lf) return "\r";
  return "\n";
}

export function applyEdits(text: string, edits: readonly TextEdit[]): string {
  let out = "";
  let cursor = 0;
  for (const edit of sortEdits(edits)) {
    if (edit.start < cursor || edit.end < edit.start) {
      throw new SpliceFailure("unverifiable", "Two edits overlap.");
    }
    out += text.slice(cursor, edit.start) + edit.text;
    cursor = edit.end;
  }
  return out + text.slice(cursor);
}

export function sortEdits<T extends TextEdit>(edits: readonly T[]): T[] {
  return edits
    .map((edit, index) => ({ edit, index }))
    .sort(
      (a, b) =>
        a.edit.start - b.edit.start ||
        a.edit.end - b.edit.end ||
        a.index - b.index,
    )
    .map(({ edit }) => edit);
}

export function shiftEdits(edits: readonly TextEdit[], by: number): TextEdit[] {
  return edits.map((edit) => ({
    start: edit.start + by,
    end: edit.end + by,
    text: edit.text,
  }));
}

export function withOffsetBase<T>(base: number, run: () => T): T {
  try {
    return run();
  } catch (error) {
    if (error instanceof SpliceFailure && error.offset !== undefined) {
      throw new SpliceFailure(error.reason, error.message, error.offset + base);
    }
    throw error;
  }
}

export const BOM = String.fromCharCode(0xfeff);

const FRONTMATTER_RE =
  /^---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/;
const FRONTMATTER_OPEN_RE = /^---[ \t]*\r?\n/;

export interface FrontmatterSpan {
  contentStart: number;
  contentEnd: number;
  content: string;
  hasContentLine: boolean;
}

export interface MarkdownParts {
  bom: string;
  frontmatter: FrontmatterSpan | null;
  bodyStart: number;
  body: string;
}

export function splitMarkdownParts(text: string): MarkdownParts {
  const bom = text.startsWith(BOM) ? BOM : "";
  const rest = text.slice(bom.length);
  const match = FRONTMATTER_RE.exec(rest);
  const open = FRONTMATTER_OPEN_RE.exec(rest);
  if (!match || !open) {
    return { bom, frontmatter: null, bodyStart: 0, body: rest };
  }
  const content = maybe(match[1]);
  const contentStart = open[0].length;
  const end = match[0].length;
  return {
    bom,
    frontmatter: {
      contentStart,
      contentEnd: contentStart + (content?.length ?? 0),
      content: content ?? "",
      hasContentLine: content !== undefined,
    },
    bodyStart: end,
    body: rest.slice(end),
  };
}
