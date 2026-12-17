import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme-family"],
  });
  return () => observer.disconnect();
}

/** The framework owns `data-theme-family`; read it without a session query. */
export function useThemeFamilyAttribute(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => document.documentElement.getAttribute("data-theme-family"),
    () => null,
  );
}
