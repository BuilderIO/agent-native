export interface ReplacedNode {
  id: string;
  label: string;
}

export type OutOfDateMerge = {
  content: string;
  replaced: ReplacedNode[];
} | null;

const NODE_ID_ATTRIBUTE = "data-agent-native-node-id";

function nodesById(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const nodes = new Map<string, Element>();
  for (const el of doc.querySelectorAll(`[${NODE_ID_ATTRIBUTE}]`)) {
    const id = el.getAttribute(NODE_ID_ATTRIBUTE);
    if (id) nodes.set(id, el);
  }
  return { doc, nodes };
}

// Returns null when the local edit adds or removes nodes: those cannot be
// placed onto the newer frame by id, so the caller must refuse the reload
// rather than drop them silently.
export function mergeLocalEditOverNewerFrame({
  base,
  local,
  newer,
}: {
  base: string;
  local: string;
  newer: string;
}): OutOfDateMerge {
  const baseNodes = nodesById(base).nodes;
  const localNodes = nodesById(local).nodes;
  if (
    baseNodes.size !== localNodes.size ||
    [...baseNodes.keys()].some((id) => !localNodes.has(id))
  ) {
    return null;
  }
  const newerParsed = nodesById(newer);
  const replaced: ReplacedNode[] = [];
  for (const [id, baseEl] of baseNodes) {
    const localEl = localNodes.get(id);
    if (!localEl) return null;
    if (localEl.outerHTML === baseEl.outerHTML) continue;
    const newerEl = newerParsed.nodes.get(id);
    if (!newerEl) return null;
    if (newerEl.outerHTML !== baseEl.outerHTML) {
      replaced.push({
        id,
        label:
          newerEl.getAttribute("data-name") ??
          newerEl.getAttribute("aria-label") ??
          newerEl.tagName.toLowerCase(),
      });
    }
    newerEl.replaceWith(localEl.cloneNode(true));
  }
  const doctype = newerParsed.doc.doctype
    ? `<!DOCTYPE ${newerParsed.doc.doctype.name}>\n`
    : "";
  return {
    content: doctype + newerParsed.doc.documentElement.outerHTML,
    replaced,
  };
}
