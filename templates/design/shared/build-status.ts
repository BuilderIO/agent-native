import type { LivePatchState } from "./live-patch.js";
import { changeKey, type PendingChange } from "./pending-changes.js";

export type FrameBuildBadge = "building" | "build-failed";

export type BuildRow = {
  key: string;
  frameId: string;
  status: "unconfirmed" | "sent" | "landed" | "missed" | "error";
};

export const BUILD_FRAME_CHANGES_KEY = ["build-frame-changes"] as const;

export function buildStatusView(rows: readonly BuildRow[], running: boolean) {
  const stateByKey = new Map<string, LivePatchState>();
  const frameBadge: Partial<Record<string, FrameBuildBadge>> = {};
  for (const row of rows) {
    if (row.status === "unconfirmed" && running) {
      frameBadge[row.frameId] = "building";
    }
    if (row.status === "sent") {
      stateByKey.set(row.key, "building");
    } else if (row.status === "missed") {
      stateByKey.set(row.key, "missed");
    } else if (
      row.status === "error" &&
      frameBadge[row.frameId] !== "building"
    ) {
      frameBadge[row.frameId] = "build-failed";
    }
  }
  return {
    stateOf: (change: PendingChange): LivePatchState =>
      stateByKey.get(changeKey(change)) ?? "queued",
    frameBadge,
  };
}
