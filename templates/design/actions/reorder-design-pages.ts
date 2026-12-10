import { defineAction, fail } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, isNull, notInArray, or } from "drizzle-orm";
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
    "Set the order of a design's pages. pageIds must list every page exactly once. Requires editor access.",
  schema: z.object({
    designId: z.string(),
    pageIds: z.array(z.string()).min(1),
  }),
  outputSchema: z.object({ pageIds: z.array(z.string()) }),
  http: { method: "POST" },
  mcpTool: "search",
  run: async ({ designId, pageIds }) => {
    await assertAccess("design", designId, "editor");
    const pages = await ensureDesignPages(designId);
    const known = new Set(pages.map((page) => page.id));
    if (
      pageIds.length !== known.size ||
      new Set(pageIds).size !== known.size ||
      pageIds.some((id) => !known.has(id))
    ) {
      fail("pageIds must list every page exactly once", {
        errorCode: "invalid_page_order",
        statusCode: 400,
      });
    }
    const now = new Date().toISOString();
    await getDb().transaction(async (tx) => {
      const first = pages.length ? pages[0] : undefined;
      if (first && first.id !== pageIds[0]) {
        await tx
          .update(schema.designFiles)
          .set({ pageId: first.id })
          .where(
            and(
              eq(schema.designFiles.designId, designId),
              or(
                isNull(schema.designFiles.pageId),
                notInArray(schema.designFiles.pageId, pageIds),
              ),
            ),
          );
      }
      for (const [position, id] of pageIds.entries()) {
        await tx
          .update(schema.designPages)
          .set({ position, updatedAt: now })
          .where(
            and(
              eq(schema.designPages.id, id),
              eq(schema.designPages.designId, designId),
            ),
          );
      }
    });
    return { pageIds };
  },
});
