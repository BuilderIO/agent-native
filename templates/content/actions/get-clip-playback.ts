import { defineAction } from "@agent-native/core/action";

import type { ClipPlayback } from "../shared/clips-peer-contract.js";
import {
  authorizeClipReader,
  clipEmbedArgsSchema,
  clipPlaybackSchema,
  playClip,
} from "./_clip-embed-access.js";

export default defineAction({
  description:
    "Play a Clip placed in a page. Checks the caller can read the page, then asks Clips for playback URLs that stop working within minutes; the Clip block's player calls it again when they do.",
  schema: clipEmbedArgsSchema,
  outputSchema: clipPlaybackSchema,
  http: { method: "GET" },
  readOnly: true,
  requiresAuth: false,
  agentTool: false,
  // Its URLs stop working within minutes and carry the reader's access.
  persistInBrowser: false,
  run: async ({ documentId, recordingId }, ctx): Promise<ClipPlayback> => {
    const reader = await authorizeClipReader(documentId, ctx?.requestHeaders);
    return playClip({ reader, documentId, recordingId });
  },
});
