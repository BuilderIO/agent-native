import { find } from "linkifyjs";

import type { InboxThreadMessage } from "../../../../shared/thread-detail";
import { splitLinkActions } from "./message-link-actions";
import type { OpenLink } from "./open-link-chooser";

const UNSAFE_MARKUP = "script, style, template, [hidden], [aria-hidden='true']";
const HIDDEN_STYLE = '[style*="display:none" i], [style*="display: none" i]';

function webUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch {
    // Relative or malformed addresses have no trusted base inside an email.
  }
  return null;
}

function anchorLinks(html: string): OpenLink[] {
  const links: OpenLink[] = [];
  const template = document.createElement("template");
  template.innerHTML = html;
  template.content.querySelectorAll(UNSAFE_MARKUP).forEach((element) => {
    element.remove();
  });
  for (const anchor of template.content.querySelectorAll("a[href]")) {
    const text = anchor.textContent.trim();
    const url = webUrl(anchor.getAttribute("href"));
    if (!text || !url || anchor.closest(HIDDEN_STYLE)) continue;
    links.push({ text, url });
  }
  return links;
}

function plainTextLinks(text: string): OpenLink[] {
  const links: OpenLink[] = [];
  for (const match of find(text)) {
    const url = webUrl(match.href);
    if (url) links.push({ text: match.value, url });
  }
  return links;
}

/** The web links carried by one focused message, hidden and unsafe markup removed. */
export function messageOpenLinks(message: InboxThreadMessage): OpenLink[] {
  const links: OpenLink[] = [];
  if (message.untrustedBodyHtml && typeof document !== "undefined")
    links.push(...anchorLinks(message.untrustedBodyHtml));
  links.push(...plainTextLinks(message.bodyText));
  return links;
}

export interface MessageOpenCandidates {
  actions: OpenLink[];
  links: OpenLink[];
}

/**
 * The Open chooser's candidates for one focused message: detected reading-pane actions first, then
 * the anchors that stay ordinary links, then plain-text URLs. Detected actions leave the link list
 * so a classified anchor is never offered twice.
 */
export function messageOpenCandidates(
  message: InboxThreadMessage,
): MessageOpenCandidates {
  const anchors: OpenLink[] = [];
  if (message.untrustedBodyHtml && typeof document !== "undefined")
    anchors.push(...anchorLinks(message.untrustedBodyHtml));
  const { actions, links } = splitLinkActions(anchors);
  // A classified anchor is offered as its named action. The same address can
  // also appear in the plain-text body, where it would read as an ordinary
  // link and, because the action label replaces the anchor title, slip past
  // the chooser's url-and-title dedupe. Text candidates already carried by an
  // action drop out so the destination is offered once.
  const classified = new Set(actions.map((action) => action.url));
  const textLinks = plainTextLinks(message.bodyText).filter(
    (link) => !classified.has(link.url),
  );
  return { actions, links: [...links, ...textLinks] };
}
