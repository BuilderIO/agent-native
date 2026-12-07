import { defineAction, fail } from "@agent-native/core/action";
import {
  archiveFusionBranch,
  createFusionBranch,
} from "@agent-native/core/server";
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

function isAlreadyArchived(error: unknown): boolean {
  return error instanceof Error && /already archived/i.test(error.message);
}

export default defineAction({
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
  },
  description:
    "Throw away a full-app design's draft and start a fresh one from the " +
    "app's main version. Unmerged changes in the draft are lost. The new " +
    "draft's container boots after this call: call sync-builder-app to poll " +
    "for the preview URL.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a fusion app."),
  }),
  outputSchema: z.object({
    status: z.literal("building"),
    designId: z.string(),
    branchName: z.string(),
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
      fail("This design has no draft to discard.", {
        errorCode: "builder_draft_missing",
        statusCode: 412,
      });
    }

    try {
      const draftBranchId = fusionApp.draftBranchId;
      await withOwnerBuilderAccess(designId, () =>
        archiveFusionBranch(draftBranchId),
      );
    } catch (error) {
      if (!isAlreadyArchived(error)) {
        fail(failureMessage(error), {
          errorCode: "fusion_discard_failed",
          statusCode: 502,
        });
      }
    }

    let next: Awaited<ReturnType<typeof createFusionBranch>>;
    try {
      next = await withOwnerBuilderAccess(designId, () =>
        createFusionBranch({ projectId: fusionApp.projectId }),
      );
    } catch (error) {
      fail(failureMessage(error), {
        errorCode: "fusion_discard_failed",
        statusCode: 502,
      });
    }

    const now = new Date().toISOString();
    await mutateDesignData({
      designId,
      mutate: (current) => {
        const { previewUrl: _previewUrl, ...app } =
          readFusionApp(current) ?? fusionApp;
        return writeFusionApp(current, {
          ...app,
          branchName: next.branchName,
          draftBranchId: next.branchId,
          status: "building",
          statusMessage: "Starting the app",
          updatedAt: now,
        });
      },
      isApplied: (current) =>
        readFusionApp(current)?.draftBranchId === next.branchId,
    });

    return {
      status: "building" as const,
      designId,
      branchName: next.branchName,
    };
  },
});
