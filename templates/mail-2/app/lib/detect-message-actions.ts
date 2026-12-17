import {
  classifyMessageLinkAction,
  containsIgnoredLinkMarker,
  isGoogleActionPhrase,
  isGoogleCommentHref,
  isGoogleDocsOrDriveHref,
  isGoogleKeepNoteHref,
  isGoogleSharingHref,
  READING_PANE_LINK_MODE,
} from "./link-action-rules";

export type DetectedMessageAction = {
  text: string;
  url: string;
};

export function hasInvalidToken(href: string): boolean {
  return containsIgnoredLinkMarker(href, false);
}

export function isGContent(text: string): boolean {
  return isGoogleActionPhrase(text);
}

export function isGDocsDriveLink(href: string): boolean {
  return isGoogleDocsOrDriveHref(href);
}

export function isGSharingLink(href: string): boolean {
  return isGoogleSharingHref(href);
}

export function isGKeepLink(href: string): boolean {
  return isGoogleKeepNoteHref(href);
}

export function isGCommentLink(href: string): boolean {
  return isGoogleCommentHref(href);
}

export function detectAnchorAction(
  href: string,
  rawText: string,
): DetectedMessageAction | null {
  const label = classifyMessageLinkAction(
    href,
    rawText,
    READING_PANE_LINK_MODE,
  );
  return label ? { text: label, url: href } : null;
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
