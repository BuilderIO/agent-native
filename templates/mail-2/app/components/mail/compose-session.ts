import { useLayoutEffect, useRef } from "react";

export function createComposeSessionTracker() {
  let open = false;
  let epoch = 0;
  return {
    observe(nextOpen: boolean): void {
      if (nextOpen === open) return;
      open = nextOpen;
      epoch += 1;
    },
    current: () => epoch,
    isOpen: () => open,
    isCurrent: (startedIn: number) => startedIn === epoch,
  };
}

export function useComposeSession(open: boolean) {
  const tracker = useRef(createComposeSessionTracker()).current;
  useLayoutEffect(() => tracker.observe(open), [open, tracker]);
  return tracker;
}
