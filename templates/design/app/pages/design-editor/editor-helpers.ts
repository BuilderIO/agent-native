import { getBrowserTabId } from "@agent-native/core/client/hooks";
import { buildSignInReturnHref } from "@agent-native/core/client/sign-in-return";
import { buildCodeLayerProjection } from "@shared/code-layer";
import { resolveSourceEquivalentSelector } from "@shared/source-equivalent-selector";

import type { ElementInfo } from "@/components/design/types";
import { designSelectionStateKeysForTab } from "@/hooks/use-navigation-state";
import type {
  PostAuthDesignIntent,
  RuntimeLayerSnapshot,
} from "@/pages/design-editor/command-types";
import {
  measureAbsoluteSiblingVisualOrigin,
  measurePositionCoordinateContext,
  positionCoordinateRenderOffsetForWindow,
} from "@/pages/design-editor/position-coordinate-context";

export function designSelectionStateKeys(): string[] {
  return designSelectionStateKeysForTab(getBrowserTabId());
}

export function runtimeMultiplicityForElementProvenance(
  snapshots: Record<string, RuntimeLayerSnapshot>,
  info: ElementInfo | null | undefined,
): number {
  const provenance = info?.provenance;
  const runtimeComponent = info?.runtimeComponent;
  const hasInvocationProvenance = Boolean(
    runtimeComponent?.sourceFile &&
    runtimeComponent.line &&
    runtimeComponent.column,
  );
  const sourceFile = hasInvocationProvenance
    ? runtimeComponent?.sourceFile
    : provenance?.sourceFile;
  const line = hasInvocationProvenance
    ? runtimeComponent?.line
    : provenance?.line;
  const column = hasInvocationProvenance
    ? runtimeComponent?.column
    : provenance?.column;
  const componentName = hasInvocationProvenance
    ? runtimeComponent?.name
    : provenance?.component;
  if (!sourceFile || !line || !column) {
    return 1;
  }
  let count = 0;
  const invocationKeys = hasInvocationProvenance
    ? new Set<string>()
    : undefined;
  for (const snapshot of Object.values(snapshots)) {
    const projection = buildCodeLayerProjection(snapshot.html);
    for (const node of projection.nodes) {
      const attrs = node.dataAttributes;
      if (
        hasInvocationProvenance &&
        runtimeComponent?.componentId &&
        attrs["data-agent-native-runtime-component-id"] !==
          runtimeComponent.componentId
      ) {
        continue;
      }
      const sourceFileAttribute = hasInvocationProvenance
        ? "data-source-owner-file"
        : "data-source-file";
      const lineAttribute = hasInvocationProvenance
        ? "data-source-owner-line"
        : "data-source-line";
      const columnAttribute = hasInvocationProvenance
        ? "data-source-owner-column"
        : "data-source-column";
      if (
        attrs[sourceFileAttribute] === sourceFile &&
        Number(attrs[lineAttribute]) === line &&
        Number(attrs[columnAttribute]) === column &&
        (!componentName || attrs["data-component-name"] === componentName)
      ) {
        if (invocationKeys) {
          invocationKeys.add(
            JSON.stringify([
              runtimeComponent?.componentId ?? "",
              attrs[sourceFileAttribute],
              attrs[lineAttribute],
              attrs[columnAttribute],
              attrs["data-source-owner-key"] ?? "",
              attrs["data-component-name"] ?? "",
            ]),
          );
        } else {
          count += 1;
        }
      }
    }
  }
  return Math.max(1, invocationKeys?.size ?? count);
}

export function buildSignInHrefForDesignIntent(
  intent: PostAuthDesignIntent,
): string {
  if (typeof window === "undefined") return buildSignInReturnHref();
  return buildSignInReturnHref({
    returnTo: `${window.location.pathname}?intent=${encodeURIComponent(intent)}`,
  });
}

export function buildSignInHrefForComment(): string {
  if (typeof window === "undefined") return buildSignInReturnHref();
  return buildSignInReturnHref({
    returnTo: `${window.location.pathname}${window.location.search}`,
  });
}

export function isSupersededSelectionEcho(
  incoming: ElementInfo,
  current: ElementInfo | null,
): boolean {
  if (incoming.runtimeSourceId?.trim()) return false;
  if (!current) return false;
  const incomingId = incoming.sourceId?.trim();
  const currentId = current.sourceId?.trim();
  if (incomingId && currentId) return incomingId !== currentId;
  const incomingSelector = incoming.selector?.trim();
  const currentSelector = current.selector?.trim();
  if (incomingSelector && currentSelector)
    return incomingSelector !== currentSelector;
  return false;
}

export function describeSelectionForHost(element: ElementInfo): {
  label: string;
  detail: string;
} {
  const text = element.textContent?.trim();
  const label =
    element.provenance?.component ||
    element.componentName ||
    (text ? text.slice(0, 60) : "") ||
    element.tagName.toLowerCase();
  const provenance = element.provenance;
  const sourceFile = provenance?.sourceFile
    ? `${provenance.sourceFile}${provenance.line ? `:${provenance.line}` : ""}`
    : null;
  const classSelector = element.classes?.length
    ? `${element.tagName.toLowerCase()}.${element.classes.slice(0, 2).join(".")}`
    : null;
  const detail =
    sourceFile ??
    classSelector ??
    element.selector ??
    element.tagName.toLowerCase();
  return { label, detail };
}

export function reloadRunningAppPreviewFrames(): void {
  if (typeof document === "undefined") return;
  const frames = document.querySelectorAll<HTMLIFrameElement>(
    "iframe[data-design-preview-iframe]",
  );
  for (const frame of frames) {
    const src = frame.getAttribute("src");
    if (!src) continue;
    let origin: string;
    try {
      origin = new URL(src, window.location.href).origin;
      // coercion-ok: an unparsable src names no container to reload.
    } catch {
      continue;
    }
    if (origin === window.location.origin) continue;
    frame.contentWindow?.postMessage({ type: "agentNative.reload" }, origin);
  }
}

function pxOffset(raw: string | undefined): number | undefined {
  if (!raw || !/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:px)?$/u.test(raw.trim())) {
    return undefined;
  }
  return Number.parseFloat(raw);
}

// The bridge writes a dragged layer's left/top on every move tick, and the
// inspector adds that live offset to this measurement. Measuring the moved
// layer counts the offset twice, so mid-drag the rect is taken back to the
// left/top the selection was captured at.
function activeMoveDragOffset(
  view: Window,
  node: HTMLElement,
  info: ElementInfo,
  transform: ElementInfo["positionContainingBlockTransform"],
): { x: number; y: number } | null {
  if (
    !(view as Window & { __agentNativeLayerMoveActive?: boolean })
      .__agentNativeLayerMoveActive
  ) {
    return null;
  }
  const capturedLeft =
    pxOffset(info.computedStyles.left) ?? pxOffset(info.inlineStyles?.left);
  const capturedTop =
    pxOffset(info.computedStyles.top) ?? pxOffset(info.inlineStyles?.top);
  const liveLeft = pxOffset(node.style.left);
  const liveTop = pxOffset(node.style.top);
  if (
    capturedLeft === undefined ||
    capturedTop === undefined ||
    liveLeft === undefined ||
    liveTop === undefined
  ) {
    return null;
  }
  const dLeft = liveLeft - capturedLeft;
  const dTop = liveTop - capturedTop;
  if (dLeft === 0 && dTop === 0) return null;
  const { a, b, c, d } = transform ?? { a: 1, b: 0, c: 0, d: 1 };
  return { x: a * dLeft + c * dTop, y: b * dLeft + d * dTop };
}

export function withMeasuredGeometry(
  info: ElementInfo,
  screenId?: string,
  options?: {
    measureAbsoluteSiblingVisualOrigin?: boolean;
    previewIframe?: HTMLIFrameElement;
  },
): ElementInfo {
  if (typeof document === "undefined") return info;
  const selector = info.runtimeSelector ?? info.selector;
  if (!selector) return info;
  const owning =
    options?.previewIframe ??
    (screenId
      ? document.querySelector<HTMLIFrameElement>(
          `iframe[data-design-preview-iframe][data-screen-iframe-id="${CSS.escape(screenId)}"]`,
        )
      : null);
  if (screenId && !owning) return info;
  const frames = owning
    ? [owning]
    : Array.from(
        document.querySelectorAll<HTMLIFrameElement>(
          "iframe[data-design-preview-iframe]",
        ),
      );
  for (const frame of frames) {
    let node: Element | null = null;
    try {
      const frameDocument = frame.contentDocument;
      node = frameDocument
        ? resolveSourceEquivalentSelector(frameDocument, selector)
        : null;
    } catch {
      node = null;
    }
    if (!node) continue;
    const rect = node.getBoundingClientRect();
    let box = {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
    };
    if (node.getAttribute("data-an-primitive") === "boolean-operand") {
      const geometry = node as SVGGraphicsElement;
      const bounds = geometry.getBBox?.();
      const matrix = geometry.getScreenCTM?.();
      if (bounds && matrix) {
        const points: [number, number][] = [
          [bounds.x, bounds.y],
          [bounds.x + bounds.width, bounds.y],
          [bounds.x, bounds.y + bounds.height],
          [bounds.x + bounds.width, bounds.y + bounds.height],
        ];
        const xs = points.map(
          ([x, y]) => matrix.a * x + matrix.c * y + matrix.e,
        );
        const ys = points.map(
          ([x, y]) => matrix.b * x + matrix.d * y + matrix.f,
        );
        const left = Math.min(...xs);
        const top = Math.min(...ys);
        box = {
          x: left,
          y: top,
          width: Math.max(...xs) - left,
          height: Math.max(...ys) - top,
        };
      }
    }
    if (
      !options?.measureAbsoluteSiblingVisualOrigin &&
      box.width <= 0 &&
      box.height <= 0
    ) {
      continue;
    }
    const parent =
      node.getAttribute("data-an-primitive") === "boolean-operand"
        ? (node.closest('svg[data-an-primitive="boolean"]') ??
          node.parentElement)
        : node.parentElement;
    const parentBox = parent?.getBoundingClientRect();
    const view = frame.contentWindow;
    const renderOffset = view
      ? positionCoordinateRenderOffsetForWindow(view)
      : null;
    const positionCoordinateContext =
      view && renderOffset
        ? measurePositionCoordinateContext(node, view, renderOffset)
        : undefined;
    const absoluteSiblingVisualOrigin =
      options?.measureAbsoluteSiblingVisualOrigin && view && renderOffset
        ? measureAbsoluteSiblingVisualOrigin(node, view, renderOffset)
        : undefined;
    if (!positionCoordinateContext && !absoluteSiblingVisualOrigin) return info;
    const moveOffset =
      view && node instanceof (view as Window & typeof globalThis).HTMLElement
        ? activeMoveDragOffset(
            view,
            node,
            info,
            positionCoordinateContext?.positionContainingBlockTransform,
          )
        : null;
    if (moveOffset) {
      box = { ...box, x: box.x - moveOffset.x, y: box.y - moveOffset.y };
    }
    const scrollX = view?.scrollX ?? 0;
    const scrollY = view?.scrollY ?? 0;
    const computed = frame.contentWindow?.getComputedStyle(node);
    return {
      ...info,
      boundingRect: {
        x: box.x + scrollX,
        y: box.y + scrollY,
        width: box.width,
        height: box.height,
      },
      parentBoundingRect: parentBox
        ? {
            x: parentBox.x + scrollX,
            y: parentBox.y + scrollY,
            width: parentBox.width,
            height: parentBox.height,
          }
        : undefined,
      ...(positionCoordinateContext ?? {}),
      ...(absoluteSiblingVisualOrigin ? { absoluteSiblingVisualOrigin } : {}),
      computedStyles: computed
        ? {
            color: computed.color,
            fontFamily: computed.fontFamily,
            fontSize: computed.fontSize,
            fontStyle: computed.fontStyle,
            fontWeight: computed.fontWeight,
            letterSpacing: computed.letterSpacing,
            lineHeight: computed.lineHeight,
            textAlign: computed.textAlign,
            textDecorationLine: computed.textDecorationLine,
            textTransform: computed.textTransform,
            textWrap: computed.getPropertyValue("text-wrap"),
            wordBreak: computed.wordBreak,
            overflowWrap: computed.overflowWrap,
            ...info.computedStyles,
            width: computed.width,
            height: computed.height,
          }
        : info.computedStyles,
    };
  }
  return info;
}

// For state setters fed by bridge echoes and re-measurements: returning the
// previous object when nothing changed keeps the whole editor from re-rendering.
export function samePlainData(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (
    typeof a !== "object" ||
    typeof b !== "object" ||
    a === null ||
    b === null ||
    Array.isArray(a) !== Array.isArray(b)
  ) {
    return false;
  }
  // An undefined field and a missing one serialize the same, and merges produce both.
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    if (
      !samePlainData(
        (a as Record<string, unknown>)[key],
        (b as Record<string, unknown>)[key],
      )
    ) {
      return false;
    }
  }
  return true;
}
