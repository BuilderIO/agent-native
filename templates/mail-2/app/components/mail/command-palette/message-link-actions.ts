import {
  classifyMessageLinkAction,
  PALETTE_LINK_MODE,
} from "../../../lib/link-action-rules";
import type { OpenLink } from "./open-link-chooser";

export function detectLinkAction(link: OpenLink): string | null {
  return classifyMessageLinkAction(link.url, link.text, PALETTE_LINK_MODE);
}

export function splitLinkActions(links: readonly OpenLink[]): {
  actions: OpenLink[];
  links: OpenLink[];
} {
  const actions: OpenLink[] = [];
  const remaining: OpenLink[] = [];
  for (const link of links) {
    const label = detectLinkAction(link);
    if (label) {
      actions.push({ text: label, url: link.url });
    } else {
      remaining.push(link);
    }
  }
  return { actions, links: remaining };
}
