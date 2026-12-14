import type { PageView } from "../../shared/page-view.js";
import {
  privateMediaIdsInContent,
  privateMediaPath,
} from "../../shared/private-media.js";
import { boundPrivateMediaAgentLinks } from "./private-media-agent-links.js";

/**
 * The most characters of JSON one result view answer carries: core's
 * RESULT_VIEW_DATA_MAX_CHARS, which core does not export. An answer this size
 * or smaller reaches the view as it is, uncut by core.
 */
export const PAGE_VIEW_MAX_CHARS = 100_000;

/** The most of its title, or of its icon, a page too long to send whole keeps. */
const HEADING_MAX_CHARS = 10_000;

const jsonSize = (value: unknown): number => JSON.stringify(value).length;

/**
 * What a page shown in a chat draws: its id, title, icon and body, with
 * expiring links to the private images bound to it. The caller must already
 * have checked that the reader can read the page.
 */
export async function pageViewWithMediaLinks(
  page: Omit<PageView, "privateMediaLinks">,
): Promise<PageView> {
  const links = await boundPrivateMediaAgentLinks({
    documentId: page.id,
    mediaIds: privateMediaIdsInContent(page.content),
  });
  return links
    ? {
        ...page,
        privateMediaLinks: { expiresAt: links.expiresAt, links: links.links },
      }
    : page;
}

/** `end`, or one less when `end` would split a surrogate pair. */
function wholeCharacters(value: string, end: number): number {
  const last = value.charCodeAt(end - 1);
  const next = value.charCodeAt(end);
  return last >= 0xd800 && last <= 0xdbff && next >= 0xdc00 && next <= 0xdfff
    ? end - 1
    : end;
}

/**
 * The page as both create-document's answer and get-page-view carry it, in at
 * most `maxChars` of JSON. A page too long to send whole first keeps no more
 * than HEADING_MAX_CHARS of its title and drops a longer icon. Then the body
 * keeps its start, up to a line break in its second half, and only the links
 * for the images that start still shows. A cut page says where its body stops
 * in `contentPage.nextOffset`, which the view reads as "the rest is in
 * Content". Throws when even the id alone is too long to send.
 */
export function fitPageView(
  page: PageView,
  maxChars = PAGE_VIEW_MAX_CHARS,
): PageView {
  if (jsonSize(page) <= maxChars) return page;
  const head: PageView = {
    ...page,
    title: page.title.slice(
      0,
      wholeCharacters(
        page.title,
        Math.min(page.title.length, HEADING_MAX_CHARS),
      ),
    ),
    ...(typeof page.icon === "string" && page.icon.length > HEADING_MAX_CHARS
      ? { icon: null }
      : {}),
  };
  if (jsonSize(head) <= maxChars) return head;
  const body = page.content;
  const links = page.privateMediaLinks;
  const cutAt = (end: number): PageView => {
    const content = body.slice(0, end);
    const cut: PageView = {
      ...head,
      content,
      contentPage: { nextOffset: end },
    };
    if (!links) return cut;
    const shown = new Set(
      [...privateMediaIdsInContent(content)].map(privateMediaPath),
    );
    return {
      ...cut,
      privateMediaLinks: {
        ...links,
        links: links.links.filter((link) => shown.has(link.src)),
      },
    };
  };
  if (jsonSize(cutAt(0)) > maxChars) {
    throw new Error(
      `Page "${page.id.slice(0, 64)}" has an id too long to show in a chat.`,
    );
  }
  let low = 0;
  let high = body.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    const end = wholeCharacters(body, middle);
    if (jsonSize(cutAt(end)) <= maxChars) low = middle;
    else high = middle - 1;
  }
  const end = wholeCharacters(body, low);
  const lineBreak = body.lastIndexOf("\n", end - 1);
  return cutAt(lineBreak > end / 2 ? lineBreak : end);
}
