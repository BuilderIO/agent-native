import { defineAction, fail } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  MEETING_AUDIO_LAYOUT,
  saveMeetingAudioLayout,
} from "../server/lib/meeting-audio-channels.js";
import { assertRecordingNotExpired } from "../server/lib/recording-read-access.js";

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
    const meetings = await getDb()
      .select({ id: schema.meetings.id })
      .from(schema.meetings)
      .innerJoin(
        schema.recordings,
        eq(schema.recordings.id, schema.meetings.recordingId),
      )
      .where(
        and(
          eq(schema.meetings.id, args.meetingId),
          eq(schema.meetings.recordingId, args.recordingId),
          eq(schema.recordings.status, "uploading"),
          eq(schema.recordings.recordingPlatform, "desktop"),
        ),
      )
      .limit(1);
    const meeting = meetings.at(0);
    if (!meeting) {
      fail(`No meeting uses recording ${args.recordingId}`, {
        errorCode: "meeting_not_found",
        statusCode: 404,
      });
    }
    await saveMeetingAudioLayout(args.recordingId, access.resource.ownerEmail);
    return {
      recordingId: args.recordingId,
      meetingId: meeting.id,
      layout: MEETING_AUDIO_LAYOUT,
    };
  },
});
