import type { OpenLink } from "./open-link-chooser";

// Reading-pane link detector. Each anchor in a message is classified into the
// named action the app offers first, ahead of plain links and attachments.
// Order phrases are matched word by word from the start of the anchor text so
// the rules stay readable and each branch is easy to test on its own.

const WHITESPACE = /\s/;

const MANAGE_ORDER_VERBS = ["manage", "see"] as const;
const TRACK_ORDER_VERBS = ["track", "see", "view", "where's"] as const;
const MANAGE_ORDER_OWNERS = ["this", "my", "your", "full"] as const;
const TRACK_ORDER_OWNERS = ["this", "my", "your"] as const;

// "tracking" is a bare order word only in the manage phrase; the track phrase
// needs it to introduce a tracking number or tracking details.
const ORDER_WORDS = [
  "shipping",
  "shipment",
  "tracking",
  "package",
  "parcel",
  "order",
] as const;
const TRACK_ORDER_WORDS = ORDER_WORDS.filter((word) => word !== "tracking");
const OWNED_ORDER_WORDS = ["item"] as const;
const TRACKING_WORD = "tracking";
const TRACK_DETAIL_WORDS = ["number", "details"] as const;

// Only these exact anchor texts unlock the Google Docs/Drive/Keep branches.
const GOOGLE_CONTENT_TEXTS: ReadonlySet<string> = new Set([
  "Open",
  "Respond",
  "Open sharing settings",
  "Open in Keep",
  "call back",
  "play message",
]);

const GOOGLE_DOCS_TYPES: Readonly<Record<string, string>> = {
  presentation: "Presentation",
  slides: "Presentation",
  spreadsheets: "Spreadsheet",
  forms: "Form",
  drive: "Folder",
  keep: "Note",
};

const DOCS_DRIVE_PREFIXES = [
  "https://docs.google.com/",
  "https://drive.google.com/",
];
const SHARING_MARKERS = ["ownershiptransfer", "userstoinvite="];
const DISCUSSION_MARKERS = [
  "comment_email_discussion",
  "todo_email_discussion",
];
const KEEP_PREFIX = "https://keep.google.com/";
const PIXEL_MARKERS = ["pixel", ".gif", ".png", ".jpg", ".jpeg", ".svg"];

function urlTarget(url: string): string {
  return url.split(/[?#]/)[0]!;
}

function hasInvalidToken(url: string): boolean {
  const target = urlTarget(url);
  return PIXEL_MARKERS.some((marker) => target.includes(marker));
}

function isGoogleContent(text: string): boolean {
  return GOOGLE_CONTENT_TEXTS.has(text);
}

function isSharingLink(url: string): boolean {
  return SHARING_MARKERS.some((marker) => url.includes(marker));
}

function isDocsDriveLink(url: string): boolean {
  return DOCS_DRIVE_PREFIXES.some((prefix) => url.startsWith(prefix));
}

function isCommentLink(url: string): boolean {
  return DISCUSSION_MARKERS.some((marker) => url.includes(marker));
}

function isKeepLink(url: string): boolean {
  return url.startsWith(KEEP_PREFIX) && url.indexOf("note") > 0;
}

const WORD_END = /^s?(?![a-z])/i;

function wordAt(text: string, at: number, word: string): boolean {
  if (text.slice(at, at + word.length).toLowerCase() !== word) return false;
  return WORD_END.test(text.slice(at + word.length));
}

function startsWithAny(
  text: string,
  at: number,
  words: readonly string[],
): boolean {
  return words.some((word) => wordAt(text, at, word));
}

function whitespaceAt(text: string, at: number): boolean {
  return WHITESPACE.test(text.charAt(at));
}

function skipWhitespace(text: string, at: number): number {
  let next = at;
  while (whitespaceAt(text, next)) next += 1;
  return next;
}

/**
 * Where the order word begins in an order phrase, or -1 when the phrase does
 * not start with a verb. The shape is a leading verb, at least one space, an
 * optional owner word with one space, then the order word.
 */
function orderWordStart(
  text: string,
  verbs: readonly string[],
  owners: readonly string[],
): { at: number; owned: boolean } | null {
  const verb = verbs.find((word) => wordAt(text, 0, word));
  if (!verb) return null;
  const afterVerb = skipWhitespace(text, verb.length);
  if (afterVerb === verb.length) return null;
  let at = afterVerb;
  const owner = owners.find((word) => wordAt(text, at, word));
  if (owner !== undefined && whitespaceAt(text, at + owner.length)) {
    return { at: at + owner.length + 1, owned: true };
  }
  return { at, owned: false };
}

function matchesManageOrderText(text: string): boolean {
  const phrase = orderWordStart(text, MANAGE_ORDER_VERBS, MANAGE_ORDER_OWNERS);
  if (!phrase) return false;
  return (
    startsWithAny(text, phrase.at, ORDER_WORDS) ||
    (phrase.owned && startsWithAny(text, phrase.at, OWNED_ORDER_WORDS))
  );
}

function matchesTrackOrderText(text: string): boolean {
  const phrase = orderWordStart(text, TRACK_ORDER_VERBS, TRACK_ORDER_OWNERS);
  if (!phrase) return false;
  const { at } = phrase;
  if (wordAt(text, at, TRACKING_WORD)) {
    const afterTracking = at + TRACKING_WORD.length;
    if (
      whitespaceAt(text, afterTracking) &&
      startsWithAny(text, afterTracking + 1, TRACK_DETAIL_WORDS)
    ) {
      return true;
    }
  }
  return (
    startsWithAny(text, at, TRACK_ORDER_WORDS) ||
    (phrase.owned && startsWithAny(text, at, OWNED_ORDER_WORDS))
  );
}

function isIssueLink(url: string, text: string): boolean {
  const issueKey = /[a-z]+-[0-9]+/i;
  return (
    (url.includes("linear.app/") &&
      url.includes("/issue/") &&
      issueKey.test(text)) ||
    (url.includes("atlassian.net/browse/") && issueKey.test(text))
  );
}

function isManageOrder(url: string, text: string): boolean {
  return (
    matchesManageOrderText(text) ||
    (url.includes("amazon.com") && text.includes("View or manage order"))
  );
}

const LOWER_LETTERS = "abcdefghijklmnopqrstuvwxyz";

function isDigit(character: string | undefined): boolean {
  return character !== undefined && character >= "0" && character <= "9";
}

/** True when `text` holds a run of at least `length` digits in a row. */
function hasDigitRun(text: string, length: number): boolean {
  let run = 0;
  for (const character of text) {
    run = isDigit(character) ? run + 1 : 0;
    if (run >= length) return true;
  }
  return false;
}

/**
 * Pizza-tracker links read `<word>/<word>/<word>/tracker/` with lowercase
 * letter words. Check each "tracker/" for three such words before it.
 */
function hasTrackerPath(text: string): boolean {
  for (
    let at = text.indexOf("tracker/");
    at !== -1;
    at = text.indexOf("tracker/", at + 1)
  ) {
    let edge = at;
    let words = 0;
    while (words < 3 && text[edge - 1] === "/") {
      let start = edge - 1;
      while (start > 0 && LOWER_LETTERS.includes(text[start - 1]!)) start -= 1;
      if (start === edge - 1) break;
      edge = start;
      words += 1;
    }
    if (words === 3) return true;
  }
  return false;
}

/**
 * Postal tracking numbers: five groups of four digits, each followed by one
 * blank, then two more digits; or one unbroken run of 34 digits.
 */
function hasSpacedPostalNumber(text: string): boolean {
  if (hasDigitRun(text, 34)) return true;
  const groups = 5;
  const span = groups * 5 + 2;
  for (let at = 0; at + span <= text.length; at += 1) {
    let ok = true;
    for (let offset = 0; offset < span && ok; offset += 1) {
      const character = text[at + offset];
      const separatorSlot = offset < groups * 5 && offset % 5 === 4;
      ok = separatorSlot ? WHITESPACE.test(character!) : isDigit(character);
    }
    if (ok) return true;
  }
  return false;
}

function isTrackOrder(url: string, text: string): boolean {
  const lower = url.toLowerCase();
  if (lower.includes("dominos.com") && hasTrackerPath(text)) {
    return true;
  }
  if (lower.includes("linear.app/")) return false;
  return (
    matchesTrackOrderText(text) ||
    (lower.includes("tracking") && text.includes("track")) ||
    (urlTarget(lower).split("/").includes("track") &&
      /\borders?\b/.test(text)) ||
    (lower.includes("usps.com") && hasSpacedPostalNumber(text)) ||
    (lower.includes("ups.com") && /1Z[a-z0-9]{16}/i.test(text)) ||
    (lower.includes("fedextrack") && hasDigitRun(text, 12)) ||
    (lower.includes("dhl.") && hasDigitRun(text, 20)) ||
    (lower.includes("dhl.") && text.startsWith(" >> Click")) ||
    ((lower.includes("/track/") || lower.includes("shipstation")) &&
      hasDigitRun(text, 12)) ||
    (lower.includes("apple.com") && lower.includes("vieworder")) ||
    lower.startsWith("https://parcel-api.delivery-status.com")
  );
}

/**
 * The named reading-pane action for one anchor, or null when the anchor stays an ordinary link.
 */
export function detectLinkAction(link: OpenLink): string | null {
  const text = link.text?.trim() ?? "";
  const url = link.url ?? "";
  if (!text || !url || hasInvalidToken(url)) return null;
  const content = isGoogleContent(text);
  const docsDrive = isDocsDriveLink(url);
  if (isIssueLink(url, text)) return "View Issue";
  if (isManageOrder(url, text)) return "Manage Order";
  if (isTrackOrder(url, text)) return "Track Order";
  if (docsDrive && content && isSharingLink(url))
    return "Open Sharing Settings";
  if (isKeepLink(url) && content) return "Open Note";
  if (docsDrive && content) {
    const label = GOOGLE_DOCS_TYPES[url.split("/")[3] ?? ""] ?? "Document";
    if (isCommentLink(url)) return "Open Discussion";
    return `Open ${label}`;
  }
  return null;
}

/**
 * Classify anchors into named actions and the ordinary links that remain. A detected anchor is an
 * action, not also a link.
 */
export function splitLinkActions(links: readonly OpenLink[]): {
  actions: OpenLink[];
  links: OpenLink[];
} {
  const actions: OpenLink[] = [];
  const remaining: OpenLink[] = [];
  for (const link of links) {
    const label = detectLinkAction(link);
    if (label) actions.push({ text: label, url: link.url });
    else remaining.push(link);
  }
  return { actions, links: remaining };
}
