import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { activeModViewer, readModRecord } from "../../server/lib/mods/store.js";
import { modIdSchema, modRecordSchema } from "../../shared/mods.js";

export default defineAction({
  description: "Read the current user's mod flags for one Mail conversation.",
  schema: z.strictObject({
    record: modRecordSchema.describe(
      "The host-provided conversation record key.",
    ),
  }),
  outputSchema: z.object({ active: z.array(modIdSchema) }),
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  agentTool: false,
  run: async (input) => readModRecord(await activeModViewer(), input.record),
});
