import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { aggregateBusy } from "../server/availability-engine.js";
import { currentUserEmail } from "./_helpers.js";

export default defineAction({
  description: "Get aggregated busy intervals for a user over a range",
  schema: z.object({
    userEmail: z.string().optional(),
    from: z.string(),
    to: z.string(),
  }),
  run: async (args) => {
    const userEmail = currentUserEmail();
    if (
      args.userEmail !== undefined &&
      args.userEmail.trim().toLowerCase() !== userEmail.trim().toLowerCase()
    ) {
      throw Object.assign(
        new Error("You can only request your own busy intervals."),
        { statusCode: 403 },
      );
    }
    return {
      busy: await aggregateBusy({
        userEmail,
        rangeStart: new Date(args.from),
        rangeEnd: new Date(args.to),
      }),
    };
  },
});
