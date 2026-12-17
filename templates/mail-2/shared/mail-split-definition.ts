import type {
  MailSplitConfiguration,
  MailSplitDefinition,
} from "./mail-local-types.js";

// Split on the same boundaries the query parser uses (whitespace, commas,
// semicolons, grouping characters and `!`) while keeping quoted phrases whole.
// Unlike the parser this never throws: normalization also runs on draft queries
// that may still be mid-edit, and it only feeds an equality check.
function tokenizeSplitQuery(query: string): string[] {
  const tokens: string[] = [];
  let token = "";
  let quoted = false;
  const flush = () => {
    if (token) tokens.push(token);
    token = "";
  };
  for (const character of query.trim().replace(/[“”]/g, '"')) {
    if (character === '"') {
      quoted = !quoted;
      token += character;
    } else if (!quoted && /[(){}!]/.test(character)) {
      flush();
      tokens.push(character);
    } else if (!quoted && /[\s,;]/.test(character)) flush();
    else token += character;
  }
  flush();
  return tokens;
}

// The matcher lowercases both the index and the query, so case is the only
// value transform proven to preserve meaning. Operator spelling is canonical
// enough (`in:inbox`, `is:starred`, `filename:ics` are not interchangeable in
// this app's parser or evaluator), so no rewrite is applied here: two queries
// only fold when they are token-for-token equal after case and whitespace.
// Normalizing per token still keeps whitespace inside a quoted value
// (`subject:"two spaces"`) intact.
// Empty queries are never equivalent: a disabled split may carry no query at
// all and several of those may coexist.
export function normalizeSplitQuery(query: string): string {
  return tokenizeSplitQuery(query)
    .map((token) => {
      const lower = token.toLowerCase();
      return lower.startsWith("splitlabel:") ||
        lower.startsWith("(splitlabel:") ||
        lower.startsWith("autolabel:") ||
        lower.startsWith("(autolabel:")
        ? token
            .slice(0, token.indexOf(":") + 1)
            .toLowerCase()
            .replace("autolabel:", "splitlabel:") +
            token.slice(token.indexOf(":") + 1)
        : lower;
    })
    .filter((token) => token.length > 0)
    .join(" ");
}

export function findEquivalentSplitQuery(
  query: string,
  splits: readonly MailSplitDefinition[],
  exceptExternalId?: string,
): MailSplitDefinition | undefined {
  const normalized = normalizeSplitQuery(query);
  if (!normalized) return undefined;
  return splits.find(
    (split) =>
      (split.type === "custom" || split.type === "reminders") &&
      split.externalId !== exceptExternalId &&
      normalizeSplitQuery(split.query) === normalized,
  );
}

const SPLIT_LABEL_TERM = "splitlabel:";
const LEGACY_SPLIT_LABEL_TERM = "autolabel:";

function splitLabelTermLengthAt(text: string, at: number): number {
  if (matchesFolded(text, at, SPLIT_LABEL_TERM)) return SPLIT_LABEL_TERM.length;
  if (matchesFolded(text, at, LEGACY_SPLIT_LABEL_TERM))
    return LEGACY_SPLIT_LABEL_TERM.length;
  return 0;
}

function isIdCharacter(character: string | undefined): boolean {
  return (
    character !== undefined &&
    ((character >= "a" && character <= "z") ||
      (character >= "A" && character <= "Z") ||
      (character >= "0" && character <= "9") ||
      character === "_")
  );
}

function isBlankCharacter(character: string | undefined): boolean {
  return character !== undefined && character.trim() === "";
}

function matchesFolded(text: string, at: number, folded: string): boolean {
  const piece = text.slice(at, at + folded.length);
  return piece.length === folded.length && lowerAscii(piece) === folded;
}

function lowerAscii(text: string): string {
  let out = "";
  for (const character of text) {
    out +=
      character >= "A" && character <= "Z"
        ? character.toLowerCase()
        : character;
  }
  return out;
}

function skipBlanks(text: string, at: number): number {
  let next = at;
  while (isBlankCharacter(text[next])) next += 1;
  return next;
}

/**
 * Whether `group` is a run of one or more `splitlabel:<id>` terms, each
 * optionally followed by blanks and an `OR` joiner. Terms may touch each other,
 * so an id can end anywhere inside a run of id characters.
 */
function isSplitLabelTermRun(group: string): boolean {
  const reachable = new Array<boolean>(group.length + 1).fill(false);
  reachable[0] = true;
  for (let at = 0; at < group.length; at += 1) {
    const termLength = splitLabelTermLengthAt(group, at);
    if (!reachable[at] || !termLength) {
      continue;
    }
    const idStart = at + termLength;
    let idLimit = idStart;
    while (isIdCharacter(group[idLimit])) idLimit += 1;
    for (let idEnd = idStart + 1; idEnd <= idLimit; idEnd += 1) {
      const afterBlanks = skipBlanks(group, idEnd);
      for (let stop = idEnd; stop <= afterBlanks; stop += 1) {
        reachable[stop] = true;
        if (matchesFolded(group, stop, "or")) {
          const afterJoiner = skipBlanks(group, stop + 2);
          for (let end = stop + 2; end <= afterJoiner; end += 1) {
            reachable[end] = true;
          }
        }
      }
    }
  }
  return reachable[group.length]! && group.length > 0;
}

/** The ids named by the case-sensitive `splitlabel:<id>` terms in `group`. */
function splitLabelTermLengthExactAt(text: string, at: number): number {
  if (text.startsWith(SPLIT_LABEL_TERM, at)) return SPLIT_LABEL_TERM.length;
  if (text.startsWith(LEGACY_SPLIT_LABEL_TERM, at))
    return LEGACY_SPLIT_LABEL_TERM.length;
  return 0;
}

function splitLabelIds(group: string): string[] {
  const ids: string[] = [];
  let at = -1;
  let termLength = 0;
  for (let scan = 0; scan < group.length; scan += 1) {
    const found = splitLabelTermLengthExactAt(group, scan);
    if (found) {
      at = scan;
      termLength = found;
      break;
    }
  }
  while (at !== -1) {
    const idStart = at + termLength;
    let idEnd = idStart;
    while (isIdCharacter(group[idEnd])) idEnd += 1;
    const nextFrom = idEnd > idStart ? idEnd : at + 1;
    if (idEnd > idStart) ids.push(group.slice(idStart, idEnd));
    at = -1;
    for (let scan = nextFrom; scan < group.length; scan += 1) {
      const found = splitLabelTermLengthExactAt(group, scan);
      if (found) {
        at = scan;
        termLength = found;
        break;
      }
    }
  }
  return ids;
}

/**
 * Read the `(splitlabel:a OR splitlabel:b)` group at `open` (the index of its
 * opening parenthesis). Returns the ids and the index just past the closing
 * parenthesis, or null when the group is not a run of autolabel terms.
 */
function readSplitLabelGroup(
  query: string,
  open: number,
): { ids: string[]; end: number } | null {
  if (query[open] !== "(") return null;
  const close = query.indexOf(")", open + 1);
  if (close === -1) return null;
  const group = query.slice(open + 1, close);
  if (!isSplitLabelTermRun(group)) return null;
  return { ids: splitLabelIds(group), end: close + 1 };
}

function isLineBreakCharacter(character: string): boolean {
  return (
    character === "\n" ||
    character === "\r" ||
    character === "\u2028" ||
    character === "\u2029"
  );
}

/**
 * Split a split query of the form `[(<rest>) AND|OR ](splitlabel group)` into
 * the part ahead of the splitlabel group and the ids inside it. Text after the
 * group is ignored. Returns null when the query does not start that way.
 */
function parseLabelGroupQuery(
  query: string,
): { rest: string; ids: string[] } | null {
  if (query[0] !== "(") return null;
  // Try the leading "(<rest>) AND|OR " clause first, closing it at the
  // earliest parenthesis that lets the splitlabel group follow.
  // The clause may not span a line break.
  let clauseLimit = 0;
  while (
    clauseLimit < query.length &&
    !isLineBreakCharacter(query[clauseLimit]!)
  ) {
    clauseLimit += 1;
  }
  for (
    let close = query.indexOf(")", 1);
    close !== -1 && close < clauseLimit;
    close = query.indexOf(")", close + 1)
  ) {
    const wordStart = skipBlanks(query, close + 1);
    if (wordStart === close + 1) continue;
    const word = matchesFolded(query, wordStart, "and")
      ? "and"
      : matchesFolded(query, wordStart, "or")
        ? "or"
        : null;
    if (!word) continue;
    const groupStart = skipBlanks(query, wordStart + word.length);
    if (groupStart === wordStart + word.length) continue;
    const group = readSplitLabelGroup(query, groupStart);
    if (group) return { rest: query.slice(1, close), ids: group.ids };
  }
  const group = readSplitLabelGroup(query, 0);
  return group ? { rest: "", ids: group.ids } : null;
}

export function isUndefinedMailSplit(
  split: MailSplitDefinition,
  configuration: MailSplitConfiguration,
): boolean | undefined {
  if (split.type !== "custom" && split.type !== "reminders") return false;
  if (split.aiPrompt?.trim()) return false;
  if (configuration.canUseAutoLabels === undefined || !configuration.autoLabels)
    return undefined;
  const parsed = parseLabelGroupQuery(split.query);
  const query = parsed ? parsed.rest : split.query;
  const ids = parsed ? parsed.ids : [];
  if (ids.length && configuration.canUseAutoLabels)
    return (
      query === "" &&
      ids.every(
        (id) =>
          !configuration.autoLabels!.some((label) => label.id === id) &&
          !id.startsWith("autoLabelTemplate"),
      )
    );
  return query === "";
}

export const AI_SPLIT_BATCH_SIZE = 50;
export const AI_SPLIT_LOOKBACK_LIMIT = 200;

export function isAiSplitDefinition(
  split: MailSplitDefinition | null | undefined,
): split is MailSplitDefinition & { aiPrompt: string } {
  return Boolean(
    split &&
    !split.isDisabled &&
    split.type === "custom" &&
    typeof split.aiPrompt === "string" &&
    split.aiPrompt.trim().length > 0,
  );
}

export function composeAiSplitQuery(query: string, externalId: string): string {
  const term = `aimatch:${externalId}`;
  return query.split(/\s+/).includes(term)
    ? query
    : `${query.trim()} ${term}`.trim();
}

export function stripAiMatchTerms(query: string): string {
  return query
    .replace(/(?:^|\s)!?aimatch:[a-z0-9]+(?:-[a-z0-9]+)*(?=\s|$)/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}
