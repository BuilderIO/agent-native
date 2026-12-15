import { defineAction, fail } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  MEETING_AUDIO_LAYOUT,
  saveMeetingAudioLayout,
} from "../server/lib/meeting-audio-channels.js";
import { assertRecordingNotExpired } from "../server/lib/recording-read-access.js";
import { setResumableSession, type StoredResumableSession } from "../server/lib/resumable-session.js";
import { abortResumableUploadSession } from "../server/lib/resumable-upload-cleanup.js";
import { isStreamingUploadDisabled } from "../server/lib/streaming-upload-mode.js";
import { uploadLeaseExpiry } from "../server/lib/upload-lease.js";
import { resolveClipsVideoStorage } from "../server/lib/video-storage.js";
import { MAX_UPLOAD_BYTES } from "../shared/upload-limits.js";

export default defineAction({
  description:
    "Confirm the desktop meeting recording before uploading stereo audio.",
  agentTool: false,
  mcpTool: false,
  outputSchema: z.object({
    meetingId: z.string(),
    recordingId: z.string(),
    layout: z.literal(MEETING_AUDIO_LAYOUT),
  }),
  schema: z.object({
    meetingId: z.string().min(1),
    recordingId: z.string().min(1),
  }),
  run: async (args) => {
    const access = assertRecordingNotExpired(
      await assertAccess("recording", args.recordingId, "owner"),
    );
    const db = getDb();
    const meetings = await db
      .select({ id: schema.meetings.id, status: schema.recordings.status, videoUrl: schema.recordings.videoUrl })
      .from(schema.meetings)
      .innerJoin(
        schema.recordings,
        eq(schema.recordings.id, schema.meetings.recordingId),
      )
      .where(
        and(
          eq(schema.meetings.id, args.meetingId),
          eq(schema.meetings.recordingId, args.recordingId),
          isNull(schema.meetings.trashedAt),
          eq(schema.recordings.recordingPlatform, "desktop"),
        ),
      )
      .limit(1);
    const meeting = meetings.values().next().value;
    if (!meeting || meeting.videoUrl !== null || (meeting.status !== "uploading" && meeting.status !== "ready")) {
      fail(`No meeting uses recording ${args.recordingId}`, {
        errorCode: "meeting_not_found",
        statusCode: 404,
      });
    }
    const { recordingId } = args;
    const storage = await resolveClipsVideoStorage({
      intent: "existing",
      recordingId,
      email: access.resource.ownerEmail,
    });
    const provider = storage.provider;
    if (!provider?.resumable || storage.mode === "none" || isStreamingUploadDisabled()) {
      fail("Meeting audio requires resumable recording storage.", {
        errorCode: "streaming_upload_unavailable",
        statusCode: 409,
      });
    }

    // Web End promotes the empty recording to ready. Claiming processing also
    // prevents a concurrent End from closing the upload between chunks.
    const claimed = await db.update(schema.recordings).set({
      status: "processing",
      storageMode: storage.mode,
      uploadLeaseExpiresAt: uploadLeaseExpiry(),
      updatedAt: new Date().toISOString(),
    }).where(and(
      eq(schema.recordings.id, recordingId),
      inArray(schema.recordings.status, ["uploading", "ready"]),
      isNull(schema.recordings.videoUrl),
      isNull(schema.recordings.uploadGenerationId),
      isNull(schema.recordings.uploadAttemptId),
    )).returning({ id: schema.recordings.id });
    if (!claimed.length) {
      fail("The recording changed before audio upload.", {
        errorCode: "recording_changed",
        statusCode: 409,
      });
    }
    let started: StoredResumableSession | undefined;
    try {
      const session = await provider.resumable.startSession(
        `${recordingId}.mp4`, "video/mp4",
        storage.mode === "hosted" ? storage.maxClipBytes : MAX_UPLOAD_BYTES,
      );
      started = {
        providerId: provider.id,
        sessionId: session.sessionId,
        meta: { ...session.meta, stableUrl: true, recordAsset: false, clipsHiddenUpload: true },
        bytesUploaded: 0,
        lastCommittedIndex: -1,
      };
      await saveMeetingAudioLayout(recordingId, access.resource.ownerEmail);
      await setResumableSession(recordingId, started);
    } catch (error) {
      if (started && !(await abortResumableUploadSession(started, { provider }))) {
        console.error("[meeting-audio] provider cleanup unconfirmed", recordingId);
      }
      await db.update(schema.recordings).set({
        status: "ready", uploadLeaseExpiresAt: null,
      }).where(and(
        eq(schema.recordings.id, recordingId),
        eq(schema.recordings.status, "processing"),
        isNull(schema.recordings.videoUrl),
        isNull(schema.recordings.uploadGenerationId),
      ));
      throw error;
    }
    return {
      recordingId: args.recordingId,
      meetingId: meeting.id,
      layout: MEETING_AUDIO_LAYOUT,
    };
  },
});
