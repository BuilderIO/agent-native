import {
  appStateCompareAndSet,
  appStateGet,
  appStateSessionIdForUser,
} from "@agent-native/core/application-state";
import { getDbExec, sql } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server";

import exportToBrain from "../../actions/export-to-brain.js";
import {
  BRAIN_EXPORT_STATE_PREFIX,
  brainExportStateKey,
  parseBrainExportState,
  writeBrainExportState,
} from "../lib/brain-export-state.js";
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

async function moveLegacyBrainExportState(
  sourceSessionId: string,
  targetSessionId: string,
  key: string,
  state: NonNullable<ReturnType<typeof parseBrainExportState>>,
): Promise<void> {
  const stateValue = state as unknown as Record<string, unknown>;
  if (await appStateCompareAndSet(targetSessionId, key, null, stateValue)) {
    await appStateCompareAndSet(sourceSessionId, key, stateValue, null);
    return;
  }
  const current = parseBrainExportState(
    await appStateGet(targetSessionId, key),
  );
  if (!current) return;
  if (Date.parse(current.updatedAt) < Date.parse(state.updatedAt)) {
    const currentValue = current as unknown as Record<string, unknown>;
    if (
      !(await appStateCompareAndSet(
        targetSessionId,
        key,
        currentValue,
        stateValue,
      ))
    ) {
      return;
    }
  }
  await appStateCompareAndSet(sourceSessionId, key, stateValue, null);
}

type ExportCandidate = {
  recordingId: string;
  ownerEmail: string;
  orgId: string;
  scopedSessionId: string;
  sessionId: unknown;
  value: unknown;
};

// Collect before writing any state: a successful export or newly seeded row
// leaves its query, so offset pagination while writing would skip candidates.
async function* eligibleRecordings(
  fetchPage: (limit: number, offset: number) => Promise<{ rows: unknown[] }>,
  filterPage?: (candidates: ExportCandidate[]) => Promise<ExportCandidate[]>,
) {
  const pageSize = DISCOVERY_LIMIT;
  for (let offset = 0; ; offset += pageSize) {
    const { rows } = await fetchPage(pageSize, offset);
    const candidates: ExportCandidate[] = [];
    for (const row of rows as Array<Record<string, unknown>>) {
      const recordingId = typeof row.id === "string" ? row.id.trim() : "";
      const ownerEmail =
        typeof row.owner_email === "string" ? row.owner_email.trim() : "";
      const orgId = typeof row.org_id === "string" ? row.org_id : "";
      if (
        !recordingId ||
        !ownerEmail ||
        !orgId ||
        typeof row.edits_json !== "string" ||
        viewerCuts(row.edits_json, ownerEmail) !== "original"
      )
        continue;
      let scopedSessionId: string;
      try {
        scopedSessionId = appStateSessionIdForUser(ownerEmail, orgId);
      } catch {
        console.warn("[brain-export] skipping recording with invalid scope", {
          recordingId,
        });
        continue;
      }
      candidates.push({
        recordingId,
        ownerEmail,
        orgId,
        scopedSessionId,
        sessionId: row.session_id,
        value: row.value,
      });
    }
    yield* filterPage && candidates.length
      ? await filterPage(candidates)
      : candidates;
    if (rows.length < pageSize) break;
  }
}

async function withoutScopedReceipts(candidates: ExportCandidate[]) {
  const matches = candidates.map(
    ({ recordingId, scopedSessionId }) =>
      sql`(session_id = ${sql.value(scopedSessionId)} AND key = ${sql.value(brainExportStateKey(recordingId))})`,
  );
  const { rows } = await getDbExec().execute(
    sql`SELECT key FROM application_state WHERE ${sql.join(matches, sql` OR `)}`,
  );
  const existingKeys = new Set(rows.map((row) => row.key));
  return candidates.filter(
    ({ recordingId }) => !existingKeys.has(brainExportStateKey(recordingId)),
  );
}

async function seedRecentBrainExports(): Promise<void> {
  const now = new Date();
  const candidates = eligibleRecordings(
    (limit, offset) =>
      getDbExec().execute({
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
          WHERE application_state.key = $4 || recordings.id
            AND LOWER(TRIM(application_state.session_id)) = LOWER(TRIM(recordings.owner_email))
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
    withoutScopedReceipts,
  );
  const batch = [];
  for await (const candidate of candidates) {
    batch.push(candidate);
    if (batch.length === DISCOVERY_LIMIT) break;
  }
  for (const { recordingId, scopedSessionId } of batch) {
    await appStateCompareAndSet(
      scopedSessionId,
      brainExportStateKey(recordingId),
      null,
      {
        recordingId,
        status: "pending",
        attempts: 0,
        updatedAt: now.toISOString(),
        nextAttemptAt: now.toISOString(),
      },
    );
  }
}

export async function runBrainExportSweepOnce(): Promise<void> {
  await seedRecentBrainExports();
  const candidates = eligibleRecordings((limit, offset) =>
    getDbExec().execute({
      sql: `SELECT recordings.id, recordings.owner_email, recordings.org_id,
            recordings.edits_json, application_state.session_id, application_state.value
      FROM application_state
      INNER JOIN recordings
        ON application_state.key = $1 || recordings.id
      WHERE recordings.status = 'ready'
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
    scopedSessionId,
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
    if (
      sessionId !== scopedSessionId &&
      sessionId.trim().toLowerCase() !== ownerEmail.toLowerCase()
    )
      continue;
    batch.push({
      ownerEmail,
      recordingId,
      orgId,
      sessionId,
      scopedSessionId,
      state,
    });
    if (batch.length === SWEEP_LIMIT) break;
  }
  for (const {
    ownerEmail,
    recordingId,
    orgId,
    sessionId,
    scopedSessionId,
    state,
  } of batch) {
    try {
      if (sessionId !== scopedSessionId) {
        await moveLegacyBrainExportState(
          sessionId,
          scopedSessionId,
          brainExportStateKey(recordingId),
          state,
        );
        continue;
      }
      await runWithRequestContext({ userEmail: ownerEmail, orgId }, () =>
        exportToBrain.run({ recordingId, retryAttempt: state.attempts + 1 }),
      );
    } catch (error) {
      if (sessionId === scopedSessionId) {
        const attempts = state.attempts + 1;
        await runWithRequestContext({ userEmail: ownerEmail, orgId }, () =>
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
      }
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
