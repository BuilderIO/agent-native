/**
 * Message-body link analysis: find the most likely "unsubscribe" link in a received message so the
 * thread view can offer a direct action.
 *
 * The ranking favors explicit unsubscribe wording over preference/settings wording, prefers the
 * link's own text/URL over its surrounding context, and never surfaces a quoted, forwarded or
 * self-addressed candidate.
 */

export interface MessageBodyLink {
  /** Visible link text, falling back to the first image's alt text. */
  text: string;
  /** Absolute or scheme-qualified URL resolved from the anchor. */
  url: string;
  /** Plain-text context around the anchor, used for weaker signals. */
  context: string;
}

export interface RankedUnsubscribeLink extends MessageBodyLink {
  /** Lower is stronger; 1 is the strongest signal. */
  rank: number;
}

export interface MessageBodyLinkAnalysis {
  unsubscribeLink: RankedUnsubscribeLink | null;
  links: MessageBodyLink[];
  actions: DetectedMessageAction[];
}

export interface MessageBodyLinkOptions {
  /**
   * Origins that belong to the reader (for example the mail host itself).
   * Candidate links rooted there are never treated as unsubscribe actions.
   */
  ownOrigins?: readonly string[];
  /** Recipient domains that mean "mail myself", not "unsubscribe". */
  ownDomains?: readonly string[];
  /** Extra hostnames to ignore entirely. */
  excludedHosts?: readonly string[];
}

const ALLOWED_UNSUBSCRIBE_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

// Wording is grouped by the signal it carries and matched through small
// predicates instead of one long ordered alternation.
const UNSUBSCRIBE_PHRASES = [
  "unsubscribe",
  "avregistrera",
  "désinscription",
  "se désinscrire",
  "me désabonner",
  "se désabonner",
  "gérer abonnement",
  "解除",
  "メール配信を希望されな",
];
const REGEXP_SPECIALS = /[.*+?^${}()|[\]\\]/g;
const UNSUBSCRIBE_PHRASE = new RegExp(
  UNSUBSCRIBE_PHRASES.map((phrase) =>
    phrase.replace(REGEXP_SPECIALS, "\\$&"),
  ).join("|"),
  "i",
);
const UNSUB_WORD = /\bunsub\b/i;

const FORWARDED_MESSAGE = /^[\s-]*forwarded[\s-]+message[\s-]*$/im;
const NEWS_SUBSCRIPTIONS = /mynews[.]apple[.]com[/]subscriptions/i;
const OPENED_NEWSLETTER_CONTEXT = /non[\s\S]*interessato[\s\S]*newsletter/i;

const UNSUBSCRIBE_CONTEXT_WORDING = /unsubscribe/i;
const NO_LONGER_RECEIVE_MAIL = /no longer[\s\S]*receive[\s\S]*e-?mails?/i;

const PREFERENCE_WORDING =
  /(?:e-?mail|communication)[\s-]*(?:settings|preferences?)/i;
const DISABLE_NOTIFICATIONS = /disable[\s\S]*notifications?/i;
const MANAGE_SUBSCRIPTION = /(?:update|manage)[\s\S]*subscription/i;
const TURN_OFF_ONLY = /^turn off$/i;
const OPT_OUT_WORDING = /opt[\s-]*out/i;

const UNWANTED_MAIL =
  /(?:not|no longer|stop|do not want|don't want)[\s\S]*(?:receiv|get|interested)[\s\S]*(?:e-?mails?|updates?)/i;
const DONT_HEAR_FROM = /hear from (?:me|us|our)/i;
const NOT_RELEVANT = /(?:not |ir)relevant to you/i;

const MAILTO = "mailto:";

function hasUnsubscribeWording(value: string): boolean {
  return (
    value.length > 0 &&
    (UNSUBSCRIBE_PHRASE.test(value) || UNSUB_WORD.test(value))
  );
}

function hasUnsubscribeContext(value: string): boolean {
  return (
    value.length > 0 &&
    (UNSUBSCRIBE_CONTEXT_WORDING.test(value) ||
      NO_LONGER_RECEIVE_MAIL.test(value))
  );
}

function hasSettingsWording(value: string): boolean {
  return (
    value.length > 0 &&
    (PREFERENCE_WORDING.test(value) ||
      DISABLE_NOTIFICATIONS.test(value) ||
      MANAGE_SUBSCRIPTION.test(value) ||
      TURN_OFF_ONLY.test(value) ||
      OPT_OUT_WORDING.test(value))
  );
}

function hasOptOutContext(value: string): boolean {
  return (
    value.length > 0 &&
    (OPT_OUT_WORDING.test(value) ||
      UNWANTED_MAIL.test(value) ||
      DONT_HEAR_FROM.test(value) ||
      NOT_RELEVANT.test(value))
  );
}

function parseUrl(raw: string): URL | null {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

/**
 * The only schemes the thread action may rank or open. Kept small and shared
 * by the analysis and the click handler so a message body can never hand an
 * unsupported scheme (javascript:, data:,...) to `window.open`.
 */
export function isAllowedUnsubscribeUrl(raw: string): boolean {
  const parsed = parseUrl(raw);
  return parsed !== null && ALLOWED_UNSUBSCRIBE_PROTOCOLS.has(parsed.protocol);
}

function isMailtoAddressValid(raw: string): boolean {
  const afterScheme = raw.slice(MAILTO.length).split("?")[0] ?? "";
  const addresses = afterScheme
    .split(/[;,]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (addresses.length === 0) return false;
  return addresses.every((address) => {
    const at = address.lastIndexOf("@");
    if (at <= 0 || at === address.length - 1) return false;
    const domain = address.slice(at + 1);
    return !/\s/.test(address) && domain.includes(".");
  });
}

function matchesOwnDomain(url: string, ownDomains: readonly string[]): boolean {
  const afterScheme = url.slice(MAILTO.length).split("?")[0] ?? "";
  const addressDomains = afterScheme
    .split(/[;,]/)
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)
    .map((address) => address.slice(address.lastIndexOf("@") + 1));
  return ownDomains.some((domain) => {
    const normalized = domain.trim().toLowerCase().replace(/^@/, "");
    return normalized !== "" && addressDomains.includes(normalized);
  });
}

function hostOf(url: string): string | null {
  return parseUrl(url)?.hostname?.toLowerCase() ?? null;
}

/**
 * Rank a single link as an unsubscribe candidate. Returns `null` when the
 * link must not be offered, otherwise a rank from 1 (strong) to 4 (weak).
 */
export function rankUnsubscribeLink(
  link: MessageBodyLink,
  options: MessageBodyLinkOptions & {
    inBlockQuote?: boolean;
    isForwardedMessage?: boolean;
  } = {},
): number | null {
  const {
    ownOrigins = [],
    ownDomains = [],
    excludedHosts = [],
    inBlockQuote = false,
    isForwardedMessage = false,
  } = options;
  const text = link.text ?? "";
  const url = link.url ?? "";
  const context = link.context ?? "";
  if (!url) return null;
  if (isForwardedMessage || inBlockQuote) return null;
  if (!isAllowedUnsubscribeUrl(url)) return null;

  const origin = (() => {
    const urlOrigin = parseUrl(url)?.origin;
    return ownOrigins.find(
      (entry) => entry && urlOrigin && parseUrl(entry)?.origin === urlOrigin,
    );
  })();
  if (origin) return null;

  const host = hostOf(url);
  if (host && excludedHosts.some((entry) => entry.toLowerCase() === host))
    return null;

  if (url.toLowerCase().startsWith(MAILTO)) {
    if (matchesOwnDomain(url, ownDomains)) return null;
    if (!isMailtoAddressValid(url)) return null;
  }

  if (
    hasUnsubscribeWording(text) ||
    hasUnsubscribeWording(url) ||
    NEWS_SUBSCRIPTIONS.test(url) ||
    (context.length > 0 && OPENED_NEWSLETTER_CONTEXT.test(context))
  )
    return 1;
  if (hasUnsubscribeContext(context)) return 2;
  if (hasSettingsWording(text)) return 3;
  if (hasOptOutContext(context)) return 4;
  return null;
}

const BLOCK_TAGS =
  /^(ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|DIV|DL|FIELDSET|FIGCAPTION|FIGURE|FOOTER|FORM|H[1-6]|HEADER|LI|MAIN|NAV|OL|P|PRE|SECTION|TABLE|TR|UL)$/;

/** Flatten the body into lines so header-style phrases match on their own row. */
function formattedBodyText(body: Element): string {
  const parts: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      parts.push(node.textContent ?? "");
      return;
    }
    if (node.nodeType !== 1) return;
    const element = node as Element;
    const block = BLOCK_TAGS.test(element.tagName) || element.tagName === "BR";
    if (block) parts.push("\n");
    for (const child of Array.from(node.childNodes)) walk(child);
    if (block) parts.push("\n");
  };
  walk(body);
  return parts
    .join("")
    .replace(/[\t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n");
}

const CONTEXT_BLOCK_SELECTOR = "p, li, td, div, section, article, footer";

/**
 * Text around an anchor, bounded by its neighbouring anchors in the same
 * block. Bounding at the previous/next anchor keeps one footer instruction
 * from leaking onto an unrelated link in the same paragraph (for example a
 * privacy-policy link after an "unsubscribe here" link). When the anchor is
 * the only one in its block this returns the whole block, as before.
 */
function surroundingContext(root: ParentNode, anchor: Element): string {
  const block =
    anchor.closest(CONTEXT_BLOCK_SELECTOR) ?? anchor.parentElement ?? null;
  const source: ParentNode = block ?? root;
  let text = "";
  const spans: Array<{ anchor: Element; start: number; end: number }> = [];
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      text += node.textContent ?? "";
      return;
    }
    if (node.nodeType !== 1) return;
    const element = node as Element;
    if (element.tagName === "A") {
      const start = text.length;
      for (const child of Array.from(node.childNodes)) walk(child);
      spans.push({ anchor: element, start, end: text.length });
      return;
    }
    for (const child of Array.from(node.childNodes)) walk(child);
  };
  for (const child of Array.from(source.childNodes)) walk(child);

  const index = spans.findIndex((entry) => entry.anchor === anchor);
  if (index === -1) return "";
  const start = index > 0 ? spans[index - 1]!.end : 0;
  const end = index < spans.length - 1 ? spans[index + 1]!.start : text.length;
  return text.slice(start, end).replace(/\s+/g, " ").trim().slice(0, 400);
}

/**
 * Walk every anchor in the message HTML and return the links plus the best
 * unsubscribe candidate. Invalid URLs are dropped; anchors with no text fall
 * back to their first image's alt text.
 */
import {
  detectAnchorAction,
  detectLdJsonAction,
  detectMicrodataAction,
  type DetectedMessageAction,
} from "../../lib/detect-message-actions";

function ldJsonBlocks(body: ParentNode, html: string): string[] {
  const fromDom = Array.from(
    body.querySelectorAll<HTMLScriptElement>(
      'script[type="application/ld+json"]',
    ),
  )
    .map((node) => node.textContent ?? "")
    .filter(Boolean);
  if (fromDom.length) return fromDom;
  const blocks: string[] = [];
  const pattern =
    /<script\b[^>]*\btype\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  for (const match of html.matchAll(pattern)) {
    const text = match[1];
    if (text && text.trim()) blocks.push(text);
  }
  return blocks;
}

export function analyzeMessageBodyLinks(
  html: string,
  options: MessageBodyLinkOptions = {},
): MessageBodyLinkAnalysis {
  const empty: MessageBodyLinkAnalysis = {
    unsubscribeLink: null,
    links: [],
    actions: [],
  };
  if (!html || typeof DOMParser === "undefined") return empty;
  const parsed = new DOMParser().parseFromString(html, "text/html");
  if (!parsed.body) return empty;

  const forwarded = FORWARDED_MESSAGE.test(formattedBodyText(parsed.body));
  const quotedAnchors = new Set(parsed.body.querySelectorAll("blockquote a"));
  const links: MessageBodyLink[] = [];
  const actions: DetectedMessageAction[] = [];
  const seenActions = new Set<string>();
  let best: RankedUnsubscribeLink | null = null;

  for (const anchor of Array.from(parsed.body.querySelectorAll("a"))) {
    const href = anchor.getAttribute("href");
    if (typeof href !== "string" || !href.trim()) continue;
    if (!parseUrl(href)) continue;
    let text = (anchor.textContent ?? "").replace(/\s+/g, " ").trim();
    if (!text)
      text = (anchor.querySelector("img")?.getAttribute("alt") ?? "").trim();
    const link: MessageBodyLink = {
      text,
      url: href,
      context: surroundingContext(parsed.body, anchor),
    };
    const rank = rankUnsubscribeLink(link, {
      ...options,
      inBlockQuote: quotedAnchors.has(anchor),
      isForwardedMessage: forwarded,
    });
    if (rank !== null && (best === null || rank <= best.rank))
      best = { ...link, rank };
    links.push(link);
    const action = detectAnchorAction(href, text);
    if (action) {
      const key = `${action.text}\u0000${action.url}`;
      if (!seenActions.has(key)) {
        seenActions.add(key);
        actions.push(action);
      }
    }
  }
  for (const block of ldJsonBlocks(parsed.body, html)) {
    const action = detectLdJsonAction(block);
    if (!action) continue;
    const key = `${action.text}\u0000${action.url}`;
    if (!seenActions.has(key)) {
      seenActions.add(key);
      actions.push(action);
    }
  }
  for (;;) {
    const action = detectMicrodataAction(parsed.body);
    if (!action) break;
    const key = `${action.text}\u0000${action.url}`;
    if (!seenActions.has(key)) {
      seenActions.add(key);
      actions.push(action);
    }
  }
  return { unsubscribeLink: best, links, actions };
}

export function findUnsubscribeLink(
  html: string,
  options: MessageBodyLinkOptions = {},
): RankedUnsubscribeLink | null {
  return analyzeMessageBodyLinks(html, options).unsubscribeLink;
}
