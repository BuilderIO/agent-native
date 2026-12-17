const MONTH_DAY_TOP_INSET = 24;
const MONTH_DAY_BOTTOM_INSET = 8;
const MONTH_EVENT_SLOT_HEIGHT = 19;
const MONTH_EVENT_SLOT_GAP = 2;

export function getMonthEventLayout(rowHeight: number, eventCount: number) {
  const slots = Math.floor(
    (rowHeight - MONTH_DAY_TOP_INSET - MONTH_DAY_BOTTOM_INSET) /
      (MONTH_EVENT_SLOT_HEIGHT + MONTH_EVENT_SLOT_GAP),
  );
  const overflowing = slots > 0 && eventCount > slots;
  const visibleCount = overflowing ? slots - 1 : eventCount;

  return {
    visibleCount,
    overflowCount: overflowing ? eventCount - visibleCount : 0,
  };
}
