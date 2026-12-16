import { defineAction } from "@agent-native/core/action";
import { modStoreAccessSchema } from "@agent-native/toolkit/app/house/mod-store";
import { z } from "zod";

import { modStoreAvailable } from "../../server/lib/mods/store.js";

export default defineAction({
  description:
    "Check whether the current signed-in account can open the internal Mod Store.",
  schema: z.strictObject({}),
  outputSchema: modStoreAccessSchema,
  http: { method: "GET" },
  readOnly: true,
  mcpTool: false,
  persistInBrowser: false,
  run: async () => modStoreAvailable(),
});
