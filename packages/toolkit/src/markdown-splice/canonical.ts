import type { MdNode } from "./parse.js";

export type Definitions = ReadonlyMap<string, MdNode>;

export function stringField(node: MdNode, key: string): string | null {
  const value = node[key];
  return typeof value === "string" ? value : null;
}

export function collectDefinitions(root: MdNode): Map<string, MdNode> {
  const definitions = new Map<string, MdNode>();
  const visit = (node: MdNode) => {
    if (node.type === "definition") {
      const id = stringField(node, "identifier");
      if (id !== null && !definitions.has(id)) definitions.set(id, node);
    }
    node.children?.forEach(visit);
  };
  visit(root);
  return definitions;
}

export function contentChildren(node: MdNode): MdNode[] {
  return (node.children ?? []).filter((child) => child.type !== "definition");
}

const normalizeEol = (value: string) => value.replace(/\r\n?/g, "\n");
const normalizeSpace = (value: string) => value.replace(/[ \t\r\n]+/g, " ");
const isBlank = (char: string | undefined) => char === " " || char === "\t";

/**
 * Where a paragraph wraps is layout, but spaces typed on one line are text:
 * Markdown keeps both of two spaces in a row, and so do editors that read it.
 * Each line is trimmed by hand, since a `[ \t]*\n` regex rescans every run of
 * spaces that no line break follows.
 */
function normalizeWrap(value: string): string {
  const lines = value.split(/\r\n|\r|\n/);
  if (lines.length === 1) return value;
  return lines
    .map((line, index) => {
      let start = 0;
      let end = line.length;
      if (index > 0) while (start < end && isBlank(line[start])) start++;
      if (index < lines.length - 1) {
        while (end > start && isBlank(line[end - 1])) end--;
      }
      return line.slice(start, end);
    })
    .join(" ");
}

function referenceTarget(
  node: MdNode,
  definitions: Definitions,
): [string | null, string | null] | null {
  if (node.type === "link" || node.type === "image") {
    return [stringField(node, "url"), stringField(node, "title")];
  }
  const definition = definitions.get(stringField(node, "identifier") ?? "");
  if (!definition) return null;
  return [stringField(definition, "url"), stringField(definition, "title")];
}

export function linkTargetKey(node: MdNode, definitions: Definitions): string {
  return JSON.stringify(referenceTarget(node, definitions));
}

function canonicalChildren(node: MdNode, definitions: Definitions): unknown[] {
  const out: unknown[] = [];
  let pendingText: string | null = null;
  for (const child of contentChildren(node)) {
    if (child.type === "text") {
      pendingText = (pendingText ?? "") + (child.value ?? "");
      continue;
    }
    if (pendingText !== null) {
      out.push(["text", normalizeWrap(pendingText)]);
      pendingText = null;
    }
    out.push(canonical(child, definitions));
  }
  if (pendingText !== null) out.push(["text", normalizeWrap(pendingText)]);
  return out;
}

export function canonical(node: MdNode, definitions: Definitions): unknown {
  const value = node.value ?? "";
  switch (node.type) {
    case "text":
      return ["text", normalizeWrap(value)];
    case "inlineCode":
      return ["inlineCode", value.replace(/\r\n?|\n/g, " ")];
    case "html":
    case "inlineMath":
      return [node.type, normalizeEol(value)];
    case "code":
    case "math":
      return [
        node.type,
        stringField(node, "lang"),
        stringField(node, "meta"),
        normalizeEol(value),
      ];
    case "heading":
      return ["heading", node.depth, canonicalChildren(node, definitions)];
    case "list":
      return [
        "list",
        node.ordered === true,
        node.ordered === true ? (node.start ?? 1) : null,
        canonicalChildren(node, definitions),
      ];
    case "listItem":
      return [
        "listItem",
        node.checked ?? null,
        canonicalChildren(node, definitions),
      ];
    case "table":
      return [
        "table",
        node.align ?? null,
        canonicalChildren(node, definitions),
      ];
    case "link":
    case "linkReference": {
      const target = referenceTarget(node, definitions);
      return target
        ? ["link", ...target, canonicalChildren(node, definitions)]
        : [
            "linkReference",
            stringField(node, "identifier"),
            canonicalChildren(node, definitions),
          ];
    }
    case "image":
    case "imageReference": {
      const target = referenceTarget(node, definitions);
      const alt = normalizeSpace(stringField(node, "alt") ?? "");
      return target
        ? ["image", ...target, alt]
        : ["imageReference", stringField(node, "identifier"), alt];
    }
    case "footnoteReference":
      return ["footnoteReference", stringField(node, "identifier")];
    case "footnoteDefinition":
      return [
        "footnoteDefinition",
        stringField(node, "identifier"),
        canonicalChildren(node, definitions),
      ];
    case "definition":
      return [
        "definition",
        stringField(node, "identifier"),
        stringField(node, "url"),
        stringField(node, "title"),
      ];
    default:
      return [node.type, canonicalChildren(node, definitions)];
  }
}

export function canonicalKey(node: MdNode, definitions: Definitions): string {
  return JSON.stringify(canonical(node, definitions));
}

export function plainText(node: MdNode): string {
  if (typeof node.value === "string") return node.value;
  return (node.children ?? []).map(plainText).join(" ");
}

function wordCounts(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const word of text.split(/\s+/)) {
    if (word) counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return counts;
}

export function similarity(a: string, b: string): number {
  const left = wordCounts(a);
  const right = wordCounts(b);
  let leftTotal = 0;
  let rightTotal = 0;
  let shared = 0;
  for (const count of left.values()) leftTotal += count;
  for (const [word, count] of right) {
    rightTotal += count;
    shared += Math.min(count, left.get(word) ?? 0);
  }
  if (leftTotal + rightTotal === 0) return 1;
  return (2 * shared) / (leftTotal + rightTotal);
}
