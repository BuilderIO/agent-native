import { defineAction } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";

const MAX_VIEWERS = 50;

export default defineAction({
  description:
    "List the people who recently opened a design, most recent first, with when each last did (up to 50). Includes people who are viewing it now. Requires viewer access.",
  schema: z.object({ designId: z.string().min(1).describe("Design ID.") }),
  outputSchema: z.object({
    viewers: z.array(
      z.object({
        email: z.string(),
        name: z.string(),
        avatarUrl: z.string().nullable(),
        color: z.string().nullable(),
        lastViewedAt: z.string(),
      }),
    ),
  }),
  readOnly: true,
  http: { method: "GET" },
  mcpTool: "search",
  run: async ({ designId }) => {
    await assertAccess("design", designId, "viewer");
    const rows = await getDb()
      .select()
      .from(schema.designViewers)
      .where(eq(schema.designViewers.designId, designId))
      .orderBy(desc(schema.designViewers.lastViewedAt))
      .limit(MAX_VIEWERS);
    return {
      viewers: rows.map((row) => ({
        email: row.viewerEmail,
        name: row.viewerName,
        avatarUrl: row.avatarUrl,
        color: row.color,
        lastViewedAt: row.lastViewedAt,
      })),
    };
  },
});
