// Scans free text for "<number><optional spaces><letters>" pairs, e.g. the
// "1h" and "30m" in "1h30m". A hand-written scanner shared by the duration
// parsers in the time field and the reminder field.

export interface NumberWord {
  /** The numeric text, including any sign and exponent, ready for parseFloat. */
  number: string;
  /** The run of letters that followed the number (possibly empty). */
  word: string;
}

const isDigit = (code: number | undefined) =>
  code !== undefined && code >= 48 && code <= 57;

function skipDigits(text: string, from: number): number {
  let at = from;
  while (isDigit(text.charCodeAt(at))) at++;
  return at;
}

// End index of a number starting at `from`, or -1 when none starts there.
// Accepted shapes: "12", "12.", "12.5", ".5", with an optional leading "-" and
// an optional exponent ("e", optional sign, at least one digit).
function numberEnd(text: string, from: number): number {
  let at = text[from] === "-" ? from + 1 : from;
  if (isDigit(text.charCodeAt(at))) {
    at = skipDigits(text, at);
    if (text[at] === ".") at = skipDigits(text, at + 1);
  } else if (text[at] === "." && isDigit(text.charCodeAt(at + 1))) {
    at = skipDigits(text, at + 1);
  } else {
    return -1;
  }
  if (text[at] === "e" || text[at] === "E") {
    let exponent = at + 1;
    if (text[exponent] === "-" || text[exponent] === "+") exponent++;
    const exponentEnd = skipDigits(text, exponent);
    if (exponentEnd > exponent) at = exponentEnd;
  }
  return at;
}

const WHITESPACE = /\s/;
const LETTER = /\p{L}/u;

export function scanNumberWords(text: string): NumberWord[] {
  const found: NumberWord[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    const end = numberEnd(text, cursor);
    if (end < 0) {
      cursor++;
      continue;
    }
    let wordStart = end;
    while (wordStart < text.length && WHITESPACE.test(text[wordStart]!)) {
      wordStart++;
    }
    let wordEnd = wordStart;
    while (wordEnd < text.length) {
      const point = String.fromCodePoint(text.codePointAt(wordEnd)!);
      if (!LETTER.test(point)) break;
      wordEnd += point.length;
    }
    found.push({
      number: text.slice(cursor, end),
      word: text.slice(wordStart, wordEnd),
    });
    cursor = wordEnd;
  }
  return found;
}
