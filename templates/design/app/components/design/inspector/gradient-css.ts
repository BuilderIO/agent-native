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

  switch (value.kind) {
    case "linear":
      return `linear-gradient(${round(value.angle)}deg${colorSpace}, ${stops})`;
    case "radial":
      return `radial-gradient(circle at center${colorSpace}, ${stops})`;
    case "diamond":
      return `radial-gradient(ellipse closest-side at center${colorSpace}, ${stops})`;
    case "angular":
      return `conic-gradient(from ${round(value.angle)}deg at center${colorSpace}, ${stops})`;
    default:
      return `linear-gradient(${round(value.angle)}deg${colorSpace}, ${stops})`;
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

  const first = segments.find((_, index) => index === 0);
  if (first === undefined) return null;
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
    } else if (/to\s+/i.test(first)) {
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
    if (/circle|ellipse|at\s|closest-/i.test(first)) stopStart = 1;
  } else if (fn === "conic") {
    kind = "angular";
    const angleMatch = first.match(ANGLE_RE);
    if (angleMatch) angle = Number(angleMatch[1]);
    if (/from|at\s/i.test(first)) stopStart = 1;
  }

  if (/^in\s/i.test(first)) stopStart = 1;
  const interpolation =
    stopStart === 1
      ? first.match(
          /\bin\s+[a-z0-9-]+(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?/i,
        )?.[0]
      : undefined;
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
    stops: fill.stops,
    ...(interpolation ? { interpolation } : {}),
    ...(fill.opacity !== 100 ? { opacity: fill.opacity } : {}),
  };
}
