import {
  matchWikiLink,
  type WikiLink,
  type WikiLinkIndex,
  wikiLinkIndex,
  wikiLinkNames,
} from "../../shared/import/wiki-links.js";
import { pendingWikiHref } from "../../shared/wiki-link-href.js";
import { wikiLinksInMarkdown } from "../../shared/wiki-links-in-markdown.js";
import type { getDb } from "../db/index.js";
import { existingWikiPages } from "./wiki-link-targets.js";

export async function markdownWithWikiLinks(
  db: ReturnType<typeof getDb>,
  spaceId: string | null,
  texts: readonly string[],
): Promise<string[]> {
  const index = wikiLinkIndex({
    notes: [],
    files: [],
    pages: await existingWikiPages(db, spaceId, wikiLinkNames(texts)),
  });
  return texts.map(
    (text) =>
      wikiLinksInMarkdown(text, (link) => wikiLinkHref(index, link)).markdown,
  );
}

function wikiLinkHref(index: WikiLinkIndex, link: WikiLink): string {
  const resolution = matchWikiLink(index, link, "");
  if (resolution.kind !== "page") {
    return pendingWikiHref(link.name, link.heading);
  }
  const fragment = link.heading ? `#${encodeURIComponent(link.heading)}` : "";
  return resolution.href + fragment;
}
