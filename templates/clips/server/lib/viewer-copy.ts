import { createHash, randomUUID } from "node:crypto";

import { getDbExec } from "@agent-native/core/db";
import {
  getRequestRunContext,
  runWithRequestContext,
} from "@agent-native/core/server";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";

import { cutRangesOf, parseEdits } from "../../app/lib/timestamp-mapping.js";
import { getDb, schema } from "../db/index.js";
import { readEditsRecord, isHeldForRedaction } from "./pending-redactions.js";
import type { PublicAgentRecording } from "./public-agent-context.js";
import { deleteStoredMediaUrl } from "./recording-media-cleanup.js";
import { renderViewerCopy } from "./render-viewer-copy.js";
import { viewerCuts, type ViewerCopy } from "./viewer-cuts.js";

const staleAfter = 75 * 60 * 1000;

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
    viewerCuts(raw) !== "copy" ||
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
    row.state === "preparing" &&
    Number(row.started_at) > now - staleAfter
  )
    return { state: "preparing" };
  if (row && !retry) return { state: "failed" };
  const attempt = randomUUID();
  const claim = await exec.execute({
    sql: `INSERT INTO clips_viewer_copies (recording_id,generation,revision,state,attempt,started_at,storage_mode)
 VALUES($1,$2,$3,'preparing',$4,$5,$6)
 ON CONFLICT (recording_id,revision) DO UPDATE SET state='preparing',attempt=excluded.attempt,started_at=excluded.started_at
 WHERE clips_viewer_copies.state='failed' OR (clips_viewer_copies.state='preparing' AND clips_viewer_copies.started_at <= $7)
 RETURNING revision`,
    args: [
      id,
      generation(raw),
      revision,
      attempt,
      now,
      rec.storageMode,
      now - staleAfter,
    ],
  });
  if (claim.rows.length) {
    const job = Promise.resolve(
      runWithRequestContext(
        {
          userEmail: rec.ownerEmail,
          ...(rec.orgId ? { orgId: rec.orgId } : {}),
        },
        () => produce(rec, revision, attempt),
      ),
    ).catch(() => console.warn("[clips] Viewer copy failed", id));
    getRequestRunContext()?.waitUntil?.(job);
  }
  return { state: "preparing" };
}
