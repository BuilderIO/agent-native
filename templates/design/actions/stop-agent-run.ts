import { defineAction, fail } from "@agent-native/core/action";
import { abortFusionBranchRun } from "@agent-native/core/server";
import { assertAccess } from "@agent-native/core/sharing";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { requireAnStudio } from "../server/lib/an-studio.js";
import {
  trackAppRunFinished,
  trackedAppRunColumns,
} from "../server/lib/app-runs.js";
import "../server/db/index.js";
import { isFullAppBuildingEnabled } from "../server/lib/full-app-lab.js";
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
    "draft, and a Build's changes stay pending. `stopped` is false, with a " +
    "`reason`, when nothing was running to stop.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a fusion app."),
  }),
  outputSchema: z.object({
    stopped: z.boolean(),
    reason: z.string().optional(),
  }),
  run: async ({ designId }, ctx) => {
    if (!(await isFullAppBuildingEnabled(ctx))) {
      fail("Full app building is not enabled", {
        errorCode: "full_app_building_disabled",
        statusCode: 412,
      });
    }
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

    let result: Awaited<ReturnType<typeof abortFusionBranchRun>>;
    try {
      result = await withOwnerBuilderAccess(designId, () =>
        abortFusionBranchRun({
          projectId: fusionApp.projectId,
          branchName: fusionApp.branchName,
        }),
      );
    } catch (error) {
      fail(failureMessage(error), {
        errorCode: "fusion_stop_failed",
        statusCode: 502,
      });
    }
    if (!result.aborted) {
      return {
        stopped: false,
        reason: result.reason ?? "The agent was not running a turn.",
      };
    }

    const db = getDb();
    const running = await db
      .select({ id: schema.designAppRuns.id })
      .from(schema.designAppRuns)
      .where(
        and(
          eq(schema.designAppRuns.designId, designId),
          eq(schema.designAppRuns.outcome, "running"),
        ),
      )
      .orderBy(desc(schema.designAppRuns.startedAt))
      .limit(1);
    for (const run of running) {
      const stopped = await db
        .update(schema.designAppRuns)
        .set({ outcome: "stopped", finishedAt: new Date().toISOString() })
        .where(
          and(
            eq(schema.designAppRuns.id, run.id),
            eq(schema.designAppRuns.outcome, "running"),
          ),
        )
        .returning(trackedAppRunColumns());
      for (const row of stopped)
        trackAppRunFinished(
          row,
          design.ownerEmail,
          "stopped",
          undefined,
          ctx?.omitFromPersistedHistory === true,
        );
    }
    return { stopped: true };
  },
});
