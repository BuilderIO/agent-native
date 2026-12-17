import type { PreparedInventory } from "./list-events-inventory.js";

const TTL_MS = 60_000;
const MAX_ENTRIES = 32;

// Each page of one window re-read Google, about 4.6 s a page. A warm instance
// keeps the prepared window for a minute so its later pages are free. This is
// an optimization only: serverless instances don't share memory, so a page that
// lands elsewhere re-reads and is still correct. Only a window that read
// completely is kept, so a retry after a failure always reads again.
const snapshots = new Map<
  string,
  { expires: number; value: PreparedInventory }
>();

// The key carries the verified caller and the org the read ran under, the two
// things that decide which connections are visible, so a snapshot is only ever
// served to the caller it was read for.
export function inventorySnapshotKey(input: {
  snapshotId?: string;
  ownerEmail: string;
  orgId: string | undefined;
  connectionId: string | undefined;
  from: string;
  to: string;
}) {
  return JSON.stringify([
    input.snapshotId ?? "",
    input.ownerEmail.toLowerCase(),
    input.orgId ?? "",
    input.connectionId ?? "",
    input.from,
    input.to,
  ]);
}

export function readInventorySnapshot(key: string, now = Date.now()) {
  const entry = snapshots.get(key);
  if (!entry) return undefined;
  if (entry.expires <= now) {
    snapshots.delete(key);
    return undefined;
  }
  return entry.value;
}

export function writeInventorySnapshot(
  key: string,
  value: PreparedInventory,
  now = Date.now(),
) {
  if (!value.coverageComplete) return;
  snapshots.delete(key);
  snapshots.set(key, { expires: now + TTL_MS, value });
  for (const [oldKey, entry] of snapshots) {
    if (snapshots.size <= MAX_ENTRIES && entry.expires > now) break;
    snapshots.delete(oldKey);
  }
}

export function clearInventorySnapshots() {
  snapshots.clear();
}
