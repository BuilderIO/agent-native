export interface ScreenPoint {
  x: number;
  y: number;
}

export interface PageRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function isInsideRect(rect: PageRect | null, x: number, y: number) {
  if (!rect) return false;
  return (
    x >= rect.x &&
    x <= rect.x + rect.width &&
    y >= rect.y &&
    y <= rect.y + rect.height
  );
}

const DIRECT_CLICK_MAX_TRAVEL_PX = 5;

export function isDirectPillClick(
  start: ScreenPoint | null,
  end: ScreenPoint,
): boolean {
  if (!start) return false;
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  return (
    deltaX * deltaX + deltaY * deltaY <=
    DIRECT_CLICK_MAX_TRAVEL_PX * DIRECT_CLICK_MAX_TRAVEL_PX
  );
}
