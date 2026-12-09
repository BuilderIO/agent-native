import {
  defineAction,
  fail,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import {
  deployFusionProject,
  getFusionHostingUrl,
  reserveFusionHostingSlug,
} from "@agent-native/core/server";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { schema } from "../server/db/index.js";
import { mutateDesignData } from "../server/lib/design-data-mutation.js";
import "../server/db/index.js";
import { isFullAppBuildingEnabled } from "../server/lib/full-app-lab.js";
import { withOwnerBuilderAccess } from "../server/lib/owner-access.js";
import { readFusionApp, writeFusionApp } from "../shared/full-app.js";

const MAX_SLUG_LENGTH = 40;

function defaultSlugFromTitle(title: string, designId: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, "");
  return slug || `app-${designId.slice(0, 8)}`;
}

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
  },
  description:
    "Deploy a fusion (full-app) design to a public hosted URL. Reserves a " +
    "<slug>.builder.cloud hosting slug (derived from the design title if not " +
    "already reserved and no slug is given) and triggers a hosted deploy of " +
    "the branch. If the slug is already taken, the error will say so — retry " +
    "with a different slug. Poll get-builder-deploy-status for progress " +
    "(queued -> building -> uploading -> deploying -> live | failed).",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a fusion app."),
    slug: z
      .string()
      .optional()
      .describe(
        "Hosting slug to reserve (results in <slug>.builder.cloud). Omit to " +
          "use the design's already-reserved slug, or derive one from the title.",
      ),
  }),
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async ({ designId, slug }, ctx) => {
    if (!(await isFullAppBuildingEnabled(ctx))) {
      fail("Full app building is not enabled", {
        errorCode: "full_app_building_disabled",
        statusCode: 412,
      });
    }

    const access = await assertAccess("design", designId, "editor");
    const design = access.resource as typeof schema.designs.$inferSelect;
    const fusionApp = readFusionApp(design.data);
    if (!fusionApp) {
      fail("This design has no Builder app. Call create-builder-app first.", {
        errorCode: "builder_app_missing",
        statusCode: 412,
      });
    }

    const requestedSlug =
      slug?.trim() ||
      fusionApp.hostingSlug ||
      defaultSlugFromTitle(design.title, designId);

    let reservedSlug: string;
    try {
      const reservation = await withOwnerBuilderAccess(designId, () =>
        reserveFusionHostingSlug({
          projectId: fusionApp.projectId,
          slug: requestedSlug,
        }),
      );
      reservedSlug = reservation.slug;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Could not reserve hosting slug "${requestedSlug}": ${message}. ` +
          "Pass a different slug and try again.",
      );
    }

    const deploy = await withOwnerBuilderAccess(designId, () =>
      deployFusionProject({
        projectId: fusionApp.projectId,
        checkoutBranch: fusionApp.branchName,
      }),
    );

    const deployedUrl = getFusionHostingUrl(reservedSlug);
    const now = new Date().toISOString();
    await mutateDesignData({
      designId,
      mutate: (current) =>
        writeFusionApp(current, {
          ...(readFusionApp(current) ?? fusionApp),
          hostingSlug: reservedSlug,
          deployedUrl,
          lastDeployId: deploy.deployId,
          lastDeployStatus: deploy.status,
          updatedAt: now,
        }),
      isApplied: (current) => {
        const persisted = readFusionApp(current);
        return (
          persisted?.hostingSlug === reservedSlug &&
          persisted.deployedUrl === deployedUrl &&
          persisted.lastDeployId === deploy.deployId &&
          persisted.lastDeployStatus === deploy.status
        );
      },
    });

    return {
      deployId: deploy.deployId,
      status: deploy.status,
      url: deployedUrl,
    };
  },
});
