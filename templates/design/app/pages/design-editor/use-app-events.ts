import { useEffect, useRef } from "react";

import { trackAppEventRelay, onUserAction } from "@/lib/app-events";

import type { PendingChangesState } from "./use-pending-changes";

const EDIT_SETTLE_MS = 2000;

const MISSED_CLICK_RESELECT_MS = 2000;

export function useAppEvents(
  enabled: boolean,
  pending: PendingChangesState,
): void {
  const edits = useRef(new Map<string, number>());
  const reported = useRef(new Set<string>());
  const previousCounts = useRef<Readonly<Record<string, number>>>({});
  const lastSelect = useRef<{
    frameId: string;
    nodeId: string;
    at: number;
  } | null>(null);
  const capturedAt = pending.capturedAtByFrame;

  useEffect(() => {
    if (!enabled) return;
    return onUserAction((action) => {
      if (!capturedAt?.[action.frameId]) return;
      const now = Date.now();
      if (action.kind === "edit") {
        edits.current.set(action.frameId, now);
        return;
      }
      const last = lastSelect.current;
      trackAppEventRelay("app_element_selected", {
        reselectedWithin2s:
          last?.frameId === action.frameId &&
          last.nodeId !== action.nodeId &&
          now - last.at < MISSED_CLICK_RESELECT_MS,
      });
      lastSelect.current = { ...action, at: now };
    });
  }, [enabled, capturedAt]);

  useEffect(() => {
    if (!enabled) return;
    for (const [frameId, count] of Object.entries(pending.countsByFrame)) {
      const editedAt = edits.current.get(frameId);
      const captured = capturedAt?.[frameId];
      if (
        count > 0 &&
        !previousCounts.current[frameId] &&
        editedAt !== undefined &&
        Date.now() - editedAt < EDIT_SETTLE_MS &&
        captured
      ) {
        edits.current.delete(frameId);
        const capture = frameId + captured;
        trackAppEventRelay("app_frame_edited", {
          msSinceCapture: Math.max(0, Date.now() - Date.parse(captured)),
          first: !reported.current.has(capture),
        });
        reported.current.add(capture);
      }
    }
    previousCounts.current = pending.countsByFrame;
  }, [enabled, pending.countsByFrame, capturedAt]);
}
