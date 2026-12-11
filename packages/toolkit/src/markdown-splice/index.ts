import { spliceBody } from "./body.js";
import {
  type FrontmatterChange,
  frontmatterEdits,
  type FrontmatterValue,
} from "./frontmatter.js";
import {
  applyEdits,
  detectEol,
  lineNumberAt,
  shiftEdits,
  sortEdits,
  SpliceFailure,
  type SpliceRefusalReason,
  splitMarkdownParts,
  type TextEdit,
  withOffsetBase,
} from "./parse.js";

export type { FrontmatterChange, FrontmatterValue };

/** Why a file can't be written. The file should stay view-only, with the message shown. */
export type MarkdownSpliceRefusalReason = SpliceRefusalReason;

/** The new state of a Markdown file. Leave a part out to keep it exactly as it is. */
export interface MarkdownFileChange {
  /** The whole document body as Markdown, without frontmatter, in any formatting. */
  body?: string;
  /** Frontmatter keys to set or remove. */
  frontmatter?: FrontmatterChange;
}

/** How to read the file. */
export interface MarkdownSpliceOptions {
  /** Read the file as MDX: `import`/`export` lines and blocks with `{}` expressions or JSX are kept byte for byte and never edited. */
  mdx?: boolean;
}

/** One replaced range of the original file. */
export interface MarkdownSpliceEdit {
  /** Offset in the original file where the replaced range starts. */
  start: number;
  /** Offset in the original file where the replaced range ends; equal to `start` for an insertion. */
  end: number;
  /** The text written in place of the range. */
  text: string;
  /** First line of the original file the edit touches, counting from 1. */
  startLine: number;
  /** Last line of the original file the edit touches, counting from 1. */
  endLine: number;
}

/** The new file text, or why the file can't be written. */
export type MarkdownSpliceResult =
  | {
      ok: true;
      /** The new file. Equal to the original when nothing changed. */
      text: string;
      changed: boolean;
      /** The ranges of the original file that changed, in file order. */
      edits: MarkdownSpliceEdit[];
    }
  | {
      ok: false;
      reason: MarkdownSpliceRefusalReason;
      message: string;
      /** The line of the original file the refusal is about, counting from 1, when there is one. */
      line?: number;
    };

/** A Markdown file split into its frontmatter and body, the way the writer reads it. */
export interface MarkdownFileParts {
  /** The YAML between the `---` fences, or null when the file has none. */
  frontmatter: string | null;
  /** Everything after the frontmatter, without a leading byte order mark. */
  body: string;
}

/** Splits a Markdown file into frontmatter and body, the way {@link spliceMarkdownFile} reads it. */
export function splitMarkdownFile(text: string): MarkdownFileParts {
  const parts = splitMarkdownParts(text);
  return {
    frontmatter: parts.frontmatter ? parts.frontmatter.content : null,
    body: parts.body,
  };
}

/**
 * Writes a change to a Markdown file so the file only changes where the document did.
 *
 * Blocks that mean the same thing keep their original bytes, whatever formatting the new body uses. A changed block is
 * rewritten at the smallest part that differs, down to single words of a paragraph, keeping the file's line endings,
 * indentation and wrapping. Frontmatter keys are edited in place, keeping comments, quoting and key order. Raw HTML, math,
 * template shortcodes and MDX syntax are kept exactly; a change to them is refused. Every result is read back and
 * compared with the requested document before it is returned, and a change the writer can't make that way is refused
 * rather than written loosely.
 */
export function spliceMarkdownFile(
  original: string,
  change: MarkdownFileChange,
  options: MarkdownSpliceOptions = {},
): MarkdownSpliceResult {
  const parts = splitMarkdownParts(original);
  const base = parts.bom.length;
  const eol = detectEol(original);
  try {
    const edits: TextEdit[] = [];
    const frontmatter = change.frontmatter;
    if (frontmatter) {
      const rest = original.slice(base);
      edits.push(
        ...shiftEdits(
          withOffsetBase(base, () =>
            frontmatterEdits(rest, parts.frontmatter, frontmatter, eol),
          ),
          base,
        ),
      );
    }
    const body = change.body;
    if (body !== undefined) {
      const bodyBase = base + parts.bodyStart;
      edits.push(
        ...shiftEdits(
          withOffsetBase(bodyBase, () =>
            spliceBody(parts.body, body, eol, {
              mdx: options.mdx === true,
              hasFrontmatter: parts.frontmatter !== null,
            }),
          ),
          bodyBase,
        ),
      );
    }
    const text = applyEdits(original, edits);
    return {
      ok: true,
      text,
      changed: text !== original,
      edits: sortEdits(edits).map((edit) => ({
        ...edit,
        startLine: lineNumberAt(original, edit.start),
        endLine: lineNumberAt(original, Math.max(edit.start, edit.end - 1)),
      })),
    };
  } catch (error) {
    if (!(error instanceof SpliceFailure)) throw error;
    return {
      ok: false,
      reason: error.reason,
      message: error.message,
      ...(error.offset === undefined
        ? {}
        : { line: lineNumberAt(original, error.offset) }),
    };
  }
}
