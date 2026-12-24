import { getDbExec, type DbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server";

import exportToBrain from "../../actions/export-to-brain.js";
import {
  BRAIN_EXPORT_STATE_PREFIX,
  parseBrainExportState,
  writeBrainExportState,
} from "../lib/brain-export-state.js";
import {
  claimLease,
  releaseLease,
  renewLease,
  type RecordingLease,
} from "../lib/recording-leases.js";
import { recoverIdleTrackUploads } from "../lib/rich-track-recovery.js";
import { reapExpiredUploads } from "../lib/upload-lease.js";
import { viewerCuts } from "../lib/viewer-cuts.js";

const SWEEP_INTERVAL_MS = 60_000;
const MAX_ATTEMPTS = 8;
const SWEEP_LIMIT = 4;
const DISCOVERY_LIMIT = 20;
const BACKFILL_DAYS = 7;
let skippingLogged = false;
let running = false;

// Collect before writing any state: a successful export or newly seeded row
// leaves its query, so offset pagination while writing would skip candidates.
async function* eligibleRecordings(
  lease: RecordingLease,
  fetchPage: (
    tx: DbExec,
    limit: number,
    offset: number,
  ) => Promise<{ rows: unknown[] }>,
) {
  const db = getDbExec();
  if (!db.transaction)
    throw new Error("Brain export discovery requires transactions");
  const pageSize = DISCOVERY_LIMIT;
  for (let offset = 0; ; offset += pageSize) {
    await renewSweep(lease);
    // Limit parallelism only during discovery. End the transaction before
    // yielding any rows so no connection is held during a call to Brain.
    const { rows } = await db.transaction(async (tx) => {
      await tx.execute("SET LOCAL max_parallel_workers_per_gather = 0");
      return fetchPage(tx, pageSize, offset);
    });
    for (const row of rows as Array<Record<string, unknown>>) {
      const recordingId = typeof row.id === "string" ? row.id.trim() : "";
      const ownerEmail =
        typeof row.owner_email === "string" ? row.owner_email.trim() : "";
      const orgId = typeof row.org_id === "string" ? row.org_id.trim() : "";
      if (
        !recordingId ||
        !ownerEmail ||
        !orgId ||
        typeof row.edits_json !== "string" ||
        viewerCuts(row.edits_json, ownerEmail) !== "original"
      )
        continue;
      yield {
        recordingId,
        ownerEmail,
        orgId,
        sessionId: row.session_id,
        value: row.value,
      };
    }
    if (rows.length < pageSize) break;
  }
}

const SWEEP_LEASE_MS = 5 * 60_000;

async function renewSweep(lease: RecordingLease) {
  if (!(await renewLease(lease, SWEEP_LEASE_MS)))
    throw new Error("Brain export sweep lost its lease");
}

async function seedRecentBrainExports(lease: RecordingLease): Promise<void> {
  const now = new Date();
  const candidates = eligibleRecordings(lease, (tx, limit, offset) =>
    tx.execute({
      sql: `SELECT recordings.id, recordings.owner_email, recordings.org_id, recordings.edits_json
      FROM recordings
      INNER JOIN recording_transcripts
        ON recording_transcripts.recording_id = recordings.id
      WHERE recordings.status = $1
        AND recordings.trashed_at IS NULL
        AND recordings.org_id IS NOT NULL
        AND recordings.created_at >= $2
        AND recording_transcripts.status = $3
        AND LENGTH(TRIM(COALESCE(recording_transcripts.full_text, ''))) > 0
        AND NOT EXISTS (
          SELECT 1 FROM application_state
          WHERE LOWER(TRIM(application_state.session_id)) = LOWER(recordings.owner_email)
            AND application_state.key = $4 || recordings.id
        )
      ORDER BY recordings.created_at DESC, recordings.id DESC
      LIMIT $5 OFFSET $6`,
      args: [
        "ready",
        new Date(
          now.getTime() - BACKFILL_DAYS * 24 * 60 * 60 * 1000,
        ).toISOString(),
        "ready",
        BRAIN_EXPORT_STATE_PREFIX,
        limit,
        offset,
      ],
    }),
  );
  const batch = [];
  for await (const candidate of candidates) {
    batch.push(candidate);
    if (batch.length === DISCOVERY_LIMIT) break;
  }
  for (const { recordingId, ownerEmail, orgId } of batch) {
    await renewSweep(lease);
    await runWithRequestContext({ userEmail: ownerEmail, orgId }, () =>
      writeBrainExportState({
        recordingId,
        status: "pending",
        attempts: 0,
        updatedAt: now.toISOString(),
        nextAttemptAt: now.toISOString(),
      }),
    );
  }
}

export async function runBrainExportSweepOnce(): Promise<void> {
  // Scheduled requests can land on different workers sharing the same DB.
  const lease = await claimLease("brain-export", SWEEP_LEASE_MS);
  if (!lease) return;
  // Keep ownership during a slow page or export. Never queue heartbeat
  // queries behind one another when the database is under pressure.
  let renewing: Promise<void> | undefined;
  const heartbeat = setInterval(() => {
    if (renewing) return;
    renewing = renewSweep(lease)
      .catch(() => {
        clearInterval(heartbeat);
        // The synchronous check before the next item or failure receipt
        // will stop the sweep if it no longer owns the lease.
        console.warn("[brain-export] Could not renew sweep lease");
      })
      .finally(() => {
        renewing = undefined;
      });
  }, SWEEP_INTERVAL_MS);
  try {
    await seedRecentBrainExports(lease);
    await retryBrainExports(lease);
  } finally {
    clearInterval(heartbeat);
    await renewing;
    await releaseLease(lease);
  }
}

async function retryBrainExports(lease: RecordingLease) {
  const candidates = eligibleRecordings(lease, (tx, limit, offset) =>
    tx.execute({
      sql: `SELECT recordings.id, recordings.owner_email, recordings.org_id,
            recordings.edits_json, application_state.session_id, application_state.value
      FROM application_state
      INNER JOIN recordings
        ON recordings.id = substr(application_state.key, length($1::text) + 1)
        AND application_state.key = $1 || recordings.id
        AND LOWER(TRIM(application_state.session_id)) = LOWER(recordings.owner_email)
      WHERE application_state.key LIKE 'clips-brain-export-%'
        AND recordings.status = 'ready'
        AND recordings.trashed_at IS NULL
        AND (application_state.value LIKE $2 OR application_state.value LIKE $3)
      ORDER BY application_state.updated_at ASC, application_state.key, application_state.session_id
      LIMIT $4 OFFSET $5`,
      args: [
        BRAIN_EXPORT_STATE_PREFIX,
        '%"status":"pending"%',
        '%"status":"failed"%',
        limit,
        offset,
      ],
    }),
  );
  const now = Date.now();
  const batch = [];
  for await (const {
    ownerEmail,
    recordingId,
    orgId,
    sessionId,
    value,
  } of candidates) {
    let raw: unknown;
    try {
      raw = JSON.parse(typeof value === "string" ? value : "");
    } catch {
      continue;
    }
    const state = parseBrainExportState(raw);
    if (
      typeof sessionId !== "string" ||
      !state ||
      state.recordingId !== recordingId ||
      !["pending", "failed"].includes(state.status) ||
      state.attempts >= MAX_ATTEMPTS ||
      Date.parse(state.nextAttemptAt ?? "") > now
    )
      continue;
    batch.push({ ownerEmail, recordingId, orgId, sessionId, state });
    if (batch.length === SWEEP_LIMIT) break;
  }
  for (const { ownerEmail, recordingId, orgId, sessionId, state } of batch) {
    await renewSweep(lease);
    try {
      await runWithRequestContext({ userEmail: ownerEmail, orgId }, () =>
        exportToBrain.run({ recordingId, retryAttempt: state.attempts + 1 }),
      );
    } catch (error) {
      // A successor can retry the pending receipt. Never overwrite its work.
      await renewSweep(lease);
      const attempts = state.attempts + 1;
      // The owner match ignores case, but the existing receipt key is exact.
      await runWithRequestContext({ userEmail: sessionId, orgId }, () =>
        writeBrainExportState({
          recordingId,
          status: "failed",
          attempts,
          reason: "brain-export-worker-failed",
          updatedAt: new Date().toISOString(),
          nextAttemptAt: new Date(
            Date.now() +
              Math.min(15 * 60_000, 30_000 * 2 ** Math.max(0, attempts - 1)),
          ).toISOString(),
        }),
      );
      console.warn("[brain-export] sweep item failed", {
        recordingId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}

export default function registerBrainExportJob(): void {
  if (process.env.NETLIFY === "true") return;
  const enabled =
    process.env.RUN_BACKGROUND_JOBS === "1" ||
    (process.env.NODE_ENV === "production" &&
      process.env.RUN_BACKGROUND_JOBS !== "0");
  if (!enabled) {
    if (process.env.DEBUG && !skippingLogged) {
      console.log(
        "[brain-export] Skipping background sweep (set RUN_BACKGROUND_JOBS=1 to enable in dev).",
      );
      skippingLogged = true;
    }
    return;
  }
  // guard:allow-deferred-count — a recurring sweep on a long-lived server; the upload failures it tracks are found by the sweep, not held back from a request.
  setInterval(() => {
    if (running) return;
    running = true;
    void Promise.allSettled([
      reapExpiredUploads().catch((error) =>
        console.error("[uploads] lease reaper interval failed:", error),
      ),
      recoverIdleTrackUploads().catch((error) =>
        console.error("[track-recovery] interval failed:", error),
      ),
      runBrainExportSweepOnce().catch((error) =>
        console.error("[brain-export] interval failed:", error),
      ),
    ]).finally(() => {
      running = false;
    });
  }, SWEEP_INTERVAL_MS);
  console.log(
    `[brain-export] Recurring recovery sweep every ${SWEEP_INTERVAL_MS / 1000}s.`,
  );
}
