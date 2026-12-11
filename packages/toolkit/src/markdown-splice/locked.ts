import { endOf, type MdNode, startOf } from "./parse.js";

const LOCKED_TYPES = new Set(["html", "math", "inlineMath"]);
const LOCKABLE_TEXT_BLOCKS = new Set(["paragraph", "heading", "tableCell"]);
const SHORTCODE = /\{\{[<%]|\{%/;
const MDX_ESM = /^(?:import|export)\b/;
const MDX_EXPRESSION = /[{}]|<\/?[A-Za-z]/;

function sourceOutsideCode(node: MdNode, text: string): string {
  const start = startOf(node);
  let raw = text.slice(start, endOf(node));
  const visit = (child: MdNode) => {
    if (child.type === "inlineCode") {
      const from = startOf(child) - start;
      const to = endOf(child) - start;
      raw = raw.slice(0, from) + " ".repeat(to - from) + raw.slice(to);
      return;
    }
    child.children?.forEach(visit);
  };
  node.children?.forEach(visit);
  return raw;
}

export function isLockedNode(
  node: MdNode,
  text: string,
  mdx: boolean,
): boolean {
  if (LOCKED_TYPES.has(node.type)) return true;
  if (!LOCKABLE_TEXT_BLOCKS.has(node.type)) return false;
  const raw = sourceOutsideCode(node, text);
  if (SHORTCODE.test(raw)) return true;
  if (!mdx) return false;
  return (
    (node.type === "paragraph" && MDX_ESM.test(raw)) || MDX_EXPRESSION.test(raw)
  );
}

export function lockedNodes(
  root: MdNode,
  text: string,
  mdx: boolean,
): MdNode[] {
  const locked: MdNode[] = [];
  const visit = (node: MdNode) => {
    if (isLockedNode(node, text, mdx)) {
      locked.push(node);
      return;
    }
    node.children?.forEach(visit);
  };
  visit(root);
  return locked;
}
