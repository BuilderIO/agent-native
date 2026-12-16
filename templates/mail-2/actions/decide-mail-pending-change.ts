import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { decideMailChange } from "../server/lib/commit-mail-pending-change.js";

export default defineAction({
  description: "Approve or dismiss a pending change from Mail’s review UI.",
  schema: z.object({
    id: z.string().uuid(),
    decision: z.enum(["approve", "dismiss"]),
  }),
  outputSchema: z.object({ message: z.string() }),
  uiOnly: true,
  persistInBrowser: false,
  run: async (input) => ({ message: (await decideMailChange(input)).message }),
});
