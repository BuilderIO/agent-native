import {
  standInWikiLinks,
  type WikiLink,
  wikiLinkText,
  type WrittenWikiLink,
} from "./import/wiki-links.js";
import {
  escapeGfmPipes,
  nfmToDoc,
  type PMNode,
  serializeInlineNode,
} from "./nfm.js";

export interface MarkdownWikiLinks {
  markdown: string;
  links: WikiLink[];
}

const INLINE_TAG_RE = /<\/?[A-Za-z][^<>]*>/g;

export function wikiLinksInMarkdown(
  markdown: string,
  href: (link: WikiLink) => string,
): MarkdownWikiLinks {
  const wiki = standInWikiLinks(markdown);
  if (!wiki) return { markdown, links: [] };
  const inTags = new Set<WrittenWikiLink | string>();
  for (const tag of wiki.text.matchAll(INLINE_TAG_RE)) {
    for (const piece of wiki.pieces(tag[0])) inTags.add(piece);
  }
  const plain = new Map<WrittenWikiLink, { inCell: boolean }>();
  const visit = (node: PMNode, inCode: boolean, inCell: boolean) => {
    const code = inCode || node.type === "codeBlock";
    const cell =
      inCell || node.type === "tableCell" || node.type === "tableHeader";
    if (
      node.type === "text" &&
      !code &&
      !node.marks?.some((mark) => mark.type === "link" || mark.type === "code")
    ) {
      for (const piece of wiki.pieces(node.text ?? "")) {
        if (
          typeof piece === "object" &&
          !piece.link.image &&
          !inTags.has(piece)
        ) {
          plain.set(piece, { inCell: cell });
        }
      }
    }
    for (const child of node.content ?? []) visit(child, code, cell);
  };
  for (const node of nfmToDoc(wiki.text).content) visit(node, false, false);

  const links: WikiLink[] = [];
  const written = wiki.rewrite(wiki.text, (found) => {
    const place = plain.get(found);
    if (!place) return found.written;
    links.push(found.link);
    const link = serializeInlineNode(
      {
        type: "text",
        text: wikiLinkText(found.link),
        marks: [{ type: "link", attrs: { href: href(found.link) } }],
      },
      true,
    );
    return place.inCell ? escapeGfmPipes(link) : link;
  });
  return { markdown: written, links };
}
