import { useSyncExternalStore } from "react";

export const STARTER_MODS_EVENT = "agent-native:starter-mods";
type DesktopGuestWindow = Window & {
  __agentNativeStarterMods?: readonly string[];
};

export function subscribeStarterMods(notify: () => void) {
  window.addEventListener(STARTER_MODS_EVENT, notify);
  return () => window.removeEventListener(STARTER_MODS_EVENT, notify);
}

export function useStarterMod(id: string): boolean {
  return useSyncExternalStore(
    subscribeStarterMods,
    () =>
      document.documentElement.dataset.mods !== "off" &&
      ((window as DesktopGuestWindow).__agentNativeStarterMods?.includes(id) ??
        false),
    () => false,
  );
}
