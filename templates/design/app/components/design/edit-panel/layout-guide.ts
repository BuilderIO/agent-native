import { parseCssColor, rgbaToHex } from "@shared/color-utils";

import type { ElementInfo } from "../types";
import {
  alignCssLayerValues,
  joinCssLayers,
  splitCssLayers,
} from "./fill-gradient-helpers";
import type {
  StyleChangeHandler,
  StylesChangeHandler,
} from "./style-change-types";

export type LayoutGuideKind = "grid" | "columns" | "rows";
export type LayoutGuideAlignment = "stretch" | "start" | "center" | "end";

export interface LayoutGuide {
  kind: LayoutGuideKind;
  count: number;
  alignment: LayoutGuideAlignment;
  size: number;
  inset: number;
  gap: number;
  /** Hex with alpha, e.g. `#0000001a`. */
  color: string;
  visible: boolean;
}

export const DEFAULT_LAYOUT_GUIDE: LayoutGuide = {
  kind: "grid",
  count: 5,
  alignment: "stretch",
  size: 10,
  inset: 0,
  gap: 20,
  color: "#0000001a",
  visible: true,
};

/**
 * Settings live in this custom property; the drawing is background layers
 * built from them. Computed styles and the saved source drop CSS comments, so
 * nothing else on the frame can carry the settings back to the inspector.
 */
export const LAYOUT_GUIDES_PROPERTY = "--an-layout-guides";

/**
 * Every drawn layer paints through this never-defined property, which marks
 * it as a guide in the inline style (a var() keeps the text unparsed there).
 */
const GUIDE_PAINT = "--an-layout-guide";

/** The single guide earlier builds drew; it never worked, so it only gets cleaned up. */
const LEGACY_GUIDE_LAYER =
  "repeating-linear-gradient(to right, color-mix(in srgb, var(--canvas-accent) 22%, transparent) 0 1px, transparent 1px calc(100% / 12))";

export function isLayoutGuideLayer(layer: string): boolean {
  const normalized = layer.replace(/\s+/g, " ").trim();
  return (
    normalized.includes(`var(${GUIDE_PAINT},`) ||
    normalized === LEGACY_GUIDE_LAYER
  );
}

const KINDS = new Set<LayoutGuideKind>(["grid", "columns", "rows"]);
const ALIGNMENTS = new Set<LayoutGuideAlignment>([
  "stretch",
  "start",
  "center",
  "end",
]);

export function normalizeGuideColor(value: string): string {
  const parsed = parseCssColor(value);
  return parsed ? rgbaToHex(parsed, true) : DEFAULT_LAYOUT_GUIDE.color;
}

function serializeGuides(guides: LayoutGuide[]): string {
  return guides
    .map((guide) =>
      [
        guide.kind,
        guide.count,
        guide.alignment,
        guide.size,
        guide.inset,
        guide.gap,
        guide.color,
        guide.visible ? 1 : 0,
      ].join(" "),
    )
    .join(", ");
}

export function readLayoutGuides(element: ElementInfo): LayoutGuide[] {
  const raw = element.inlineStyles?.[LAYOUT_GUIDES_PROPERTY]?.trim();
  if (!raw) return [];
  const guides: LayoutGuide[] = [];
  for (const entry of raw.split(",")) {
    const [kind, count, alignment, size, inset, gap, color, visible] = entry
      .trim()
      .split(/\s+/);
    const numbers = [count, size, inset, gap].map(Number);
    if (
      !KINDS.has(kind as LayoutGuideKind) ||
      !ALIGNMENTS.has(alignment as LayoutGuideAlignment) ||
      numbers.some((value) => !Number.isFinite(value)) ||
      !color
    ) {
      continue;
    }
    guides.push({
      kind: kind as LayoutGuideKind,
      count: Math.max(1, Math.round(numbers[0]!)),
      alignment: alignment as LayoutGuideAlignment,
      size: Math.max(1, numbers[1]!),
      inset: Math.max(0, numbers[2]!),
      gap: Math.max(0, numbers[3]!),
      color,
      visible: visible !== "0",
    });
  }
  return guides;
}

interface GuideLayer {
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
  backgroundRepeat: string;
}

function guideLayers(guide: LayoutGuide): GuideLayer[] {
  const paint = `var(${GUIDE_PAINT}, ${guide.color})`;
  if (guide.kind === "grid") {
    return (["right", "bottom"] as const).map((direction) => ({
      backgroundImage: `repeating-linear-gradient(to ${direction}, ${paint} 0 1px, transparent 1px ${guide.size}px)`,
      backgroundSize: "auto",
      backgroundPosition: "0% 0%",
      backgroundRepeat: "repeat",
    }));
  }
  const across = guide.kind === "columns";
  const direction = across ? "right" : "bottom";
  const gutters = (guide.count - 1) * guide.gap;
  const band = (length: string) =>
    across ? `${length} 100%` : `100% ${length}`;
  if (guide.alignment === "stretch") {
    const track = `calc((100% - ${gutters}px) / ${guide.count})`;
    const period = `calc((100% - ${gutters}px) / ${guide.count} + ${guide.gap}px)`;
    return [
      {
        backgroundImage: `repeating-linear-gradient(to ${direction}, ${paint} 0 ${track}, transparent ${track} ${period})`,
        backgroundSize: band(`calc(100% - ${guide.inset * 2}px)`),
        backgroundPosition: across
          ? `${guide.inset}px 0%`
          : `0% ${guide.inset}px`,
        backgroundRepeat: "no-repeat",
      },
    ];
  }
  const total = guide.count * guide.size + gutters;
  const edge = across ? "left" : "top";
  const far = across ? "right" : "bottom";
  const cross = across ? "top 0%" : "left 0%";
  const position =
    guide.alignment === "center"
      ? "center"
      : `${guide.alignment === "start" ? edge : far} ${guide.inset}px ${cross}`;
  return [
    {
      backgroundImage: `repeating-linear-gradient(to ${direction}, ${paint} 0 ${guide.size}px, transparent ${guide.size}px ${guide.size + guide.gap}px)`,
      backgroundSize: band(`${total}px`),
      backgroundPosition: position,
      backgroundRepeat: "no-repeat",
    },
  ];
}

const LAYER_PROPERTY_DEFAULTS = {
  backgroundImage: "none",
  backgroundSize: "auto",
  backgroundRepeat: "repeat",
  backgroundPosition: "0% 0%",
} as const;

type LayerProperty = keyof typeof LAYER_PROPERTY_DEFAULTS;

const LAYER_PROPERTIES = Object.keys(
  LAYER_PROPERTY_DEFAULTS,
) as LayerProperty[];

function layerLists(
  styles: Record<string, string> | undefined,
): Record<LayerProperty, string[]> {
  const image = styles?.backgroundImage;
  const images = !image || image === "none" ? [] : splitCssLayers(image);
  return Object.fromEntries(
    LAYER_PROPERTIES.map((property) => [
      property,
      property === "backgroundImage"
        ? images
        : alignCssLayerValues(
            splitCssLayers(styles?.[property] ?? ""),
            images.length,
            LAYER_PROPERTY_DEFAULTS[property],
          ),
    ]),
  ) as Record<LayerProperty, string[]>;
}

function guideIndexes(element: ElementInfo): number[] {
  return splitCssLayers(element.inlineStyles?.backgroundImage ?? "").flatMap(
    (layer, index) => (isLayoutGuideLayer(layer) ? [index] : []),
  );
}

function joinLayerList(property: LayerProperty, layers: string[]): string {
  return layers.length
    ? joinCssLayers(layers)
    : LAYER_PROPERTY_DEFAULTS[property];
}

/**
 * The patch that draws `guides` on the frame. The frame's own background
 * layers stay below them, in order.
 */
export function layoutGuidesPatch(
  element: ElementInfo,
  guides: LayoutGuide[],
): Record<string, string> {
  const skip = new Set(guideIndexes(element));
  const source =
    element.inlineStyles?.backgroundImage !== undefined
      ? element.inlineStyles
      : element.computedStyles;
  const own = layerLists(source);
  const drawn = guides.filter((guide) => guide.visible).flatMap(guideLayers);
  const patch: Record<string, string> = {
    [LAYOUT_GUIDES_PROPERTY]: serializeGuides(guides),
  };
  for (const property of LAYER_PROPERTIES) {
    patch[property] = joinLayerList(property, [
      ...drawn.map((layer) => layer[property]),
      ...own[property].filter((_, index) => !skip.has(index)),
    ]);
  }
  return patch;
}

/**
 * The element and write handlers the Fill section sees: guide layers are
 * hidden from its layer lists and put back in front on every write, so editing
 * fills never shows a guide as an image or drops it.
 */
export function hideLayoutGuideFromFills(
  element: ElementInfo,
  onStyleChange: StyleChangeHandler,
  onStylesChange: StylesChangeHandler | undefined,
): {
  element: ElementInfo;
  onStyleChange: StyleChangeHandler;
  onStylesChange: StylesChangeHandler | undefined;
} {
  const indexes = guideIndexes(element);
  if (!indexes.length) return { element, onStyleChange, onStylesChange };
  const skip = new Set(indexes);
  const inline = layerLists(element.inlineStyles);
  const computed = layerLists(element.computedStyles);
  const guideValues = Object.fromEntries(
    LAYER_PROPERTIES.map((property) => [
      property,
      indexes.map((index) => inline[property][index]!),
    ]),
  ) as Record<LayerProperty, string[]>;
  const without = (
    styles: Record<string, string> | undefined,
    lists: Record<LayerProperty, string[]>,
  ) => {
    if (!styles) return styles;
    const next = { ...styles };
    for (const property of LAYER_PROPERTIES) {
      if (styles[property] === undefined) continue;
      next[property] = joinLayerList(
        property,
        lists[property].filter((_, index) => !skip.has(index)),
      );
    }
    return next;
  };
  const restore = (property: string, value: string) => {
    if (!(property in LAYER_PROPERTY_DEFAULTS)) return value;
    const key = property as LayerProperty;
    const layers = !value || value === "none" ? [] : splitCssLayers(value);
    return joinCssLayers([...guideValues[key], ...layers]);
  };
  return {
    element: {
      ...element,
      computedStyles: without(element.computedStyles, computed)!,
      inlineStyles: without(element.inlineStyles, inline),
    },
    onStyleChange: (property, value, meta) =>
      onStyleChange(property, restore(property, value), meta),
    onStylesChange: onStylesChange
      ? (styles, meta) =>
          onStylesChange(
            Object.fromEntries(
              Object.entries(styles).map(([property, value]) => [
                property,
                restore(property, value),
              ]),
            ),
            meta,
          )
      : undefined,
  };
}
