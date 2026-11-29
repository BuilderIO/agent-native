import { z } from "zod";

import {
  applyVisualEdit,
  buildCodeLayerProjection,
  type CodeLayerNode,
} from "./code-layer.js";

const id = z.string().min(1).max(256);
export const structuredEditSchemas = [
  z.object({
    kind: z.literal("insert-node"),
    parentId: id,
    beforeId: id.optional(),
    tag: z.literal("p"),
    text: z.string(),
  }),
  z.object({
    kind: z.literal("update-text"),
    nodeId: id,
    expectedSourceText: z.string(),
    text: z.string(),
  }),
  z.object({
    kind: z.literal("update-inline-style"),
    nodeId: id,
    property: z.enum(["color", "background-color", "font-size", "padding"]),
    expectedValue: z.string().nullable(),
    value: z.string().min(1),
  }),
  z.object({
    kind: z.literal("move-node"),
    nodeId: id,
    expectedParentId: id,
    parentId: id,
    beforeId: id.optional(),
  }),
] as const;
export type StructuredEdit = z.infer<(typeof structuredEditSchemas)[number]>;

export class StructuredSourceConflict extends Error {
  readonly statusCode = 409;
  readonly errorCode = "structured_source_conflict";
}

function stable(node: CodeLayerNode) {
  const attributes: Partial<Record<string, string>> = node.dataAttributes;
  return attributes["data-agent-native-node-id"] ?? null;
}
const reject = (message: string): never => {
  throw new StructuredSourceConflict(message);
};
const escapeText = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

function sourceIndex(html: string) {
  const { nodes } = buildCodeLayerProjection(html);
  const byProjection = new Map(nodes.map((node) => [node.id, node]));
  const resolve = (id: string) => {
    const matches = nodes.filter((node) => stable(node) === id);
    const node = matches.pop();
    if (!node || matches.length > 0)
      return reject("The persistent node ID is missing or ambiguous.");
    const span = node.source;
    if (
      !span ||
      span.closeStart === undefined ||
      span.closeEnd === undefined ||
      !new RegExp("^</" + node.tag + "\\s*>$", "i").test(
        html.slice(span.closeStart, span.closeEnd),
      )
    )
      return reject("The node needs an explicit closing tag.");
    return {
      node,
      start: span.openStart,
      innerStart: span.openEnd,
      innerEnd: span.closeStart,
      end: span.closeEnd,
    };
  };
  const assertEditable = (node: CodeLayerNode) => {
    let at: CodeLayerNode | undefined = node;
    while (at) {
      const attributes = at.attributes;
      if (
        at.dataAttributes["data-agent-native-locked"] === "true" ||
        at.componentInstance ||
        ["svg", "template", "script", "style", "textarea"].includes(at.tag) ||
        ["x-for", "x-if", "x-html", "x-text", "contenteditable"].some((key) =>
          Object.prototype.hasOwnProperty.call(attributes, key),
        )
      )
        return reject("A locked or runtime-owned layer prevents this edit.");
      at = at.parentId ? byProjection.get(at.parentId) : undefined;
    }
  };
  return { resolve, byProjection, assertEditable };
}

export function readStructuredNode(
  html: string,
  nodeId: string,
  depth: number,
) {
  const index = sourceIndex(html);
  const { node } = index.resolve(nodeId);
  function describe(
    node: CodeLayerNode,
    remaining: number,
  ): StructuredSourceNode {
    const source = node.source;
    const inner =
      source?.closeStart === undefined
        ? null
        : html.slice(source.openEnd, source.closeStart);
    return {
      id: stable(node),
      tag: node.tag,
      sourceText: inner !== null && !inner.includes("<") ? inner : null,
      style: node.style,
      childCount: node.children.length,
      children: remaining
        ? node.children.map((id) => {
            const child = index.byProjection.get(id);
            if (!child)
              return reject("The projection is missing a child node.");
            return describe(child, remaining - 1);
          })
        : [],
    };
  }
  return describe(node, depth);
}

interface StructuredSourceNode {
  id: string | null;
  tag: string;
  sourceText: string | null;
  style: CodeLayerNode["style"];
  childCount: number;
  children: StructuredSourceNode[];
}

export function compileStructuredEdit(
  html: string,
  edit: StructuredEdit,
  insertedId: string,
): string {
  const { resolve, assertEditable } = sourceIndex(html);
  if (edit.kind === "update-text" || edit.kind === "update-inline-style") {
    const target = resolve(edit.nodeId);
    assertEditable(target.node);
    if (edit.kind === "update-text") {
      const inner = html.slice(target.innerStart, target.innerEnd);
      if (inner.includes("<") || inner !== edit.expectedSourceText)
        return reject("The leaf text no longer matches the expected source.");
      return (
        html.slice(0, target.innerStart) +
        escapeText(edit.text) +
        html.slice(target.innerEnd)
      );
    }
    if ((target.node.style[edit.property] ?? null) !== edit.expectedValue)
      return reject(
        "The inline property no longer matches the expected value.",
      );
    const update = applyVisualEdit(html, {
      kind: "style",
      target: { nodeId: target.node.id },
      property: edit.property,
      value: edit.value,
    });
    if (update.result.status !== "applied")
      return reject("The style edit cannot be applied to this node.");
    return update.content;
  }
  const parent = resolve(edit.parentId);
  assertEditable(parent.node);
  if (
    ![
      "main",
      "section",
      "div",
      "article",
      "aside",
      "header",
      "footer",
      "nav",
      "body",
    ].includes(parent.node.tag)
  )
    return reject("The destination must be a static HTML container.");
  const before =
    edit.beforeId === undefined ? undefined : resolve(edit.beforeId);
  if (before && before.node.parentId !== parent.node.id)
    return reject("The insertion anchor moved.");
  const offset = before?.start ?? parent.innerEnd;
  if (edit.kind === "insert-node") {
    const fragment =
      '<p data-agent-native-node-id="' +
      insertedId +
      '">' +
      escapeText(edit.text) +
      "</p>";
    return html.slice(0, offset) + fragment + html.slice(offset);
  }
  const target = resolve(edit.nodeId);
  assertEditable(target.node);
  if (
    target.node.tag !== "p" ||
    target.node.parentId !== resolve(edit.expectedParentId).node.id ||
    (parent.start >= target.start && parent.start < target.end)
  )
    return reject("The source paragraph or its parent changed.");
  const fragment = html.slice(target.start, target.end);
  if (offset <= target.start)
    return (
      html.slice(0, offset) +
      fragment +
      html.slice(offset, target.start) +
      html.slice(target.end)
    );
  return (
    html.slice(0, target.start) +
    html.slice(target.end, offset) +
    fragment +
    html.slice(offset)
  );
}
