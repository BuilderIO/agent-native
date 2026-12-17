interface CalendarRevealInput {
  scrollTop: number;
  /** The visible hour area, below any sticky bands, in the same space as the chip. */
  viewportTop: number;
  viewportBottom: number;
  chipTop: number;
  chipBottom: number;
}

/**
 * The scrollTop that brings an event chip into the visible hour area, or null when it is
 * already fully visible (or has no layout yet, which reads as a zero-size box).
 *
 * An event named by the URL or created from another surface can sit hours away from the grid's
 * opening position; a chip that is fully outside the viewport is centered, one that is partly
 * cut is nudged to the nearest edge so the grid does not jump under a chip the person can see.
 */
export function calendarRevealScrollTop({
  scrollTop,
  viewportTop,
  viewportBottom,
  chipTop,
  chipBottom,
}: CalendarRevealInput): number | null {
  if (chipBottom - chipTop <= 0) return null;
  if (chipTop >= viewportTop && chipBottom <= viewportBottom) return null;
  const viewportHeight = viewportBottom - viewportTop;
  let delta: number;
  if (chipBottom - chipTop >= viewportHeight) delta = chipTop - viewportTop;
  else if (chipBottom <= viewportTop || chipTop >= viewportBottom)
    delta = (chipTop + chipBottom) / 2 - (viewportTop + viewportBottom) / 2;
  else if (chipTop < viewportTop) delta = chipTop - viewportTop;
  else delta = chipBottom - viewportBottom;
  return Math.max(0, scrollTop + delta);
}

interface CalendarSheetRevealInput {
  scrollTop: number;
  viewportTop: number;
  viewportBottom: number;
  chipTop: number;
  chipBottom: number;
}

export function calendarSheetRevealScrollTop({
  scrollTop,
  viewportTop,
  viewportBottom,
  chipTop,
  chipBottom,
}: CalendarSheetRevealInput): number | null {
  if (viewportBottom - viewportTop <= 0) return null;
  if (chipBottom - chipTop <= 0) return null;
  if (chipTop >= viewportTop && chipBottom <= viewportBottom) return null;
  const viewportCenter = (viewportTop + viewportBottom) / 2;
  const chipCenter = (chipTop + chipBottom) / 2;
  return Math.max(0, scrollTop + (chipCenter - viewportCenter));
}
