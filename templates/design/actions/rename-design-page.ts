import { defineAction, fail } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  description: "Rename a design page. Requires editor access.",
  schema: z.object({
    designId: z.string(),
    pageId: z.string(),
    name: z.string().trim().min(1).max(120),
  }),
  outputSchema: z.object({ id: z.string(), name: z.string() }),
  http: { method: "POST" },
  mcpTool: "search",
  run: async ({ designId, pageId, name }) => {
    await assertAccess("design", designId, "editor");
    const updated = await getDb()
      .update(schema.designPages)
      .set({ name, updatedAt: new Date().toISOString() })
      .where(
        and(
          eq(schema.designPages.id, pageId),
          eq(schema.designPages.designId, designId),
        ),
      )
      .returning({ id: schema.designPages.id });
    if (updated.length === 0) {
      fail("Page not found", { errorCode: "not_found", statusCode: 404 });
    }
    return { id: pageId, name };
  },
});
