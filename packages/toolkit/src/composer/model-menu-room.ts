/**
 * Where the composer's model menu opens and how much room it may use.
 *
 * Below the trigger is the natural direction, so the menu opens downward, close to the trigger,
 * whenever the whole menu fits under it. Otherwise it opens upward. Upward, the composer's box
 * extends further up than the trigger does, so a fixed offset covers the reply box: the offset is
 * the distance from the trigger's top to the composer root's top, plus a small gap, and the menu's
 * height is capped to the space above it so a long menu scrolls instead of spilling over the box or
 * flipping underneath it.
 */
export const MODEL_MENU_MIN_OFFSET = 6;
export const MODEL_MENU_GAP = 8;
export const MODEL_MENU_MIN_HEIGHT = 160;
export const MODEL_MENU_TOP_PADDING = 16;
export const MODEL_MENU_ESTIMATED_HEIGHT = 360;

export type ModelMenuRoom = {
  side: "top" | "bottom";
  offset: number;
  maxHeight: number;
};

export function modelMenuRoom(input: {
  triggerTop: number;
  triggerBottom: number;
  composerTop: number | null;
  viewportHeight: number;
  viewportTop?: number;
  menuHeight?: number | null;
}): ModelMenuRoom {
  const viewportTop = input.viewportTop ?? 0;
  const menuHeight = input.menuHeight ?? MODEL_MENU_ESTIMATED_HEIGHT;
  const roomBelow = Math.round(
    viewportTop +
      input.viewportHeight -
      input.triggerBottom -
      MODEL_MENU_MIN_OFFSET -
      MODEL_MENU_TOP_PADDING,
  );
  if (roomBelow >= menuHeight) {
    return {
      side: "bottom",
      offset: MODEL_MENU_MIN_OFFSET,
      maxHeight: roomBelow,
    };
  }
  // No composer root means there is nothing to clear, so keep the minimum gap rather than the gap
  // plus an empty clearance.
  const clearance =
    input.composerTop === null ? null : input.triggerTop - input.composerTop;
  return {
    side: "top",
    offset:
      clearance === null
        ? MODEL_MENU_MIN_OFFSET
        : Math.max(
            MODEL_MENU_MIN_OFFSET,
            Math.round(clearance) + MODEL_MENU_GAP,
          ),
    maxHeight: Math.max(
      MODEL_MENU_MIN_HEIGHT,
      Math.round(input.triggerTop - viewportTop - MODEL_MENU_TOP_PADDING),
    ),
  };
}
