import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { MEETING_AUDIO_LAYOUT } from "../server/lib/meeting-audio-channels.js";
import { confirmMeetingAudio } from "../server/lib/meeting-audio-upload.js";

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
    await confirmMeetingAudio(args);
    return { ...args, layout: MEETING_AUDIO_LAYOUT };
  },
});
