import { nextFreeName } from "@agent-native/core/free-name";
import { isBoardFile } from "@shared/board-file";
import { parseCssColorExtended } from "@shared/color-utils";
import { normalizedDesignFileType } from "@shared/design-files";
import { cloneNativeEffectsForNodes } from "@shared/native-effect-cloning";
import {
  isClosedPathData,
  serializePenNodes,
  serializePenPath,
  type PenPath,
} from "@shared/pen-path";
import {
  vectorEndpointAttributesMarkup,
  vectorEndpointDefsMarkup,
  vectorEndpointPairForPrimitive,
  vectorEndpointMarkerId,
  VECTOR_END_ENDPOINT_PROPERTY,
  VECTOR_START_ENDPOINT_PROPERTY,
} from "@shared/vector-endpoints";
import { compositeOver, contrastRatio, type Rgb } from "@shared/wcag-contrast";

import {
  canvasPrimitiveVisual,
  canvasVectorPaint,
} from "@/components/design/canvas-primitive-style";
import type { CanvasPrimitiveInsert } from "@/components/design/multi-screen/types";

import {
  CANVAS_TEXT_DEFAULT_FONT_FAMILY,
  defaultCanvasFrameFill,
  defaultCanvasTextColor,
} from "./canvas-primitives";
import { ensureGoogleFontLinkInHtml } from "./code-layer-state";
import {
  BOARD_TEXT_AUTO_COLOR_MARKER,
  destinationBackgroundLightness,
  resolveDestinationBackgroundLightnessOrNull,
} from "./cross-screen-text-color";
import { escapeHtmlAttributeValue, escapeHtmlText } from "./dom-utils";
import { isStandaloneHttpUrl } from "./editor-state";
import { patchElementInlineStyle } from "./html-layer-positioning";
import { describeFlowContainer } from "./nudge-intent";
import { isPasteContainer } from "./paste-placement";
import { hidePenPathFill } from "./pen-path-paint";
import type { DesignFile } from "./types";

export { normalizedDesignFileType };

export function nextDuplicatedFilename(
  files: DesignFile[],
  filename: string,
): string {
  const dotIndex = filename.lastIndexOf(".");
  const base = dotIndex > 0 ? filename.slice(0, dotIndex) : filename;
  const extension = dotIndex > 0 ? filename.slice(dotIndex) : "";
  return nextFreeName(
    `${base}-copy${extension}`,
    new Set(files.map((file) => file.filename)),
  );
}

export function nextBlankScreenFilename(
  files: DesignFile[],
  pendingFilenames: ReadonlySet<string>,
): string {
  const existing = new Set([
    ...files.map((file) => file.filename),
    ...pendingFilenames,
  ]);
  const screenCount = files.filter(
    (file) =>
      normalizedDesignFileType(file.fileType) === "html" &&
      !isBoardFile(file.filename),
  ).length;
  let index = screenCount + 1;
  let candidate = `screen-${index}.html`;
  while (existing.has(candidate)) {
    index += 1;
    candidate = `screen-${index}.html`;
  }
  return candidate;
}

export function blankScreenHtml(title: string): string {
  const safeTitle = escapeHtmlText(title);
  const safeTitleAttribute = escapeHtmlAttributeValue(title);
  const content = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style data-agent-native-screen-default-height>body { min-height: 100vh; }</style>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      /* A screen is a page: content past its edge is out of frame, not
         spilling onto the board. Frames stay unclipped by default so drawing
         over their edge keeps working. */
      overflow: hidden;
      background: var(--color-bg, #ffffff);
      color: var(--color-text, #111827);
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
  </style>
</head>
<body data-agent-native-layer-name="${safeTitleAttribute}">
</body>
</html>`;
  const linkedContent = ensureGoogleFontLinkInHtml(content, "Inter");
  const links = [...linkedContent.matchAll(/<link\b[^>]*>/g)].map(
    ([link]) => link,
  );
  return links.length > 0
    ? content.replace("</head>", `${links.join("\n")}\n</head>`)
    : content;
}

export function uniqueLayerId(prefix: string): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? `${prefix}-${crypto.randomUUID()}`
    : `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function reassignDuplicatedNodeIds(content: string): string {
  const nodeIdMap = new Map<string, string>();
  const withNewNodeIds = content.replace(
    /data-agent-native-node-id=(['"])([^'"]*)\1/g,
    (_match, quote: string, oldNodeId: string) => {
      const nextNodeId = uniqueLayerId("copy");
      nodeIdMap.set(oldNodeId, nextNodeId);
      return `data-agent-native-node-id=${quote}${nextNodeId}${quote}`;
    },
  );
  if (nodeIdMap.size === 0) return withNewNodeIds;

  const legacyVectorEndpointMarkerId = (
    nodeId: string,
    side: "start" | "end",
  ): string => {
    const safeNodeId = nodeId.replace(/[^A-Za-z0-9_-]/g, "-") || "vector";
    return `${safeNodeId}-vector-marker-${side}`;
  };

  // A screen holds thousands of nodes and ids, so references resolve through a
  // table; the first node to claim a reference wins, as a scan in order would.
  const rewrittenReferences = new Map<string, string>();
  const claim = (reference: string, next: string) => {
    if (!rewrittenReferences.has(reference)) {
      rewrittenReferences.set(reference, next);
    }
  };
  for (const [oldNodeId, nextNodeId] of nodeIdMap) {
    claim(`${oldNodeId}-arrow`, `${nextNodeId}-arrow`);
    for (const side of ["start", "end"] as const) {
      const nextMarkerId = vectorEndpointMarkerId(nextNodeId, side);
      claim(vectorEndpointMarkerId(oldNodeId, side), nextMarkerId);
      claim(legacyVectorEndpointMarkerId(oldNodeId, side), nextMarkerId);
    }
  }
  const rewriteReference = (id: string): string =>
    rewrittenReferences.get(id) ?? id;
  const rewrittenContent = withNewNodeIds
    .replace(
      /\bid=(['"])([^'"]*)\1/g,
      (_match, quote: string, id: string) =>
        `id=${quote}${rewriteReference(id)}${quote}`,
    )
    .replace(
      /url\(#([^)]*)\)/g,
      (_match, id: string) => `url(#${rewriteReference(id)})`,
    );
  return cloneNativeEffectsForNodes(content, rewrittenContent, nodeIdMap, {
    wholeDocument: true,
  });
}

const MAX_AUTO_TEXT_LAYER_NAME_LENGTH = 120;

export function defaultTextLayerName(text: string | undefined): string {
  const name = text?.trim() || "Text";
  if (name.length <= MAX_AUTO_TEXT_LAYER_NAME_LENGTH) return name;
  const prefix = name
    .slice(0, MAX_AUTO_TEXT_LAYER_NAME_LENGTH - 1)
    .replace(/[\uD800-\uDBFF]$/u, "")
    .trimEnd();
  return `${prefix}…`;
}

export function primitiveLayerName(primitive: CanvasPrimitiveInsert): string {
  switch (primitive.kind) {
    case "frame":
      return "Frame";
    case "line":
      return "Line";
    case "arrow":
      return "Arrow";
    case "ellipse":
      return "Ellipse";
    case "polygon":
      return "Polygon";
    case "star":
      return "Star";
    case "path":
      return "Vector";
    case "text":
      return defaultTextLayerName(primitive.text);
    case "rectangle":
    default:
      return "Rectangle";
  }
}

export function polygonPointsForHtmlShape(
  kind: "polygon" | "star",
  width: number,
  height: number,
): string {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const cx = safeWidth / 2;
  const cy = safeHeight / 2;
  const radius = Math.max(1, Math.min(safeWidth, safeHeight) / 2);
  const points: Array<{ x: number; y: number }> = [];

  if (kind === "polygon") {
    for (let index = 0; index < 3; index += 1) {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / 3;
      points.push({
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius,
      });
    }
  } else {
    for (let index = 0; index < 10; index += 1) {
      const angle = -Math.PI / 2 + (index * Math.PI) / 5;
      const pointRadius = index % 2 === 0 ? radius : radius * 0.45;
      points.push({
        x: cx + Math.cos(angle) * pointRadius,
        y: cy + Math.sin(angle) * pointRadius,
      });
    }
  }

  return points
    .map(
      (point) =>
        `${Math.round(point.x * 10) / 10},${Math.round(point.y * 10) / 10}`,
    )
    .join(" ");
}

export function updateCanvasPolygonSvgGeometry(
  svg: SVGSVGElement,
  kind: "polygon" | "star",
  width: number,
  height: number,
): void {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  svg.setAttribute("viewBox", `0 0 ${safeWidth} ${safeHeight}`);
  const polygon = svg.querySelector<SVGPolygonElement>(":scope > polygon");
  if (polygon) {
    polygon.setAttribute(
      "points",
      polygonPointsForHtmlShape(kind, safeWidth, safeHeight),
    );
    return;
  }

  const nodes = polygonPointsForHtmlShape(kind, safeWidth, safeHeight)
    .split(/\s+/)
    .map((pair) => {
      const [x, y] = pair!.split(",").map(Number);
      return { point: { x: x!, y: y! } };
    });
  const path: PenPath = { closed: true, nodes };
  svg.setAttribute("data-an-pen-nodes", serializePenNodes(path));
  svg
    .querySelector<SVGPathElement>(":scope > path")
    ?.setAttribute("d", serializePenPath(path));
}

function absoluteRect(
  element: Element,
): { x: number; y: number; w: number; h: number } | null {
  const style = (element as HTMLElement).style;
  if (style.position !== "absolute") return null;
  const read = (value: string) => {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
  };
  const x = read(style.left);
  const y = read(style.top);
  const w = read(style.width);
  const h = read(style.height);
  if (x === null || y === null || w === null || h === null) return null;
  let originX = 0;
  let originY = 0;
  for (
    let ancestor = element.parentElement;
    ancestor && ancestor.tagName.toLowerCase() !== "body";
    ancestor = ancestor.parentElement
  ) {
    const position = ancestor.style.position;
    if (
      position !== "absolute" &&
      position !== "relative" &&
      position !== "fixed"
    ) {
      continue;
    }
    const inset = inlineBorderInset(ancestor);
    originX += (read(ancestor.style.left) ?? 0) + inset.x;
    originY += (read(ancestor.style.top) ?? 0) + inset.y;
  }
  return { x: originX + x, y: originY + y, w, h };
}

function inlineBorderInset(element: Element): { x: number; y: number } {
  const style = (element as HTMLElement).style;
  const read = (value: string) => {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  return { x: read(style.borderLeftWidth), y: read(style.borderTopWidth) };
}

const POSITIONED = new Set(["absolute", "fixed", "relative", "sticky"]);

interface CreationHost {
  element: Element;
  x: number;
  y: number;
  border: { x: number; y: number };
  live: Element | null;
}

// Paste and draw must agree on what holds a layer, so this is paste's rule
// plus the layer-state exclusions a hit test applies.
function isCreationParent(element: Element): boolean {
  if (
    element.closest(
      '[data-agent-native-locked="true"],[data-agent-native-hidden="true"]',
    )
  ) {
    return false;
  }
  const display = (element as HTMLElement).style?.display;
  return isPasteContainer({
    tag: element.localName,
    hasElementChildren: element.children.length > 0,
    hasText: Boolean(element.textContent?.trim()),
    container: describeFlowContainer({
      style: display ? { display } : {},
      classes: (element.getAttribute("class") ?? "").split(/\s+/),
    }),
    primitiveKind: element.getAttribute("data-an-primitive"),
  });
}

function containsPoint(
  rect: { x: number; y: number; w: number; h: number },
  x: number,
  y: number,
) {
  return (
    x >= rect.x && y >= rect.y && x <= rect.x + rect.w && y <= rect.y + rect.h
  );
}

function uniqueLiveNode(live: Document, nodeId: string): Element | null {
  const matches = live.querySelectorAll(
    `[data-agent-native-node-id="${CSS.escape(nodeId)}"]`,
  );
  return matches.length === 1 ? (matches[0] ?? null) : null;
}

function liveDocumentRect(element: Element) {
  const rect = element.getBoundingClientRect();
  const view = element.ownerDocument.defaultView;
  return {
    x: rect.left + (view?.scrollX ?? 0),
    y: rect.top + (view?.scrollY ?? 0),
    w: rect.width,
    h: rect.height,
  };
}

/**
 * Authored layouts carry no inline geometry, so the rendered screen decides
 * which container a point is over. Document order puts every descendant and
 * every later-painted sibling after the element it covers, so the last
 * container hit is the one on top.
 */
function liveCreationHost(
  root: Element,
  x: number,
  y: number,
  liveDocument: Document,
): CreationHost | null {
  // null marks an id the rendered screen repeats, which names no one element.
  const liveById = new Map<string, Element | null>();
  for (const live of Array.from(
    liveDocument.querySelectorAll("[data-agent-native-node-id]"),
  )) {
    const id = live.getAttribute("data-agent-native-node-id") ?? "";
    liveById.set(id, liveById.has(id) ? null : live);
  }
  let host: CreationHost | null = null;
  for (const element of Array.from(
    root.querySelectorAll("[data-agent-native-node-id]"),
  )) {
    if (!isCreationParent(element)) continue;
    const live = liveById.get(
      element.getAttribute("data-agent-native-node-id") ?? "",
    );
    if (!live) continue;
    const rect = liveDocumentRect(live);
    if (!(rect.w > 0 && rect.h > 0) || !containsPoint(rect, x, y)) continue;
    const computed = liveDocument.defaultView?.getComputedStyle(live);
    const read = (value: string | undefined) => {
      const parsed = Number.parseFloat(value ?? "");
      return Number.isFinite(parsed) ? parsed : 0;
    };
    host = {
      element,
      x: rect.x - live.scrollLeft,
      y: rect.y - live.scrollTop,
      border: {
        x: read(computed?.borderLeftWidth),
        y: read(computed?.borderTopWidth),
      },
      live,
    };
  }
  return host;
}

function deepestFrameContaining(
  root: Element,
  x: number,
  y: number,
): CreationHost | null {
  const contained = Array.from(
    root.querySelectorAll('[data-an-primitive="frame"]'),
  )
    .map((element) => ({ element, rect: absoluteRect(element) }))
    .filter(
      (
        candidate,
      ): candidate is {
        element: Element;
        rect: { x: number; y: number; w: number; h: number };
      } => candidate.rect !== null && containsPoint(candidate.rect, x, y),
    )
    .sort((a, b) => a.rect.w * a.rect.h - b.rect.w * b.rect.h);
  const best = contained[0];
  return best
    ? {
        element: best.element,
        x: best.rect.x,
        y: best.rect.y,
        border: inlineBorderInset(best.element),
        live: null,
      }
    : null;
}

function creationHostAt(
  root: Element,
  x: number,
  y: number,
  liveDocument: Document | null | undefined,
): CreationHost | null {
  return (
    (liveDocument?.body ? liveCreationHost(root, x, y, liveDocument) : null) ??
    deepestFrameContaining(root, x, y)
  );
}

/** The in-flow child a layer dropped at the point goes before, in the host's flow order. */
function flowInsertionReference(
  host: CreationHost,
  x: number,
  y: number,
): Element | null {
  const live = host.live;
  const view = live?.ownerDocument.defaultView;
  if (!live || !view) return null;
  const computed = view.getComputedStyle(live);
  const direction = computed.flexDirection || "row";
  const column = direction.startsWith("column");
  const reversed =
    direction.endsWith("-reverse") !==
    (!column && computed.direction === "rtl");
  const rowsOfItems =
    computed.display.includes("grid") ||
    (computed.flexWrap !== "" && computed.flexWrap !== "nowrap");
  for (const child of Array.from(host.element.children)) {
    const id = child.getAttribute("data-agent-native-node-id");
    const liveChild: Element | null = id
      ? uniqueLiveNode(live.ownerDocument, id)
      : null;
    if (!liveChild || liveChild.parentElement !== live) continue;
    const position = view.getComputedStyle(liveChild).position;
    if (position === "absolute" || position === "fixed") continue;
    const rect = liveDocumentRect(liveChild);
    const centerX = rect.x + rect.w / 2;
    const centerY = rect.y + rect.h / 2;
    const before = column
      ? reversed
        ? centerY < y
        : y < centerY
      : rowsOfItems && (y < rect.y || rect.y + rect.h < y)
        ? y < rect.y
        : reversed
          ? centerX < x
          : x < centerX;
    if (before) return child;
  }
  return null;
}

function elementsFromPointIncludingPointerTransparent(
  liveDocument: Document,
  x: number,
  y: number,
): Element[] {
  const liveView = liveDocument.defaultView;
  if (!liveView) return liveDocument.elementsFromPoint(x, y);

  // elementsFromPoint skips pointer-events:none even when those elements paint over the point.
  const pointerTransparentElements = Array.from(
    liveDocument.querySelectorAll<HTMLElement | SVGElement>("*"),
  ).filter((element) => {
    if (liveView.getComputedStyle(element).pointerEvents !== "none") {
      return false;
    }
    const rect = element.getBoundingClientRect();
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      x >= rect.left &&
      y >= rect.top &&
      x <= rect.right &&
      y <= rect.bottom
    );
  });
  if (!pointerTransparentElements.length) {
    return liveDocument.elementsFromPoint(x, y);
  }

  const originalStyles = pointerTransparentElements.map((element) => ({
    element,
    style: element.getAttribute("style"),
  }));
  try {
    pointerTransparentElements.forEach((element) => {
      element.style.setProperty("pointer-events", "auto", "important");
    });
    return liveDocument.elementsFromPoint(x, y);
  } finally {
    originalStyles.forEach(({ element, style }) => {
      if (style === null) element.removeAttribute("style");
      else element.setAttribute("style", style);
    });
  }
}

function paintedSurfaceAtPoint(
  root: Element,
  x: number,
  y: number,
  liveDocument?: Document | null,
  includeDocumentBackground = false,
  fallbackBackground: string | null = null,
  fallbackIsMeasured = false,
  sampleElement?: Element | null,
):
  | { kind: "known"; color: Rgb }
  | {
      kind: "unknown";
      reason:
        | "background-image"
        | "flow-overlap"
        | "translucent"
        | "unmeasured";
    }
  | null {
  const isZeroOpacity = (style: CSSStyleDeclaration): boolean => {
    const opacity = style.opacity?.trim();
    return Boolean(opacity && Number.parseFloat(opacity) === 0);
  };
  const hasUnknownPaint = (
    style: CSSStyleDeclaration,
    includeBackgroundImage = true,
  ): "background-image" | "translucent" | null => {
    const opacity = style.opacity?.trim();
    if (opacity && Number.parseFloat(opacity) === 0) return null;
    const backgroundImage = style.backgroundImage?.trim().toLowerCase();
    if (
      includeBackgroundImage &&
      backgroundImage &&
      ![
        "none",
        "initial",
        "unset",
        "inherit",
        "revert",
        "revert-layer",
      ].includes(backgroundImage)
    ) {
      return "background-image";
    }
    if (!opacity || opacity === "1") return null;
    const parsedOpacity = Number.parseFloat(opacity);
    return !Number.isFinite(parsedOpacity) || parsedOpacity !== 1
      ? "translucent"
      : null;
  };
  const svgPaintAtPoint = (
    element: Element,
    style: CSSStyleDeclaration,
  ): string | "unmeasured" | null => {
    if (element.namespaceURI !== "http://www.w3.org/2000/svg") return null;
    const tagName = element.localName.toLowerCase();
    if (["image", "use", "foreignobject"].includes(tagName)) {
      return "unmeasured";
    }
    if (
      ![
        "circle",
        "ellipse",
        "line",
        "path",
        "polygon",
        "polyline",
        "rect",
        "text",
        "tspan",
      ].includes(tagName)
    ) {
      return null;
    }

    const readProperty = (property: string, fallback: string): string => {
      const computedValue = style.getPropertyValue(property).trim();
      if (computedValue && !["inherit", "unset"].includes(computedValue)) {
        return computedValue;
      }
      for (
        let ancestor: Element | null = element;
        ancestor?.namespaceURI === "http://www.w3.org/2000/svg";
        ancestor = ancestor.parentElement
      ) {
        const inlineValue = (ancestor as SVGElement).style
          .getPropertyValue(property)
          .trim();
        const authoredValue =
          inlineValue || ancestor.getAttribute(property)?.trim() || "";
        if (authoredValue && !["inherit", "unset"].includes(authoredValue)) {
          return authoredValue;
        }
      }
      return fallback;
    };
    const opacityFor = (property: string): number | null => {
      const value = readProperty(property, "1").trim();
      const parsed = value.endsWith("%")
        ? Number(value.slice(0, -1)) / 100
        : Number(value);
      return Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : null;
    };
    const paintFor = (
      paint: string,
      opacity: number | null,
    ): { r: number; g: number; b: number; a: number } | "unmeasured" | null => {
      if (paint.trim().toLowerCase() === "none") return null;
      if (opacity === null) return "unmeasured";
      if (opacity === 0) return null;
      const normalizedPaint = paint.trim().toLowerCase();
      if (
        normalizedPaint.startsWith("url(") ||
        normalizedPaint.startsWith("context-")
      ) {
        return "unmeasured";
      }
      const color =
        normalizedPaint === "currentcolor"
          ? readProperty("color", "black")
          : paint;
      const parsed = parseCssColorExtended(color);
      return parsed ? { ...parsed, a: parsed.a * opacity } : "unmeasured";
    };
    const fill =
      tagName === "line"
        ? null
        : paintFor(readProperty("fill", "black"), opacityFor("fill-opacity"));
    const stroke = paintFor(
      readProperty("stroke", "none"),
      opacityFor("stroke-opacity"),
    );
    if (fill === "unmeasured" || stroke === "unmeasured") {
      return "unmeasured";
    }
    if (!fill) {
      return stroke
        ? `rgb(${stroke.r} ${stroke.g} ${stroke.b} / ${stroke.a})` // guard:allow-raw-color — This serializes sampled SVG paint for contrast parsing.
        : null;
    }
    if (!stroke) {
      return `rgb(${fill.r} ${fill.g} ${fill.b} / ${fill.a})`; // guard:allow-raw-color — This serializes sampled SVG paint for contrast parsing.
    }
    if (
      fill.a === 1 &&
      stroke.a === 1 &&
      fill.r === stroke.r &&
      fill.g === stroke.g &&
      fill.b === stroke.b
    ) {
      return `rgb(${fill.r} ${fill.g} ${fill.b})`; // guard:allow-raw-color — This serializes sampled SVG paint for contrast parsing.
    }
    return "unmeasured";
  };
  const compositePaintStack = (
    colorsFromFrontToBack: ReadonlyArray<string | null>,
  ):
    | { kind: "known"; color: Rgb }
    | { kind: "unknown"; reason: "translucent" | "unmeasured" }
    | null => {
    const fallback = fallbackBackground
      ? parseCssColorExtended(fallbackBackground)
      : null;
    const hasMeasuredPaint = colorsFromFrontToBack.some((paint) => {
      const foreground = paint ? parseCssColorExtended(paint) : null;
      return foreground !== null && foreground.a > 0;
    });
    if (
      !hasMeasuredPaint &&
      (!fallbackIsMeasured || !fallback || fallback.a < 1)
    ) {
      return { kind: "unknown", reason: "unmeasured" };
    }
    let background: Rgb | null = fallback?.a === 1 ? fallback : null;
    for (let index = colorsFromFrontToBack.length - 1; index >= 0; index -= 1) {
      const paint = colorsFromFrontToBack[index];
      const foreground = paint ? parseCssColorExtended(paint) : null;
      if (!foreground || foreground.a <= 0) continue;
      if (foreground.a >= 1) {
        background = foreground;
      } else if (background) {
        background = compositeOver(foreground, background);
      }
    }
    return background
      ? { kind: "known", color: background }
      : { kind: "unknown", reason: "translucent" };
  };
  const liveView = liveDocument?.defaultView;
  const hasZeroOpacityAncestor = (element: Element): boolean => {
    for (
      let ancestor: Element | null = element;
      ancestor;
      ancestor = ancestor.parentElement
    ) {
      const inlineStyle = (ancestor as HTMLElement).style;
      const computedStyle = liveView?.getComputedStyle(ancestor);
      if (
        isZeroOpacity(inlineStyle) ||
        (computedStyle && isZeroOpacity(computedStyle))
      ) {
        return true;
      }
    }
    return false;
  };
  if (sampleElement) {
    if (!liveDocument || !liveView) {
      return { kind: "unknown", reason: "unmeasured" };
    }
    const nodeId = sampleElement.getAttribute("data-agent-native-node-id");
    const liveSampleElement =
      sampleElement === root.ownerDocument?.body
        ? liveDocument.body
        : sampleElement === root.ownerDocument?.documentElement
          ? liveDocument.documentElement
          : nodeId
            ? liveDocument.querySelector(
                `[data-agent-native-node-id="${CSS.escape(nodeId)}"]`,
              )
            : null;
    if (!liveSampleElement) {
      return { kind: "unknown", reason: "unmeasured" };
    }
    const hostRect = liveSampleElement.getBoundingClientRect();
    const hasOverlappingPositionedDescendant = Array.from(
      liveSampleElement.querySelectorAll("*"),
    ).some((descendant) => {
      const style = liveView.getComputedStyle(descendant);
      if (
        !["absolute", "fixed"].includes(style.position) ||
        ["none", "hidden", "collapse"].includes(style.display) ||
        ["hidden", "collapse"].includes(style.visibility) ||
        hasZeroOpacityAncestor(descendant)
      ) {
        return false;
      }
      const rect = descendant.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      if (hostRect.width <= 0 || hostRect.height <= 0) return true;
      if (rect.right <= hostRect.left) return false;
      if (rect.left >= hostRect.right) return false;
      if (rect.bottom <= hostRect.top) return false;
      return rect.top < hostRect.bottom;
    });
    // A flow insertion appends after existing children, where positioned
    // descendants can paint over it without inheriting the host's surface.
    if (hasOverlappingPositionedDescendant) {
      return { kind: "unknown", reason: "flow-overlap" };
    }
    const colors: string[] = [];
    for (
      let element: Element | null = liveSampleElement;
      element;
      element = element.parentElement
    ) {
      if (hasZeroOpacityAncestor(element)) continue;
      const includesBackgroundImage =
        includeDocumentBackground ||
        (element !== liveDocument.body &&
          element !== liveDocument.documentElement);
      const style = liveView.getComputedStyle(element);
      const unknownPaint = hasUnknownPaint(style, includesBackgroundImage);
      if (unknownPaint) return { kind: "unknown", reason: unknownPaint };
      if (
        includeDocumentBackground ||
        (element !== liveDocument.body &&
          element !== liveDocument.documentElement)
      ) {
        colors.push(style.backgroundColor);
      }
    }
    return compositePaintStack(colors);
  }
  if (
    liveDocument &&
    liveView &&
    typeof liveDocument.elementsFromPoint === "function"
  ) {
    const sampleX = x - liveView.scrollX;
    const sampleY = y - liveView.scrollY;
    const hits = elementsFromPointIncludingPointerTransparent(
      liveDocument,
      sampleX,
      sampleY,
    );
    const hitSet = new Set(hits);
    const colors: string[] = [];
    let opaqueForeground = false;
    const unseenAncestors: Element[] = [];
    const seenAncestors = new Set<Element>();
    for (const hit of hits) {
      if (hasZeroOpacityAncestor(hit)) continue;
      const includesBackgroundImage =
        includeDocumentBackground ||
        (hit !== liveDocument.body && hit !== liveDocument.documentElement);
      const style = liveView.getComputedStyle(hit);
      if (!opaqueForeground) {
        const unknownPaint = hasUnknownPaint(style, includesBackgroundImage);
        if (unknownPaint) return { kind: "unknown", reason: unknownPaint };
        if (["img", "video", "canvas"].includes(hit.localName.toLowerCase())) {
          return { kind: "unknown", reason: "unmeasured" };
        }
      }
      for (
        let element: Element | null = hit;
        !opaqueForeground && element;
        element = element.parentElement
      ) {
        if (element === hit) continue;
        const ancestorStyle = liveView.getComputedStyle(element);
        const unknownOpacity = hasUnknownPaint(ancestorStyle, false);
        if (unknownOpacity) {
          return { kind: "unknown", reason: unknownOpacity };
        }
      }
      if (
        includeDocumentBackground ||
        (hit !== liveDocument.body && hit !== liveDocument.documentElement)
      ) {
        colors.push(style.backgroundColor);
        const foreground = parseCssColorExtended(style.backgroundColor);
        if (foreground?.a === 1) opaqueForeground = true;
      }
      if (!opaqueForeground) {
        const svgPaint = svgPaintAtPoint(hit, style);
        if (svgPaint === "unmeasured") {
          return { kind: "unknown", reason: "unmeasured" };
        }
        if (svgPaint) {
          colors.push(svgPaint);
          const foreground = parseCssColorExtended(svgPaint);
          if (foreground?.a === 1) opaqueForeground = true;
        }
      }
      for (
        let element = hit.parentElement;
        element;
        element = element.parentElement
      ) {
        if (hitSet.has(element) || seenAncestors.has(element)) continue;
        seenAncestors.add(element);
        unseenAncestors.push(element);
      }
    }
    if (!opaqueForeground) {
      for (const element of unseenAncestors) {
        if (hasZeroOpacityAncestor(element)) continue;
        const includesBackgroundImage =
          includeDocumentBackground ||
          (element !== liveDocument.body &&
            element !== liveDocument.documentElement);
        const style = liveView.getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        if (
          style.visibility !== "visible" ||
          sampleX < rect.left ||
          sampleY < rect.top ||
          sampleX > rect.right ||
          sampleY > rect.bottom
        ) {
          continue;
        }
        const unknownPaint = hasUnknownPaint(style, includesBackgroundImage);
        if (unknownPaint) return { kind: "unknown", reason: unknownPaint };
        if (includesBackgroundImage) {
          colors.push(style.backgroundColor);
          const foreground = parseCssColorExtended(style.backgroundColor);
          if (foreground?.a === 1) break;
        }
      }
    }
    return compositePaintStack(colors);
  }

  const candidates: Array<{ color: string | null }> = [];
  for (const element of Array.from(root.querySelectorAll<HTMLElement>("*"))) {
    if (hasZeroOpacityAncestor(element)) continue;
    const rect = absoluteRect(element);
    if (
      !rect ||
      x < rect.x ||
      y < rect.y ||
      x > rect.x + rect.w ||
      y > rect.y + rect.h
    ) {
      continue;
    }
    const includesBackgroundImage =
      includeDocumentBackground ||
      (element !== root && element !== root.ownerDocument?.documentElement);
    const unknownPaint = hasUnknownPaint(
      element.style,
      includesBackgroundImage,
    );
    if (unknownPaint) return { kind: "unknown", reason: unknownPaint };
    const color =
      element.style.backgroundColor || element.style.background || null;
    if (color && parseCssColorExtended(color)) candidates.push({ color });
  }
  for (
    let element: Element | null = root;
    element;
    element = element.parentElement
  ) {
    const style = (element as HTMLElement).style;
    const includesBackgroundImage =
      includeDocumentBackground ||
      (element !== root && element !== root.ownerDocument?.documentElement);
    const unknownPaint = hasUnknownPaint(style, includesBackgroundImage);
    if (unknownPaint) return { kind: "unknown", reason: unknownPaint };
  }
  const colors: (string | null)[] = candidates
    .reverse()
    .map((candidate) => candidate.color);
  if (includeDocumentBackground) {
    for (
      let element: Element | null = root;
      element;
      element = element.parentElement
    ) {
      const style = (element as HTMLElement).style;
      colors.push(style.backgroundColor || style.background || null);
    }
  }
  return compositePaintStack(colors);
}

function textColorWithBestContrast(background: Rgb): string {
  const whiteContrast = contrastRatio({ r: 255, g: 255, b: 255 }, background);
  const blackContrast = contrastRatio({ r: 0, g: 0, b: 0 }, background);
  const whiteHasMoreContrast = whiteContrast > blackContrast;
  return defaultCanvasTextColor(whiteHasMoreContrast, !whiteHasMoreContrast);
}

/** Later siblings paint over earlier ones; z-index is ignored. */
function topmostBoxContaining(
  root: Element,
  x: number,
  y: number,
): Element | null {
  let topmost: Element | null = null;
  for (const element of Array.from(root.querySelectorAll("*"))) {
    const rect = absoluteRect(element);
    if (
      rect &&
      x >= rect.x &&
      y >= rect.y &&
      x <= rect.x + rect.w &&
      y <= rect.y + rect.h
    ) {
      topmost = element;
    }
  }
  return topmost;
}

export interface LayerSize {
  width: number;
  height: number;
}

/** A drawn frame adopts the absolutely placed host children it fully encloses, keeping them in place. */
function adoptEnclosedLayers(
  host: Element,
  frame: HTMLElement,
  box: { left: number; top: number; width: number; height: number },
  liveLayerSizes: ReadonlyMap<string, LayerSize> | undefined,
) {
  if (!liveLayerSizes?.size) return;
  const border = inlineBorderInset(frame);
  for (const child of Array.from(host.children)) {
    const id = child.getAttribute("data-agent-native-node-id");
    const size = id ? liveLayerSizes.get(id) : undefined;
    const style = (child as HTMLElement).style;
    if (!size || style.position !== "absolute") continue;
    if (!style.left.endsWith("px") || !style.top.endsWith("px")) continue;
    const left = Number.parseFloat(style.left);
    const top = Number.parseFloat(style.top);
    if (
      left < box.left ||
      top < box.top ||
      left + size.width > box.left + box.width ||
      top + size.height > box.top + box.height
    ) {
      continue;
    }
    style.left = `${Math.round(left - box.left - border.x)}px`;
    style.top = `${Math.round(top - box.top - border.y)}px`;
    frame.appendChild(child);
  }
}

export function canvasPrimitiveInsertionHostNodeId(
  content: string,
  primitive: CanvasPrimitiveInsert,
  preserveNegativePosition = false,
  liveDocument?: Document | null,
): { kind: "body" } | { kind: "frame"; nodeId: string } | null {
  if (typeof window === "undefined" || isStandaloneHttpUrl(content))
    return null;
  try {
    const doc = new DOMParser().parseFromString(content, "text/html");
    if (!doc.body) return null;
    const left = preserveNegativePosition
      ? Math.round(primitive.geometry.x)
      : Math.max(0, Math.round(primitive.geometry.x));
    const top = preserveNegativePosition
      ? Math.round(primitive.geometry.y)
      : Math.max(0, Math.round(primitive.geometry.y));
    const host = creationHostAt(doc.body, left, top, liveDocument)?.element;
    if (!host) return { kind: "body" };
    const id = host.getAttribute("data-agent-native-node-id");
    return id ? { kind: "frame", nodeId: id } : null;
  } catch {
    // coercion-ok: null is failure; the caller refuses insertion.
    return null;
  }
}

export function appendCanvasPrimitiveToHtml(
  content: string,
  primitive: CanvasPrimitiveInsert,
  options?: {
    preserveNegativePosition?: boolean;
    isBoardTarget?: boolean;
    positioning?: "absolute" | "flow";
    boardBackground?: string | null;
    liveDocument?: Document | null;
    liveLayerSizes?: ReadonlyMap<string, LayerSize>;
  },
): string | null {
  if (typeof window === "undefined") return null;
  if (isStandaloneHttpUrl(content)) return null;
  try {
    const doc = new DOMParser().parseFromString(content, "text/html");
    if (!doc.body) return null;
    const geometry = primitive.geometry;
    const explicitPathData = primitive.pathData?.trim()
      ? primitive.pathData
      : null;
    const preserveNegativePosition =
      options?.preserveNegativePosition || explicitPathData !== null;
    const left = preserveNegativePosition
      ? Math.round(geometry.x)
      : Math.max(0, Math.round(geometry.x));
    const top = preserveNegativePosition
      ? Math.round(geometry.y)
      : Math.max(0, Math.round(geometry.y));
    const width = Math.max(1, Math.round(geometry.width));
    const height = Math.max(1, Math.round(geometry.height));
    const nodeId = primitive.nodeId ?? uniqueLayerId(primitive.kind);
    const layerName = primitiveLayerName(primitive);
    const host = creationHostAt(doc.body, left, top, options?.liveDocument);
    const hostOrBody: Element = host?.element ?? doc.body;
    const hostLeft = host ? left - host.x - host.border.x : left;
    const hostTop = host ? top - host.y - host.border.y : top;
    const finishPrimitive = (element: Element): string => {
      const flow = options?.positioning === "flow";
      if (flow) {
        const style = (element as HTMLElement | SVGElement).style;
        for (const property of [
          "position",
          "left",
          "top",
          "right",
          "bottom",
          "inset",
        ] as const) {
          style.setProperty(
            property,
            property === "position" ? "relative" : "auto",
            "important",
          );
        }
      }
      const hostPosition =
        host?.live?.ownerDocument.defaultView?.getComputedStyle(
          host.live,
        ).position;
      if (
        host &&
        !flow &&
        hostPosition !== undefined &&
        !POSITIONED.has(hostPosition)
      ) {
        patchElementInlineStyle(host.element as HTMLElement, [
          { property: "position", value: "relative" },
        ]);
      }
      hostOrBody.insertBefore(
        element,
        flow && host ? flowInsertionReference(host, left, top) : null,
      );
      const content = `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
      return primitive.kind === "text"
        ? ensureGoogleFontLinkInHtml(content, "Inter")
        : content;
    };

    if (
      primitive.kind === "path" ||
      primitive.kind === "line" ||
      primitive.kind === "arrow"
    ) {
      const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
      const path = doc.createElementNS("http://www.w3.org/2000/svg", "path");
      const pathViewBoxWidth = Math.max(1, geometry.width);
      const pathViewBoxHeight = Math.max(1, geometry.height);
      const points = primitive.points?.length
        ? primitive.points
        : [
            { x: left, y: top + height / 2 },
            { x: left + width, y: top + height / 2 },
          ];
      const originX = Math.min(...points.map((point) => point.x));
      const originY = Math.min(...points.map((point) => point.y));
      path.setAttribute(
        "d",
        explicitPathData ??
          points
            .map((point, index) => {
              const command = index === 0 ? "M" : "L";
              return `${command} ${Math.round(point.x - originX)} ${Math.round(
                point.y - originY,
              )}`;
            })
            .join(" "),
      );
      const paint = canvasVectorPaint({
        outline: isClosedPathData(explicitPathData)
          ? "closed-path"
          : "open-path",
        fill: primitive.fill,
        stroke: primitive.stroke,
        strokeWidth: primitive.strokeWidth,
      });
      path.setAttribute("fill", paint.fill);
      if (explicitPathData && !isClosedPathData(explicitPathData)) {
        hidePenPathFill(path);
      }
      path.setAttribute("stroke", paint.stroke);
      path.setAttribute("stroke-width", String(paint.strokeWidth));
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
      const endpoints = vectorEndpointPairForPrimitive(
        primitive.kind,
        primitive.startPoint,
        primitive.endPoint,
      );
      const endpointDefs = vectorEndpointDefsMarkup(nodeId, endpoints);
      if (endpointDefs) {
        const defs = doc.createElementNS("http://www.w3.org/2000/svg", "defs");
        defs.setAttribute("data-an-vector-endpoints", "true");
        for (const side of ["start", "end"] as const) {
          const endpoint =
            endpoints[side === "start" ? "startPoint" : "endPoint"];
          const shape = endpoint === "none" ? null : endpoint;
          if (!shape) continue;
          const marker = doc.createElementNS(
            "http://www.w3.org/2000/svg",
            "marker",
          );
          const markerMarkup = endpointDefs.match(
            new RegExp(
              `<marker[^>]*data-an-vector-endpoint-marker="${side}"[\\s\\S]*?</marker>`,
            ),
          )?.[0];
          if (!markerMarkup) continue;
          const markerDoc = new DOMParser().parseFromString(
            `<svg xmlns="http://www.w3.org/2000/svg">${markerMarkup}</svg>`,
            "image/svg+xml",
          );
          const parsedMarker = markerDoc.documentElement.firstElementChild;
          if (!parsedMarker) continue;
          for (const attribute of Array.from(parsedMarker.attributes)) {
            marker.setAttribute(attribute.name, attribute.value);
          }
          for (const child of Array.from(parsedMarker.children)) {
            marker.appendChild(doc.importNode(child, true));
          }
          defs.appendChild(marker);
        }
        if (defs.children.length > 0) svg.appendChild(defs);
      }
      const endpointAttributes = vectorEndpointAttributesMarkup(
        nodeId,
        endpoints,
      );
      if (endpointAttributes) {
        for (const match of endpointAttributes.matchAll(
          /([\w-]+)="([^"]*)"/g,
        )) {
          path.setAttribute(match[1]!, match[2]!);
        }
      }
      svg.setAttribute("data-agent-native-node-id", nodeId);
      svg.setAttribute("data-agent-native-layer-name", layerName);
      svg.setAttribute("data-an-primitive", primitive.kind);
      svg.setAttribute(
        "viewBox",
        explicitPathData
          ? `${geometry.x} ${geometry.y} ${pathViewBoxWidth} ${pathViewBoxHeight}`
          : `0 0 ${width} ${height}`,
      );
      svg.setAttribute("preserveAspectRatio", "none");
      const box = explicitPathData
        ? {
            left: hostLeft + geometry.x - left,
            top: hostTop + geometry.y - top,
            width: pathViewBoxWidth,
            height: pathViewBoxHeight,
          }
        : { left: hostLeft, top: hostTop, width, height };
      svg.setAttribute(
        "style",
        [
          "position:absolute",
          `left:${box.left}px`,
          `top:${box.top}px`,
          `width:${box.width}px`,
          `height:${box.height}px`,
          "overflow:visible",
          `${VECTOR_START_ENDPOINT_PROPERTY}:${endpoints.startPoint}`,
          `${VECTOR_END_ENDPOINT_PROPERTY}:${endpoints.endPoint}`,
          geometry.rotation ? `transform:rotate(${geometry.rotation}deg)` : "",
        ]
          .filter(Boolean)
          .join(";"),
      );
      svg.appendChild(path);
      return finishPrimitive(svg);
    }

    if (primitive.kind === "polygon" || primitive.kind === "star") {
      const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
      const shapePath = doc.createElementNS(
        "http://www.w3.org/2000/svg",
        "path",
      );
      const polygonPaint = canvasVectorPaint({
        outline: "shape",
        fill: primitive.fill,
        stroke: primitive.stroke,
        strokeWidth: primitive.strokeWidth,
      });
      shapePath.setAttribute("fill", polygonPaint.fill);
      shapePath.setAttribute("stroke", polygonPaint.stroke);
      shapePath.setAttribute("stroke-width", String(polygonPaint.strokeWidth));
      shapePath.setAttribute("stroke-linejoin", "round");
      svg.setAttribute("data-agent-native-node-id", nodeId);
      svg.setAttribute("data-agent-native-layer-name", layerName);
      svg.setAttribute("data-an-primitive", primitive.kind);
      svg.setAttribute("preserveAspectRatio", "none");
      svg.setAttribute(
        "style",
        [
          "position:absolute",
          `left:${hostLeft}px`,
          `top:${hostTop}px`,
          `width:${width}px`,
          `height:${height}px`,
          "overflow:visible",
          geometry.rotation ? `transform:rotate(${geometry.rotation}deg)` : "",
        ]
          .filter(Boolean)
          .join(";"),
      );
      svg.appendChild(shapePath);
      updateCanvasPolygonSvgGeometry(svg, primitive.kind, width, height);
      return finishPrimitive(svg);
    }

    const element = doc.createElement("div");
    element.setAttribute("data-agent-native-node-id", nodeId);
    element.setAttribute("data-agent-native-layer-name", layerName);
    element.setAttribute("data-an-primitive", primitive.kind);
    element.style.position = "absolute";
    element.style.left = `${hostLeft}px`;
    element.style.top = `${hostTop}px`;
    if (primitive.kind === "text" && primitive.autoSize) {
      element.style.width = "max-content";
      element.style.height = "auto";
    } else if (primitive.kind === "text") {
      // The drawn height is a floor, not a fixed size: a fixed one stays
      // behind when the font size grows and leaves glyphs outside the box.
      element.style.width = `${width}px`;
      element.style.height = "auto";
      element.style.minHeight = `${height}px`;
    } else {
      element.style.width = `${width}px`;
      element.style.height = `${height}px`;
    }
    if (geometry.rotation) {
      element.style.transform = `rotate(${geometry.rotation}deg)`;
    }

    const canonical = canvasPrimitiveVisual(
      primitive.kind === "rectangle" ? "rect" : primitive.kind,
    );
    if (primitive.kind === "frame") {
      element.style.background = primitive.fill ?? defaultCanvasFrameFill();
      if (
        primitive.stroke !== undefined ||
        primitive.strokeWidth !== undefined
      ) {
        element.style.border = `${primitive.strokeWidth ?? 1}px solid ${primitive.stroke ?? canonical.border.split(" ").slice(2).join(" ")}`;
      }
      element.style.overflow = "hidden";
      adoptEnclosedLayers(
        hostOrBody,
        element,
        { left: hostLeft, top: hostTop, width, height },
        options?.liveLayerSizes,
      );
    } else if (primitive.kind === "text") {
      element.textContent = primitive.text ?? "";
      element.style.display = primitive.autoSize ? "inline-block" : "flex";
      if (!primitive.autoSize) {
        element.style.alignItems = "flex-start";
      }
      const boardSurfaceIsLight =
        options?.isBoardTarget === true
          ? resolveDestinationBackgroundLightnessOrNull([
              { color: options.boardBackground ?? null },
            ])
          : null;
      const usesFlowPositioning = options?.positioning === "flow";
      const boxUnderText = usesFlowPositioning
        ? hostOrBody
        : topmostBoxContaining(hostOrBody, left, top);
      const measuredIsLight = boxUnderText
        ? destinationBackgroundLightness(boxUnderText, options?.liveDocument)
        : options?.isBoardTarget === true && hostOrBody === doc.body
          ? null
          : destinationBackgroundLightness(hostOrBody, options?.liveDocument);
      const canSampleFlowHost = usesFlowPositioning && options?.liveDocument;
      const paintedSurface =
        usesFlowPositioning && !canSampleFlowHost
          ? null
          : paintedSurfaceAtPoint(
              doc.body,
              left,
              top,
              options?.liveDocument,
              options?.isBoardTarget !== true,
              options?.isBoardTarget === true
                ? (options.boardBackground ?? null)
                : defaultCanvasFrameFill(),
              options?.isBoardTarget === true &&
                options.boardBackground !== null &&
                options.boardBackground !== undefined,
              usesFlowPositioning ? boxUnderText : null,
            );
      const surfaceIsLight =
        paintedSurface?.kind === "unknown" &&
        paintedSurface.reason === "unmeasured" &&
        options?.isBoardTarget === true
          ? (boardSurfaceIsLight ?? measuredIsLight)
          : (measuredIsLight ?? boardSurfaceIsLight);
      const autoTextNeedsLightFill =
        surfaceIsLight === null
          ? options?.isBoardTarget === true
          : !surfaceIsLight;
      const sampledSurfaceIsLight =
        paintedSurface?.kind === "known"
          ? resolveDestinationBackgroundLightnessOrNull([
              {
                // guard:allow-raw-color — This RGB value feeds luminance parsing for arbitrary user-painted surfaces, not UI styling.
                color: `rgb(${paintedSurface.color.r} ${paintedSurface.color.g} ${paintedSurface.color.b})`,
              },
            ])
          : null;
      const measuredSurfaceDisagreesWithSample =
        !options?.liveDocument &&
        surfaceIsLight !== null &&
        sampledSurfaceIsLight !== null &&
        sampledSurfaceIsLight !== surfaceIsLight;
      const preserveInheritedTextColor =
        paintedSurface?.kind === "unknown" &&
        ((paintedSurface.reason === "translucent" &&
          !(boardSurfaceIsLight === null && measuredIsLight !== null)) ||
          (paintedSurface.reason === "background-image" &&
            options?.isBoardTarget !== true) ||
          paintedSurface.reason === "flow-overlap" ||
          (surfaceIsLight === null && options?.isBoardTarget !== true));
      const resolvedTextColor =
        primitive.fill ??
        (paintedSurface?.kind === "known" && !measuredSurfaceDisagreesWithSample
          ? textColorWithBestContrast(paintedSurface.color)
          : preserveInheritedTextColor
            ? "currentColor"
            : defaultCanvasTextColor(
                autoTextNeedsLightFill,
                measuredSurfaceDisagreesWithSample && surfaceIsLight === true,
              ));
      element.style.color = resolvedTextColor;
      if (primitive.fill === undefined) {
        element.setAttribute(BOARD_TEXT_AUTO_COLOR_MARKER, "");
      }
      element.style.fontSize = "16px";
      element.style.lineHeight = "1.2";
      element.style.whiteSpace = "pre-wrap";
      element.style.border = canonical.border;
      element.style.borderRadius = canonical.borderRadius;
      element.style.fontFamily = CANVAS_TEXT_DEFAULT_FONT_FAMILY;
    } else if (primitive.kind === "ellipse") {
      element.style.background = primitive.fill ?? canonical.background;
      element.style.border =
        primitive.stroke !== undefined || primitive.strokeWidth !== undefined
          ? `${primitive.strokeWidth ?? 1}px solid ${primitive.stroke ?? canonical.border.split(" ").slice(2).join(" ")}`
          : canonical.border;
      element.style.borderRadius = canonical.borderRadius;
    } else {
      element.style.background = primitive.fill ?? canonical.background;
      element.style.border =
        primitive.stroke !== undefined || primitive.strokeWidth !== undefined
          ? `${primitive.strokeWidth ?? 1}px solid ${primitive.stroke ?? canonical.border.split(" ").slice(2).join(" ")}`
          : canonical.border;
      element.style.borderRadius = canonical.borderRadius;
    }

    return finishPrimitive(element);
  } catch {
    return null;
  }
}

export function extractCanvasPrimitiveHtml(
  content: string,
  nodeId: string,
): string | null {
  if (typeof window === "undefined") return null;
  try {
    const doc = new DOMParser().parseFromString(content, "text/html");
    const safeNodeId = nodeId.replace(/["\\]/g, "\\$&");
    const matches = doc.querySelectorAll(
      `[data-agent-native-node-id="${safeNodeId}"]`,
    );
    if (matches.length !== 1) return null;
    return matches[0]?.outerHTML ?? null;
  } catch {
    return null;
  }
}
