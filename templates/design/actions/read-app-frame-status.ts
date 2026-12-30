import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { requireAnStudio } from "../server/lib/an-studio.js";
import {
  MAX_STATUS_FRAMES,
  readFrameStatuses,
} from "../server/lib/frame-status.js";

export default defineAction({
  description:
    "Read which captured app frames in a design show Code changed: a finished agent run since the capture changed a file behind the frame or a shared style, token or config file. statusUnknown is true when a run used a tool whose changed files can't be listed (or there were too many runs to check), so the frame may or may not have changed. A run still in progress counts once it finishes. " +
    `Only the first ${MAX_STATUS_FRAMES} captured frames are checked; truncated is true when there are more, and the rest have unknown status. ` +
    "Refreshing a frame re-captures it from the running app and keeps any edits not yet built into code.",
  schema: z.object({ designId: z.string() }),
  outputSchema: z.object({
    frames: z.record(
      z.string(),
      z.object({ codeChanged: z.boolean(), statusUnknown: z.boolean() }),
    ),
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
