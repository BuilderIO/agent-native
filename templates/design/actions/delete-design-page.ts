import { defineAction, fail } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  effectivePageId,
  ensureDesignPages,
} from "../server/lib/design-pages.js";
import { isBoardFile } from "../shared/board-file.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  description:
    "Delete an empty design page. A design always keeps at least one page, and a page that still holds frames is refused with errorCode page_not_empty: delete or move its frames first (delete-file, move-file-to-page). Requires editor access.",
  schema: z.object({ designId: z.string(), pageId: z.string() }),
  outputSchema: z.object({ id: z.string(), deleted: z.literal(true) }),
  http: { method: "POST" },
  mcpTool: "search",
  run: async ({ designId, pageId }) => {
    await assertAccess("design", designId, "editor");
    const pages = await ensureDesignPages(designId);
    if (!pages.some((page) => page.id === pageId)) {
      fail("Page not found", { errorCode: "not_found", statusCode: 404 });
    }
    if (pages.length === 1) {
      fail("A design keeps at least one page", {
        errorCode: "last_page",
        statusCode: 409,
      });
    }
    const pageFiles = (
      await getDb()
        .select({
          id: schema.designFiles.id,
          filename: schema.designFiles.filename,
          pageId: schema.designFiles.pageId,
        })
        .from(schema.designFiles)
        .where(eq(schema.designFiles.designId, designId))
    ).filter((file) => effectivePageId(file.pageId, pages) === pageId);
    if (pageFiles.some((file) => !isBoardFile(file.filename))) {
      fail("The page still holds frames", {
        errorCode: "page_not_empty",
        statusCode: 409,
      });
    }
    const boardIds = pageFiles.map((file) => file.id);
    if (boardIds.length > 0) {
      await getDb()
        .delete(schema.designFiles)
        .where(
          and(
            eq(schema.designFiles.designId, designId),
            inArray(schema.designFiles.id, boardIds),
          ),
        );
    }
    await getDb()
      .delete(schema.designPages)
      .where(
        and(
          eq(schema.designPages.id, pageId),
          eq(schema.designPages.designId, designId),
        ),
      );
    return { id: pageId, deleted: true as const };
  },
});
