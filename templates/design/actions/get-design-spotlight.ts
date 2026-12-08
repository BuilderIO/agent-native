import { defineAction } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { readSpotlight, spotlightSchema } from "./_design-spotlight.js";

export default defineAction({
  description:
    "Get the live spotlight on a design: who is spotlighting, whether it is still in the spotlighter's countdown or viewers are being asked, the caller's own answer (pending, accepted, denied), and for the spotlighter how many of those present accepted and any takeover request waiting. Returns spotlight null when nobody is spotlighting or it expired. Requires viewer access.",
  schema: z.object({ designId: z.string().min(1).describe("Design ID.") }),
  outputSchema: z.object({ spotlight: spotlightSchema.nullable() }),
  readOnly: true,
  http: { method: "GET" },
  mcpTool: "search",
  run: async ({ designId }) => {
    await assertAccess("design", designId, "viewer");
    return {
      spotlight: await readSpotlight(
        designId,
        getRequestUserEmail() ?? "",
        new Date(),
      ),
    };
  },
});
