// guard:allow-api-route — internal background worker dispatched with a signed short-lived job token, not a CRUD API.
import { randomUUID } from "node:crypto";

import {
  runWithRequestContext,
  scopedAgentAccessResourceId,
  verifyShortLivedToken,
} from "@agent-native/core/server";
import { and, eq, isNull, lt, ne, or } from "drizzle-orm";
import {
  defineEventHandler,
  readBody,
  setResponseStatus,
  type H3Event,
} from "h3";
import { z } from "zod";

import exportToBrain from "../../../../actions/export-to-brain.js";
import finalizeRecording from "../../../../actions/finalize-recording.js";
import { ensureRecordingSeekable } from "../../../../actions/lib/ensure-seekable-video.js";
import { finalizeEndedMeetingsForRecording } from "../../../../actions/lib/finalize-ended-meetings.js";
import { runLoomImportJob } from "../../../../actions/lib/loom-import-job.js";
import requestTranscript from "../../../../actions/request-transcript.js";
import { getDb, schema } from "../../../db/index.js";
import {
  ensureRecordingAudioLevel,
  isRetryableAudioLevelStatus,
} from "../../../lib/audio-level.js";
import {
  ensureRecordingThumbnail,
  isRetryableRecordingThumbnailStatus,
  markThumbnailFailed,
} from "../../../lib/ensure-recording-thumbnail.js";
import {
  dispatchPostFinalizeJob,
  POST_FINALIZE_JOB_TOKEN_KIND,
  postFinalizeJobResourceId,
} from "../../../lib/post-finalize-dispatch.js";

const bodySchema = z.object({
  recordingId: z.string().min(1).max(200),
  kind: z.enum([
    "viewer-copy",
    "media-ready",
    "seekable",
    "audio-level",
    "thumbnail",
    "transcript",
    "brain-export",
    "loom-import",
    "meeting-finalize",
  ]),
  token: z.string().min(1),
  requestedByEmail: z.email().max(320).optional(),
  delayMs: z.number().int().min(0).max(30_000).optional(),
  retryAttempt: z.number().int().min(1).max(10).optional(),
  uploadAttemptId: z.string().min(1).max(128).nullable().optional(),
  uploadGenerationId: z.string().min(1).max(128).nullable().optional(),
  regenerate: z.boolean().optional(),
  replaceImportId: z.string().min(1).max(128).nullable().optional(),
});

const LOOM_IMPORT_LEASE_MS = 30 * 60 * 1000;
const MAX_THUMBNAIL_RETRIES = 5;
const MAX_AUDIO_LEVEL_RETRIES = 3;
// The backoff totals 155s, outlasting finalize-meeting's 2-minute pending lease.
const MAX_MEETING_FINALIZE_RETRIES = 7;

function postFinalizeRetryDelayMs(retryAttempt: number): number {
  return Math.min(30_000, 5_000 * 2 ** Math.max(0, retryAttempt));
}

async function scheduleThumbnailRetry(
  recordingId: string,
  retryAttempt: number | undefined,
): Promise<number | null> {
  const nextRetryAttempt = (retryAttempt ?? 0) + 1;
  if (nextRetryAttempt > MAX_THUMBNAIL_RETRIES) return null;
  await dispatchPostFinalizeJob({
    recordingId,
    kind: "thumbnail",
    delayMs: postFinalizeRetryDelayMs(retryAttempt ?? 0),
    retryAttempt: nextRetryAttempt,
    requireAccepted: true,
  });
  return nextRetryAttempt;
}

async function scheduleAudioLevelRetry(
  recordingId: string,
  retryAttempt: number | undefined,
): Promise<number | null> {
  const nextRetryAttempt = (retryAttempt ?? 0) + 1;
  if (nextRetryAttempt > MAX_AUDIO_LEVEL_RETRIES) return null;
  await dispatchPostFinalizeJob({
    recordingId,
    kind: "audio-level",
    delayMs: postFinalizeRetryDelayMs(retryAttempt ?? 0),
    retryAttempt: nextRetryAttempt,
    requireAccepted: true,
  });
  return nextRetryAttempt;
}

async function scheduleMeetingFinalizeRetry(
  recordingId: string,
  retryAttempt: number | undefined,
  requestedByEmail?: string,
): Promise<number | null> {
  const nextRetryAttempt = (retryAttempt ?? 0) + 1;
  if (nextRetryAttempt > MAX_MEETING_FINALIZE_RETRIES) return null;
  await dispatchPostFinalizeJob({
    recordingId,
    kind: "meeting-finalize",
    delayMs: postFinalizeRetryDelayMs(retryAttempt ?? 0),
    retryAttempt: nextRetryAttempt,
    requireAccepted: true,
    ...(requestedByEmail ? { requestedByEmail } : {}),
  });
  return nextRetryAttempt;
}

export default defineEventHandler(async (event: H3Event) => {
  const parsed = bodySchema.safeParse(await readBody(event).catch(() => null));
  if (!parsed.success) {
    setResponseStatus(event, 400);
    return { ok: false, error: "Invalid post-finalize job" };
  }

  const {
    recordingId,
    kind,
    token,
    delayMs,
    retryAttempt,
    uploadAttemptId,
    uploadGenerationId,
    regenerate,
    replaceImportId,
    requestedByEmail,
  } = parsed.data;
  console.log("[post-finalize-worker] received job", { recordingId, kind });
  const verified = verifyShortLivedToken(
    token,
    scopedAgentAccessResourceId(
      POST_FINALIZE_JOB_TOKEN_KIND,
      postFinalizeJobResourceId(recordingId, kind, requestedByEmail),
    ),
  );
  if (!verified.ok) {
    console.warn("[post-finalize-worker] token verification failed", {
      recordingId,
      kind,
      reason: verified.reason,
    });
    setResponseStatus(event, 401);
    return { ok: false, error: "Invalid or expired post-finalize job token" };
  }

  const [recording] = await getDb()
    .select({
      id: schema.recordings.id,
      ownerEmail: schema.recordings.ownerEmail,
      orgId: schema.recordings.orgId,
      status: schema.recordings.status,
      uploadAttemptId: schema.recordings.uploadAttemptId,
      uploadGenerationId: schema.recordings.uploadGenerationId,
      thumbnailStatus: schema.recordings.thumbnailStatus,
      thumbnailFailureReason: schema.recordings.thumbnailFailureReason,
    })
    .from(schema.recordings)
    .where(eq(schema.recordings.id, recordingId))
    .limit(1);
  if (!recording) {
    setResponseStatus(event, 404);
    return { ok: false, error: "Recording not found" };
  }
  if (
    kind === "media-ready" &&
    (uploadAttemptId === undefined || uploadGenerationId === undefined)
  ) {
    return {
      ok: true,
      recordingId,
      kind,
      skipped: true,
      reason: "upload-identity-missing",
    };
  }
  const expectedAttemptId = uploadAttemptId ?? null;
  const expectedGenerationId = uploadGenerationId ?? null;
  if (
    kind === "media-ready" &&
    ((recording.uploadAttemptId ?? null) !== expectedAttemptId ||
      (recording.uploadGenerationId ?? null) !== expectedGenerationId)
  ) {
    return {
      ok: true,
      recordingId,
      kind,
      skipped: true,
      reason: "upload-identity-changed",
    };
  }
  const requiredStatus =
    kind === "media-ready" || kind === "loom-import" ? "processing" : "ready";
  const meetingFinalizeWaitingForRecording =
    kind === "meeting-finalize" &&
    (recording.status === "uploading" || recording.status === "processing");
  const meetingFinalizeCanRun =
    kind === "meeting-finalize" &&
    (recording.status === "ready" || recording.status === "failed");
  if (
    recording.status !== requiredStatus &&
    !meetingFinalizeWaitingForRecording &&
    !meetingFinalizeCanRun
  ) {
    return {
      ok: true,
      recordingId,
      kind,
      skipped: true,
      reason: `recording-${recording.status}`,
    };
  }
  if (meetingFinalizeWaitingForRecording && !delayMs) {
    const nextRetryAttempt = await scheduleMeetingFinalizeRetry(
      recordingId,
      retryAttempt,
      requestedByEmail,
    );
    if (nextRetryAttempt !== null) {
      return {
        ok: true,
        recordingId,
        kind,
        retryScheduled: true,
        retryAttempt: nextRetryAttempt,
        reason: `recording-${recording.status}`,
      };
    }
    throw new Error(
      `Meeting finalization retries exhausted while recording ${recordingId} remained ${recording.status}`,
    );
  }

  return runWithRequestContext(
    {
      userEmail: requestedByEmail ?? recording.ownerEmail,
      orgId: recording.orgId ?? undefined,
    },
    async () => {
      if (kind === "viewer-copy") {
        const { runViewerCopy } = await import("../../../lib/viewer-copy.js");
        await runViewerCopy(recordingId, recording.ownerEmail);
        return { ok: true, recordingId, kind };
      }
      if (delayMs) {
        await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
        await dispatchPostFinalizeJob({
          recordingId,
          kind,
          retryAttempt,
          ...(kind === "media-ready"
            ? {
                uploadAttemptId: expectedAttemptId,
                uploadGenerationId: expectedGenerationId,
              }
            : {}),
          regenerate,
          replaceImportId,
          ...(requestedByEmail ? { requestedByEmail } : {}),
          requireAccepted:
            kind === "media-ready" ||
            kind === "thumbnail" ||
            kind === "audio-level" ||
            kind === "meeting-finalize",
        });
        return {
          ok: true,
          recordingId,
          kind,
          retryAttempt,
          dispatchedAfterMs: delayMs,
        };
      }
      if (kind === "seekable") {
        const result = await ensureRecordingSeekable({
          recordingId,
          ownerEmail: recording.ownerEmail,
        });
        // Level the audio after the remux, in the same job, so the two media
        // rewrites never race on the same stored object. A transient failure
        // is retried as its own audio-level job; the remux result stands.
        const audioLevel = await ensureRecordingAudioLevel({
          recordingId,
          ownerEmail: recording.ownerEmail,
        }).catch((err: unknown) => ({
          recordingId,
          status: "skipped-measure-failed" as const,
          changed: false,
          detail: err instanceof Error ? err.message : String(err),
        }));
        const audioLevelRetryAttempt = isRetryableAudioLevelStatus(
          audioLevel.status,
        )
          ? // A failed dispatch throws, so this job fails and is retried
            // instead of losing the leveling retry. The remux is idempotent.
            await scheduleAudioLevelRetry(recordingId, undefined)
          : null;
        return {
          ok: true,
          kind,
          result,
          audioLevel,
          ...(audioLevelRetryAttempt !== null
            ? { audioLevelRetryScheduled: true }
            : {}),
        };
      }
      if (kind === "audio-level") {
        const result = await ensureRecordingAudioLevel({
          recordingId,
          ownerEmail: recording.ownerEmail,
        }).catch((err: unknown) => ({
          recordingId,
          status: "skipped-measure-failed" as const,
          changed: false,
          detail: err instanceof Error ? err.message : String(err),
        }));
        if (isRetryableAudioLevelStatus(result.status)) {
          const nextRetryAttempt = await scheduleAudioLevelRetry(
            recordingId,
            retryAttempt,
          );
          if (nextRetryAttempt !== null) {
            return {
              ok: true,
              kind,
              result,
              retryScheduled: true,
              retryAttempt: nextRetryAttempt,
            };
          }
          console.warn("[post-finalize-worker] audio level retries exhausted", {
            recordingId,
            status: result.status,
            retryAttempt,
          });
          return { ok: true, kind, result, retryExhausted: true };
        }
        return { ok: true, kind, result };
      }
      if (kind === "thumbnail") {
        const seen = {
          thumbnailStatus: recording.thumbnailStatus,
          thumbnailFailureReason: recording.thumbnailFailureReason,
        };
        try {
          const result = await ensureRecordingThumbnail({
            recordingId,
            ownerEmail: recording.ownerEmail,
          });
          if (result.status === "skipped-lease") {
            return { ok: true, kind, result };
          }
          if (isRetryableRecordingThumbnailStatus(result.status)) {
            const nextRetryAttempt = await scheduleThumbnailRetry(
              recordingId,
              retryAttempt,
            );
            if (nextRetryAttempt !== null) {
              return {
                ok: true,
                kind,
                result,
                retryScheduled: true,
                retryAttempt: nextRetryAttempt,
              };
            }
            console.warn("[post-finalize-worker] thumbnail retries exhausted", {
              recordingId,
              status: result.status,
              retryAttempt,
            });
            await markThumbnailFailed(recordingId, result.status, seen);
            return {
              ok: true,
              kind,
              result,
              retryExhausted: true,
            };
          }
          return { ok: true, kind, result };
        } catch (error) {
          const nextRetryAttempt = await scheduleThumbnailRetry(
            recordingId,
            retryAttempt,
          );
          if (nextRetryAttempt !== null) {
            return {
              ok: true,
              kind,
              retryScheduled: true,
              retryAttempt: nextRetryAttempt,
              error: error instanceof Error ? error.message : String(error),
            };
          }
          console.warn(
            "[post-finalize-worker] thumbnail retries exhausted after error",
            {
              recordingId,
              retryAttempt,
              error: error instanceof Error ? error.message : String(error),
            },
          );
          await markThumbnailFailed(
            recordingId,
            error instanceof Error ? error.message : String(error),
            seen,
          );
          return {
            ok: true,
            kind,
            retryExhausted: true,
            error: error instanceof Error ? error.message : String(error),
          };
        }
      }
      if (kind === "media-ready") {
        const result = await finalizeRecording.run({
          id: recordingId,
          mediaVerificationRetryAttempt: retryAttempt ?? 1,
          uploadAttemptId: expectedAttemptId,
          uploadGenerationId: expectedGenerationId,
        });
        return { ok: true, kind, result };
      }

      if (kind === "meeting-finalize") {
        try {
          await finalizeEndedMeetingsForRecording(getDb(), recordingId, {
            throwOnFailure: true,
          });
          return { ok: true, recordingId, kind };
        } catch (error) {
          const nextRetryAttempt = await scheduleMeetingFinalizeRetry(
            recordingId,
            retryAttempt,
            requestedByEmail,
          );
          if (nextRetryAttempt !== null) {
            return {
              ok: true,
              recordingId,
              kind,
              retryScheduled: true,
              retryAttempt: nextRetryAttempt,
              error: error instanceof Error ? error.message : String(error),
            };
          }
          throw error;
        }
      }

      if (kind === "loom-import") {
        const claimId = randomUUID();
        const claimStartedAt = new Date().toISOString();
        const claimExpiredBefore = new Date(
          Date.now() - LOOM_IMPORT_LEASE_MS,
        ).toISOString();
        const [claimed] = await getDb()
          .update(schema.recordings)
          .set({
            loomImportClaimId: claimId,
            loomImportClaimedAt: claimStartedAt,
          })
          .where(
            and(
              eq(schema.recordings.id, recordingId),
              eq(schema.recordings.status, "processing"),
              or(
                isNull(schema.recordings.failureCode),
                ne(schema.recordings.failureCode, "taken_down"),
              ),
              or(
                isNull(schema.recordings.loomImportClaimId),
                isNull(schema.recordings.loomImportClaimedAt),
                lt(schema.recordings.loomImportClaimedAt, claimExpiredBefore),
              ),
            ),
          )
          .returning({ id: schema.recordings.id });
        if (!claimed) {
          console.log("[post-finalize-worker] loom-import already running", {
            recordingId,
          });
          return {
            ok: true,
            recordingId,
            kind,
            skipped: true,
            reason: "loom-import-already-running",
          };
        }
        console.log("[post-finalize-worker] loom-import claimed", {
          recordingId,
          claimId,
        });
        const result = await runLoomImportJob({
          recordingId,
          ownerEmail: recording.ownerEmail,
          claimId,
        });
        return { ok: true, kind, result };
      }

      if (kind === "brain-export") {
        const result = await exportToBrain.run({
          recordingId,
          // First deliveries are automatic too, even without a retry counter.
          retryAttempt: retryAttempt ?? 1,
        });
        return { ok: true, kind, result };
      }

      const result = await requestTranscript.run({
        recordingId,
        force: true,
        retryAttempt,
        regenerate,
        replaceImportId,
      });
      return { ok: true, kind, result };
    },
  );
});
