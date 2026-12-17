/**
 * Whether the event menu offers "use the calendar colour" (the reset).
 *
 * It used to be hidden exactly when it was most useful: the guard required that NOT every target already
 * carried an explicit `colorId`, so a single event with a custom colour lost the swatch that would put it back
 * on its calendar's colour - a disabled-in-practice control with a working handler (CEN-calendar-2-041). The
 * right question is whether the action is reachable, not whether the event already differs from its calendar;
 * the checked/mixed state already describes inheritance.
 */
export function canOfferCalendarColorReset(input: {
  hasDefaultLabel: boolean;
  hasSelectionHandler: boolean;
  hasSingleHandler: boolean;
  isMultiSelection: boolean;
}): boolean {
  if (!input.hasDefaultLabel) return false;
  return (
    input.hasSelectionHandler ||
    (input.hasSingleHandler && !input.isMultiSelection)
  );
}
