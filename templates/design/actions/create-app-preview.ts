import { defineAction, fail } from "@agent-native/core/action";
import { createFusionPreviewBranch } from "@agent-native/core/server";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { nanoid } from "nanoid";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { requireAnStudio } from "../server/lib/an-studio.js";
import { trackDesign } from "../server/lib/design-tracking.js";
import { failureMessage } from "../server/lib/fusion-errors.js";
import { readFusionApp } from "../shared/full-app.js";

export default defineAction({
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  description:
    "Share the app: freeze the draft at its current commit as a preview copy " +
    "that only invited people can open from Design's share page. Later " +
    "changes to the draft don't reach it.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a fusion app."),
  }),
  outputSchema: z.object({
    previewId: z.string(),
    sharePath: z.string(),
  }),
  run: async ({ designId }, ctx) => {
    await requireAnStudio();
    const createdBy = getRequestUserEmail();
    if (!createdBy) {
      fail("Sign in to share this app", {
        errorCode: "sign_in_required",
        statusCode: 401,
      });
    }
    const access = await assertAccess("design", designId, "editor");
    const fusionApp = readFusionApp(
      (access.resource as { data?: unknown }).data,
    );
    if (!fusionApp?.draftBranchId) {
      fail("This design has no draft to share.", {
        errorCode: "builder_draft_missing",
        statusCode: 412,
      });
    }

    const startedAt = Date.now();
    const previewId = nanoid();
    let preview: Awaited<ReturnType<typeof createFusionPreviewBranch>>;
    try {
      preview = await createFusionPreviewBranch(
        { projectId: fusionApp.projectId, branchName: fusionApp.branchName },
        { source: "design-preview", designId, previewId },
      );
    } catch (error) {
      fail(failureMessage(error), {
        errorCode: "fusion_preview_failed",
        statusCode: 502,
      });
    }

    await getDb().insert(schema.designAppPreviews).values({
      id: previewId,
      designId,
      projectId: preview.projectId,
      branchName: preview.branchName,
      branchId: preview.branchId,
      commitHash: preview.commit,
      createdBy,
      createdAt: new Date().toISOString(),
    });
    trackDesign("app_preview_shared", { ms: Date.now() - startedAt }, ctx);
    return { previewId, sharePath: `/share/${designId}/${previewId}` };
  },
});
