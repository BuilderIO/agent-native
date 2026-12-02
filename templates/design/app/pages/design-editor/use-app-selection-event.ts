import { useEffect, useRef } from "react";

import { trackAppEventRelay } from "@/lib/app-events";

const RESELECT_MS = 2000;

export function useAppSelectionEvent(
  enabled: boolean,
  frameId: string | null | undefined,
  nodeId: string | null | undefined,
): void {
  const lastAt = useRef(0);
  useEffect(() => {
    if (!enabled || !frameId || !nodeId) return;
    const now = Date.now();
    trackAppEventRelay("app_element_selected", {
      reselectedWithin2s: now - lastAt.current < RESELECT_MS,
    });
    lastAt.current = now;
  }, [enabled, frameId, nodeId]);
}
