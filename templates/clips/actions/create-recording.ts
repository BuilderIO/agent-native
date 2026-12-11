import {
  defineAction,
  fail,
  isActionContractError,
} from "@agent-native/core/action";
import { AppConfigurationError } from "@agent-native/core/app-config";
import { writeAppState } from "@agent-native/core/application-state";
import { captureError } from "@agent-native/core/server";
import { getRequestContext } from "@agent-native/core/server/request-context";
import type { UploadMode } from "@shared/recording-core.js";
import { MAX_UPLOAD_BYTES } from "@shared/upload-limits.js";
import { eq } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import { withReservedHostedClipAllowance } from "../server/lib/hosted-clip-allowance.js";
import { inheritedMotionCaptureMetadataJson } from "../server/lib/original-capture-metadata.js";
import { trackRecordingCreated } from "../server/lib/recording-created.js";
import {
  builderGatewayFailure,
  hostedStorageAuthFailure,
  normalizeRecordingFailureCode,
  trackRecordingFailure,
  type BuilderGatewayFailure,
  type RecordingFailureCode,
  type RecordingPlatform,
} from "../server/lib/recording-failures.js";
import { recordingMadeBy } from "../server/lib/recording-made-by.js";
import { snapshotUploadRecoveryPolicy } from "../server/lib/recording-policy.js";
import {
  getCurrentOwnerEmail,
  getDefaultRecordingVisibility,
  nanoid,
  requireOrganizationAccess,
  stringifySpaceIds,
} from "../server/lib/recordings.js";
import {
  deleteResumableSession,
  setResumableSession,
  type StoredResumableSession,
} from "../server/lib/resumable-session.js";
import { abortResumableUploadSession } from "../server/lib/resumable-upload-cleanup.js";
import { S3MultipartStartError } from "../server/lib/s3-upload-provider.js";
import { findUploadedSourceRecording } from "../server/lib/source-fingerprint.js";
import { shouldEnableStreamingUpload } from "../server/lib/streaming-upload-mode.js";
import { uploadLeaseExpiry } from "../server/lib/upload-lease.js";
import {
  allowsSqlRecordingChunkScratch,
  getHostedClipRecordingAllowance,
  HOSTED_STORAGE_UNAVAILABLE_REASON,
  releaseHostedClipRecording,
  resolveClipsVideoStorage,
  STORAGE_SETUP_REQUIRED_REASON,
} from "../server/lib/video-storage.js";
import { DEFAULT_RECORDING_TITLE } from "../shared/title-source.js";
import { createRecordingSchema } from "./lib/create-recording-schema.js";
import { validateRecordingScope } from "./lib/recording-scope.js";
import { failStorageSetupRequired } from "./lib/storage-setup-error.js";

/** The `sourceAppName` the native mobile app (packages/mobile-app) sends. */
const MOBILE_APP_SOURCE_NAME = "Agent-Native Mobile";

export function classifyInitialUploadFailure(
  error: unknown,
  options: { storageMode?: "own" | "hosted" } = {},
): {
  failureCode: RecordingFailureCode;
  failureStage?: "multipart_start" | "chunk_upload" | "reset_chunks";
  httpStatus?: number;
  gateway?: BuilderGatewayFailure;
} {
  const details =
    error && typeof error === "object"
      ? (error as Record<string, unknown>)
      : {};
  const gateway = builderGatewayFailure(error);
  const message =
    error instanceof Error
      ? error.message
      : typeof details.message === "string"
        ? details.message
        : typeof error === "string"
          ? error
          : "";
  const isSignedUrlFailure =
    gateway?.step === "signed_url" ||
    /builder\.io signed-url request failed/i.test(message);
  const messageStatus = /\b(?:failed|failure|error)\s*\((\d{3})\)/i.exec(
    message,
  )?.[1];
  const status =
    (Number.isInteger(details.status) && Number(details.status)) ||
    (Number.isInteger(details.statusCode) && Number(details.statusCode)) ||
    (messageStatus ? Number(messageStatus) : undefined);
  const httpStatus =
    status && status >= 100 && status <= 599 ? status : undefined;
  const hostedAuthFailure =
    options.storageMode === "hosted" ? hostedStorageAuthFailure(error) : null;
  const failureStage =
    details.failureStage === "multipart_start" ||
    details.failureStage === "chunk_upload" ||
    details.failureStage === "reset_chunks"
      ? details.failureStage
      : "multipart_start";
  const failureCode = normalizeRecordingFailureCode(details.failureCode);
  if (hostedAuthFailure) {
    return {
      failureCode: "hosted_storage_unavailable",
      failureStage,
      ...(hostedAuthFailure.status
        ? { httpStatus: hostedAuthFailure.status }
        : {}),
      ...(gateway ? { gateway } : {}),
    };
  }
  // A nested signed-URL response does not mean the account needs reauthorization.
  const storageSetupRequired =
    failureCode === "storage_setup_required" ||
    details.errorCode === "builder_oauth_reauthorization_required" ||
    details.errorCode === "builder_credentials_rejected" ||
    (!isSignedUrlFailure && (httpStatus === 401 || httpStatus === 403)) ||
    /credentials?[^.\n]*(?:not configured|missing)|not connected|(?:reconnect|use) builder(?:\.io)?|scope mismatch|missing its space id/i.test(
      message,
    );

  if (storageSetupRequired) {
    return {
      failureCode: "storage_setup_required",
      failureStage,
      ...(httpStatus ? { httpStatus } : {}),
      ...(gateway ? { gateway } : {}),
    };
  }

  return {
    failureCode:
      failureCode === "unknown" ? "multipart_start_failed" : failureCode,
    failureStage,
    ...(httpStatus ? { httpStatus } : {}),
    ...(gateway ? { gateway } : {}),
  };
}

export default defineAction({
  description:
    "Create a new recording row in 'uploading' status and return its id plus the chunk upload URL template. The frontend POSTs chunks to /api/uploads/:id/chunk?index=N&total=T&isFinal=0|1, then finalizes on the last chunk. Recorders can pass app/window title context for an immediate fallback title.",
  schema: createRecordingSchema,
  mcpTool: "search",
  run: async (args, actionContext) => {
    const id = args.id || nanoid();
    const now = new Date().toISOString();
    const title = args.title?.trim() || DEFAULT_RECORDING_TITLE;
    const titleSource =
      args.titleSource ??
      (title === DEFAULT_RECORDING_TITLE ? "default" : "manual");
    const { madeBy, madeByAgent } = recordingMadeBy(actionContext);

    const prepared = await (async () => {
      const db = getDb();
      const ownerEmail = getCurrentOwnerEmail();
      if (
        args.expectedOwnerEmail &&
        args.expectedOwnerEmail.toLowerCase() !== ownerEmail.toLowerCase()
      ) {
        fail("This recording belongs to another account.", {
          errorCode: "recording_owner_mismatch",
          statusCode: 409,
        });
      }
      const { organizationId } = await requireOrganizationAccess(
        args.organizationId,
      );
      const uploaded = args.sourceHeadSha256
        ? await findUploadedSourceRecording(
            ownerEmail,
            organizationId,
            args.sourceHeadSha256,
          )
        : null;
      if (uploaded) return { uploaded } as const;

      const visibility = await getDefaultRecordingVisibility(
        organizationId,
        actionContext?.userEmail ?? ownerEmail,
        args.visibility,
      );

      const spaceIds = await validateRecordingScope(db, {
        organizationId,
        ownerEmail,
        spaceIds: args.spaceIds ?? [],
        folderId: args.folderId,
      });

      // The native mobile app names itself but sends no platform; read it from
      // that name so its rows and events are not left "unknown".
      const recordingPlatform: RecordingPlatform | undefined =
        args.recordingPlatform ??
        (args.sourceAppName?.trim() === MOBILE_APP_SOURCE_NAME
          ? "mobile"
          : madeBy === "agent"
            ? "agent"
            : undefined);

      await snapshotUploadRecoveryPolicy(ownerEmail, organizationId, id);

      const inheritedCaptureMetadataJson = args.captureMetadata
        ? null
        : await inheritedMotionCaptureMetadataJson({
            recordingSource: args.recordingSource,
            originalRecordingId: args.recordingAttemptId,
            ownerEmail,
          });

      return {
        uploaded: null,
        db,
        ownerEmail,
        organizationId,
        visibility,
        spaceIds,
        recordingPlatform,
        inheritedCaptureMetadataJson,
      };
    })().catch((error: unknown) => {
      if (isActionContractError(error)) throw error;
      const details =
        error && typeof error === "object"
          ? (error as Record<string, unknown>)
          : {};
      const statusCode = details.statusCode ?? details.status;
      if (statusCode === 401 || statusCode === 403) {
        fail("Organization not found or access denied.", {
          errorCode:
            statusCode === 401
              ? "authentication_required"
              : "organization_access_denied",
          statusCode,
          details: { retryable: false, cleanupConfirmed: true },
        });
      }
      console.warn("[create-recording] preparation failed:", error);
      fail("Recording could not be prepared. Refresh and try again.", {
        errorCode: "recording_preparation_failed",
        statusCode: 503,
        details: { retryable: true, cleanupConfirmed: true },
      });
    });
    if (prepared.uploaded !== null) {
      return {
        id: prepared.uploaded.id,
        organizationId: prepared.uploaded.organizationId,
        status: prepared.uploaded.status,
        existingRecording: true as const,
      };
    }
    const {
      db,
      ownerEmail,
      organizationId,
      visibility,
      spaceIds,
      recordingPlatform,
      inheritedCaptureMetadataJson,
    } = prepared;

    const storage = await resolveClipsVideoStorage({
      intent: "new",
      recordingId: id,
      email: ownerEmail,
      sizeBytes: args.sizeBytes,
      requestHeaders: actionContext?.requestHeaders,
    }).catch(async (error: unknown) => {
      if (isActionContractError(error)) throw error;
      if (error instanceof AppConfigurationError) {
        console.error(
          "[create-recording] storage configuration is invalid",
          error,
        );
        fail("Video storage configuration is invalid. Contact support.", {
          errorCode: "storage_configuration_invalid",
          statusCode: 503,
          details: { retryable: false, cleanupConfirmed: true },
        });
      }
      console.warn("[create-recording] storage resolution failed:", error);
      const authUserId = getRequestContext()?.authUserId;
      // Hosted reservations require a stable authenticated user id.
      let cleanupConfirmed = !authUserId;
      if (authUserId) {
        try {
          const [recording] = await db
            .select({ id: schema.recordings.id })
            .from(schema.recordings)
            .where(eq(schema.recordings.id, id))
            .limit(1);
          if (!recording) {
            const allowance = await getHostedClipRecordingAllowance({
              recordingId: id,
              userId: authUserId,
            });
            if (!allowance || allowance.status === "released") {
              cleanupConfirmed = true;
            } else if (allowance.status === "reserved") {
              await releaseHostedClipRecording({
                recordingId: id,
                userId: authUserId,
                reason: "create_failed",
              });
              cleanupConfirmed = true;
            }
          }
        } catch (cleanupError) {
          console.error(
            "[create-recording] hosted allowance cleanup could not be confirmed after storage resolution failed",
            cleanupError,
          );
        }
      }
      fail("Video storage could not be checked. Refresh and try again.", {
        errorCode: "storage_status_unavailable",
        statusCode: 503,
        details: {
          ...(!cleanupConfirmed ? { recordingId: id } : {}),
          retryable: cleanupConfirmed,
          cleanupConfirmed,
        },
      });
    });
    if (storage.mode === "none") {
      fail(STORAGE_SETUP_REQUIRED_REASON, {
        errorCode: storage.denyReason ?? "storage_setup_required",
        statusCode: storage.denyReason === "exhausted" ? 402 : 403,
        details: storage.denyReason ? { denyReason: storage.denyReason } : {},
      });
    }
    const storageMode = storage.mode;
    const hostedUserId = getRequestContext()?.authUserId;
    const releaseHostedReservation = async () => {
      if (storageMode !== "hosted" || storage.reservationCreated === false)
        return;
      if (!hostedUserId) {
        // guard:allow-bare-error — invariant: hosted mode is only returned after reserving against the authenticated user's stable id.
        throw new Error(
          "Hosted Clips reservation is missing its authenticated user id.",
        );
      }
      await releaseHostedClipRecording({
        recordingId: id,
        userId: hostedUserId,
        reason: "create_failed",
      });
    };
    const maxUploadBytes =
      storage.mode === "hosted" ? storage.maxClipBytes : MAX_UPLOAD_BYTES;

    try {
      const recordingValues: typeof schema.recordings.$inferInsert = {
        id,
        organizationId,
        orgId: organizationId,
        folderId: args.folderId ?? null,
        spaceIds: stringifySpaceIds(spaceIds),
        title,
        titleSource,
        sourceAppName: args.sourceAppName?.trim() || null,
        recordingPlatform: recordingPlatform ?? "unknown",
        madeBy,
        madeByAgent,
        sourceWindowTitle: args.sourceWindowTitle?.trim() || null,
        status: "uploading",
        uploadProgress: 0,
        uploadLeaseExpiresAt: uploadLeaseExpiry(),
        hasAudio: args.hasAudio ?? true,
        hasCamera: args.hasCamera ?? false,
        visibility,
        width: args.width ?? 0,
        height: args.height ?? 0,
        captureMetadataJson: args.captureMetadata
          ? JSON.stringify(args.captureMetadata)
          : inheritedCaptureMetadataJson,
        ownerEmail,
        storageMode,
        createdAt: now,
        updatedAt: now,
      };
      if (storageMode === "hosted") {
        if (!hostedUserId) {
          // guard:allow-bare-error — invariant: hosted storage requires a stable authenticated user id.
          throw new Error(
            "Hosted Clips reservation is missing its authenticated user id.",
          );
        }
        await withReservedHostedClipAllowance({
          recordingId: id,
          userId: hostedUserId,
          createRecording: (tx) =>
            tx.insert(schema.recordings).values(recordingValues),
        });
      } else {
        await db.insert(schema.recordings).values(recordingValues);
      }
    } catch (error) {
      let recordingAbsentConfirmed = false;
      try {
        const [recording] = await db
          .select({ id: schema.recordings.id })
          .from(schema.recordings)
          .where(eq(schema.recordings.id, id))
          .limit(1);
        recordingAbsentConfirmed = !recording;
      } catch (lookupError) {
        console.error(
          "[create-recording] row absence could not be confirmed after insert failure",
          lookupError,
        );
      }

      let reservationCleanupConfirmed = recordingAbsentConfirmed;
      if (recordingAbsentConfirmed) {
        try {
          await releaseHostedReservation();
        } catch (releaseError) {
          reservationCleanupConfirmed = false;
          console.error(
            "[create-recording] hosted allowance could not be released after row creation failed",
            releaseError,
          );
        }
      }
      const cleanupConfirmed =
        recordingAbsentConfirmed && reservationCleanupConfirmed;
      console.warn("[create-recording] row creation failed:", error);
      fail("Recording could not be created. Refresh and try again.", {
        errorCode: "recording_create_failed",
        statusCode: 503,
        details: {
          retryable: cleanupConfirmed,
          cleanupConfirmed,
          ...(!recordingAbsentConfirmed ? { recordingId: id } : {}),
        },
      });
    }

    trackRecordingCreated({
      recordingId: id,
      userId: ownerEmail,
      platform: recordingPlatform,
      // The desktop app, extension and native mobile app only create rows
      // from their recorders, and builds already installed send no source.
      source:
        args.recordingSource ??
        (args.recordingPlatform === "desktop" ||
        args.recordingPlatform === "extension" ||
        args.sourceAppName?.trim() === MOBILE_APP_SOURCE_NAME
          ? "recorder"
          : undefined),
      attemptId: args.recordingAttemptId,
      hasAudio: args.hasAudio ?? true,
      hasCamera: args.hasCamera ?? false,
    });

    try {
      await writeAppState("refresh-signal", { ts: Date.now() });
      await writeAppState(`recording-upload-${id}`, {
        recordingId: id,
        status: "uploading",
        progress: 0,
        startedAt: now,
      });
    } catch {
      let cleanupConfirmed = true;
      try {
        await releaseHostedReservation();
      } catch (releaseError) {
        cleanupConfirmed = false;
        console.error(
          "[create-recording] hosted allowance could not be released after upload-state initialization failed",
          releaseError,
        );
      }
      try {
        await db
          .update(schema.recordings)
          .set({
            status: "failed",
            failureCode: "upload_state_initialization_failed",
            failureReason: "Recording upload state could not be initialized.",
            updatedAt: new Date().toISOString(),
          })
          .where(eq(schema.recordings.id, id));
      } catch (updateError) {
        console.error(
          "[create-recording] failed upload state could not be persisted",
          updateError,
        );
      }
      // The intake caller can trash this known row even if persisting its
      // failed status was the operation that broke.
      fail("Recording upload state could not be initialized.", {
        errorCode: "upload_state_initialization_failed",
        statusCode: 503,
        details: { recordingId: id, retryable: false, cleanupConfirmed },
      });
    }

    console.log(`Created recording "${title}" (${id})`);

    let uploadMode: UploadMode = "buffered";
    const uploadProvider = storage.provider;
    const bufferedFallbackAvailable = allowsSqlRecordingChunkScratch();
    const streamingEnabled = shouldEnableStreamingUpload({
      client: args.streamingUploadClient,
      mimeType: args.mimeType,
      bufferedFallbackAvailable,
    });
    const streamingRequired = !bufferedFallbackAvailable;

    const failUpload = async (
      reason: string,
      failure: ReturnType<typeof classifyInitialUploadFailure> = {
        failureCode: "storage_setup_required",
      },
      uploadCleanupConfirmed = true,
    ): Promise<never> => {
      const failedAt = new Date().toISOString();
      try {
        await db
          .update(schema.recordings)
          .set({
            status: "failed",
            failureCode: failure.failureCode,
            failureReason: reason,
            updatedAt: failedAt,
          })
          .where(eq(schema.recordings.id, id));
      } catch (updateError) {
        console.error(
          "[create-recording] failed status could not be persisted after upload failure",
          updateError,
        );
      }
      // Intake retries may remove this row only when the provider session and
      // its hosted reservation are both safe to discard.
      let cleanupConfirmed = uploadCleanupConfirmed;
      if (cleanupConfirmed) {
        try {
          await releaseHostedReservation();
        } catch (releaseError) {
          cleanupConfirmed = false;
          console.error(
            "[create-recording] hosted allowance could not be released after upload cleanup",
            releaseError,
          );
        }
      } else if (storageMode === "hosted") {
        console.error(
          "[create-recording] hosted allowance remains reserved because upload cleanup was not confirmed",
          { recordingId: id },
        );
      }
      trackRecordingFailure({
        recordingId: id,
        userId: ownerEmail,
        platform: recordingPlatform,
        ...failure,
      });
      try {
        await writeAppState(`recording-upload-${id}`, {
          recordingId: id,
          status: "failed",
          progress: 0,
          failureReason: reason,
          storageSetupRequired:
            failure.failureCode === "storage_setup_required",
          updatedAt: failedAt,
        });
      } catch (stateError) {
        console.warn(
          "[create-recording] failed upload state could not be written:",
          stateError,
        );
      }
      if (failure.failureCode === "storage_setup_required") {
        failStorageSetupRequired({
          recordingId: id,
          retryable: false,
          cleanupConfirmed,
        });
      }
      const retryable =
        cleanupConfirmed &&
        (failure.failureCode === "hosted_storage_unavailable" ||
          failure.failureCode === "multipart_start_failed");
      fail(
        failure.failureCode === "hosted_storage_unavailable"
          ? HOSTED_STORAGE_UNAVAILABLE_REASON
          : failure.failureCode === "streaming_upload_unavailable"
            ? reason
            : "Video storage could not start an upload. Refresh and try again.",
        {
          errorCode: failure.failureCode,
          statusCode: 503,
          details: {
            recordingId: id,
            retryable,
            cleanupConfirmed,
            ...(failure.httpStatus
              ? { providerStatus: failure.httpStatus }
              : {}),
          },
        },
      );
    };

    if (
      streamingRequired &&
      (!streamingEnabled || !uploadProvider?.resumable)
    ) {
      await failUpload(
        "The current storage setup cannot start the resumable upload required by this recorder.",
        {
          failureCode: "streaming_upload_unavailable",
          failureStage: "multipart_start",
        },
      );
    }

    if (
      streamingEnabled &&
      (args.requestStreaming === true || streamingRequired) &&
      uploadProvider?.resumable
    ) {
      let startedSession: StoredResumableSession | null = null;
      try {
        const recordingMimeType =
          args.mimeType?.split(";")[0]?.trim() || "video/webm";
        const ext = /mp4|quicktime/i.test(recordingMimeType) ? "mp4" : "webm";
        const filename = `${id}.${ext}`;
        console.log(
          `[create-recording] starting resumable session: provider=${uploadProvider.id} mimeType=${recordingMimeType}`,
        );
        const session = await uploadProvider.resumable.startSession(
          filename,
          recordingMimeType,
          maxUploadBytes,
        );
        startedSession = {
          providerId: uploadProvider.id,
          sessionId: session.sessionId,
          meta: {
            ...session.meta,
            stableUrl: true,
            recordAsset: false,
            clipsHiddenUpload: true,
          },
          bytesUploaded: 0,
          lastCommittedIndex: -1,
        };
        await setResumableSession(id, startedSession);
        uploadMode = "streaming";
        console.log(
          `[create-recording] resumable session ready for ${id}: provider=${uploadProvider.id}`,
        );
      } catch (err) {
        if (streamingRequired) {
          const reason = err instanceof Error ? err.message.trim() : "";
          const cleanupConfirmed = startedSession
            ? await abortResumableUploadSession(startedSession, {
                provider: uploadProvider,
                label: "create-recording",
              })
            : err instanceof S3MultipartStartError ||
              /credentials are not configured/i.test(reason) ||
              /Builder\.io signed-URL request failed \(401\)/i.test(reason);
          if (startedSession && cleanupConfirmed) {
            await deleteResumableSession(id).catch((cleanupError: unknown) => {
              console.warn(
                "[create-recording] could not clear aborted resumable state:",
                cleanupError instanceof Error
                  ? cleanupError.message
                  : String(cleanupError),
              );
            });
          }
          if (!cleanupConfirmed) {
            console.error(
              "[create-recording] could not confirm resumable upload cleanup",
              { recordingId: id },
            );
          }
          const failure = classifyInitialUploadFailure(err, { storageMode });
          if (failure.failureCode === "hosted_storage_unavailable") {
            try {
              captureError(err, {
                route: "/_agent-native/actions/create-recording",
                errorMessagePolicy: "omit",
                tags: {
                  area: "clips-storage",
                  source: "clips-hosted-storage",
                  storageMode: "hosted",
                  errorCode: "hosted_storage_unavailable",
                  reportExpected: "true",
                  ...(failure.httpStatus
                    ? { providerStatus: String(failure.httpStatus) }
                    : {}),
                },
              });
            } catch {
              // Error reporting must not mask the upload failure.
            }
          }
          await failUpload(
            failure.failureCode === "hosted_storage_unavailable"
              ? HOSTED_STORAGE_UNAVAILABLE_REASON
              : reason
                ? `Video storage could not start an upload: ${reason}`
                : "Video storage could not start a resumable upload session. Refresh and try again.",
            failure,
            cleanupConfirmed,
          );
        }
        console.warn(
          `[create-recording] resumable session init failed, falling back to buffered:`,
          err instanceof Error ? err.message : String(err),
        );
      }
    }

    return {
      id,
      organizationId,
      status: "uploading" as const,
      uploadChunkUrl: `/api/uploads/${id}/chunk`,
      abortUrl: `/api/uploads/${id}/abort`,
      uploadChunkUrlTemplate: `/api/uploads/${id}/chunk?index={index}&total={total}&isFinal={isFinal}`,
      uploadMode,
      storageMode,
      // Hosted-only per-take cap; the mode was decided above, so recorders
      // need not trust a stale storage probe. Own storage is uncapped.
      maxClipDurationMs:
        storageMode === "hosted" ? storage.maxClipDurationMs : null,
    };
  },
});
