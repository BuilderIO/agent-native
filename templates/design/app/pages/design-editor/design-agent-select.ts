import { stripInlineBytes } from "@agent-native/core/shared";
import {
  registerAgentSelectable,
  useAgentSelectableSource,
  type AgentSelectable,
} from "@agent-native/toolkit/app/agent-select";
import type { SourceAnchor } from "@shared/app-frames";
import { restoreCanvasImageUrls } from "@shared/canvas-image-url";
import { useEffect, useMemo, useRef } from "react";

import { canvasImageProxyOrigin } from "@/components/design/design-canvas/canvas-image-sources";
import { nodeRepromptSubtreeExcerpt } from "@/lib/node-reprompt";

const NODE_ID_ATTRIBUTE = "data-agent-native-node-id";
const LAYER_NAME_ATTRIBUTE = "data-agent-native-layer-name";
const TITLE_LIMIT = 28;
const TEXT_LIMIT = 200;

export interface DesignSelectScreen {
  id: string;
  filename: string;
}

/** Design files; only HTML files render as screens on the canvas. */
export interface DesignSelectFile extends DesignSelectScreen {
  fileType: string;
}

function escapeAttribute(value: string): string {
  return CSS.escape(value);
}

// innerText keeps the breaks between blocks that textContent runs together.
function renderedText(element: Element): string {
  // Not instanceof: an element inside a screen iframe has its own HTMLElement.
  const rendered = (element as Partial<HTMLElement>).innerText;
  return typeof rendered === "string" ? rendered : element.textContent;
}

function excerpt(text: string, limit: number): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  return collapsed.length > limit
    ? `${collapsed.slice(0, limit - 3)}...`
    : collapsed;
}

function screenTitle(filename: string): string {
  return filename.replace(/\.[^./]+$/, "") || filename;
}

/** The screen's frame on the canvas, or its preview iframe in single view. */
export function designScreenElement(screenId: string): Element | null {
  const id = escapeAttribute(screenId);
  return (
    document.querySelector(`[data-frame-id="${id}"]`) ??
    document.querySelector(`[data-screen-iframe-id="${id}"]`)
  );
}

export function designScreenSelectable(
  designId: string,
  designTitle: string,
  screen: DesignSelectScreen,
): AgentSelectable {
  return {
    kind: "screen",
    id: screen.id,
    title: screenTitle(screen.filename),
    getContext: () =>
      [
        `Selected screen in design "${designTitle}".`,
        `designId: ${designId}`,
        `fileId: ${screen.id}`,
        `Screen: ${screen.filename}`,
      ].join("\n"),
    getElement: () => designScreenElement(screen.id),
  };
}

/**
 * The layer in its screen's iframe, found again by node id so an iframe
 * reload or re-render keeps the pick.
 */
export function findDesignLayer(
  frame: Element,
  screenId: string,
  nodeId: string,
): Element | null {
  // Breakpoint frames carry their own id (`<screen>::bp-<width>`), so a
  // remounted frame is found by the id the picked one had.
  const frameId = frame.getAttribute("data-screen-iframe-id") ?? screenId;
  const host = frame.isConnected
    ? frame
    : document.querySelector(
        `[data-screen-iframe-id="${escapeAttribute(frameId)}"]`,
      );
  let frameDocument: Document | null | undefined;
  try {
    frameDocument = (host as HTMLIFrameElement | null)?.contentDocument;
  } catch {
    // coercion-ok: a frame that turned cross-origin cannot show the layer; the parent check decides
    return null;
  }
  return (
    frameDocument?.querySelector(
      `[${NODE_ID_ATTRIBUTE}="${escapeAttribute(nodeId)}"]`,
    ) ?? null
  );
}

/**
 * The layer a pointer target inside a screen's iframe belongs to, as a
 * selectable, or null outside a screen document or a layer.
 */
export function designElementSelectable(
  designId: string,
  designTitle: string,
  screens: readonly DesignSelectScreen[],
  target: Element,
): AgentSelectable | null {
  const frame = target.ownerDocument.defaultView?.frameElement;
  if (!frame || frame.ownerDocument === target.ownerDocument) return null;
  const screenId =
    frame.closest("[data-frame-id]")?.getAttribute("data-frame-id") ??
    frame.getAttribute("data-screen-iframe-id");
  const screen = screens.find((candidate) => candidate.id === screenId);
  const element = target.closest(`[${NODE_ID_ATTRIBUTE}]`);
  // The document root carries a node id too; it is the screen, not a layer.
  const root = target.ownerDocument;
  if (
    !screen ||
    !element ||
    element === root.documentElement ||
    element === root.body
  ) {
    return null;
  }
  const nodeId = element.getAttribute(NODE_ID_ATTRIBUTE)?.trim();
  if (!nodeId) return null;
  const layerName = element.getAttribute(LAYER_NAME_ATTRIBUTE)?.trim();
  const tag = element.tagName.toLowerCase();
  const text = excerpt(renderedText(element), TEXT_LIMIT);
  const label = excerpt(text || layerName || tag, TITLE_LIMIT);
  return {
    kind: "element",
    id: `${screen.id}/${nodeId}`,
    parent: { kind: "screen", id: screen.id },
    title: label,
    getContext: () => {
      const outerHtmlExcerpt = stripInlineBytes(
        nodeRepromptSubtreeExcerpt(
          restoreCanvasImageUrls(element.outerHTML, canvasImageProxyOrigin()),
        ),
        "placeholder",
      );
      return [
        `Selected design element in design "${designTitle}".`,
        `designId: ${designId}`,
        `fileId: ${screen.id}`,
        `Active screen: ${screen.filename}`,
        `target: ${nodeId}`,
        `targetNodeId: ${nodeId}`,
        `Element: <${tag}> ${label}`,
        layerName ? `Layer: ${layerName}` : "",
        text ? `Text: ${text}` : "",
        outerHtmlExcerpt
          ? `--- selected element (outerHTML excerpt, truncated) ---\n${outerHtmlExcerpt}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");
    },
    getElement: () => findDesignLayer(frame, screen.id, nodeId),
  };
}

export function liveElementSelectable({
  screenId,
  route,
  tag,
  label,
  layerId,
  sourceAnchor,
}: {
  screenId: string;
  route: string | null;
  tag: string;
  label: string;
  layerId: string;
  sourceAnchor: SourceAnchor | null;
}): AgentSelectable {
  const title = excerpt(label, TITLE_LIMIT);
  return {
    kind: "element",
    id: `${screenId}/${layerId}`,
    title,
    getContext: () =>
      [
        `Selected live app element: ${title}`,
        `fileId: ${screenId}`,
        `targetNodeId: ${layerId}`,
        `Tag: ${tag}`,
        `Route: ${route ?? "unknown"}`,
        sourceAnchor
          ? `Code location: ${sourceAnchor.file}:${sourceAnchor.line}`
          : "Code location: unavailable",
      ].join("\n"),
    getElement: () => designScreenElement(screenId),
  };
}

/** Offer the design's screens and their layers to the composer's Select mode. */
export function useDesignAgentSelect(
  designId: string | undefined,
  designTitle: string | undefined,
  files: readonly DesignSelectFile[],
): void {
  const title = designTitle?.trim() || designId || "";
  const screens = useMemo(
    () => files.filter((file) => file.fileType === "html"),
    [files],
  );
  const screenKey = screens
    .map((screen) => `${screen.id}\u0000${screen.filename}`)
    .join("\n");

  // Re-register only when the screen list's content changes, not its identity.
  const screensRef = useRef(screens);
  screensRef.current = screens;

  useEffect(() => {
    if (!designId || !screenKey) return;
    const unregister = screensRef.current.map((screen) =>
      registerAgentSelectable(designScreenSelectable(designId, title, screen)),
    );
    return () => unregister.forEach((release) => release());
  }, [designId, screenKey, title]);

  useAgentSelectableSource(
    designId && screens.length > 0
      ? (target) => designElementSelectable(designId, title, screens, target)
      : null,
  );
}
