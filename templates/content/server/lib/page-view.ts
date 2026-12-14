import type { PageView } from "../../shared/page-view.js";
import { privateMediaIdsInContent } from "../../shared/private-media.js";
import { boundPrivateMediaAgentLinks } from "./private-media-agent-links.js";

/**
 * The most characters of JSON one result view answer carries: core's
 * RESULT_VIEW_DATA_MAX_CHARS, which core does not export.
 */
export const PAGE_VIEW_MAX_CHARS = 100_000;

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
 * The page cut the way core cuts a result view's answer: the body keeps its
 * start, up to a line break in its second half, so the whole answer fits in
 * `maxChars` of JSON. A cut page says where its body stops in
 * `contentPage.nextOffset`, which the view reads as "the rest is in Content".
 */
export function fitPageView(
  page: PageView,
  maxChars = PAGE_VIEW_MAX_CHARS,
): PageView {
  if (JSON.stringify(page).length <= maxChars) return page;
  const body = page.content;
  const cutAt = (end: number): PageView => ({
    ...page,
    content: body.slice(0, end),
    contentPage: { nextOffset: end },
  });
  let low = 0;
  let high = body.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    const end = wholeCharacters(body, middle);
    if (JSON.stringify(cutAt(end)).length <= maxChars) low = middle;
    else high = middle - 1;
  }
  const end = wholeCharacters(body, low);
  const lineBreak = body.lastIndexOf("\n", end - 1);
  return cutAt(lineBreak > end / 2 ? lineBreak : end);
}
