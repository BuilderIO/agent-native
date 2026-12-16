/**
 * Small text helpers for turning a raw display name into a short greeting
 * name. `senderName` (list rows) and the snippet variable resolver both lean
 * on them so the two surfaces clean names the same way.
 */

const COURTESY_TITLES = ["Mr", "Mrs", "Miss", "Ms"] as const;

// Titles that stay attached to the word after them ("Dr. Rivera").
const HONORIFICS = ["Dr", "Rev", "The Rev", "Prof", "Capt", "Rabbi"] as const;

// Family-name particles that open a name written in natural order.
const NAME_PARTICLES = [
  "da",
  "de",
  "del",
  "della",
  "des",
  "di",
  "du",
  "la",
  "le",
  "van",
  "vander",
] as const;

// Words that mark a phrase ("Team of Two", "Ann & Bo") rather than one person.
const CONNECTOR_WORDS = ["of", "the", "&", "and", "+"] as const;

// Credentials and corporate suffixes that follow a comma ("Lee, Esq"). Each
// spelling of an optional-punctuation form is listed on its own.
const NAME_SUFFIXES = [
  "jr",
  "junior",
  "sr",
  "senior",
  "ceo",
  "cpa",
  "cspo",
  "dacvs",
  "dds",
  "dvm",
  "esq",
  "inc",
  "director",
  "founder",
  "co-founder",
  "cofounder",
  "j.d",
  "jd",
  "llc",
  "mba",
  "m.d",
  "md",
  "m.ed",
  "med",
  "pcc",
  "ph.d",
  "phd",
  "psy.d",
  "psyd",
  "r.n",
  "rn",
];

// Mailbox names written as separate words that machines send from. Words may
// be joined by "-", "_" or nothing ("no-reply", "noreply").
const AUTOMATED_MAILBOX_STARTS: readonly (readonly string[])[] = [
  ["no", "reply"],
  ["do", "not", "reply"],
  ["auto", "reply"],
  ["auto", "confirm"],
  ["auto", "shipping"],
  ["auto", "email"],
  ["auto", "mated"],
  ["expiry", "notice"],
  ["paper", "free"],
];

const SEPARATORS = "-_";

function isSpace(character: string | undefined): boolean {
  return character !== undefined && character.trim() === "";
}

// Letter case is folded for ASCII only, which is all a case-insensitive
// pattern would ever have matched here.
function foldAscii(text: string): string {
  let out = "";
  for (const character of text) {
    out +=
      character >= "A" && character <= "Z"
        ? character.toLowerCase()
        : character;
  }
  return out;
}

function startsWithFolded(text: string, at: number, folded: string): boolean {
  return foldAscii(text.slice(at, at + folded.length)) === folded;
}

/** Drop "Mr/Mrs/Miss/Ms" (followed by a dot or blank) and a leading "to:". */
export function stripCourtesy(name: string): string {
  let kept = "";
  let at = 0;
  while (at < name.length) {
    const title = COURTESY_TITLES.find((candidate) => {
      if (!name.startsWith(candidate, at)) return false;
      const next = name[at + candidate.length];
      return next === "." || isSpace(next);
    });
    if (title) {
      at += title.length + 1;
    } else {
      kept += name[at];
      at += 1;
    }
  }
  const trimmed = kept.trim();
  if (startsWithFolded(trimmed, 0, "to:")) {
    let rest = 3;
    while (isSpace(trimmed[rest])) rest += 1;
    return trimmed.slice(rest);
  }
  return trimmed;
}

/**
 * The first "Dr. Name" style span: an honorific, a blank or dot, then the
 * word after it. Returns the span as written, or null.
 */
export function findHonorificSpan(text: string): string | null {
  for (let at = 0; at < text.length; at += 1) {
    for (const honorific of HONORIFICS) {
      if (!text.startsWith(honorific, at)) continue;
      const afterTitle = at + honorific.length;
      const joiner = text[afterTitle];
      let wordStart: number;
      if (isSpace(joiner)) wordStart = afterTitle + 1;
      else if (joiner === ".")
        wordStart = afterTitle + (isSpace(text[afterTitle + 1]) ? 2 : 1);
      else continue;
      let wordEnd = wordStart;
      while (wordEnd < text.length && !isSpace(text[wordEnd])) wordEnd += 1;
      if (wordEnd > wordStart) return text.slice(at, wordEnd);
    }
  }
  return null;
}

/**
 * The text of a name wrapped in one pair of `quote` characters, e.g.
 * `Robert "Bob" Lee`. The quotes must stand at a word edge and be the only
 * quotes of that kind in the string.
 */
export function findQuotedNickname(
  text: string,
  quote: '"' | "'",
): string | null {
  const open = text.indexOf(quote);
  if (open === -1) return null;
  const close = text.indexOf(quote, open + 1);
  if (close === -1 || text.indexOf(quote, close + 1) !== -1) return null;
  if (close === open + 1) return null;
  if (open > 0 && !isSpace(text[open - 1])) return null;
  if (close < text.length - 1 && !isSpace(text[close + 1])) return null;
  return text.slice(open + 1, close);
}

/** A double-quoted nickname, else a single-quoted one. */
export function findNickname(text: string): string | null {
  return findQuotedNickname(text, '"') ?? findQuotedNickname(text, "'");
}

/** Split on commas, blanks and parentheses, keeping empty pieces. */
export function splitNameWords(text: string): string[] {
  const words: string[] = [];
  let word = "";
  for (const character of text) {
    if (
      character === "," ||
      character === "(" ||
      character === ")" ||
      isSpace(character)
    ) {
      words.push(word);
      word = "";
    } else {
      word += character;
    }
  }
  words.push(word);
  return words;
}

/** True when the name reads as a phrase ("of", "the", "&", "and", "+"). */
export function hasConnectorWord(text: string): boolean {
  const words = splitNameWords(text.toLowerCase());
  return CONNECTOR_WORDS.some((connector) => words.includes(connector));
}

export function isLastCommaFirst(name: string): boolean {
  const comma = name.indexOf(",");
  if (comma < 1) return false;
  if (!isSpace(name[comma + 1])) return false;
  const rest = name.slice(comma + 2);
  if (rest === "" || rest.includes(",")) return false;
  const family = name.slice(0, comma);
  if (!family.includes(" ")) return true;
  const folded = family.toLowerCase();
  return NAME_PARTICLES.some((particle) => folded.startsWith(`${particle} `));
}

/** Put the parts of a ", "-separated name in reverse order. */
export function swapCommaParts(name: string): string {
  return name.split(", ").reverse().join(" ");
}

/** `Last, First` becomes `First Last`; anything else is returned unchanged. */
export function reverseLastCommaFirst(name: string): string {
  return isLastCommaFirst(name) ? swapCommaParts(name) : name;
}

/** True when the name starts with a family-name particle and a space. */
export function startsWithNameParticle(name: string): boolean {
  return NAME_PARTICLES.some((particle) => name.startsWith(`${particle} `));
}

/** True when a comma is followed (after at most one blank) by a suffix. */
export function hasNameSuffix(name: string): boolean {
  for (
    let comma = name.indexOf(",");
    comma !== -1;
    comma = name.indexOf(",", comma + 1)
  ) {
    let at = comma + 1;
    if (isSpace(name[at])) at += 1;
    if (NAME_SUFFIXES.some((suffix) => startsWithFolded(name, at, suffix)))
      return true;
  }
  return false;
}

/** True when `text` begins with the words joined by an optional "-" or "_". */
function beginsWithWords(text: string, words: readonly string[]): boolean {
  let at = 0;
  for (let index = 0; index < words.length; index += 1) {
    if (index > 0 && SEPARATORS.includes(text[at] ?? "\0")) at += 1;
    const word = words[index]!;
    if (!text.startsWith(word, at)) return false;
    at += word.length;
  }
  return true;
}

/** True for a lower-cased mailbox name that starts like an automated sender. */
export function startsLikeAutomatedMailbox(username: string): boolean {
  return AUTOMATED_MAILBOX_STARTS.some((words) =>
    beginsWithWords(username, words),
  );
}

/** True when removing one "." leaves fewer than two characters. */
export function isTooShortToGreet(word: string): boolean {
  const dot = word.indexOf(".");
  const length = dot === -1 ? word.length : word.length - 1;
  return length < 2;
}
