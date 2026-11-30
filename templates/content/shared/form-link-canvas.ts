import {
  CLIP_EMBED_BLOCK_TYPE,
  CLIP_EMBED_TAG,
  readClipEmbedData,
} from "./clip-embed-block";
import { embedsInBody } from "./embeds-in-body";
import { formQuestionTagPropertyId } from "./form-canvas";
import { FORM_QUESTION_BLOCK_TYPE } from "./form-question-block";
import { LINK_CARD_BLOCK_TYPE, readLinkCardData } from "./link-card-block";
import { docToNfm, nfmToDoc, type PMMark, type PMNode } from "./nfm";
import { parseRegistryBlockData } from "./nfm-registry";
import { pageIdFromHref } from "./page-links-in-body";
import {
  privateMediaIdFromSrc,
  privateMediaIdsInContent,
} from "./private-media";

const SHOWN_REGISTRY_BLOCKS: ReadonlySet<string> = new Set([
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
const MEDIA_NODES: ReadonlySet<string> = new Set(["image", "video", "audio"]);
const ATOM_LINK_ATTRS = ["url", "href", "src"] as const;
const SHOWN_BLOCK_ATOM_ATTRS: ReadonlySet<string> = new Set([
  "title",
  "alt",
  "url",
  "href",
  "src",
  "latex",
]);
const OUTSIDE_SCHEMES: ReadonlySet<string> = new Set([
  "http:",
  "https:",
  "mailto:",
  "tel:",
]);

export function pointsIntoContent(
  value: unknown,
  appOrigin: string | null,
): boolean {
  if (typeof value !== "string" || !value.trim()) return false;
  const href = value.trim();
  if (pageIdFromHref(href) !== null || !URL.canParse(href)) return true;
  const url = new URL(href);
  return !OUTSIDE_SCHEMES.has(url.protocol) || url.origin === appOrigin;
}

interface LinkCanvasRules {
  asked: ReadonlySet<string>;
  appOrigin: string | null;
  registryShown: ReadonlyMap<string, boolean>;
}

function atomTag(node: PMNode): string {
  const tagName: unknown = node.attrs?.tagName;
  return typeof tagName === "string" ? tagName : "";
}

function atomAttrs(node: PMNode): Record<string, unknown> {
  const json: unknown = node.attrs?.attrsJson;
  if (typeof json !== "string" || !json) return {};
  const parsed: unknown = JSON.parse(json);
  return parsed && typeof parsed === "object"
    ? (parsed as Record<string, unknown>)
    : {};
}

function atomPointsIntoContent(node: PMNode, appOrigin: string | null) {
  const attrs = atomAttrs(node);
  return ATOM_LINK_ATTRS.some((name) =>
    pointsIntoContent(attrs[name], appOrigin),
  );
}

function registryKey(blockType: string, raw: string) {
  return `${blockType}\u0000${raw}`;
}

function walk(node: PMNode, visit: (node: PMNode) => void) {
  visit(node);
  for (const child of node.content ?? []) walk(child, visit);
}

async function registryBlockShown(
  blockType: string,
  raw: string,
  appOrigin: string | null,
): Promise<boolean> {
  const parsed = await parseRegistryBlockData(raw).then(
    (block) => ({ readable: true as const, block }),
    (error: unknown) => ({ readable: false as const, error }),
  );
  if (!parsed.readable || parsed.block?.type !== blockType) return false;
  if (blockType === CLIP_EMBED_BLOCK_TYPE) {
    return readClipEmbedData(parsed.block.data) !== null;
  }
  const card = readLinkCardData(parsed.block.data);
  return card !== null && !pointsIntoContent(card.url, appOrigin);
}

async function shownRegistryBlocks(
  doc: PMNode,
  appOrigin: string | null,
): Promise<Map<string, boolean>> {
  const blocks = new Map<string, { blockType: string; raw: string }>();
  walk(doc, (node) => {
    const blockType: unknown = node.attrs?.blockType;
    const raw: unknown = node.attrs?.__raw;
    if (
      node.type === "registryBlock" &&
      typeof blockType === "string" &&
      SHOWN_REGISTRY_BLOCKS.has(blockType) &&
      typeof raw === "string"
    ) {
      blocks.set(registryKey(blockType, raw), { blockType, raw });
    }
  });
  const verdicts = await Promise.all(
    [...blocks].map(
      async ([key, block]) =>
        [
          key,
          await registryBlockShown(block.blockType, block.raw, appOrigin),
        ] as const,
    ),
  );
  return new Map(verdicts);
}

function shownThroughLink(node: PMNode, rules: LinkCanvasRules): boolean {
  switch (node.type) {
    case "registryBlock": {
      const blockType: unknown = node.attrs?.blockType;
      const raw: unknown = node.attrs?.__raw;
      if (typeof blockType !== "string" || typeof raw !== "string") {
        return false;
      }
      if (blockType === FORM_QUESTION_BLOCK_TYPE) {
        const propertyId = formQuestionTagPropertyId(raw);
        return propertyId !== null && rules.asked.has(propertyId);
      }
      return rules.registryShown.get(registryKey(blockType, raw)) === true;
    }
    case "notionBlockAtom":
      return (
        !OTHER_PAGE_BLOCK_ATOMS.has(atomTag(node)) &&
        node.attrs?.__raw === undefined &&
        !atomPointsIntoContent(node, rules.appOrigin)
      );
    case "notionInlineAtom": {
      const tag = atomTag(node);
      return (
        (!tag.startsWith("mention-") || tag === "mention-date") &&
        !atomPointsIntoContent(node, rules.appOrigin)
      );
    }
    default:
      return !OTHER_PAGE_NODES.has(node.type);
  }
}

function shownMarks(
  marks: PMMark[],
  appOrigin: string | null,
): PMMark[] | null {
  let changed = false;
  const kept: PMMark[] = [];
  for (const mark of marks) {
    const href: unknown = mark.attrs?.href;
    if (!pointsIntoContent(href, appOrigin)) {
      kept.push(mark);
      continue;
    }
    changed = true;
    if (mark.type === "link") continue;
    const { href: _href, ...attrs } = mark.attrs ?? {};
    kept.push({ ...mark, attrs });
  }
  return changed ? kept : null;
}

function shownBlockAtomAttrs(node: PMNode): string | null {
  const attrs = atomAttrs(node);
  const names = Object.keys(attrs);
  if (names.every((name) => SHOWN_BLOCK_ATOM_ATTRS.has(name))) return null;
  return JSON.stringify(
    Object.fromEntries(
      names
        .filter((name) => SHOWN_BLOCK_ATOM_ATTRS.has(name))
        .map((name) => [name, attrs[name]]),
    ),
  );
}

function keepShownParts(node: PMNode, rules: LinkCanvasRules): boolean {
  let changed = false;
  if (node.marks) {
    const marks = shownMarks(node.marks, rules.appOrigin);
    if (marks) {
      changed = true;
      if (marks.length > 0) node.marks = marks;
      else delete node.marks;
    }
  }
  if (node.type === "notionBlockAtom") {
    const attrsJson = shownBlockAtomAttrs(node);
    if (attrsJson !== null) {
      changed = true;
      node.attrs = { ...node.attrs, attrsJson };
    }
  }
  return changed;
}

function dropHidden(node: PMNode, rules: LinkCanvasRules): boolean {
  if (!node.content) return false;
  let changed = false;
  const kept: PMNode[] = [];
  for (const child of node.content) {
    if (!shownThroughLink(child, rules)) {
      changed = true;
      continue;
    }
    if (keepShownParts(child, rules)) changed = true;
    if (dropHidden(child, rules)) changed = true;
    kept.push(child);
  }
  if (changed) node.content = kept;
  return changed;
}

export async function contentFormLinkCanvas(
  content: string,
  askedKeys: Iterable<string>,
  appOrigin: string | null,
): Promise<string> {
  const doc = nfmToDoc(content);
  const rules: LinkCanvasRules = {
    asked: new Set(askedKeys),
    appOrigin,
    registryShown: await shownRegistryBlocks(doc, appOrigin),
  };
  return dropHidden(doc, rules) ? docToNfm(doc) : content;
}

function mediaSrc(node: PMNode): string | null {
  const src: unknown = node.attrs?.src;
  return MEDIA_NODES.has(node.type) && typeof src === "string" ? src : null;
}

export function contentFormCanvasMediaIds(content: string): string[] {
  const ids = new Set<string>();
  walk(nfmToDoc(content), (node) => {
    const src = mediaSrc(node);
    const id = src === null ? null : privateMediaIdFromSrc(src);
    if (id) ids.add(id);
  });
  return [...ids];
}

function dropUngrantedMedia(
  node: PMNode,
  granted: ReadonlySet<string>,
): boolean {
  if (!node.content) return false;
  let changed = false;
  const kept: PMNode[] = [];
  for (const child of node.content) {
    const src = mediaSrc(child);
    if (
      src !== null &&
      !granted.has(src) &&
      privateMediaIdsInContent(src).size > 0
    ) {
      changed = true;
      continue;
    }
    if (dropUngrantedMedia(child, granted)) changed = true;
    kept.push(child);
  }
  if (changed) node.content = kept;
  return changed;
}

export function withoutUngrantedContentFormMedia(
  content: string,
  grantedSrcs: Iterable<string>,
): string {
  const doc = nfmToDoc(content);
  return dropUngrantedMedia(doc, new Set(grantedSrcs))
    ? docToNfm(doc)
    : content;
}

export async function contentFormCanvasClips(
  content: string,
): Promise<Set<string>> {
  const { found } = await embedsInBody(content, {
    tag: CLIP_EMBED_TAG,
    blockType: CLIP_EMBED_BLOCK_TYPE,
    read: readClipEmbedData,
  });
  return new Set(found.map((clip) => clip.recordingId));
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
  const doc = nfmToDoc(content);
  const replaced: PMNode[] = [];
  walk(doc, (node) => {
    const src = mediaSrc(node);
    const url = src === null ? undefined : urls.get(src);
    if (url === undefined) return;
    node.attrs = { ...node.attrs, src: url };
    replaced.push(node);
  });
  return replaced.length > 0 ? docToNfm(doc) : content;
}
