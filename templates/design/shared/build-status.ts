import type { LivePatchState } from "./live-patch.js";
import { changeKey, type PendingChange } from "./pending-changes.js";

export type FrameBuildBadge = "building" | "build-failed";

export type BuildRow = {
  key: string;
  frameId: string;
  status: "unconfirmed" | "sent" | "landed" | "missed" | "error";
};

export function buildStatusView(rows: readonly BuildRow[]) {
  const stateByKey = new Map<string, LivePatchState>();
  const frameBadge: Record<string, FrameBuildBadge> = {};
  for (const row of rows) {
    if (row.status === "sent") {
      stateByKey.set(row.key, "building");
      frameBadge[row.frameId] = "building";
    } else if (row.status === "missed") {
      stateByKey.set(row.key, "missed");
    } else if (
      (row.status === "error" || row.status === "unconfirmed") &&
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
