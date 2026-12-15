import { cssLengthNumber } from "./position-helpers";
import { isMixedValue } from "./selection-helpers";

export type StrokeSide = "top" | "right" | "bottom" | "left";
export type StrokeSidesMode = "all" | StrokeSide | "custom";

export const STROKE_SIDES: readonly StrokeSide[] = [
  "top",
  "right",
  "bottom",
  "left",
];

export type SideWidths = Record<StrokeSide, number>;

const SIDE_PROPERTY: Record<StrokeSide, string> = {
  top: "borderTopWidth",
  right: "borderRightWidth",
  bottom: "borderBottomWidth",
  left: "borderLeftWidth",
};

export function readBorderSideWidths(styles: Record<string, string>): {
  widths: SideWidths;
  mixed: boolean;
} {
  const uniform = cssLengthNumber(styles.borderWidth);
  const widths = {
    top: uniform,
    right: uniform,
    bottom: uniform,
    left: uniform,
  };
  let mixed = false;
  for (const side of STROKE_SIDES) {
    const value = styles[SIDE_PROPERTY[side]];
    if (!value) continue;
    if (isMixedValue(value)) mixed = true;
    else widths[side] = cssLengthNumber(value);
  }
  return { widths, mixed };
}

export function strokeSidesMode(widths: SideWidths): StrokeSidesMode {
  const drawn = STROKE_SIDES.filter((side) => widths[side] > 0);
  const only = drawn.length === 1 ? drawn.pop() : undefined;
  if (only) return only;
  const first = widths.top;
  return STROKE_SIDES.every((side) => widths[side] === first)
    ? "all"
    : "custom";
}

export function strokeSidesWidth(widths: SideWidths): number {
  return Math.max(...STROKE_SIDES.map((side) => widths[side]));
}

export function sideWidthsPatch(widths: SideWidths): Record<string, string> {
  const patch: Record<string, string> = {};
  for (const side of STROKE_SIDES) {
    patch[SIDE_PROPERTY[side]] = `${widths[side]}px`;
  }
  return patch;
}

export function widthsForMode(
  mode: Exclude<StrokeSidesMode, "custom">,
  width: number,
): SideWidths {
  return {
    top: mode === "all" || mode === "top" ? width : 0,
    right: mode === "all" || mode === "right" ? width : 0,
    bottom: mode === "all" || mode === "bottom" ? width : 0,
    left: mode === "all" || mode === "left" ? width : 0,
  };
}

export function sidePropertyName(side: StrokeSide): string {
  return SIDE_PROPERTY[side];
}

export function readDashPattern(
  value: string | undefined,
): { dash: number; gap: number } | null {
  if (!value || value === "none" || isMixedValue(value)) return null;
  const lengths = value
    .split(/[\s,]+/)
    .map((part) => parseFloat(part))
    .filter((length) => Number.isFinite(length));
  if (lengths.length === 0 || lengths.every((length) => length === 0)) {
    return null;
  }
  const [dash = 0, gap = dash] = lengths;
  return { dash, gap };
}

export function dashPatternValue(dash: number, gap: number): string {
  return `${dash}px ${gap}px`;
}
