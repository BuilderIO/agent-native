export type NativeHapticStyle = "light" | "medium" | "heavy";

type NativeBridge = {
  call?: (method: string, params?: unknown) => unknown;
};

function getNativeBridge(): NativeBridge | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as typeof window & { agentNativeNative?: NativeBridge })
    .agentNativeNative;
}

export function triggerNativeHaptic(style: NativeHapticStyle = "light"): void {
  const bridge = getNativeBridge();
  if (typeof bridge?.call !== "function") return;
  try {
    const result = bridge.call("haptics.impact", { style });
    if (result instanceof Promise) result.catch(() => undefined);
  } catch {
    return;
  }
}

export function isEmbeddedMobileShell(): boolean {
  if (typeof window === "undefined") return false;
  if (typeof getNativeBridge()?.call === "function") return true;
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches
  );
}
