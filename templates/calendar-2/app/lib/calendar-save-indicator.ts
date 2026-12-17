/**
 * The header's "saved" cloud. A write flashes it for one second; a second write inside that second
 * restarts the clock instead of stacking timers.
 */
export const SAVE_INDICATOR_VISIBLE_MS = 1000;

export function createCalendarSaveIndicatorStore() {
  let showing = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    isShowing: () => showing,
    flash() {
      clearTimeout(timer);
      const changed = !showing;
      showing = true;
      timer = setTimeout(() => {
        showing = false;
        timer = undefined;
        emit();
      }, SAVE_INDICATOR_VISIBLE_MS);
      if (changed) emit();
    },
    reset() {
      clearTimeout(timer);
      timer = undefined;
      if (!showing) return;
      showing = false;
      emit();
    },
  };
}

export const calendarSaveIndicatorStore = createCalendarSaveIndicatorStore();
