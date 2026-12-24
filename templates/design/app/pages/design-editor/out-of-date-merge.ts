import { ensureCodeLayerNodeIdsInHtml } from "@shared/code-layer";

export interface ReplacedNode {
  id: string;
  label: string;
}

export type OutOfDateMerge =
  | { content: string; replaced: ReplacedNode[]; blocked?: undefined }
  | {
      blocked:
        | "local-delete"
        | "local-duplicate"
        | "page-conflict"
        | "newer-change";
    };

const NODE_ID_ATTRIBUTE = "data-agent-native-node-id";
const NODE_SELECTOR = `[${NODE_ID_ATTRIBUTE}]`;
const CHILD_REF = "child-ref";
// Parsed HTML can never land in this namespace, so authored tags cannot collide.
const REF_NAMESPACE = "urn:agent-native";

const parseHtml = (html: string) =>
  new DOMParser().parseFromString(html, "text/html");

function markupWithoutIds(el: Element) {
  const copy = el.cloneNode(true) as Element;
  copy.removeAttribute(NODE_ID_ATTRIBUTE);
  for (const child of copy.querySelectorAll(NODE_SELECTOR)) {
    child.removeAttribute(NODE_ID_ATTRIBUTE);
  }
  return copy.outerHTML;
}

// Maps each element's markup, ignoring ids, to its position, if unique.
function indexMarkup(html: string, includes: (el: Element) => boolean) {
  const elements = [...parseHtml(html).querySelectorAll("*")];
  const positions = new Map<string, number>();
  const repeated = new Set<string>();
  elements.forEach((el, position) => {
    if (!includes(el)) return;
    const markup = markupWithoutIds(el);
    if (positions.has(markup)) repeated.add(markup);
    else positions.set(markup, position);
  });
  for (const markup of repeated) positions.delete(markup);
  return { elements, positions, repeated };
}

// Generated ids depend on source offsets, so an earlier change in the newer HTML
// would otherwise rename elements nobody touched. Returns the ids of elements
// whose identical twins make that match a guess.
function keepBaseIds(
  newerDoc: Document,
  newer: string,
  baseDoc: Document,
  base: string,
) {
  const newerElements = newerDoc.querySelectorAll("*");
  const baseElements = baseDoc.querySelectorAll("*");
  const untagged = (el: Element) => !el.hasAttribute(NODE_ID_ATTRIBUTE);
  const baseRaw = indexMarkup(base, untagged);
  // A newer frame may carry ids of its own, derived from shifted offsets.
  const newerRaw = indexMarkup(newer, () => true);
  const idAt = (position: number) =>
    baseElements[position]?.getAttribute(NODE_ID_ATTRIBUTE);
  for (const [markup, position] of newerRaw.positions) {
    const basePosition = baseRaw.positions.get(markup);
    if (basePosition === undefined) continue;
    const id = idAt(basePosition);
    if (id) newerElements[position]?.setAttribute(NODE_ID_ATTRIBUTE, id);
  }
  const ambiguous = new Set<string>();
  if (newer === base) return ambiguous;
  baseRaw.elements.forEach((el, position) => {
    if (!untagged(el)) return;
    const markup = markupWithoutIds(el);
    if (!baseRaw.repeated.has(markup) && !newerRaw.repeated.has(markup)) return;
    const id = idAt(position);
    if (id) ambiguous.add(id);
  });
  return ambiguous;
}

function nodesById(doc: Document) {
  const elements = [...doc.querySelectorAll(NODE_SELECTOR)];
  const nodes = new Map<string, Element>();
  for (const el of elements) {
    const id = el.getAttribute(NODE_ID_ATTRIBUTE);
    if (id) nodes.set(id, el);
  }
  return { doc, nodes, count: elements.length };
}

// Tagged descendants are compared and merged on their own, so a wrapper is not
// edited just because something inside it is.
function ownContent(el: Element): Element {
  const shell = el.cloneNode(true) as Element;
  for (const child of shell.querySelectorAll(NODE_SELECTOR)) {
    const ref = shell.ownerDocument.createElementNS(REF_NAMESPACE, CHILD_REF);
    ref.setAttribute("data-id", child.getAttribute(NODE_ID_ATTRIBUTE) ?? "");
    child.replaceWith(ref);
  }
  return shell;
}

const childRefs = (content: Element) => [
  ...content.getElementsByTagNameNS(REF_NAMESPACE, CHILD_REF),
];

const childIds = (content: Element) =>
  childRefs(content).map((ref) => ref.getAttribute("data-id") ?? "");

const parentId = (el: Element | undefined) =>
  el?.parentElement?.closest(NODE_SELECTOR)?.getAttribute(NODE_ID_ATTRIBUTE);

function fillRefs(content: Element, nodes: Map<string, Element>) {
  for (const ref of childRefs(content)) {
    const child = nodes.get(ref.getAttribute("data-id") ?? "");
    if (child) ref.replaceWith(child);
    else ref.remove();
  }
}

export function mergeLocalEditOverNewerFrame({
  base,
  local,
  newer,
  fileId,
}: {
  fileId: string;
  base: string;
  local: string;
  newer: string;
}): OutOfDateMerge {
  // A canonical local edit carries ids that legacy base and server HTML may lack.
  // The ids are derived from the file, so all sides must name the same one.
  const stamp = (html: string) =>
    ensureCodeLayerNodeIdsInHtml(html, {
      source: { kind: "design-file", fileId },
    });
  const localIsCanonical = !stamp(local).changed;
  const prepare = (html: string) =>
    localIsCanonical ? stamp(html).content : html;
  const baseParsed = nodesById(parseHtml(prepare(base)));
  const localParsed = nodesById(parseHtml(local));
  // Added and removed nodes cannot be placed onto the newer frame by id.
  if ([...baseParsed.nodes.keys()].some((id) => !localParsed.nodes.has(id))) {
    return { blocked: "local-delete" };
  }
  if (
    localParsed.count > baseParsed.count ||
    localParsed.nodes.size > baseParsed.nodes.size
  ) {
    return { blocked: "local-duplicate" };
  }
  const newerDoc = parseHtml(prepare(newer));
  const ambiguous = localIsCanonical
    ? keepBaseIds(newerDoc, newer, baseParsed.doc, base)
    : new Set<string>();
  const newerParsed = nodesById(newerDoc);
  // Page-wide edits (styles, untagged markup) have no id to merge them by.
  const basePage = ownContent(baseParsed.doc.documentElement).outerHTML;
  const localPage = ownContent(localParsed.doc.documentElement);
  const newerPage = ownContent(newerParsed.doc.documentElement).outerHTML;
  const pageEdited =
    localPage.outerHTML !== basePage && localPage.outerHTML !== newerPage;
  if (pageEdited && newerPage !== basePage) {
    return { blocked: "page-conflict" };
  }
  const replaced: ReplacedNode[] = [];
  // Read before the loop below starts moving the newer elements around.
  const newerParents = new Map(
    [...newerParsed.nodes].map(([id, el]) => [id, parentId(el)]),
  );
  for (const [id, baseEl] of baseParsed.nodes) {
    const baseOwn = ownContent(baseEl);
    const localEl = localParsed.nodes.get(id);
    if (!localEl) return { blocked: "local-delete" };
    const localOwn = ownContent(localEl);
    if (localOwn.outerHTML === baseOwn.outerHTML) continue;
    if (ambiguous.has(id)) return { blocked: "newer-change" };
    let target = newerParsed.nodes.get(id);
    if (!target) return { blocked: "newer-change" };
    const newerOwn = ownContent(target);
    const conflicts = (read: (el: Element) => string | null) =>
      read(newerOwn) !== read(baseOwn) && read(newerOwn) !== read(localOwn);
    let overwrote = false;

    if (localOwn.tagName !== baseOwn.tagName) {
      overwrote = conflicts((el) => el.tagName);
      const renamed = newerParsed.doc.importNode(localEl, false);
      for (const { name } of [...renamed.attributes]) {
        renamed.removeAttribute(name);
      }
      for (const { name, value } of [...target.attributes]) {
        renamed.setAttribute(name, value);
      }
      renamed.append(...target.childNodes);
      target.replaceWith(renamed);
      newerParsed.nodes.set(id, (target = renamed));
    }
    for (const name of new Set(
      [...baseOwn.attributes, ...localOwn.attributes].map((attr) => attr.name),
    )) {
      const value = localOwn.getAttribute(name);
      if (value === baseOwn.getAttribute(name)) continue;
      overwrote ||= conflicts((el) => el.getAttribute(name));
      if (value === null) target.removeAttribute(name);
      else target.setAttribute(name, value);
    }
    if (localOwn.innerHTML !== baseOwn.innerHTML) {
      overwrote ||= conflicts((el) => el.innerHTML);
      // Writing the local content here would drop children only the newer frame has.
      const baseChildren = childIds(baseOwn);
      if (childIds(newerOwn).some((child) => !baseChildren.includes(child))) {
        return { blocked: "newer-change" };
      }
      // Placing a child the newer frame moved elsewhere would move it back.
      const movedAway = childIds(localOwn).some((child) => {
        const parent = newerParents.get(child);
        return (
          newerParents.has(child) &&
          parent !== id &&
          parent !== parentId(baseParsed.nodes.get(child))
        );
      });
      if (movedAway) return { blocked: "newer-change" };
      const content = newerParsed.doc.importNode(localOwn, true);
      fillRefs(content, newerParsed.nodes);
      target.replaceChildren(...content.childNodes);
    }
    if (overwrote) {
      replaced.push({
        id,
        label:
          target.getAttribute("data-name") ??
          target.getAttribute("aria-label") ??
          target.tagName.toLowerCase(),
      });
    }
  }
  if (pageEdited) {
    const page = newerParsed.doc.importNode(localPage, true);
    fillRefs(page, newerParsed.nodes);
    const root = newerParsed.doc.documentElement;
    for (const { name } of [...root.attributes]) root.removeAttribute(name);
    for (const { name, value } of [...page.attributes]) {
      root.setAttribute(name, value);
    }
    root.replaceChildren(...page.childNodes);
  }
  // Comments can sit outside <html>, so every top-level node is written back.
  const content = Array.from(newerParsed.doc.childNodes, (node) =>
    node === newerParsed.doc.documentElement
      ? newerParsed.doc.documentElement.outerHTML
      : new XMLSerializer().serializeToString(node),
  ).join("\n");
  return {
    content,
    replaced,
  };
}
