import { parseFragment } from "parse5";

import type { AppFrameCapture, SourceAnchor } from "./app-frames.js";
import { applyVisualEdit, type EditIntent } from "./code-layer.js";

export interface PendingChange {
  frameId: string;
  nodeId: string;
  anchor: SourceAnchor;
  property: string;
  before: string;
  after: string;
  scope: "all-copies" | { copyIndex: number };
}

const NODE_ID_ATTRIBUTE = "data-agent-native-node-id";

interface ParsedNode {
  nodeName: string;
  value?: string;
  attrs?: { name: string; value: string }[];
  childNodes?: ParsedNode[];
}

interface ElementState {
  text: string;
  styles: Map<string, string>;
}

function parseStyleAttribute(style: string): Map<string, string> {
  const declarations = new Map<string, string>();
  for (const declaration of style.split(";")) {
    const colon = declaration.indexOf(":");
    if (colon === -1) continue;
    const property = declaration.slice(0, colon).trim().toLowerCase();
    const value = declaration.slice(colon + 1).trim();
    if (property && value) declarations.set(property, value);
  }
  return declarations;
}

function readElementStates(html: string): Map<string, ElementState> {
  const states = new Map<string, ElementState>();
  const visit = (node: ParsedNode) => {
    const nodeId = node.attrs?.find((a) => a.name === NODE_ID_ATTRIBUTE)?.value;
    if (nodeId) {
      const style = node.attrs?.find((a) => a.name === "style")?.value ?? "";
      const text = (node.childNodes ?? [])
        .filter((child) => child.nodeName === "#text")
        .map((child) => child.value ?? "")
        .join("")
        .replace(/\s+/g, " ")
        .trim();
      states.set(nodeId, { text, styles: parseStyleAttribute(style) });
    }
    for (const child of node.childNodes ?? []) visit(child);
  };
  visit(parseFragment(html) as ParsedNode);
  return states;
}

// Elements without a captured anchor (added by hand, or captured without a code
// location) are skipped: Build needs a code location to send, and P1 has no
// structural edits.
export function diffFrameAgainstCapture(
  frame: { id: string; html: string },
  capture: { html: string; elements: AppFrameCapture["elements"] },
): PendingChange[] {
  const before = readElementStates(capture.html);
  const after = readElementStates(frame.html);
  const changes: PendingChange[] = [];

  for (const [nodeId, current] of after) {
    const original = before.get(nodeId);
    const anchor = capture.elements[nodeId]?.anchor;
    if (!original || !anchor) continue;
    const push = (property: string, from: string, to: string) =>
      changes.push({
        frameId: frame.id,
        nodeId,
        anchor,
        property,
        before: from,
        after: to,
        scope: "all-copies",
      });

    if (current.text !== original.text) {
      push("text", original.text, current.text);
    }
    const properties = new Set([
      ...original.styles.keys(),
      ...current.styles.keys(),
    ]);
    for (const property of properties) {
      const from = original.styles.get(property) ?? "";
      const to = current.styles.get(property) ?? "";
      if (from !== to) push(property, from, to);
    }
  }
  return changes;
}

export function dismissPendingChange(
  html: string,
  change: Pick<PendingChange, "nodeId" | "property" | "before">,
): string | null {
  const target = {
    selector: `[${NODE_ID_ATTRIBUTE}="${change.nodeId.replace(/["\\]/g, "\\$&")}"]`,
  };
  const intent: EditIntent =
    change.property === "text"
      ? { kind: "textContent", target, value: change.before }
      : change.before
        ? {
            kind: "style",
            target,
            property: change.property,
            value: change.before,
          }
        : {
            kind: "style",
            operation: "remove",
            target,
            property: change.property,
          };
  const edit = applyVisualEdit(html, intent);
  return edit.result.status === "applied" ? edit.content : null;
}
