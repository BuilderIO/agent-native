import {
  addSurfaceVisibilityListener,
  isSurfaceHidden,
} from "@agent-native/core/surface-visibility";
import { useSyncExternalStore } from "react";

function subscribeSurfaceVisibility(callback: () => void): () => void {
  if (typeof addSurfaceVisibilityListener !== "function") {
    return () => {};
  }
  return addSurfaceVisibilityListener(callback);
}

export function useSurfaceHidden(): boolean {
  return useSyncExternalStore(
    subscribeSurfaceVisibility,
    isSurfaceHidden,
    () => false,
  );
}
