import type { StylePatch } from "./layout-operations";

export type AbsolutePositionPlan =
  | { status: "planned"; patch: StylePatch }
  | { status: "unmeasurable"; reason: string };

const PROBE_DISTANCE = 100;
const RENDER_TOLERANCE = 0.5;
const CLEARED_INSETS = [
  ["inset", "auto"],
  ["left", "auto"],
  ["right", "auto"],
  ["top", "auto"],
  ["bottom", "auto"],
] as const;

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function usedPixels(value: string): number | null {
  const match = /^-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?px$/i.exec(value.trim());
  if (!match) return null;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function roundTo(value: number, places: number): number {
  const scale = 10 ** places;
  return Math.round(value * scale) / scale || 0;
}

function renderedRect(element: Element): Rect {
  const rect = element.getBoundingClientRect();
  return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
}

function sameRect(a: Rect, b: Rect): boolean {
  return (
    Math.abs(a.x - b.x) <= RENDER_TOLERANCE &&
    Math.abs(a.y - b.y) <= RENDER_TOLERANCE &&
    Math.abs(a.width - b.width) <= RENDER_TOLERANCE &&
    Math.abs(a.height - b.height) <= RENDER_TOLERANCE
  );
}

export function planAbsoluteEntry(element: HTMLElement): AbsolutePositionPlan {
  const view = element.ownerDocument.defaultView;
  if (!view || element.getClientRects().length === 0) {
    return { status: "unmeasurable", reason: "not-rendered" };
  }
  const styles = view.getComputedStyle(element);
  const width = usedPixels(styles.width);
  const height = usedPixels(styles.height);
  if (width === null || height === null) {
    return { status: "unmeasurable", reason: "size-unreadable" };
  }
  const inFlow = renderedRect(element);
  const savedStyle = element.getAttribute("style");
  const pin = (left: number, top: number): Rect => {
    for (const [property, value] of [
      ["position", "absolute"],
      ["inset", "auto"],
      ["right", "auto"],
      ["bottom", "auto"],
      ["left", `${left}px`],
      ["top", `${top}px`],
      ["width", `${width}px`],
      ["height", `${height}px`],
    ] as const) {
      element.style.setProperty(property, value, "important");
    }
    return renderedRect(element);
  };
  try {
    const origin = pin(0, 0);
    const alongX = pin(PROBE_DISTANCE, 0);
    const alongY = pin(0, PROBE_DISTANCE);
    const a = (alongX.x - origin.x) / PROBE_DISTANCE;
    const b = (alongX.y - origin.y) / PROBE_DISTANCE;
    const c = (alongY.x - origin.x) / PROBE_DISTANCE;
    const d = (alongY.y - origin.y) / PROBE_DISTANCE;
    const determinant = a * d - b * c;
    if (!Number.isFinite(determinant) || Math.abs(determinant) < 1e-8) {
      return { status: "unmeasurable", reason: "transform-singular" };
    }
    const dx = inFlow.x - origin.x;
    const dy = inFlow.y - origin.y;
    const left = roundTo((d * dx - c * dy) / determinant, 2);
    const top = roundTo((-b * dx + a * dy) / determinant, 2);
    if (!Number.isFinite(left) || !Number.isFinite(top)) {
      return { status: "unmeasurable", reason: "offset-unreadable" };
    }
    if (!sameRect(pin(left, top), inFlow)) {
      return { status: "unmeasurable", reason: "position-not-reproducible" };
    }
    return {
      status: "planned",
      patch: [
        ["position", "absolute"],
        ["inset", "auto"],
        ["right", "auto"],
        ["bottom", "auto"],
        ["left", `${left}px`],
        ["top", `${top}px`],
        ["width", `${roundTo(width, 2)}px`],
        ["height", `${roundTo(height, 2)}px`],
      ],
    };
  } finally {
    if (savedStyle === null) element.removeAttribute("style");
    else element.setAttribute("style", savedStyle);
  }
}

function insetAxisIsStretched(
  element: Element,
  names: { start: string; end: string; size: string },
): boolean {
  const computedStyleMap: unknown = Reflect.get(element, "computedStyleMap");
  if (typeof computedStyleMap !== "function") return true;
  const isAuto = (property: string) =>
    String(computedStyleMap.call(element).get(property)).trim() === "auto";
  return !isAuto(names.start) && !isAuto(names.end) && isAuto(names.size);
}

export function planAbsoluteExit(
  element: HTMLElement,
  authoredTransform: string | undefined,
): AbsolutePositionPlan {
  const view = element.ownerDocument.defaultView;
  if (!view || element.getClientRects().length === 0) {
    return { status: "unmeasurable", reason: "not-rendered" };
  }
  const styles = view.getComputedStyle(element);
  const patch: Array<readonly [string, string]> = [["position", "relative"]];
  patch.push(...CLEARED_INSETS);
  const frozenSizes: Array<readonly [string, string]> = [];
  for (const [names, used] of [
    [{ start: "left", end: "right", size: "width" }, styles.width],
    [{ start: "top", end: "bottom", size: "height" }, styles.height],
  ] as const) {
    if (!insetAxisIsStretched(element, names)) continue;
    const pixels = usedPixels(used);
    if (pixels === null) {
      return { status: "unmeasurable", reason: "size-unreadable" };
    }
    frozenSizes.push([names.size, `${roundTo(pixels, 2)}px`]);
  }
  patch.push(...frozenSizes);
  const withoutCentering = withoutTranslateFunctions(authoredTransform);
  if (withoutCentering !== undefined)
    patch.push(["transform", withoutCentering]);
  return { status: "planned", patch };
}

export function withoutTranslateFunctions(
  transform: string | undefined,
): string | undefined {
  if (!transform || !/translate[XY]\(/.test(transform)) return undefined;
  const remaining = transform
    .replace(/translate[XY]\([^)]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return remaining || "none";
}
