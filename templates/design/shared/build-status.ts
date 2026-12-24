import type { LivePatchState } from "./live-patch.js";
import { changeKey, type PendingChange } from "./pending-changes.js";

export const BUILD_STATUSES = [
  "unconfirmed",
  "sent",
  "landed",
  "missed",
  "error",
] as const;

export type BuildRow = {
  key: string;
  frameId: string;
  status: (typeof BUILD_STATUSES)[number];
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

type RunOutcome =
  | "running"
  | "completed"
  | "failed"
  | "unconfirmed"
  | "stopped"
  | null;

// Rows are also unconfirmed before the run is recorded and until they are marked
// after it, so only the run's own outcome says a build timed out.
export function hasTimedOutBuild(
  outcome: RunOutcome,
  rows: readonly BuildRow[],
) {
  return (
    outcome === "unconfirmed" &&
    rows.some((row) => row.status === "unconfirmed")
  );
}

export function isBuildSettled(
  running: boolean,
  outcome: RunOutcome,
  rows: readonly BuildRow[],
) {
  if (running) return false;
  return (
    hasTimedOutBuild(outcome, rows) ||
    !rows.some((row) => row.status === "unconfirmed")
  );
}

// The app holds a slot's newest build, so a value sent before a later build of that slot is pending again.
export function newestStatusByKey<S>(
  oldestFirst: readonly { change: PendingChange; status: S }[],
): Map<string, S> {
  const bySlot = new Map<string, [string, S]>();
  for (const { change, status } of oldestFirst)
    bySlot.set(`${change.frameId}|${change.nodeId}|${change.property}`, [
      changeKey(change),
      status,
    ]);
  return new Map(bySlot.values());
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
