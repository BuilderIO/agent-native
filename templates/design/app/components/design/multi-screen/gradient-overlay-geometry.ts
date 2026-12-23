import type { CanvasPoint as Point } from "../../../../shared/canvas-math";

export interface GradientLinePoint extends Point {
  position: number;
}

export function gradientLineEndpoints(
  angleDeg: number,
  width: number,
  height: number,
): { start: Point; end: Point } {
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const halfLength = Math.abs((width / 2) * dx) + Math.abs((height / 2) * dy);
  const center = { x: width / 2, y: height / 2 };
  return {
    start: { x: center.x - dx * halfLength, y: center.y - dy * halfLength },
    end: { x: center.x + dx * halfLength, y: center.y + dy * halfLength },
  };
}

export function gradientStopPoints(
  angleDeg: number,
  width: number,
  height: number,
  stops: ReadonlyArray<{ position: number }>,
): GradientLinePoint[] {
  const { start, end } = gradientLineEndpoints(angleDeg, width, height);
  return stops.map((stop) => gradientStopPoint(start, end, stop.position));
}

export function gradientStopPoint(
  start: Point,
  end: Point,
  position: number,
): GradientLinePoint {
  const t = clampGradientT(position / 100);
  return {
    x: start.x + (end.x - start.x) * t,
    y: start.y + (end.y - start.y) * t,
    position,
  };
}

export function gradientStopHandlePoint(
  point: Point,
  angleDeg: number,
  chromeScale: number,
): Point {
  const rad = (angleDeg * Math.PI) / 180;
  const offset = 14 * chromeScale;
  return {
    x: point.x + Math.cos(rad) * offset,
    y: point.y + Math.sin(rad) * offset,
  };
}

export function gradientOverlayLocalPoint(
  pointer: Point,
  bounds: { left: number; top: number; width: number; height: number },
  width: number,
  height: number,
  rotationDeg: number,
): Point {
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rotatedWidth = Math.abs(width * cos) + Math.abs(height * sin);
  const rotatedHeight = Math.abs(width * sin) + Math.abs(height * cos);
  const scaleX =
    rotatedWidth > 0 && bounds.width > 0 ? bounds.width / rotatedWidth : 1;
  const scaleY =
    rotatedHeight > 0 && bounds.height > 0 ? bounds.height / rotatedHeight : 1;
  const x = (pointer.x - bounds.left - bounds.width / 2) / scaleX;
  const y = (pointer.y - bounds.top - bounds.height / 2) / scaleY;
  return {
    x: width / 2 + x * cos + y * sin,
    y: height / 2 - x * sin + y * cos,
  };
}

function clampGradientT(t: number): number {
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.min(1, t));
}

export function angleFromDraggedEndpoint(
  point: Point,
  width: number,
  height: number,
  which: "start" | "end",
): number {
  const center = { x: width / 2, y: height / 2 };
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  if (dx === 0 && dy === 0) return 0;
  let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  if (which === "start") deg += 180;
  deg = ((deg % 360) + 360) % 360;
  return deg;
}

export function stopPercentFromDraggedPoint(
  point: Point,
  angleDeg: number,
  width: number,
  height: number,
): number {
  const { start, end } = gradientLineEndpoints(angleDeg, width, height);
  const lineDx = end.x - start.x;
  const lineDy = end.y - start.y;
  const lengthSquared = lineDx * lineDx + lineDy * lineDy;
  if (lengthSquared === 0) return 0;
  const t =
    ((point.x - start.x) * lineDx + (point.y - start.y) * lineDy) /
    lengthSquared;
  return clampGradientT(t) * 100;
}

export function screenPxToCanvasPx(screenPx: number, zoom: number): number {
  const scale = zoom / 100;
  return scale > 0 ? screenPx / scale : screenPx;
}
