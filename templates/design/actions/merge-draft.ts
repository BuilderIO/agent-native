import { defineAction, fail } from "@agent-native/core/action";
import { mergeFusionBranch } from "@agent-native/core/server";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { schema } from "../server/db/index.js";
import { requireAnStudio } from "../server/lib/an-studio.js";
import { assertNoRunningAppRun } from "../server/lib/app-runs.js";
import { mutateDesignData } from "../server/lib/design-data-mutation.js";
import "../server/db/index.js";
import { isFullAppBuildingEnabled } from "../server/lib/full-app-lab.js";
import { failureMessage } from "../server/lib/fusion-errors.js";
import { withOwnerBuilderAccess } from "../server/lib/owner-access.js";
import { readFusionApp, writeFusionApp } from "../shared/full-app.js";

export default defineAction({
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  description:
    "Merge a full-app design's draft into the app's main version. The draft " +
    "keeps running and continues from the new main, so it can be merged again " +
    "later. Use when the user accepts the draft's changes. A conflicting " +
    "merge fails and leaves the draft untouched.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a fusion app."),
  }),
  outputSchema: z.object({
    merged: z.literal(true),
    designId: z.string(),
    lastMergedAt: z.string(),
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
    await assertNoRunningAppRun(designId);
    const design = access.resource as typeof schema.designs.$inferSelect;
    const fusionApp = readFusionApp(design.data);
    if (!fusionApp?.draftBranchId) {
      fail("This design has no draft of its own to act on.", {
        errorCode: "builder_draft_missing",
        statusCode: 412,
      });
    }

    try {
      await withOwnerBuilderAccess(designId, () =>
        mergeFusionBranch({
          projectId: fusionApp.projectId,
          branchName: fusionApp.branchName,
          title: `Merge ${design.title}`,
        }),
      );
    } catch (error) {
      fail(failureMessage(error), {
        errorCode: "fusion_merge_failed",
        statusCode: 502,
      });
    }

    const mergedAt = new Date().toISOString();
    await mutateDesignData({
      designId,
      mutate: (current) =>
        writeFusionApp(current, {
          ...(readFusionApp(current) ?? fusionApp),
          lastMergedAt: mergedAt,
          updatedAt: mergedAt,
        }),
      isApplied: (current) => readFusionApp(current)?.lastMergedAt === mergedAt,
    });
    return { merged: true as const, designId, lastMergedAt: mergedAt };
  },
});
