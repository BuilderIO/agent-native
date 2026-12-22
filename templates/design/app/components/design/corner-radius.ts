export interface CornerRadii {
  x: number;
  y: number;
}

export interface LinearMap {
  a: number;
  b: number;
  c: number;
  d: number;
}

export const FULL_CORNER_RADIUS = 9999;

export function circularCornerRadius(radius: CornerRadii): number {
  return Math.min(radius.x, radius.y);
}

export function inwardDiagonalStep(
  local: CornerRadii,
  inward: CornerRadii,
  toScreen: LinearMap,
): number {
  const { a, b, c, d } = toScreen;
  const diagonalX = a * inward.x + c * inward.y;
  const diagonalY = b * inward.x + d * inward.y;
  const length = diagonalX * diagonalX + diagonalY * diagonalY;
  if (!(length > 0)) return 0;
  const screenX = a * local.x + c * local.y;
  const screenY = b * local.x + d * local.y;
  return (screenX * diagonalX + screenY * diagonalY) / length;
}

export function cornerRadiusFromDrag(
  origin: CornerRadii,
  step: number,
  limit: CornerRadii,
): number {
  const next = circularCornerRadius(origin) + step;
  const capped = Math.min(next, circularCornerRadius(limit));
  return Math.max(0, Math.round(capped * 100) / 100);
}

export function reachesFullCornerRadius(
  radius: number,
  width: number,
  height: number,
): boolean {
  return radius >= Math.min(width, height) / 2 - 0.01;
}
