import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  addCaptureMarker,
  captureMarkerMessage,
} from "../server/lib/motion-capture.js";
import { captureMarkResultSchema } from "./lib/capture-schemas.js";

export default defineAction({
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  description:
    "Mark action intent or an observed endpoint during recording. Wait for the returned marker to receive mediaTimeMs via get-capture-session before relying on its timeline position.",
  schema: z.object({
    sessionId: z.string().uuid(),
    requestId: z.string().min(1).max(100),
    label: z.string().trim().min(1).max(200),
    kind: z.enum(["action-intent", "observed-endpoint", "note"]),
  }),
  outputSchema: captureMarkResultSchema,
  run: async (args) => {
    const marker = await addCaptureMarker(args);
    return { ...marker, message: captureMarkerMessage(marker) };
  },
});
