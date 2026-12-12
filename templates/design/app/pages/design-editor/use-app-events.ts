import { useEffect, useRef } from "react";

import { onUserAction, trackAppEventRelay } from "@/lib/app-events";

import type { PendingChangesState } from "./use-pending-changes";

const MISSED_CLICK_RESELECT_MS = 2000;

export function useAppEvents(
  enabled: boolean,
  pending: PendingChangesState,
): void {
  const edited = useRef(new Set<string>());
  const lastSelect = useRef<{
    frameId: string;
    nodeId: string;
    at: number;
  } | null>(null);
  const capturedAtByFrame = pending.capturedAtByFrame;

  useEffect(() => {
    if (!enabled) return;
    return onUserAction((action) => {
      const capturedAt = capturedAtByFrame?.[action.frameId];
      const now = Date.now();
      if (!capturedAt) return;
      if (action.kind === "edit") {
        const sinceCapture = now - Date.parse(capturedAt);
        if (!Number.isFinite(sinceCapture)) return;
        const capture = action.frameId + capturedAt;
        trackAppEventRelay("app_frame_edited", {
          msSinceCapture: Math.max(0, sinceCapture),
          first: !edited.current.has(capture),
        });
        edited.current.add(capture);
        return;
      }
      if (action.source !== "pointer") return;
      const last = lastSelect.current;
      trackAppEventRelay("app_element_selected", {
        reselectedWithin2s:
          last?.frameId === action.frameId &&
          last.nodeId !== action.nodeId &&
          now - last.at < MISSED_CLICK_RESELECT_MS,
      });
      lastSelect.current = {
        frameId: action.frameId,
        nodeId: action.nodeId,
        at: now,
      };
    });
  }, [enabled, capturedAtByFrame]);
}
