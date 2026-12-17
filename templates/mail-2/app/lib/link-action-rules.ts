const IGNORED_LINK_MARKERS = [
  ".gif",
  ".jpeg",
  ".jpg",
  ".png",
  ".svg",
  "pixel",
] as const;

const GOOGLE_ACTION_PHRASES = new Set([
  "Open",
  "Open in Keep",
  "Open sharing settings",
  "Respond",
  "call back",
  "play message",
]);

const MANAGE_VERBS = new Set(["manage", "see"]);
const TRACK_VERBS = new Set(["track", "view", "where's"]);
const MANAGE_MODIFIERS = new Set(["this", "my", "your", "full"]);
const TRACK_MODIFIERS = new Set(["this", "my", "your"]);

const BASE_ORDER_NOUNS = [
  "order",
  "package",
  "parcel",
  "shipment",
  "shipping",
] as const;

const ALL_ORDER_NOUNS = [...BASE_ORDER_NOUNS, "item"] as const;

const GOOGLE_DOC_FAMILIES: ReadonlyArray<readonly [string, string]> = [
  ["/spreadsheets/", "Open Spreadsheet"],
  ["/presentation/", "Open Presentation"],
  ["/forms/", "Open Form"],
  ["/folders/", "Open Folder"],
];

function isAsciiDigit(code: number): boolean {
  return code >= 48 && code <= 57;
}

function isAsciiLower(code: number): boolean {
  return code >= 97 && code <= 122;
}

function isAsciiLetter(code: number): boolean {
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isWordChar(code: number): boolean {
  return isAsciiLetter(code) || isAsciiDigit(code) || code === 95;
}

function isWhitespaceChar(char: string | undefined): boolean {
  return char !== undefined && char.trim().length === 0;
}

export function stripUrlQueryAndFragment(url: string): string {
  const queryIndex = url.indexOf("?");
  const hashIndex = url.indexOf("#");
  let end = url.length;
  if (queryIndex !== -1 && queryIndex < end) end = queryIndex;
  if (hashIndex !== -1 && hashIndex < end) end = hashIndex;
  return url.slice(0, end);
}

export function containsIgnoredLinkMarker(
  href: string,
  ignoreQueryAndFragment: boolean,
): boolean {
  const target = (
    ignoreQueryAndFragment ? stripUrlQueryAndFragment(href) : href
  ).toLowerCase();
  return IGNORED_LINK_MARKERS.some((marker) => target.includes(marker));
}

export function isGoogleActionPhrase(text: string): boolean {
  return GOOGLE_ACTION_PHRASES.has(text.trim());
}

export function isGoogleDocsOrDriveHref(href: string): boolean {
  const lower = href.toLowerCase();
  return (
    lower.includes("docs.google.com") || lower.includes("drive.google.com")
  );
}

export function isGoogleSharingHref(href: string): boolean {
  const lower = href.toLowerCase();
  return lower.includes("ownershiptransfer") || lower.includes("userstoinvite");
}

export function isGoogleKeepNoteHref(href: string): boolean {
  const lower = href.toLowerCase();
  return (
    lower.includes("keep.google.com") &&
    (lower.includes("#note/") || lower.includes("/note/"))
  );
}

export function isGoogleCommentHref(href: string): boolean {
  const lower = href.toLowerCase();
  return (
    lower.includes("comment_email_discussion") ||
    lower.includes("todo_email_discussion")
  );
}

export function classifyGoogleAction(
  href: string,
  text: string,
): string | null {
  if (!isGoogleActionPhrase(text)) return null;
  if (isGoogleKeepNoteHref(href)) return "Open Note";
  if (!isGoogleDocsOrDriveHref(href)) return null;
  if (isGoogleSharingHref(href)) return "Open Sharing Settings";
  if (isGoogleCommentHref(href)) return "Open Discussion";
  const lower = href.toLowerCase();
  for (const [marker, label] of GOOGLE_DOC_FAMILIES) {
    if (lower.includes(marker)) return label;
  }
  return "Open Document";
}

export function containsIssueIdentifier(text: string): boolean {
  let i = 0;
  while (i < text.length) {
    if (isAsciiLetter(text.charCodeAt(i))) {
      let j = i;
      while (j < text.length && isAsciiLetter(text.charCodeAt(j))) j++;
      if (j < text.length && text.charCodeAt(j) === 45) {
        let k = j + 1;
        while (k < text.length && isAsciiDigit(text.charCodeAt(k))) k++;
        if (k > j + 1) return true;
      }
      i = j;
    } else {
      i++;
    }
  }
  return false;
}

export function isIssueTrackerHref(href: string): boolean {
  const lower = href.toLowerCase();
  return (
    (lower.includes("linear.app/") && lower.includes("/issue/")) ||
    lower.includes(".atlassian.net/browse/")
  );
}

function hasConsecutiveDigits(text: string, minDigits: number): boolean {
  let run = 0;
  for (let i = 0; i < text.length; i++) {
    if (isAsciiDigit(text.charCodeAt(i))) {
      run++;
      if (run >= minDigits) return true;
    } else {
      run = 0;
    }
  }
  return false;
}

function hasUpsTrackingCode(text: string): boolean {
  const upper = text.toUpperCase();
  for (let i = 0; i + 18 <= upper.length; i++) {
    if (upper.charCodeAt(i) !== 49 || upper.charCodeAt(i + 1) !== 90) continue;
    let valid = true;
    for (let j = i + 2; j < i + 18; j++) {
      const code = upper.charCodeAt(j);
      if (!isAsciiDigit(code) && !(code >= 65 && code <= 90)) {
        valid = false;
        break;
      }
    }
    if (valid) return true;
  }
  return false;
}

function hasUspsSpacedTrackingCode(text: string): boolean {
  for (let i = 0; i + 27 <= text.length; i++) {
    let pos = i;
    let valid = true;
    for (let group = 0; group < 5; group++) {
      for (let d = 0; d < 4; d++) {
        if (!isAsciiDigit(text.charCodeAt(pos++))) {
          valid = false;
          break;
        }
      }
      if (!valid || !isWhitespaceChar(text[pos++] ?? "")) {
        valid = false;
        break;
      }
    }
    if (!valid) continue;
    if (
      isAsciiDigit(text.charCodeAt(pos)) &&
      isAsciiDigit(text.charCodeAt(pos + 1))
    ) {
      return true;
    }
  }
  return false;
}

function hasLowercaseThreePartTrackerPath(text: string): boolean {
  const segments = text.split("/");
  for (let i = 0; i + 4 < segments.length; i++) {
    if (segments[i + 3] !== "tracker") continue;
    let allLower = true;
    for (let offset = 0; offset < 3; offset++) {
      const piece = segments[i + offset];
      if (!piece) {
        allLower = false;
        break;
      }
      for (let c = 0; c < piece.length; c++) {
        if (!isAsciiLower(piece.charCodeAt(c))) {
          allLower = false;
          break;
        }
      }
      if (!allLower) break;
    }
    if (allLower) return true;
  }
  return false;
}

function containsWholeWord(text: string, word: string): boolean {
  let at = text.indexOf(word);
  while (at !== -1) {
    const startOk = at === 0 || !isWordChar(text.charCodeAt(at - 1));
    const end = at + word.length;
    const endOk = end === text.length || !isWordChar(text.charCodeAt(end));
    if (startOk && endOk) return true;
    at = text.indexOf(word, at + 1);
  }
  return false;
}

function hasPathSegment(urlWithoutQuery: string, segment: string): boolean {
  const parts = urlWithoutQuery.split("/");
  return parts.some((part) => part === segment);
}

function readNextToken(
  source: string,
  start: number,
): readonly [string, number] {
  let end = start;
  while (end < source.length && !isWhitespaceChar(source[end])) end++;
  return [source.slice(start, end), end];
}

function advanceWhitespace(
  source: string,
  start: number,
  singleOnly: boolean,
): number {
  if (start >= source.length || !isWhitespaceChar(source[start])) return -1;
  if (singleOnly) return start + 1;
  let pos = start;
  while (pos < source.length && isWhitespaceChar(source[pos])) pos++;
  return pos;
}

function matchesLeadingOrderPhrase(
  trimmed: string,
  kind: "manage" | "track",
  strictWordEnd: boolean,
  caseSensitiveTrackVerb: boolean,
): boolean {
  const source =
    kind === "track" && caseSensitiveTrackVerb
      ? trimmed
      : trimmed.toLowerCase();
  const [verb, afterVerb] = readNextToken(source, 0);
  const verbs = kind === "manage" ? MANAGE_VERBS : TRACK_VERBS;
  if (!verbs.has(verb)) return false;

  const singleSpaceAfterVerb = strictWordEnd && kind === "manage";
  let pos = advanceWhitespace(source, afterVerb, singleSpaceAfterVerb);
  if (pos === -1) return false;

  const modifiers = kind === "manage" ? MANAGE_MODIFIERS : TRACK_MODIFIERS;
  const [candidate, afterCandidate] = readNextToken(source, pos);
  let hadModifier = false;
  if (modifiers.has(candidate.toLowerCase())) {
    const nextPos = advanceWhitespace(source, afterCandidate, strictWordEnd);
    if (nextPos !== -1) {
      hadModifier = true;
      pos = nextPos;
    }
  }

  const remainder = trimmed.slice(pos).toLowerCase();
  const nouns =
    !strictWordEnd || hadModifier ? ALL_ORDER_NOUNS : BASE_ORDER_NOUNS;

  const matchesNoun = (noun: string): boolean => {
    if (!remainder.startsWith(noun)) return false;
    if (!strictWordEnd) return true;
    let end = noun.length;
    if (remainder.charCodeAt(end) === 115) end++;
    return end >= remainder.length || !isWordChar(remainder.charCodeAt(end));
  };

  if (nouns.some(matchesNoun)) return true;

  if (kind === "manage") {
    return matchesNoun("tracking");
  }

  if (remainder.startsWith("tracking")) {
    const afterSpace = advanceWhitespace(remainder, 8, true);
    if (afterSpace !== -1) {
      const tail = remainder.slice(afterSpace);
      for (const word of ["number", "details"] as const) {
        if (!tail.startsWith(word)) continue;
        if (!strictWordEnd) return true;
        let end = word.length;
        if (word === "number" && tail.charCodeAt(end) === 115) end++;
        if (end >= tail.length || !isWordChar(tail.charCodeAt(end))) {
          return true;
        }
      }
    }
  }

  return false;
}

export interface LinkActionMode {
  ignoreQueryForMarkers: boolean;
  strictWordEnd: boolean;
  caseSensitiveTrackVerb: boolean;
  caseInsensitiveTrackingHref: boolean;
  segmentTrackPathCheck: boolean;
}

export const READING_PANE_LINK_MODE: LinkActionMode = {
  ignoreQueryForMarkers: false,
  strictWordEnd: false,
  caseSensitiveTrackVerb: true,
  caseInsensitiveTrackingHref: false,
  segmentTrackPathCheck: false,
};

export const PALETTE_LINK_MODE: LinkActionMode = {
  ignoreQueryForMarkers: true,
  strictWordEnd: true,
  caseSensitiveTrackVerb: false,
  caseInsensitiveTrackingHref: true,
  segmentTrackPathCheck: true,
};

export function isManageOrderAction(
  href: string,
  trimmed: string,
  mode: LinkActionMode,
): boolean {
  if (
    matchesLeadingOrderPhrase(
      trimmed,
      "manage",
      mode.strictWordEnd,
      mode.caseSensitiveTrackVerb,
    )
  ) {
    return true;
  }
  return (
    href.includes("amazon.com") &&
    trimmed.toLowerCase().startsWith("view or manage order")
  );
}

export function isTrackOrderAction(
  href: string,
  trimmed: string,
  mode: LinkActionMode,
): boolean {
  const lowerHref = href.toLowerCase();
  if (
    lowerHref.includes("dominos") &&
    hasLowercaseThreePartTrackerPath(trimmed)
  ) {
    return true;
  }
  if (lowerHref.includes("linear.app")) {
    return false;
  }
  if (
    matchesLeadingOrderPhrase(
      trimmed,
      "track",
      mode.strictWordEnd,
      mode.caseSensitiveTrackVerb,
    )
  ) {
    return true;
  }
  if (
    lowerHref.includes("usps.com") &&
    (hasUspsSpacedTrackingCode(trimmed) || hasConsecutiveDigits(trimmed, 34))
  ) {
    return true;
  }
  if (lowerHref.includes("ups.com") && hasUpsTrackingCode(trimmed)) {
    return true;
  }
  if (lowerHref.includes("fedextrack") && hasConsecutiveDigits(trimmed, 12)) {
    return true;
  }
  if (lowerHref.includes("dhl") && hasConsecutiveDigits(trimmed, 20)) {
    return true;
  }
  if (
    (lowerHref.includes("/track/") || lowerHref.includes("shipstation")) &&
    hasConsecutiveDigits(trimmed, 12)
  ) {
    return true;
  }
  const hasTrackingHref = mode.caseInsensitiveTrackingHref
    ? lowerHref.includes("tracking")
    : href.includes("tracking");
  if (hasTrackingHref && trimmed.includes("track")) {
    return true;
  }
  if (lowerHref.includes("apple.com") && lowerHref.includes("vieworder")) {
    return true;
  }
  if (lowerHref.startsWith("https://parcel-api.delivery-status.com")) {
    return true;
  }
  if (mode.segmentTrackPathCheck) {
    const baseHref = stripUrlQueryAndFragment(lowerHref);
    if (
      hasPathSegment(baseHref, "track") &&
      (containsWholeWord(trimmed, "order") ||
        containsWholeWord(trimmed, "orders"))
    ) {
      return true;
    }
  } else if (href.includes("track") && trimmed.includes("order")) {
    return true;
  }
  return false;
}

export function classifyMessageLinkAction(
  href: string,
  rawText: string,
  mode: LinkActionMode,
): string | null {
  if (!href) return null;
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  if (containsIgnoredLinkMarker(href, mode.ignoreQueryForMarkers)) return null;
  if (isIssueTrackerHref(href) && containsIssueIdentifier(trimmed)) {
    return "View Issue";
  }
  if (isManageOrderAction(href, trimmed, mode)) return "Manage Order";
  if (isTrackOrderAction(href, trimmed, mode)) return "Track Order";
  return classifyGoogleAction(href, trimmed);
}
