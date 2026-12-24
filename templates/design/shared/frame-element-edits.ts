import {
  parseFragment,
  serialize,
  type DefaultTreeAdapterTypes as Tree,
} from "parse5";

const NODE_ID_ATTRIBUTE = "data-agent-native-node-id";
// shortcut: goes by tag name, so CSS that makes these inline is not seen.
const BLOCK_TAG_SPACING =
  / ?(<\/?(?:address|article|aside|blockquote|body|br|dd|div|dl|dt|figcaption|figure|footer|form|h[1-6]|head|header|hr|html|li|main|nav|ol|p|section|table|tbody|td|tfoot|th|thead|tr|ul)\b[^>]*>) ?/g;
const SKIPPED_TAGS = new Set(["script", "style", "link", "meta", "title"]);

function elementSignatures(root: Tree.DocumentFragment): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (parent: Tree.ParentNode) => {
    for (const node of parent.childNodes) {
      if (!("tagName" in node) || SKIPPED_TAGS.has(node.tagName)) continue;
      const id = node.attrs.find((a) => a.name === NODE_ID_ATTRIBUTE)?.value;
      if (id) {
        const attrs = node.attrs
          .map((a) => `${a.name}=${a.value}`)
          .sort()
          .join(";");
        const text = node.childNodes
          .map((c) => ("value" in c ? c.value : ""))
          .join("");
        out.set(id, `${node.tagName}|${attrs}|${text}`);
      }
      walk("content" in node ? node.content : node);
    }
  };
  walk(root);
  return out;
}

// Nested at-rules are flattened to their inner rules, so a media-scoped rule
// shares a target with the same selector outside it.
export function styleDeclarations(
  root: Tree.DocumentFragment,
): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (parent: Tree.ParentNode) => {
    for (const node of parent.childNodes) {
      if (!("tagName" in node)) continue;
      if (node.tagName === "style") {
        const css = node.childNodes.map((c) => ("value" in c ? c.value : ""));
        for (const rule of css.join("").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
          const [, rawSelector = "", body = ""] = rule;
          const selector = rawSelector.trim().replace(/\s+/g, " ");
          for (const decl of body.split(";")) {
            const colon = decl.indexOf(":");
            if (colon < 1) continue;
            const key = `${selector}|${decl.slice(0, colon).trim()}`;
            // Later duplicates of a property must not hide a change to an earlier one.
            let n = 0;
            while (out.has(n ? `${key}#${n}` : key)) n++;
            out.set(n ? `${key}#${n}` : key, decl.slice(colon + 1).trim());
          }
        }
      } else walk("content" in node ? node.content : node);
    }
  };
  walk(root);
  return out;
}

function stripNodeIds(html: string): string {
  return html.replace(/\s+data-agent-native-node-id="[^"]*"/g, "");
}

function normalized(tree: Tree.DocumentFragment): string {
  // Odd parts are pre/textarea blocks, where whitespace is content.
  return stripNodeIds(serialize(tree))
    .split(/(<(?:pre|textarea)\b[\s\S]*?<\/(?:pre|textarea)>)/)
    .map((part, i) =>
      i % 2 ? part : part.replace(/\s+/g, " ").replace(BLOCK_TAG_SPACING, "$1"),
    )
    .join("");
}

/** Node ids, and `selector|property` for style rules, that differ between two saves of one frame. */
export function changedFrameTargets(before: string, after: string): string[] {
  // The editor stamps node ids on first open; that is not an edit by anyone.
  if (stripNodeIds(before) === stripNodeIds(after)) return [];
  const targets: string[] = [];
  const [beforeTree, afterTree] = [parseFragment(before), parseFragment(after)];
  const pairs: Array<[Map<string, string>, Map<string, string>]> = [
    [elementSignatures(beforeTree), elementSignatures(afterTree)],
    [styleDeclarations(beforeTree), styleDeclarations(afterTree)],
  ];
  for (const [before_, after_] of pairs) {
    for (const [key, value] of after_) {
      if (before_.get(key) !== value) targets.push(key);
    }
    for (const key of before_.keys()) {
      if (!after_.has(key)) targets.push(key);
    }
  }
  // Elements added without node ids match nothing above, yet the save still needs
  // an author. The "|" keeps this out of the per-element protection.
  if (
    targets.length === 0 &&
    normalized(beforeTree) !== normalized(afterTree)
  ) {
    targets.push("|content");
  }
  return targets;
}
