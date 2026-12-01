import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { schema } from "../server/db/index.js";
import "../server/db/index.js";
import { requireAnStudio } from "../server/lib/an-studio.js";
import { runFusionAgent } from "../server/lib/app-runs.js";
import { isFullAppBuildingEnabled } from "../server/lib/full-app-lab.js";
import { failureMessage } from "../server/lib/fusion-errors.js";
import { readFusionApp } from "../shared/full-app.js";

export default defineAction({
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
  },
  description:
    "Undo the app agent's last turn on a full-app design's draft. Use when " +
    "the user rejects what the agent just built. The agent reverts that " +
    "turn's commits itself, so wait for it to finish before reporting.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a fusion app."),
    turnSummary: z
      .string()
      .optional()
      .describe("What the rejected turn did, to help the agent find it."),
  }),
  outputSchema: z.object({
    completed: z.boolean(),
    unconfirmed: z.boolean().optional(),
    error: z.string().optional(),
  }),
  run: async ({ designId, turnSummary }, ctx) => {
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

    const userEmail = getRequestUserEmail();
    const result = await runFusionAgent(
      { designId, kind: "reject" },
      {
        projectId: fusionApp.projectId,
        branchName: fusionApp.branchName,
        prompt:
          "The user rejected your last turn. Revert the commits that turn made " +
          "on this branch and leave everything before it untouched." +
          (turnSummary ? `\n\nThat turn: ${turnSummary}` : ""),
        ...(userEmail ? { userEmail } : {}),
        fireAndForget: false,
        timeoutMs: 5 * 60_000,
      },
    );
    if (!result.sent) {
      fail(failureMessage(result.error ?? "The request was not sent"), {
        errorCode: "fusion_reject_failed",
        statusCode: 502,
      });
    }
    return {
      completed: result.completed === true,
      ...(result.unconfirmed ? { unconfirmed: true } : {}),
      ...(result.error ? { error: failureMessage(result.error) } : {}),
    };
  },
});
