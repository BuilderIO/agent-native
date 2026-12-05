import { defineAction } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  effectivePageId,
  ensureDesignPages,
} from "../server/lib/design-pages.js";
import { isBoardFile } from "../shared/board-file.js";

export default defineAction({
  description:
    "List a design's pages. A page is its own infinite canvas holding its own frames (screens); each frame belongs to exactly one page. Returns each page with its frame ids, in order. Requires read access.",
  schema: z.object({ designId: z.string().describe("Design ID") }),
  outputSchema: z.object({
    pages: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        position: z.number(),
        fileIds: z.array(z.string()),
      }),
    ),
  }),
  readOnly: true,
  http: { method: "GET" },
  mcpTool: "search",
  run: async ({ designId }) => {
    await assertAccess("design", designId, "viewer");
    const pages = await ensureDesignPages(designId);
    const files = await getDb()
      .select({
        id: schema.designFiles.id,
        filename: schema.designFiles.filename,
        pageId: schema.designFiles.pageId,
      })
      .from(schema.designFiles)
      .where(eq(schema.designFiles.designId, designId));
    return {
      pages: pages.map((page) => ({
        ...page,
        fileIds: files
          .filter(
            (file) =>
              !isBoardFile(file.filename) &&
              effectivePageId(file.pageId, pages) === page.id,
          )
          .map((file) => file.id),
      })),
    };
  },
});
