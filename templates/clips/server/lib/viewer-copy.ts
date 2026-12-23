import { createHash, randomUUID } from "node:crypto";

import { getDbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";

import { cutRangesOf, parseEdits } from "../../app/lib/timestamp-mapping.js";
import { getDb, schema } from "../db/index.js";
import { readEditsRecord, isHeldForRedaction } from "./pending-redactions.js";
import { dispatchPostFinalizeJob } from "./post-finalize-dispatch.js";
import type { PublicAgentRecording } from "./public-agent-context.js";
import { deleteStoredMediaUrl } from "./recording-media-cleanup.js";
import { renderViewerCopy } from "./render-viewer-copy.js";
import {
  viewerCopiesEnabled,
  viewerCuts,
  type ViewerCopy,
} from "./viewer-cuts.js";

const staleAfter = 60_000;
const maxAttempts = 3;

function generation(raw: string | null | undefined) {
  const id = readEditsRecord(raw)?.viewerCopyId;
  return typeof id === "string" ? id : "legacy";
}

function revisionOf(rec: PublicAgentRecording) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        rec.id,
        rec.mediaUpdatedAt,
        rec.videoUrl,
        rec.durationMs,
        generation(rec.editsJson),
        cutRangesOf(parseEdits(rec.editsJson)),
      ]),
    )
    .digest("hex");
}

async function current(id: string, ownerEmail: string) {
  const rows = await getDb()
    .select()
    .from(schema.recordings)
    .where(
      and(
        eq(schema.recordings.id, id),
        eq(schema.recordings.ownerEmail, ownerEmail),
      ),
    )
    .limit(1);
  return rows.shift();
}

async function removeFiles(id: string, storageMode: unknown, urls: unknown[]) {
  for (const url of urls)
    if (typeof url === "string" && url) {
      const deleted = await deleteStoredMediaUrl(url, {
        recordingId: id,
        storageMode: storageMode === "hosted" ? "hosted" : "own",
      });
      if (!deleted)
        throw new Error("Could not remove the previous viewer copy");
    }
}

export async function discardCopies(
  id: string,
  previous: string | null | undefined,
) {
  const exec = getDbExec();
  const access = await assertAccess("recording", id, "editor");
  const rec = access.resource as PublicAgentRecording;
  const rows = await exec.execute({
    sql: `UPDATE clips_viewer_copies SET state='obsolete'
 WHERE recording_id=$1 AND generation=$2 RETURNING *`,
    args: [id, generation(previous)],
  });
  for (const row of rows.rows) {
    await runWithRequestContext(
      { userEmail: rec.ownerEmail, ...(rec.orgId ? { orgId: rec.orgId } : {}) },
      () =>
        removeFiles(id, row.storage_mode, [
          row.video_url,
          row.poster_url,
          row.animation_url,
        ]),
    );
    await exec.execute({
      sql: `DELETE FROM clips_viewer_copies WHERE recording_id=$1 AND attempt=$2 AND state='obsolete'`,
      args: [id, row.attempt],
    });
  }
}

async function produce(
  rec: PublicAgentRecording,
  revision: string,
  attempt: string,
) {
  const uploaded: string[] = [];
  const exec = getDbExec();
  let published = false;
  try {
    const copy = await renderViewerCopy(rec, uploaded);
    const latest = await current(rec.id, rec.ownerEmail);
    if (!latest || latest.trashedAt || revisionOf(latest) !== revision) return;
    const result = await exec.execute({
      sql: `UPDATE clips_viewer_copies SET state='ready',video_url=$4,poster_url=$5,animation_url=$6
 WHERE recording_id=$1 AND revision=$2 AND attempt=$3 AND state='preparing' RETURNING revision`,
      args: [
        rec.id,
        revision,
        attempt,
        copy.video,
        copy.poster,
        copy.animation,
      ],
    });
    published = result.rows.length === 1;
  } finally {
    if (!published) {
      await exec.execute({
        sql: `UPDATE clips_viewer_copies SET state='failed' WHERE recording_id=$1 AND revision=$2 AND attempt=$3 AND state='preparing'`,
        args: [rec.id, revision, attempt],
      });
      await removeFiles(rec.id, rec.storageMode, uploaded);
    }
  }
}

// One durable claim per source revision. A late worker cannot publish after a
// retry, a new cut, an undo or a source replacement.
export async function resolveViewerCopy(
  id: string,
  raw: string | null | undefined,
  retry: boolean,
  ownerEmail: string | null | undefined,
): Promise<ViewerCopy> {
  if (!ownerEmail) return { state: "failed" };
  const rec = await current(id, ownerEmail);
  if (
    !rec ||
    rec.trashedAt ||
    rec.status !== "ready" ||
    rec.editsJson !== raw ||
    viewerCuts(raw, ownerEmail) !== "copy" ||
    isHeldForRedaction(raw, null)
  )
    return { state: "failed" };
  const revision = revisionOf(rec);
  const exec = getDbExec();
  const result = await exec.execute({
    sql: "SELECT * FROM clips_viewer_copies WHERE recording_id=$1 AND revision=$2",
    args: [id, revision],
  });
  const row = result.rows[0];
  const now = Date.now();
  if (
    row?.state === "ready" &&
    typeof row.video_url === "string" &&
    typeof row.poster_url === "string" &&
    typeof row.animation_url === "string"
  ) {
    return {
      state: "ready",
      revision,
      video: row.video_url,
      poster: row.poster_url,
      animation: row.animation_url,
    };
  }
  if (
    row &&
    (row.state === "preparing" || row.state === "queued") &&
    Number(row.started_at) > now - staleAfter
  )
    return { state: "preparing" };
  if (row && !retry && Number(row.tries) >= maxAttempts)
    return { state: "failed" };
  const attempt = randomUUID();
  const claim = await exec.execute({
    sql: `INSERT INTO clips_viewer_copies (recording_id,generation,revision,state,attempt,started_at,storage_mode)
 VALUES($1,$2,$3,'queued',$4,$5,$6)
 ON CONFLICT (recording_id,revision) DO UPDATE SET state='queued',attempt=excluded.attempt,started_at=excluded.started_at,
 tries=CASE WHEN $8 THEN 1 ELSE clips_viewer_copies.tries+1 END
 WHERE ($8 OR clips_viewer_copies.tries < $9) AND (clips_viewer_copies.state='failed' OR
 (clips_viewer_copies.state IN ('preparing','queued') AND clips_viewer_copies.started_at <= $7))
 RETURNING revision`,
    args: [
      id,
      generation(raw),
      revision,
      attempt,
      now,
      rec.storageMode,
      now - staleAfter,
      retry,
      maxAttempts,
    ],
  });
  if (claim.rows.length) {
    try {
      await dispatchPostFinalizeJob({
        recordingId: id,
        kind: "viewer-copy",
        requireAccepted: true,
      });
    } catch {
      await exec.execute({
        sql: "UPDATE clips_viewer_copies SET state='failed' WHERE recording_id=$1 AND attempt=$2 AND state='queued'",
        args: [id, attempt],
      });
      return { state: "failed" };
    }
  }
  return { state: "preparing" };
}

export async function runViewerCopy(id: string, ownerEmail: string) {
  if (!viewerCopiesEnabled(ownerEmail)) return;
  const rec = await current(id, ownerEmail);
  if (
    !rec ||
    rec.trashedAt ||
    rec.status !== "ready" ||
    viewerCuts(rec.editsJson, ownerEmail) !== "copy" ||
    isHeldForRedaction(rec.editsJson, null)
  )
    return;
  const revision = revisionOf(rec);
  const exec = getDbExec();
  const now = Date.now();
  const attempt = randomUUID();
  // A redelivery may reclaim an expired lease, never a running or completed job.
  const claim = await exec.execute({
    sql: `UPDATE clips_viewer_copies SET state='preparing', attempt=$3, started_at=$4,
    tries=CASE WHEN state='queued' THEN tries ELSE tries+1 END
    WHERE recording_id=$1 AND revision=$2 AND (state='queued' OR
    (state='preparing' AND started_at <= $5 AND tries < $6)) RETURNING tries`,
    args: [id, revision, attempt, now, now - staleAfter, maxAttempts],
  });
  if (!claim.rows.length) return;
  const heartbeat = setInterval(() => {
    void exec
      .execute({
        sql: "UPDATE clips_viewer_copies SET started_at=$3 WHERE recording_id=$1 AND attempt=$2 AND state='preparing'",
        args: [id, attempt, Date.now()],
      })
      .catch(() => console.warn("[clips] Could not renew viewer job", id));
  }, 15_000);
  try {
    await produce(rec, revision, attempt);
  } catch {
    if (Number(claim.rows[0]?.tries) < maxAttempts)
      await resolveViewerCopy(id, rec.editsJson, false, ownerEmail);
    else console.warn("[clips] Viewer job failed", id);
  } finally {
    clearInterval(heartbeat);
  }
}
