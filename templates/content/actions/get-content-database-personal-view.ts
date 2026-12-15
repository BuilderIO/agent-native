import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  assertContentDatabaseViewerAccess,
  readPersonalDatabaseViewOverrides,
} from "./_content-database-personal-view.js";

export default defineAction({
  description:
    "Get the current user's personal saved filter, sort, and active view overrides for a content collection.",
  schema: z.object({
    databaseId: z.string().describe("Collection ID"),
  }),
  http: { method: "GET" },
  mcpTool: false,
  run: async ({ databaseId }, ctx) => {
    if (!ctx?.userEmail) throw new Error("Not authenticated.");
    await assertContentDatabaseViewerAccess(databaseId);
    return {
      databaseId,
      overrides: await readPersonalDatabaseViewOverrides(
        ctx.userEmail,
        databaseId,
      ),
    };
  },
});
