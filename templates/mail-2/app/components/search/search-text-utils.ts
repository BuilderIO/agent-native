const GMAIL_SEARCH_OPERATORS = new Set([
  "after",
  "bcc",
  "before",
  "category",
  "cc",
  "deliveredto",
  "filename",
  "from",
  "has",
  "in",
  "is",
  "l",
  "label",
  "larger",
  "list",
  "newer",
  "newer_than",
  "older",
  "older_than",
  "replyto",
  "rfc822msgid",
  "size",
  "smaller",
  "subject",
  "to",
]);

function isUnicodeWhitespace(char: string | undefined): boolean {
  return char !== undefined && char !== "" && char.trim().length === 0;
}

export function normalizeSearchQuotes(value: string): string {
  let out = "";
  let changed = false;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code === 0x2018 || code === 0x2019 || code === 0x201a) {
      out += "'";
      changed = true;
    } else if (code === 0x201c || code === 0x201d || code === 0x201e) {
      out += '"';
      changed = true;
    } else {
      out += value[i];
    }
  }
  return changed ? out : value;
}

export function normalizeTypedSearchText(value: string): string {
  let collapsed = "";
  let i = 0;
  while (i < value.length) {
    const code = value.charCodeAt(i);
    if (code === 10 || code === 13) {
      collapsed += " ";
      while (
        i < value.length &&
        (value.charCodeAt(i) === 10 || value.charCodeAt(i) === 13)
      ) {
        i++;
      }
    } else {
      collapsed += value[i];
      i++;
    }
  }
  return normalizeSearchQuotes(collapsed);
}

export function hasSearchLineBreak(value: string): boolean {
  return value.includes("\n") || value.includes("\r");
}

export function endsWithSubjectOperator(beforeCaret: string): boolean {
  let end = beforeCaret.length;
  if (end > 0 && beforeCaret.charCodeAt(end - 1) === 34) {
    end--;
  }
  while (end > 0 && isUnicodeWhitespace(beforeCaret[end - 1])) {
    end--;
  }
  if (end < 8) return false;
  return beforeCaret.slice(end - 8, end).toLowerCase() === "subject:";
}

function isSearchOperatorToken(token: string): boolean {
  const colonIndex = token.indexOf(":");
  if (colonIndex <= 0) return false;
  const nameStart = token.charCodeAt(0) === 45 ? 1 : 0;
  const operatorName = token.slice(nameStart, colonIndex).toLowerCase();
  if (!GMAIL_SEARCH_OPERATORS.has(operatorName)) return false;

  const operand = token.slice(colonIndex + 1);
  if (!operand) return false;

  const first = operand[0];
  if (first === '"') {
    for (let i = 1; i < operand.length; i++) {
      const ch = operand[i];
      if (ch === '"' || ch === "\u201d") return i === operand.length - 1;
    }
    return true;
  }
  if (first === "'") {
    for (let i = 1; i < operand.length; i++) {
      const ch = operand[i];
      if (ch === "'" || ch === "\u2019") return i === operand.length - 1;
    }
    return true;
  }
  for (let i = 0; i < operand.length; i++) {
    if (isUnicodeWhitespace(operand[i])) return false;
  }
  return true;
}

export function splitSearchQuery(
  value: string,
): Array<{ text: string; isOperator: boolean }> {
  if (!value) return [];

  const tokens: Array<{ text: string; isOperator: boolean }> = [];
  let cursor = 0;

  while (cursor < value.length) {
    if (isUnicodeWhitespace(value[cursor])) {
      let end = cursor + 1;
      while (end < value.length && isUnicodeWhitespace(value[end])) end++;
      tokens.push({ text: value.slice(cursor, end), isOperator: false });
      cursor = end;
      continue;
    }

    const start = cursor;
    let openQuote: string | null = null;
    while (cursor < value.length) {
      const ch = value[cursor];
      if (openQuote === null) {
        if (isUnicodeWhitespace(ch)) break;
        if (ch === '"' || ch === "\u201c") {
          openQuote = ch;
        } else if (
          (ch === "'" || ch === "\u2018") &&
          (cursor === start || value[cursor - 1] === ":")
        ) {
          openQuote = ch;
        }
        cursor++;
      } else {
        if (openQuote === '"') {
          if (ch === '"' || ch === "\u201d") openQuote = null;
        } else if (openQuote === "\u201c") {
          if (ch === "\u201d") openQuote = null;
        } else if (openQuote === "'") {
          if (
            (ch === "'" || ch === "\u2019") &&
            (cursor + 1 >= value.length ||
              isUnicodeWhitespace(value[cursor + 1]))
          ) {
            openQuote = null;
          }
        } else if (openQuote === "\u2018") {
          if (ch === "\u2019") openQuote = null;
        }
        cursor++;
      }
    }

    const piece = value.slice(start, cursor);
    tokens.push({ text: piece, isOperator: isSearchOperatorToken(piece) });
  }

  const segments: Array<{ text: string; isOperator: boolean }> = [];
  for (const token of tokens) {
    const previous = segments[segments.length - 1];
    if (!token.isOperator && previous && !previous.isOperator) {
      previous.text += token.text;
    } else {
      segments.push(token);
    }
  }

  const lastSegment = segments[segments.length - 1];
  if (lastSegment?.isOperator) {
    segments.push({ text: "", isOperator: false });
  }

  return segments;
}
