import { defineAction } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  description:
    "Restore an archived design so it appears in Home, Files and list-designs again. Requires editor access.",
  schema: z.object({ id: z.string().describe("Design ID to restore") }),
  outputSchema: z.object({ id: z.string(), archivedAt: z.null() }),
  http: { method: "POST" },
  mcpTool: "search",
  run: async ({ id }) => {
    await assertAccess("design", id, "editor");
    await getDb()
      .update(schema.designs)
      .set({ archivedAt: null })
      .where(eq(schema.designs.id, id));
    return { id, archivedAt: null };
  },
});
