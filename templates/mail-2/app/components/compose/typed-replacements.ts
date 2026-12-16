const SUFFIX_REPLACEMENTS: ReadonlyArray<readonly [string, string]> = [
  ["-->", "→"],
  ["->", "→"],
  ["—>", "→"],
  ["==>", "⇒"],
  ["=>", "⇒"],
  ["--", "—"],
  ["<=", "⇐"],
  ["<-", "←"],
  ["<—", "←"],
  ["<~", "↜"],
  ["~>", "↝"],
  ["~~>", "↝"],
  [">=", "≥"],
  ["=<", "≤"],
  ["<->", "⭤"],
  ["←>", "⭤"],
  ["...", "…"],
];

const TRIGGER_CHARACTERS = new Set([">", "-", "—", "=", "~", "<", "."]);

export interface TypedReplacement {
  value: string;
  caret: number;
}

export function isReplacementTrigger(inserted: string | null | undefined) {
  return inserted != null && TRIGGER_CHARACTERS.has(inserted);
}

/**
 * Swaps an ASCII arrow, comparison or dash sequence that ends at the caret
 * for its typographic character. The first matching rule wins, and the
 * character in front of the sequence is kept.
 */
export function replaceTypedSequence(
  value: string,
  caret: number,
): TypedReplacement | null {
  const head = value.slice(0, caret);
  for (const [token, glyph] of SUFFIX_REPLACEMENTS) {
    if (!head.endsWith(token)) continue;
    const prefixEnd = head.length - token.length;
    if (prefixEnd > 0 && !/[\w\s]/.test(head.charAt(prefixEnd - 1))) continue;
    return {
      value: value.slice(0, prefixEnd) + glyph + value.slice(caret),
      caret: prefixEnd + glyph.length,
    };
  }
  return null;
}
