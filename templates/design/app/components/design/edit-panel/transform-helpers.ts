import type { ElementInfo } from "../types";
import { authoredStyleValue } from "./interaction-state-helpers";

const ROTATE_FN_PATTERN =
  /rotate[Zz]?\(\s*([+-]?[\d.]+(?:e[+-]?\d+)?)(deg|rad|turn|grad)?\s*\)/i;

export function parseRotationValue(transform: string | undefined): number {
  if (!transform || transform === "none") return 0;
  const match = transform.match(ROTATE_FN_PATTERN);
  if (match) {
    const value = Number(match[1]);
    if (Number.isFinite(value)) {
      const unit = (match[2] || "deg").toLowerCase();
      const deg =
        unit === "rad"
          ? value * (180 / Math.PI)
          : unit === "turn"
            ? value * 360
            : unit === "grad"
              ? value * 0.9
              : value;
      return Math.round(deg * 10) / 10;
    }
  }
  if (typeof DOMMatrixReadOnly !== "undefined") {
    try {
      const m = new DOMMatrixReadOnly(transform);
      return Math.round(((Math.atan2(m.b, m.a) * 180) / Math.PI) * 10) / 10;
    } catch {
      // Unparseable transform — fall through to 0.
    }
  }
  return 0;
}

export function sharedRotationValue(
  elements: readonly ElementInfo[],
): number | undefined {
  const rotations = elements.map((element) =>
    parseRotationValue(authoredStyleValue(element, "transform")),
  );
  return rotations.every((rotation) => rotation === rotations[0])
    ? rotations[0]
    : undefined;
}

function scaleFactor(part: string): number {
  return part.endsWith("%") ? Number(part.slice(0, -1)) / 100 : Number(part);
}

export function parseScaleValue(value: string | undefined): [number, number] {
  if (!value || value === "none") return [1, 1];
  const parts = value.trim().split(/\s+/).map(scaleFactor);
  const x = parts[0] ?? Number.NaN;
  const y = parts.length > 1 ? (parts[1] ?? Number.NaN) : x;
  return [Number.isFinite(x) ? x : 1, Number.isFinite(y) ? y : 1];
}

export type FlipProperty = "flipX" | "flipY";

export function isFlipProperty(property: string): property is FlipProperty {
  return property === "flipX" || property === "flipY";
}

export function flipScale(value: string | undefined, flip: FlipProperty) {
  const [x, y] = parseScaleValue(value);
  return flip === "flipX" ? `${-x} ${y}` : `${x} ${-y}`;
}

export function normalizeRotationDegrees(degrees: number): number {
  if (!Number.isFinite(degrees)) return 0;
  let normalized = degrees % 360;
  if (normalized > 180) normalized -= 360;
  else if (normalized <= -180) normalized += 360;
  return Object.is(normalized, -0) ? 0 : normalized;
}

function decomposeMatrix(transform: string) {
  const match = /^\s*matrix\(([^)]*)\)\s*$/i.exec(transform);
  if (!match) return null;
  const [, body] = match;
  if (typeof body !== "string") return null;
  const parts = body.split(",").map((part) => Number(part.trim()));
  if (parts.length !== 6 || !parts.every(Number.isFinite)) return null;
  const [a, b, c, d, e, f] = parts as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const scaleX = Math.hypot(a, b);
  if (scaleX === 0 || Math.abs(a * c + b * d) > 1e-6) return null;
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return {
    x: round(e),
    y: round(f),
    scaleX: round(scaleX),
    scaleY: round((a * d - b * c) / scaleX),
  };
}

export function mergeRotationValue(
  transform: string | undefined,
  degrees: number,
) {
  const normalizedDegrees = normalizeRotationDegrees(
    Math.round(degrees * 10) / 10,
  );
  const nextRotate = `rotate(${normalizedDegrees}deg)`;
  if (!transform || transform === "none") return nextRotate;
  if (ROTATE_FN_PATTERN.test(transform)) {
    return transform.replace(ROTATE_FN_PATTERN, nextRotate);
  }
  const decomposed = decomposeMatrix(transform);
  if (decomposed) {
    const scale =
      decomposed.scaleX === 1 && decomposed.scaleY === 1
        ? ""
        : ` scale(${decomposed.scaleX}, ${decomposed.scaleY})`;
    return `translate(${decomposed.x}px, ${decomposed.y}px) ${nextRotate}${scale}`;
  }
  return `${transform} ${nextRotate}`;
}

export function mergeTranslateFunction(
  transform: string | undefined,
  axis: "X" | "Y",
  value: string | null,
): string {
  const pattern =
    axis === "X" ? /translateX\([^)]*\)/g : /translateY\([^)]*\)/g;
  const base = (!transform || transform === "none" ? "" : transform)
    .replace(pattern, "")
    .trim();
  if (value === null) return base || "none";
  const fn = `translate${axis}(${value})`;
  return base ? `${fn} ${base}` : fn;
}
