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
const CHILD_REF = "agent-native-ref";

function nodesById(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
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
    const ref = shell.ownerDocument.createElement(CHILD_REF);
    ref.setAttribute("data-id", child.getAttribute(NODE_ID_ATTRIBUTE) ?? "");
    child.replaceWith(ref);
  }
  return shell;
}

const childIds = (content: Element) =>
  [...content.querySelectorAll(CHILD_REF)].map((ref) =>
    ref.getAttribute("data-id"),
  );

function fillRefs(content: Element, nodes: Map<string, Element>) {
  for (const ref of content.querySelectorAll(CHILD_REF)) {
    const child = nodes.get(ref.getAttribute("data-id") ?? "");
    if (child) ref.replaceWith(child);
    else ref.remove();
  }
}

export function mergeLocalEditOverNewerFrame({
  base,
  local,
  newer,
}: {
  base: string;
  local: string;
  newer: string;
}): OutOfDateMerge {
  const baseParsed = nodesById(base);
  const localParsed = nodesById(local);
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
  const newerParsed = nodesById(newer);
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
  for (const [id, baseEl] of baseParsed.nodes) {
    const baseOwn = ownContent(baseEl);
    const localEl = localParsed.nodes.get(id);
    if (!localEl) return { blocked: "local-delete" };
    const localOwn = ownContent(localEl);
    if (localOwn.outerHTML === baseOwn.outerHTML) continue;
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
  const doctype = newerParsed.doc.doctype
    ? `<!DOCTYPE ${newerParsed.doc.doctype.name}>\n`
    : "";
  return {
    content: doctype + newerParsed.doc.documentElement.outerHTML,
    replaced,
  };
}
