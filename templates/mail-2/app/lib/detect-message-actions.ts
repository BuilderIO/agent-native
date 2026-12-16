/**
 * Detected link actions for a received message body.
 *
 * While a message body is sanitised, each anchor is classified and a match
 * becomes a quick action on the message: "View Issue" on an issue link,
 * "Manage Order" on an order mail, "Track Order" on a dispatch notice,
 * "Open Sharing Settings" / "Open Note" / "Open Discussion" / "Open <type>" on
 * Google content links. An `application/ld+json` block declaring a schema.org
 * ViewAction or TrackAction produces one too.
 *
 * Branch order is significant: the first match wins, so an issue link is never
 * also read as a tracking link.
 *
 * The schema.org microdata arm is carried as `detectMicrodataAction`, including
 * the label normalisation: an action name is lower-cased and then gets an
 * upper-case first character, word by word.
 *
 * Deliberately not carried: the two branches that echo a link's own text in
 * title case (voice-message links, and account links with their own wording).
 */

export type DetectedMessageAction = {
  text: string;
  url: string;
};

const MANAGE_VERBS = ["manage", "see"];
const MANAGE_QUALIFIERS = ["this", "my", "your", "full"];
const MANAGE_NOUNS = [
  "Shipping",
  "Shipment",
  "Tracking",
  "Package",
  "Parcel",
  "Order",
  "Item",
];

/** An order mail's own words ("Manage my order", "See shipment details"). */
const MANAGE_ORDER_TEXT = new RegExp(
  `^(?:${MANAGE_VERBS.join("|")})\\s+(?:(?:${MANAGE_QUALIFIERS.join("|")})\\s+)?` +
    `(?:${MANAGE_NOUNS.join("|")})(?:\\s*details)?`,
  "i",
);

const TRACK_VERBS = ["track", "see", "view", "where's"];
const TRACK_QUALIFIERS = ["this", "my", "your"];
const TRACK_NOUNS = [
  "shipping",
  "shipment",
  "tracking\\s(?:number|details)",
  "package",
  "parcel",
  "order",
  "item",
];

/** A dispatch notice's own words. Case-sensitive on purpose: "Track" is a verb. */
const TRACK_ORDER_TEXT = new RegExp(
  `^(?:${TRACK_VERBS.join("|")})\\s+(?:(?:${TRACK_QUALIFIERS.join("|")})\\s+)?` +
    `(?:${TRACK_NOUNS.join("|")})`,
);

/** The word list that marks a link as content rather than, say, a signature. */
const G_CONTENT_TEXT = [
  "Open",
  "Respond",
  "Open sharing settings",
  "Open in Keep",
  "call back",
  "play message",
];

/** Google content types, keyed by the path segment that names them. */
const G_CONTENT_TYPES: Record<string, string> = {
  presentation: "Presentation",
  slides: "Presentation",
  spreadsheets: "Spreadsheet",
  forms: "Form",
  drive: "Folder",
  keep: "Note",
};

/** A link whose href carries a tracking pixel or an image is never an action. */
export function hasInvalidToken(href: string): boolean {
  for (const token of ["pixel", ".gif", ".png", ".jpg", ".jpeg", ".svg"]) {
    if (href.includes(token)) return true;
  }
  return false;
}

export function isGContent(text: string): boolean {
  return G_CONTENT_TEXT.includes(text);
}

export function isGDocsDriveLink(href: string): boolean {
  return (
    href.startsWith("https://docs.google.com/") ||
    href.startsWith("https://drive.google.com/")
  );
}

export function isGSharingLink(href: string): boolean {
  return href.includes("ownershiptransfer") || href.includes("userstoinvite=");
}

export function isGKeepLink(href: string): boolean {
  return (
    href.startsWith("https://keep.google.com/") && href.indexOf("note") > 0
  );
}

export function isGCommentLink(href: string): boolean {
  return (
    href.includes("comment_email_discussion") ||
    href.includes("todo_email_discussion")
  );
}

function isIssueLink(href: string, text: string): boolean {
  const id = ISSUE_ID;
  if (href.includes("linear.app/") && href.includes("/issue/"))
    return id.test(text);
  if (href.includes("atlassian.net/browse/")) return id.test(text);
  return false;
}

/**
 * Tracking-number shapes are built from the digit-count fragments the carriers
 * use, so each rule reads as the count it checks rather than as one long pattern.
 */
const FOUR_DIGITS = "\\d{4}";
const TWELVE_DIGITS = "\\d{12}";
const TWENTY_DIGITS = "\\d{20}";
const USPS_NUMBER = new RegExp("(?:" + FOUR_DIGITS + "\\s){5}\\d{2}|\\d{34}");
const UPS_NUMBER = new RegExp("1Z" + "[a-z0-9]{16}", "i");
const FEDEX_NUMBER = new RegExp(TWELVE_DIGITS);
const DHL_NUMBER = new RegExp(TWENTY_DIGITS);
const PARCEL_NUMBER = new RegExp(TWELVE_DIGITS + "|" + TWENTY_DIGITS);
const ISSUE_ID = new RegExp("[a-z]+" + "-" + "[0-9]+", "i");

const PATH_SEGMENT = "[a-z]+";
const DOMINO_TRACKER_PATH = new RegExp(
  "(?:" + PATH_SEGMENT + "\\/){3}" + "tracker\\/",
);

function isDominoTrackerPath(text: string): boolean {
  return DOMINO_TRACKER_PATH.test(text);
}

function isManageOrderLink(href: string, text: string): boolean {
  if (MANAGE_ORDER_TEXT.test(text)) return true;
  return href.includes("amazon.com") && /View or manage order/.test(text);
}

function isTrackOrderLink(href: string, text: string): boolean {
  const lower = href.toLowerCase();
  if (lower.includes("dominos.com") && isDominoTrackerPath(text)) return true;
  // An issue link is never also a tracking link.
  if (lower.includes("linear.app/")) return false;
  if (TRACK_ORDER_TEXT.test(text)) return true;
  if (href.includes("tracking") && text.includes("track")) return true;
  if (href.includes("track") && text.includes("order")) return true;
  if (lower.includes("usps.com") && USPS_NUMBER.test(text)) return true;
  if (lower.includes("ups.com") && UPS_NUMBER.test(text)) return true;
  if (lower.includes("fedextrack") && FEDEX_NUMBER.test(text)) return true;
  if (lower.includes("dhl.") && DHL_NUMBER.test(text)) return true;
  if (lower.includes("dhl.") && text.startsWith(" >> Click")) return true;
  if (
    (href.includes("/track/") || href.includes("shipstation")) &&
    PARCEL_NUMBER.test(text)
  )
    return true;
  if (lower.includes("apple.com") && lower.includes("vieworder")) return true;
  return href.indexOf("https://parcel-api.delivery-status.com") === 0;
}

/**
 * Classify one anchor. Returns the action the message offers, or null
 * when it offers none.
 */
export function detectAnchorAction(
  href: string,
  rawText: string,
): DetectedMessageAction | null {
  const text = (rawText || "").trim();
  if (!href || !text) return null;
  if (hasInvalidToken(href)) return null;

  const gContent = isGContent(text);
  const docsDrive = isGDocsDriveLink(href);

  if (isIssueLink(href, text)) return { text: "View Issue", url: href };
  if (isManageOrderLink(href, text)) return { text: "Manage Order", url: href };
  if (isTrackOrderLink(href, text)) return { text: "Track Order", url: href };
  if (docsDrive && gContent && isGSharingLink(href))
    return { text: "Open Sharing Settings", url: href };
  if (isGKeepLink(href) && gContent) return { text: "Open Note", url: href };
  if (docsDrive && gContent) {
    const segment = href.split("/")[3] ?? "";
    const type = Object.prototype.hasOwnProperty.call(G_CONTENT_TYPES, segment)
      ? G_CONTENT_TYPES[segment]
      : "Document";
    if (isGCommentLink(href)) return { text: "Open Discussion", url: href };
    return { text: `Open ${type}`, url: href };
  }
  return null;
}

/** An anchor with no text falls back to its image alt text. */
export function anchorTextWithAltFallback(
  text: string,
  alts: readonly (string | null | undefined)[],
): string {
  const trimmed = (text || "").trim();
  if (trimmed) return trimmed;
  return alts
    .map((alt) => alt || "")
    .join("")
    .trim();
}

/** The two metadata action kinds an action block may declare, and their prefix. */
export const METADATA_ACTION_PREFIX: Record<string, string> = {
  ViewAction: "View on ",
  TrackAction: "Track on ",
};

/** Hosts whose friendly name differs from the hostname. */
const HOST_FRIENDLY_NAMES: Record<string, string> = {
  "docs.google.com": "Google Docs",
};

export function isSupportedMetadataAction(type: unknown): boolean {
  return typeof type === "string" && type in METADATA_ACTION_PREFIX;
}

/** An action block needs a schema.org context and an action of its own. */
export function isValidAction(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record["@context"] === "string" &&
    (record["@context"] as string).startsWith("http://schema.org") &&
    Boolean(record.potentialAction || record.action)
  );
}

function unescapeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/**
 * The application/ld+json arm of the probe: a JSON-LD block that declares a
 * ViewAction or TrackAction becomes one action, labelled with the action's own
 * name when it has one, and with "View on <host>" otherwise.
 */
export function detectLdJsonAction(
  rawText: string,
): DetectedMessageAction | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(unescapeHtmlEntities(rawText || ""));
  } catch {
    return null;
  }
  const candidate =
    parsed instanceof Array
      ? parsed.find((entry) => isValidAction(entry))
      : parsed;
  if (!isValidAction(candidate)) return null;
  const record = candidate as Record<string, unknown>;
  const action = (record.potentialAction || record.action) as
    | Record<string, unknown>
    | undefined;
  if (!action) return null;
  const handler = action.handler as Record<string, unknown> | undefined;
  const url = (action.target || action.url || handler?.url) as
    | string
    | undefined;
  const type = action["@type"];
  if (!isSupportedMetadataAction(type)) return null;
  let text = typeof action.name === "string" ? action.name : "";
  if (!url || !url.length) return null;
  if (!text) {
    let host: string;
    try {
      host = new URL(url).hostname;
    } catch {
      return null;
    }
    const friendly = HOST_FRIENDLY_NAMES[host];
    if (friendly) host = friendly;
    text = METADATA_ACTION_PREFIX[type as string] + host;
  }
  return { text, url };
}

/** Lower-case the value, then give it an upper-case first character. */
export function capitalizeLabel(value: string): string {
  const lower = String(value ?? "").toLowerCase();
  if (!lower) return lower;
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** The metadata action kinds an itemtype may declare, in the order they win. */
const MICRODATA_ACTION_TYPES = ["ViewAction", "TrackAction"] as const;

function actionUrlFrom(element: Element): string | undefined {
  const holder =
    element.querySelector("meta[itemprop='url']") ||
    element.querySelector("link") ||
    element.querySelector("a");
  if (!holder) return undefined;
  const value =
    holder.getAttribute("href") ?? holder.getAttribute("content") ?? undefined;
  return value && value.length ? value : undefined;
}

function actionNameFrom(element: Element): string {
  const holder = element.querySelector(
    "meta[itemprop='name'], span[itemprop='name']",
  );
  if (!holder) return "";
  const raw = (
    holder.getAttribute("content") ??
    holder.textContent ??
    ""
  ).trim();
  if (!raw) return "";
  return raw.split(" ").map(capitalizeLabel).join(" ");
}

/**
 * The schema.org microdata arm: an element whose itemtype declares a supported
 * action becomes one action, labelled with that element's own name (normalised
 * word by word) or, when it has none, with the hostname fallback.
 *
 * The element is marked as read so a second pass over the same body does not
 * produce the action twice.
 */
export function detectMicrodataAction(
  root: ParentNode,
): DetectedMessageAction | null {
  for (const type of MICRODATA_ACTION_TYPES) {
    const element = root.querySelector(
      `[itemtype='http://schema.org/${type}']:not([parsed='true'])`,
    );
    if (!element) continue;
    const url = actionUrlFrom(element);
    const name = actionNameFrom(element);
    element.setAttribute("parsed", "true");
    if (!url) continue;
    let text = name;
    if (!text) {
      let host: string;
      try {
        host = new URL(url).hostname;
      } catch {
        continue;
      }
      const friendly = HOST_FRIENDLY_NAMES[host];
      if (friendly) host = friendly;
      text = METADATA_ACTION_PREFIX[type] + host;
    }
    return { text, url };
  }
  return null;
}
