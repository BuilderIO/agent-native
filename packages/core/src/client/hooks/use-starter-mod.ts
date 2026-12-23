import { useSyncExternalStore } from "react";

function subscribe(refresh: () => void) {
  window.addEventListener("agent-native:starter-mods", refresh);
  return () => window.removeEventListener("agent-native:starter-mods", refresh);
}

/** Desktop replaces the whole list on install, pause, removal and guest load. */
export function useStarterMod(id: string): boolean {
  return useSyncExternalStore(
    subscribe,
    () => {
      const ids = (window as Window & { __agentNativeStarterMods?: unknown })
        .__agentNativeStarterMods;
      return Array.isArray(ids) && ids.includes(id);
    },
    () => false,
  );
}
