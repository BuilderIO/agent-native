/** A drag on an event the viewer cannot change follows the pointer at one tenth of its travel. */
export const REFUSED_DRAG_RESISTANCE = 0.1;

export function refusedDragOffset(
  dx: number,
  dy: number,
): {
  x: number;
  y: number;
} {
  return { x: dx * REFUSED_DRAG_RESISTANCE, y: dy * REFUSED_DRAG_RESISTANCE };
}
