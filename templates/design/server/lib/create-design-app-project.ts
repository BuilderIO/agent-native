import { fail } from "@agent-native/core/action";
import { resolveOrgIdForEmail } from "@agent-native/core/org";
import { createFusionProject } from "@agent-native/core/server";
import {
  getRequestContext,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";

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
  const access = await withOwnerBuilderAccess(
    designId,
    async (_caller, studioLinkPending) => ({
      builderStatus: await resolveBuilderStatus(),
      studio: Boolean(getRequestContext()?.anStudio),
      studioLinkPending,
    }),
  );
  if (
    access.studioLinkPending ||
    (!access.builderStatus.connected && !access.studio)
  ) {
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
        "Builder is not connected. Call connect-builder to show the connect card, then retry create-builder-app once the user connects.",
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
  let studio: boolean;
  try {
    ({ draft, studio } = await withOwnerBuilderAccess(designId, async () => ({
      draft: await createFusionProject({ name: title }),
      studio: Boolean(getRequestContext()?.anStudio),
    })));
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
    pendingPrompt: preamble,
    firstPrompt: prompt,
    ...(studio ? { studio: true as const } : {}),
    createdAt: now,
    updatedAt: now,
  };
  await mutateDesignData({
    designId,
    mutate: (current) => writeFusionApp(current, startingApp),
    isApplied: (current) => {
      const persisted = readFusionApp(current);
      return (
        persisted?.projectId === startingApp.projectId &&
        persisted.pendingPrompt === preamble
      );
    },
  });

  return {
    status: "building" as const,
    designId,
    projectId: draft.projectId,
    branchName: draft.branchName,
    message:
      `Started building "${title}" as a full app on branch ` +
      `"${draft.branchName}". Once it boots, the canvas asks this chat to ` +
      `send the build prompt; tell the user and end the turn instead of polling.`,
  };
}

export async function sendPendingFirstPrompt(
  designId: string,
  app: DesignFusionApp & { pendingPrompt: string },
  send: Omit<
    Parameters<typeof runFusionAgent>[1],
    "projectId" | "branchName" | "prompt"
  >,
  ctx?: Parameters<typeof runFusionAgent>[0]["ctx"],
): Promise<Awaited<ReturnType<typeof runFusionAgent>> | null> {
  const prompt = app.pendingPrompt;
  const claim = { won: false };
  await mutateDesignData({
    designId,
    mutate: (current) => {
      const persisted = readFusionApp(current);
      if (!persisted || persisted.pendingPrompt !== prompt) {
        claim.won = false;
        return current;
      }
      claim.won = true;
      const { pendingPrompt: _sent, ...rest } = persisted;
      return writeFusionApp(current, rest);
    },
    isApplied: (current) => readFusionApp(current)?.pendingPrompt !== prompt,
  });
  if (!claim.won) return null;

  const keepForRetry = (statusMessage: string) =>
    mutateDesignData({
      designId,
      mutate: (current) =>
        writeFusionApp(current, {
          ...(readFusionApp(current) ?? app),
          pendingPrompt: prompt,
          status: "error",
          statusMessage,
          updatedAt: new Date().toISOString(),
        }),
      isApplied: (current) => readFusionApp(current)?.pendingPrompt === prompt,
    });
  let sent: Awaited<ReturnType<typeof runFusionAgent>>;
  try {
    sent = await runFusionAgent(
      { designId, kind: "prompt", ctx },
      { ...send, projectId: app.projectId, branchName: app.branchName, prompt },
    );
  } catch (error) {
    await keepForRetry(failureMessage(error));
    throw error;
  }
  if (sent.error && !sent.timedOut && !sent.unconfirmed)
    await keepForRetry(failureMessage(sent.error));
  return sent;
}

// Surfaced once, server-side, so another tab or a reopen can't repeat it.
export async function surfaceFirstPrompt(
  designId: string,
  firstPrompt: string,
): Promise<string | null> {
  const claim = { won: false };
  await mutateDesignData({
    designId,
    mutate: (current) => {
      const persisted = readFusionApp(current);
      claim.won = Boolean(
        persisted?.pendingPrompt && !persisted.firstPromptSurfaced,
      );
      return claim.won && persisted
        ? writeFusionApp(current, { ...persisted, firstPromptSurfaced: true })
        : current;
    },
    isApplied: (current) =>
      readFusionApp(current)?.firstPromptSurfaced === true,
  });
  return claim.won ? firstPrompt : null;
}
