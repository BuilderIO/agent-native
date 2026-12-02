import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { requireAnStudio } from "../server/lib/an-studio.js";
import { readFrameStatuses } from "../server/lib/frame-status.js";

export default defineAction({
  description:
    "Read which captured app frames in a design show Code changed: an agent run since the capture changed a file behind the frame, a shared style, token or config file, or used a tool whose changed files are unknown. Refresh those frames with refresh-app-frames.",
  schema: z.object({ designId: z.string() }),
  outputSchema: z.object({
    frames: z.record(z.string(), z.object({ codeChanged: z.boolean() })),
  }),
  readOnly: true,
  http: { method: "GET" },
  mcpTool: "search",
  run: async ({ designId }) => {
    await requireAnStudio();
    return { frames: await readFrameStatuses(designId) };
  },
});
