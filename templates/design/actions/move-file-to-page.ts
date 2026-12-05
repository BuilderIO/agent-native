import { defineAction, fail } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { ensureDesignPages } from "../server/lib/design-pages.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  description:
    "Move a frame (screen file) to another page of the same design. Its canvas position is kept. Requires editor access.",
  schema: z.object({
    designId: z.string(),
    fileId: z.string(),
    pageId: z.string().describe("Destination page ID"),
  }),
  outputSchema: z.object({ fileId: z.string(), pageId: z.string() }),
  http: { method: "POST" },
  mcpTool: "search",
  run: async ({ designId, fileId, pageId }) => {
    await assertAccess("design", designId, "editor");
    const pages = await ensureDesignPages(designId);
    if (!pages.some((page) => page.id === pageId)) {
      fail("Page not found", { errorCode: "not_found", statusCode: 404 });
    }
    const updated = await getDb()
      .update(schema.designFiles)
      .set({ pageId })
      .where(
        and(
          eq(schema.designFiles.id, fileId),
          eq(schema.designFiles.designId, designId),
        ),
      )
      .returning({ id: schema.designFiles.id });
    if (updated.length === 0) {
      fail("File not found", { errorCode: "not_found", statusCode: 404 });
    }
    return { fileId, pageId };
  },
});
