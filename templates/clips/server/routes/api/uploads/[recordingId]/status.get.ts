import { readAppState } from "@agent-native/core/application-state";
import { runWithRequestContext } from "@agent-native/core/server";
import { and, eq } from "drizzle-orm";
import {
  createError,
  defineEventHandler,
  getRouterParam,
  setResponseHeader,
  setResponseStatus,
  type H3Event,
} from "h3";

import { getDb, schema } from "../../../../db/index.js";
import { resolvePlayerVideoUrl } from "../../../../lib/player-video-url.js";
import { getUploadRecoveryPolicy } from "../../../../lib/recording-policy.js";
import { recordingRequestScope } from "../../../../lib/recording-request-scope.js";
import { recordingStateOrgId } from "../../../../lib/recording-state-org.js";
import {
  getEventOwnerContext,
  ownerEmailMatches,
} from "../../../../lib/recordings.js";

function appPath(path: string): string {
  if (!path.startsWith("/")) return path;
  const raw = process.env.VITE_APP_BASE_PATH || process.env.APP_BASE_PATH || "";
  const base = raw.trim().replace(/^\/+/, "").replace(/\/+$/, "");
  return base ? `/${base}${path}` : path;
}

export default defineEventHandler(async (event: H3Event) => {
  setResponseHeader(event, "Cache-Control", "private, max-age=0, no-store");
  const recordingId = getRouterParam(event, "recordingId");
  if (!recordingId) {
    throw createError({ statusCode: 400, message: "Missing recordingId" });
  }

  const { userEmail: ownerEmail, orgId: requestOrgId } =
    await getEventOwnerContext(event);
  const orgId = await recordingStateOrgId(
    recordingId,
    ownerEmail,
    requestOrgId,
  );

  const requestContext = {
    userEmail: ownerEmail,
    ...recordingRequestScope(orgId),
  };
  return runWithRequestContext(requestContext, async () => {
    const [recording] = await getDb()
      .select()
      .from(schema.recordings)
      .where(
        and(
          eq(schema.recordings.id, recordingId),
          ownerEmailMatches(schema.recordings.ownerEmail, ownerEmail),
        ),
      )
      .limit(1);

    if (!recording) {
      setResponseStatus(event, 404);
      return { error: "Not found" };
    }

    const recoveryEnabled =
      recording.status === "failed" || recording.status === "uploading"
        ? await getUploadRecoveryPolicy(ownerEmail, orgId, recordingId)
        : undefined;

    const uploadState = await readAppState(
      `recording-upload-${recordingId}`,
    ).catch(() => null);
    const verificationPending = Boolean(
      uploadState &&
      typeof uploadState === "object" &&
      (uploadState as Record<string, unknown>).pendingMediaVerification ===
        true,
    );
    // The bytes finalize received, so a client can prove the server copy is
    // whole before it deletes its own local copy.
    const sourceSizeBytes =
      uploadState &&
      typeof uploadState === "object" &&
      typeof (uploadState as Record<string, unknown>).sourceSizeBytes ===
        "number"
        ? ((uploadState as Record<string, unknown>).sourceSizeBytes as number)
        : null;

    return {
      recording: {
        id: recording.id,
        status: recording.status,
        ...(recoveryEnabled !== undefined && { recoveryEnabled }),
        verificationPending,
        videoUrl: resolvePlayerVideoUrl(recording, {
          appPath,
          proxyRemoteMedia: true,
        }),
        durationMs: recording.durationMs,
        sourceSizeBytes,
        width: recording.width,
        height: recording.height,
        hasAudio: Boolean(recording.hasAudio),
        hasCamera: Boolean(recording.hasCamera),
        uploadProgress: recording.uploadProgress,
        failureReason: recording.failureReason,
        updatedAt: recording.updatedAt,
      },
    };
  });
});
