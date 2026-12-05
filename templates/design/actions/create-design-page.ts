// guard:allow-result-contract — a page is addressed by id within its design, which the caller already holds
import { defineAction } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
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
    "Add an empty page (a separate infinite canvas) to a design. Frames are added to a page afterwards. Requires editor access.",
  schema: z.object({
    designId: z.string().describe("Design ID"),
    name: z.string().trim().min(1).max(120).optional(),
  }),
  outputSchema: z.object({
    id: z.string(),
    name: z.string(),
    position: z.number(),
  }),
  http: { method: "POST" },
  mcpTool: "search",
  run: async ({ designId, name }) => {
    await assertAccess("design", designId, "editor");
    const pages = await ensureDesignPages(designId);
    const position = Math.max(...pages.map((page) => page.position)) + 1;
    const page = {
      id: nanoid(),
      name: name ?? `Page ${pages.length + 1}`,
      position,
    };
    const now = new Date().toISOString();
    await getDb()
      .insert(schema.designPages)
      .values({ ...page, designId, createdAt: now, updatedAt: now });
    await getDb()
      .update(schema.designs)
      .set({ updatedAt: now })
      .where(eq(schema.designs.id, designId));
    return page;
  },
});
