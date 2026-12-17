/**
 * Pure budget math for the inbox row preview. The caller injects a glyph
 * measurement callback, so semantic tests do not need a canvas.
 *
 * The estimated budget the preview may occupy is the row content width minus
 * the fixed leading inset, the chip widths, the displayed subject width, and
 * the trailing done inset when the thread is done.
 */
export type GlyphWidthMeasurer = (glyph: string) => number;

export interface InboxPreviewBudgetInput {
  /**
   * The already-cleaned preview text. Whitespace may still be preserved; the
   * fit is measured against it as-is and only the final text is normalized.
   */
  text: string;
  /** The displayed (possibly shortened) subject text. */
  subject: string;
  /** Display label plus auto chip text, in render order. */
  labelNames: readonly string[];
  done: boolean;
  centerWidth: number;
  measureGlyph: GlyphWidthMeasurer;
}

export interface InboxPreviewResult {
  text: string;
  truncated: boolean;
}

const UNKNOWN_GLYPH_WIDTH = 6;
const WIDTH_BIAS_PER_UNIT = 0.06;
const LABEL_WIDTH_SCALE = 0.83;
const LABEL_CHIP_PADDING = 14;
const CONTENT_BASE_INSET = 24;
const DONE_INSET = 24;
const MIN_VISIBLE_CHARACTERS = 3;
const MIDWORD_COST = 90;
const ELLIPSIS = "…";
const GRAPHEME_SEGMENTER = new Intl.Segmenter(undefined, {
  granularity: "grapheme",
});

const PREVIEW_OPENING_CHARS = new Set(['"', "'", "(", "<", "[", "{"]);
const PREVIEW_CLOSING_CHARS = new Set([
  "!",
  '"',
  "'",
  ")",
  ",",
  ".",
  ">",
  "?",
  "]",
  "}",
]);
const PREVIEW_DIVIDER_CHARS = new Set([
  "#",
  "-",
  ".",
  "/",
  ":",
  ";",
  "<",
  "=",
  ">",
  "\\",
  "_",
  "|",
  "~",
  "\u00a6",
  "\u00ab",
  "\u00b7",
  "\u00bb",
  "\u2010",
  "\u2011",
  "\u2012",
  "\u2013",
  "\u2014",
  "\u2015",
  "\u2016",
  "\u2022",
  "\u2023",
  "\u2039",
  "\u203a",
]);

function isPreviewWhitespace(char: string | undefined): boolean {
  return char !== undefined && char !== "" && char.trim().length === 0;
}

function isPreviewWordChar(code: number): boolean {
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 95
  );
}

export function findPreviewBoundaryGroups(
  sample: string,
): ReadonlyArray<{ cost: number; positions: number[] }> {
  const beforeOpening: number[] = [];
  const afterClosing: number[] = [];
  const beforeDivider: number[] = [];
  const beforeSpace: number[] = [];
  const len = sample.length;

  for (let i = 0; i < len; i++) {
    if (sample[i] === " ") beforeSpace.push(i);
  }

  let cursor = 0;
  while (cursor < len) {
    if (!isPreviewWhitespace(sample[cursor])) {
      cursor++;
      continue;
    }
    const wsStart = cursor;
    while (cursor < len && isPreviewWhitespace(sample[cursor])) cursor++;
    if (cursor < len) {
      const ch = sample.charAt(cursor);
      if (PREVIEW_DIVIDER_CHARS.has(ch)) {
        beforeDivider.push(wsStart);
      }
      if (PREVIEW_OPENING_CHARS.has(ch)) {
        let afterOpen = cursor;
        while (
          afterOpen < len &&
          PREVIEW_OPENING_CHARS.has(sample.charAt(afterOpen))
        ) {
          afterOpen++;
        }
        if (
          afterOpen < len &&
          isPreviewWordChar(sample.charCodeAt(afterOpen))
        ) {
          beforeOpening.push(wsStart);
        }
      }
    }
  }

  cursor = 0;
  while (cursor < len) {
    if (!isPreviewWordChar(sample.charCodeAt(cursor))) {
      cursor++;
      continue;
    }
    let next = cursor + 1;
    if (next < len && PREVIEW_CLOSING_CHARS.has(sample.charAt(next))) {
      while (next < len && PREVIEW_CLOSING_CHARS.has(sample.charAt(next)))
        next++;
      if (next < len && isPreviewWhitespace(sample[next])) {
        while (next < len && isPreviewWhitespace(sample[next])) next++;
        afterClosing.push(next);
        cursor = next;
        continue;
      }
    }
    cursor++;
  }

  return [
    { cost: 20, positions: beforeOpening },
    { cost: 20, positions: afterClosing },
    { cost: 30, positions: beforeDivider },
    { cost: 40, positions: beforeSpace },
  ];
}

function safeWidth(width: number) {
  return Number.isFinite(width) && width > 0 ? width : UNKNOWN_GLYPH_WIDTH;
}

/**
 * Estimated rendered width of `text`. Each glyph contributes its measured
 * width plus a small per-UTF16-unit bias; the total is rounded up.
 */
export function estimateDisplayWidth(
  text: string,
  measureGlyph: GlyphWidthMeasurer,
): number {
  let total = 0;
  for (const glyph of text) {
    total +=
      safeWidth(measureGlyph(glyph)) + WIDTH_BIAS_PER_UNIT * glyph.length;
  }
  return Math.ceil(total);
}

/**
 * Number of UTF16 units from the start of `text` whose accumulated raw glyph
 * widths still fit inside `width`. No per-unit bias is applied here, which is
 * what makes the character limit differ from the width estimate. Surrogate
 * pairs advance together and are never split.
 */
export function maxCharactersForWidth(
  text: string,
  width: number,
  measureGlyph: GlyphWidthMeasurer,
): number {
  if (!(width > 0)) return 0;
  let total = 0;
  let index = 0;
  for (const glyph of text) {
    const glyphWidth = safeWidth(measureGlyph(glyph));
    if (total + glyphWidth > width) break;
    total += glyphWidth;
    index += glyph.length;
  }
  return index;
}

/**
 * Chooses the previous sentence, punctuation or word boundary at or before
 * `limit`. When the closest boundary is still worse than a midword cut the
 * limit itself is used. Never returns past `limit` and never splits a
 * surrogate pair.
 */
export function selectPreviewBoundary(text: string, limit: number): number {
  const clamped = Math.max(0, Math.min(limit, text.length));
  if (clamped === 0) return 0;
  if (clamped >= text.length) return text.length;

  const sample = text.slice(0, clamped);
  let bestCost = Infinity;
  let bestEnd = 0;

  for (const { cost: boundaryCost, positions } of findPreviewBoundaryGroups(
    sample,
  )) {
    let candidate = 0;
    for (const position of positions) {
      if (position > clamped) break;
      candidate = position;
    }
    const cost = boundaryCost + ((clamped - candidate) * 100) / clamped;
    if (cost < bestCost || (cost === bestCost && candidate > bestEnd)) {
      bestCost = cost;
      bestEnd = candidate;
    }
  }

  if (bestCost >= MIDWORD_COST) bestEnd = clamped - 1;
  if (bestEnd > clamped) bestEnd = clamped;
  bestEnd = graphemeBoundaryAtOrBefore(text, bestEnd);
  return Math.max(0, bestEnd);
}

function graphemeBoundaryAtOrBefore(text: string, index: number): number {
  if (index <= 0 || index >= text.length) return index;
  for (const segment of GRAPHEME_SEGMENTER.segment(text)) {
    if (segment.index + segment.segment.length > index) return segment.index;
  }
  return text.length;
}

/** Computes the preview text and whether it needs an ellipsis. */
export function computeInboxPreviewBudget(
  input: InboxPreviewBudgetInput,
): InboxPreviewResult {
  const { text, subject, labelNames, done, centerWidth, measureGlyph } = input;
  if (!text) return { text: "", truncated: false };

  let labelWidth = 0;
  for (const name of labelNames) {
    labelWidth +=
      estimateDisplayWidth(name, measureGlyph) * LABEL_WIDTH_SCALE +
      LABEL_CHIP_PADDING;
  }

  const budget =
    centerWidth -
    CONTENT_BASE_INSET -
    labelWidth -
    estimateDisplayWidth(subject, measureGlyph) -
    (done ? DONE_INSET : 0);

  const minimumVisible = estimateDisplayWidth(
    `${Array.from(text).slice(0, MIN_VISIBLE_CHARACTERS).join("")}${ELLIPSIS}`,
    measureGlyph,
  );
  if (!(budget > minimumVisible)) return { text: "", truncated: false };

  const fit = maxCharactersForWidth(text, budget, measureGlyph);
  if (fit <= 0) return { text: "", truncated: false };

  // Fit is measured against the raw cleaned text so preserved whitespace still
  // spends budget. Normalization only shapes the rendered result afterwards.
  const normalized = text.replace(/\s+/g, " ").trim();
  if (fit >= normalized.length) return { text: normalized, truncated: false };

  const boundary = selectPreviewBoundary(normalized, fit);
  if (boundary >= normalized.length)
    return { text: normalized, truncated: false };
  if (boundary <= 0) return { text: "", truncated: false };
  return { text: normalized.slice(0, boundary), truncated: true };
}
