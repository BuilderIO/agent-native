import { defineAction, fail } from "@agent-native/core/action";
import { abortFusionBranchRun } from "@agent-native/core/server";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { requireAnStudio } from "../server/lib/an-studio.js";
import "../server/db/index.js";
import { failureMessage } from "../server/lib/fusion-errors.js";
import { withOwnerBuilderAccess } from "../server/lib/owner-access.js";
import { readFusionApp } from "../shared/full-app.js";

export default defineAction({
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  description:
    "Stop the app agent's current turn on a full-app design's draft. Use " +
    "when the user presses Stop. Edits the turn already made stay in the " +
    "draft, and a Build's changes stay pending.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a fusion app."),
  }),
  outputSchema: z.object({ stopped: z.boolean() }),
  run: async ({ designId }) => {
    await requireAnStudio();
    const access = await assertAccess("design", designId, "editor");
    const design = access.resource as typeof schema.designs.$inferSelect;
    const fusionApp = readFusionApp(design.data);
    if (!fusionApp?.draftBranchId) {
      fail("This design has no draft of its own to act on.", {
        errorCode: "builder_draft_missing",
        statusCode: 412,
      });
    }

    let aborted: boolean;
    try {
      ({ aborted } = await withOwnerBuilderAccess(designId, () =>
        abortFusionBranchRun({
          projectId: fusionApp.projectId,
          branchName: fusionApp.branchName,
        }),
      ));
    } catch (error) {
      fail(failureMessage(error), {
        errorCode: "fusion_stop_failed",
        statusCode: 502,
      });
    }

    const marked = await getDb()
      .update(schema.designAppRuns)
      .set({ outcome: "stopped", finishedAt: new Date().toISOString() })
      .where(
        and(
          eq(schema.designAppRuns.designId, designId),
          eq(schema.designAppRuns.outcome, "running"),
        ),
      )
      .returning({ id: schema.designAppRuns.id });
    return { stopped: aborted || marked.length > 0 };
  },
});
