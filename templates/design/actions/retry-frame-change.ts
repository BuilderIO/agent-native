import { defineAction } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { requireAnStudio } from "../server/lib/an-studio.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  mcpTool: false,
  description:
    "Retry every change Build missed or never confirmed on a design: they all go back into the next Build's changes. Only call after checking the app shows the changes did not land.",
  schema: z.object({ designId: z.string() }),
  outputSchema: z.object({ removed: z.number() }),
  run: async ({ designId }) => {
    await requireAnStudio();
    await assertAccess("design", designId, "editor");
    const removed = await getDb()
      .delete(schema.designFusionEdits)
      .where(
        and(
          eq(schema.designFusionEdits.designId, designId),
          inArray(schema.designFusionEdits.status, ["missed", "unconfirmed"]),
        ),
      )
      .returning({ id: schema.designFusionEdits.id });
    return { removed: removed.length };
  },
});
