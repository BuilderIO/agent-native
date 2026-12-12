import { defineAction } from "@agent-native/core/action";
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
  outputSchema: z.object({
    baselines: z.record(
      z.string(),
      z.object({
        html: z.string(),
        capturedAt: z.string(),
        capturedAfterRunId: z.string().nullable(),
        sourceScreenId: z.string().optional(),
        location: z.object({
          route: z.string(),
          state: z.string().optional(),
          width: z.number(),
        }),
        elements: z.record(
          z.string(),
          z.object({
            anchor: z.object({
              file: z.string(),
              line: z.number(),
              column: z.number(),
            }),
            dataBound: z.array(z.string()).optional(),
            copies: z.number().optional(),
            variant: z.string().optional(),
            tokens: z.record(z.string(), z.string()).optional(),
            text: z.string().optional(),
          }),
        ),
      }),
    ),
  }),
  readOnly: true,
  http: { method: "GET" },
  mcpTool: "search",
  run: async ({ designId, frameIds }) => {
    await requireAnStudio();

    const baselines: Record<
      string,
      {
        html: string;
        capturedAt: string;
        capturedAfterRunId: string | null;
        sourceScreenId?: string;
        location: AppFrameCapture["location"];
        elements: AppFrameCapture["elements"];
      }
    > = {};
    for (const frameId of frameIds) {
      const read = await readFrameCapture(designId, frameId);
      if (read) {
        baselines[frameId] = {
          html: read.html,
          capturedAt: read.capture.capturedAt,
          capturedAfterRunId: read.capture.capturedAfterRunId,
          sourceScreenId: read.capture.sourceScreenId,
          location: read.capture.location,
          elements: read.capture.elements,
        };
      }
    }
    return { baselines };
  },
});
