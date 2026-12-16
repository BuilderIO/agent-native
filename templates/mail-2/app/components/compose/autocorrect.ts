/**
 * Local autocorrect for the compose fields. Suggestions come from a small deterministic engine
 * rather than a bundled per-language model: a per-language correction table, a denylist and a
 * language gate. It is deliberately conservative - it only touches a token at a word boundary,
 * never a token that looks like code, a URL, an address, an acronym or a camel-cased identifier,
 * and it preserves the typed casing.
 */

/**
 * Languages with autocorrect support. Corrections below are per language; a language with no table
 * simply never rewrites a token.
 */
export const AUTOCORRECT_LANGUAGES: readonly string[] = [
  "en",
  "es",
  "fr",
  "de",
  "it",
  "no",
  "nl",
  "pl",
  "pt",
  "pt-br",
  "sv",
];

const LANGUAGE_SET = new Set(AUTOCORRECT_LANGUAGES);

/**
 * Normalizes a BCP-47-ish locale to an autocorrect language code, or null when
 * the locale is not one autocorrect supports. `pt-br` keeps its region; every
 * other region tag falls back to its primary subtag.
 */
export function normalizeAutocorrectLocale(locale: string): string | null {
  const lower = locale.trim().toLowerCase().replace(/_/g, "-");
  if (!lower) return null;
  if (lower === "pt-br" || lower.startsWith("pt-br-")) return "pt-br";
  const primary = lower.split("-")[0];
  if (!primary) return null;
  return LANGUAGE_SET.has(primary) ? primary : null;
}

export function isAutocorrectLanguage(locale: string): boolean {
  return normalizeAutocorrectLocale(locale) !== null;
}

/** Words another language spells differently, or that are too ambiguous to
 * rewrite safely, are left alone. */
const DENYLIST = new Set([
  "id",
  "ill",
  "im",
  "its",
  "were",
  "well",
  "hell",
  "shell",
  "cant",
  "wont",
]);

const ENGLISH_MISSPELLINGS: Record<string, string> = {
  adn: "and",
  nad: "and",
  hte: "the",
  teh: "the",
  alot: "a lot",
  accross: "across",
  agressive: "aggressive",
  apparant: "apparent",
  basicly: "basically",
  becuase: "because",
  begining: "beginning",
  beleive: "believe",
  calender: "calendar",
  comming: "coming",
  commitee: "committee",
  completly: "completely",
  concious: "conscious",
  definately: "definitely",
  definatly: "definitely",
  embarass: "embarrass",
  enviroment: "environment",
  existance: "existence",
  familar: "familiar",
  finaly: "finally",
  foriegn: "foreign",
  freind: "friend",
  gaurd: "guard",
  goverment: "government",
  happend: "happened",
  immediatly: "immediately",
  independant: "independent",
  intrest: "interest",
  knowlege: "knowledge",
  liason: "liaison",
  libary: "library",
  lisence: "license",
  maintenence: "maintenance",
  neccessary: "necessary",
  necesary: "necessary",
  noticable: "noticeable",
  occassion: "occasion",
  occured: "occurred",
  occuring: "occurring",
  offical: "official",
  oppurtunity: "opportunity",
  payed: "paid",
  peice: "piece",
  perfomance: "performance",
  posession: "possession",
  prefered: "preferred",
  priviledge: "privilege",
  probaly: "probably",
  proffesional: "professional",
  promiss: "promise",
  pronounciation: "pronunciation",
  publically: "publicly",
  recieve: "receive",
  recieved: "received",
  reciept: "receipt",
  refered: "referred",
  relevent: "relevant",
  religous: "religious",
  remeber: "remember",
  resistence: "resistance",
  responsability: "responsibility",
  rythm: "rhythm",
  seige: "siege",
  seperate: "separate",
  seperated: "separated",
  sieze: "seize",
  similiar: "similar",
  sincerly: "sincerely",
  succesful: "successful",
  sucess: "success",
  supercede: "supersede",
  suprised: "surprised",
  temperture: "temperature",
  tendancy: "tendency",
  therefor: "therefore",
  thier: "their",
  threshhold: "threshold",
  tommorow: "tomorrow",
  truely: "truly",
  unfortunatly: "unfortunately",
  unforseen: "unforeseen",
  untill: "until",
  usefull: "useful",
  vaccum: "vacuum",
  vegtable: "vegetable",
  vehical: "vehicle",
  visable: "visible",
  wether: "whether",
  wich: "which",
  wierd: "weird",
  writting: "writing",
};

const ENGLISH_CONTRACTIONS: Record<string, string> = {
  arent: "aren't",
  couldnt: "couldn't",
  didnt: "didn't",
  doesnt: "doesn't",
  dont: "don't",
  hadnt: "hadn't",
  hasnt: "hasn't",
  havent: "haven't",
  heres: "here's",
  isnt: "isn't",
  lets: "let's",
  shouldnt: "shouldn't",
  thats: "that's",
  theres: "there's",
  theyll: "they'll",
  theyre: "they're",
  theyve: "they've",
  wasnt: "wasn't",
  werent: "weren't",
  whats: "what's",
  whens: "when's",
  wheres: "where's",
  whos: "who's",
  wouldnt: "wouldn't",
  youll: "you'll",
  youre: "you're",
  youve: "you've",
};

const CORRECTIONS: Record<
  string,
  { misspellings: Record<string, string>; contractions: Record<string, string> }
> = {
  en: {
    misspellings: ENGLISH_MISSPELLINGS,
    contractions: ENGLISH_CONTRACTIONS,
  },
};

const WORD_CHARACTER = /[A-Za-z0-9'’]/;
const BOUNDARY_CHARACTER = /[\s.,!?;:"“”()\[\]{}<>/\\|*_~`@#$%^&+=—-]/;

export interface AutocorrectReplacement {
  /** The whole field value with the token replaced. */
  value: string;
  /** Caret position after the replacement. */
  caret: number;
  /** The token that was replaced, for undo/telemetry. */
  from: string;
  /** What it was replaced with. */
  to: string;
}

export interface AutocorrectOptions {
  locale?: string | undefined;
}

export function isAutocorrectBoundary(inserted: string | null | undefined) {
  return inserted != null && BOUNDARY_CHARACTER.test(inserted);
}

function looksLikeCodeOrName(token: string): boolean {
  if (/[0-9_/\\@#%^&*+=<>|~`]/.test(token)) return true;
  if (token.includes(".")) return true;
  if (/^https?:/i.test(token)) return true;
  const letters = token.replace(/[^A-Za-z]/g, "");
  if (!letters) return true;
  if (letters === letters.toUpperCase()) return true;
  // Capital inside the word: camelCase, product names, or a stray caps lock.
  if (/[A-Z]/.test(letters.slice(1))) return true;
  return false;
}

function matchCasing(typed: string, replacement: string): string | null {
  if (typed === typed.toLowerCase()) return replacement;
  const head = typed[0];
  const tail = typed.slice(1);
  if (head && head === head.toUpperCase() && tail === tail.toLowerCase()) {
    return replacement[0]!.toUpperCase() + replacement.slice(1);
  }
  return null;
}

/**
 * Returns the corrected form of a single token, or null when it should be left
 * alone. `locale` gates whether a table is available at all.
 */
export function autocorrectToken(
  token: string,
  options: AutocorrectOptions = {},
): string | null {
  const language = normalizeAutocorrectLocale(options.locale ?? "");
  if (!language) return null;
  if (token.length === 0) return null;
  const table = CORRECTIONS[language];
  if (!table) return null;
  // The standalone-i rule is English-only, so a locale without a table never
  // rewrites a valid lowercase `i` (for example the Swedish preposition).
  if (language === "en" && token === "i") return "I";
  if (token.length < 3) return null;
  if (looksLikeCodeOrName(token)) return null;

  const lower = token.toLowerCase();
  if (DENYLIST.has(lower)) return null;

  // Own-property lookups only: a bare index would resolve inherited members
  // such as `constructor` and treat the Object constructor as a replacement.
  const replacement =
    (Object.prototype.hasOwnProperty.call(table.misspellings, lower)
      ? table.misspellings[lower]
      : undefined) ??
    (Object.prototype.hasOwnProperty.call(table.contractions, lower)
      ? table.contractions[lower]
      : undefined) ??
    null;
  if (typeof replacement !== "string" || !replacement) return null;

  const cased = matchCasing(token, replacement);
  if (!cased || cased === token) return null;
  return cased;
}

function isWordCharacter(character: string | undefined): boolean {
  return character != null && WORD_CHARACTER.test(character);
}

function isBoundaryCharacter(character: string | undefined): boolean {
  return character != null && BOUNDARY_CHARACTER.test(character);
}

/**
 * Characters that, beside a word, make it part of a larger lexical unit - a
 * URL, path, email address or snake_case/dotted identifier - rather than a
 * standalone word. The predicate sees these because the word scanner itself
 * strips the surrounding punctuation before the safety check runs.
 */
const IDENTIFIER_CONTEXT_CHARACTER = /[A-Za-z0-9_@./\\:#%&+=?~]/;

function hasIdentifierContext(
  value: string,
  start: number,
  end: number,
): boolean {
  const before = value[start - 1];
  if (before !== undefined && IDENTIFIER_CONTEXT_CHARACTER.test(before)) {
    return true;
  }
  const after = value[end];
  if (after === undefined || !IDENTIFIER_CONTEXT_CHARACTER.test(after)) {
    return false;
  }
  // A period followed by a non-word character is sentence punctuation (for
  // example `teh.`), not a compound, so it must not shield the correction.
  if (after === ".") {
    const next = value[end + 1];
    return next !== undefined && WORD_CHARACTER.test(next);
  }
  return true;
}

/**
 * Finds the token that ends at `caret` (skipping any boundary characters that
 * were just typed) and returns the value with it autocorrected, or null when
 * there is nothing to change.
 */
export function findAutocorrectReplacement(
  value: string,
  caret: number,
  options: AutocorrectOptions = {},
): AutocorrectReplacement | null {
  if (!Number.isInteger(caret) || caret <= 0 || caret > value.length) {
    return null;
  }

  let end = caret;
  while (end > 0 && isBoundaryCharacter(value[end - 1])) end--;
  let start = end;
  while (start > 0 && isWordCharacter(value[start - 1])) start--;
  if (start === end) return null;

  if (hasIdentifierContext(value, start, end)) return null;

  const token = value.slice(start, end);
  const corrected = autocorrectToken(token, options);
  if (!corrected || corrected === token) return null;

  return {
    value: value.slice(0, start) + corrected + value.slice(end),
    caret: caret + (corrected.length - token.length),
    from: token,
    to: corrected,
  };
}
