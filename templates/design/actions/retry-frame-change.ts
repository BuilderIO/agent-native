import { defineAction } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { requireAnStudio } from "../server/lib/an-studio.js";
import { changeKey, type PendingChange } from "../shared/pending-changes.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  mcpTool: false,
  description:
    "Retry a change that Build missed or never confirmed on a frame: it goes back into the next Build's changes. Only call after checking the app shows the change did not land.",
  schema: z.object({
    designId: z.string(),
    frameId: z.string(),
    changeKey: z.string(),
  }),
  outputSchema: z.object({ removed: z.number() }),
  run: async ({ designId, frameId, changeKey: key }) => {
    await requireAnStudio();
    await assertAccess("design", designId, "editor");
    const db = getDb();
    const missed = await db
      .select({
        id: schema.designFusionEdits.id,
        change: schema.designFusionEdits.change,
      })
      .from(schema.designFusionEdits)
      .where(
        and(
          eq(schema.designFusionEdits.designId, designId),
          eq(schema.designFusionEdits.frameId, frameId),
          inArray(schema.designFusionEdits.status, ["missed", "unconfirmed"]),
        ),
      );
    const matches = missed.filter(
      (row) =>
        row.change !== null &&
        changeKey(JSON.parse(row.change) as PendingChange) === key,
    );
    for (const row of matches) {
      await db
        .delete(schema.designFusionEdits)
        .where(eq(schema.designFusionEdits.id, row.id));
    }
    return { removed: matches.length };
  },
});
