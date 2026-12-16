import { useSyncExternalStore } from "react";

const QUERY = "(pointer: coarse) and (hover: none)";

function subscribe(onChange: () => void) {
  const list = window.matchMedia(QUERY);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
}

/** True on phones and tablets whose only input is touch (no keyboard or hover). */
export function useTouchOnlyInput(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
