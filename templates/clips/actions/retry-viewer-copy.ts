import { defineAction } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { assertRecordingNotExpired } from "../server/lib/recording-read-access.js";
import { viewerCopyFor } from "../server/lib/viewer-cuts.js";

export default defineAction({
  description: "Retry preparation of a trimmed clip for viewers.",
  schema: z.object({ recordingId: z.string().min(1) }),
  outputSchema: z.object({
    state: z.enum(["original", "preparing", "ready", "failed"]),
  }),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  mcpTool: false,
  run: async ({ recordingId }) => {
    const access = await assertAccess("recording", recordingId, "editor");
    assertRecordingNotExpired(access);
    const rec = access.resource as { editsJson: string; ownerEmail: string };
    const copy = await viewerCopyFor(
      recordingId,
      rec.editsJson,
      rec.ownerEmail,
      true,
    );
    return { state: copy?.state ?? "original" } as const;
  },
});
