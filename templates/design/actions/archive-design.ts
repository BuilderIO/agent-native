import { defineAction } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  description:
    "Move a design to the Archive. Archived designs leave Home, Files and list-designs until restored with restore-design-from-archive. Requires editor access.",
  schema: z.object({ id: z.string().describe("Design ID to archive") }),
  outputSchema: z.object({ id: z.string(), archivedAt: z.string() }),
  http: { method: "POST" },
  mcpTool: "search",
  run: async ({ id }) => {
    const access = await assertAccess("design", id, "editor");
    const existing = (access.resource as { archivedAt?: string | null })
      .archivedAt;
    if (existing) return { id, archivedAt: existing };
    const archivedAt = new Date().toISOString();
    await getDb()
      .update(schema.designs)
      .set({ archivedAt })
      .where(eq(schema.designs.id, id));
    return { id, archivedAt };
  },
});
