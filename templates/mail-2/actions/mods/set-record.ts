import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { activeModViewer, setModRecord } from "../../server/lib/mods/store.js";
import { modIdSchema, modRecordSchema } from "../../shared/mods.js";

export default defineAction({
  description:
    "Set a conversation flag in a pinned, installed Mail mod with the user-data grant.",
  schema: z.strictObject({
    versionId: modIdSchema.describe("The pinned mod version."),
    record: modRecordSchema.describe(
      "The host-provided conversation record key.",
    ),
    active: z.boolean().describe("Whether to set or clear the flag."),
  }),
  outputSchema: z.object({ active: z.boolean() }),
  retrySafe: true,
  agentTool: false,
  run: async (input) => setModRecord(await activeModViewer(), input),
});
