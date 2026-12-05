import { defineAction, fail } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  effectivePageId,
  ensureDesignPages,
} from "../server/lib/design-pages.js";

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
    const files = await getDb()
      .select({ pageId: schema.designFiles.pageId })
      .from(schema.designFiles)
      .where(eq(schema.designFiles.designId, designId));
    if (files.some((file) => effectivePageId(file.pageId, pages) === pageId)) {
      fail("The page still holds frames", {
        errorCode: "page_not_empty",
        statusCode: 409,
      });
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
