import { suggestionNodeRole } from "../app/components/editor/suggestions/model";
import {
  canonicalizeNfm,
  docToNfm,
  longestRun,
  nfmContextualSpellings,
  nfmToDoc,
  pushAll,
  serializeInlineTextNodeWithOffsets,
  type PMNode,
} from "./nfm";

type TextRun = {
  text: string;
  marks: string;
  markValues: PMNode["marks"];
  serialized: string;
  textOffsets: number[];
  /** L7 bridge: offsets past a reopened delimiter, each a text boundary. */
  reopened?: Map<number, number>;
  from: number;
  to: number;
  sourceFrom: number;
  sourceTo: number;
  nonTextBefore: boolean;
  verbatim?: boolean;
  emptyCell?: boolean;
  /** The writer puts a `\` before this run, which belongs to the syntax gap. */
  escapedBlockMarker?: boolean;
  /** Its placeholder starts with a digit, as the run's bytes do. */
  digitLead?: boolean;
  frame: number;
};
type TextRange = { from: number; to: number };
type FramedRange = TextRange & { frame: number };

export class SuggestionFormattingMappingError extends Error {
  constructor() {
    super("Suggestion formatting cannot be mapped faithfully to its source");
    this.name = "SuggestionFormattingMappingError";
  }
}

function hasMarks(node: PMNode): boolean {
  return Boolean(node.marks?.length) || Boolean(node.content?.some(hasMarks));
}

export function suggestionMarkedSourceRanges(
  source: string,
): TextRange[] | null {
  const mapped = formattingRuns(source);
  if (!mapped && hasMarks(nfmToDoc(source)))
    throw new SuggestionFormattingMappingError();
  return mapped
    ? mapped.runs
        .filter((run) => run.marks !== "[]")
        .map((run) => ({ from: run.sourceFrom, to: run.sourceTo }))
    : null;
}

function withoutMarks(node: PMNode): PMNode {
  const { marks: _marks, ...rest } = node;
  return {
    ...rest,
    ...(node.content ? { content: node.content.map(withoutMarks) } : {}),
  };
}

function longestBacktickRun(text: string): number {
  return longestRun(text, /`+/g);
}

type FormattingRuns = {
  runs: TextRun[];
  nonTextAfter: boolean;
  restored: string;
  spans: Array<Record<SourceSide, SourceSpan>>;
  emptyCells: Array<{ sourceOffset: number; textOffset: number }>;
};

// Every suggestion on a Page maps its range through the same Page source, so
// recent results are kept rather than reparsing the Page per suggestion.
const recentFormattingRuns = new Map<string, FormattingRuns | null>();

function formattingRuns(
  source: string,
  anchorEmptyCells = false,
): FormattingRuns | null {
  const key = `${anchorEmptyCells ? 1 : 0}${source}`;
  if (recentFormattingRuns.has(key))
    return recentFormattingRuns.get(key) as FormattingRuns | null;
  const mapped = computeFormattingRuns(source, anchorEmptyCells);
  if (recentFormattingRuns.size >= 8)
    recentFormattingRuns.delete(recentFormattingRuns.keys().next().value!);
  recentFormattingRuns.set(key, mapped);
  return mapped;
}

function computeFormattingRuns(
  source: string,
  anchorEmptyCells: boolean,
): FormattingRuns | null {
  const doc = nfmToDoc(source);
  const spellings = nfmContextualSpellings(doc);
  let markerPrefix = "suggestiontextboundary";
  while (source.includes(markerPrefix)) markerPrefix += "z";
  const runs: TextRun[] = [];
  let offset = 0;
  let unmappable = false;
  // Block syntax between two runs maps to their shared text boundary; an image,
  // rule, or empty block there is a document position of its own and does not.
  let nonTextPending = false;
  let frame = 0;
  // `position` is the node's index among its siblings: NFM protects leading
  // whitespace only in a block's first inline node.
  const withMarkers = (node: PMNode, position = 0): PMNode => {
    if (node.type === "codeBlock") {
      const text = (node.content ?? [])
        .map((child) => child.text ?? "")
        .join("");
      if (!text) {
        nonTextPending = true;
        return node;
      }
      const index = runs.length;
      runs.push({
        text,
        marks: "[]",
        markValues: [],
        serialized: "",
        textOffsets: [],
        from: offset,
        to: offset + text.length,
        sourceFrom: -1,
        sourceTo: -1,
        nonTextBefore: nonTextPending,
        verbatim: true,
        frame,
      });
      nonTextPending = false;
      offset += text.length;
      const fence = "`".repeat(longestBacktickRun(text));
      return {
        ...node,
        content: [{ type: "text", text: `${markerPrefix}${index}${fence}x` }],
      };
    }
    const [paragraph] = node.content ?? [];
    if (
      anchorEmptyCells &&
      (node.type === "tableCell" || node.type === "tableHeader") &&
      node.content?.length === 1 &&
      paragraph?.type === "paragraph" &&
      !paragraph.content?.length
    ) {
      // An empty cell has no text, so a zero-length run gives typing into it
      // a position on both sides.
      const index = runs.length;
      frame += 1;
      runs.push({
        text: "",
        marks: "[]",
        markValues: [],
        serialized: "",
        textOffsets: [0],
        from: offset,
        to: offset,
        sourceFrom: -1,
        sourceTo: -1,
        nonTextBefore: nonTextPending,
        emptyCell: true,
        frame,
      });
      frame += 1;
      nonTextPending = true;
      const marker = { type: "text", text: `${markerPrefix}${index}x` };
      return { ...node, content: [{ ...paragraph, content: [marker] }] };
    }
    if (node.type === "text" && node.text) {
      const index = runs.length;
      const serialized = serializeInlineTextNodeWithOffsets(
        node,
        spellings.escapedUnderscores.has(node),
        spellings.escapedTrailingBang.has(node),
        position === 0,
      );
      if (!serialized) {
        nonTextPending = true;
        return node;
      }
      // Inline math before a digit is written in another form, so the
      // placeholder after it must start with a digit too.
      const digitLead = /^\d/.test(serialized.source);
      const marker = `${digitLead ? "0" : ""}${markerPrefix}${index}x`;
      runs.push({
        text: node.text,
        marks: JSON.stringify(node.marks ?? []),
        markValues: node.marks ?? [],
        serialized: serialized.source,
        textOffsets: serialized.textOffsets,
        from: offset,
        to: offset + node.text.length,
        sourceFrom: -1,
        sourceTo: -1,
        nonTextBefore: nonTextPending,
        escapedBlockMarker: spellings.escapedBlockMarker.has(node),
        digitLead,
        frame,
      });
      nonTextPending = false;
      offset += node.text.length;
      return { type: "text", text: marker };
    }
    if (
      node.type !== "text" &&
      node.type !== "hardBreak" &&
      !node.content?.length
    )
      nonTextPending = true;
    const isFrame = suggestionNodeRole(node.type) === "frame";
    if (isFrame) frame += 1;
    const content = node.content?.map(withMarkers);
    if (isFrame) frame += 1;
    return { ...node, ...(content ? { content } : {}) };
  };
  const withPlaceholders = docToNfm({
    type: "doc",
    content: doc.content.map(withMarkers),
  });
  let delta = 0;
  const markers: string[] = [];
  const restored = withPlaceholders.replace(
    new RegExp(`(0?)${markerPrefix}(\\d+)\`*x`, "g"),
    (token, lead: string, rawIndex: string, position: number) => {
      const index = Number(rawIndex);
      const run = runs[index]!;
      markers[index] = token;
      if (Boolean(lead) !== Boolean(run.digitLead)) unmappable = true;
      if (run.verbatim && !resolveVerbatimRun(run, withPlaceholders, position))
        unmappable = true;
      const escape = run.escapedBlockMarker ? "\\" : "";
      run.sourceFrom = position + delta + escape.length;
      run.sourceTo = run.sourceFrom + run.serialized.length;
      delta += escape.length + run.serialized.length - token.length;
      return escape + run.serialized;
    },
  );
  if (unmappable || runs.some((run) => run.sourceFrom < 0)) return null;
  const canonicalSpans = runs.map(({ sourceFrom, sourceTo, textOffsets }) => ({
    from: sourceFrom,
    to: sourceTo,
    textOffsets,
  }));
  if (
    restored !== source &&
    !mapStoredSourceRuns(source, restored, runs, markers, withPlaceholders)
  )
    return null;
  return {
    runs: runs.filter((run) => !run.emptyCell),
    nonTextAfter: nonTextPending,
    emptyCells: runs
      .filter((run) => run.emptyCell)
      .map((run) => ({ sourceOffset: run.sourceFrom, textOffset: run.from })),
    restored,
    spans: runs.map((run, index) => ({
      canonical: canonicalSpans[index]!,
      stored: {
        from: run.sourceFrom,
        to: run.sourceTo,
        textOffsets: run.textOffsets,
        reopened: run.reopened, // L7 bridge
      },
    })),
  };
}

type SourceSpan = TextRange & {
  textOffsets: number[];
  reopened?: Map<number, number>; // L7 bridge
};
type SourceSide = "canonical" | "stored";

export type SuggestionSourceAlignment = {
  canonical: string;
  map(offset: number, from: SourceSide): number | null;
  // Whether the offset is the edge of text both forms hold, including an
  // empty cell, so it maps exactly rather than into the syntax between.
  atTextEdge(offset: number, from: SourceSide): boolean;
  withinText(range: TextRange, from: SourceSide): boolean;
};

let lastAlignment: {
  source: string;
  alignment: SuggestionSourceAlignment | null;
} | null = null;

// A draft session maps every keystroke against the same stored base.
export function suggestionSourceAlignment(
  source: string,
): SuggestionSourceAlignment | null {
  if (lastAlignment?.source !== source)
    lastAlignment = { source, alignment: sourceAlignment(source) };
  return lastAlignment.alignment;
}

// Pairs each text run's canonical and stored bytes. An offset maps inside a
// run, at a run or gap edge, or inside a gap's leading or trailing bytes that
// both sides share, such as the end of a callout's last line when only the
// blank lines after the callout differ. An offset touching the bytes that
// differ, such as the middle of a blank-line run canonicalization collapses,
// would be a guess, so it has no image.
function sourceAlignment(source: string): SuggestionSourceAlignment | null {
  const canonical = canonicalizeNfm(source);
  const inside = (offset: number, text: string) =>
    Number.isInteger(offset) && offset >= 0 && offset <= text.length;
  if (canonical === source)
    return {
      canonical,
      map: (offset) => (inside(offset, source) ? offset : null),
      atTextEdge: (offset) => inside(offset, source),
      withinText: ({ from, to }) =>
        inside(from, source) && inside(to, source) && from <= to,
    };
  // L7 bridge: canonical Markdown drops the editor's trailing empty paragraph,
  // which a stored page may still hold on its last line; that line has no
  // image.
  const lastLine = source.trimEnd().lastIndexOf("\n");
  const kept = source.slice(0, lastLine).replace(/\r$/, "");
  if (
    lastLine >= 0 &&
    canonicalizeNfm(source.slice(lastLine)) === "<empty-block/>" &&
    canonicalizeNfm(kept) === canonical
  ) {
    const alignment = sourceAlignment(kept);
    return (
      alignment && {
        canonical,
        map: (offset, from) =>
          from === "stored" && offset > kept.length
            ? null
            : alignment.map(offset, from),
        atTextEdge: (offset, from) =>
          !(from === "stored" && offset > kept.length) &&
          alignment.atTextEdge(offset, from),
        withinText: (range, from) =>
          !(from === "stored" && range.to > kept.length) &&
          alignment.withinText(range, from),
      }
    );
  }
  const mapped = formattingRuns(source, true) ?? formattingRuns(source, false);
  if (!mapped || mapped.restored !== canonical) return null;
  const texts = { canonical, stored: source };
  const { spans } = mapped;
  return {
    canonical,
    atTextEdge: (offset, from) =>
      spans.some(
        (span) => span[from].from === offset || span[from].to === offset,
      ),
    withinText: ({ from: start, to: end }, from) =>
      start <= end &&
      spans.some((span) => span[from].from <= start && end <= span[from].to),
    map(offset, from) {
      if (!inside(offset, texts[from])) return null;
      const to: SourceSide = from === "canonical" ? "stored" : "canonical";
      type Edge = Record<SourceSide, number>;
      const gap = (start: Edge, end: Edge) => {
        if (offset === start[from]) return start[to];
        if (offset === end[from]) return end[to];
        const own = texts[from].slice(start[from], end[from]);
        const other = texts[to].slice(start[to], end[to]);
        const shortest = Math.min(own.length, other.length);
        let prefix = 0;
        while (prefix < shortest && own[prefix] === other[prefix]) prefix++;
        let suffix = 0;
        while (
          suffix < shortest - prefix &&
          own[own.length - 1 - suffix] === other[other.length - 1 - suffix]
        )
          suffix++;
        const before = offset - start[from];
        const after = end[from] - offset;
        if (own === other || before < prefix) return start[to] + before;
        return after < suffix ? end[to] - after : null;
      };
      let previous: Edge = { canonical: 0, stored: 0 };
      for (const span of spans) {
        const own = span[from];
        const other = span[to];
        if (offset < own.from)
          return gap(previous, {
            canonical: span.canonical.from,
            stored: span.stored.from,
          });
        if (offset <= own.to) {
          if (offset === own.from) return other.from;
          if (offset === own.to) return other.to;
          const index = own.textOffsets.indexOf(offset - own.from);
          const boundary =
            index < 0 ? own.reopened?.get(offset - own.from) : index; // L7 bridge
          return boundary === undefined
            ? null
            : other.from + other.textOffsets[boundary]!;
        }
        previous = { canonical: span.canonical.to, stored: span.stored.to };
      }
      return gap(previous, {
        canonical: canonical.length,
        stored: source.length,
      });
    },
  };
}

function normalizedSourceGap(source: string, from: number, to: number): string {
  const startsLine = from === 0 || /[\r\n]/.test(source[from - 1]!);
  const prefix = startsLine ? "" : "x";
  return (prefix + source.slice(from, to))
    .replace(/\r\n?/g, "\n")
    .replace(/\n[ \t]*(?=\n)/g, "")
    .replace(
      /^(\t*)(?:[-*+] |(\d+)[.)] )/gm,
      (_marker, indent: string, number: string | undefined) =>
        `${indent}${number ? "1. " : "- "}`,
    )
    .slice(prefix.length);
}

const TABLE_TAG = /<\/?(?:table|tr|td|th)\b[^>]*>/;
const TABLE_TAG_AT = new RegExp(TABLE_TAG.source, "y");

const ASCII_PUNCTUATION = /^[!-/:-@[-`{-~]$/; // L7 bridge

// Canonical NFM writes a stored pipe table as an HTML table. Both reduce to
// "|" between cells and a newline between rows, with or without the stored
// rows' optional outer pipes; the final reparse proves the cells.
function tableBoundaries(
  gap: string,
  startsLine: boolean,
  endsLine: boolean,
): string {
  return `${startsLine ? "\n" : ""}${gap}${endsLine ? "\n" : ""}`
    .replace(/^[ \t|:-]*$/gm, (line) =>
      line.includes("|") && line.includes("-") ? "" : line,
    )
    .replace(/[ \t]*\|?[ \t]*\n[ \t]*\|?/g, "\n")
    .replace(/<tr\b[^>]*>\s*<t[dh]\b[^>]*>/g, "\n")
    .replace(/<t[dh]\b[^>]*>/g, "|")
    .replace(/<\/?(?:table|tr|td|th)\b[^>]*>/g, "\n")
    .replace(/\s*\|\s*/g, "|")
    .replace(/\s*\n\s*/g, "\n");
}

function mapStoredSourceRuns(
  source: string,
  canonical: string,
  runs: TextRun[],
  markers: string[],
  withPlaceholders: string,
): boolean {
  // Repeated partial matches must not turn a forward scan into quadratic work.
  let remainingWork = source.length * 16;
  const matches = (token: string, position: number) => {
    for (let index = 0; index < token.length; index += 1) {
      if (remainingWork-- <= 0) return false;
      if (source[position + index] !== token[index]) return false;
    }
    return true;
  };
  // L7 bridge: agents spell emphasis with underscores where the writer uses
  // stars; the final parse check proves the delimiters pair up the same way.
  const matchesDelimiters = (token: string, position: number) => {
    for (let index = 0; index < token.length; index += 1) {
      if (remainingWork-- <= 0) return false;
      const stored = source[position + index];
      if (stored !== token[index] && !(token[index] === "*" && stored === "_"))
        return false;
    }
    return true;
  };
  const gapMatches = (
    from: number,
    to: number,
    canonicalFrom: number,
    canonicalTo: number,
  ) => {
    let stored = normalizedSourceGap(source, from, to);
    let expected = normalizedSourceGap(canonical, canonicalFrom, canonicalTo);
    // Newlines before the first block or after the last carry no syntax.
    if (from === 0) {
      stored = stored.replace(/^\n+/, "");
      expected = expected.replace(/^\n+/, "");
    }
    if (to === source.length) {
      stored = stored.replace(/\n+$/, "");
      expected = expected.replace(/\n+$/, "");
    }
    if (stored === expected) return true;
    const lineEdges = (text: string, start: number, end: number) =>
      [
        start === 0 || /[\r\n]/.test(text[start - 1]!),
        end === text.length || /[\r\n]/.test(text[end]!),
      ] as const;
    return (
      TABLE_TAG.test(canonical.slice(canonicalFrom, canonicalTo)) &&
      tableBoundaries(stored, ...lineEdges(source, from, to)) ===
        tableBoundaries(
          expected,
          ...lineEdges(canonical, canonicalFrom, canonicalTo),
        )
    );
  };
  let cursor = 0;
  let canonicalCursor = 0;
  const pieces: string[] = [];
  // An empty cell has no text to find, so it goes right after the first
  // syntax that opens a cell where the gap before it matches: an HTML
  // table's cell tag, or a pipe outside the delimiter row. A row's closing
  // pipe also reads as a row break, so a pipe opens a cell only when another
  // pipe follows it on its line.
  const emptyCellStart = (canonicalTo: number) => {
    let start = cursor;
    while (start < source.length) {
      TABLE_TAG_AT.lastIndex = start;
      const tag = source[start] === "<" && TABLE_TAG_AT.exec(source);
      if (tag) {
        start += tag[0].length;
        if (
          /^<t[dh]\b/.test(tag[0]) &&
          gapMatches(cursor, start, canonicalCursor, canonicalTo)
        )
          return start;
        continue;
      }
      if (!/[\s|:-]/.test(source.charAt(start))) return -1;
      start += 1;
      if (source[start - 1] !== "|") continue;
      const lineFrom = source.lastIndexOf("\n", start - 1) + 1;
      const lineTo = source.indexOf("\n", start);
      const line = source.slice(lineFrom, lineTo < 0 ? source.length : lineTo);
      if (
        /^[\s|:]*-[\s|:-]*$/.test(line) ||
        !line.slice(start - lineFrom).includes("|")
      )
        continue;
      if (gapMatches(cursor, start, canonicalCursor, canonicalTo)) return start;
    }
    return -1;
  };
  for (let index = 0; index < runs.length; index += 1) {
    const run = runs[index]!;
    if (run.emptyCell) {
      const start = emptyCellStart(run.sourceFrom);
      if (start < 0) return false;
      canonicalCursor = run.sourceTo;
      pieces.push(source.slice(cursor, start), markers[index]!);
      cursor = start;
      run.sourceFrom = start;
      run.sourceTo = start;
      continue;
    }
    const prefix = run.serialized.slice(0, run.textOffsets[0]);
    const suffix = run.serialized.slice(run.textOffsets[run.text.length]);
    // L7 bridge: adjacent runs with the same formatting read as one, so the
    // stored source may close and reopen the run's delimiters between two
    // characters.
    const reopen = prefix && suffix ? suffix + prefix : "";
    const tokens = run.text
      .split("")
      .map((_character, characterIndex) =>
        run.serialized.slice(
          run.textOffsets[characterIndex],
          run.textOffsets[characterIndex + 1],
        ),
      );
    let found = false;
    for (let start = cursor; start < source.length; start += 1) {
      if (remainingWork < 0) return false;
      if (!matchesDelimiters(prefix, start)) continue; // L7 bridge
      let position = start + prefix.length;
      const textOffsets = [prefix.length];
      let reopened: Map<number, number> | undefined; // L7 bridge
      let valid = true;
      for (
        let characterIndex = 0;
        characterIndex < tokens.length;
        characterIndex += 1
      ) {
        const token = tokens[characterIndex]!;
        const character = run.text[characterIndex]!;
        // L7 bridge
        if (
          characterIndex > 0 &&
          reopen &&
          !matches(token, position) &&
          matchesDelimiters(reopen, position)
        ) {
          position += reopen.length;
          // The boundary before this character sits on both sides of the
          // reopened delimiters.
          (reopened ??= new Map()).set(position - start, characterIndex);
        }
        if (matches(token, position)) position += token.length;
        else if (
          ASCII_PUNCTUATION.test(character) &&
          // Emphasis must match as delimiters, not as escaped literal text.
          !"*_~".includes(character) &&
          token === `\\${character}` &&
          matches(character, position)
        )
          position += 1;
        // L7 bridge: a backslash before any punctuation reads as that
        // punctuation.
        else if (
          ASCII_PUNCTUATION.test(character) &&
          token === character &&
          matches(`\\${character}`, position)
        )
          position += 2;
        else if (character === "\n" && token.startsWith("\n")) {
          const indent = token.slice(1);
          if (matches(`\r\n${indent}`, position)) position += 2 + indent.length;
          else if (matches(`\r${indent}`, position))
            position += 1 + indent.length;
          else valid = false;
        } else if (
          character === "\n" &&
          token === "<br>" &&
          matches("<br/>", position)
        )
          position += 5;
        else valid = false;
        if (!valid) break;
        textOffsets.push(position - start);
      }
      if (!valid || !matchesDelimiters(suffix, position)) continue; // L7 bridge
      position += suffix.length;
      if (!gapMatches(cursor, start, canonicalCursor, run.sourceFrom))
        return false;
      canonicalCursor = run.sourceTo;
      pieces.push(source.slice(cursor, start), markers[index]!);
      cursor = position;
      run.sourceFrom = start;
      run.sourceTo = position;
      run.textOffsets = textOffsets;
      run.reopened = reopened; // L7 bridge
      found = true;
      break;
    }
    if (!found) return false;
  }
  if (!gapMatches(cursor, source.length, canonicalCursor, canonical.length))
    return false;
  pieces.push(source.slice(cursor));
  // Parsing is a second check: empty syntax must already be excluded by the gaps.
  return (
    JSON.stringify(nfmToDoc(pieces.join(""))) ===
    JSON.stringify(nfmToDoc(withPlaceholders))
  );
}

function resolveVerbatimRun(
  run: TextRun,
  withPlaceholders: string,
  position: number,
): boolean {
  const lineStart = withPlaceholders.lastIndexOf("\n", position - 1) + 1;
  const indent = withPlaceholders.slice(lineStart, position);
  if (!/^\t*$/.test(indent)) return false;
  const textOffsets: number[] = [];
  let cursor = 0;
  for (let index = 0; index < run.text.length; index += 1) {
    textOffsets.push(cursor);
    cursor += run.text[index] === "\n" ? 1 + indent.length : 1;
  }
  textOffsets.push(cursor);
  run.serialized = run.text.split("\n").join(`\n${indent}`);
  run.textOffsets = textOffsets;
  return true;
}

export type SuggestionFormattingSlicePart =
  | { type: "text"; text: string; marks: NonNullable<PMNode["marks"]> }
  | { type: "break"; text: string }
  | { type: "indent"; text: string }
  | { type: "block"; text: string };

const EMPTY_BLOCK = "<empty-block/>";
// The syntax that opens a line's block: a heading, list item, task, or quote.
const BLOCK_MARKER = /^(?:#{1,6} |(?:> )+|[-*+] (?:\[[ xX]\] )?|\d+[.)] )/;
const WHOLE_LINE_BLOCK =
  /^(?:(?:-{3,}|\*{3,}|_{3,})[ \t]*|`{3,}[^\r\n`]*|~{3,}[^\r\n]*)(?=\r\n|\r|\n|$)/;

// `blocks` admits block syntax and empty paragraphs. Without it a gap holds
// only line breaks and indentation, which is what places a zero-width
// boundary on one side of a gap or the other.
function structuralGapParts(
  source: string,
  from: number,
  to: number,
  blocks = true,
): SuggestionFormattingSlicePart[] | null {
  const parts: SuggestionFormattingSlicePart[] = [];
  let offset = from;
  while (offset < to) {
    const breakToken = source.startsWith("<br>", offset)
      ? "<br>"
      : source.startsWith("\r\n", offset)
        ? "\r\n"
        : source[offset] === "\r" || source[offset] === "\n"
          ? source[offset]!
          : null;
    if (breakToken) {
      parts.push({ type: "break", text: "↵" });
      offset += breakToken.length;
      continue;
    }
    const lineStart =
      Math.max(
        source.lastIndexOf("\n", offset - 1),
        source.lastIndexOf("\r", offset - 1),
      ) + 1;
    const atLineStart = /^\t*$/.test(source.slice(lineStart, offset));
    if (!atLineStart) return null;
    if (source[offset] === "\t") {
      const indentFrom = offset;
      while (offset < to && source[offset] === "\t") offset += 1;
      parts.push({
        type: "indent",
        text: "⇥".repeat(offset - indentFrom),
      });
      const heading = /^(?:#{1,6}) /.exec(source.slice(offset, to));
      if (heading) offset += heading[0].length;
      continue;
    }
    if (!blocks) return null;
    // An empty paragraph or a block's opening syntax has no text of its own,
    // so it is shown as written: a pilcrow for the paragraph, the marker
    // otherwise. A marker is only whole when the slice holds all of it.
    const lineEnd = offset + EMPTY_BLOCK.length;
    if (
      source.startsWith(EMPTY_BLOCK, offset) &&
      lineEnd <= to &&
      (lineEnd === source.length || /[\r\n]/.test(source[lineEnd]!))
    ) {
      parts.push({ type: "block", text: "¶" });
      offset = lineEnd;
      continue;
    }
    const line = WHOLE_LINE_BLOCK.exec(source.slice(offset));
    if (line && offset + line[0].length <= to) {
      parts.push({ type: "block", text: line[0] });
      offset += line[0].length;
      continue;
    }
    const marker = BLOCK_MARKER.exec(source.slice(offset, to));
    if (!marker) return null;
    parts.push({ type: "block", text: marker[0] });
    offset += marker[0].length;
  }
  return parts;
}

export function suggestionFormattingSourceSlice(
  source: string,
  from: number,
  to: number,
): SuggestionFormattingSlicePart[] | null {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < from ||
    to > source.length
  )
    return null;
  const mapped = formattingRuns(source);
  if (!mapped) return null;
  const parts: SuggestionFormattingSlicePart[] = [];
  let coveredTo = from;
  const appendStructuralGap = (gapFrom: number, gapTo: number) => {
    const gapParts = structuralGapParts(source, gapFrom, gapTo);
    if (!gapParts) return false;
    pushAll(parts, gapParts);
    return true;
  };
  for (const run of mapped.runs) {
    if (run.sourceTo <= from || run.sourceFrom >= to) continue;
    if (run.sourceFrom > coveredTo) {
      const gapTo = Math.min(to, run.sourceFrom);
      if (!appendStructuralGap(coveredTo, gapTo)) return null;
      coveredTo = gapTo;
    }
    const overlapFrom = Math.max(coveredTo, run.sourceFrom);
    const overlapTo = Math.min(to, run.sourceTo);
    const textIndex = (offset: number) => {
      if (offset === run.sourceFrom) return 0;
      if (offset === run.sourceTo) return run.text.length;
      for (let index = 0; index <= run.text.length; index += 1) {
        if (textBoundarySourceOffset(run, index) === offset) return index;
      }
      return run.reopened?.get(offset - run.sourceFrom) ?? null; // L7 bridge
    };
    const start = textIndex(overlapFrom);
    const end = textIndex(overlapTo);
    if (start === null || end === null || end < start) return null;
    if (end > start)
      parts.push({
        type: "text",
        text: run.text.slice(start, end),
        marks: run.markValues ?? [],
      });
    coveredTo = overlapTo;
  }
  if (coveredTo < to) {
    if (!appendStructuralGap(coveredTo, to)) return null;
    coveredTo = to;
  }
  return coveredTo === to ? parts : null;
}

function textBoundarySourceOffset(run: TextRun, index: number): number | null {
  const offset = run.textOffsets[index];
  return offset === undefined ? null : run.sourceFrom + offset;
}

function mergeRanges(ranges: FramedRange[]): FramedRange[] {
  const merged: FramedRange[] = [];
  let previous: FramedRange | undefined;
  for (const range of ranges.sort((left, right) => left.from - right.from)) {
    if (previous?.frame === range.frame && range.from <= previous.to)
      previous.to = Math.max(previous.to, range.to);
    else {
      previous = { ...range };
      merged.push(previous);
    }
  }
  return merged;
}

function sourceRange(runs: TextRun[], range: TextRange): TextRange {
  const first = runs.find(
    (run) => run.from <= range.from && run.to > range.from,
  );
  const last = runs.find((run) => run.from < range.to && run.to >= range.to);
  if (!first || !last) throw new SuggestionFormattingMappingError();
  const from =
    first.from === range.from
      ? first.sourceFrom
      : textBoundarySourceOffset(first, range.from - first.from);
  const to =
    last.to === range.to
      ? last.sourceTo
      : textBoundarySourceOffset(last, range.to - last.from);
  if (from === null || to === null)
    throw new SuggestionFormattingMappingError();
  return {
    from,
    to,
  };
}

export function suggestionFormattingChanges(
  before: string,
  after: string,
): Array<{ before: TextRange; after: TextRange }> | null {
  const beforeDoc = nfmToDoc(before);
  const afterDoc = nfmToDoc(after);
  if (docToNfm(beforeDoc) === docToNfm(afterDoc)) return null;
  if (
    docToNfm({ type: "doc", content: beforeDoc.content.map(withoutMarks) }) !==
    docToNfm({ type: "doc", content: afterDoc.content.map(withoutMarks) })
  )
    return null;
  const previous = formattingRuns(before);
  const next = formattingRuns(after);
  if (!previous || !next) throw new SuggestionFormattingMappingError();
  let left = 0;
  let right = 0;
  const changes: FramedRange[] = [];
  while (left < previous.runs.length && right < next.runs.length) {
    const beforeRun = previous.runs[left]!;
    const afterRun = next.runs[right]!;
    const from = Math.max(beforeRun.from, afterRun.from);
    const to = Math.min(beforeRun.to, afterRun.to);
    if (beforeRun.marks !== afterRun.marks && to > from)
      changes.push({ from, to, frame: beforeRun.frame });
    if (beforeRun.to <= afterRun.to) left += 1;
    if (afterRun.to <= beforeRun.to) right += 1;
  }
  let ranges = mergeRanges(changes);
  const markedRuns = [...previous.runs, ...next.runs].filter(
    (run) => run.marks !== "[]",
  );
  let expanded: boolean;
  do {
    expanded = false;
    for (const range of ranges) {
      for (const run of markedRuns) {
        if (run.from >= range.to || run.to <= range.from) continue;
        if (run.from < range.from || run.to > range.to) expanded = true;
        range.from = Math.min(range.from, run.from);
        range.to = Math.max(range.to, run.to);
      }
    }
    ranges = mergeRanges(ranges);
  } while (expanded);
  const result = ranges.map((range) => ({
    before: sourceRange(previous.runs, range),
    after: sourceRange(next.runs, range),
  }));
  let reconstructed = before;
  for (const range of [...result].reverse())
    reconstructed =
      reconstructed.slice(0, range.before.from) +
      after.slice(range.after.from, range.after.to) +
      reconstructed.slice(range.before.to);
  if (reconstructed !== after) throw new SuggestionFormattingMappingError();
  return result;
}

export function suggestionFormattingSourceRange(
  source: string,
  from: number,
  to: number,
): {
  text: string;
  from: number;
  to: number;
  fromAffinity: "left" | "right";
  toAffinity: "left" | "right";
  emptyCell?: { index: number; count: number };
} | null {
  const mapped = formattingRuns(source, true) ?? formattingRuns(source);
  if (!mapped) return null;
  // Text offsets can't tell one empty cell from the next, so a place inside
  // one is reported by its order among the page's empty cells.
  const emptyCell = mapped.emptyCells.findIndex(
    (cell) => from === to && cell.sourceOffset === from,
  );
  if (emptyCell >= 0) {
    const offset = mapped.emptyCells[emptyCell]!.textOffset;
    return {
      text: mapped.runs.map((run) => run.text).join(""),
      from: offset,
      to: offset,
      fromAffinity: "right",
      toAffinity: "left",
      emptyCell: { index: emptyCell, count: mapped.emptyCells.length },
    };
  }
  const gaps: Array<{
    sourceFrom: number;
    sourceTo: number;
    offset: number;
    structural: boolean;
    afterText: boolean;
    beforeText: boolean;
    beforeCode: boolean;
  }> = [];
  let previousSourceTo = 0;
  let previousTextTo = 0;
  for (const [index, run] of mapped.runs.entries()) {
    if (run.sourceFrom > previousSourceTo && !run.nonTextBefore) {
      gaps.push({
        sourceFrom: previousSourceTo,
        sourceTo: run.sourceFrom,
        offset: run.from,
        structural: Boolean(
          structuralGapParts(source, previousSourceTo, run.sourceFrom, false),
        ),
        afterText: index > 0,
        beforeText: true,
        beforeCode: Boolean(run.verbatim),
      });
    }
    previousSourceTo = run.sourceTo;
    previousTextTo = run.to;
  }
  if (previousSourceTo < source.length && !mapped.nonTextAfter)
    gaps.push({
      sourceFrom: previousSourceTo,
      sourceTo: source.length,
      offset: previousTextTo,
      structural: Boolean(
        structuralGapParts(source, previousSourceTo, source.length, false),
      ),
      afterText: mapped.runs.length > 0,
      beforeText: false,
      beforeCode: false,
    });
  if (from < to) {
    let coveredTo = from;
    for (const run of mapped.runs) {
      if (run.sourceTo <= coveredTo) continue;
      if (run.sourceFrom > coveredTo) {
        const gapTo = Math.min(to, run.sourceFrom);
        if (!structuralGapParts(source, coveredTo, gapTo)) return null;
        coveredTo = gapTo;
      }
      if (run.sourceFrom <= coveredTo) coveredTo = Math.min(to, run.sourceTo);
      if (coveredTo === to) break;
    }
    if (coveredTo !== to) return null;
  }
  const boundary = (
    offset: number,
    preferredAffinity: "left" | "right",
  ): { offset: number; affinity: "left" | "right" } | null => {
    const candidates: Array<{
      offset: number;
      affinity: "left" | "right";
    }> = [];
    for (const run of mapped.runs) {
      if (offset === run.sourceFrom)
        candidates.push({ offset: run.from, affinity: "right" });
      if (offset === run.sourceTo)
        candidates.push({ offset: run.to, affinity: "left" });
      if (offset <= run.sourceFrom || offset >= run.sourceTo) continue;
      for (let index = 0; index <= run.text.length; index += 1) {
        if (textBoundarySourceOffset(run, index) === offset)
          candidates.push({
            offset: run.from + index,
            affinity: preferredAffinity,
          });
      }
      // L7 bridge
      const reopened = run.reopened?.get(offset - run.sourceFrom);
      if (reopened !== undefined)
        candidates.push({
          offset: run.from + reopened,
          affinity: preferredAffinity,
        });
    }
    for (const gap of gaps) {
      if (offset < gap.sourceFrom || offset > gap.sourceTo) continue;
      if (gap.structural) {
        candidates.push({
          offset: gap.offset,
          affinity:
            offset === gap.sourceFrom
              ? "left"
              : offset === gap.sourceTo
                ? "right"
                : preferredAffinity,
        });
        continue;
      }
      // A gap can also hold a frame's tags, as in "\n</callout>\n". An offset
      // inside it still belongs to the text beside it when only line breaks
      // and indentation separate the two, or when only the syntax opening the
      // next text's block does: a heading, list, or quote marker on that
      // text's line, or a code block's fence line. A fence before other text
      // closes a code block instead.
      const opening = source.slice(offset, gap.sourceTo);
      if (
        gap.afterText &&
        offset > gap.sourceFrom &&
        structuralGapParts(source, gap.sourceFrom, offset, false)
      )
        candidates.push({ offset: gap.offset, affinity: "left" });
      if (
        gap.beforeText &&
        offset < gap.sourceTo &&
        (structuralGapParts(source, offset, gap.sourceTo, false) ||
          !/[\r\n]/.test(opening) ||
          (gap.beforeCode && /^[^\r\n]*\r?\n$/.test(opening)))
      )
        candidates.push({ offset: gap.offset, affinity: "right" });
    }
    return (
      candidates.find(
        (candidate) => candidate.affinity === preferredAffinity,
      ) ??
      candidates[0] ??
      null
    );
  };
  const start = boundary(from, "right");
  const finish = boundary(to, "left");
  return start !== null && finish !== null
    ? {
        text: mapped.runs.map((run) => run.text).join(""),
        from: start.offset,
        to: finish.offset,
        fromAffinity: start.affinity,
        toAffinity: finish.affinity,
      }
    : null;
}
