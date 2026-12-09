import { newGradientStopId } from "@agent-native/toolkit/ui/base-ui/gradient-pane";
import {
  defaultGradientEndColor,
  normalizeCssColor,
  parseCssColor,
  rgbaToCss,
  withCssColorAlpha,
} from "@shared/color-utils";
import {
  gradientStopWithFillOpacity,
  gradientFillInterpolation,
  readGradientFillOpacity,
} from "@shared/gradient-opacity";

export type GradientKind = "linear" | "radial" | "angular" | "diamond";

export interface GradientStopValue {
  id: string;
  color: string;
  position: number;
}

export interface GradientValue {
  kind: GradientKind;
  opacity?: number;
  interpolation?: string;
  angle: number;
  geometry?: { kind: GradientKind; css: string };
  stops: GradientStopValue[];
}

export interface GradientEditSessionTarget {
  frameOrDraftId: string;
  cssValue: string;
  onChange: (nextCss: string, meta?: { phase: "preview" | "commit" }) => void;
}

const BLACK = { r: 0, g: 0, b: 0, a: 1 };

const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

function sortedStops(stops: GradientStopValue[]): GradientStopValue[] {
  return [...stops].sort((a, b) => a.position - b.position);
}

export function gradientToCss(value: GradientValue): string {
  const interpolation =
    value.interpolation ??
    gradientFillInterpolation(
      value.stops.map((stop) => stop.color),
      value.opacity,
    );
  const colorSpace = interpolation ? ` ${interpolation}` : "";
  const stops = sortedStops(value.stops)
    .map(
      (stop) =>
        `${gradientStopWithFillOpacity(normalizeColor(stop.color), value.opacity)} ${round(stop.position)}%`,
    )
    .join(", ");

  const authored =
    value.geometry?.kind === value.kind ? value.geometry.css : undefined;
  const radial = (shape: string) => {
    const prelude = `${authored ?? shape}${colorSpace}`.trim();
    return `radial-gradient(${prelude ? `${prelude}, ` : ""}${stops})`;
  };

  switch (value.kind) {
    case "radial":
      return radial("circle at center");
    case "diamond":
      return radial("ellipse closest-side at center");
    case "angular":
      return `conic-gradient(from ${round(value.angle)}deg ${authored ?? "at center"}${colorSpace}, ${stops})`;
    case "linear": {
      const direction =
        authored && CORNER_ANGLES.get(authored) === value.angle
          ? authored
          : `${round(value.angle)}deg`;
      return `linear-gradient(${direction}${colorSpace}, ${stops})`;
    }
  }
}

function normalizeColor(color: string): string {
  return normalizeCssColor(color) ?? color;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

const nextStopId = newGradientStopId;

export function defaultGradient(
  kind: GradientKind,
  baseColor = rgbaToCss(BLACK),
): GradientValue {
  const opaque = {
    ...(parseCssColor(baseColor) ?? { r: 0, g: 0, b: 0 }),
    a: 1,
  };
  const firstStopColor = withCssColorAlpha(baseColor, 1) ?? rgbaToCss(opaque);
  return {
    kind,
    angle: kind === "linear" ? 180 : kind === "angular" ? 90 : 0,
    stops: [
      { id: nextStopId(), color: firstStopColor, position: 0 },
      {
        id: nextStopId(),
        color: rgbaToCss(defaultGradientEndColor(opaque)),
        position: 100,
      },
    ],
  };
}

const GRADIENT_FN_RE = /^(linear|radial|conic)-gradient\s*\(([\s\S]*)\)\s*$/i;
const ANGLE_RE = /(-?\d+(?:\.\d+)?)deg/;
const INTERPOLATION_RE =
  /\bin\s+[a-z0-9-]+(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?/i;
const SIDE_ANGLES = new Map([
  ["to top", 0],
  ["to right", 90],
  ["to bottom", 180],
  ["to left", 270],
]);
const CORNER_ANGLES = new Map([
  ["to top right", 45],
  ["to bottom right", 135],
  ["to bottom left", 225],
  ["to top left", 315],
]);

function normalizeDirection(direction: string): string {
  const words = direction.toLowerCase().split(/\s+/);
  const vertical = words.find((word) => word === "top" || word === "bottom");
  const horizontal = words.find((word) => word === "left" || word === "right");
  return ["to", vertical, horizontal].filter(Boolean).join(" ");
}
function splitTopLevel(input: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of input) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

export function parseGradientCss(
  value: string,
  fallbackKind: GradientKind = "linear",
): GradientValue | null {
  const match = value.trim().match(GRADIENT_FN_RE);
  if (!match) return null;

  const [, rawFn = "", body = ""] = match;
  const fn = rawFn.toLowerCase();
  const segments = splitTopLevel(body);
  if (segments.length === 0) return null;

  let kind: GradientKind = fallbackKind;
  let angle = fn === "linear" ? 180 : 90;
  let stopStart = 0;
  let geometryCss: string | undefined;

  const first = segments.find((_, index) => index === 0);
  if (first === undefined) return null;
  const prelude = first.replace(INTERPOLATION_RE, "").trim();
  const looksLikeStop =
    /#|rgb|hsl|^\s*[a-z]+\s+\d/i.test(first) && fn === "linear"
      ? ANGLE_RE.test(first) === false && /%/.test(first)
      : false;

  if (fn === "linear") {
    kind = "linear";
    const angleMatch = first.match(ANGLE_RE);
    if (angleMatch) {
      angle = Number(angleMatch[1]);
      stopStart = 1;
    } else if (/^to\s+/i.test(prelude)) {
      const direction = normalizeDirection(prelude);
      const corner = CORNER_ANGLES.get(direction);
      angle = SIDE_ANGLES.get(direction) ?? corner ?? angle;
      if (corner !== undefined) geometryCss = direction;
      stopStart = 1;
    } else if (!looksLikeStop && /^\s*(circle|ellipse|from|at)/i.test(first)) {
      stopStart = 1;
    }
  } else if (fn === "radial") {
    kind =
      /ellipse\s+closest-side/i.test(first) ||
      /closest-corner/i.test(first) ||
      fallbackKind === "diamond"
        ? "diamond"
        : "radial";
    if (/circle|ellipse|at\s|closest-|farthest-/i.test(first)) stopStart = 1;
    geometryCss = stopStart === 1 || /^in\s/i.test(first) ? prelude : "";
  } else if (fn === "conic") {
    kind = "angular";
    const angleMatch = first.match(ANGLE_RE);
    angle = angleMatch ? Number(angleMatch[1]) : 0;
    if (/from|at\s/i.test(first)) stopStart = 1;
    if (stopStart === 1) geometryCss = prelude.match(/\bat\s+.+$/i)?.[0];
  }

  if (/^in\s/i.test(first)) stopStart = 1;
  const interpolation =
    stopStart === 1 ? first.match(INTERPOLATION_RE)?.[0] : undefined;
  const stopSegments = segments.slice(stopStart);
  const stops: GradientStopValue[] = [];
  stopSegments.forEach((seg, index) => {
    const posMatch = seg.match(/(-?\d+(?:\.\d+)?)%\s*$/);
    const color = posMatch ? seg.slice(0, posMatch.index).trim() : seg.trim();
    if (!color) return;
    const position = posMatch
      ? clamp(Number(posMatch[1]), 0, 100)
      : (index / Math.max(1, stopSegments.length - 1)) * 100;
    stops.push({ id: nextStopId(), color, position });
  });

  if (stops.length < 2) return null;
  const fill = readGradientFillOpacity(stops);
  return {
    kind,
    angle,
    ...(geometryCss !== undefined
      ? { geometry: { kind, css: geometryCss } }
      : {}),
    stops: fill.stops,
    ...(interpolation ? { interpolation } : {}),
    ...(fill.opacity !== 100 ? { opacity: fill.opacity } : {}),
  };
}
