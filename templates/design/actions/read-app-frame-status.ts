import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { requireAnStudio } from "../server/lib/an-studio.js";
import {
  MAX_STATUS_FRAMES,
  readFrameStatuses,
} from "../server/lib/frame-status.js";

export default defineAction({
  description:
    "Read which captured app frames in a design show Code changed: a finished agent run since the capture changed a file behind the frame, a shared style, token or config file, or used a tool whose changed files are unknown. A run still in progress counts once it finishes. " +
    `Only the first ${MAX_STATUS_FRAMES} captured frames are checked; truncated is true when there are more, and the rest have unknown status. ` +
    "To refresh a frame, the user opens the app at its page in Interact and chooses Refresh under Capture.",
  schema: z.object({ designId: z.string() }),
  outputSchema: z.object({
    frames: z.record(z.string(), z.object({ codeChanged: z.boolean() })),
    truncated: z.boolean(),
  }),
  readOnly: true,
  http: { method: "GET" },
  mcpTool: "search",
  run: async ({ designId }) => {
    await requireAnStudio();
    return readFrameStatuses(designId);
  },
});
