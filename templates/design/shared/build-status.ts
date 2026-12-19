import type { LivePatchState } from "./live-patch.js";
import { changeKey, type PendingChange } from "./pending-changes.js";

export type BuildRow = {
  key: string;
  frameId: string;
  status: "unconfirmed" | "sent" | "landed" | "missed" | "error";
};

export const BUILD_FRAME_CHANGES_KEY = ["build-frame-changes"] as const;

// Copies never refresh, so a built change keeps diffing against the copy's old baseline.
// Unconfirmed and missed changes may not be in the app, so they stay buildable once the build ends.
export const ALREADY_BUILT_STATUSES: readonly BuildRow["status"][] = [
  "sent",
  "landed",
];

// A build marks its rows unconfirmed when it starts, so they only become buildable again once it ends.
export function isAlreadyBuilt(status: BuildRow["status"], running: boolean) {
  return (
    ALREADY_BUILT_STATUSES.includes(status) ||
    (running && status === "unconfirmed")
  );
}

// Only read once a build has ended: while running, unconfirmed rows are still in flight.
export function hasTimedOutBuild(rows: readonly BuildRow[]) {
  return rows.some((row) => row.status === "unconfirmed");
}

export function buildStatusView(rows: readonly BuildRow[], running: boolean) {
  const stateByKey = new Map<string, LivePatchState>();
  for (const row of rows) {
    if (row.status === "sent" || (running && row.status === "unconfirmed"))
      stateByKey.set(row.key, "building");
    else if (row.status === "missed") stateByKey.set(row.key, "missed");
  }
  return {
    stateOf: (change: PendingChange): LivePatchState =>
      stateByKey.get(changeKey(change)) ?? "queued",
  };
}
