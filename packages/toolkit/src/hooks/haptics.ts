import { triggerNativeHaptic, type NativeHapticStyle } from "../native-haptics";

export type HapticImpactStyle = NativeHapticStyle;

interface AgentNativeNativeBridge {
  call?: (method: string, args?: { style: HapticImpactStyle }) => unknown;
}

interface WindowWithNativeBridge extends Window {
  agentNativeNative?: AgentNativeNativeBridge;
}

export function triggerHapticImpact(style: HapticImpactStyle = "light"): void {
  if (typeof window === "undefined") return;
  const bridge = (window as WindowWithNativeBridge).agentNativeNative;
  if (typeof bridge?.call === "function") {
    triggerNativeHaptic(style);
    return;
  }
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.vibrate === "function"
  ) {
    navigator.vibrate(style === "heavy" ? 16 : style === "medium" ? 10 : 5);
  }
}
