import {
  parseFragment,
  serializeOuter,
  type DefaultTreeAdapterTypes as Tree,
} from "parse5";

import type { AppFrameCapture, SourceAnchor } from "./app-frames.js";
import {
  applyVisualEdit,
  JUST_THIS_ONE_ATTRIBUTE,
  type EditIntent,
} from "./code-layer.js";
import { normalizePath, samePath } from "./file-paths.js";
import { styleDeclarations as styleRules } from "./frame-element-edits.js";
import { itemAt } from "./item-at.js";

export interface PendingChange {
  frameId: string;
  nodeId: string;
  // Absent when neither the element nor any ancestor has a source location: the edit is real but Build can't be pointed at it.
  anchor?: SourceAnchor;
  // The anchor belongs to an enclosing element, so it can point Build at the edit but must not be used to find or redo the edit itself.
  inherited?: true;
  property: string;
  before: string;
  after: string;
  scope: "all-copies" | { copyIndex: number };
  placedAfter?: SourceAnchor;
  lookalikes?: number;
  fromData?: boolean;
  author?: ChangeAuthor;
  rule?: true;
}

export type ChangeAuthor = { kind: "user" } | { kind: "agent"; runId: string };

export type AnchoredChange = PendingChange & { anchor: SourceAnchor };

export const isAnchored = (change: PendingChange): change is AnchoredChange =>
  change.anchor !== undefined;

export const MAX_CHANGES_PER_BUILD = 200;

export const changeKey = (
  change: Pick<PendingChange, "frameId" | "nodeId" | "property" | "after">,
): string =>
  `${change.frameId}|${change.nodeId}|${change.property}|${change.after}`;

const NODE_ID_ATTRIBUTE = "data-agent-native-node-id";
// Mirrors app/components/design/bridge/data-bound-text.ts; shared code can't import the bridge module.
const TEXT_FROM_DATA_ATTRIBUTE = "data-agent-native-text-from-data";
export const VARIANT_ATTRIBUTE = "data-variant";
const NOT_CONTENT_TAGS = new Set([
  "script",
  "style",
  "link",
  "meta",
  "title",
  "noscript",
  "template",
]);

type Parent = Tree.DocumentFragment | Tree.Element;
type Elements = AppFrameCapture["elements"];

function elementChildren(parent: Parent): Tree.Element[] {
  return parent.childNodes.filter(
    (node): node is Tree.Element =>
      "tagName" in node && !NOT_CONTENT_TAGS.has(node.tagName),
  );
}

function attribute(el: Tree.Element, name: string): string | undefined {
  return el.attrs.find((attr) => attr.name === name)?.value;
}

function idOf(el: Tree.Element): string | undefined {
  return attribute(el, NODE_ID_ATTRIBUTE) || undefined;
}

function ownText(el: Tree.Element): string {
  return el.childNodes
    .filter((node): node is Tree.TextNode => node.nodeName === "#text")
    .map((node) => node.value)
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

function styleDeclarations(
  el: Tree.Element,
): Map<string, { shown: string; compared: string }> {
  const declarations = new Map<string, { shown: string; compared: string }>();
  for (const declaration of (attribute(el, "style") ?? "").split(";")) {
    const colon = declaration.indexOf(":");
    if (colon === -1) continue;
    const property = declaration.slice(0, colon).trim().toLowerCase();
    const shown = declaration
      .slice(colon + 1)
      .replace(/!\s*important\s*$/i, "")
      .trim();
    if (property && shown) {
      declarations.set(property, {
        shown,
        compared: shown.toLowerCase().replace(/\s+/g, " "),
      });
    }
  }
  return declarations;
}

export function diffFrameAgainstCapture(
  frame: { id: string; html: string },
  capture: { html: string; elements: Elements },
): PendingChange[] {
  const elements = new Map(Object.entries(capture.elements));
  const changes: PendingChange[] = [];
  const emit = (
    nodeId: string,
    anchor: SourceAnchor | undefined,
    property: string,
    before: string,
    after: string,
    scope: PendingChange["scope"] = "all-copies",
    extra?: Pick<
      PendingChange,
      "placedAfter" | "lookalikes" | "fromData" | "inherited" | "rule"
    >,
  ) =>
    changes.push({
      frameId: frame.id,
      nodeId,
      anchor,
      property,
      before,
      after,
      scope,
      ...extra,
    });

  const compare = (
    base: Tree.Element,
    current: Tree.Element,
    id: string,
    inherited: SourceAnchor | undefined,
  ) => {
    const own = elements.get(id)?.anchor;
    // Shared components (Button, Badge, Input) carry no source anchor of their own; the nearest ancestor's location still tells Build where to look.
    const anchor = own ?? inherited;
    const copies = own ? nodeIdsAtAnchor(capture.elements, own) : [id];
    const copyIndex =
      attribute(current, JUST_THIS_ONE_ATTRIBUTE) === "true" &&
      copies.length > 1
        ? copies.indexOf(id)
        : -1;
    const scope = copyIndex === -1 ? "all-copies" : { copyIndex };
    const borrowed = own ? undefined : ({ inherited: true } as const);
    const textBefore = ownText(base);
    const textAfter = ownText(current);
    const fromData = attribute(base, TEXT_FROM_DATA_ATTRIBUTE) !== undefined;
    if (textBefore !== textAfter)
      emit(
        id,
        anchor,
        "text",
        textBefore,
        textAfter,
        fromData && copies.length > 1
          ? { copyIndex: copies.indexOf(id) }
          : scope,
        { ...(fromData ? { fromData: true as const } : {}), ...borrowed },
      );
    const variantBefore = attribute(base, VARIANT_ATTRIBUTE) ?? "";
    const variantAfter = attribute(current, VARIANT_ATTRIBUTE) ?? "";
    if (variantBefore !== variantAfter) {
      emit(id, anchor, "variant", variantBefore, variantAfter, scope, borrowed);
    }
    const classBefore = (attribute(base, "class") ?? "").trim();
    const classAfter = (attribute(current, "class") ?? "").trim();
    if (
      classBefore.split(/\s+/).join(" ") !== classAfter.split(/\s+/).join(" ")
    ) {
      emit(id, anchor, "class", classBefore, classAfter, scope, borrowed);
    }
    const was = styleDeclarations(base);
    const now = styleDeclarations(current);
    for (const property of new Set([...was.keys(), ...now.keys()])) {
      const from = was.get(property);
      const to = now.get(property);
      if (from?.compared !== to?.compared) {
        emit(
          id,
          anchor,
          property,
          from?.shown ?? "",
          to?.shown ?? "",
          scope,
          borrowed,
        );
      }
    }
  };

  const walk = (
    base: Parent,
    current: Parent,
    inherited: SourceAnchor | undefined,
  ) => {
    const baseKids = elementChildren(base);
    const currentKids = elementChildren(current);
    const baseById = new Map<string, Tree.Element>();
    for (const kid of baseKids) {
      const id = idOf(kid);
      if (id && !baseById.has(id)) baseById.set(id, kid);
    }

    const paired = new Set<Tree.Element>();
    const unmatched: Tree.Element[] = [];
    for (const kid of currentKids) {
      const id = idOf(kid);
      const twin = id ? baseById.get(id) : undefined;
      if (id && twin && !paired.has(twin)) {
        paired.add(twin);
        compare(twin, kid, id, inherited);
        walk(twin, kid, elements.get(id)?.anchor ?? inherited);
      } else {
        unmatched.push(kid);
      }
    }

    for (const kid of baseKids.filter((candidate) => !idOf(candidate))) {
      const at = unmatched.findIndex((other) => other.tagName === kid.tagName);
      const stamped =
        at === -1 ? undefined : itemAt(unmatched.splice(at, 1), 0);
      if (stamped) walk(kid, stamped, inherited);
    }
    for (const kid of unmatched) {
      const id = idOf(kid);
      if (id && inherited) {
        const position = currentKids.indexOf(kid);
        const previous =
          position > 0 ? itemAt(currentKids, position - 1) : undefined;
        const previousId = previous && idOf(previous);
        const previousAnchor = previousId
          ? elements.get(previousId)?.anchor
          : undefined;
        emit(id, inherited, "add", "", serializeOuter(kid), "all-copies", {
          lookalikes: baseKids.filter((other) => sameElement(other, kid))
            .length,
          ...(previousAnchor ? { placedAfter: previousAnchor } : {}),
        });
      }
    }

    for (const kid of baseKids) {
      const id = idOf(kid);
      const own = id ? elements.get(id)?.anchor : undefined;
      const anchor = own ?? inherited;
      if (id && anchor && !paired.has(kid)) {
        emit(
          id,
          anchor,
          "remove",
          serializeOuter(kid),
          "",
          "all-copies",
          own ? undefined : { inherited: true },
        );
      }
    }
  };

  const baseTree = parseFragment(capture.html);
  const currentTree = parseFragment(frame.html);
  walk(baseTree, currentTree, undefined);
  const was = styleRules(baseTree);
  const now = styleRules(currentTree);
  for (const key of new Set([...was.keys(), ...now.keys()])) {
    if (was.get(key) === now.get(key)) continue;
    const property = key.replace(/#\d+$/, "").split("|").pop() ?? key;
    emit(
      key,
      undefined,
      property,
      was.get(key) ?? "",
      now.get(key) ?? "",
      "all-copies",
      {
        rule: true,
      },
    );
  }
  return changes;
}

function selectorFor(nodeId: string): string {
  return `[${NODE_ID_ATTRIBUTE}="${nodeId.replace(/["\\]/g, "\\$&")}"]`;
}

function findById(parent: Parent, id: string): Tree.Element | undefined {
  for (const kid of parent.childNodes) {
    if (!("tagName" in kid)) continue;
    if (idOf(kid) === id) return kid;
    const found = findById(kid, id);
    if (found) return found;
  }
  return undefined;
}

function reinsertRemoved(
  html: string,
  change: Pick<PendingChange, "nodeId" | "before">,
  baselineHtml: string,
): string | null {
  const baseRoot = parseFragment(baselineHtml);
  const removed = findById(baseRoot, change.nodeId);
  if (!removed) return null;
  const baseParent = removed.parentNode as Parent;
  const root = parseFragment(html, { sourceCodeLocationInfo: true });
  const parentId = "tagName" in baseParent ? idOf(baseParent) : undefined;
  const parent =
    "tagName" in baseParent
      ? parentId
        ? findById(root, parentId)
        : undefined
      : root;
  if (!parent) return null;

  const siblings = elementChildren(baseParent);
  const before = siblings.slice(0, siblings.indexOf(removed)).reverse();
  for (const sibling of before) {
    const id = idOf(sibling);
    const present = id ? findById(parent, id) : undefined;
    const end = present?.sourceCodeLocation?.endOffset;
    if (end !== undefined) {
      return html.slice(0, end) + change.before + html.slice(end);
    }
  }
  const first = elementChildren(parent)[0]?.sourceCodeLocation?.startOffset;
  const at =
    first ??
    ("tagName" in parent
      ? parent.sourceCodeLocation?.endTag?.startOffset
      : html.length);
  if (at === undefined) return null;
  return html.slice(0, at) + change.before + html.slice(at);
}

export function setElementVariant(
  html: string,
  nodeId: string,
  variant: string,
): string | null {
  const edit = applyVisualEdit(html, {
    kind: "attribute",
    target: { selector: selectorFor(nodeId) },
    name: VARIANT_ATTRIBUTE,
    value: variant,
  });
  return edit.result.status === "applied" ? edit.content : null;
}

export function dismissPendingChange(
  html: string,
  change: Pick<PendingChange, "nodeId" | "property" | "before" | "rule">,
  capture: { html: string },
): string | null {
  if (change.rule) return null;
  if (change.property === "remove") {
    return reinsertRemoved(html, change, capture.html);
  }
  const target = { selector: selectorFor(change.nodeId) };
  const intent: EditIntent =
    change.property === "add"
      ? { kind: "deleteNode", target }
      : change.property === "text"
        ? { kind: "textContent", target, value: change.before }
        : change.property === "variant"
          ? {
              kind: "attribute",
              target,
              name: VARIANT_ATTRIBUTE,
              value: change.before,
              ...(change.before ? {} : { operation: "remove" as const }),
            }
          : change.property === "class"
            ? {
                kind: "attribute",
                target,
                name: "class",
                value: change.before,
                ...(change.before ? {} : { operation: "remove" as const }),
              }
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

function sameAnchor(a: SourceAnchor, b: SourceAnchor): boolean {
  return a.file === b.file && a.line === b.line && a.column === b.column;
}

export function nodeIdsAtAnchor(
  elements: Elements,
  anchor: SourceAnchor,
): string[] {
  return Object.entries(elements)
    .filter(([, element]) => sameAnchor(element.anchor, anchor))
    .map(([id]) => id);
}

export function copiesOf(
  elements: Elements,
  html: string,
  nodeId: string,
): { count: number; justThisOne: boolean } | null {
  const anchor = new Map(Object.entries(elements)).get(nodeId)?.anchor;
  const count = anchor ? nodeIdsAtAnchor(elements, anchor).length : 0;
  if (count < 2) return null;
  const el = findById(parseFragment(html), nodeId);
  return {
    count,
    justThisOne: !!el && attribute(el, JUST_THIS_ONE_ATTRIBUTE) === "true",
  };
}

export function setJustThisOne(
  html: string,
  nodeId: string,
  on: boolean,
): string | null {
  const edit = applyVisualEdit(html, {
    kind: "attribute",
    target: { selector: selectorFor(nodeId) },
    name: JUST_THIS_ONE_ATTRIBUTE,
    value: String(on),
  });
  return edit.result.status === "applied" ? edit.content : null;
}

function sameElement(a: Tree.Element, b: Tree.Element): boolean {
  return a.tagName === b.tagName && ownText(a) === ownText(b);
}

export function changeLanded(
  change: Pick<
    PendingChange,
    "anchor" | "inherited" | "property" | "after" | "lookalikes"
  >,
  html: string,
  elements: Elements,
): boolean {
  const root = parseFragment(html);
  const targets = (
    change.anchor && !change.inherited
      ? nodeIdsAtAnchor(elements, change.anchor)
      : []
  ).flatMap((id) => {
    const found = findById(root, id);
    return found ? [found] : [];
  });
  if (change.property === "remove") return targets.length === 0;
  if (targets.length === 0) return false;
  if (change.property === "add") {
    const added = itemAt(elementChildren(parseFragment(change.after)), 0);
    return (
      !!added &&
      targets.some(
        (target) =>
          elementChildren(target).filter((el) => sameElement(el, added))
            .length > (change.lookalikes ?? 0),
      )
    );
  }
  if (change.property === "text") {
    return targets.every((el) => ownText(el) === change.after);
  }
  if (change.property === "class") {
    return targets.every(
      (el) => (attribute(el, "class") ?? "").trim() === change.after.trim(),
    );
  }
  const wanted = change.after.toLowerCase().replace(/\s+/g, " ").trim();
  return targets.every(
    (el) =>
      styleDeclarations(el).get(change.property)?.compared ===
      (wanted || undefined),
  );
}

function reinsertAdded(
  html: string,
  change: Pick<PendingChange, "anchor" | "after" | "placedAfter">,
  elements: Elements,
): string | null {
  const added = itemAt(elementChildren(parseFragment(change.after)), 0);
  const addedId = added && idOf(added);
  const root = parseFragment(html, { sourceCodeLocationInfo: true });
  const inserts: Array<[number, string]> = [];
  let parents = 0;
  if (!change.anchor) return null;
  for (const [copy, id] of nodeIdsAtAnchor(elements, change.anchor).entries()) {
    const parent = findById(root, id);
    const location = parent?.sourceCodeLocation;
    if (!parent || !location) continue;
    parents += 1;
    if (addedId && elementChildren(parent).some((kid) => idOf(kid) === addedId))
      continue;
    const placedAfter = change.placedAfter;
    const previous = placedAfter
      ? elementChildren(parent).find((kid) => {
          const kidId = idOf(kid);
          const anchor = kidId ? elements[kidId]?.anchor : undefined;
          return anchor && sameAnchor(anchor, placedAfter);
        })
      : undefined;
    const at = placedAfter
      ? (previous?.sourceCodeLocation?.endOffset ??
        location.endTag?.startOffset ??
        location.endOffset)
      : (location.startTag?.endOffset ?? location.startOffset);
    const markup =
      copy > 0 && addedId
        ? change.after.replace(addedId, `${addedId}-${copy}`)
        : change.after;
    inserts.push([at, markup]);
  }
  if (parents === 0) return null;
  let content = html;
  for (const [at, markup] of inserts.sort((a, b) => b[0] - a[0])) {
    content = content.slice(0, at) + markup + content.slice(at);
  }
  return content;
}

export function reapplyChange(
  html: string,
  change: Pick<
    PendingChange,
    "anchor" | "inherited" | "property" | "after" | "placedAfter"
  >,
  elements: Elements,
): string | null {
  if (change.inherited) return null;
  if (change.property === "add") return reinsertAdded(html, change, elements);
  let content = html;
  let applied = false;
  if (!change.anchor) return null;
  for (const id of nodeIdsAtAnchor(elements, change.anchor)) {
    const target = { selector: selectorFor(id) };
    const intent: EditIntent =
      change.property === "remove"
        ? { kind: "deleteNode", target }
        : change.property === "text"
          ? { kind: "textContent", target, value: change.after }
          : change.property === "class"
            ? {
                kind: "attribute",
                target,
                name: "class",
                value: change.after,
                ...(change.after ? {} : { operation: "remove" as const }),
              }
            : change.after
              ? {
                  kind: "style",
                  target,
                  property: change.property,
                  value: change.after,
                }
              : {
                  kind: "style",
                  operation: "remove",
                  target,
                  property: change.property,
                };
    const edit = applyVisualEdit(content, intent);
    if (edit.result.status === "applied") {
      content = edit.content;
      applied = true;
    }
  }
  return applied ? content : null;
}

export function filesOutsideSelection(
  changedFiles: readonly string[],
  selectedFile: string,
): string[] {
  const selected = normalizePath(selectedFile);
  return changedFiles.filter(
    (file) => !samePath(normalizePath(file), selected),
  );
}
