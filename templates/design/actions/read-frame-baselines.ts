import { defineAction } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { requireAnStudio } from "../server/lib/an-studio.js";
import { readFrameCapture } from "../server/lib/frame-captures.js";
import type { AppFrameCapture } from "../shared/app-frames.js";

const MAX_FRAMES = 50;

export default defineAction({
  description:
    "Read the unedited captured baseline (html and per-element code locations) for each given frame. Frames that are not captures are left out. The pending change list is the difference between a frame and this baseline.",
  schema: z.object({
    designId: z.string(),
    frameIds: z.array(z.string()).max(MAX_FRAMES),
  }),
  readOnly: true,
  http: { method: "GET" },
  run: async ({ designId, frameIds }) => {
    await requireAnStudio();
    await assertAccess("design", designId, "viewer");

    const baselines: Record<
      string,
      { html: string; elements: AppFrameCapture["elements"] }
    > = {};
    for (const frameId of frameIds) {
      const read = await readFrameCapture(designId, frameId);
      if (read) {
        baselines[frameId] = {
          html: read.html,
          elements: read.capture.elements,
        };
      }
    }
    return { baselines };
  },
});
