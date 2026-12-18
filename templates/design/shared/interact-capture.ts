import { parse, serialize, type DefaultTreeAdapterTypes } from "parse5";

import type { CapturedElement, FrameLocation } from "./app-frames.js";
import { itemAt } from "./item-at.js";

export const INTERACT_SELECT = "agent-native:interact-select";
export const INTERACT_MARK = "agent-native:interact-mark";
export const INTERACT_CAPTURE = "agent-native:interact-capture";
export const INTERACT_READY = "agent-native:interact-capture-ready";
export const INTERACT_PING = "agent-native:interact-capture-ping";
export const INTERACT_PICK = "agent-native:interact-pick";
export const INTERACT_MARK_RECT = "agent-native:interact-mark-rect";
export const INTERACT_CANCEL = "agent-native:interact-select-cancel";
export const INTERACT_CAPTURE_RESULT = "agent-native:interact-capture-result";
export const INTERACT_REVIEW_WATCH = "agent-native:interact-review-watch";
export const INTERACT_ALT_STATE = "agent-native:alt-state";
export const INTERACT_LIVE_CONTEXTMENU = "agent-native:live-contextmenu";

export const CAPTURE_ROOT_ATTRIBUTE = "data-agent-native-capture-root";
export const CAPTURE_FRAME_STYLE_ATTRIBUTE = "data-agent-native-capture-frame";

export const CAPTURE_MAX_CHARS = 5_000_000;
export const CAPTURE_MAX_DIMENSION_PX = 20_000;
export const CAPTURE_MAX_ELEMENTS = 20_000;

export type InteractCaptureMode = "page" | "visible" | "part";

export interface InteractRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface InteractPickStep {
  sourceId: string | null;
  selector: string;
  tag: string;
  rect: InteractRect;
}

export interface InteractCaptureViewport {
  width: number;
  height: number;
  scrollX: number;
  scrollY: number;
}

export interface InteractCaptureApp {
  location: FrameLocation;
  elements: Record<string, CapturedElement>;
}

export type InteractCaptureResult =
  | {
      ok: true;
      html: string;
      viewport: InteractCaptureViewport;
      documentHeight: number;
      part?: { nodeId: string; width: number; height: number };
      app?: InteractCaptureApp;
    }
  | {
      ok: false;
      reason:
        | "snapshot-unavailable"
        | "snapshot-too-large"
        | "nothing-picked"
        | "busy";
    };

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function parseRect(value: unknown): InteractRect | null {
  if (!value || typeof value !== "object") return null;
  const rect = value as Record<string, unknown>;
  if (
    !finite(rect.left) ||
    !finite(rect.top) ||
    !finite(rect.width) ||
    !finite(rect.height)
  ) {
    return null;
  }
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  };
}

export function parseInteractPickChain(
  value: unknown,
): InteractPickStep[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 64) {
    return null;
  }
  const chain: InteractPickStep[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") return null;
    const step = raw as Record<string, unknown>;
    const rect = parseRect(step.rect);
    if (
      !rect ||
      typeof step.selector !== "string" ||
      !step.selector ||
      step.selector.length > 4096 ||
      typeof step.tag !== "string" ||
      (step.sourceId !== null &&
        (typeof step.sourceId !== "string" || step.sourceId.length > 256))
    ) {
      return null;
    }
    chain.push({
      sourceId: step.sourceId || null,
      selector: step.selector,
      tag: step.tag.toLowerCase(),
      rect,
    });
  }
  return chain;
}

export function parseInteractRect(value: unknown): InteractRect | null {
  return parseRect(value);
}

function parseViewport(value: unknown): InteractCaptureViewport | null {
  if (!value || typeof value !== "object") return null;
  const viewport = value as Record<string, unknown>;
  if (
    !finite(viewport.width) ||
    !finite(viewport.height) ||
    !finite(viewport.scrollX) ||
    !finite(viewport.scrollY) ||
    viewport.width <= 0 ||
    viewport.height <= 0
  ) {
    return null;
  }
  return {
    width: viewport.width,
    height: viewport.height,
    scrollX: viewport.scrollX,
    scrollY: viewport.scrollY,
  };
}

function boundedString(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= max;
}

const MAX_TOKENS_PER_ELEMENT = 24;

function parseTokens(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== "object") return undefined;
  const tokens: Record<string, string> = {};
  for (const [property, name] of Object.entries(value).slice(
    0,
    MAX_TOKENS_PER_ELEMENT,
  )) {
    if (
      boundedString(property, 64) &&
      boundedString(name, 64) &&
      /^--[\w-]+$/.test(name)
    ) {
      tokens[property] = name;
    }
  }
  return Object.keys(tokens).length ? tokens : undefined;
}

export function parseInteractCaptureApp(
  value: unknown,
): InteractCaptureApp | null {
  if (!value || typeof value !== "object") return null;
  const app = value as Record<string, unknown>;
  const location = app.location as Record<string, unknown> | null;
  if (
    !location ||
    typeof location !== "object" ||
    !boundedString(location.route, 4096) ||
    !location.route.startsWith("/") ||
    (location.state !== undefined && !boundedString(location.state, 256)) ||
    !finite(location.width) ||
    location.width <= 0
  ) {
    return null;
  }
  if (!app.elements || typeof app.elements !== "object") return null;
  const entries = Object.entries(app.elements as Record<string, unknown>);
  if (entries.length > CAPTURE_MAX_ELEMENTS) return null;
  const elements: Record<string, CapturedElement> = {};
  for (const [nodeId, raw] of entries) {
    const anchor = (raw as { anchor?: Record<string, unknown> } | null)?.anchor;
    if (
      !boundedString(nodeId, 256) ||
      !anchor ||
      !boundedString(anchor.file, 1024) ||
      !finite(anchor.line) ||
      !finite(anchor.column)
    ) {
      return null;
    }
    const marks = raw as {
      variant?: unknown;
      tokens?: unknown;
      dataBound?: unknown;
      text?: unknown;
    };
    const tokens = parseTokens(marks.tokens);
    elements[nodeId] = {
      anchor: { file: anchor.file, line: anchor.line, column: anchor.column },
      ...(boundedString(marks.variant, 64) ? { variant: marks.variant } : {}),
      ...(tokens ? { tokens } : {}),
      ...(boundedString(marks.text, 80) ? { text: marks.text } : {}),
      ...(Array.isArray(marks.dataBound) && marks.dataBound.includes("text")
        ? { dataBound: ["text"] }
        : {}),
    };
  }
  return {
    location: {
      route: location.route,
      ...(location.state !== undefined ? { state: location.state } : {}),
      width: location.width,
    },
    elements,
  };
}

export function parseInteractCaptureResult(
  value: unknown,
): InteractCaptureResult {
  const unavailable = { ok: false, reason: "snapshot-unavailable" } as const;
  if (!value || typeof value !== "object") return unavailable;
  const result = value as Record<string, unknown>;
  if (result.ok === false) {
    return result.reason === "snapshot-too-large" ||
      result.reason === "nothing-picked" ||
      result.reason === "busy"
      ? { ok: false, reason: result.reason }
      : unavailable;
  }
  const viewport = parseViewport(result.viewport);
  if (
    result.ok !== true ||
    typeof result.html !== "string" ||
    !result.html.trim() ||
    !viewport ||
    !finite(result.documentHeight)
  ) {
    return unavailable;
  }
  if (result.html.length > CAPTURE_MAX_CHARS) {
    return { ok: false, reason: "snapshot-too-large" };
  }
  let part: { nodeId: string; width: number; height: number } | undefined;
  if (result.part !== undefined) {
    const raw = result.part as Record<string, unknown> | null;
    if (
      !raw ||
      typeof raw.nodeId !== "string" ||
      !raw.nodeId ||
      !finite(raw.width) ||
      !finite(raw.height)
    ) {
      return unavailable;
    }
    part = { nodeId: raw.nodeId, width: raw.width, height: raw.height };
  }
  const elementCount = Object.keys(
    (result.app as { elements?: object } | undefined)?.elements ?? {},
  ).length;
  if (elementCount > CAPTURE_MAX_ELEMENTS) {
    return { ok: false, reason: "snapshot-too-large" };
  }
  const app =
    result.app === undefined ? undefined : parseInteractCaptureApp(result.app);
  if (app === null) return unavailable;
  return {
    ok: true,
    html: result.html,
    viewport,
    documentHeight: result.documentHeight,
    ...(part ? { part } : {}),
    ...(app ? { app } : {}),
  };
}

type Element = DefaultTreeAdapterTypes.Element;
type ParentNode = DefaultTreeAdapterTypes.ParentNode;

function isElement(node: unknown): node is Element {
  return Boolean(node && typeof node === "object" && "tagName" in node);
}

function attribute(element: Element, name: string): string | undefined {
  return element.attrs.find((attr) => attr.name === name)?.value;
}

function findElements(
  root: ParentNode,
  matches: (element: Element) => boolean,
): Element[] {
  const found: Element[] = [];
  const stack: unknown[] = [...root.childNodes];
  while (stack.length > 0) {
    const node = stack.pop();
    if (!isElement(node)) continue;
    if (matches(node)) found.push(node);
    stack.push(...node.childNodes);
  }
  return found;
}

function documentParts(document: DefaultTreeAdapterTypes.Document) {
  const html = document.childNodes.find(
    (node): node is Element => isElement(node) && node.tagName === "html",
  );
  const head = html?.childNodes.find(
    (node): node is Element => isElement(node) && node.tagName === "head",
  );
  const body = html?.childNodes.find(
    (node): node is Element => isElement(node) && node.tagName === "body",
  );
  return { html, head, body };
}

function styleElement(head: Element, css: string): Element {
  const fragment = parse(
    `<style ${CAPTURE_FRAME_STYLE_ATTRIBUTE}>${css}</style>`,
  );
  const style = documentParts(fragment).head?.childNodes.find(isElement);
  if (!style) {
    // guard:allow-bare-error — invariant: parse5 always puts a lone <style> in the head.
    throw new Error("capture frame style did not parse");
  }
  style.parentNode = head;
  return style;
}

export type ShapeCaptureFailure =
  | "document-invalid"
  | "part-not-found"
  | "part-ambiguous"
  | "viewport-required";

export function shapeCapturedHtml(
  html: string,
  options: {
    mode: InteractCaptureMode;
    nodeId?: string;
    viewport?: InteractCaptureViewport;
  },
): { ok: true; html: string } | { ok: false; reason: ShapeCaptureFailure } {
  const document = parse(html);
  const { head, body } = documentParts(document);
  if (!head || !body) return { ok: false, reason: "document-invalid" };

  if (options.mode === "part") {
    let roots = findElements(
      body,
      (element) => attribute(element, CAPTURE_ROOT_ATTRIBUTE) !== undefined,
    );
    if (roots.length === 0 && options.nodeId) {
      roots = findElements(
        body,
        (element) =>
          attribute(element, "data-agent-native-node-id") === options.nodeId,
      );
    }
    if (roots.length > 1) return { ok: false, reason: "part-ambiguous" };
    const root = itemAt(roots, 0);
    if (!root) return { ok: false, reason: "part-not-found" };
    root.attrs = root.attrs.filter(
      (attr) => attr.name !== CAPTURE_ROOT_ATTRIBUTE,
    );
    const bodyStyles = body.childNodes.filter(
      (node) => isElement(node) && node.tagName === "style",
    );
    root.parentNode = body;
    body.childNodes = [...bodyStyles, root];
  } else {
    for (const marked of findElements(
      body,
      (element) => attribute(element, CAPTURE_ROOT_ATTRIBUTE) !== undefined,
    )) {
      marked.attrs = marked.attrs.filter(
        (attr) => attr.name !== CAPTURE_ROOT_ATTRIBUTE,
      );
    }
  }

  if (options.mode === "visible") {
    const viewport = options.viewport;
    if (!viewport) return { ok: false, reason: "viewport-required" };
    const width = Math.round(viewport.width);
    const height = Math.round(viewport.height);
    const scrollX = Math.round(viewport.scrollX);
    const scrollY = Math.round(viewport.scrollY);
    const offset =
      scrollX || scrollY
        ? `body{position:relative;top:${-scrollY}px;left:${-scrollX}px}`
        : "";
    head.childNodes.push(
      styleElement(
        head,
        `html{width:${width}px;height:${height}px;overflow:hidden}${offset}`,
      ),
    );
  }
  return { ok: true, html: serialize(document) };
}

export function captureFilename(sourceFilename: string): string {
  const dotIndex = sourceFilename.lastIndexOf(".");
  const base =
    dotIndex > 0 ? sourceFilename.slice(0, dotIndex) : sourceFilename;
  return `${base}-capture.html`;
}
