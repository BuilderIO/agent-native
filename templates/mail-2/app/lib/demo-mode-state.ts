export interface DemoModeState {
  enabled: boolean;
  revision: number;
}

const LAST_CONFIRMED_KEY = "mail-2:demo-mode";

let active = false;

export function isDemoModeActive(): boolean {
  return active;
}

export function setDemoModeActive(enabled: boolean): void {
  active = enabled;
}

export function readLastConfirmedDemoMode(): DemoModeState | null {
  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(LAST_CONFIRMED_KEY) ?? "null",
    );
    return stored &&
      typeof stored === "object" &&
      "enabled" in stored &&
      typeof stored.enabled === "boolean" &&
      "revision" in stored &&
      typeof stored.revision === "number"
      ? { enabled: stored.enabled, revision: stored.revision }
      : null;
  } catch {
    // coercion-ok: unknown keeps the mailbox covered.
    return null;
  }
}

export function writeLastConfirmedDemoMode({
  enabled,
  revision,
}: DemoModeState): void {
  try {
    window.localStorage.setItem(
      LAST_CONFIRMED_KEY,
      JSON.stringify({ enabled, revision }),
    );
  } catch (error) {
    console.warn("[mail-2] could not save the Demo mode state", error);
  }
}
