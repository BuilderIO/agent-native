export const DRAG_ACTIVATION_DISTANCE_PX = 3;

export function dragActivates(input: {
  startX: number;
  startY: number;
  x: number;
  y: number;
}): boolean {
  const dx = input.x - input.startX;
  const dy = input.y - input.startY;
  return Math.hypot(dx, dy) >= DRAG_ACTIVATION_DISTANCE_PX;
}
