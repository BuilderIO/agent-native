import {
  appStateCompareAndSet,
  appStateGet,
  appStateSessionIdForUser,
} from "@agent-native/core/application-state";
import { getDbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server";
import { and, eq, isNull } from "drizzle-orm";

import exportToBrain from "../../actions/export-to-brain.js";
import { getDb, schema } from "../db/index.js";
import {
  BRAIN_EXPORT_STATE_PREFIX,
  parseBrainExportState,
  writeBrainExportState,
} from "../lib/brain-export-state.js";
import { recoverIdleTrackUploads } from "../lib/rich-track-recovery.js";
import { reapExpiredUploads } from "../lib/upload-lease.js";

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

async function seedRecentBrainExports(): Promise<void> {
  const now = new Date();
  const { rows } = await getDbExec().execute({
    sql: `SELECT recordings.id, recordings.owner_email, recordings.org_id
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
        )
      ORDER BY recordings.created_at DESC
      LIMIT $5`,
    args: [
      "ready",
      new Date(
        now.getTime() - BACKFILL_DAYS * 24 * 60 * 60 * 1000,
      ).toISOString(),
      "ready",
      BRAIN_EXPORT_STATE_PREFIX,
      DISCOVERY_LIMIT,
    ],
  });
  for (const row of rows as Array<{
    id?: unknown;
    owner_email?: unknown;
    org_id?: unknown;
  }>) {
    const recordingId = typeof row.id === "string" ? row.id.trim() : "";
    const ownerEmail =
      typeof row.owner_email === "string" ? row.owner_email.trim() : "";
    const orgId = typeof row.org_id === "string" ? row.org_id.trim() : "";
    if (!recordingId || !ownerEmail || !orgId) continue;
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
  await seedRecentBrainExports();
  const { rows } = await getDbExec().execute({
    sql: "SELECT session_id, key, value FROM application_state WHERE key LIKE $1 AND (value LIKE $2 OR value LIKE $3) ORDER BY updated_at ASC LIMIT $4",
    args: [
      `${BRAIN_EXPORT_STATE_PREFIX}%`,
      '%"status":"pending"%',
      '%"status":"failed"%',
      SWEEP_LIMIT,
    ],
  });
  const now = Date.now();
  for (const row of rows as Array<{
    session_id?: unknown;
    key?: unknown;
    value?: unknown;
  }>) {
    const ownerEmail =
      typeof row.session_id === "string" ? row.session_id.trim() : "";
    const key = typeof row.key === "string" ? row.key : "";
    const recordingId = key.slice(BRAIN_EXPORT_STATE_PREFIX.length);
    let raw: unknown;
    try {
      raw = JSON.parse(typeof row.value === "string" ? row.value : "");
    } catch {
      continue;
    }
    const state = parseBrainExportState(raw);
    if (
      !ownerEmail ||
      !recordingId ||
      !state ||
      state.recordingId !== recordingId ||
      !["pending", "failed"].includes(state.status) ||
      state.attempts >= MAX_ATTEMPTS ||
      Date.parse(state.nextAttemptAt ?? "") > now
    )
      continue;
    let owned: { ownerEmail: string; orgId: string | null } | null = null;
    try {
      const [recording] = await getDb()
        .select({
          ownerEmail: schema.recordings.ownerEmail,
          orgId: schema.recordings.orgId,
        })
        .from(schema.recordings)
        .where(
          and(
            eq(schema.recordings.id, recordingId),
            eq(schema.recordings.status, "ready"),
            isNull(schema.recordings.trashedAt),
          ),
        )
        .limit(1);
      // The state row must sit in the owner's session inside the recording's
      // persisted org; any other session is another org's state.
      if (!recording) continue;
      const recordingSessionId = appStateSessionIdForUser(
        recording.ownerEmail,
        recording.orgId,
      );
      if (row.session_id !== recordingSessionId) {
        if (ownerEmail.toLowerCase() === recording.ownerEmail.toLowerCase()) {
          await moveLegacyBrainExportState(
            ownerEmail,
            recordingSessionId,
            key,
            state,
          );
        }
        continue;
      }
      owned = recording;
      await runWithRequestContext(
        {
          userEmail: recording.ownerEmail,
          orgId: recording.orgId ?? undefined,
        },
        () =>
          exportToBrain.run({ recordingId, retryAttempt: state.attempts + 1 }),
      );
    } catch (error) {
      const attempts = state.attempts + 1;
      // No owned row means no org to key the failure state by; log only.
      if (owned) {
        await runWithRequestContext(
          { userEmail: owned.ownerEmail, orgId: owned.orgId ?? undefined },
          () =>
            writeBrainExportState({
              recordingId,
              status: "failed",
              attempts,
              reason: "brain-export-worker-failed",
              updatedAt: new Date().toISOString(),
              nextAttemptAt: new Date(
                Date.now() +
                  Math.min(
                    15 * 60_000,
                    30_000 * 2 ** Math.max(0, attempts - 1),
                  ),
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
