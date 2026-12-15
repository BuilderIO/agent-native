import { useEffect } from "react";

const blockPageZoom = (event: WheelEvent) => {
  if (event.ctrlKey) event.preventDefault();
};

const blockSafariPageZoom = (event: Event) => event.preventDefault();

const SAFARI_GESTURES = ["gesturestart", "gesturechange"] as const;

export function useBlockPagePinchZoom(): void {
  useEffect(() => {
    window.addEventListener("wheel", blockPageZoom, { passive: false });
    for (const type of SAFARI_GESTURES)
      window.addEventListener(type, blockSafariPageZoom, { passive: false });
    return () => {
      window.removeEventListener("wheel", blockPageZoom);
      for (const type of SAFARI_GESTURES)
        window.removeEventListener(type, blockSafariPageZoom);
    };
  }, []);
}
