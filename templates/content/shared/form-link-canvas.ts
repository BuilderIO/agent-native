import {
  CLIP_EMBED_BLOCK_TYPE,
  clipEmbedRecordingIdFromRaw,
} from "./clip-embed-block";
import { formQuestionTagPropertyId } from "./form-canvas";
import { FORM_QUESTION_BLOCK_TYPE } from "./form-question-block";
import { LINK_CARD_BLOCK_TYPE } from "./link-card-block";
import { docToNfm, nfmToDoc, type PMNode } from "./nfm";
import { replacePrivateMediaLinks } from "./private-media";

const LINK_REGISTRY_BLOCKS: ReadonlySet<string> = new Set([
  CLIP_EMBED_BLOCK_TYPE,
  LINK_CARD_BLOCK_TYPE,
]);
const OTHER_PAGE_BLOCK_ATOMS: ReadonlySet<string> = new Set([
  "page",
  "database",
  "unknown",
]);
const OTHER_PAGE_NODES: ReadonlySet<string> = new Set([
  "contentReference",
  "notionSyncedBlock",
  "localMdxComponent",
]);

function atomTag(node: PMNode): string {
  const tagName: unknown = node.attrs?.tagName;
  return typeof tagName === "string" ? tagName : "";
}

function shownThroughLink(node: PMNode, asked: ReadonlySet<string>): boolean {
  switch (node.type) {
    case "registryBlock": {
      const blockType: unknown = node.attrs?.blockType;
      const raw: unknown = node.attrs?.__raw;
      if (blockType === FORM_QUESTION_BLOCK_TYPE) {
        const propertyId =
          typeof raw === "string" ? formQuestionTagPropertyId(raw) : null;
        return propertyId !== null && asked.has(propertyId);
      }
      return (
        typeof blockType === "string" && LINK_REGISTRY_BLOCKS.has(blockType)
      );
    }
    case "notionBlockAtom":
      return (
        !OTHER_PAGE_BLOCK_ATOMS.has(atomTag(node)) &&
        node.attrs?.__raw === undefined
      );
    case "notionInlineAtom": {
      const tag = atomTag(node);
      return !tag.startsWith("mention-") || tag === "mention-date";
    }
    default:
      return !OTHER_PAGE_NODES.has(node.type);
  }
}

function dropHidden(node: PMNode, asked: ReadonlySet<string>): boolean {
  if (!node.content) return false;
  let dropped = false;
  const kept: PMNode[] = [];
  for (const child of node.content) {
    if (!shownThroughLink(child, asked)) {
      dropped = true;
      continue;
    }
    if (dropHidden(child, asked)) dropped = true;
    kept.push(child);
  }
  if (dropped) node.content = kept;
  return dropped;
}

export function contentFormLinkCanvas(
  content: string,
  askedKeys: Iterable<string>,
): string {
  const doc = nfmToDoc(content);
  return dropHidden(doc, new Set(askedKeys)) ? docToNfm(doc) : content;
}

function collectClipRecordings(node: PMNode, found: Set<string>) {
  if (
    node.type === "registryBlock" &&
    node.attrs?.blockType === CLIP_EMBED_BLOCK_TYPE
  ) {
    const recordingId = clipEmbedRecordingIdFromRaw(node.attrs.__raw);
    if (recordingId) found.add(recordingId);
  }
  for (const child of node.content ?? []) collectClipRecordings(child, found);
}

export function contentFormCanvasClips(content: string): Set<string> {
  const found = new Set<string>();
  collectClipRecordings(nfmToDoc(content), found);
  return found;
}

export interface ContentFormMediaLink {
  src: string;
  url: string;
}

export function withContentFormMediaLinks(
  content: string,
  links: readonly ContentFormMediaLink[],
): string {
  if (links.length === 0) return content;
  const urls = new Map(links.map((link) => [link.src, link.url]));
  return replacePrivateMediaLinks(
    content,
    (_id, link) => urls.get(link) ?? link,
  );
}
