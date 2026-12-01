import {
  defineAction,
  fail,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import {
  createFusionProject,
  sendFusionBranchMessage,
} from "@agent-native/core/server";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { schema } from "../server/db/index.js";
import { mutateDesignData } from "../server/lib/design-data-mutation.js";
import "../server/db/index.js";
import { isFullAppBuildingEnabled } from "../server/lib/full-app-lab.js";
import { failureMessage } from "../server/lib/fusion-errors.js";
import { resolveBuilderStatus } from "../shared/builder-app.js";
import {
  APP_STARTING_MESSAGE,
  readFusionApp,
  writeFusionApp,
  type DesignFusionApp,
} from "../shared/full-app.js";

function buildConnectUrl(origin: string): string {
  const base = origin.replace(/\/+$/, "");
  return `${base}/_agent-native/builder/connect`;
}

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  description:
    "Create a brand-new full-app (fusion) design: creates the app's own " +
    "project and first draft branch and hands the prompt to its cloud agent " +
    "to scaffold a real running app. Use this when the user wants a real app " +
    "(not an HTML prototype) built from scratch for a design. When not " +
    "connected it returns a connect CTA, and when full-app building is " +
    "disabled it fails with `full_app_building_disabled`. If the design " +
    "already has a fusion app, returns the existing linkage instead of " +
    "creating a second one. The container may still be booting after this " +
    "call: call sync-builder-app to poll for the preview URL.",
  schema: z.object({
    designId: z.string().describe("Design project ID to back with a full app."),
    prompt: z
      .string()
      .min(1)
      .describe(
        "What app to build, in the user's own words (features, pages, data model, etc.).",
      ),
  }),
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async ({ designId, prompt }, ctx) => {
    if (!(await isFullAppBuildingEnabled(ctx))) {
      fail("Full app building is not enabled", {
        errorCode: "full_app_building_disabled",
        statusCode: 412,
      });
    }

    const access = await assertAccess("design", designId, "editor");
    const design = access.resource as typeof schema.designs.$inferSelect;

    const existingApp = readFusionApp(design.data);
    if (existingApp) {
      return {
        status: existingApp.status,
        designId,
        projectId: existingApp.projectId,
        branchName: existingApp.branchName,
        message:
          `This design is already backed by fusion branch ` +
          `"${existingApp.branchName}". Call sync-builder-app to check its ` +
          `status, or send-builder-message to continue building on it.`,
      };
    }

    const builderStatus = await resolveBuilderStatus();
    if (!builderStatus.connected) {
      return {
        status: "not-configured" as const,
        designId,
        cta: {
          kind: "connect-builder" as const,
          label: "Build a real app",
          description:
            "Connect to build this design as a real running app with a live container.",
          primaryAction: "Connect",
          connectUrl: buildConnectUrl(
            process.env.APP_URL ??
              process.env.VITE_APP_URL ??
              process.env.BETTER_AUTH_URL ??
              "",
          ),
        },
        message:
          "Builder is not connected. Direct the user to connect, then retry create-builder-app.",
      };
    }

    const ownerEmail = getRequestUserEmail();
    const preamble =
      `You are building a brand-new full application for the design project ` +
      `"${design.title}". This is a fresh app — there is no existing code to ` +
      `preserve beyond what you generate. Build exactly what the user asks for ` +
      `below.\n\n## User request\n\n${prompt}`;

    let draft: Awaited<ReturnType<typeof createFusionProject>>;
    try {
      draft = await createFusionProject({ name: design.title });
    } catch (error) {
      fail(failureMessage(error), {
        errorCode: "fusion_project_create_failed",
        statusCode: 502,
      });
    }

    const now = new Date().toISOString();
    const startingApp = {
      projectId: draft.projectId,
      branchName: draft.branchName,
      draftBranchId: draft.branchId,
      status: "building" as const,
      statusMessage: APP_STARTING_MESSAGE,
      createdAt: now,
      updatedAt: now,
    };
    const writeApp = (app: DesignFusionApp) =>
      mutateDesignData({
        designId,
        mutate: (current) => writeFusionApp(current, app),
        isApplied: (current) => {
          const persisted = readFusionApp(current);
          return (
            persisted?.projectId === app.projectId &&
            persisted.branchName === app.branchName &&
            persisted.status === app.status &&
            persisted.statusMessage === app.statusMessage
          );
        },
      });
    await writeApp(startingApp);

    const sent = await sendFusionBranchMessage({
      ...draft,
      prompt: preamble,
      userEmail: ownerEmail ?? undefined,
    });
    if (!sent.sent && !sent.timedOut) {
      const error = failureMessage(
        sent.error ?? "The first prompt was not sent",
      );
      await writeApp({
        ...startingApp,
        status: "error",
        statusMessage: error,
        updatedAt: new Date().toISOString(),
      });
      fail(error, {
        errorCode: "fusion_first_prompt_failed",
        statusCode: 502,
      });
    }

    return {
      status: "building" as const,
      designId,
      projectId: draft.projectId,
      branchName: draft.branchName,
      message:
        `Started building "${design.title}" as a full app on branch ` +
        `"${draft.branchName}". Call sync-builder-app to poll for the ` +
        `preview URL once the container finishes booting.`,
    };
  },
});
