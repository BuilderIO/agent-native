import {
  defineAction,
  fail,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import {
  runBuilderAgent,
  resolveBuilderBranchProjectId,
} from "@agent-native/core/server";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { schema } from "../server/db/index.js";
import { createDesignAppProject } from "../server/lib/create-design-app-project.js";
import "../server/db/index.js";
import { isDesignAppProjectsEnabled } from "../server/lib/design-app-projects.js";
import { mutateDesignData } from "../server/lib/design-data-mutation.js";
import { isFullAppBuildingEnabled } from "../server/lib/full-app-lab.js";
import { resolveBuilderStatus } from "../shared/builder-app.js";
import { readFusionApp, writeFusionApp } from "../shared/full-app.js";

const DEFAULT_BUILDER_APP_HOST = "https://builder.io";

function resolveBuilderAppHost(): string {
  return (
    process.env.BUILDER_APP_HOST ||
    process.env.BUILDER_PUBLIC_APP_HOST ||
    DEFAULT_BUILDER_APP_HOST
  );
}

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
    "Create a brand-new full-app (fusion) design: provisions a Builder Fusion " +
    "branch and hands the prompt to the Builder cloud agent to scaffold a real " +
    "running app. Use this when the user wants a real app (not an HTML " +
    "prototype) built from scratch for a design. Requires Builder.io (free tier available) to be " +
    "connected with a branch project ID configured; when Builder isn't " +
    "configured returns a connect CTA, and when full-app building is " +
    "disabled it fails with `full_app_building_disabled`; a connected " +
    "workspace with no branch project ID fails with " +
    "`builder_project_not_configured`. If the design already has a " +
    "fusion app, returns the existing linkage instead of creating a second " +
    "branch. The branch container may still be booting after this call — " +
    "call sync-builder-app to poll for the preview URL.",
  schema: z.object({
    designId: z.string().describe("Design project ID to back with a full app."),
    prompt: z
      .string()
      .min(1)
      .describe(
        "What app to build, in the user's own words (features, pages, data model, etc.).",
      ),
    branchName: z
      .string()
      .optional()
      .describe(
        "Optional branch name for the Builder agent to use. If omitted, Builder generates one.",
      ),
  }),
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async ({ designId, prompt, branchName }, ctx) => {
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
        editorUrl: existingApp.editorUrl,
        message:
          `This design is already backed by fusion branch ` +
          `"${existingApp.branchName}". Call sync-builder-app to check its ` +
          `status, or send-builder-message to continue building on it.`,
      };
    }

    if (await isDesignAppProjectsEnabled()) {
      return createDesignAppProject({
        designId,
        title: design.title,
        prompt,
      });
    }

    const builderStatus = await resolveBuilderStatus();
    if (!builderStatus.connected || !builderStatus.builderEnabled) {
      const connectUrl = buildConnectUrl(
        process.env.APP_URL ??
          process.env.VITE_APP_URL ??
          process.env.BETTER_AUTH_URL ??
          "",
      );
      const appHost = resolveBuilderAppHost();

      if (!builderStatus.connected) {
        return {
          status: "not-configured" as const,
          designId,
          cta: {
            kind: "connect-builder" as const,
            label: "Build a real app",
            description:
              "Use Builder.io (free tier available) to build this design as a real running app " +
              "with a live container, branches, and deploys.",
            primaryAction: "Use Builder.io",
            connectUrl,
          },
          message:
            "Builder is not connected. Direct the user to the in-app Use Builder.io choice to create and activate in one click or sign in to an existing account, then retry create-builder-app.",
        };
      }

      return {
        status: "not-configured" as const,
        designId,
        cta: {
          kind: "configure-project" as const,
          label: "Configure Builder project",
          description:
            "Builder credentials are present but no branch project ID is set. " +
            "Set DISPATCH_BUILDER_PROJECT_ID, BUILDER_BRANCH_PROJECT_ID, or " +
            "BUILDER_PROJECT_ID to enable full app building.",
          primaryAction: "Open Builder settings",
          connectUrl: `${appHost}/account-settings`,
        },
        message:
          "Builder credentials are configured but no branch project ID is set. " +
          "Set DISPATCH_BUILDER_PROJECT_ID to enable full app building.",
      };
    }

    const projectId = await resolveBuilderBranchProjectId();
    if (!projectId) {
      fail(
        "Builder branch project ID is not configured. " +
          "Set DISPATCH_BUILDER_PROJECT_ID, BUILDER_BRANCH_PROJECT_ID, or " +
          "BUILDER_PROJECT_ID and try again.",
        { errorCode: "builder_project_not_configured", statusCode: 412 },
      );
    }

    const ownerEmail = getRequestUserEmail();
    const preamble =
      `You are building a brand-new full application for the design project ` +
      `"${design.title}". This is a fresh app — there is no existing code to ` +
      `preserve beyond what you generate. Build exactly what the user asks for ` +
      `below.\n\n## User request\n\n${prompt}`;

    const result = await runBuilderAgent({
      prompt: preamble,
      projectId,
      branchName: branchName?.trim() || undefined,
      userEmail: ownerEmail ?? undefined,
    });

    const now = new Date().toISOString();
    const nextFusionApp = {
      projectId: result.projectId,
      branchName: result.branchName,
      editorUrl: result.url,
      status: "building" as const,
      statusMessage:
        "App is being generated. Call sync-builder-app to check progress.",
      createdAt: now,
      updatedAt: now,
    };
    await mutateDesignData({
      designId,
      mutate: (current) => writeFusionApp(current, nextFusionApp),
      isApplied: (current) => {
        const persisted = readFusionApp(current);
        return (
          persisted?.projectId === result.projectId &&
          persisted.branchName === result.branchName
        );
      },
    });

    return {
      status: "building" as const,
      designId,
      projectId: result.projectId,
      branchName: result.branchName,
      editorUrl: result.url,
      message:
        `Started building "${design.title}" as a full app on branch ` +
        `"${result.branchName}". Call sync-builder-app to poll for the ` +
        `preview URL once the container finishes booting.`,
    };
  },
});
