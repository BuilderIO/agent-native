import { fail } from "@agent-native/core/action";
import { resolveOrgIdForEmail } from "@agent-native/core/org";
import { createFusionProject } from "@agent-native/core/server";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";

import { resolveBuilderStatus } from "../../shared/builder-app.js";
import {
  APP_STARTING_MESSAGE,
  readFusionApp,
  writeFusionApp,
  type DesignFusionApp,
} from "../../shared/full-app.js";
import { releaseAnStudioApp, reserveAnStudioApp } from "./an-studio-limits.js";
import { runFusionAgent } from "./app-runs.js";
import { mutateDesignData } from "./design-data-mutation.js";
import {
  APP_LIMIT_CODE,
  failureMessage,
  isProjectCapError,
} from "./fusion-errors.js";
import { withOwnerBuilderAccess } from "./owner-access.js";

function buildConnectUrl(origin: string): string {
  const base = origin.replace(/\/+$/, "");
  return `${base}/_agent-native/builder/connect`;
}

export async function createDesignAppProject({
  designId,
  title,
  prompt,
}: {
  designId: string;
  title: string;
  prompt: string;
}) {
  const builderStatus = await withOwnerBuilderAccess(designId, () =>
    resolveBuilderStatus(),
  );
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
  if (!ownerEmail) fail("Not signed in", { statusCode: 401 });
  await reserveAnStudioApp(designId, {
    email: ownerEmail,
    orgId: await resolveOrgIdForEmail(ownerEmail),
  });
  const preamble =
    `You are building a brand-new full application for the design project ` +
    `"${title}". This is a fresh app — there is no existing code to ` +
    `preserve beyond what you generate. Build exactly what the user asks for ` +
    `below.\n\n## User request\n\n${prompt}`;

  let draft: Awaited<ReturnType<typeof createFusionProject>>;
  try {
    draft = await withOwnerBuilderAccess(designId, () =>
      createFusionProject({ name: title }),
    );
  } catch (error) {
    await releaseAnStudioApp(designId);
    fail(failureMessage(error), {
      errorCode: isProjectCapError(error)
        ? APP_LIMIT_CODE
        : "fusion_project_create_failed",
      statusCode: isProjectCapError(error) ? 409 : 502,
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

  const sent = await runFusionAgent(
    { designId, kind: "prompt" },
    {
      ...draft,
      prompt: preamble,
      userEmail: ownerEmail,
    },
  );
  if (!sent.sent && !sent.timedOut) {
    const error = failureMessage(sent.error ?? "The first prompt was not sent");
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
      `Started building "${title}" as a full app on branch ` +
      `"${draft.branchName}". Call sync-builder-app to poll for the ` +
      `preview URL once the container finishes booting.`,
  };
}
