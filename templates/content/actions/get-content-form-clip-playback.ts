import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { isClipRecordingId } from "../shared/clip-embed-block.js";
import type { ClipPlayback } from "../shared/clips-peer-contract.js";
import { contentFormLinkSchema } from "../shared/content-forms.js";
import {
  authorizeClipReaderThroughForm,
  clipPlaybackSchema,
  playClip,
} from "./_clip-embed-access.js";

export default defineAction({
  description:
    "Play a Clip on a form's page for someone answering the form through its link. Checks the link lets the caller in, the form is accepting answers and its page shows that Clip, then asks Clips for playback URLs that stop working within minutes.",
  schema: z.object({
    link: contentFormLinkSchema,
    recordingId: z
      .string()
      .refine(isClipRecordingId, "Not a Clips recording id")
      .describe("Clips recording id from the form page's Clip block"),
  }),
  outputSchema: clipPlaybackSchema,
  http: { method: "GET" },
  readOnly: true,
  requiresAuth: false,
  agentTool: false,
  persistInBrowser: false,
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    openWorldHint: true,
  },
  run: async ({ link, recordingId }, ctx): Promise<ClipPlayback> => {
    const { reader, documentId } = await authorizeClipReaderThroughForm(
      link,
      recordingId,
      ctx,
    );
    return playClip({ reader, documentId, recordingId });
  },
});
