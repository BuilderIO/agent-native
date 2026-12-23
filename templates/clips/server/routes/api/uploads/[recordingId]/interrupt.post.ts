// guard:allow-api-route — Upload transport interruption preserves resumable state for desktop recovery.

/**
 * Mark a live upload as interrupted without discarding its provider session or
 * buffered chunks. Explicit cancellation continues to use /abort.
 *
 * Route: POST /api/uploads/:recordingId/interrupt
 */

import {
  compareAndSetAppState,
  readAppState,
  writeAppState,
} from "@agent-native/core/application-state";
import { runWithRequestContext } from "@agent-native/core/server";
import { classifyUploadResponseError } from "@shared/recording-core.js";
import { and, eq, isNull } from "drizzle-orm";
import {
  defineEventHandler,
  getRouterParam,
  readBody,
  setResponseStatus,
  type H3Event,
} from "h3";

import {
  isRetryableUploadInterruption,
  retryableUploadInterruptionReason,
} from "../../../../../shared/upload-interruption.js";
import { getDb, schema } from "../../../../db/index.js";
import { reconcileMeetingOnRecordingFailed } from "../../../../lib/reconcile-meeting-on-finalize.js";
import {
  normalizeRecordingFailureCode,
  trackRecordingFailure,
} from "../../../../lib/recording-failures.js";
import { getUploadRecoveryPolicy } from "../../../../lib/recording-policy.js";
import { recordingRequestScope } from "../../../../lib/recording-request-scope.js";
import { recordingStateOrgId } from "../../../../lib/recording-state-org.js";
import {
  getEventOwnerContext,
  ownerEmailMatches,
} from "../../../../lib/recordings.js";
import { isParkedForStorage } from "../../../../lib/upload-lease.js";
import abortUpload from "./abort.post.js";

export default defineEventHandler(async (event: H3Event) => {
  const recordingId = getRouterParam(event, "recordingId");
  if (!recordingId) {
    setResponseStatus(event, 400);
    return { error: "Missing recordingId" };
  }

  const {
    userEmail: ownerEmail,
    orgId: requestOrgId,
    authUserId,
  } = await getEventOwnerContext(event);
  const orgId = await recordingStateOrgId(
    recordingId,
    ownerEmail,
    requestOrgId,
  );
  if (!(await getUploadRecoveryPolicy(ownerEmail, orgId, recordingId))) {
    return abortUpload(event);
  }
  const body = (await readBody(event).catch(() => null)) as {
    detail?: unknown;
    failureCode?: unknown;
    failureStage?: unknown;
    httpStatus?: unknown;
    attemptId?: unknown;
    uploadGenerationId?: unknown;
  } | null;
  const attemptId =
    typeof body?.attemptId === "string" &&
    body.attemptId.length > 0 &&
    body.attemptId.length <= 128
      ? body.attemptId
      : null;
  const rawInterruptionDetail =
    typeof body?.detail === "string" && body.detail.trim()
      ? body.detail.trim().slice(0, 1000)
      : null;
  const interruptionResponse = classifyUploadResponseError({
    contentType: null,
    body: rawInterruptionDetail ?? "",
    status: 0,
    stage: "chunk_upload",
  });
  const containsHtml =
    interruptionResponse.isHtml ||
    /(?:<!doctype\s+html\b|<html\b)/i.test(rawInterruptionDetail ?? "");
  const interruptionDetail = containsHtml
    ? "Upload returned an HTML error response."
    : rawInterruptionDetail;
  const requestedFailureCode = normalizeRecordingFailureCode(body?.failureCode);
  const failureCode =
    containsHtml || requestedFailureCode === "chunk_html_error"
      ? "chunk_html_error"
      : "upload_interrupted";
  const failureStage =
    body?.failureStage === "chunk_upload" ||
    body?.failureStage === "reset_chunks"
      ? body.failureStage
      : containsHtml
        ? "chunk_upload"
        : undefined;
  const httpStatus =
    Number.isInteger(body?.httpStatus) &&
    Number(body?.httpStatus) >= 100 &&
    Number(body?.httpStatus) <= 599
      ? Number(body?.httpStatus)
      : undefined;
  const uploadGenerationId =
    typeof body?.uploadGenerationId === "string" &&
    body.uploadGenerationId.length > 0 &&
    body.uploadGenerationId.length <= 128
      ? body.uploadGenerationId
      : null;

  const requestContext = {
    userEmail: ownerEmail,
    ...recordingRequestScope(orgId),
    authUserId,
  };
  return runWithRequestContext(requestContext, async () => {
    const db = getDb();
    const [existing] = await db
      .select({
        id: schema.recordings.id,
        status: schema.recordings.status,
        failureReason: schema.recordings.failureReason,
        videoUrl: schema.recordings.videoUrl,
        uploadAttemptId: schema.recordings.uploadAttemptId,
        uploadGenerationId: schema.recordings.uploadGenerationId,
        recordingPlatform: schema.recordings.recordingPlatform,
      })
      .from(schema.recordings)
      .where(
        and(
          eq(schema.recordings.id, recordingId),
          ownerEmailMatches(schema.recordings.ownerEmail, ownerEmail),
        ),
      );

    if (!existing) {
      setResponseStatus(event, 404);
      return { error: "Recording not found" };
    }
    if (existing.status === "ready" || existing.status === "processing") {
      return {
        ok: true,
        recordingId,
        status: existing.status,
        alreadyAccepted: true,
      };
    }
    if ((existing.uploadAttemptId ?? null) !== attemptId) {
      setResponseStatus(event, 409);
      return {
        error: "A newer upload retry is already active.",
        staleAttempt: true,
      };
    }
    if ((existing.uploadGenerationId ?? null) !== uploadGenerationId) {
      setResponseStatus(event, 409);
      return {
        error: "A newer upload generation is already active.",
        staleAttempt: true,
      };
    }
    if (isParkedForStorage(existing)) {
      return {
        ok: true,
        recordingId,
        status: "uploading",
        parkedForStorage: true,
      };
    }
    const alreadyInterrupted =
      existing.status === "failed" &&
      isRetryableUploadInterruption(existing.failureReason);
    if (existing.status !== "uploading" && !alreadyInterrupted) {
      setResponseStatus(event, 409);
      return { error: "Recording upload is no longer active" };
    }

    const uploadStateKey = `recording-upload-${recordingId}`;
    const uploadStateRaw = await readAppState(uploadStateKey);
    const uploadState = uploadStateRaw ?? {};
    const interruptedAt = new Date().toISOString();
    const failureReason = retryableUploadInterruptionReason(interruptionDetail);
    if (!alreadyInterrupted) {
      const interrupted = await db
        .update(schema.recordings)
        .set({
          status: "failed",
          failureCode,
          failureReason,
          updatedAt: interruptedAt,
        })
        .where(
          and(
            eq(schema.recordings.id, recordingId),
            ownerEmailMatches(schema.recordings.ownerEmail, ownerEmail),
            eq(schema.recordings.status, "uploading"),
            attemptId === null
              ? isNull(schema.recordings.uploadAttemptId)
              : eq(schema.recordings.uploadAttemptId, attemptId),
            uploadGenerationId === null
              ? isNull(schema.recordings.uploadGenerationId)
              : eq(schema.recordings.uploadGenerationId, uploadGenerationId),
          ),
        )
        .returning({
          id: schema.recordings.id,
          uploadAttemptId: schema.recordings.uploadAttemptId,
          recordingPlatform: schema.recordings.recordingPlatform,
        });

      if (interrupted.length !== 1) {
        setResponseStatus(event, 409);
        return { error: "Recording upload changed while it was interrupted" };
      }
      trackRecordingFailure({
        recordingId,
        userId: ownerEmail,
        uploadAttemptId: interrupted[0]?.uploadAttemptId,
        platform: interrupted[0]?.recordingPlatform,
        failureCode,
        failureStage,
        httpStatus,
      });
    }

    const uploadStateUpdated = await compareAndSetAppState(
      uploadStateKey,
      uploadStateRaw,
      {
        ...uploadState,
        recordingId,
        status: "failed",
        failureReason,
        retryableInterruption: true,
        uploadAttemptId: attemptId,
        uploadGenerationId,
        ...(interruptionDetail ? { interruptionDetail } : {}),
        updatedAt: interruptedAt,
      },
    );
    if (!uploadStateUpdated) {
      console.info(
        `[upload-interrupt] upload state changed after interruption claim; preserving replacement state for ${recordingId}`,
      );
    }
    await writeAppState("refresh-signal", { ts: Date.now() });
    await reconcileMeetingOnRecordingFailed({
      recordingId,
      ownerEmail,
    });

    console.info("[upload-interrupt] resumable state preserved", {
      recordingId,
      hasInterruptionDetail: interruptionDetail !== null,
    });
    return {
      ok: true,
      recordingId,
      status: "failed",
      resumable: true,
      ...(alreadyInterrupted ? { alreadyInterrupted: true } : {}),
    };
  });
});
