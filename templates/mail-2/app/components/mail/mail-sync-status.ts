import { useEffect, useMemo, useRef, useState } from "react";

import type { MailOutboxEntry } from "../../hooks/use-mail-outbox.js";
import type { MailLocalScan } from "../../lib/mail-local-store.js";

export const SYNC_STATUS_SHOW_DELAY_MS = 1_000;
export const SYNC_STATUS_FADE_MS = 200;
// Sync pauses briefly between page requests; the line rides through them.
export const SYNC_STATUS_HOLD_MS = 1_500;

export type MailSyncMessage =
  | { kind: "backgroundPaused" }
  | { kind: "sending"; current: number; total: number }
  | { kind: "uploading"; current: number; total: number }
  | { kind: "emailsToSend"; count: number }
  | { kind: "changesToUpload"; count: number }
  | { kind: "updating"; loaded: number; total: number }
  | { kind: "updatingUncounted" }
  | { kind: "connecting" };

export interface OutboxBatch {
  sends: number;
  sendPeak: number;
  changes: number;
  changePeak: number;
}

export interface MailSyncInput {
  backgroundPaused?: boolean;
  online: boolean;
  outbox: OutboxBatch;
  scan: MailLocalScan | null;
  scanStartedAt: number | null;
  firstSync: boolean;
  now: number;
}

const IN_FLIGHT_STATUSES: ReadonlySet<MailOutboxEntry["status"]> = new Set([
  "staged",
  "submitting",
  "queued",
  "processing",
]);

export function countOutbox(entries: readonly MailOutboxEntry[]) {
  let sends = 0;
  let changes = 0;
  for (const entry of entries) {
    if (!IN_FLIGHT_STATUSES.has(entry.status)) continue;
    if (entry.operation.type === "send") sends += 1;
    else changes += 1;
  }
  return { sends, changes };
}

/** One line for the bottom of the right panel, or null when nothing is syncing. */
/**
 * The store scans every split's coverage in the background. Reporting that as
 * "Updating: N of M" keeps the inbox looking unsettled for minutes on a busy
 * mailbox, so only a scan for a list the user is actually waiting on (no rows
 * yet) is shown.
 */
export function mailSyncScanForDisplay<
  T extends { loaded: number; total: number | null },
>({
  scan,
  itemCount,
  sampleMode,
  filling = false,
  settled = false,
}: {
  scan: T | null;
  itemCount: number;
  sampleMode: boolean;
  /** The visible split is still paging toward a screenful of rows. */
  filling?: boolean;
  settled?: boolean;
}): T | null {
  return sampleMode || settled || (itemCount > 0 && !filling) ? null : scan;
}

export function mailSyncMessage(input: MailSyncInput): MailSyncMessage | null {
  const { online, outbox, scan, scanStartedAt, firstSync, now } = input;
  if (online) {
    if (outbox.sends > 0)
      return {
        kind: "sending",
        current: Math.max(1, outbox.sendPeak - outbox.sends + 1),
        total: Math.max(outbox.sendPeak, outbox.sends),
      };
    if (outbox.changes > 0)
      return {
        kind: "uploading",
        current: Math.max(1, outbox.changePeak - outbox.changes + 1),
        total: Math.max(outbox.changePeak, outbox.changes),
      };
  } else if (outbox.sends > 0)
    return { kind: "emailsToSend", count: outbox.sends };
  else if (outbox.changes > 0)
    return { kind: "changesToUpload", count: outbox.changes };

  const scanning = scan !== null;
  const delayElapsed =
    scanStartedAt !== null && scanStartedAt + SYNC_STATUS_SHOW_DELAY_MS < now;
  if (scanning && (firstSync || delayElapsed)) {
    if (scan.total !== null && scan.total >= scan.loaded && scan.total > 0)
      return { kind: "updating", loaded: scan.loaded, total: scan.total };
    if (!firstSync || scan.loaded > 0) return { kind: "updatingUncounted" };
  }
  // Last, so a paused deployment never hides sending, uploads or a fill.
  if (input.backgroundPaused) return { kind: "backgroundPaused" };
  return firstSync && online ? { kind: "connecting" } : null;
}

export function useOutboxBatch(
  entries: readonly MailOutboxEntry[],
  serverPendingWrites = 0,
) {
  const counted = useMemo(() => countOutbox(entries), [entries]);
  const sends = counted.sends;
  const changes = Math.max(
    counted.changes,
    serverPendingWrites - counted.sends,
  );
  const peaks = useRef({ sends: 0, changes: 0 });
  if (sends === 0) peaks.current.sends = 0;
  else peaks.current.sends = Math.max(peaks.current.sends, sends);
  if (changes === 0) peaks.current.changes = 0;
  else peaks.current.changes = Math.max(peaks.current.changes, changes);
  return {
    sends,
    sendPeak: peaks.current.sends,
    changes,
    changePeak: peaks.current.changes,
  };
}

/**
 * Resolves the footer line and keeps it mounted for one fade after it clears,
 * so the text leaves the same way it arrived.
 */
export function useMailSyncMessage({
  backgroundPaused,
  online,
  scan,
  firstSync,
  outboxEntries,
  serverPendingWrites = 0,
}: {
  backgroundPaused?: boolean;
  online: boolean;
  scan: MailLocalScan | null;
  firstSync: boolean;
  outboxEntries: readonly MailOutboxEntry[];
  serverPendingWrites?: number;
}) {
  const outbox = useOutboxBatch(outboxEntries, serverPendingWrites);
  const [now, setNow] = useState(() => Date.now());
  const scanStartedAt = useRef<number | null>(null);
  const scanning = scan !== null;
  if (scanning && scanStartedAt.current === null)
    scanStartedAt.current = Date.now();
  if (!scanning) scanStartedAt.current = null;

  useEffect(() => {
    if (!scanning || firstSync) return;
    const remaining =
      (scanStartedAt.current ?? Date.now()) +
      SYNC_STATUS_SHOW_DELAY_MS -
      Date.now();
    if (remaining < 0) return;
    const timer = setTimeout(() => setNow(Date.now()), remaining + 1);
    return () => clearTimeout(timer);
  }, [scanning, firstSync]);

  const live = mailSyncMessage({
    backgroundPaused: backgroundPaused === true,
    online,
    outbox,
    scan,
    scanStartedAt: scanStartedAt.current,
    firstSync,
    now: Math.max(now, Date.now()),
  });
  const liveRef = useRef(live);
  liveRef.current = live;
  const liveKey = JSON.stringify(live);
  const [shown, setShown] = useState<MailSyncMessage | null>(live);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const next = liveRef.current;
    if (next) {
      setShown(next);
      setLeaving(false);
      return;
    }
    let fade: ReturnType<typeof setTimeout> | undefined;
    const hold = setTimeout(() => {
      setLeaving(true);
      fade = setTimeout(() => {
        setShown(null);
        setLeaving(false);
      }, SYNC_STATUS_FADE_MS);
    }, SYNC_STATUS_HOLD_MS);
    return () => {
      clearTimeout(hold);
      clearTimeout(fade);
    };
  }, [liveKey]);
  return { message: shown?.kind === "connecting" ? live : shown, leaving };
}
