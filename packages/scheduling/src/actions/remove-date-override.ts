import { defineAction } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { removeDateOverride } from "../server/schedules-repo.js";

export default defineAction({
  description: "Remove a date-specific override from a schedule",
  schema: z.object({
    scheduleId: z.string(),
    date: z.string(),
  }),
  run: async (args) => {
    await assertAccess("schedule", args.scheduleId, "editor");
    await removeDateOverride(args.scheduleId, args.date);
    return { ok: true };
  },
});
